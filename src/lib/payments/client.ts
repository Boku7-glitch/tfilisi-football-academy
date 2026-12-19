// Browser side of online payments: asks our server to start a Bank of Georgia payment and
// returns the bank page to open. The amount is decided by the server, never here.
import { firebaseService } from '@/lib/firebase/service';
import { isFirebaseConfigured } from '@/lib/firebase/config';

export type StartPaymentResult =
  | { ok: true; ref: string; redirectUrl: string }
  | { ok: false; error: string };

export async function startOnlinePayment(playerId: string, billId?: string): Promise<StartPaymentResult> {
  if (!isFirebaseConfigured()) return { ok: false, error: 'not_configured' };
  const token = await firebaseService.getIdToken();
  if (!token) return { ok: false, error: 'not_signed_in' };
  try {
    const res = await fetch('/api/payments/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ playerId, ...(billId ? { billId } : {}) }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      ref?: string;
      redirectUrl?: string;
      error?: string;
    };
    if (res.ok && data.ok && data.redirectUrl && data.ref) {
      return { ok: true, ref: data.ref, redirectUrl: data.redirectUrl };
    }
    return { ok: false, error: data.error || 'server_error' };
  } catch {
    return { ok: false, error: 'network' };
  }
}

/** Only the bank's own payment page may be opened. */
export function isBankPaymentUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && (u.hostname === 'payment.bog.ge' || u.hostname.endsWith('.bog.ge'));
  } catch {
    return false;
  }
}

export function paymentErrorMessage(code: string): string {
  switch (code) {
    case 'not_signed_in':
      return 'გადახდისთვის საჭიროა ანგარიშში შესვლა.';
    case 'not_configured':
      return 'ონლაინ გადახდა დროებით მიუწვდომელია. სცადეთ მოგვიანებით ან დაგვიკავშირდით.';
    case 'already_paid':
      return 'ეს თვე უკვე გადახდილია.';
    case 'price_not_set':
      return 'ამ მოთამაშის საფასური ჯერ არ არის განსაზღვრული. დაგვიკავშირდით: +995 568 93 94 53.';
    case 'not_found':
      return 'მოთამაშე ან ქვითარი ვერ მოიძებნა. განაახლეთ გვერდი და სცადეთ თავიდან.';
    case 'forbidden':
      return 'ეს მოთამაშე თქვენს ანგარიშზე არ არის რეგისტრირებული.';
    case 'bank_error':
      return 'ბანკთან დაკავშირება ვერ მოხერხდა. სცადეთ რამდენიმე წუთში.';
    case 'network':
      return 'ინტერნეტთან კავშირი ვერ მოხერხდა. შეამოწმეთ კავშირი და სცადეთ თავიდან.';
    default:
      return 'გადახდის დაწყება ვერ მოხერხდა. სცადეთ თავიდან.';
  }
}
