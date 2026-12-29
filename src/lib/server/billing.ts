import 'server-only';
import * as Sentry from '@sentry/nextjs';
import { teamGroupsData } from '@/data/mockData';
import { daysBetween, effectiveBillStatus, getTbilisiBillingPeriod, tbilisiToday } from '@/context/academy/billing';
import type { BillingRecord, Player } from '@/context/academy/types';
import { pickFee } from '@/lib/payments/rules';
import { adminDb } from './firebaseAdmin';
import { emailLayout, escapeHtml, isEmailAddress, isMailConfigured, sendMail } from './mailer';

// Monthly bills and payment reminders.
//
// Once a day (/api/cron/billing, see vercel.json):
//  - every child gets this month's bill, unless there is one already;
//  - parents get an email up to 3 days before the due date, and one more once it has passed.
// Staff can also send a reminder themselves from the admin panel (/api/reminders).

/** No new bills after the due day: a child who joins on the 28th starts paying next month. */
const LAST_BILLING_DAY = 25;
const UPCOMING_DAYS = 3;
/** Older debts are not emailed automatically (staff can still send a reminder). */
const OVERDUE_DAYS = 10;
/** Gmail allows about 500 emails a day, and one run must fit in the function's time limit. */
const MAX_EMAILS_PER_RUN = 90;
const MIN_HOURS_BETWEEN_REMINDERS = 12;

type StoredPlayer = Player & { lastBilledPeriod?: string };
type StoredBill = BillingRecord & {
  /** When the automatic emails went out, so each is sent once per bill. */
  upcomingEmailAt?: number;
  overdueEmailAt?: number;
  /** The last reminder of any kind (ms). */
  lastReminderAt?: number;
};

async function inChunks<T>(items: T[], size: number, fn: (item: T) => Promise<void>) {
  for (let i = 0; i < items.length; i += size) await Promise.all(items.slice(i, i + size).map(fn));
}

/** This month's bill for a child. The fixed id means the same month cannot be billed twice. */
export function buildMonthlyBill(
  player: Player,
  period: { month: string; year: number; dueDate: string },
  fee: number
): BillingRecord {
  const paddedMonth = period.dueDate.slice(5, 7);
  return {
    id: `bill-${period.year}${paddedMonth}-${player.id}`,
    playerId: player.id,
    parentEmail: (player.parentEmail || '').trim().toLowerCase(),
    playerName: `${player.firstName} ${player.lastName}`.trim(),
    groupName: player.groupName,
    month: period.month,
    year: period.year,
    amount: fee,
    status: 'pending',
    dueDate: period.dueDate,
    trainingType: player.isIndividualTraining ? 'individual' : 'standard',
    receiptNumber: `INV-${period.year}-${paddedMonth}-${player.id.slice(-6).toUpperCase()}`,
  };
}

async function loadPlayers(): Promise<StoredPlayer[]> {
  const snap = await adminDb().collection('players').get();
  return snap.docs.map((d) => ({ ...(d.data() as StoredPlayer), id: d.id }));
}

/** Creates the bills that are missing for the current month. */
export async function createMonthlyBills(players: StoredPlayer[], now: Date = new Date()) {
  const result = { created: 0, withoutFee: 0, failed: 0 };
  const { ymd } = tbilisiToday(now);
  if (Number(ymd.slice(8, 10)) > LAST_BILLING_DAY) return result;

  const db = adminDb();
  const period = getTbilisiBillingPeriod(now);
  const periodKey = period.dueDate.slice(0, 7);
  const [groupSnap, billSnap] = await Promise.all([
    db.collection('teamGroups').get(),
    db.collection('billingRecords').where('year', '==', period.year).get(),
  ]);
  const billed = new Set(billSnap.docs.filter((d) => d.get('month') === period.month).map((d) => d.get('playerId')));
  // The site shows the built-in groups while Firestore has none (see lib/firebase/service.ts).
  const groupFees = groupSnap.empty
    ? new Map<string, unknown>(teamGroupsData.map((g) => [g.id, g.monthlyFee]))
    : new Map<string, unknown>(groupSnap.docs.map((d) => [d.id, d.get('monthlyFee')]));

  // lastBilledPeriod: a bill that staff deleted on purpose is not created again the next day.
  const toBill = players.filter((p) => !billed.has(p.id) && p.lastBilledPeriod !== periodKey);
  await inChunks(toBill, 20, async (player) => {
    const fee = pickFee(player, groupFees.get(player.groupId));
    if (fee === null) {
      result.withoutFee += 1;
      return;
    }
    try {
      const bill = buildMonthlyBill(player, period, fee);
      await db.collection('billingRecords').doc(bill.id).create({ ...bill });
      await db.collection('players').doc(player.id).update({ lastBilledPeriod: periodKey });
      result.created += 1;
    } catch (e) {
      if ((e as { code?: number }).code === 6) return; // ALREADY_EXISTS: the parent just opened a payment
      result.failed += 1;
      Sentry.captureException(e, { tags: { area: 'billing', step: 'create-bill' } });
    }
  });
  return result;
}

// ── Reminder emails ──

type ReminderKind = 'upcoming' | 'overdue';

export function reminderEmail(kind: ReminderKind, bills: BillingRecord[]): { subject: string; html: string } {
  const total = Math.round(bills.reduce((sum, b) => sum + b.amount, 0) * 100) / 100;
  const site = (process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/+$/, '');
  const rows = bills
    .map(
      (b) =>
        `<li style="margin: 6px 0;"><strong>${escapeHtml(b.playerName)}</strong> — ${escapeHtml(b.groupName)}<br/>` +
        `${escapeHtml(b.month)} ${b.year}: <strong>${b.amount} ₾</strong> (ვადა: ${escapeHtml(b.dueDate)})</li>`
    )
    .join('');
  const intro =
    kind === 'upcoming'
      ? 'შეგახსენებთ, რომ ახლოვდება საწევრო გადასახადის გადახდის ვადა.'
      : 'შეგახსენებთ, რომ საწევრო გადასახადის გადახდის ვადა გასულია.';
  const button = site
    ? `<p style="margin: 20px 0;"><a href="${escapeHtml(site)}/portal" style="background: #1d4ed8; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold;">პირად კაბინეტში გადახდა</a></p>`
    : '';
  return {
    subject: kind === 'upcoming' ? 'შეხსენება: ახლოვდება საწევროს გადახდის ვადა' : 'შეხსენება: საწევროს გადახდის ვადა გასულია',
    html: emailLayout(
      'საწევრო გადასახადი',
      `<p>გამარჯობა!</p><p>${intro}</p><ul style="padding-left: 20px;">${rows}</ul>` +
        `<p><strong>სულ გადასახდელია: ${total} ₾</strong></p>${button}` +
        `<p style="font-size: 13px; color: #475569;">თუ უკვე გადაიხადეთ, ამ წერილს ყურადღებას ნუ მიაქცევთ.</p>`
    ),
  };
}

async function unpaidBills(): Promise<StoredBill[]> {
  const bills = adminDb().collection('billingRecords');
  const [pending, overdue] = await Promise.all([
    bills.where('status', '==', 'pending').get(),
    bills.where('status', '==', 'overdue').get(),
  ]);
  return [...pending.docs, ...overdue.docs].map((d) => ({ ...(d.data() as StoredBill), id: d.id }));
}

interface Mail {
  to: string;
  kind: ReminderKind;
  bills: StoredBill[];
}

/** One email per parent, listing all their children's bills of that kind. */
function groupByParent(items: { bill: StoredBill; email: string; kind: ReminderKind }[]): Mail[] {
  const mails = new Map<string, Mail>();
  for (const { bill, email, kind } of items) {
    const key = `${kind}|${email}`;
    const mail = mails.get(key) ?? { to: email, kind, bills: [] };
    mail.bills.push(bill);
    mails.set(key, mail);
  }
  return [...mails.values()];
}

/** Sends the emails; `extra` is stored on every bill whose email went out. */
async function sendReminders(mails: Mail[], extra: (kind: ReminderKind) => Record<string, unknown>) {
  const sent: StoredBill[] = [];
  const failed: StoredBill[] = [];
  const db = adminDb();
  await inChunks(mails, 3, async (mail) => {
    try {
      await sendMail({ to: mail.to, ...reminderEmail(mail.kind, mail.bills) });
    } catch (e) {
      failed.push(...mail.bills);
      Sentry.captureException(e, { tags: { area: 'billing', step: 'reminder-email' } });
      return;
    }
    sent.push(...mail.bills);
    for (const bill of mail.bills) {
      await db
        .collection('billingRecords')
        .doc(bill.id)
        .update({ lastReminderAt: Date.now(), ...extra(mail.kind) })
        .catch((e: unknown) => {
          Sentry.captureException(e, { tags: { area: 'billing', step: 'reminder-mark' } });
        });
    }
  });
  return { sent, failed };
}

function parentEmailOf(bill: StoredBill, player: Player): string | null {
  const email = (player.parentEmail || bill.parentEmail || '').trim().toLowerCase();
  return isEmailAddress(email) ? email : null;
}

function remindedRecently(bill: StoredBill, now: Date): boolean {
  return now.getTime() - (bill.lastReminderAt ?? 0) < MIN_HOURS_BETWEEN_REMINDERS * 3_600_000;
}

/** The automatic emails: shortly before the due date, and once after it. */
export async function sendAutomaticReminders(players: Player[], now: Date = new Date()) {
  const { ymd } = tbilisiToday(now);
  const byId = new Map(players.map((p) => [p.id, p]));
  const due: { bill: StoredBill; email: string; kind: ReminderKind }[] = [];
  for (const bill of await unpaidBills()) {
    const player = byId.get(bill.playerId);
    const email = player && parentEmailOf(bill, player);
    if (!email || !bill.dueDate || !(bill.amount > 0) || remindedRecently(bill, now)) continue;
    const days = daysBetween(ymd, bill.dueDate);
    if (days >= 0 && days <= UPCOMING_DAYS && !bill.upcomingEmailAt) due.push({ bill, email, kind: 'upcoming' });
    if (days < 0 && days >= -OVERDUE_DAYS && !bill.overdueEmailAt) due.push({ bill, email, kind: 'overdue' });
  }
  const mails = groupByParent(due);
  const { sent, failed } = await sendReminders(mails.slice(0, MAX_EMAILS_PER_RUN), (kind) =>
    kind === 'upcoming' ? { upcomingEmailAt: now.getTime() } : { overdueEmailAt: now.getTime() }
  );
  // Anything over the limit is picked up by tomorrow's run.
  return { billsReminded: sent.length, failed: failed.length, leftForTomorrow: Math.max(0, mails.length - MAX_EMAILS_PER_RUN) };
}

export interface ManualReminderResult {
  /** Children whose parent was emailed. */
  sent: string[];
  noEmail: string[];
  alreadySent: string[];
  failed: string[];
}

/** Reminders sent by staff from the admin panel, about the overdue bills of the given children. */
export async function sendManualReminders(playerIds: string[], now: Date = new Date()): Promise<ManualReminderResult> {
  const { ymd } = tbilisiToday(now);
  const wanted = new Set(playerIds);
  const [players, bills] = await Promise.all([loadPlayers(), unpaidBills()]);
  const byId = new Map(players.map((p) => [p.id, p]));

  const noEmail = new Set<string>();
  const alreadySent = new Set<string>();
  const items: { bill: StoredBill; email: string; kind: ReminderKind }[] = [];
  for (const bill of bills) {
    const player = byId.get(bill.playerId);
    if (!player || !wanted.has(player.id) || !(bill.amount > 0)) continue;
    if (effectiveBillStatus(bill, ymd) !== 'overdue') continue;
    const email = parentEmailOf(bill, player);
    if (!email) noEmail.add(player.id);
    else if (remindedRecently(bill, now)) alreadySent.add(player.id);
    else items.push({ bill, email, kind: 'overdue' });
  }

  const mails = groupByParent(items);
  const { sent, failed } = await sendReminders(mails.slice(0, MAX_EMAILS_PER_RUN), () => ({ reminderSentAt: ymd }));
  const ids = (list: StoredBill[]) => [...new Set(list.map((b) => b.playerId))];
  return {
    sent: ids(sent),
    noEmail: [...noEmail],
    alreadySent: [...alreadySent],
    failed: ids([...failed, ...mails.slice(MAX_EMAILS_PER_RUN).flatMap((m) => m.bills)]),
  };
}

export async function runDailyBilling(now: Date = new Date()) {
  const players = await loadPlayers();
  const bills = await createMonthlyBills(players, now);
  const reminders = isMailConfigured() ? await sendAutomaticReminders(players, now) : null;
  return { bills, reminders };
}
