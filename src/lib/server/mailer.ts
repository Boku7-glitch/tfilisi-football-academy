import 'server-only';
import nodemailer from 'nodemailer';

// Emails sent from the academy's Gmail account (GMAIL_USER / GMAIL_APP_PASSWORD).

export function isMailConfigured(): boolean {
  return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isEmailAddress(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 254 && /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(value);
}

/** The site's email layout. `bodyHtml` must already be escaped. */
export function emailLayout(title: string, bodyHtml: string): string {
  return `
    <div style="font-family: sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; background: #ffffff; color: #0f172a; border: 1px solid #e2e8f0; border-radius: 12px;">
      <h2 style="color: #1d4ed8; margin-top: 0;">${escapeHtml(title)}</h2>
      ${bodyHtml}
      <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
      <p style="font-size: 12px; color: #64748b;">ტფილისის საფეხბურთო აკადემია • ავტომატური შეტყობინება</p>
    </div>`;
}

export async function sendMail(message: { to: string; subject: string; html: string }): Promise<void> {
  if (!isMailConfigured()) throw new Error('GMAIL_USER / GMAIL_APP_PASSWORD are not set.');
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
  });
  await transporter.sendMail({
    from: `"ტფილისის საფეხბურთო აკადემია" <${process.env.GMAIL_USER}>`,
    ...message,
  });
}
