import { describe, expect, it } from 'vitest';
import {
  isFinalStatus,
  isValidOrderRef,
  makeOrderRef,
  normalizeFee,
  pickFee,
  sameAmount,
  toPaymentMethod,
} from '@/lib/payments/rules';
import { getTbilisiBillingPeriod, tbilisiToday } from '@/context/academy/billing';

describe('pickFee (what a parent is charged)', () => {
  it("charges the group's fee, ignoring the fee the parent's browser wrote", () => {
    expect(pickFee({ monthlyFee: 1, isIndividualTraining: false }, 150)).toBe(150);
  });

  it('charges a fee set by staff (e.g. a discount)', () => {
    expect(pickFee({ monthlyFee: 120, feeSetByStaff: true }, 150)).toBe(120);
  });

  it('does not trust feeSetByStaff unless it is exactly true', () => {
    expect(pickFee({ monthlyFee: 1, feeSetByStaff: 'true' }, 150)).toBe(150);
  });

  it('refuses individual training without a staff fee', () => {
    expect(pickFee({ monthlyFee: 240, isIndividualTraining: true }, 150)).toBeNull();
  });

  it('charges nothing when staff set the fee to 0', () => {
    expect(pickFee({ monthlyFee: 0, feeSetByStaff: true }, 150)).toBeNull();
  });

  it('refuses when there is no usable group fee', () => {
    expect(pickFee({}, undefined)).toBeNull();
    expect(pickFee({}, 0)).toBeNull();
    expect(pickFee({}, -5)).toBeNull();
    expect(pickFee({}, 'abc')).toBeNull();
  });
});

describe('normalizeFee', () => {
  it('rounds to tetri and rejects silly amounts', () => {
    expect(normalizeFee(150)).toBe(150);
    expect(normalizeFee('99.999')).toBe(100);
    expect(normalizeFee(5001)).toBeNull();
    expect(normalizeFee(Number.NaN)).toBeNull();
  });
});

describe('order references', () => {
  it('look like TFA-YYMMDD-XXXXXX in Tbilisi time and fit on a bank statement', () => {
    // 21:30 UTC on 31 Dec is already 1 Jan in Tbilisi (UTC+4).
    const ref = makeOrderRef(new Date('2026-12-31T21:30:00Z'), () => 0);
    expect(ref).toBe('TFA-270101-AAAAAA');
    expect(ref.length).toBeLessThanOrEqual(25);
    expect(isValidOrderRef(ref)).toBe(true);
  });

  it('rejects anything else', () => {
    expect(isValidOrderRef('TFA-270101-aaaaaa')).toBe(false);
    expect(isValidOrderRef('../payments/x')).toBe(false);
    expect(isValidOrderRef(undefined)).toBe(false);
  });
});

describe('toPaymentMethod', () => {
  it('names card brands and other methods', () => {
    expect(toPaymentMethod('card', 'visa')).toBe('visa');
    expect(toPaymentMethod('card', 'mc')).toBe('mastercard');
    expect(toPaymentMethod('card', null)).toBe('card');
    expect(toPaymentMethod('apple_pay')).toBe('apple_pay');
    expect(toPaymentMethod('bog_p2p')).toBe('bog_p2p');
    expect(toPaymentMethod('something_new')).toBe('card');
  });
});

describe('statuses and amounts', () => {
  it('knows which bank statuses are final', () => {
    expect(isFinalStatus('completed')).toBe(true);
    expect(isFinalStatus('rejected')).toBe(true);
    expect(isFinalStatus('processing')).toBe(false);
    expect(isFinalStatus(undefined)).toBe(false);
  });

  it('compares the bank\'s string amounts with ours', () => {
    expect(sameAmount('150.0', 150)).toBe(true);
    expect(sameAmount('149.99', 150)).toBe(false);
    expect(sameAmount(undefined, 150)).toBe(false);
  });
});

describe('Tbilisi billing period (server runs in UTC)', () => {
  it('switches month at midnight Tbilisi time', () => {
    const late = new Date('2026-12-31T21:30:00Z'); // 01:30 on 1 Jan in Tbilisi
    expect(tbilisiToday(late).ymd).toBe('2027-01-01');
    expect(getTbilisiBillingPeriod(late)).toEqual({ month: 'იანვარი', year: 2027, dueDate: '2027-01-25' });
  });
});
