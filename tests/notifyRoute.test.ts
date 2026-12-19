import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

// The email endpoint must only ever email the signed-in account itself, and only right after
// it signed up / signed in. These tests stand in for Firebase (fetch) and Gmail (nodemailer).
type MailMessage = { to: string; html: string };
const sendMail = vi.fn(async (message: MailMessage) => ({ accepted: [message.to] }));
vi.mock('nodemailer', () => ({ default: { createTransport: () => ({ sendMail }) } }));

let account: Record<string, string> | null;
vi.stubGlobal(
  'fetch',
  vi.fn(async () =>
    account
      ? new Response(JSON.stringify({ users: [account] }), { status: 200 })
      : new Response('{"error":{"message":"INVALID_ID_TOKEN"}}', { status: 400 })
  )
);

process.env.NEXT_PUBLIC_FIREBASE_API_KEY = 'test-key';
process.env.GMAIL_USER = 'academy@example.com';
process.env.GMAIL_APP_PASSWORD = 'test-password';

const { POST } = await import('@/app/api/notify/route');

let uidCounter = 0;
function freshAccount(overrides: Record<string, string> = {}) {
  uidCounter += 1;
  return {
    localId: `uid-${uidCounter}`,
    email: 'parent@example.com',
    displayName: 'ნინო',
    createdAt: String(Date.now()),
    lastLoginAt: String(Date.now()),
    ...overrides,
  };
}

function request(body: unknown, token: string | null = 'id-token') {
  return new NextRequest('http://localhost/api/notify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
}

describe('POST /api/notify', () => {
  beforeEach(() => {
    sendMail.mockClear();
    account = freshAccount();
  });

  it('refuses requests without a sign-in token', async () => {
    const res = await POST(request({ type: 'signup' }, null));
    expect(res.status).toBe(401);
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('refuses tokens Firebase does not accept', async () => {
    account = null;
    const res = await POST(request({ type: 'signup' }));
    expect(res.status).toBe(401);
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('rejects unknown email types', async () => {
    const res = await POST(request({ type: 'newsletter' }));
    expect(res.status).toBe(400);
  });

  it("emails the account's own address, never one from the request", async () => {
    const res = await POST(request({ type: 'signup', to: 'victim@example.com', email: 'victim@example.com' }));
    expect(res.status).toBe(200);
    expect(sendMail).toHaveBeenCalledTimes(1);
    expect(sendMail.mock.calls[0][0]).toMatchObject({ to: 'parent@example.com' });
  });

  it('escapes HTML in the name', async () => {
    account = freshAccount({ displayName: '<img src=x onerror=alert(1)>' });
    await POST(request({ type: 'signup' }));
    const html = sendMail.mock.calls[0][0].html;
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img');
  });

  it('does not send a welcome email for an old account', async () => {
    account = freshAccount({ createdAt: String(Date.now() - 24 * 60 * 60 * 1000) });
    const res = await POST(request({ type: 'signup' }));
    expect(res.status).toBe(429);
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('sends at most one email per minute per account', async () => {
    expect((await POST(request({ type: 'signin' }))).status).toBe(200);
    expect((await POST(request({ type: 'signin' }))).status).toBe(429);
    expect(sendMail).toHaveBeenCalledTimes(1);
  });
});
