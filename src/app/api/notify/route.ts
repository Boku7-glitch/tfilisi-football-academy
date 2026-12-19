import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';

// Sends the welcome / sign-in email. Who it goes to is never taken from the request body:
// the caller must send their Firebase ID token, we ask Firebase whose account it is, and we
// email that account's own address only. This keeps the academy Gmail from being usable to
// send mail to arbitrary people.

type NotifyType = 'signup' | 'signin';

// A welcome email only right after the account was created; a sign-in email only right after
// a sign-in. Replaying an old token cannot be used to send more mail.
const SIGNUP_WINDOW_MS = 10 * 60 * 1000;
const SIGNIN_WINDOW_MS = 2 * 60 * 1000;
// Extra brake per account (per server instance).
const MIN_INTERVAL_MS = 60 * 1000;
const lastSentByUid = new Map<string, number>();

interface FirebaseAccount {
  localId: string;
  email?: string;
  emailVerified?: boolean;
  displayName?: string;
  createdAt?: string; // ms since epoch, as a string
  lastLoginAt?: string; // ms since epoch, as a string
}

async function lookUpAccount(idToken: string): Promise<FirebaseAccount | null> {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!apiKey) return null;

  // Firebase Auth REST API: returns the account only if the ID token is valid and unexpired.
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
      cache: 'no-store',
    }
  );
  if (!res.ok) return null;
  const data = (await res.json()) as { users?: FirebaseAccount[] };
  return data.users?.[0] ?? null;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isRecent(msSinceEpoch: string | undefined, windowMs: number): boolean {
  const t = Number(msSinceEpoch);
  return Number.isFinite(t) && Date.now() - t >= -60_000 && Date.now() - t <= windowMs;
}

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice('Bearer '.length).trim() : '';
    if (!idToken) {
      return NextResponse.json({ ok: false, error: 'Not signed in' }, { status: 401 });
    }

    let type: NotifyType | undefined;
    try {
      const body = (await req.json()) as { type?: unknown };
      if (body.type === 'signup' || body.type === 'signin') type = body.type;
    } catch {
      // fall through to the 400 below
    }
    if (!type) {
      return NextResponse.json({ ok: false, error: 'Invalid type' }, { status: 400 });
    }

    const account = await lookUpAccount(idToken);
    if (!account?.email) {
      return NextResponse.json({ ok: false, error: 'Not signed in' }, { status: 401 });
    }

    const isSignup = type === 'signup';
    const fresh = isSignup
      ? isRecent(account.createdAt, SIGNUP_WINDOW_MS)
      : isRecent(account.lastLoginAt, SIGNIN_WINDOW_MS);
    const lastSent = lastSentByUid.get(account.localId) ?? 0;
    if (!fresh || Date.now() - lastSent < MIN_INTERVAL_MS) {
      return NextResponse.json({ ok: false, skipped: true }, { status: 429 });
    }

    const gmailUser = process.env.GMAIL_USER;
    const gmailPass = process.env.GMAIL_APP_PASSWORD;
    if (!gmailUser || !gmailPass) {
      return NextResponse.json({ ok: false, skipped: true, reason: 'Email is not configured' });
    }

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: gmailUser,
        pass: gmailPass,
      },
    });

    const email = account.email;
    const displayName = escapeHtml(account.displayName?.trim().slice(0, 80) || 'აკადემიის წევრი');
    const safeEmail = escapeHtml(email);

    const subject = isSignup
      ? 'მოგესალმებით თბილისის ფეხბურთის აკადემიაში! ⚽'
      : 'წარმატებული ავტორიზაცია — თბილისის ფეხბურთის აკადემია';

    const html = isSignup
      ? `
        <div style="font-family: sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; background: #0f172a; color: #f8fafc; border-radius: 12px;">
          <h2 style="color: #34d399; margin-top: 0;">გამარჯობა, ${displayName}!</h2>
          <p>თქვენი რეგისტრაცია <strong>თბილისის ფეხბურთის აკადემიის</strong> პორტალზე წარმატებით დასრულდა.</p>
          <p>ახლა უკვე შეგიძლიათ შეხვიდეთ თქვენს პორტალში, ნახოთ ჯგუფის განრიგი და აკონტროლოთ დასწრება.</p>
          <hr style="border-color: #334155; margin: 20px 0;" />
          <p style="font-size: 12px; color: #94a3b8;">თბილისის ფეხბურთის აკადემია • ავტომატური შეტყობინება</p>
        </div>
      `
      : `
        <div style="font-family: sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; background: #0f172a; color: #f8fafc; border-radius: 12px;">
          <h2 style="color: #38bdf8; margin-top: 0;">ავტორიზაცია დაფიქსირდა</h2>
          <p>გამარჯობა, ${displayName}! თქვენს ანგარიშზე (${safeEmail}) განხორციელდა წარმატებული შესვლა.</p>
          <p style="font-size: 13px; color: #cbd5e1;">თუ ეს თქვენ არ ყოფილხართ, გთხოვთ დაუყოვნებლივ შეცვალოთ პაროლი.</p>
          <hr style="border-color: #334155; margin: 20px 0;" />
          <p style="font-size: 12px; color: #94a3b8;">თბილისის ფეხბურთის აკადემია • ავტომატური შეტყობინება</p>
        </div>
      `;

    lastSentByUid.set(account.localId, Date.now());
    await transporter.sendMail({
      from: `"Tbilisi Football Academy" <${gmailUser}>`,
      to: email,
      subject,
      html,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Gmail notify error:', error);
    return NextResponse.json({ ok: false, error: 'Failed to send email' }, { status: 500 });
  }
}
