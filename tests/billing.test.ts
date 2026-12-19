import { afterEach, describe, expect, it, vi } from 'vitest';
import { getCurrentBillingPeriod } from '@/context/academy/billing';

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
