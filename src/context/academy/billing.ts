// Billing period helpers (Georgian month names, due date on the 25th).

const GEORGIAN_MONTHS = [
  'იანვარი',
  'თებერვალი',
  'მარტი',
  'აპრილი',
  'მაისი',
  'ივნისი',
  'ივლისი',
  'აგვისტო',
  'სექტემბერი',
  'ოქტომბერი',
  'ნოემბერი',
  'დეკემბერი',
];

export function getCurrentBillingPeriod() {
  const now = new Date();
  const year = now.getFullYear();
  const monthIdx = now.getMonth();
  const month = GEORGIAN_MONTHS[monthIdx] || 'დეკემბერი';
  const paddedMonth = String(monthIdx + 1).padStart(2, '0');
  return {
    month,
    year,
    dueDate: `${year}-${paddedMonth}-25`,
  };
}

/** Today's date (YYYY-MM-DD) and month in Georgia, whatever time zone the server runs in. */
export function tbilisiToday(now: Date = new Date()) {
  const ymd = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tbilisi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now); // en-CA gives 2026-12-20
  const year = Number(ymd.slice(0, 4));
  const monthIdx = Number(ymd.slice(5, 7)) - 1;
  return { ymd, year, monthIdx };
}

/** The billing period as Georgia sees it (used on the server, which runs in UTC). */
export function getTbilisiBillingPeriod(now: Date = new Date()) {
  const { year, monthIdx } = tbilisiToday(now);
  const paddedMonth = String(monthIdx + 1).padStart(2, '0');
  return {
    month: GEORGIAN_MONTHS[monthIdx],
    year,
    dueDate: `${year}-${paddedMonth}-25`,
  };
}

// ── Bill and debt status ──
// The status stored on a bill is only "paid" or "pending". Whether a pending bill is a debt depends on
// today's date, so it is worked out when shown (here) instead of being written to the database.

type BillLike = { status: 'paid' | 'overdue' | 'pending'; dueDate: string; month: string; year: number };

/** An unpaid bill is overdue from the day after its due date. `today` is YYYY-MM-DD. */
export function effectiveBillStatus(bill: Pick<BillLike, 'status' | 'dueDate'>, today: string): BillLike['status'] {
  if (bill.status === 'pending' && bill.dueDate && bill.dueDate < today) return 'overdue';
  return bill.status;
}

/** A child's payment status from their bills: any debt → overdue; this month paid and nothing owed → paid. */
export function playerStatusFromBills(
  bills: BillLike[],
  today: string,
  period: { month: string; year: number }
): BillLike['status'] {
  const statuses = bills.map((b) => effectiveBillStatus(b, today));
  if (statuses.includes('overdue')) return 'overdue';
  if (statuses.includes('pending')) return 'pending';
  return bills.some((b) => b.month === period.month && b.year === period.year) ? 'paid' : 'pending';
}

/** Whole days from `from` to `to` (both YYYY-MM-DD); negative when `to` is in the past. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}
