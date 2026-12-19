'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { X, CreditCard, CheckCircle2, Shield, Calendar, MapPin, ChevronRight, AlertTriangle, Lock } from 'lucide-react';
import { Coach } from '../data/mockData';
import { useLanguage } from '../context/LanguageContext';
import { useAcademy, AcademyGroup } from '../context/AcademyContext';
import { useToast } from '../context/ToastContext';
import { isFirebaseConfigured } from '../lib/firebase/config';
import AuthModal from './AuthModal';
import { isBankPaymentUrl, paymentErrorMessage, startOnlinePayment } from '../lib/payments/client';

// With Firebase, a child can only be saved by a signed-in parent (see firestore.rules),
// so visitors without an account sign up / sign in first and then continue here.
const FIREBASE_MODE = isFirebaseConfigured();

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  group?: AcademyGroup | null;
  coach?: Coach | null;
  date?: string;
  timeSlot?: string;
  customFee?: number;
  locationName?: string;
}

export default function BookingModal({
  isOpen,
  onClose,
  group,
  coach,
  date,
  timeSlot,
  customFee,
  locationName,
}: BookingModalProps) {
  const { language, t } = useLanguage();
  const { currentUser, groups, addPlayer, addPlayerAsync, loginAs } = useAcademy();
  const { showToast } = useToast();
  const router = useRouter();

  const [isSuccess, setIsSuccess] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signup');
  const needsAccount = FIREBASE_MODE && !currentUser;
  const [loading, setLoading] = useState(false);

  // Member enrollment details
  const [childFullName, setChildFullName] = useState('');
  const [birthYear, setBirthYear] = useState(2014);
  const [parentName, setParentName] = useState(currentUser?.name || '');
  const [parentPhone, setParentPhone] = useState(currentUser?.phone || '+995 5');
  const [parentEmail, setParentEmail] = useState(currentUser?.email || '');

  // Agreement to the terms and the refund policy (the bank requires these to be shown before paying)
  const [agreed, setAgreed] = useState(false);
  // Set when the child was saved but the bank's payment page could not be opened
  const [paymentProblem, setPaymentProblem] = useState<string | null>(null);

  if (!isOpen) return null;

  // With Firebase the child is always registered under the signed-in account's email.
  const effectiveEmail = FIREBASE_MODE ? currentUser?.email || '' : parentEmail;

  const title = group
    ? language === 'ka'
      ? group.name
      : `${group.birthYears} Squad (${group.category.split(' ')[0]})`
    : `${language === 'ka' ? 'ინდივიდუალური მომზადება' : '1-on-1 Session'} (${coach?.name})`;
  const fee = group ? group.monthlyFee : customFee || 240;

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!childFullName.trim() || childFullName.trim().length < 3) {
      showToast('გთხოვთ შეიყვანოთ მოთამაშის სახელი და გვარი', 'error');
      return;
    }
    if (parentPhone.trim() && parentPhone.replace(/\D/g, '').length < 9) {
      showToast('გთხოვთ შეიყვანოთ სწორი ტელეფონის ნომერი', 'error');
      return;
    }
    if (needsAccount) {
      setAuthMode('signup');
      setAuthOpen(true);
      return;
    }
    if (effectiveEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(effectiveEmail.trim())) {
      showToast('გთხოვთ შეიყვანოთ სწორი ელ-ფოსტა', 'error');
      return;
    }
    if (FIREBASE_MODE && !agreed) {
      showToast('გთხოვთ დაეთანხმოთ წესებსა და პირობებს', 'error');
      return;
    }
    setLoading(true);

    const nameParts = (childFullName || parentName || 'ახალი წევრი').trim().split(' ');
    const firstName = nameParts[0] || 'მოთამაშე';
    const lastName = nameParts.slice(1).join(' ') || 'წევრი';
    const targetGroup = group || groups[0];

    const playerData = {
      firstName,
      lastName,
      birthYear: Number(birthYear),
      age: new Date().getFullYear() - Number(birthYear),
      position: 'ნახევარმცველი',
      jerseyNumber: Math.floor(7 + Math.random() * 15),
      groupId: targetGroup.id,
      groupName: group ? group.name : `ინდივიდუალური (${coach?.name || targetGroup.coachName})`,
      coachId: coach?.id || targetGroup.coachId,
      coachName: coach?.name || targetGroup.coachName,
      locationId: targetGroup.locationId,
      locationName: locationName || targetGroup.locationName,
      parentName: parentName || currentUser?.name || `${firstName} ${lastName}`,
      parentPhone: parentPhone || '+995 599 00 00 00',
      parentEmail: effectiveEmail || 'member@tfilisifa.ge',
      isIndividualTraining: Boolean(coach),
      monthlyFee: fee,
      paymentStatus: 'pending' as const,
      attendanceRate: 100,
      medicalClearance: true,
      notes: coach
        ? `ინდივიდუალური პროგრამა: ${date} (${timeSlot})`
        : `ონლაინ ჩარიცხვა ჯგუფში: ${group?.name}`,
    };

    if (FIREBASE_MODE && currentUser) {
      const { player: createdPlayer, saved } = await addPlayerAsync(playerData);
      if (!saved) {
        setLoading(false);
        showToast('მოთამაშის შენახვა ვერ მოხერხდა. სცადეთ თავიდან.', 'error');
        return;
      }
      // Keep the real signed-in account (and its role); just point the portal at the new child.
      loginAs(currentUser.role, { ...currentUser, assignedPlayerId: createdPlayer.id });

      // Pay the first month right away on Bank of Georgia's page. If that cannot start, the child
      // stays registered and the parent can pay from the portal.
      const payment = await startOnlinePayment(createdPlayer.id);
      if (payment.ok && isBankPaymentUrl(payment.redirectUrl)) {
        window.location.assign(payment.redirectUrl);
        return; // keep the button busy while the bank's page opens
      }
      setPaymentProblem(paymentErrorMessage(payment.ok ? 'bank_error' : payment.error));
    } else {
      const createdPlayer = addPlayer(playerData);
      // Local demo mode: activate a demo parent session.
      loginAs('parent', {
        name: parentName || `${firstName} ${lastName}`,
        email: parentEmail || 'member@tfilisifa.ge',
        phone: parentPhone,
        assignedPlayerId: createdPlayer.id,
      });
    }

    setLoading(false);
    setIsSuccess(true);
  };

  const handleClose = () => {
    setIsSuccess(false);
    setPaymentProblem(null);
    onClose();
  };

  const handleGoToPortal = () => {
    setIsSuccess(false);
    setPaymentProblem(null);
    onClose();
    router.push('/portal');
  };

  return (
    <>
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="bg-[#061325] px-4 sm:px-6 py-4 text-white flex items-center justify-between shrink-0 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-slate-800 text-blue-400">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-sm sm:text-base tracking-tight">{t.bookingModal.headerTitle}</h3>
              <p className="text-[10px] sm:text-xs text-blue-400 font-mono">{t.bookingModal.subTitle}</p>
            </div>
          </div>
          <button aria-label="დახურვა"
            type="button"
            onClick={handleClose}
            className="p-1 rounded-md hover:bg-slate-800 text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          {isSuccess ? (
            <div className="text-center py-5 space-y-4">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-300">
                <CheckCircle2 className="w-7 h-7 sm:w-8 sm:h-8" />
              </div>
              <h4 className="text-base sm:text-lg font-black text-slate-900">
                მოთამაშე დარეგისტრირდა
              </h4>
              {paymentProblem ? (
                <div className="max-w-sm mx-auto p-3 rounded-xl bg-amber-50 border border-amber-200 text-left flex gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-900 leading-relaxed">
                    გადახდა ვერ დაიწყო: {paymentProblem} საფასურის გადახდა შეგიძლიათ პირადი კაბინეტიდან.
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
                  მოთამაშის მონაცემები და სავარჯიშო განრიგი უკვე ხელმისაწვდომია თქვენს პირად კაბინეტში.
                </p>
              )}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleGoToPortal}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs sm:text-sm font-black bg-blue-600 text-white hover:bg-blue-700 transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <span>პირად კაბინეტში გადასვლა</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors"
                >
                  {t.bookingModal.finishBtn}
                </button>
              </div>
            </div>
          ) : needsAccount ? (
            <div className="text-center py-4 space-y-4">
              <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto border border-blue-200">
                <Shield className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h4 className="text-base font-black text-slate-900">ჯერ შექმენით ანგარიში</h4>
                <p className="text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
                  მოთამაშის რეგისტრაციისთვის საჭიროა მშობლის ანგარიში. ასე ბავშვის მონაცემები,
                  განრიგი და გადახდები თქვენს პირად კაბინეტში შეინახება.
                </p>
              </div>
              <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200/80 text-left">
                <div className="text-[10px] uppercase font-extrabold text-blue-700 tracking-wider">
                  {t.bookingModal.selectedProgram}
                </div>
                <div className="text-sm font-black text-slate-900">{title}</div>
              </div>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => { setAuthMode('signup'); setAuthOpen(true); }}
                  className="w-full py-3 rounded-xl text-xs sm:text-sm font-black bg-blue-600 text-white hover:bg-blue-700 transition-colors shadow-sm"
                >
                  ანგარიშის შექმნა
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthMode('signin'); setAuthOpen(true); }}
                  className="w-full py-2.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors"
                >
                  უკვე მაქვს ანგარიში — შესვლა
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handlePay} className="space-y-3.5 sm:space-y-4">
              
              {/* Summary Card */}
              <div className="p-3 sm:p-3.5 rounded-xl bg-blue-50/70 border border-blue-200/80 space-y-1.5">
                <div className="text-[10px] sm:text-[11px] uppercase font-extrabold text-blue-700 tracking-wider">
                  {t.bookingModal.selectedProgram}
                </div>
                <div className="text-sm sm:text-base font-black text-slate-900">{title}</div>

                {group && (
                  <div className="text-xs text-slate-600 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>{group.days} · {group.hours}</span>
                  </div>
                )}

                {coach && (
                  <div className="text-xs text-slate-600 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>{locationName || 'საბურთალო'} · {date} · {timeSlot}</span>
                  </div>
                )}
              </div>

              {/* Member Registration Info */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                  მოთამაშისა და მშობლის მონაცემები (კაბინეტის აქტივაციისთვის)
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="booking-child-name" className="block text-[11px] font-bold text-slate-700 mb-0.5">
                      მოთამაშის სახელი და გვარი *
                    </label>
                    <input
                      id="booking-child-name"
                      name="childName"
                      type="text"
                      required
                      value={childFullName}
                      onChange={(e) => setChildFullName(e.target.value)}
                      placeholder="მაგ: ნიკოლოზ ბერიძე"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-900"
                    />
                  </div>
                  <div>
                    <label htmlFor="booking-birth-year" className="block text-[11px] font-bold text-slate-700 mb-0.5">
                      დაბ. წელი
                    </label>
                    <input
                      id="booking-birth-year"
                      name="birthYear"
                      type="number"
                      min={2009}
                      max={2021}
                      value={birthYear}
                      onChange={(e) => setBirthYear(Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="booking-parent-phone" className="block text-[11px] font-bold text-slate-700 mb-0.5">
                      მშობლის ტელეფონი *
                    </label>
                    <input
                      id="booking-parent-phone"
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      required
                      value={parentPhone}
                      onChange={(e) => setParentPhone(e.target.value)}
                      placeholder="+995 599 00 00 00"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-900"
                    />
                  </div>
                  <div>
                    <label htmlFor="booking-parent-email" className="block text-[11px] font-bold text-slate-700 mb-0.5">
                      ელ-ფოსტა *
                    </label>
                    <input
                      id="booking-parent-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={effectiveEmail}
                      onChange={(e) => setParentEmail(e.target.value)}
                      readOnly={FIREBASE_MODE}
                      placeholder="parent@example.com"
                      className={`w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-900 ${FIREBASE_MODE ? 'bg-slate-100 text-slate-600' : 'bg-white'}`}
                    />
                  </div>
                </div>
              </div>

              {/* Price Row */}
              <div className="flex justify-between items-baseline p-2.5 sm:p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-xs sm:text-sm font-bold text-slate-700">{t.bookingModal.totalAmount}</span>
                <span className="text-lg sm:text-xl font-black text-blue-700">₾{fee}.00</span>
              </div>

              {/* Payment happens on the bank's page */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex gap-2.5">
                <Lock className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed">
                  {FIREBASE_MODE
                    ? 'ღილაკზე დაჭერის შემდეგ გადახვალთ საქართველოს ბანკის დაცულ გადახდის გვერდზე (ბარათი, Apple Pay, Google Pay, ინტერნეტ ბანკი). ბარათის მონაცემებს ჩვენი საიტი არ ხედავს და არ ინახავს.'
                    : 'სატესტო რეჟიმი: ონლაინ გადახდა გამორთულია, მოთამაშე დარეგისტრირდება გადაუხდელი სტატუსით.'}
                </p>
              </div>

              {FIREBASE_MODE && (
                <label htmlFor="booking-agree" className="flex items-start gap-2 text-[11px] sm:text-xs text-slate-600 leading-relaxed cursor-pointer">
                  <input
                    id="booking-agree"
                    type="checkbox"
                    required
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-blue-600 shrink-0"
                  />
                  <span>
                    ვეთანხმები{' '}
                    <Link href="/terms" target="_blank" className="font-bold text-blue-700 underline">
                      წესებსა და პირობებს
                    </Link>{' '}
                    და{' '}
                    <Link href="/refund-policy" target="_blank" className="font-bold text-blue-700 underline">
                      გაუქმებისა და თანხის დაბრუნების პოლიტიკას
                    </Link>
                  </span>
                </label>
              )}

              {/* Action */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-lg font-black uppercase tracking-wider text-white bg-blue-600 hover:bg-blue-700 shadow-sm transition-all flex items-center justify-center gap-2 text-xs sm:text-sm"
              >
                {loading ? (
                  <span>{t.bookingModal.processing}</span>
                ) : (
                  <>
                    <CreditCard className="w-4 h-4" />
                    <span>{FIREBASE_MODE ? `${t.bookingModal.payBtn} & გაწევრიანება (₾${fee}.00)` : 'რეგისტრაცია'}</span>
                  </>
                )}
              </button>

              <div className="text-center text-[10px] sm:text-[11px] text-slate-400">
                {t.bookingModal.secureNotice}
              </div>
            </form>
          )}
        </div>

      </div>
    </div>
    <AuthModal
      isOpen={authOpen}
      onClose={() => setAuthOpen(false)}
      initialMode={authMode}
      createMemberOnSignup={false}
      onAuthenticated={() => setAuthOpen(false)}
    />
    </>
  );
}
