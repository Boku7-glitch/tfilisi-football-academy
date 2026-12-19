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
