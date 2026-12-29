// Browser side of payment reminders: asks our server to email the parents and says what happened.
import { firebaseService } from '@/lib/firebase/service';
import { isFirebaseConfigured } from '@/lib/firebase/config';

interface ReminderResponse {
  ok?: boolean;
  error?: string;
  sent?: string[];
  noEmail?: string[];
  alreadySent?: string[];
  failed?: string[];
}

export function reminderMessage(data: ReminderResponse): string {
  if (!data.ok) {
    switch (data.error) {
      case 'not_configured':
        return 'შეხსენება არ გაგზავნილა: ელ-ფოსტის გაგზავნა საიტზე ჯერ არ არის ჩართული.';
      case 'not_signed_in':
      case 'forbidden':
        return 'შეხსენება არ გაგზავნილა: თავიდან შედით მწვრთნელის ან ადმინის ანგარიშით.';
      default:
        return 'შეხსენება არ გაგზავნილა. სცადეთ მოგვიანებით.';
    }
  }
  const parts: string[] = [];
  const add = (list: string[] | undefined, text: string) => {
    if (list?.length) parts.push(`${text}: ${list.length}`);
  };
  add(data.sent, 'ელ-ფოსტით გაეგზავნა');
  add(data.alreadySent, 'დღეს უკვე გაეგზავნა');
  add(data.noEmail, 'ელ-ფოსტა არ აქვს მითითებული');
  add(data.failed, 'ვერ გაეგზავნა');
  return parts.length ? `შეხსენება (მოთამაშეები) — ${parts.join(' · ')}` : 'გასაგზავნი შეხსენება არ არის.';
}

export async function sendReminders(playerIds: string[]): Promise<{ sent: string[]; message: string }> {
  if (!isFirebaseConfigured()) return { sent: [], message: reminderMessage({ error: 'not_configured' }) };
  const token = await firebaseService.getIdToken();
  if (!token) return { sent: [], message: reminderMessage({ error: 'not_signed_in' }) };
  try {
    const res = await fetch('/api/reminders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ playerIds }),
    });
    const data = (await res.json().catch(() => ({}))) as ReminderResponse;
    return { sent: data.ok ? (data.sent ?? []) : [], message: reminderMessage(data) };
  } catch {
    return { sent: [], message: reminderMessage({}) };
  }
}
