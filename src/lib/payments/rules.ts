// Pure payment rules shared by the server routes and the tests (no Firebase, no network).
import type { PaymentMethod } from '@/context/academy/types';

/** Bank of Georgia order statuses after which nothing more happens on their own. */
export const FINAL_BOG_STATUSES = ['completed', 'rejected', 'refunded', 'refunded_partially'] as const;

export function isFinalStatus(status: string | undefined): boolean {
  return (FINAL_BOG_STATUSES as readonly string[]).includes(status || '');
}

/** A usable fee: a positive amount in GEL, at most 5000, rounded to tetri. */
export function normalizeFee(value: unknown): number | null {
  const n = typeof value === 'string' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0 || n > 5000) return null;
  return Math.round(n * 100) / 100;
}

/**
 * What the parent is charged. Parents create their child's record themselves, so the fee written
 * on it cannot be trusted, unless a coach/admin set it (feeSetByStaff). Otherwise the group's fee,
 * which only staff can change, is used. Individual training has no group fee: staff must set one.
 */
export function pickFee(
  player: { monthlyFee?: unknown; feeSetByStaff?: unknown; isIndividualTraining?: unknown },
  groupFee: unknown
): number | null {
  if (player.feeSetByStaff === true) {
    if (player.monthlyFee === 0) return null; // the academy lets this child train for free
    const staffFee = normalizeFee(player.monthlyFee);
    if (staffFee !== null) return staffFee;
  }
  if (player.isIndividualTraining === true) return null;
  return normalizeFee(groupFee);
}

/** Our order reference, e.g. "TFA-261220-K3F9QZ". Short enough to show in full on bank statements (25 chars). */
export function makeOrderRef(now: Date = new Date(), random: () => number = Math.random): string {
  const ymd = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tbilisi',
    year: '2-digit',
    month: '2-digit',
    day: '2-digit',
  })
    .format(now)
    .replace(/-/g, '');
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) suffix += alphabet[Math.floor(random() * alphabet.length)];
  return `TFA-${ymd}-${suffix}`;
}

export function isValidOrderRef(ref: unknown): ref is string {
  return typeof ref === 'string' && /^TFA-\d{6}-[A-Z0-9]{6}$/.test(ref);
}

/** Turns the bank's transfer method (and card brand) into the label stored on the bill. */
export function toPaymentMethod(transferMethod: string | undefined | null, cardType?: string | null): PaymentMethod {
  switch (transferMethod) {
    case 'card':
      if (cardType === 'visa') return 'visa';
      if (cardType === 'mc') return 'mastercard';
      if (cardType === 'amex') return 'amex';
      return 'card';
    case 'apple_pay':
    case 'google_pay':
    case 'bog_p2p':
    case 'bog_loyalty':
    case 'bnpl':
    case 'bog_loan':
    case 'gift_card':
      return transferMethod;
    default:
      return 'card';
  }
}

/** Same amount in GEL, allowing for the bank sending amounts as strings like "150.0". */
export function sameAmount(a: unknown, b: unknown): boolean {
  const x = Number(a);
  const y = Number(b);
  return Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) < 0.005;
}
