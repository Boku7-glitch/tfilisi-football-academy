'use client';

import React from 'react';
import { CheckCircle, Phone, Plus, Trash2 } from 'lucide-react';
import type { Application } from '../../../lib/applications/types';
import type { ApplicationsState } from './useApplications';

interface ApplicationsTabProps {
  applications: ApplicationsState;
  /** Opens the "add player" form filled in from this application. */
  onEnroll: (application: Application) => void;
}

/** Applications parents sent from the contact page. */
export default function ApplicationsTab({ applications, onEnroll }: ApplicationsTabProps) {
  const { items, state, setStatus, remove } = applications;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200">
        <h3 className="font-black text-slate-900 text-sm sm:text-base">განაცხადები საიტიდან</h3>
        <p className="text-xs text-slate-500">საკონტაქტო გვერდიდან გამოგზავნილი ანკეტები. დაურეკეთ მშობელს და დაამატეთ მოთამაშე.</p>
      </div>

      {items.length === 0 && (
        <p className="p-6 text-center text-xs font-bold text-slate-400">
          {state === 'loading'
            ? 'იტვირთება…'
            : state === 'error'
              ? 'განაცხადების ჩატვირთვა ვერ მოხერხდა. შეამოწმეთ, რომ Firebase-ში ახალი firestore.rules გამოქვეყნებულია.'
              : 'განაცხადები ჯერ არ არის'}
        </p>
      )}

      <ul className="divide-y divide-slate-100">
        {items.map((a) => (
          <li key={a.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-extrabold text-sm text-slate-900 break-words">{a.childName}</span>
                <span className="font-mono text-slate-500">{a.birthYear}</span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold ${
                    a.status === 'new' ? 'bg-blue-100 text-blue-800' : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {a.status === 'new' ? 'ახალი' : 'დაკავშირებული'}
                </span>
              </div>
              <div className="text-slate-600 break-words">
                {a.locationName || '—'} · {a.category || '—'}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600">
                <span className="break-words">{a.parentName}</span>
                <a href={`tel:${a.parentPhone.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-1 font-bold text-blue-700 hover:underline">
                  <Phone className="w-3.5 h-3.5" /> {a.parentPhone}
                </a>
                <span className="text-slate-400">{new Date(a.createdAt).toLocaleString('ka-GE')}</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {a.status === 'new' && (
                <button
                  type="button"
                  onClick={() => setStatus(a.id, 'contacted')}
                  className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-colors inline-flex items-center gap-1"
                >
                  <CheckCircle className="w-3.5 h-3.5" /> დავუკავშირდი
                </button>
              )}
              <button
                type="button"
                onClick={() => onEnroll(a)}
                className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold transition-colors inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> მოთამაშედ დამატება
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirm(`წაიშალოს ${a.childName}-ის განაცხადი?`)) remove(a.id);
                }}
                className="p-2 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-red-600 transition-colors"
                aria-label="წაშლა"
                title="წაშლა"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
