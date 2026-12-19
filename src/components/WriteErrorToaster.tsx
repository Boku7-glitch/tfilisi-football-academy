'use client';

import { useEffect, useRef } from 'react';
import { useToast } from '../context/ToastContext';
import { onWriteError, type WriteErrorInfo } from '../lib/firebase/service';

function messageFor(info: WriteErrorInfo): string {
  const what = info.action === 'delete' ? 'წაშლა' : 'ცვლილების შენახვა';
  switch (info.code) {
    case 'permission-denied':
      return `${what} ვერ მოხერხდა: ამ მოქმედების უფლება არ გაქვთ. განაახლეთ გვერდი.`;
    case 'unavailable':
    case 'deadline-exceeded':
      return `${what} ვერ მოხერხდა: შეამოწმეთ ინტერნეტ კავშირი და სცადეთ თავიდან.`;
    case 'unauthenticated':
      return `${what} ვერ მოხერხდა: სესია ამოიწურა. გთხოვთ, თავიდან შეხვიდეთ სისტემაში.`;
    default:
      return `${what} ვერ მოხერხდა. განაახლეთ გვერდი და სცადეთ თავიდან.`;
  }
}

/** Shows a red message whenever a save to Firebase fails. Renders nothing itself. */
export default function WriteErrorToaster() {
  const { showToast } = useToast();
  const lastShown = useRef<{ text: string; at: number } | null>(null);

  useEffect(
    () =>
      onWriteError((info) => {
        const text = messageFor(info);
        const now = Date.now();
        // One action can write several documents (e.g. a player and their bills): show the message once.
        if (lastShown.current && lastShown.current.text === text && now - lastShown.current.at < 4000) return;
        lastShown.current = { text, at: now };
        showToast(text, 'error');
      }),
    [showToast]
  );

  return null;
}
