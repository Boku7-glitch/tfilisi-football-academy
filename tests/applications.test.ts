import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { FakeFirestore } from './helpers/fakeFirestore';

// The contact page's form: an application must be stored or emailed before the parent is told it was sent.

const h = vi.hoisted(() => ({
  db: null as unknown as import('./helpers/fakeFirestore').FakeFirestore,
  admin: true,
  sendMail: vi.fn(),
}));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }));
vi.mock('nodemailer', () => ({ default: { createTransport: () => ({ sendMail: h.sendMail }) } }));
vi.mock('@/lib/server/firebaseAdmin', () => ({ adminDb: () => h.db, isFirebaseAdminConfigured: () => h.admin }));

const { POST } = await import('@/app/api/applications/route');

const form = {
  childName: 'ნიკა ბერიძე', birthYear: 2016, parentName: 'დავით <i>ბერიძე</i>', parentPhone: '599 12 34 56',
  locationId: 'isani', locationName: 'ისანი', category: 'U-10', website: '',
};
let visitor = 0;
const send = (over: object = {}, ip = `10.0.0.${++visitor}`) =>
  POST(new NextRequest('http://localhost/api/applications', {
    method: 'POST', headers: { 'x-forwarded-for': ip }, body: JSON.stringify({ ...form, ...over }),
  }));

beforeEach(() => {
  h.db = new FakeFirestore();
  h.admin = true;
  h.sendMail.mockReset().mockResolvedValue({});
  process.env.GMAIL_USER = 'academy@example.com';
  process.env.GMAIL_APP_PASSWORD = 'test';
});

describe('POST /api/applications', () => {
  it('stores the application and emails the academy', async () => {
    expect((await send({ status: 'contacted', to: 'someone@example.com' })).status).toBe(200);
    const [stored] = [...h.db.store.values()];
    expect(stored).toMatchObject({ childName: 'ნიკა ბერიძე', birthYear: 2016, status: 'new' });
    expect(h.sendMail.mock.calls[0][0].to).toBe('academy@example.com');
    expect(h.sendMail.mock.calls[0][0].html).toContain('&lt;i&gt;');
  });

  it('still works by email alone, before the Firebase service account is set up', async () => {
    h.admin = false;
    expect((await send()).status).toBe(200);
    expect(h.sendMail).toHaveBeenCalledTimes(1);
  });

  it('never says "sent" when nothing was saved or emailed', async () => {
    h.admin = false;
    h.sendMail.mockRejectedValue(new Error('down'));
    expect((await send()).status).toBe(502);
    delete process.env.GMAIL_USER;
    expect((await send()).status).toBe(503);
  });

  it('refuses incomplete forms, ignores bots and limits repeats', async () => {
    expect((await send({ parentPhone: '12' })).status).toBe(400);
    expect((await send({ childName: '' })).status).toBe(400);
    expect((await send({ website: 'spam' })).status).toBe(200);
    expect(h.sendMail).not.toHaveBeenCalled();
    for (let i = 0; i < 5; i++) expect((await send({}, '9.9.9.9')).status).toBe(200);
    expect((await send({}, '9.9.9.9')).status).toBe(429);
  });
});
