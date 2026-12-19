import 'server-only';
import * as Sentry from '@sentry/nextjs';
import { FieldValue } from 'firebase-admin/firestore';
import { teamGroupsData } from '@/data/mockData';
import { getTbilisiBillingPeriod, tbilisiToday } from '@/context/academy/billing';
import type { BillingRecord, Player } from '@/context/academy/types';
import { isFinalStatus, makeOrderRef, pickFee, sameAmount, toPaymentMethod } from '@/lib/payments/rules';
import { adminDb } from './firebaseAdmin';
import { createOrder, getReceipt, type BogReceipt } from './bog';

// Online payments with Bank of Georgia.
//
// 1. A signed-in parent asks to pay for their child (/api/payments/create). We work out the amount
//    here, never from the browser, create the bank order and send the parent to the bank's page.
// 2. The bank tells us the result server-to-server (/api/payments/callback). We do not act on what
//    the callback says: we ask the bank for the payment details ourselves and apply those.
// 3. When the parent comes back (/payment/result), /api/payments/status does the same check, in
//    case the callback has not arrived yet.
//
// Each attempt is stored in `payments/{ref}` (server only; staff can read it). Bills and the child's
// payment status are changed only here, never by the parent's browser.

/** Minutes the bank's payment page stays open. */
const ORDER_TTL_MINUTES = 20;

export type PaymentErrorCode =
  | 'not_found'
  | 'forbidden'
  | 'already_paid'
  | 'price_not_set'
  | 'bank_error';

export class PaymentError extends Error {
  constructor(
    readonly code: PaymentErrorCode,
    readonly httpStatus: number,
    message: string
  ) {
    super(message);
    this.name = 'PaymentError';
  }
}

export interface PaymentDoc {
  ref: string;
  bogOrderId: string;
  billId: string;
  playerId: string;
  playerName: string;
  groupName: string;
  month: string;
  year: number;
  uid: string;
  parentEmail: string;
  amount: number;
  currency: 'GEL';
  /** The bank's order status (created, processing, completed, rejected, refunded, …), or "mismatch". */
  status: string;
  redirectUrl: string;
  createdAt: number;
  expiresAt: number;
  updatedAt: number;
  appliedToBill?: boolean;
  /** Paid for a bill that was already paid (e.g. two tabs): the academy should refund it. */
  duplicate?: boolean;
  transactionId?: string;
  paymentMethod?: string;
  transferAmount?: number;
  refundAmount?: number;
  bankCode?: string;
  bankMessage?: string;
  rejectReason?: string;
}

/** The fee in GEL for this child, from staff-controlled data only. */
async function resolveFee(player: Player): Promise<number> {
  const db = adminDb();
  let groupFee: unknown;
  if (player.groupId) {
    const groupSnap = await db.collection('teamGroups').doc(player.groupId).get();
    if (groupSnap.exists) {
      groupFee = groupSnap.get('monthlyFee');
    } else {
      // The site shows the built-in groups while Firestore has none (see lib/firebase/service.ts).
      const anyGroup = await db.collection('teamGroups').limit(1).get();
      if (anyGroup.empty) groupFee = teamGroupsData.find((g) => g.id === player.groupId)?.monthlyFee;
    }
  }
  const fee = pickFee(player, groupFee);
  if (fee === null) {
    throw new PaymentError('price_not_set', 422, 'No fee is set for this child; the academy must set it.');
  }
  return fee;
}

/** The bill to pay: the one asked for, or this month's (created if missing). */
async function resolveBill(player: Player, billId: string | undefined, fee: number) {
  const db = adminDb();
  const bills = db.collection('billingRecords');

  if (billId) {
    const ref = bills.doc(billId);
    const snap = await ref.get();
    const bill = snap.data() as BillingRecord | undefined;
    if (!bill || bill.playerId !== player.id) throw new PaymentError('not_found', 404, 'Bill not found.');
    if (bill.status === 'paid') throw new PaymentError('already_paid', 409, 'This bill is already paid.');
    return { ref, bill };
  }

  const period = getTbilisiBillingPeriod();
  const existing = await bills.where('playerId', '==', player.id).get();
  const current = existing.docs.find((d) => d.get('month') === period.month && d.get('year') === period.year);
  if (current) {
    const bill = current.data() as BillingRecord;
    if (bill.status === 'paid') throw new PaymentError('already_paid', 409, 'This month is already paid.');
    return { ref: current.ref, bill };
  }

  // No bill for this month yet: create it. A fixed id means two clicks cannot create two bills.
  const paddedMonth = period.dueDate.slice(5, 7);
  const id = `bill-${period.year}${paddedMonth}-${player.id}`;
  const bill: BillingRecord = {
    id,
    playerId: player.id,
    parentEmail: (player.parentEmail || '').trim().toLowerCase(),
    playerName: `${player.firstName} ${player.lastName}`.trim(),
    groupName: player.groupName,
    month: period.month,
    year: period.year,
    amount: fee,
    status: 'pending',
    dueDate: period.dueDate,
    trainingType: player.isIndividualTraining ? 'individual' : 'standard',
    receiptNumber: `INV-${period.year}-${paddedMonth}-${player.id.slice(-6).toUpperCase()}`,
  };
  const ref = bills.doc(id);
  await ref.create(bill).catch(async (e: unknown) => {
    // Created by a parallel request a moment ago: use that one.
    if ((e as { code?: number }).code !== 6) throw e; // 6 = ALREADY_EXISTS
  });
  const snap = await ref.get();
  const saved = snap.data() as BillingRecord;
  if (saved.status === 'paid') throw new PaymentError('already_paid', 409, 'This month is already paid.');
  return { ref, bill: saved };
}

export interface StartPaymentInput {
  caller: { uid: string; email: string };
  playerId: string;
  billId?: string;
  /** Where the bank sends its server-to-server result (must be https). */
  callbackUrl: string;
  /** Base address the parent comes back to, e.g. https://example.ge */
  returnBaseUrl: string;
}

export async function startPayment(input: StartPaymentInput): Promise<{ ref: string; redirectUrl: string }> {
  const db = adminDb();
  const playerSnap = await db.collection('players').doc(input.playerId).get();
  const player = playerSnap.exists ? ({ ...(playerSnap.data() as Player), id: playerSnap.id }) : null;
  if (!player) throw new PaymentError('not_found', 404, 'Player not found.');
  if (!input.caller.email || (player.parentEmail || '').trim().toLowerCase() !== input.caller.email) {
    throw new PaymentError('forbidden', 403, 'This child is not registered with your account.');
  }

  const fee = await resolveFee(player);
  const { ref: billRef, bill } = await resolveBill(player, input.billId, fee);

  // Same bill, same amount, page still open for a while: send the parent back to the same bank page
  // instead of opening a second order that could be paid twice.
  const pending = (bill as BillingRecord & { pendingOrder?: { ref: string; redirectUrl: string; expiresAt: number; amount: number } }).pendingOrder;
  if (pending && pending.expiresAt > Date.now() + 3 * 60_000 && sameAmount(pending.amount, fee)) {
    return { ref: pending.ref, redirectUrl: pending.redirectUrl };
  }

  const ref = makeOrderRef();
  const returnUrl = (result: 'success' | 'fail') =>
    `${input.returnBaseUrl}/payment/result?ref=${encodeURIComponent(ref)}&r=${result}`;

  let order;
  try {
    order = await createOrder({
      externalOrderId: ref,
      callbackUrl: input.callbackUrl,
      successUrl: returnUrl('success'),
      failUrl: returnUrl('fail'),
      amount: fee,
      item: {
        productId: player.groupId || 'individual',
        description: `${bill.groupName} — ${bill.month} ${bill.year} — ${bill.playerName}`.slice(0, 200),
      },
      ttlMinutes: ORDER_TTL_MINUTES,
    });
  } catch (e) {
    Sentry.captureException(e, { tags: { area: 'payments', step: 'create-order' } });
    throw new PaymentError('bank_error', 502, 'The bank could not start the payment.');
  }

  const now = Date.now();
  const expiresAt = now + ORDER_TTL_MINUTES * 60_000;
  const payment: PaymentDoc = {
    ref,
    bogOrderId: order.orderId,
    billId: billRef.id,
    playerId: player.id,
    playerName: bill.playerName,
    groupName: bill.groupName,
    month: bill.month,
    year: bill.year,
    uid: input.caller.uid,
    parentEmail: input.caller.email,
    amount: fee,
    currency: 'GEL',
    status: 'created',
    redirectUrl: order.redirectUrl,
    createdAt: now,
    expiresAt,
    updatedAt: now,
  };

  const batch = db.batch();
  batch.set(db.collection('payments').doc(ref), payment);
  batch.set(
    billRef,
    { amount: fee, pendingOrder: { ref, redirectUrl: order.redirectUrl, expiresAt, amount: fee } },
    { merge: true }
  );
  await batch.commit();

  return { ref, redirectUrl: order.redirectUrl };
}

/** Applies the bank's payment details to our records. Safe to call any number of times. */
export async function applyReceipt(ref: string, receipt: BogReceipt): Promise<PaymentDoc | null> {
  const db = adminDb();
  const paymentRef = db.collection('payments').doc(ref);

  return db.runTransaction(async (tx) => {
    const paymentSnap = await tx.get(paymentRef);
    if (!paymentSnap.exists) return null;
    const payment = paymentSnap.data() as PaymentDoc;

    const billRef = db.collection('billingRecords').doc(payment.billId);
    const playerRef = db.collection('players').doc(payment.playerId);
    const [billSnap, playerSnap] = await Promise.all([tx.get(billRef), tx.get(playerRef)]);
    const bill = billSnap.data() as (BillingRecord & { paymentRef?: string; pendingOrder?: { ref?: string } }) | undefined;

    const now = Date.now();
    const units = receipt.purchase_units || {};
    const matches =
      receipt.order_id === payment.bogOrderId &&
      (receipt.external_order_id ?? ref) === ref &&
      (units.currency_code ?? 'GEL') === 'GEL' &&
      sameAmount(units.request_amount, payment.amount);

    if (!matches) {
      Sentry.captureMessage(`Payment ${ref}: bank details do not match our order`, {
        level: 'error',
        tags: { area: 'payments' },
        extra: { orderId: payment.bogOrderId, receiptOrderId: receipt.order_id, amount: payment.amount, units },
      });
      const update = { status: 'mismatch', updatedAt: now };
      tx.update(paymentRef, update);
      return { ...payment, ...update };
    }

    const status = receipt.order_status?.key || payment.status;
    const detail = receipt.payment_detail || {};
    const method = toPaymentMethod(detail.transfer_method?.key, detail.card_type);
    const transactionId = detail.transaction_id || receipt.order_id;
    const update: Partial<PaymentDoc> = {
      status,
      updatedAt: now,
      paymentMethod: method,
      transactionId,
      ...(detail.code ? { bankCode: detail.code } : {}),
      ...(detail.code_description ? { bankMessage: detail.code_description } : {}),
      ...(receipt.reject_reason ? { rejectReason: receipt.reject_reason } : {}),
      ...(units.transfer_amount !== undefined ? { transferAmount: Number(units.transfer_amount) } : {}),
      ...(units.refund_amount !== undefined ? { refundAmount: Number(units.refund_amount) } : {}),
    };

    const paidLike = status === 'completed' || status === 'refunded' || status === 'refunded_partially';
    if (paidLike && !payment.appliedToBill && bill) {
      if (bill.status === 'paid' && bill.paymentRef !== ref) {
        // Already paid some other way (another order or cash): keep the bill, flag the money for a refund.
        update.duplicate = true;
        Sentry.captureMessage(`Payment ${ref}: bill ${payment.billId} was already paid; refund needed`, {
          level: 'warning',
          tags: { area: 'payments' },
        });
      } else {
        const today = tbilisiToday().ymd;
        tx.set(
          billRef,
          {
            status: 'paid',
            paidAt: today,
            paymentMethod: method,
            transactionId,
            amount: payment.amount,
            bogOrderId: payment.bogOrderId,
            paymentRef: ref,
            pendingOrder: FieldValue.delete(),
          },
          { merge: true }
        );
        if (playerSnap.exists) {
          tx.update(playerRef, { paymentStatus: 'paid', lastPaymentDate: today });
        }
        update.appliedToBill = true;
      }
    } else if (status === 'rejected' && bill?.pendingOrder?.ref === ref) {
      tx.set(billRef, { pendingOrder: FieldValue.delete() }, { merge: true });
    }

    if ((status === 'refunded' || status === 'refunded_partially') && (payment.appliedToBill || update.appliedToBill)) {
      tx.set(billRef, { refundedAmount: Number(units.refund_amount ?? 0) }, { merge: true });
    }

    tx.update(paymentRef, update);
    return { ...payment, ...update };
  });
}

/** Asks the bank for the order's details and applies them. */
export async function syncPayment(ref: string): Promise<PaymentDoc | null> {
  const snap = await adminDb().collection('payments').doc(ref).get();
  if (!snap.exists) return null;
  const payment = snap.data() as PaymentDoc;
  const receipt = await getReceipt(payment.bogOrderId);
  return applyReceipt(ref, receipt);
}

export async function getPayment(ref: string): Promise<PaymentDoc | null> {
  const snap = await adminDb().collection('payments').doc(ref).get();
  return snap.exists ? (snap.data() as PaymentDoc) : null;
}

/** Finds our reference for a bank order id (when a callback carries no external_order_id). */
export async function findRefByOrderId(orderId: string): Promise<string | null> {
  const found = await adminDb().collection('payments').where('bogOrderId', '==', orderId).limit(1).get();
  return found.empty ? null : found.docs[0].id;
}

export { isFinalStatus };
