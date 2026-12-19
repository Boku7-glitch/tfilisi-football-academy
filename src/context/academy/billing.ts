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
