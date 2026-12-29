import { afterEach, describe, expect, it, vi } from 'vitest';
import { daysBetween, effectiveBillStatus, getCurrentBillingPeriod, playerStatusFromBills } from '@/context/academy/billing';

describe('getCurrentBillingPeriod', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('uses the Georgian month name and the 25th as the due date', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 19)); // 19 December 2026
    expect(getCurrentBillingPeriod()).toEqual({ month: 'დეკემბერი', year: 2026, dueDate: '2026-12-25' });
  });

  it('pads single-digit months', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 0, 3)); // 3 January 2027
    expect(getCurrentBillingPeriod()).toEqual({ month: 'იანვარი', year: 2027, dueDate: '2027-01-25' });
  });
});

describe('debts', () => {
  const period = { month: 'დეკემბერი', year: 2026 };
  const bill = (over: Partial<Parameters<typeof playerStatusFromBills>[0][number]> = {}) => ({
    status: 'pending' as const,
    dueDate: '2026-12-25',
    ...period,
    ...over,
  });

  it('an unpaid bill becomes a debt the day after its due date', () => {
    expect(effectiveBillStatus(bill(), '2026-12-25')).toBe('pending');
    expect(effectiveBillStatus(bill(), '2026-12-26')).toBe('overdue');
    expect(effectiveBillStatus(bill({ status: 'paid' }), '2027-02-01')).toBe('paid');
  });

  it('a child is paid only while this month is paid and nothing is owed', () => {
    const paid = bill({ status: 'paid' });
    expect(playerStatusFromBills([paid], '2026-12-26', period)).toBe('paid');
    // A new month: last month's payment no longer counts.
    expect(playerStatusFromBills([paid], '2027-01-02', { month: 'იანვარი', year: 2027 })).toBe('pending');
    const november = bill({ month: 'ნოემბერი', dueDate: '2026-11-25' });
    expect(playerStatusFromBills([paid, november], '2026-12-10', period)).toBe('overdue');
  });

  it('counts days across months', () => {
    expect(daysBetween('2026-12-22', '2026-12-25')).toBe(3);
    expect(daysBetween('2027-01-01', '2026-12-25')).toBe(-7);
  });
});
