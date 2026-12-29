import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { FakeFirestore } from './helpers/fakeFirestore';

// Monthly bills and reminder emails, against an in-memory Firestore and a fake Gmail.

const h = vi.hoisted(() => ({
  db: null as unknown as import('./helpers/fakeFirestore').FakeFirestore,
  sendMail: vi.fn(),
  caller: null as null | { uid: string; email: string },
}));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock('nodemailer', () => ({ default: { createTransport: () => ({ sendMail: h.sendMail }) } }));
vi.mock('@/lib/server/firebaseAdmin', () => ({
  adminDb: () => h.db,
  isFirebaseAdminConfigured: () => true,
  verifyCaller: async () => h.caller,
}));
process.env.GMAIL_USER = 'academy@example.com';
process.env.GMAIL_APP_PASSWORD = 'test';
process.env.NEXT_PUBLIC_SITE_URL = 'https://example.ge/';

const { runDailyBilling, sendManualReminders } = await import('@/lib/server/billing');
const cron = await import('@/app/api/cron/billing/route');
const reminders = await import('@/app/api/reminders/route');

const child = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  firstName: 'ნიკა',
  lastName: id,
  groupId: 'g1',
  groupName: 'U-12',
  parentEmail: 'Parent@Example.com ',
  isIndividualTraining: false,
  paymentStatus: 'pending',
  monthlyFee: 1,
  ...over,
});
const at = (day: string) => new Date(`${day}T08:00:00Z`);
const bills = () => [...h.db.store.keys()].filter((k) => k.startsWith('billingRecords/'));

beforeEach(() => {
  h.sendMail.mockReset().mockResolvedValue({});
  h.caller = null;
  h.db = new FakeFirestore({
    'teamGroups/g1': { monthlyFee: 150 },
    'players/a': child('a'),
    'players/b': child('b', { feeSetByStaff: true, monthlyFee: 100 }),
    'players/free': child('free', { feeSetByStaff: true, monthlyFee: 0 }),
    'users/coach': { role: 'coach' },
    'users/parent': { role: 'parent' },
  });
});

describe('monthly bills', () => {
  it('bills every child once, at the staff-controlled fee, and skips free children', async () => {
    expect((await runDailyBilling(at('2027-01-01'))).bills).toMatchObject({ created: 2, withoutFee: 1, failed: 0 });
    expect(h.db.data('billingRecords/bill-202701-a')).toMatchObject({
      amount: 150, status: 'pending', dueDate: '2027-01-25', month: 'იანვარი', year: 2027, parentEmail: 'parent@example.com',
    });
    expect(h.db.data('billingRecords/bill-202701-b')).toMatchObject({ amount: 100 });
    expect((await runDailyBilling(at('2027-01-02'))).bills.created).toBe(0);
    expect(bills()).toHaveLength(2);
    expect((await runDailyBilling(at('2027-02-01'))).bills.created).toBe(2);
  });

  it('respects a bill staff already made, and one they deleted', async () => {
    h.db.store.set('billingRecords/bill-manual', { playerId: 'a', month: 'იანვარი', year: 2027, status: 'paid' });
    expect((await runDailyBilling(at('2027-01-05'))).bills.created).toBe(1);
    h.db.store.delete('billingRecords/bill-202701-b');
    expect((await runDailyBilling(at('2027-01-06'))).bills.created).toBe(0);
  });

  it('creates nothing after the 25th', async () => {
    await runDailyBilling(at('2026-12-29'));
    expect(bills()).toHaveLength(0);
    expect(h.sendMail).not.toHaveBeenCalled();
  });
});

describe('automatic reminders', () => {
  it('sends one email per parent before the due date and one after, never repeating', async () => {
    await runDailyBilling(at('2027-01-01'));
    await runDailyBilling(at('2027-01-21'));
    expect(h.sendMail).not.toHaveBeenCalled();

    await runDailyBilling(at('2027-01-22'));
    await runDailyBilling(at('2027-01-23'));
    expect(h.sendMail).toHaveBeenCalledTimes(1);
    const mail = h.sendMail.mock.calls[0][0];
    expect(mail.to).toBe('parent@example.com');
    expect(mail.html).toContain('250 ₾');
    expect(mail.html).toContain('https://example.ge/portal');

    vi.useFakeTimers({ now: at('2027-01-26') });
    await runDailyBilling();
    vi.setSystemTime(at('2027-01-27'));
    await runDailyBilling();
    vi.useRealTimers();
    expect(h.sendMail).toHaveBeenCalledTimes(2);
  });

  it('leaves paid bills and old debts alone', async () => {
    const bill = { playerId: 'a', month: 'ნოემბერი', year: 2026, amount: 150, dueDate: '2026-11-25' };
    h.db.store.set('billingRecords/old', { ...bill, status: 'pending' });
    h.db.store.set('billingRecords/paid', { ...bill, dueDate: '2026-12-25', status: 'paid' });
    await runDailyBilling(at('2026-12-26'));
    expect(h.sendMail).not.toHaveBeenCalled();
  });

  it('tries again the next day if the email failed', async () => {
    await runDailyBilling(at('2027-01-01'));
    h.sendMail.mockRejectedValueOnce(new Error('gmail down'));
    expect((await runDailyBilling(at('2027-01-22'))).reminders).toMatchObject({ billsReminded: 0, failed: 2 });
    expect((await runDailyBilling(at('2027-01-23'))).reminders).toMatchObject({ billsReminded: 2, failed: 0 });
  });
});

describe('reminders sent by staff', () => {
  beforeEach(() => {
    h.db.store.set('players/x', child('x', { parentEmail: '' }));
    for (const id of ['a', 'x']) {
      h.db.store.set(`billingRecords/${id}`, {
        playerId: id, playerName: '<b>x</b>', groupName: 'U-12', month: 'ნოემბერი', year: 2026, amount: 150, dueDate: '2026-11-25', status: 'pending',
      });
    }
  });

  it('reports exactly who was emailed and who was not', async () => {
    const result = await sendManualReminders(['a', 'x']);
    expect(result).toEqual({ sent: ['a'], noEmail: ['x'], alreadySent: [], failed: [] });
    expect(h.sendMail.mock.calls[0][0].html).toContain('&lt;b&gt;');
    expect(h.db.data('billingRecords/a')!.reminderSentAt).toMatch(/^\d{4}-\d\d-\d\d$/);
    expect(await sendManualReminders(['a'])).toMatchObject({ sent: [], alreadySent: ['a'] });
    expect(h.sendMail).toHaveBeenCalledTimes(1);
  });

  it('only coaches and admins may send them', async () => {
    const call = () =>
      reminders.POST(new NextRequest('http://localhost/api/reminders', { method: 'POST', body: '{"playerIds":["a"]}' }));
    expect((await call()).status).toBe(401);
    h.caller = { uid: 'parent', email: 'p@example.com' };
    expect((await call()).status).toBe(403);
    expect(h.sendMail).not.toHaveBeenCalled();
    h.caller = { uid: 'coach', email: 'c@example.com' };
    expect(await (await call()).json()).toMatchObject({ ok: true, sent: ['a'] });
  });
});

describe('the daily job', () => {
  const call = (auth?: string) =>
    cron.GET(new NextRequest('http://localhost/api/cron/billing', { headers: auth ? { authorization: auth } : {} }));

  it('runs only with the secret', async () => {
    delete process.env.CRON_SECRET;
    expect((await call('Bearer undefined')).status).toBe(503);
    process.env.CRON_SECRET = 'secret';
    expect((await call()).status).toBe(401);
    expect((await call('Bearer wrong!')).status).toBe(401);
    expect((await call('Bearer secret')).status).toBe(200);
  });
});
