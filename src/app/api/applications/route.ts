import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import * as Sentry from '@sentry/nextjs';
import type { Application } from '@/lib/applications/types';
import { adminDb, isFirebaseAdminConfigured } from '@/lib/server/firebaseAdmin';
import { emailLayout, escapeHtml, isMailConfigured, sendMail } from '@/lib/server/mailer';

// The contact page's application form. Visitors have no account, so the browser cannot write to
// Firestore (see firestore.rules); this route stores the application for the admin panel and emails
// the academy. It answers ok only if at least one of the two worked, so an application is never
// lost while the parent is told it was sent.

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_VISITOR = 5;
const MAX_TOTAL = 40;
// Per server instance: enough to stop a simple script from flooding the academy's inbox.
const recent: { ip: string; at: number }[] = [];

function allowed(ip: string): boolean {
  const now = Date.now();
  while (recent.length > 0 && now - recent[0].at > WINDOW_MS) recent.shift();
  if (recent.length >= MAX_TOTAL || recent.filter((r) => r.ip === ip).length >= MAX_PER_VISITOR) return false;
  recent.push({ ip, at: now });
  return true;
}

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await req.json();
    if (typeof parsed !== 'object' || parsed === null) throw new Error('not an object');
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: 'bad_request' }, { status: 400 });
  }

  // A field people cannot see; only bots fill it in. Pretend it worked.
  if (text(body.website, 10)) return NextResponse.json({ ok: true });

  const application: Application = {
    id: `app-${randomUUID()}`,
    childName: text(body.childName, 100),
    birthYear: Number(body.birthYear),
    parentName: text(body.parentName, 100),
    parentPhone: text(body.parentPhone, 30),
    locationId: text(body.locationId, 100),
    locationName: text(body.locationName, 200),
    category: text(body.category, 40),
    status: 'new',
    createdAt: Date.now(),
  };
  const digits = application.parentPhone.replace(/\D/g, '').length;
  const thisYear = new Date().getFullYear();
  if (
    application.childName.length < 2 ||
    application.parentName.length < 2 ||
    digits < 9 ||
    digits > 15 ||
    !Number.isInteger(application.birthYear) ||
    application.birthYear < thisYear - 25 ||
    application.birthYear > thisYear
  ) {
    return NextResponse.json({ ok: false, error: 'invalid' }, { status: 400 });
  }

  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  if (!allowed(ip)) return NextResponse.json({ ok: false, error: 'too_many' }, { status: 429 });

  const jobs: Promise<unknown>[] = [];
  if (isFirebaseAdminConfigured()) {
    jobs.push((async () => adminDb().collection('applications').doc(application.id).create({ ...application }))());
  }
  if (isMailConfigured()) {
    const rows: [string, string][] = [
      ['ბავშვი', application.childName],
      ['დაბადების წელი', String(application.birthYear)],
      ['მშობელი', application.parentName],
      ['ტელეფონი', application.parentPhone],
      ['ფილიალი', application.locationName || '—'],
      ['პროგრამა', application.category || '—'],
    ];
    jobs.push(
      sendMail({
        to: process.env.ACADEMY_NOTIFY_EMAIL || process.env.GMAIL_USER!,
        subject: `ახალი განაცხადი: ${application.childName}`,
        html: emailLayout(
          'ახალი განაცხადი საიტიდან',
          rows.map(([k, v]) => `<p style="margin: 6px 0;"><strong>${k}:</strong> ${escapeHtml(v)}</p>`).join('')
        ),
      })
    );
  }
  if (jobs.length === 0) return NextResponse.json({ ok: false, error: 'not_configured' }, { status: 503 });

  const results = await Promise.allSettled(jobs);
  for (const r of results) {
    if (r.status === 'rejected') Sentry.captureException(r.reason, { tags: { area: 'applications' } });
  }
  if (!results.some((r) => r.status === 'fulfilled')) {
    return NextResponse.json({ ok: false, error: 'server_error' }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
