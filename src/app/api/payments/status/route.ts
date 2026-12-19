import { NextRequest, NextResponse } from 'next/server';
import * as Sentry from '@sentry/nextjs';
import { isFirebaseAdminConfigured, verifyCaller } from '@/lib/server/firebaseAdmin';
import { isBogConfigured } from '@/lib/server/bog';
import { getPayment, isFinalStatus, syncPayment, type PaymentDoc } from '@/lib/server/payments';
import { isValidOrderRef } from '@/lib/payments/rules';

// The result of one of the caller's payments (/payment/result shows it).
// While the order is not final, the bank is asked directly, so a late or lost callback does not
// leave the parent looking at "processing" (the docs' "Get Payment Details" fallback).

function publicView(p: PaymentDoc) {
  return {
    ref: p.ref,
    status: p.status,
    amount: p.amount,
    currency: p.currency,
    playerName: p.playerName,
    groupName: p.groupName,
    month: p.month,
    year: p.year,
    paymentMethod: p.paymentMethod ?? null,
    transactionId: p.status === 'completed' ? (p.transactionId ?? null) : null,
    bankMessage: p.status === 'rejected' ? (p.bankMessage ?? null) : null,
    expiresAt: p.expiresAt,
  };
}

export async function GET(req: NextRequest) {
  if (!isBogConfigured() || !isFirebaseAdminConfigured()) {
    return NextResponse.json({ ok: false, error: 'not_configured' }, { status: 503 });
  }

  const caller = await verifyCaller(req.headers.get('authorization'));
  if (!caller) return NextResponse.json({ ok: false, error: 'not_signed_in' }, { status: 401 });

  const ref = req.nextUrl.searchParams.get('ref');
  if (!isValidOrderRef(ref)) return NextResponse.json({ ok: false, error: 'bad_request' }, { status: 400 });

  try {
    let payment = await getPayment(ref);
    if (!payment || payment.uid !== caller.uid) {
      return NextResponse.json({ ok: false, error: 'not_found' }, { status: 404 });
    }
    if (!isFinalStatus(payment.status) && payment.status !== 'mismatch') {
      payment = (await syncPayment(ref)) ?? payment;
    }
    return NextResponse.json({ ok: true, payment: publicView(payment) });
  } catch (e) {
    Sentry.captureException(e, { tags: { area: 'payments', step: 'status' } });
    return NextResponse.json({ ok: false, error: 'server_error' }, { status: 500 });
  }
}
