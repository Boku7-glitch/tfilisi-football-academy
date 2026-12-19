import { NextRequest, NextResponse } from 'next/server';
import * as Sentry from '@sentry/nextjs';
import { isFirebaseAdminConfigured, verifyCaller } from '@/lib/server/firebaseAdmin';
import { isBogConfigured } from '@/lib/server/bog';
import { PaymentError, startPayment } from '@/lib/server/payments';

// Starts a Bank of Georgia payment for one of the caller's children and returns the bank page to open.
// Body: { playerId: string, billId?: string }. Without billId, this month's bill is paid.

function siteBase(req: NextRequest): string {
  const origin = req.nextUrl.origin;
  const host = req.nextUrl.hostname;
  // On a local test server, come back to it; everywhere else use the site's public address.
  if (host === 'localhost' || host === '127.0.0.1') return origin;
  return (process.env.NEXT_PUBLIC_SITE_URL || origin).replace(/\/+$/, '');
}

export async function POST(req: NextRequest) {
  if (!isBogConfigured() || !isFirebaseAdminConfigured()) {
    return NextResponse.json({ ok: false, error: 'not_configured' }, { status: 503 });
  }

  const caller = await verifyCaller(req.headers.get('authorization'));
  if (!caller) return NextResponse.json({ ok: false, error: 'not_signed_in' }, { status: 401 });

  let playerId = '';
  let billId: string | undefined;
  try {
    const body = (await req.json()) as { playerId?: unknown; billId?: unknown };
    if (typeof body.playerId === 'string') playerId = body.playerId.trim();
    if (typeof body.billId === 'string' && body.billId.trim()) billId = body.billId.trim();
  } catch {
    // handled below
  }
  if (!playerId || playerId.length > 200 || (billId && billId.length > 200)) {
    return NextResponse.json({ ok: false, error: 'bad_request' }, { status: 400 });
  }

  // The bank must reach the callback over https, so it always goes to the public address.
  const publicBase = (process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin).replace(/\/+$/, '');

  try {
    const { ref, redirectUrl } = await startPayment({
      caller,
      playerId,
      billId,
      callbackUrl: `${publicBase}/api/payments/callback`,
      returnBaseUrl: siteBase(req),
    });
    return NextResponse.json({ ok: true, ref, redirectUrl });
  } catch (e) {
    if (e instanceof PaymentError) {
      return NextResponse.json({ ok: false, error: e.code }, { status: e.httpStatus });
    }
    Sentry.captureException(e, { tags: { area: 'payments', step: 'create' } });
    return NextResponse.json({ ok: false, error: 'server_error' }, { status: 500 });
  }
}
