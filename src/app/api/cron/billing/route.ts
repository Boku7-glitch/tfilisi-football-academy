import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import * as Sentry from '@sentry/nextjs';
import { runDailyBilling } from '@/lib/server/billing';
import { isFirebaseAdminConfigured } from '@/lib/server/firebaseAdmin';

// Run once a day by Vercel Cron (vercel.json): creates monthly bills and emails payment reminders.
// Vercel sends "Authorization: Bearer <CRON_SECRET>"; nobody else can start it.

export const maxDuration = 60;

function authorized(req: NextRequest, secret: string): boolean {
  const given = Buffer.from(req.headers.get('authorization') || '');
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !isFirebaseAdminConfigured()) {
    return NextResponse.json({ ok: false, error: 'not_configured' }, { status: 503 });
  }
  if (!authorized(req, secret)) return NextResponse.json({ ok: false }, { status: 401 });
  try {
    return NextResponse.json({ ok: true, ...(await runDailyBilling()) });
  } catch (e) {
    Sentry.captureException(e, { tags: { area: 'billing', step: 'cron' } });
    return NextResponse.json({ ok: false, error: 'server_error' }, { status: 500 });
  }
}
