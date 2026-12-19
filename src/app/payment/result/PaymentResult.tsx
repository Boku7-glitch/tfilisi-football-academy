'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Clock, XCircle, AlertTriangle, ChevronRight } from 'lucide-react';
import Navbar from '../../../components/Navbar';
import Footer from '../../../components/Footer';
import AuthModal from '../../../components/AuthModal';
import { useAcademy } from '../../../context/AcademyContext';
import { firebaseService } from '../../../lib/firebase/service';
import { isFirebaseConfigured } from '../../../lib/firebase/config';
import { paymentMethodLabel } from '../../../lib/payments/labels';

interface PaymentView {
  ref: string;
  status: string;
  amount: number;
  currency: string;
  playerName: string;
  groupName: string;
  month: string;
  year: number;
  paymentMethod: string | null;
  transactionId: string | null;
  bankMessage: string | null;
}

type Phase =
  | { kind: 'checking' }
  | { kind: 'signin' }
  | { kind: 'error'; message: string }
  | { kind: 'result'; payment: PaymentView };

const WAITING = ['created', 'processing'];
const POLL_MS = 3000;
const MAX_POLLS = 10;

export default function PaymentResult() {
  const params = useSearchParams();
  const ref = params.get('ref') || '';
  const { refreshParentData } = useAcademy();
  const [phase, setPhase] = useState<Phase>({ kind: 'checking' });
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    if (!ref || !isFirebaseConfigured()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPhase({ kind: 'error', message: 'გადახდის ბმული არასწორია.' });
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let polls = 0;

    const check = async () => {
      const token = await firebaseService.getIdToken();
      if (cancelled) return;
      if (!token) {
        setPhase({ kind: 'signin' });
        return;
      }
      try {
        const res = await fetch(`/api/payments/status?ref=${encodeURIComponent(ref)}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        const data = (await res.json().catch(() => ({}))) as { ok?: boolean; payment?: PaymentView; error?: string };
        if (cancelled) return;
        if (!res.ok || !data.ok || !data.payment) {
          setPhase({
            kind: 'error',
            message:
              data.error === 'not_found'
                ? 'ეს გადახდა თქვენს ანგარიშზე ვერ მოიძებნა.'
                : 'გადახდის სტატუსის შემოწმება ვერ მოხერხდა. სცადეთ გვერდის განახლება.',
          });
          return;
        }
        setPhase({ kind: 'result', payment: data.payment });
        if (data.payment.status === 'completed') void refreshParentData();
        if (WAITING.includes(data.payment.status) && ++polls < MAX_POLLS) {
          timer = setTimeout(check, POLL_MS);
        }
      } catch {
        if (!cancelled) setPhase({ kind: 'error', message: 'ინტერნეტთან კავშირი ვერ მოხერხდა. სცადეთ გვერდის განახლება.' });
      }
    };

    // Wait until Firebase has restored the sign-in after the bank's redirect.
    const unsubscribe = firebaseService.onAuthStateChanged((user) => {
      if (cancelled) return;
      if (!user) {
        setPhase({ kind: 'signin' });
        return;
      }
      setPhase({ kind: 'checking' });
      if (timer) clearTimeout(timer);
      polls = 0;
      void check();
    });

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      unsubscribe();
    };
    // refreshParentData changes with the signed-in user; the check itself only depends on ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref]);

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <Navbar onOpenAuthModal={() => setAuthOpen(true)} />
      <main className="flex-1 animate-page-enter">
        <div className="max-w-lg mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <div className="p-6 sm:p-8 rounded-2xl bg-white border border-slate-200 shadow-sm text-center space-y-5">
            <ResultBody phase={phase} onSignIn={() => setAuthOpen(true)} />
          </div>
          <p className="text-center text-xs text-slate-500 mt-5 leading-relaxed">
            კითხვების შემთხვევაში დაგვიკავშირდით: +995 568 93 94 53 · info@tfilisifa.ge
            {ref && <span className="block font-mono mt-1">შეკვეთა: {ref}</span>}
          </p>
        </div>
      </main>
      <Footer />
      <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} initialMode="signin" onAuthenticated={() => setAuthOpen(false)} />
    </div>
  );
}

function ResultBody({ phase, onSignIn }: { phase: Phase; onSignIn: () => void }) {
  if (phase.kind === 'checking') {
    return (
      <>
        <div className="w-12 h-12 mx-auto border-4 border-blue-100 border-t-blue-600 rounded-full animate-spin" />
        <h1 className="text-lg font-black">გადახდის შემოწმება...</h1>
        <p className="text-sm text-slate-600">ვამოწმებთ შედეგს საქართველოს ბანკთან. ეს რამდენიმე წამს გასტანს.</p>
      </>
    );
  }

  if (phase.kind === 'signin') {
    return (
      <>
        <AlertTriangle className="w-12 h-12 mx-auto text-amber-500" />
        <h1 className="text-lg font-black">შედით ანგარიშში</h1>
        <p className="text-sm text-slate-600">გადახდის შედეგის სანახავად შედით იმ ანგარიშით, რომლითაც გადაიხადეთ.</p>
        <button
          type="button"
          onClick={onSignIn}
          className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-sm"
        >
          შესვლა
        </button>
      </>
    );
  }

  if (phase.kind === 'error') {
    return (
      <>
        <AlertTriangle className="w-12 h-12 mx-auto text-amber-500" />
        <h1 className="text-lg font-black">შედეგი ვერ დადგინდა</h1>
        <p className="text-sm text-slate-600">{phase.message}</p>
        <PortalButton />
      </>
    );
  }

  const p = phase.payment;
  const details = (
    <dl className="text-left text-sm rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1.5">
      <Row label="მოთამაშე" value={p.playerName} />
      <Row label="ჯგუფი" value={p.groupName} />
      <Row label="პერიოდი" value={`${p.month} ${p.year}`} />
      <Row label="თანხა" value={`₾${p.amount.toFixed(2)}`} />
      {p.paymentMethod && p.status === 'completed' && <Row label="მეთოდი" value={paymentMethodLabel(p.paymentMethod)} />}
      {p.transactionId && <Row label="ტრანზაქცია" value={p.transactionId} mono />}
    </dl>
  );

  if (p.status === 'completed') {
    return (
      <>
        <CheckCircle2 className="w-14 h-14 mx-auto text-emerald-500" />
        <h1 className="text-xl font-black">გადახდა წარმატებულია!</h1>
        <p className="text-sm text-slate-600">გმადლობთ. ქვითარი ხელმისაწვდომია პირადი კაბინეტის „გადახდების“ ჩანართში.</p>
        {details}
        <PortalButton />
      </>
    );
  }

  if (p.status === 'rejected') {
    return (
      <>
        <XCircle className="w-14 h-14 mx-auto text-red-500" />
        <h1 className="text-xl font-black">გადახდა ვერ შესრულდა</h1>
        <p className="text-sm text-slate-600">
          {p.bankMessage ? `ბანკის პასუხი: ${p.bankMessage}. ` : ''}თანხა არ ჩამოგეჭრათ. შეგიძლიათ სცადოთ თავიდან პირადი კაბინეტიდან.
        </p>
        {details}
        <PortalButton label="თავიდან ცდა კაბინეტიდან" />
      </>
    );
  }

  if (p.status === 'refunded' || p.status === 'refunded_partially') {
    return (
      <>
        <CheckCircle2 className="w-14 h-14 mx-auto text-slate-400" />
        <h1 className="text-xl font-black">{p.status === 'refunded' ? 'თანხა დაბრუნებულია' : 'თანხა ნაწილობრივ დაბრუნებულია'}</h1>
        {details}
        <PortalButton />
      </>
    );
  }

  return (
    <>
      <Clock className="w-14 h-14 mx-auto text-amber-500" />
      <h1 className="text-xl font-black">გადახდა მუშავდება</h1>
      <p className="text-sm text-slate-600">
        ბანკი ჯერ ამუშავებს გადახდას. შედეგი პირად კაბინეტში რამდენიმე წუთში გამოჩნდება. თუ გადახდა არ დაგისრულებიათ,
        შეგიძლიათ თავიდან დაიწყოთ კაბინეტიდან.
      </p>
      {details}
      <PortalButton />
    </>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-slate-500">{label}:</dt>
      <dd className={`font-bold text-slate-900 text-right break-all ${mono ? 'font-mono text-xs' : ''}`}>{value}</dd>
    </div>
  );
}

function PortalButton({ label = 'პირად კაბინეტში გადასვლა' }: { label?: string }) {
  return (
    <Link
      href="/portal"
      className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-sm"
    >
      <span>{label}</span>
      <ChevronRight className="w-4 h-4" />
    </Link>
  );
}
