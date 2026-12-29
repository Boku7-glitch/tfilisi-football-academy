import { useEffect, useState } from 'react';
import { firebaseService } from '../../../lib/firebase/service';
import type { Application } from '../../../lib/applications/types';

/** Applications sent from the contact page. Loaded only for coaches/admins (firestore.rules require it). */
export function useApplications(isStaff: boolean) {
  const [items, setItems] = useState<Application[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    if (!isStaff) return;
    let active = true;
    void firebaseService.fetchCollection<Application>('applications').then((found) => {
      if (!active) return;
      setItems((found ?? []).sort((a, b) => b.createdAt - a.createdAt));
      setState(found ? 'ready' : 'error');
    });
    return () => {
      active = false;
    };
  }, [isStaff]);

  const setStatus = (id: string, status: Application['status']) => {
    setItems((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
    void firebaseService.saveDocument('applications', id, { status });
  };

  const remove = (id: string) => {
    setItems((prev) => prev.filter((a) => a.id !== id));
    void firebaseService.deleteDocument('applications', id);
  };

  return { items, state, newCount: items.filter((a) => a.status === 'new').length, setStatus, remove };
}

export type ApplicationsState = ReturnType<typeof useApplications>;
