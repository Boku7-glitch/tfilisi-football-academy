'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { 
  X, 
  User, 
  LogIn, 
  Lock, 
  Award, 
  Users, 
  ChevronRight,
  UserPlus,
  Phone,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  ArrowLeft
} from 'lucide-react';
import { useAcademy } from '../context/AcademyContext';
import { useToast } from '../context/ToastContext';
import { firebaseService } from '../lib/firebase/service';
import { isFirebaseConfigured } from '../lib/firebase/config';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultRole?: 'parent' | 'coach';
  /** Which form to show when the window opens. */
  initialMode?: 'signin' | 'signup';
  /**
   * Called after a successful sign-in / sign-up instead of going to /portal or /admin.
   * Used by the booking form, which continues by itself afterwards.
   */
  onAuthenticated?: () => void;
  /**
   * Sign-up normally also registers the new member in the chosen group. The booking form
   * registers the child itself, so it turns this off to avoid a duplicate child.
   */
  createMemberOnSignup?: boolean;
}

export default function AuthModal({
  isOpen,
  onClose,
  defaultRole = 'parent',
  initialMode = 'signin',
  onAuthenticated,
  createMemberOnSignup = true,
}: AuthModalProps) {
  const { loginAs, addPlayer, groups } = useAcademy();
  const { showToast } = useToast();
  const router = useRouter();

  // Mode: Sign In vs Sign Up vs Forgot Password
  const [authMode, setAuthMode] = useState<'signin' | 'signup' | 'forgot'>('signin');
  const [selectedRole, setSelectedRole] = useState<'parent' | 'coach'>(defaultRole);

  // Clean empty inputs - NO hardcoded fake accounts!
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');

  // Member group selection
  const [selectedGroupId, setSelectedGroupId] = useState(groups[0]?.id || 'vaz-u12');

  // Animation & UI states
  const [isRendered, setIsRendered] = useState(isOpen);
  const [isClosing, setIsClosing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loginSuccess, setLoginSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [resetSentMsg, setResetSentMsg] = useState('');

  // Handle open / close synchronization with animation (depends ONLY on isOpen to prevent re-open flash)
  useEffect(() => {
    if (isOpen) {
      // Opening/closing animation is driven by the isOpen prop.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsRendered(true);
      setIsClosing(false);
      setLoginSuccess(false);
      setErrorMsg('');
      setAuthMode(initialMode);
    } else {
      setIsClosing(true);
      const timer = setTimeout(() => {
        setIsRendered(false);
        setIsClosing(false);
        setLoginSuccess(false);
      }, 220);
      return () => clearTimeout(timer);
    }
  }, [isOpen, initialMode]);

  // Smooth close handler with full exit animation
  const handleSmoothClose = useCallback(() => {
    if (isClosing) return;
    setIsClosing(true);
    setTimeout(() => {
      setIsRendered(false);
      setIsClosing(false);
      setLoginSuccess(false);
      onClose();
    }, 220);
  }, [isClosing, onClose]);

  // Escape key listener for graceful closing
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isRendered && !isClosing) {
        handleSmoothClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isRendered, isClosing, handleSmoothClose]);

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (authMode === 'forgot') {
      if (!email) {
        setErrorMsg('გთხოვთ შეიყვანოთ ელ-ფოსტა');
        return;
      }
      setIsLoading(true);
      const res = await firebaseService.resetPassword(email);
      setIsLoading(false);
      if (res.success) {
        setResetSentMsg(res.message || 'პაროლის აღდგენის ბმული წარმატებით გაიგზავნა თქვენს ელ-ფოსტაზე.');
      } else {
        setErrorMsg(res.error || 'პაროლის აღდგენა ვერ მოხერხდა.');
      }
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRegex.test(email.trim())) {
      setErrorMsg('გთხოვთ შეიყვანოთ სწორი ელ-ფოსტის მისამართი');
      return;
    }
    if (!password || password.length < 6) {
      setErrorMsg('პაროლი უნდა შედგებოდეს მინიმუმ 6 სიმბოლოსგან');
      return;
    }
    if (authMode === 'signup' && (!fullName || fullName.trim().length < 3)) {
      setErrorMsg('გთხოვთ შეიყვანოთ სრული სახელი და გვარი');
      return;
    }
    if (authMode === 'signup' && phone.trim()) {
      const digits = phone.replace(/\D/g, '');
      if (digits.length < 9) {
        setErrorMsg('გთხოვთ შეიყვანოთ სწორი ტელეფონის ნომერი (მინ. 9 ციფრი)');
        return;
      }
    }

    setIsLoading(true);

    // With Firebase the role only ever comes from the user's Firestore profile; the role picker
    // in this form is just a hint for the local demo mode.
    let activeRole: 'parent' | 'coach' | 'admin' = isFirebaseConfigured() ? 'parent' : selectedRole;
    let activeName = fullName;
    let activePhone = phone;
    let activeUid: string | undefined = undefined;
    let activeVerified: boolean | undefined = undefined;

    // Firebase authentication if configured
    if (isFirebaseConfigured()) {
      if (authMode === 'signup') {
        const res = await firebaseService.signUp(email, password, {
          fullName,
          phone
        });
        if (!res.success && !res.fallback) {
          setErrorMsg(res.error || 'რეგისტრაცია ვერ მოხერხდა. სცადეთ თავიდან.');
          setIsLoading(false);
          return;
        }
        if (res.user) {
          activeUid = res.user.uid;
          activeVerified = res.user.emailVerified;
        }
      } else {
        const res = await firebaseService.signIn(email, password);
        if (!res.success && !res.fallback) {
          setErrorMsg(res.error || 'არასწორი ელ-ფოსტა ან პაროლი');
          setIsLoading(false);
          return;
        }
        if (res.user) {
          activeUid = res.user.uid;
          activeVerified = res.user.emailVerified;
        }
        if (res.profile) {
          if (res.profile.fullName) activeName = res.profile.fullName;
          if (res.profile.phone) activePhone = res.profile.phone;
          if (res.profile.role === 'admin' || res.profile.role === 'coach' || res.profile.role === 'parent') {
            activeRole = res.profile.role;
          }
        }
      }
    } else {
      // Smooth local handshake simulation
      await new Promise(resolve => setTimeout(resolve, 350));
    }

    let createdChildId: string | undefined = undefined;

    // If academy member signs up, create their player profile directly with clean new-member state
    if (authMode === 'signup' && createMemberOnSignup) {
      activeRole = 'parent';
      const selectedGroup = groups.find(g => g.id === selectedGroupId) || groups[0];
      const nameParts = activeName.trim().split(' ');
      const memberFirst = nameParts[0] || 'წევრი';
      const memberLast = nameParts.slice(1).join(' ') || '';
      const parsedYear = parseInt(selectedGroup.birthYears.split('-')[0].trim(), 10) || 2014;
      
      createdChildId = `pl-${Date.now()}`;
      const newPlayerData = {
        firstName: memberFirst,
        lastName: memberLast,
        birthYear: parsedYear,
        age: new Date().getFullYear() - parsedYear,
        position: 'განსაზღვრის პროცესში',
        jerseyNumber: 0,
        groupId: selectedGroup.id,
        groupName: selectedGroup.name,
        coachId: selectedGroup.coachId,
        coachName: selectedGroup.coachName,
        locationId: selectedGroup.locationId,
        locationName: selectedGroup.locationName,
        parentName: activeName,
        parentPhone: activePhone,
        parentEmail: email,
        isIndividualTraining: false,
        monthlyFee: selectedGroup.monthlyFee,
        paymentStatus: 'pending' as const,
        attendanceRate: 100,
        medicalClearance: false,
        createdAt: Date.now()
      };

      const createdPlayer = addPlayer({
        id: createdChildId,
        ...newPlayerData
      });
      createdChildId = createdPlayer.id;
    }

    loginAs(activeRole, {
      ...(activeUid ? { id: activeUid } : {}),
      name: activeName || (activeRole === 'coach' || activeRole === 'admin' ? 'მწვრთნელი / მენეჯერი' : 'აკადემიის წევრი'),
      email: email,
      phone: activePhone,
      assignedPlayerId: createdChildId,
      ...(activeVerified !== undefined ? { emailVerified: activeVerified } : {}),
    });

    setIsLoading(false);
    setLoginSuccess(true);

    showToast(
      authMode === 'signup'
        ? isFirebaseConfigured()
          ? 'რეგისტრაცია დასრულდა! დაადასტურეთ ელ-ფოსტა — ბმული გამოგიგზავნეთ.'
          : 'რეგისტრაცია წარმატებით დასრულდა!'
        : 'ავტორიზაცია წარმატებით შესრულდა!',
      'success'
    );

    // Fire-and-forget Gmail notification. The server only emails the signed-in account itself,
    // proven by its Firebase ID token, so the endpoint cannot be used to email anyone else.
    const notifyType = authMode === 'signup' ? 'signup' : 'signin';
    firebaseService
      .getIdToken()
      .then((idToken) => {
        if (!idToken) return;
        return fetch('/api/notify', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ type: notifyType }),
        });
      })
      .catch(() => {});

    setTimeout(() => {
      setIsClosing(true);
      if (onAuthenticated) {
        // The caller (e.g. the booking form) continues by itself.
        onAuthenticated();
      } else if (activeRole === 'coach' || activeRole === 'admin') {
        router.push('/admin');
      } else {
        router.push('/portal');
      }
      setTimeout(() => {
        setIsRendered(false);
        setIsClosing(false);
        onClose();
      }, 200);
    }, 350);
  };

  if (!isRendered) return null;

  return (
    <div 
      className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-md ${
        isClosing ? 'modal-backdrop-out' : 'modal-backdrop-in'
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleSmoothClose();
      }}
    >
      <div 
        className={`relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden flex flex-col max-h-[92vh] ${
          isClosing ? 'modal-box-out' : 'modal-box-in'
        }`}
      >
        {/* Modal Top Header Bar */}
        <div className="bg-[#061325] px-5 sm:px-6 py-4 text-white flex items-center justify-between shrink-0 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-sky-400">
              {authMode === 'signin' ? (
                <LogIn className="w-4 h-4" />
              ) : authMode === 'signup' ? (
                <UserPlus className="w-4 h-4" />
              ) : (
                <KeyRound className="w-4 h-4 text-amber-400" />
              )}
            </div>
            <div>
              <h3 className="font-black text-sm sm:text-base tracking-tight flex items-center gap-2">
                {authMode === 'signin'
                  ? 'სისტემაში შესვლა'
                  : authMode === 'signup'
                  ? 'ახალი რეგისტრაცია'
                  : 'პაროლის აღდგენა'}
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-blue-600/30 text-blue-300 border border-blue-500/30">
                  Tfilisi
                </span>
              </h3>
              <p className="text-[10px] sm:text-[11px] text-slate-400">
                {authMode === 'signin'
                  ? 'შეიყვანეთ თქვენი მონაცემები'
                  : authMode === 'signup'
                  ? 'შეავსეთ სარეგისტრაციო ფორმა'
                  : 'მიუთითეთ ელ-ფოსტა პაროლის აღსადგენად'}
              </p>
            </div>
          </div>

          {/* Smooth Close Button */}
          <button
            type="button"
            onClick={handleSmoothClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            title="დახურვა"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Auth Mode Toggle Tabs (შესვლა vs რეგისტრაცია) */}
        {authMode !== 'forgot' && (
          <div className="flex border-b border-slate-200 bg-slate-50 text-xs font-bold shrink-0">
            <button
              type="button"
              onClick={() => {
                setAuthMode('signin');
                setErrorMsg('');
                setResetSentMsg('');
              }}
              className={`flex-1 py-3 text-center transition-all border-b-2 flex items-center justify-center gap-1.5 ${
                authMode === 'signin'
                  ? 'border-blue-600 text-blue-700 bg-white font-black'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>ავტორიზაცია</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('signup');
                setSelectedRole('parent');
                setErrorMsg('');
                setResetSentMsg('');
              }}
              className={`flex-1 py-3 text-center transition-all border-b-2 flex items-center justify-center gap-1.5 ${
                authMode === 'signup'
                  ? 'border-blue-600 text-blue-700 bg-white font-black'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>რეგისტრაცია</span>
            </button>
          </div>
        )}

        {/* Role Toggle Tabs (Only in Sign In mode: აკადემიის წევრი vs მწვრთნელი / მენეჯერი) */}
        {authMode === 'signin' && (
          <div className="p-3 sm:p-4 bg-slate-50/60 border-b border-slate-100 shrink-0">
          <div className="text-[11px] font-black uppercase tracking-wider text-slate-500 mb-2">
            აირჩიეთ პროფილი:
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSelectedRole('parent')}
              className={`p-2.5 rounded-xl border text-left transition-all ${
                selectedRole === 'parent'
                  ? 'bg-blue-50 border-blue-600 text-blue-900 shadow-2xs ring-1 ring-blue-600'
                  : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <Users className={`w-4 h-4 ${selectedRole === 'parent' ? 'text-blue-600' : 'text-slate-400'}`} />
                {selectedRole === 'parent' && <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />}
              </div>
              <div className="text-xs font-black truncate">აკადემიის წევრი</div>
              <div className="text-[10px] text-slate-500 truncate">მოთამაშის კაბინეტი</div>
            </button>

            <button
              type="button"
              onClick={() => setSelectedRole('coach')}
              className={`p-2.5 rounded-xl border text-left transition-all ${
                selectedRole === 'coach'
                  ? 'bg-blue-50 border-blue-600 text-blue-900 shadow-2xs ring-1 ring-blue-600'
                  : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <Award className={`w-4 h-4 ${selectedRole === 'coach' ? 'text-blue-600' : 'text-slate-400'}`} />
                {selectedRole === 'coach' && <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />}
              </div>
              <div className="text-xs font-black truncate">მწვრთნელი / მენეჯერი</div>
              <div className="text-[10px] text-slate-500 truncate">სამწვრთნელო პანელი</div>
            </button>
          </div>
        </div>
        )}

        {/* Clean Input Form - Scrollable */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-3.5 overflow-y-auto flex-1">
          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-red-50 text-red-700 text-xs flex items-center gap-2 border border-red-200 animate-toast-slide">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {resetSentMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 text-emerald-800 text-xs flex items-start gap-2.5 border border-emerald-200 animate-toast-slide">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-emerald-900">აღდგენის ინსტრუქცია გაგზავნილია!</p>
                <p className="text-[11px] text-emerald-700 mt-0.5">{resetSentMsg}</p>
              </div>
            </div>
          )}

          {/* Full name input (Only in Signup mode) */}
          {authMode === 'signup' && (
            <div>
              <label htmlFor="auth-full-name" className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                სახელი და გვარი
              </label>
              <div className="relative">
                <input id="auth-full-name" autoComplete="name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-hidden focus:border-blue-600 focus:ring-2 focus:ring-blue-100 text-slate-900 transition-all font-medium"
                  placeholder="მაგ. საბა ბოკუჩავა"
                  required
                />
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              </div>
            </div>
          )}

          {/* Group selector for Academy Member (Only in Member Signup mode) */}
          {authMode === 'signup' && selectedRole === 'parent' && createMemberOnSignup && (
            <div>
              <label htmlFor="auth-group" className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                ასაკობრივი ჯგუფი / კატეგორია
              </label>
              <div className="relative">
                <select id="auth-group"
                  value={selectedGroupId}
                  onChange={(e) => setSelectedGroupId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-bold text-slate-800 focus:outline-hidden focus:border-blue-600 focus:ring-2 focus:ring-blue-100 transition-all truncate"
                >
                  {groups.map(g => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({g.birthYears}) — ₾{g.monthlyFee}/თვე
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Phone input (Only in Signup mode) */}
          {authMode === 'signup' && (
            <div>
              <label htmlFor="auth-phone" className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                ტელეფონის ნომერი
              </label>
              <div className="relative">
                <input id="auth-phone" autoComplete="tel"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-hidden focus:border-blue-600 focus:ring-2 focus:ring-blue-100 text-slate-900 transition-all font-medium"
                  placeholder="+995 5__ __ __ __"
                />
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              </div>
            </div>
          )}

          {/* Email input */}
          <div>
            <label htmlFor="auth-email" className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
              ელ-ფოსტა
            </label>
            <div className="relative">
              <input id="auth-email" autoComplete="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-hidden focus:border-blue-600 focus:ring-2 focus:ring-blue-100 text-slate-900 transition-all font-medium"
                placeholder="name@example.com"
                required
              />
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            </div>
          </div>

          {/* Password input (Hidden in Forgot Password mode) */}
          {authMode !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="auth-password" className="block text-[11px] font-bold uppercase tracking-wider text-slate-700">
                  პაროლი
                </label>
                {authMode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('forgot');
                      setErrorMsg('');
                      setResetSentMsg('');
                    }}
                    className="text-[11px] text-blue-600 hover:underline font-bold"
                  >
                    დაგავიწყდათ?
                  </button>
                )}
              </div>
              <div className="relative">
                <input id="auth-password" autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-hidden focus:border-blue-600 focus:ring-2 focus:ring-blue-100 text-slate-900 transition-all font-medium"
                  placeholder="••••••••"
                  required
                />
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 p-0.5 rounded-md transition-colors"
                  title={showPassword ? 'პაროლის დამალვა' : 'პაროლის ჩვენება'}
                  aria-label={showPassword ? 'პაროლის დამალვა' : 'პაროლის ჩვენება'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          {authMode === 'signup' && (
            <p className="text-[11px] text-slate-500 leading-relaxed">
              რეგისტრაციით ეთანხმებით, რომ თქვენს და თქვენი შვილის მონაცემებს დავამუშავებთ{' '}
              <a
                href="/privacy"
                target="_blank"
                rel="noopener"
                className="text-blue-700 font-bold hover:underline"
              >
                კონფიდენციალურობის პოლიტიკის
              </a>{' '}
              შესაბამისად.
            </p>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isLoading || loginSuccess}
            className="w-full py-3 rounded-xl font-black text-white bg-blue-600 hover:bg-blue-700 active:scale-98 shadow-md shadow-blue-600/20 transition-all flex items-center justify-center gap-2 text-xs sm:text-sm mt-2"
          >
            {isLoading ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : loginSuccess ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-300 animate-bounce-in" />
                <span>{authMode === 'signin' ? 'შესვლა წარმატებულია...' : 'რეგისტრაცია წარმატებულია...'}</span>
              </>
            ) : resetSentMsg ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-300 animate-bounce-in" />
                <span>ბმული გაგზავნილია</span>
              </>
            ) : (
              <>
                <span>
                  {authMode === 'forgot'
                    ? 'აღდგენის ბმულის გაგზავნა'
                    : authMode === 'signin'
                    ? 'სისტემაში შესვლა'
                    : 'ანგარიშის შექმნა'}
                </span>
                <ChevronRight className="w-4 h-4" />
              </>
            )}
          </button>

          {/* Switch Mode Footer Link */}
          <div className="text-center pt-2">
            {authMode === 'forgot' ? (
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signin');
                  setErrorMsg('');
                  setResetSentMsg('');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>ავტორიზაციაზე დაბრუნება</span>
              </button>
            ) : authMode === 'signin' ? (
              <p className="text-xs text-slate-500">
                არ გაქვთ ანგარიში?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signup');
                    setSelectedRole('parent');
                    setErrorMsg('');
                    setResetSentMsg('');
                  }}
                  className="font-bold text-blue-600 hover:underline"
                >
                  დარეგისტრირდით
                </button>
              </p>
            ) : (
              <p className="text-xs text-slate-500">
                უკვე გაქვთ ანგარიში?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signin');
                    setErrorMsg('');
                    setResetSentMsg('');
                  }}
                  className="font-bold text-blue-600 hover:underline"
                >
                  გაიარეთ ავტორიზაცია
                </button>
              </p>
            )}
          </div>
        </form>

      </div>
    </div>
  );
}
