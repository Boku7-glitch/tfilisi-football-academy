'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { 
  Users, 
  Calendar, 
  CreditCard, 
  Award, 
  Plus, 
  Search, 
  Bell, 
  CheckCircle, 
  AlertTriangle, 
  Clock, 
  MapPin, 
  Phone, 
  ArrowLeft, 
  Trash2, 
  Edit, 
  Zap,
  Send,
  Inbox,
  LogOut,
  Lock
} from 'lucide-react';
import { useAcademy, Player, BillingRecord, getCurrentBillingPeriod } from '../../context/AcademyContext';
import AuthModal from '../../components/AuthModal';
import Image from 'next/image';
import MatchesTab from './_components/MatchesTab';
import CmsTab, { type CmsSubTab } from './_components/CmsTab';
import ApplicationsTab from './_components/ApplicationsTab';
import { useApplications } from './_components/useApplications';
import type { Application } from '../../lib/applications/types';
import { paymentMethodLabel } from '../../lib/payments/labels';

export default function AdminPage() {
  const router = useRouter();
  const { 
    isLoaded,
    currentUser,
    players,
    groups, 
    matchEvents, 
    billingRecords,
    addPlayer,
    updatePlayer,
    deletePlayer,
    sendPaymentReminders,
    markRecordPaidManually,
    logout
  } = useAcademy();

  // Active top tab in admin panel
  const [activeTab, setActiveTab] = useState<'roster' | 'applications' | 'finance' | 'matches' | 'cms'>('roster');
  const applications = useApplications(currentUser?.role === 'admin' || currentUser?.role === 'coach');
  // Which bills the finance tab lists: a month ("დეკემბერი 2026"), only debts, or everything.
  const [billFilter, setBillFilter] = useState<string>('month');
  const [sendingReminders, setSendingReminders] = useState(false);
  const [cmsSubTab, setCmsSubTab] = useState<CmsSubTab>('news');
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const handleLogout = () => {
    setIsLoggingOut(true);
    setTimeout(() => {
      logout();
      setIsLoggingOut(false);
      router.push('/');
    }, 450);
  };

  // Search & Filter state for kids roster
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroupFilter, setSelectedGroupFilter] = useState('all');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('all');
  const [selectedTrainingType, setSelectedTrainingType] = useState('all');

  const [billingPeriod, setBillingPeriod] = useState({ month: 'დეკემბერი', year: 2026, dueDate: '2026-12-25' });


  // New / Edit Player Modal state
  const [playerModalOpen, setPlayerModalOpen] = useState(false);
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [newFirstName, setNewFirstName] = useState('');
  const [newLastName, setNewLastName] = useState('');
  const [newBirthYear, setNewBirthYear] = useState(2014);
  const [newPosition, setNewPosition] = useState('ნახევარმცველი');
  const [newJersey, setNewJersey] = useState(11);
  const [newPlayerGroup, setNewPlayerGroup] = useState(groups[0]?.id || '');
  const [newParentName, setNewParentName] = useState('');
  const [newParentPhone, setNewParentPhone] = useState('+995 5');
  const [newParentEmail, setNewParentEmail] = useState('');
  const [newIsIndividual, setNewIsIndividual] = useState(false);
  const [newFee, setNewFee] = useState(150);


  useEffect(() => {
    const period = getCurrentBillingPeriod();
    // Today's date must be read in the browser: this page is pre-rendered at build time.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBillingPeriod(period);
  }, []);

  // Notification Toast state
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Filtered Players list
  const filteredPlayers = useMemo(() => {
    return players.filter(player => {
      const matchesSearch = 
        `${player.firstName} ${player.lastName}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
        player.parentPhone.includes(searchQuery) ||
        player.parentName.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesGroup = selectedGroupFilter === 'all' || player.groupId === selectedGroupFilter;
      const matchesStatus = selectedStatusFilter === 'all' || player.paymentStatus === selectedStatusFilter;
      const matchesType = selectedTrainingType === 'all' || 
        (selectedTrainingType === 'individual' ? player.isIndividualTraining : !player.isIndividualTraining);

      return matchesSearch && matchesGroup && matchesStatus && matchesType;
    });
  }, [players, searchQuery, selectedGroupFilter, selectedStatusFilter, selectedTrainingType]);

  // Financial KPIs
  const currentMonth = `${billingPeriod.month} ${billingPeriod.year}`;
  const shownMonth = billFilter === 'month' ? currentMonth : billFilter;
  const billMonths = useMemo(
    () => [...new Set([...billingRecords].sort((a, b) => b.dueDate.localeCompare(a.dueDate)).map(b => `${b.month} ${b.year}`))],
    [billingRecords]
  );
  const listedBills = useMemo(
    () =>
      billingRecords
        .filter(b =>
          billFilter === 'all' || (billFilter === 'debts' ? b.status === 'overdue' : `${b.month} ${b.year}` === shownMonth)
        )
        // Debts first, then unpaid, then paid.
        .sort((a, b) => a.status.localeCompare(b.status) || a.playerName.localeCompare(b.playerName, 'ka')),
    [billingRecords, billFilter, shownMonth]
  );

  const totalRevenueCollected = useMemo(() => {
    return billingRecords
      .filter(b => b.status === 'paid' && `${b.month} ${b.year}` === currentMonth)
      .reduce((sum, b) => sum + b.amount, 0);
  }, [billingRecords, currentMonth]);

  const totalOutstandingDebt = useMemo(() => {
    return billingRecords
      .filter(b => b.status === 'overdue')
      .reduce((sum, b) => sum + b.amount, 0);
  }, [billingRecords]);

  // Children with at least one overdue bill (one child can owe several months).
  const debtorIds = useMemo(
    () => [...new Set(billingRecords.filter(b => b.status === 'overdue').map(b => b.playerId))],
    [billingRecords]
  );

  const remind = async (playerIds: string[]) => {
    if (sendingReminders) return;
    setSendingReminders(true);
    const res = await sendPaymentReminders(playerIds);
    setSendingReminders(false);
    showToast(res.message);
  };

  const handleOpenAddPlayer = () => {
    setEditingPlayerId(null);
    setNewFirstName('');
    setNewLastName('');
    setNewBirthYear(2014);
    setNewPosition('ნახევარმცველი');
    setNewJersey(11);
    setNewPlayerGroup(groups[0]?.id || '');
    setNewParentName('');
    setNewParentPhone('+995 5');
    setNewParentEmail('');
    setNewIsIndividual(false);
    setNewFee(150);
    setPlayerModalOpen(true);
  };

  // Opens "add player" already filled in with an application from the contact page.
  const handleEnrollApplication = (application: Application) => {
    const [first, ...rest] = application.childName.split(' ');
    const inLocation = groups.filter(g => g.locationId === application.locationId);
    const group =
      inLocation.find(g => g.category.split(/[^A-Za-z0-9-]+/).includes(application.category)) || inLocation[0] || groups[0];
    handleOpenAddPlayer();
    setNewFirstName(first);
    setNewLastName(rest.join(' '));
    setNewBirthYear(application.birthYear);
    setNewPlayerGroup(group?.id || '');
    setNewFee(group?.monthlyFee ?? 150);
    setNewParentName(application.parentName);
    setNewParentPhone(application.parentPhone);
  };

  const handleEditPlayerClick = (player: Player) => {
    setEditingPlayerId(player.id);
    setNewFirstName(player.firstName);
    setNewLastName(player.lastName);
    setNewBirthYear(player.birthYear);
    setNewPosition(player.position);
    setNewJersey(player.jerseyNumber);
    setNewPlayerGroup(player.groupId);
    setNewParentName(player.parentName);
    setNewParentPhone(player.parentPhone);
    setNewParentEmail(player.parentEmail || '');
    setNewIsIndividual(player.isIndividualTraining);
    setNewFee(player.monthlyFee);
    setPlayerModalOpen(true);
  };

  // Handle Player Submit (Add or Update)
  const handleCreatePlayer = (e: React.FormEvent) => {
    e.preventDefault();
    const group = groups.find(g => g.id === newPlayerGroup);
    if (!group) return;

    if (editingPlayerId) {
      updatePlayer(editingPlayerId, {
        firstName: newFirstName,
        lastName: newLastName,
        birthYear: Number(newBirthYear),
        age: new Date().getFullYear() - Number(newBirthYear),
        position: newPosition,
        jerseyNumber: Number(newJersey),
        groupId: group.id,
        groupName: group.name,
        coachId: group.coachId,
        coachName: group.coachName,
        locationId: group.locationId,
        locationName: group.locationName,
        parentName: newParentName,
        parentPhone: newParentPhone,
        parentEmail: newParentEmail,
        isIndividualTraining: newIsIndividual,
        monthlyFee: Number(newFee),
        // A fee typed in here is what online payments charge for this child.
        feeSetByStaff: true
      });
      setPlayerModalOpen(false);
      setEditingPlayerId(null);
      showToast(`✅ მოთამაშის (${newFirstName} ${newLastName}) მონაცემები განახლდა!`);
      return;
    }

    addPlayer({
      firstName: newFirstName,
      lastName: newLastName,
      birthYear: Number(newBirthYear),
      age: new Date().getFullYear() - Number(newBirthYear),
      position: newPosition,
      jerseyNumber: Number(newJersey),
      groupId: group.id,
      groupName: group.name,
      coachId: group.coachId,
      coachName: group.coachName,
      locationId: group.locationId,
      locationName: group.locationName,
      parentName: newParentName,
      parentPhone: newParentPhone,
      parentEmail: newParentEmail,
      isIndividualTraining: newIsIndividual,
      monthlyFee: Number(newFee),
      feeSetByStaff: true,
      paymentStatus: 'pending',
      attendanceRate: 100,
      medicalClearance: true
    });

    setPlayerModalOpen(false);
    setNewFirstName('');
    setNewLastName('');
    setNewParentName('');
    setNewParentEmail('');
    showToast(`✅ მოთამაშე ${newFirstName} ${newLastName} წარმატებით დაემატა ჯგუფში ${group.name}!`);
  };

  // Role-based Auth Guard for Admin / Coach Panel
  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-[#061325] flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-blue-500/20 border-t-blue-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (!currentUser || (currentUser.role !== 'coach' && currentUser.role !== 'admin')) {
    return (
      <div className="min-h-screen bg-[#061325] flex flex-col items-center justify-center p-4 text-white">
        <div className="max-w-md w-full bg-slate-900/90 border border-slate-800 rounded-3xl p-6 sm:p-8 text-center space-y-5 shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center mx-auto text-blue-400">
            <Lock className="w-8 h-8" />
          </div>
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-sky-400 font-bold">
              PROTECTED BACK-END
            </span>
            <h1 className="text-xl font-black mt-1">სამწვრთნელო და სამენეჯერო პანელი</h1>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              ადმინისტრაციულ პანელზე წვდომა აქვთ მხოლოდ აკადემია „ტფილისის“ ავტორიზებულ მწვრთნელებსა და მენეჯერებს.
            </p>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs uppercase tracking-wider transition-all shadow-lg"
            >
              მწვრთნელის / ადმინის ავტორიზაცია
            </button>
            <Link
              href="/"
              className="block w-full py-2.5 rounded-xl text-slate-400 hover:text-white text-xs font-bold transition-colors"
            >
              ← მთავარ გვერდზე დაბრუნება
            </Link>
          </div>
        </div>

        <AuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          defaultRole="coach"
        />
      </div>
    );
  }

  // Shared by the roster table (tablet/desktop) and the roster cards (phones).
  const renderPaymentStatus = (status: Player['paymentStatus']) => (
    <>
      {status === 'paid' && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle className="w-3 h-3" /> გადახდილი
        </span>
      )}
      {status === 'pending' && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-blue-50 text-blue-700 border border-blue-200">
          <Clock className="w-3 h-3" /> მოლოდინში
        </span>
      )}
      {status === 'overdue' && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-red-50 text-red-700 border border-red-200">
          <AlertTriangle className="w-3 h-3" /> დავალიანება
        </span>
      )}
    </>
  );

  const renderPlayerActions = (player: Player) => (
    <div className="flex items-center justify-end gap-1.5">
      {player.paymentStatus === 'overdue' && (
        <button
          type="button"
          onClick={() => void remind([player.id])}
          disabled={sendingReminders}
          className="disabled:opacity-50 p-2 md:p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 transition-colors"
          title="შეხსენების გაგზავნა"
          aria-label="შეხსენების გაგზავნა"
        >
          <Send className="w-4 h-4 md:w-3.5 md:h-3.5" />
        </button>
      )}
      <button
        type="button"
        onClick={() => handleEditPlayerClick(player)}
        className="p-2 md:p-1.5 rounded-lg hover:bg-blue-50 text-slate-400 hover:text-blue-600 transition-colors"
        title="რედაქტირება"
        aria-label="რედაქტირება"
      >
        <Edit className="w-4 h-4 md:w-3.5 md:h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => {
          if (confirm(`დარწმუნებული ხართ რომ გსურთ ${player.firstName} ${player.lastName}-ის წაშლა?`)) {
            deletePlayer(player.id);
            showToast(`მოთამაშე წაიშალა.`);
          }
        }}
        className="p-2 md:p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-red-600 transition-colors"
        title="წაშლა"
        aria-label="წაშლა"
      >
        <Trash2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
      </button>
    </div>
  );

  // Shared by the billing table (tablet/desktop) and the billing cards (phones).
  const renderBillStatus = (status: BillingRecord['status']) => (
    <>
      {status === 'paid' && (
        <span className="px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-emerald-100 text-emerald-800">
          გადახდილი
        </span>
      )}
      {status === 'pending' && (
        <span className="px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-blue-100 text-blue-800">
          მოლოდინში
        </span>
      )}
      {status === 'overdue' && (
        <span className="px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-red-100 text-red-800">
          დავალიანება
        </span>
      )}
    </>
  );

  const renderBillAction = (record: BillingRecord) =>
    record.status !== 'paid' ? (
      <button
        type="button"
        onClick={() => {
          markRecordPaidManually(record.id);
          showToast(`✅ ინვოისი #${record.receiptNumber} მონიშნულია გადახდილად.`);
        }}
        className="px-3 py-2 md:px-2.5 md:py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-2xs transition-colors"
      >
        გადახდილად მონიშვნა
      </button>
    ) : (
      <span className="text-[11px] text-slate-400 font-mono">
        #{record.transactionId}
      </span>
    );

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col selection:bg-blue-600 selection:text-white">
      
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 left-4 right-4 sm:left-auto sm:right-5 z-50 sm:max-w-md p-4 bg-slate-900 text-white rounded-2xl shadow-2xl border border-slate-700 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-4 duration-200">
          <Bell className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="text-xs sm:text-sm font-semibold">{toastMessage}</span>
        </div>
      )}

      {/* Top Admin Header Bar */}
      <header className="bg-[#061325] border-b border-slate-800 text-white sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* min-h instead of a fixed height: on phones the title wraps instead of being clipped */}
          <div className="flex items-center justify-between min-h-16 sm:h-20 py-2 sm:py-0 gap-3 sm:gap-4">

            {/* Left: Brand & Title */}
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
              <Link href="/" className="flex items-center gap-2 group shrink-0">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white p-1 border-2 border-blue-400 flex items-center justify-center shrink-0">
                  <Image
                    src="/logo/tfilisi-crest-navy.svg"
                    width={96}
                    height={96}
                    alt="ტფილისი"
                    className="w-full h-full object-contain"
                  />
                </div>
              </Link>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-black text-xs sm:text-base tracking-tight uppercase leading-tight break-words">
                    სამწვრთნელო და სამენეჯერო პანელი
                  </span>
                  <span className="hidden md:inline-block shrink-0 px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 text-[10px] font-mono font-bold border border-blue-500/30">
                    COACH & SQUAD
                  </span>
                </div>
                <p className="hidden sm:block text-[11px] text-slate-400">
                  სისტემის მართვა · სამწვრთნელო შტაბი & მენეჯმენტი
                </p>
              </div>
            </div>

            {/* Right: Profile Badge & Back to Site */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">

              {/* Profile Badge */}
              <div className="hidden sm:flex items-center gap-2 bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-700 text-xs">
                <Award className="w-4 h-4 text-sky-400" />
                <span className="font-bold text-slate-200">
                  {currentUser?.name || 'მწვრთნელი / მენეჯერი'}
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-600 text-white font-mono uppercase">
                  მწვრთნელი / მენეჯერი
                </span>
              </div>

              {/* Back to Public Site */}
              <Link
                href="/"
                className="h-8 px-2.5 sm:px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs transition-colors flex items-center gap-1.5 shadow-sm"
                aria-label="საიტზე დაბრუნება"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">საიტზე დაბრუნება</span>
              </Link>

              {/* Logout Button */}
              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                className={`w-8 h-8 rounded-xl border transition-all flex items-center justify-center ${
                  isLoggingOut
                    ? 'bg-red-500/30 border-red-400 text-red-200'
                    : 'bg-white/10 hover:bg-red-500/20 text-white/80 hover:text-red-300 border-white/10'
                }`}
                title="გამოსვლა"
                aria-label="გამოსვლა"
              >
                {isLoggingOut ? (
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <LogOut className="w-3.5 h-3.5" />
                )}
              </button>

            </div>

          </div>
        </div>

        {/* Admin Navigation Tabs */}
        <div className="bg-[#030e1d] px-2 sm:px-8 border-t border-slate-800/80">
          <div className="max-w-7xl mx-auto grid grid-cols-2 sm:flex sm:flex-wrap gap-x-1 sm:gap-x-2">
            
            <button
              onClick={() => setActiveTab('roster')}
              className={`px-2.5 sm:px-4 py-2.5 sm:py-3 text-[11px] sm:text-sm font-black border-b-2 transition-all flex items-center gap-1.5 sm:gap-2 text-left leading-tight sm:whitespace-nowrap ${
                activeTab === 'roster'
                  ? 'border-blue-500 text-white bg-white/5'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Users className="w-4 h-4 shrink-0 text-blue-400" />
              <span>ბავშვების სია & ჯგუფები</span>
              <span className="text-[10px] px-1.5 py-0.2 bg-blue-600/40 text-blue-200 rounded-full font-mono">
                {players.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('applications')}
              className={`px-2.5 sm:px-4 py-2.5 sm:py-3 text-[11px] sm:text-sm font-black border-b-2 transition-all flex items-center gap-1.5 sm:gap-2 text-left leading-tight sm:whitespace-nowrap ${
                activeTab === 'applications'
                  ? 'border-blue-500 text-white bg-white/5'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Inbox className="w-4 h-4 shrink-0 text-sky-400" />
              <span>განაცხადები</span>
              {applications.newCount > 0 && (
                <span className="shrink-0 text-[10px] px-1.5 py-0.2 bg-blue-500 text-white rounded-full font-mono">
                  {applications.newCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('finance')}
              className={`px-2.5 sm:px-4 py-2.5 sm:py-3 text-[11px] sm:text-sm font-black border-b-2 transition-all flex items-center gap-1.5 sm:gap-2 text-left leading-tight sm:whitespace-nowrap ${
                activeTab === 'finance'
                  ? 'border-blue-500 text-white bg-white/5'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <CreditCard className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>ფინანსური რეპორტინგი</span>
              {debtorIds.length > 0 && (
                <span className="shrink-0 text-[10px] px-1.5 py-0.2 bg-red-500 text-white rounded-full font-mono animate-pulse">
                  {debtorIds.length}<span className="hidden sm:inline"> დავალიანება</span>
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('matches')}
              className={`px-2.5 sm:px-4 py-2.5 sm:py-3 text-[11px] sm:text-sm font-black border-b-2 transition-all flex items-center gap-1.5 sm:gap-2 text-left leading-tight sm:whitespace-nowrap ${
                activeTab === 'matches'
                  ? 'border-blue-500 text-white bg-white/5'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Calendar className="w-4 h-4 shrink-0 text-amber-400" />
              <span>მწვრთნელის მოდული (მატჩები)</span>
              <span className="text-[10px] px-1.5 py-0.2 bg-slate-700 text-slate-300 rounded-full font-mono">
                {matchEvents.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('cms')}
              className={`px-2.5 sm:px-4 py-2.5 sm:py-3 text-[11px] sm:text-sm font-black border-b-2 transition-all flex items-center gap-1.5 sm:gap-2 text-left leading-tight sm:whitespace-nowrap ${
                activeTab === 'cms'
                  ? 'border-blue-500 text-white bg-white/5'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Award className="w-4 h-4 shrink-0 text-purple-400" />
              <span>აკადემიის მართვა (CMS)</span>
            </button>

          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex-1 w-full space-y-6 animate-page-enter">
        
        {/* ========================================================
            TAB 1: PRIVATE KIDS ROSTER & GROUPS (Davit Dvali Admin Area)
            ======================================================== */}
        {activeTab === 'roster' && (
          <div className="space-y-6">
            
            {/* Confidentiality Notice */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-amber-50 border border-amber-200/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-amber-900">
              <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                <div className="text-xs sm:text-sm">
                  <strong className="font-black">კონფიდენციალური სამწვრთნელო სივრცე:</strong>{' '}
                  ბავშვების პერსონალური სია და მშობლების კონტაქტები საჯაროდ არ ჩანს და ხელმისაწვდომია მხოლოდ სამწვრთნელო შტაბისა და მენეჯერებისთვის.
                </div>
              </div>
              <button
                type="button"
                onClick={handleOpenAddPlayer}
                className="px-3.5 py-2.5 sm:py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shrink-0 flex items-center justify-center gap-1.5 shadow-sm transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>მოთამაშის დამატება</span>
              </button>
            </div>

            {/* Quick Headcount KPI Cards per group ("ვისთან რა ხდება, რამდენი ადიან, რომელ საათებში") */}
            <div>
              <div className="text-xs font-black uppercase tracking-wider text-slate-500 mb-2">
                ჯგუფების დატვირთვა & განრიგები:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {groups.map((group) => {
                  const enrolledCount = players.filter(p => p.groupId === group.id).length;
                  const capacityPercent = Math.round((enrolledCount / group.maxCapacity) * 100);

                  return (
                    <div 
                      key={group.id}
                      className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs hover:border-blue-400 transition-all flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                            {group.category}
                          </span>
                          <span className="text-xs font-bold text-slate-500">
                            {enrolledCount} / {group.maxCapacity} ბავშვი
                          </span>
                        </div>
                        <h4 className="font-extrabold text-xs text-slate-900 leading-snug">
                          {group.name}
                        </h4>
                        <div className="mt-2 space-y-1 text-[11px] text-slate-600">
                          <div className="flex items-center gap-1.5">
                            <Award className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                            <span className="font-semibold text-slate-800">{group.coachName}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{group.hours} ({group.days})</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{group.locationName}</span>
                          </div>
                        </div>
                      </div>

                      {/* Headcount Bar */}
                      <div className="mt-3 pt-2 border-t border-slate-100">
                        <div className="flex justify-between text-[10px] text-slate-400 font-bold mb-1">
                          <span>დატვირთვა</span>
                          <span>{capacityPercent}%</span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div 
                            className={`h-full rounded-full transition-all duration-500 ${
                              capacityPercent >= 90 ? 'bg-amber-500' : 'bg-blue-600'
                            }`}
                            style={{ width: `${Math.min(capacityPercent, 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3">
              <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
                
                {/* Search */}
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="მოძებნეთ მოთამაშე, მშობელი, ტელეფონის ნომერი..."
                    className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-hidden focus:border-blue-600 text-slate-900"
                  />
                </div>

                {/* Filters */}
                <div className="flex flex-wrap items-center gap-2">
                  {/* Group Filter */}
                  <select
                    value={selectedGroupFilter}
                    onChange={(e) => setSelectedGroupFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-white"
                  >
                    <option value="all">ყველა ჯგუფი ({players.length})</option>
                    {groups.map(g => (
                      <option key={g.id} value={g.id}>{g.category} - {g.name}</option>
                    ))}
                  </select>

                  {/* Payment Status Filter */}
                  <select
                    value={selectedStatusFilter}
                    onChange={(e) => setSelectedStatusFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-white"
                  >
                    <option value="all">ყველა სტატუსი</option>
                    <option value="paid">✅ გადახდილი</option>
                    <option value="pending">⏳ მოლოდინში</option>
                    <option value="overdue">⚠️ დავალიანება</option>
                  </select>

                  {/* Training Type */}
                  <select
                    value={selectedTrainingType}
                    onChange={(e) => setSelectedTrainingType(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-white"
                  >
                    <option value="all">ყველა პროგრამა</option>
                    <option value="standard">სტანდარტული</option>
                    <option value="individual">ინდივიდუალური (⚡)</option>
                  </select>
                </div>

              </div>
            </div>

            {/* Players as cards on phones (the 7-column table does not fit a narrow screen) */}
            <div className="md:hidden space-y-3">
              {filteredPlayers.length === 0 ? (
                <div className="p-6 rounded-2xl bg-white border border-slate-200 text-center text-xs text-slate-400 font-bold">
                  მოთამაშეები მითითებული ფილტრით ვერ მოიძებნა
                </div>
              ) : (
                filteredPlayers.map((player) => (
                  <div key={player.id} className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3 text-xs text-slate-800">
                    <div className="flex items-start gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-blue-700 text-white font-black text-xs flex items-center justify-center shrink-0">
                        {player.jerseyNumber > 0 ? player.jerseyNumber : '—'}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-extrabold text-sm text-slate-900 break-words">
                          {player.firstName} {player.lastName}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          {player.birthYear} წწ ({player.age} წ.) · {player.position}
                        </div>
                      </div>
                      <div className="shrink-0">{renderPaymentStatus(player.paymentStatus)}</div>
                    </div>

                    <div className="grid grid-cols-2 [&>*]:min-w-0 gap-x-3 gap-y-2 pt-3 border-t border-slate-100">
                      <div className="min-w-0">
                        <div className="text-[10px] font-black uppercase text-slate-400">ჯგუფი</div>
                        <div className="font-bold text-slate-900 break-words">{player.groupName}</div>
                        <div className="text-[11px] text-blue-700 font-semibold break-words">{player.coachName}</div>
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] font-black uppercase text-slate-400">განრიგი</div>
                        <div className="font-medium text-slate-700">
                          {groups.find(g => g.id === player.groupId)?.hours || '15:30 - 17:00'}
                        </div>
                        <div className="text-[11px] text-slate-400 break-words">{player.locationName}</div>
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] font-black uppercase text-slate-400">მშობელი</div>
                        <div className="font-semibold text-slate-900 break-words">{player.parentName}</div>
                        <a href={`tel:${player.parentPhone}`} className="text-[11px] text-slate-500 font-mono inline-flex items-center gap-1 hover:underline">
                          <Phone className="w-3 h-3 text-emerald-600" />
                          {player.parentPhone}
                        </a>
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] font-black uppercase text-slate-400">პროგრამა</div>
                        {player.isIndividualTraining ? (
                          <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-extrabold border border-amber-200">
                            <Zap className="w-2.5 h-2.5 fill-current" /> ინდივიდუალური
                          </span>
                        ) : (
                          <div className="text-[11px] text-slate-500">სტანდარტული</div>
                        )}
                        <div className="font-mono font-black text-slate-700">₾{player.monthlyFee}/თვე</div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100">
                      {renderPlayerActions(player)}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Players Table (tablet and desktop) */}
            <div className="hidden md:block bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-500">
                      <th className="py-3.5 px-4">მოთამაშე / #</th>
                      <th className="py-3.5 px-4">ჯგუფი & მწვრთნელი</th>
                      <th className="py-3.5 px-4">განრიგი & ლოკაცია</th>
                      <th className="py-3.5 px-4">მშობლის კონტაქტი</th>
                      <th className="py-3.5 px-4">პროგრამა / საფასური</th>
                      <th className="py-3.5 px-4">სტატუსი</th>
                      <th className="py-3.5 px-4 text-right">მოქმედება</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs text-slate-800">
                    {filteredPlayers.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-400 font-bold">
                          მოთამაშეები მითითებული ფილტრით ვერ მოიძებნა
                        </td>
                      </tr>
                    ) : (
                      filteredPlayers.map((player) => (
                        <tr key={player.id} className="hover:bg-slate-50/70 transition-colors">
                          
                          {/* Player info */}
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-lg bg-blue-700 text-white font-black text-xs flex items-center justify-center shrink-0">
                                {player.jerseyNumber > 0 ? player.jerseyNumber : '—'}
                              </div>
                              <div>
                                <div className="font-extrabold text-slate-900">
                                  {player.firstName} {player.lastName}
                                </div>
                                <div className="text-[10px] text-slate-400 font-mono">
                                  {player.birthYear} წწ ({player.age} წ.) · {player.position}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Group & Coach */}
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-slate-900">{player.groupName}</div>
                            <div className="text-[11px] text-blue-700 font-semibold flex items-center gap-1">
                              <Award className="w-3 h-3" />
                              <span>{player.coachName}</span>
                            </div>
                          </td>

                          {/* Hours & Location */}
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-slate-700">
                              {groups.find(g => g.id === player.groupId)?.hours || '15:30 - 17:00'}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate max-w-[160px]">
                              {player.locationName}
                            </div>
                          </td>

                          {/* Parent Contacts */}
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-slate-900">{player.parentName}</div>
                            <div className="text-[11px] text-slate-500 font-mono flex items-center gap-1">
                              <Phone className="w-3 h-3 text-emerald-600" />
                              <a href={`tel:${player.parentPhone}`} className="hover:underline">
                                {player.parentPhone}
                              </a>
                            </div>
                          </td>

                          {/* Program & Fee */}
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-1.5 font-bold text-slate-900">
                              {player.isIndividualTraining ? (
                                <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-extrabold border border-amber-200">
                                  <Zap className="w-2.5 h-2.5 fill-current" /> ინდივიდუალური
                                </span>
                              ) : (
                                <span className="text-[11px] text-slate-500">სტანდარტული</span>
                              )}
                            </div>
                            <div className="text-xs font-mono font-black text-slate-700">
                              ₾{player.monthlyFee}/თვე
                            </div>
                          </td>

                          {/* Payment Status */}
                          <td className="py-3.5 px-4">
                            {renderPaymentStatus(player.paymentStatus)}
                          </td>

                          {/* Actions */}
                          <td className="py-3.5 px-4 text-right">
                            {renderPlayerActions(player)}
                          </td>

                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

        {/* ========================================================
            TAB 2: FINANCIAL REPORTING & DEBTORS (Back-end Billing Module)
            ======================================================== */}
        {activeTab === 'applications' && (
          <ApplicationsTab applications={applications} onEnroll={handleEnrollApplication} />
        )}

        {activeTab === 'finance' && (
          <div className="space-y-6">
            
            {/* KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              
              <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
                <div className="text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1">
                  მიღებული შემოსავალი
                </div>
                <div className="text-xl sm:text-2xl font-black text-slate-900 font-mono">
                  ₾{totalRevenueCollected.toLocaleString()}
                </div>
                <div className="text-[11px] text-emerald-600 font-bold mt-1 flex items-center gap-1">
                  <CheckCircle className="w-3 h-3" />
                  <span>{billingPeriod.month} {billingPeriod.year}</span>
                </div>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-white border border-red-200 shadow-2xs bg-gradient-to-br from-white to-red-50/30">
                <div className="text-[11px] font-black uppercase tracking-wider text-red-600 mb-1">
                  ჯამური დავალიანება
                </div>
                <div className="text-xl sm:text-2xl font-black text-red-600 font-mono">
                  ₾{totalOutstandingDebt.toLocaleString()}
                </div>
                <div className="text-[11px] text-red-500 font-bold mt-1">
                  {debtorIds.length} მოთამაშე ვადაგადაცილებით
                </div>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
                <div className="text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1">
                  სტანდარტული ჯგუფები
                </div>
                <div className="text-xl sm:text-2xl font-black text-blue-700 font-mono">
                  ₾{billingRecords
                    .filter(b => b.trainingType === 'standard' && b.status === 'paid' && `${b.month} ${b.year}` === currentMonth)
                    .reduce((s, b) => s + b.amount, 0)
                    .toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-500 font-bold mt-1">
                  აკადემიის საწევრო გადასახადები
                </div>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
                <div className="text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1">
                  ინდივიდუალური პროგრამები
                </div>
                <div className="text-xl sm:text-2xl font-black text-amber-600 font-mono">
                  ₾{billingRecords
                    .filter(b => b.trainingType === 'individual' && b.status === 'paid' && `${b.month} ${b.year}` === currentMonth)
                    .reduce((s, b) => s + b.amount, 0)
                    .toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-500 font-bold mt-1">
                  დამატებითი ინდივიდუალური ვარჯიშები
                </div>
              </div>

            </div>

            {/* Debtor Auto-Reminder Action Card */}
            {debtorIds.length > 0 && (
              <div className="p-4 rounded-2xl bg-red-50 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0">
                    <Bell className="w-5 h-5 animate-bounce" />
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-red-950">
                      დავალიანების შეხსენება ელ-ფოსტით
                    </div>
                    <div className="text-xs text-red-800">
                      ნაპოვნია {debtorIds.length} მოთამაშე გადაუხდელი საწევროთი. შეგიძლიათ მშობლებს ერთდროულად გაუგზავნოთ შეხსენება.
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void remind(debtorIds)}
                  disabled={sendingReminders}
                  className="disabled:opacity-60 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 active:scale-95 text-white font-black text-xs shadow-sm transition-all flex items-center justify-center gap-2 shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span>{sendingReminders ? 'იგზავნება…' : 'ყველა დავალიანებაზე შეხსენების გაგზავნა'}</span>
                </button>
              </div>
            )}

            {/* Invoices & Transactions Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h3 className="font-black text-slate-900 text-sm sm:text-base">
                    საწევროების ბილინგის რეესტრი
                  </h3>
                  <p className="text-xs text-slate-500">
                    Visa, Mastercard, Apple Pay, Google Pay და ნაღდი გადახდების რეესტრი
                  </p>
                </div>
                <select
                  value={billFilter}
                  onChange={(e) => setBillFilter(e.target.value)}
                  aria-label="რომელი გადასახადები გამოჩნდეს"
                  className="ml-3 shrink-0 max-w-[45%] px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-900 focus:outline-hidden focus:border-blue-600"
                >
                  <option value="month">{currentMonth}</option>
                  <option value="debts">მხოლოდ დავალიანებები</option>
                  {billMonths.filter(m => m !== currentMonth).map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                  <option value="all">ყველა</option>
                </select>
              </div>

              {listedBills.length === 0 && (
                <p className="p-6 text-center text-xs font-bold text-slate-400">გადასახადები ვერ მოიძებნა</p>
              )}

              {/* Bills as cards on phones (the 8-column table does not fit a narrow screen) */}
              <div className="md:hidden divide-y divide-slate-100">
                {listedBills.map((record) => (
                  <div key={record.id} className="p-4 space-y-2.5 text-xs">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-extrabold text-sm text-slate-900 break-words">{record.playerName}</div>
                        <div className="text-[11px] text-slate-500 break-words">{record.groupName}</div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono font-black text-slate-900 text-sm">₾{record.amount}.00</div>
                        <div className="mt-1">{renderBillStatus(record.status)}</div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                      <span className="font-mono font-bold text-slate-600">{record.receiptNumber || record.id}</span>
                      {record.trainingType === 'individual' ? (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 font-bold border border-amber-200">
                          ⚡ ინდივიდუალური
                        </span>
                      ) : (
                        <span>სტანდარტული</span>
                      )}
                      {record.status === 'paid' ? (
                        <span className="text-emerald-700 font-semibold">გადახდილია: {record.paidAt}</span>
                      ) : (
                        <span className={record.status === 'overdue' ? 'text-red-600 font-bold' : ''}>
                          ვადა: {record.dueDate}
                        </span>
                      )}
                      {record.paymentMethod && (
                        <span className="inline-flex items-center gap-1 font-bold text-slate-700 font-mono">
                          <CreditCard className="w-3.5 h-3.5 text-blue-600" />
                          {paymentMethodLabel(record.paymentMethod)}
                        </span>
                      )}
                    </div>

                    <div className="flex justify-end">{renderBillAction(record)}</div>
                  </div>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-4">ინვოისი #</th>
                      <th className="py-3 px-4">მოთამაშე & ჯგუფი</th>
                      <th className="py-3 px-4">პროგრამა</th>
                      <th className="py-3 px-4">თანხა</th>
                      <th className="py-3 px-4">ვადა / თარიღი</th>
                      <th className="py-3 px-4">მეთოდი / TX</th>
                      <th className="py-3 px-4">სტატუსი</th>
                      <th className="py-3 px-4 text-right">ადმინ მოქმედება</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {listedBills.map((record) => (
                      <tr key={record.id} className="hover:bg-slate-50/70 transition-colors">
                        
                        <td className="py-3 px-4 font-mono font-bold text-slate-600 text-[11px]">
                          {record.receiptNumber || record.id}
                        </td>

                        <td className="py-3 px-4">
                          <div className="font-extrabold text-slate-900">{record.playerName}</div>
                          <div className="text-[11px] text-slate-500 truncate max-w-[180px]">
                            {record.groupName}
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          {record.trainingType === 'individual' ? (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 font-bold border border-amber-200">
                              ⚡ ინდივიდუალური
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-600">სტანდარტული</span>
                          )}
                        </td>

                        <td className="py-3 px-4 font-mono font-black text-slate-900 text-sm">
                          ₾{record.amount}.00
                        </td>

                        <td className="py-3 px-4 text-[11px]">
                          {record.status === 'paid' ? (
                            <span className="text-emerald-700 font-semibold">
                              გადახდილია: {record.paidAt}
                            </span>
                          ) : (
                            <span className={record.status === 'overdue' ? 'text-red-600 font-bold' : 'text-slate-500'}>
                              ვადა: {record.dueDate}
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-[11px]">
                          {record.paymentMethod ? (
                            <div className="flex items-center gap-1 font-bold text-slate-700 font-mono">
                              <CreditCard className="w-3.5 h-3.5 text-blue-600" />
                              <span>{paymentMethodLabel(record.paymentMethod)}</span>
                            </div>
                          ) : (
                            <span className="text-slate-400 font-mono">—</span>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          {renderBillStatus(record.status)}
                        </td>

                        <td className="py-3 px-4 text-right">
                          {renderBillAction(record)}
                        </td>

                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

        {/* ========================================================
            TAB 3: COACH MODULE (Match & Tournament Scheduler)
            ======================================================== */}
        {activeTab === 'matches' && (
          <MatchesTab showToast={showToast} />
        )}

        {/* ========================================================
            TAB 4: ACADEMY CMS (News, Locations, Coaches)
            ======================================================== */}
        {activeTab === 'cms' && (
          <CmsTab cmsSubTab={cmsSubTab} setCmsSubTab={setCmsSubTab} showToast={showToast} />
        )}

      </main>

      {/* ========================================================
          MODAL: ADD / EDIT PLAYER (Admin Module)
          ======================================================== */}
      {playerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md modal-backdrop-in">
          <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden modal-box-in max-h-[90vh] flex flex-col">
            <div className="bg-[#061325] px-6 py-4 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
              <div className="flex items-center gap-2.5">
                <Users className="w-5 h-5 text-sky-400" />
                <h3 className="font-black text-base">
                  {editingPlayerId ? 'მოთამაშის მონაცემების რედაქტირება' : 'ახალი მოთამაშის რეგისტრაცია'}
                </h3>
              </div>
              <button aria-label="დახურვა"
                type="button"
                onClick={() => {
                  setPlayerModalOpen(false);
                  setEditingPlayerId(null);
                }}
                className="text-slate-400 hover:text-white transition-colors"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreatePlayer} className="p-6 space-y-4 overflow-y-auto flex-1">
              <div className="grid grid-cols-2 [&>*]:min-w-0 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    სახელი
                  </label>
                  <input
                    type="text"
                    value={newFirstName}
                    onChange={(e) => setNewFirstName(e.target.value)}
                    required
                    placeholder="მაგ. გიორგი"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    გვარი
                  </label>
                  <input
                    type="text"
                    value={newLastName}
                    onChange={(e) => setNewLastName(e.target.value)}
                    required
                    placeholder="მაგ. ბერიძე"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    დაბ. წელი
                  </label>
                  <input
                    type="number"
                    value={newBirthYear}
                    onChange={(e) => setNewBirthYear(Number(e.target.value))}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    ამპლუა
                  </label>
                  <input
                    type="text"
                    value={newPosition}
                    onChange={(e) => setNewPosition(e.target.value)}
                    required
                    placeholder="მაგ. თავდამსხმელი"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    მაისურის #
                  </label>
                  <input
                    type="number"
                    value={newJersey}
                    onChange={(e) => setNewJersey(Number(e.target.value))}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  მიმაგრებული ჯგუფი
                </label>
                <select
                  value={newPlayerGroup}
                  onChange={(e) => setNewPlayerGroup(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-800 bg-white"
                >
                  {groups.map(g => (
                    <option key={g.id} value={g.id}>{g.name} ({g.coachName})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 [&>*]:min-w-0 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    მშობლის სახელი, გვარი
                  </label>
                  <input
                    type="text"
                    value={newParentName}
                    onChange={(e) => setNewParentName(e.target.value)}
                    required
                    placeholder="მაგ. ზურაბ ბერიძე"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    მშობლის ტელეფონი
                  </label>
                  <input
                    type="tel"
                    value={newParentPhone}
                    onChange={(e) => setNewParentPhone(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  მშობლის ელ-ფოსტა (ქვითრებისა და შეხსენებებისთვის)
                </label>
                <input
                  type="email"
                  value={newParentEmail}
                  onChange={(e) => setNewParentEmail(e.target.value)}
                  placeholder="parent@example.com"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 [&>*]:min-w-0 gap-3 items-center">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    თვიური საფასური (₾)
                  </label>
                  <input
                    type="number"
                    value={newFee}
                    onChange={(e) => setNewFee(Number(e.target.value))}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-900"
                  />
                </div>

                <div className="pt-5">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-800">
                    <input
                      type="checkbox"
                      checked={newIsIndividual}
                      onChange={(e) => setNewIsIndividual(e.target.checked)}
                      className="w-4 h-4 rounded text-blue-600 border-slate-300"
                    />
                    <span>ინდივიდუალური ვარჯიში</span>
                  </label>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setPlayerModalOpen(false);
                    setEditingPlayerId(null);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  გაუქმება
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-sm transition-all"
                >
                  {editingPlayerId ? 'ცვლილებების შენახვა' : 'მოთამაშის შენახვა'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Floating Logout Exit Feedback Toast */}
      {isLoggingOut && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#061325] text-white px-4 py-3 rounded-2xl shadow-2xl border border-slate-700 flex items-center gap-3 animate-toast-slide">
          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin shrink-0" />
          <span className="text-xs font-bold">სისტემიდან გამოსვლა...</span>
        </div>
      )}

    </div>
  );
}
