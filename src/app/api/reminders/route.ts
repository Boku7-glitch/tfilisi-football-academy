import { NextRequest, NextResponse } from 'next/server';
import * as Sentry from '@sentry/nextjs';
import { sendManualReminders } from '@/lib/server/billing';
import { adminDb, isFirebaseAdminConfigured, verifyCaller } from '@/lib/server/firebaseAdmin';
import { isMailConfigured } from '@/lib/server/mailer';

// A coach/admin sends payment reminders from the admin panel. Body: { playerIds: string[] }.
// Addresses, amounts and debts are read from the database, never from the request.

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  if (!isFirebaseAdminConfigured() || !isMailConfigured()) {
    return NextResponse.json({ ok: false, error: 'not_configured' }, { status: 503 });
  }
  const caller = await verifyCaller(req.headers.get('authorization'));
  if (!caller) return NextResponse.json({ ok: false, error: 'not_signed_in' }, { status: 401 });

  let playerIds: string[] = [];
  try {
    const body = (await req.json()) as { playerIds?: unknown };
    if (Array.isArray(body.playerIds)) {
      playerIds = body.playerIds.filter((id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 200);
    }
  } catch {
    // handled below
  }
  if (playerIds.length === 0 || playerIds.length > 1000) {
    return NextResponse.json({ ok: false, error: 'bad_request' }, { status: 400 });
  }

  try {
    const role = (await adminDb().collection('users').doc(caller.uid).get()).get('role');
    if (role !== 'admin' && role !== 'coach') {
      return NextResponse.json({ ok: false, error: 'forbidden' }, { status: 403 });
    }
    return NextResponse.json({ ok: true, ...(await sendManualReminders(playerIds)) });
  } catch (e) {
    Sentry.captureException(e, { tags: { area: 'billing', step: 'reminders' } });
    return NextResponse.json({ ok: false, error: 'server_error' }, { status: 500 });
  }
}
