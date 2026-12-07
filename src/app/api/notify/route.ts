import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';

interface NotifyPayload {
  type: 'signup' | 'signin';
  email: string;
  fullName?: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as NotifyPayload;
    const { type, email, fullName } = body;

    if (!email || !type) {
      return NextResponse.json({ ok: false, error: 'Missing email or type' }, { status: 400 });
    }

    const gmailUser = process.env.GMAIL_USER;
    const gmailPass = process.env.GMAIL_APP_PASSWORD;

    if (!gmailUser || !gmailPass) {
      return NextResponse.json({
        ok: false,
        skipped: true,
        reason: 'GMAIL_USER or GMAIL_APP_PASSWORD is not configured in .env.local',
      });
    }

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: gmailUser,
        pass: gmailPass,
      },
    });

    const displayName = fullName?.trim() || 'აკადემიის წევრი';
    const isSignup = type === 'signup';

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
          <p>გამარჯობა, ${displayName}! თქვენს ანგარიშზე (${email}) განხორციელდა წარმატებული შესვლა.</p>
          <p style="font-size: 13px; color: #cbd5e1;">თუ ეს თქვენ არ ყოფილხართ, გთხოვთ დაუყოვნებლივ შეცვალოთ პაროლი.</p>
          <hr style="border-color: #334155; margin: 20px 0;" />
          <p style="font-size: 12px; color: #94a3b8;">თბილისის ფეხბურთის აკადემია • ავტომატური შეტყობინება</p>
        </div>
      `;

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
