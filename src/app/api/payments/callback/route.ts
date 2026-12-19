import { NextRequest, NextResponse } from 'next/server';
import * as Sentry from '@sentry/nextjs';
import { verifyCallbackSignature } from '@/lib/server/bog';
import { findRefByOrderId, syncPayment } from '@/lib/server/payments';
import { isValidOrderRef } from '@/lib/payments/rules';

// Bank of Georgia's server-to-server result notification (the callback_url of every order).
//
// The signature is checked on the raw body before anything is parsed, as the bank requires. Even a
// correctly signed callback is not applied as it is: we fetch the order's details from the bank
// ourselves (syncPayment) and apply those. Answering 200 tells the bank the callback was received.

export async function POST(req: NextRequest) {
  const raw = await req.text();

  const signature = req.headers.get('callback-signature');
  if (signature && !verifyCallbackSignature(raw, signature)) {
    Sentry.captureMessage('BOG callback with an invalid signature', { level: 'warning', tags: { area: 'payments' } });
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  let orderId = '';
  let externalId = '';
  try {
    const parsed = JSON.parse(raw) as { body?: { order_id?: unknown; external_order_id?: unknown } };
    if (typeof parsed.body?.order_id === 'string') orderId = parsed.body.order_id;
    if (typeof parsed.body?.external_order_id === 'string') externalId = parsed.body.external_order_id;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  try {
    const ref = isValidOrderRef(externalId) ? externalId : orderId ? await findRefByOrderId(orderId) : null;
    if (!ref) {
      // Not one of ours (or a test call): nothing to do, and no reason for the bank to retry.
      return NextResponse.json({ ok: true });
    }
    await syncPayment(ref);
    return NextResponse.json({ ok: true });
  } catch (e) {
    // Not answering 200 lets the bank know it failed; the result page also re-checks with the bank.
    Sentry.captureException(e, { tags: { area: 'payments', step: 'callback' } });
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
