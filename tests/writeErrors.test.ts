import { describe, expect, it, vi } from 'vitest';

// Pretend Firebase is configured, and make every Firestore write fail like a rules rejection.
vi.mock('@/lib/firebase/config', () => ({ auth: {}, db: {}, isFirebaseConfigured: () => true }));
vi.mock('firebase/firestore', () => ({
  doc: vi.fn(() => ({})),
  collection: vi.fn(),
  getDocs: vi.fn(),
  getDoc: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  setDoc: vi.fn(() => Promise.reject(Object.assign(new Error('denied'), { code: 'permission-denied' }))),
  deleteDoc: vi.fn(() => Promise.reject(Object.assign(new Error('offline'), { code: 'unavailable' }))),
}));
vi.mock('firebase/auth', () => ({}));

const { firebaseService, onWriteError } = await import('@/lib/firebase/service');

describe('failed Firestore writes', () => {
  it('are reported to listeners instead of being silently ignored', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const seen: unknown[] = [];
    const stop = onWriteError((info) => seen.push(info));

    expect(await firebaseService.saveDocument('players', 'pl-1', { firstName: 'ნიკა' })).toBe(false);
    expect(await firebaseService.deleteDocument('news', 'n-1')).toBe(false);

    expect(seen).toEqual([
      { action: 'save', collection: 'players', id: 'pl-1', code: 'permission-denied' },
      { action: 'delete', collection: 'news', id: 'n-1', code: 'unavailable' },
    ]);

    stop();
    await firebaseService.saveDocument('players', 'pl-2', { firstName: 'ლუკა' });
    expect(seen).toHaveLength(2); // no longer listening
  });
});
