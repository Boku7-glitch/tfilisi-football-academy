import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DELETE, FakeFirestore } from './helpers/fakeFirestore';
import type { BogReceipt } from '@/lib/server/bog';

// The money logic in lib/server/payments.ts, against an in-memory Firestore and a fake bank.

const h = vi.hoisted(() => ({
  db: null as unknown as import('./helpers/fakeFirestore').FakeFirestore,
  createOrder: vi.fn(),
  getReceipt: vi.fn(),
}));

vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock('firebase-admin/firestore', async () => {
  const { DELETE: sentinel } = await import('./helpers/fakeFirestore');
  return { FieldValue: { delete: () => sentinel } };
});
vi.mock('@/lib/server/firebaseAdmin', () => ({ adminDb: () => h.db }));
vi.mock('@/lib/server/bog', () => ({ createOrder: h.createOrder, getReceipt: h.getReceipt }));

const { applyReceipt, startPayment, PaymentError } = await import('@/lib/server/payments');

const PARENT = { uid: 'u1', email: 'parent@example.com' };
const REF = 'TFA-261220-ABCDEF';

function seed(extra: Record<string, Record<string, unknown>> = {}) {
  h.db = new FakeFirestore({
    'teamGroups/vaz-u12': { id: 'vaz-u12', name: 'U-12', monthlyFee: 150 },
    'players/pl-1': {
      id: 'pl-1',
      firstName: 'ნიკა',
      lastName: 'ბერიძე',
      groupId: 'vaz-u12',
      groupName: 'U-12',
      parentEmail: 'parent@example.com',
      monthlyFee: 1, // written by the parent's browser: must be ignored
      isIndividualTraining: false,
      paymentStatus: 'pending',
    },
    'billingRecords/bill-1': {
      id: 'bill-1',
      playerId: 'pl-1',
      parentEmail: 'parent@example.com',
      playerName: 'ნიკა ბერიძე',
      groupName: 'U-12',
      month: 'დეკემბერი',
      year: 2026,
      amount: 150,
      status: 'pending',
      dueDate: '2026-12-25',
      pendingOrder: { ref: REF, redirectUrl: 'https://payment.bog.ge/?order_id=bog-1', expiresAt: 0, amount: 150 },
    },
    [`payments/${REF}`]: {
      ref: REF,
      bogOrderId: 'bog-1',
      billId: 'bill-1',
      playerId: 'pl-1',
      uid: 'u1',
      amount: 150,
      currency: 'GEL',
      status: 'created',
    },
    ...extra,
  });
}

function receipt(over: Partial<BogReceipt> = {}): BogReceipt {
  return {
    order_id: 'bog-1',
    external_order_id: REF,
    order_status: { key: 'completed' },
    purchase_units: { request_amount: '150.0', transfer_amount: '150.0', currency_code: 'GEL' },
    payment_detail: { transfer_method: { key: 'card' }, card_type: 'visa', transaction_id: '230513868679', code: '100' },
    ...over,
  };
}

describe('applyReceipt', () => {
  beforeEach(() => seed());

  it('marks the bill and the child as paid when the bank says completed', async () => {
    const result = await applyReceipt(REF, receipt());
    expect(result?.status).toBe('completed');
    const bill = h.db.data('billingRecords/bill-1')!;
    expect(bill.status).toBe('paid');
    expect(bill.paymentMethod).toBe('visa');
    expect(bill.transactionId).toBe('230513868679');
    expect(bill.paymentRef).toBe(REF);
    expect(bill.pendingOrder).toBeUndefined();
    expect(h.db.data('players/pl-1')!.paymentStatus).toBe('paid');
    expect(h.db.data(`payments/${REF}`)!.appliedToBill).toBe(true);
  });

  it('is safe to apply twice (callback + result page)', async () => {
    await applyReceipt(REF, receipt());
    const firstPaidAt = h.db.data('billingRecords/bill-1')!.paidAt;
    await applyReceipt(REF, receipt());
    expect(h.db.data('billingRecords/bill-1')!.paidAt).toBe(firstPaidAt);
    expect(h.db.data(`payments/${REF}`)!.duplicate).toBeUndefined();
  });

  it('does not mark anything paid when the amount differs from our order', async () => {
    await applyReceipt(REF, receipt({ purchase_units: { request_amount: '1.0', currency_code: 'GEL' } }));
    expect(h.db.data(`payments/${REF}`)!.status).toBe('mismatch');
    expect(h.db.data('billingRecords/bill-1')!.status).toBe('pending');
    expect(h.db.data('players/pl-1')!.paymentStatus).toBe('pending');
  });

  it('does not accept the details of a different order', async () => {
    await applyReceipt(REF, receipt({ order_id: 'bog-2' }));
    expect(h.db.data(`payments/${REF}`)!.status).toBe('mismatch');
    expect(h.db.data('billingRecords/bill-1')!.status).toBe('pending');
  });

  it('flags a payment for a bill that was already paid (e.g. in cash) instead of overwriting it', async () => {
    seed({ 'billingRecords/bill-1': { id: 'bill-1', playerId: 'pl-1', status: 'paid', paymentMethod: 'cash', amount: 150 } });
    await applyReceipt(REF, receipt());
    expect(h.db.data(`payments/${REF}`)!.duplicate).toBe(true);
    expect(h.db.data('billingRecords/bill-1')!.paymentMethod).toBe('cash');
  });

  it('leaves the bill unpaid and frees it for a new attempt when rejected', async () => {
    await applyReceipt(REF, receipt({ order_status: { key: 'rejected' }, payment_detail: { code: '107', code_description: 'Insufficient funds' } }));
    const bill = h.db.data('billingRecords/bill-1')!;
    expect(bill.status).toBe('pending');
    expect(bill.pendingOrder).toBeUndefined();
    expect(h.db.data(`payments/${REF}`)!.bankMessage).toBe('Insufficient funds');
  });

  it('records a refund on the bill', async () => {
    await applyReceipt(REF, receipt());
    await applyReceipt(REF, receipt({ order_status: { key: 'refunded' }, purchase_units: { request_amount: '150', transfer_amount: '150', refund_amount: '150', currency_code: 'GEL' } }));
    expect(h.db.data('billingRecords/bill-1')!.refundedAmount).toBe(150);
  });

  it('ignores unknown references', async () => {
    expect(await applyReceipt('TFA-000000-ZZZZZZ', receipt())).toBeNull();
  });
});

describe('startPayment', () => {
  const urls = { callbackUrl: 'https://example.ge/api/payments/callback', returnBaseUrl: 'https://example.ge' };

  beforeEach(() => {
    seed();
    h.createOrder.mockReset();
    h.createOrder.mockResolvedValue({ orderId: 'bog-new', redirectUrl: 'https://payment.bog.ge/?order_id=bog-new' });
  });

  it("charges the group's fee, not the fee the parent's browser wrote", async () => {
    const { redirectUrl, ref } = await startPayment({ caller: PARENT, playerId: 'pl-1', billId: 'bill-1', ...urls });
    expect(redirectUrl).toBe('https://payment.bog.ge/?order_id=bog-new');
    expect(h.createOrder.mock.calls[0][0].amount).toBe(150);
    expect(h.createOrder.mock.calls[0][0].successUrl).toBe(`https://example.ge/payment/result?ref=${ref}&r=success`);
    expect(h.db.data(`payments/${ref}`)).toMatchObject({ amount: 150, billId: 'bill-1', uid: 'u1', status: 'created' });
  });

  it("refuses someone else's child", async () => {
    await expect(
      startPayment({ caller: { uid: 'u2', email: 'other@example.com' }, playerId: 'pl-1', ...urls })
    ).rejects.toMatchObject({ code: 'forbidden' });
    expect(h.createOrder).not.toHaveBeenCalled();
  });

  it('refuses a bill that is already paid', async () => {
    seed({ 'billingRecords/bill-1': { id: 'bill-1', playerId: 'pl-1', status: 'paid' } });
    await expect(startPayment({ caller: PARENT, playerId: 'pl-1', billId: 'bill-1', ...urls })).rejects.toBeInstanceOf(PaymentError);
  });

  it("creates this month's bill when there is none", async () => {
    seed();
    h.db.store.delete('billingRecords/bill-1');
    const { ref } = await startPayment({ caller: PARENT, playerId: 'pl-1', ...urls });
    const billId = h.db.data(`payments/${ref}`)!.billId as string;
    expect(billId).toMatch(/^bill-\d{6}-pl-1$/);
    expect(h.db.data(`billingRecords/${billId}`)).toMatchObject({ status: 'pending', amount: 150, parentEmail: 'parent@example.com' });
  });

  it('sends the parent back to the same bank page while it is still open', async () => {
    seed({
      'billingRecords/bill-1': {
        id: 'bill-1',
        playerId: 'pl-1',
        status: 'pending',
        pendingOrder: { ref: REF, redirectUrl: 'https://payment.bog.ge/?order_id=bog-1', expiresAt: Date.now() + 15 * 60_000, amount: 150 },
      },
    });
    const result = await startPayment({ caller: PARENT, playerId: 'pl-1', billId: 'bill-1', ...urls });
    expect(result).toEqual({ ref: REF, redirectUrl: 'https://payment.bog.ge/?order_id=bog-1' });
    expect(h.createOrder).not.toHaveBeenCalled();
  });

  it('charges a staff-set fee', async () => {
    seed();
    h.db.store.set('players/pl-1', { ...h.db.data('players/pl-1')!, monthlyFee: 120, feeSetByStaff: true });
    await startPayment({ caller: PARENT, playerId: 'pl-1', billId: 'bill-1', ...urls });
    expect(h.createOrder.mock.calls[0][0].amount).toBe(120);
  });
});

// Keep the sentinel import used (FieldValue.delete() returns it inside the code under test).
void DELETE;
