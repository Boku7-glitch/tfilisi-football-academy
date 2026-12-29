'use client';

import React, { createContext, useContext, useState, useEffect, useMemo, useRef } from 'react';
import {
  LocationItem,
  NewsItem,
  Coach,
  StaffMember,
  locationsData as initialLocationsData,
  coachesData as initialCoachesData,
  staffData as initialStaffData,
  newsData as initialNewsData,
} from '../data/mockData';
import { catalogService, firebaseService } from '../lib/firebase/service';
import { isFirebaseConfigured } from '../lib/firebase/config';
import type {
  UserRole,
  AuthUser,
  Player,
  AcademyGroup,
  MatchEvent,
  BillingRecord,
  AcademyContextType,
} from './academy/types';
import {
  effectiveBillStatus,
  getCurrentBillingPeriod,
  getTbilisiBillingPeriod,
  playerStatusFromBills,
  tbilisiToday,
} from './academy/billing';
import { sendReminders } from '../lib/payments/reminders';
import {
  STORAGE_KEYS,
  INITIAL_GROUPS,
  INITIAL_PLAYERS,
  INITIAL_MATCHES,
  INITIAL_BILLING,
  normalizeGroupId,
  sanitizeCoachText,
  mapTeamGroupsToAcademyGroups,
} from './academy/seedData';

// Re-exported so existing imports from this file keep working.
export type { UserRole, AuthUser, Player, AcademyGroup, MatchEvent, BillingRecord, AcademyContextType };
export { getCurrentBillingPeriod };

const AcademyContext = createContext<AcademyContextType | undefined>(undefined);

// When Firebase is configured, Firestore is the only source of truth for people, matches and bills:
// the signed-in user and their role come from Firebase Auth + the users/{uid} profile, never from
// localStorage, and operational data is never cached in the browser (shared computers, tampering).
// The demo seed data and localStorage persistence are only used in local mode (no Firebase config).
const FIREBASE_MODE = isFirebaseConfigured();

export function AcademyProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [players, setPlayers] = useState<Player[]>(FIREBASE_MODE ? [] : INITIAL_PLAYERS);
  const [groups, setGroups] = useState<AcademyGroup[]>(INITIAL_GROUPS);
  const [matchEvents, setMatchEvents] = useState<MatchEvent[]>(FIREBASE_MODE ? [] : INITIAL_MATCHES);
  const [billingRecords, setBillingRecords] = useState<BillingRecord[]>(FIREBASE_MODE ? [] : INITIAL_BILLING);
  const [news, setNews] = useState<NewsItem[]>(initialNewsData);
  const [coaches, setCoaches] = useState<Coach[]>(initialCoachesData);
  const [staff, setStaff] = useState<StaffMember[]>(initialStaffData);
  const [locations, setLocations] = useState<LocationItem[]>(initialLocationsData);
  const [storageLoaded, setStorageLoaded] = useState(false);
  // In Firebase mode we wait for the first auth callback before pages decide who the user is.
  const [authReady, setAuthReady] = useState(!FIREBASE_MODE);
  // Set by the auth effect below, so refreshEmailVerification() can load a parent's data after they confirm.
  const loadParentDataRef = useRef<((uid: string, email: string) => Promise<void>) | null>(null);
  const isLoaded = storageLoaded && authReady;
  // Today in Georgia; read in the browser after mount, because pages are pre-rendered at build time.
  const [today, setToday] = useState('');

  // What pages see: unpaid bills past their due date are debts, and a child's status follows their bills.
  const shownBills = useMemo(
    () => (today ? billingRecords.map((b) => ({ ...b, status: effectiveBillStatus(b, today) })) : billingRecords),
    [billingRecords, today]
  );
  const shownPlayers = useMemo(() => {
    if (!today) return players;
    const period = getTbilisiBillingPeriod(new Date(`${today}T12:00:00Z`));
    const billsByPlayer = new Map<string, BillingRecord[]>();
    for (const b of billingRecords) billsByPlayer.set(b.playerId, [...(billsByPlayer.get(b.playerId) ?? []), b]);
    return players.map((p) => {
      const bills = billsByPlayer.get(p.id);
      return bills ? { ...p, paymentStatus: playerStatusFromBills(bills, today, period) } : p;
    });
  }, [players, billingRecords, today]);

  // Load from localStorage & hydrate catalog from Firestore on client mount
  useEffect(() => {
    let isMounted = true;

    const migratePlayer = (p: Player): Player => {
      const base =
        !p.id.startsWith('pl-0') &&
        (!p.createdAt || (p.jerseyNumber === 10 && p.position === 'ნახევარმცველი' && p.medicalClearance === true))
          ? {
              ...p,
              jerseyNumber: 0,
              position: 'განსაზღვრის პროცესში',
              medicalClearance: false,
              createdAt: p.createdAt || Date.now(),
            }
          : p;

      return {
        ...base,
        groupId: normalizeGroupId(base.groupId),
        coachName: sanitizeCoachText(base.coachName || ''),
      };
    };

    try {
      // Clean up legacy v2/v3 keys and migrate v4 user-created data once
      const legacyKeys = [
        'tfilisi_players_v2', 'tfilisi_groups_v2', 'tfilisi_matches_v2',
        'tfilisi_billing_v2', 'tfilisi_news_v2', 'tfilisi_coaches_v2', 'tfilisi_locations_v2',
        'tfilisi_players_v3', 'tfilisi_groups_v3', 'tfilisi_matches_v3',
        'tfilisi_billing_v3', 'tfilisi_news_v3', 'tfilisi_coaches_v3', 'tfilisi_locations_v3',
      ];
      legacyKeys.forEach((k) => {
        try { localStorage.removeItem(k); } catch {}
      });

      if (FIREBASE_MODE) {
        // Drop anything an older version of the site cached about people, bills or the signed-in user.
        [STORAGE_KEYS.USER, STORAGE_KEYS.PLAYERS, STORAGE_KEYS.MATCHES, STORAGE_KEYS.BILLING].forEach((k) => {
          try { localStorage.removeItem(k); } catch {}
        });
      }

      // Local mode only: restore the demo session and operational data from this browser.
      const storedUser = FIREBASE_MODE ? null : localStorage.getItem(STORAGE_KEYS.USER);
      // Reading localStorage must happen after mount (it does not exist during server rendering).
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (storedUser) setCurrentUser(JSON.parse(storedUser));

      // Players: prefer v5, otherwise migrate user-created records from v4 while keeping fresh seed records
      const storedPlayersV5 = FIREBASE_MODE ? null : localStorage.getItem(STORAGE_KEYS.PLAYERS);
      if (FIREBASE_MODE) {
        // Firestore data is loaded after sign-in (see onAuthStateChanged below).
      } else if (storedPlayersV5) {
        const parsed: Player[] = JSON.parse(storedPlayersV5);
        setPlayers(parsed.map(migratePlayer));
      } else {
        const legacyV4 = localStorage.getItem('tfilisi_players_v4');
        if (legacyV4) {
          const parsedV4: Player[] = JSON.parse(legacyV4);
          const userPlayers = parsedV4.filter((p) => !p.id.startsWith('pl-0')).map(migratePlayer);
          setPlayers([...userPlayers, ...INITIAL_PLAYERS]);
        }
      }

      const storedMatchesV5 = FIREBASE_MODE ? null : localStorage.getItem(STORAGE_KEYS.MATCHES);
      if (FIREBASE_MODE) {
        // Loaded from Firestore after sign-in.
      } else if (storedMatchesV5) {
        const parsed: MatchEvent[] = JSON.parse(storedMatchesV5);
        setMatchEvents(parsed.map((m) => ({ ...m, groupId: normalizeGroupId(m.groupId) })));
      } else {
        const legacyMatchesV4 = localStorage.getItem('tfilisi_matches_v4');
        if (legacyMatchesV4) {
          const parsedV4: MatchEvent[] = JSON.parse(legacyMatchesV4);
          const userMatches = parsedV4
            .filter((m) => !m.id.startsWith('match-0'))
            .map((m) => ({ ...m, groupId: normalizeGroupId(m.groupId) }));
          setMatchEvents([...userMatches, ...INITIAL_MATCHES]);
        }
      }

      const storedBillingV5 = FIREBASE_MODE ? null : localStorage.getItem(STORAGE_KEYS.BILLING);
      if (FIREBASE_MODE) {
        // Loaded from Firestore after sign-in.
      } else if (storedBillingV5) {
        setBillingRecords(JSON.parse(storedBillingV5));
      } else {
        const legacyBillingV4 = localStorage.getItem('tfilisi_billing_v4');
        if (legacyBillingV4) {
          const parsedV4: BillingRecord[] = JSON.parse(legacyBillingV4);
          const userBills = parsedV4.filter((b) => !b.id.startsWith('bill-0'));
          setBillingRecords([...userBills, ...INITIAL_BILLING]);
        }
      }

      const storedGroups = localStorage.getItem(STORAGE_KEYS.GROUPS);
      if (storedGroups) setGroups(JSON.parse(storedGroups));

      const storedNews = localStorage.getItem(STORAGE_KEYS.NEWS);
      if (storedNews) setNews(JSON.parse(storedNews));

      const storedCoaches = localStorage.getItem(STORAGE_KEYS.COACHES);
      if (storedCoaches) setCoaches(JSON.parse(storedCoaches));

      const storedStaff = localStorage.getItem(STORAGE_KEYS.STAFF);
      if (storedStaff) setStaff(JSON.parse(storedStaff));

      const storedLocations = localStorage.getItem(STORAGE_KEYS.LOCATIONS);
      if (storedLocations) setLocations(JSON.parse(storedLocations));

      // Remove old v4 keys after migration
      [
        'tfilisi_players_v4', 'tfilisi_groups_v4', 'tfilisi_matches_v4',
        'tfilisi_billing_v4', 'tfilisi_news_v4', 'tfilisi_coaches_v4', 'tfilisi_locations_v4',
      ].forEach((k) => {
        try { localStorage.removeItem(k); } catch {}
      });
    } catch (e) {
      console.error('Error loading academy state from localStorage', e);
    } finally {
      setToday(tbilisiToday().ymd);
      setStorageLoaded(true);
    }

    // Hydrate public catalog from Firestore (falls back to mockData when empty/offline)
    if (isFirebaseConfigured()) {
      Promise.all([
        catalogService.getLocations(),
        catalogService.getCoaches(),
        catalogService.getStaff(),
        catalogService.getNews(),
        catalogService.getTeamGroups(),
      ])
        .then(([fbLocations, fbCoaches, fbStaff, fbNews, fbGroups]) => {
          if (!isMounted) return;
          setLocations(fbLocations);
          setCoaches(fbCoaches);
          setStaff(fbStaff);
          setNews(fbNews);
          setGroups(mapTeamGroupsToAcademyGroups(fbGroups, fbLocations, fbCoaches));
        })
        .catch((err) => {
          console.warn('Firestore catalog hydration skipped:', err);
        });
    }

    // Firestore records win; records created in this session that Firestore has not returned yet are kept.
    const mergeById = <T extends { id: string }>(fetched: T[], prev: T[]): T[] => {
      const fetchedIds = new Set(fetched.map((item) => item.id));
      return [...prev.filter((item) => !fetchedIds.has(item.id)), ...fetched];
    };

    const clearOperationalData = () => {
      setPlayers([]);
      setMatchEvents([]);
      setBillingRecords([]);
    };

    // Sync Firebase Auth state & protected operational collections when signed in.
    // The role always comes from the users/{uid} profile in Firestore (which users cannot edit
    // themselves, see firestore.rules), never from the browser.
    let lastUid: string | null = null;

    // A parent's own children, bills and the match schedule.
    const loadParentData = async (uid: string, email: string) => {
      const [parentPlayers, fbMatches, parentBilling] = await Promise.all([
        firebaseService.getPlayersForParent(email),
        firebaseService.fetchCollection<MatchEvent>('matchEvents'),
        firebaseService.getBillingForParent(email),
      ]);
      if (!isMounted || lastUid !== uid) return;
      setPlayers((prev) => mergeById(parentPlayers.map(migratePlayer), prev));
      if (fbMatches) setMatchEvents((prev) => mergeById(fbMatches, prev));
      setBillingRecords((prev) => mergeById(parentBilling, prev));
    };
    loadParentDataRef.current = loadParentData;

    const unsubscribeAuth = firebaseService.onAuthStateChanged(async (fbUser) => {
      if (!isMounted) return;

      if (!fbUser) {
        lastUid = null;
        setCurrentUser(null);
        clearOperationalData();
        setAuthReady(true);
        return;
      }

      if (lastUid !== null && lastUid !== fbUser.uid) {
        // A different account signed in on this tab: forget the previous account's data.
        clearOperationalData();
      }
      lastUid = fbUser.uid;

      const profile = await firebaseService.getUserProfile(fbUser.uid);
      if (!isMounted) return;
      const role: UserRole =
        profile?.role === 'admin' || profile?.role === 'coach' || profile?.role === 'parent'
          ? profile.role
          : 'parent';
      const displayName = profile?.fullName || fbUser.displayName || (role === 'coach' ? 'მწვრთნელი' : 'აკადემიის წევრი');
      const email = (fbUser.email || '').toLowerCase();

      setCurrentUser((prev) => {
        const sameUser = prev?.id === fbUser.uid;
        return {
          id: fbUser.uid,
          name: displayName,
          email,
          role,
          phone: profile?.phone || (sameUser ? prev?.phone : '') || '',
          avatar: displayName.substring(0, 2).toUpperCase(),
          assignedPlayerId: sameUser ? prev?.assignedPlayerId : undefined,
          assignedGroupId: role === 'coach' ? ((sameUser && prev?.assignedGroupId) || 'vaz-u12') : undefined,
          emailVerified: fbUser.emailVerified,
        };
      });
      setAuthReady(true);

      // Fetch operational collections from Firestore
      if (role === 'admin' || role === 'coach') {
        const [fbPlayers, fbMatches, fbBilling] = await Promise.all([
          firebaseService.fetchCollection<Player>('players'),
          firebaseService.fetchCollection<MatchEvent>('matchEvents'),
          firebaseService.fetchCollection<BillingRecord>('billingRecords'),
        ]);
        if (!isMounted || lastUid !== fbUser.uid) return;
        const staffPlayers = (fbPlayers || []).map(migratePlayer);
        if (fbPlayers) setPlayers((prev) => mergeById(staffPlayers, prev));
        if (fbMatches) setMatchEvents((prev) => mergeById(fbMatches, prev));
        if (fbBilling) {
          setBillingRecords((prev) => mergeById(fbBilling, prev));

          // One-time fix for bills created before parentEmail was stored on them:
          // parents can only load bills that carry their email (see firestore.rules).
          const emailByPlayer = new Map(staffPlayers.map((p) => [p.id, (p.parentEmail || '').trim().toLowerCase()]));
          fbBilling
            .filter((b) => !b.parentEmail && emailByPlayer.get(b.playerId))
            .forEach((b) => {
              firebaseService.saveDocument('billingRecords', b.id, { parentEmail: emailByPlayer.get(b.playerId) });
            });
        }
      } else if (email && fbUser.emailVerified) {
        await loadParentData(fbUser.uid, email);
      }
      // A parent who hasn't confirmed their email yet gets nothing: the portal asks them to confirm first.
    });

    return () => {
      isMounted = false;
      unsubscribeAuth();
    };
  }, []);

  // Save changes to localStorage
  useEffect(() => {
    if (!isLoaded) return;
    try {
      // People, matches, bills and the session are only kept in the browser in local mode.
      if (!FIREBASE_MODE) {
        if (currentUser) {
          localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(currentUser));
        } else {
          localStorage.removeItem(STORAGE_KEYS.USER);
        }
        localStorage.setItem(STORAGE_KEYS.PLAYERS, JSON.stringify(players));
        localStorage.setItem(STORAGE_KEYS.MATCHES, JSON.stringify(matchEvents));
        localStorage.setItem(STORAGE_KEYS.BILLING, JSON.stringify(billingRecords));
      }
      localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(groups));
      localStorage.setItem(STORAGE_KEYS.NEWS, JSON.stringify(news));
      localStorage.setItem(STORAGE_KEYS.COACHES, JSON.stringify(coaches));
      localStorage.setItem(STORAGE_KEYS.STAFF, JSON.stringify(staff));
      localStorage.setItem(STORAGE_KEYS.LOCATIONS, JSON.stringify(locations));
    } catch (e) {
      console.error('Error saving academy state to localStorage', e);
    }
  }, [currentUser, players, groups, matchEvents, billingRecords, news, coaches, staff, locations, isLoaded]);

  // Auth actions
  const loginAs = (role: UserRole, customUser?: Partial<AuthUser>) => {
    const defaultName = role === 'coach' || role === 'admin' ? 'მწვრთნელი' : 'მშობელი';
    const user: AuthUser = {
      id: customUser?.id || `user-${Date.now()}`,
      name: customUser?.name || defaultName,
      email: customUser?.email || '',
      role: role,
      phone: customUser?.phone || '',
      avatar: (customUser?.name || defaultName).substring(0, 2).toUpperCase(),
      assignedPlayerId: customUser?.assignedPlayerId || undefined,
      assignedGroupId: role === 'coach' ? (customUser?.assignedGroupId || groups[0]?.id || 'vaz-u12') : undefined,
      ...customUser,
    };

    setCurrentUser(user);
  };

  const refreshEmailVerification = async (): Promise<boolean> => {
    if (!FIREBASE_MODE || !currentUser) return false;
    const verified = await firebaseService.refreshEmailVerified();
    if (!verified) return false;
    setCurrentUser((prev) => (prev ? { ...prev, emailVerified: true } : prev));
    if (currentUser.role === 'parent' && currentUser.email) {
      await loadParentDataRef.current?.(currentUser.id, currentUser.email);
    }
    return true;
  };

  const logout = () => {
    setCurrentUser(null);
    if (FIREBASE_MODE) {
      // Don't leave the previous account's people and bills in memory on a shared computer.
      setPlayers([]);
      setMatchEvents([]);
      setBillingRecords([]);
    }
    firebaseService.signOut().catch(console.warn);
  };

  // Match scheduling actions
  const addMatchEvent = (eventData: Omit<MatchEvent, 'id' | 'status'>) => {
    const newMatch: MatchEvent = {
      ...eventData,
      id: `match-${Date.now()}`,
      status: 'upcoming',
      createdAt: Date.now(),
    };
    setMatchEvents(prev => [newMatch, ...prev]);
    firebaseService.saveDocument('matchEvents', newMatch.id, newMatch);
  };

  const updateMatchEvent = (id: string, updates: Partial<MatchEvent>) => {
    setMatchEvents(prev => prev.map(m => (m.id === id ? { ...m, ...updates } : m)));
    firebaseService.saveDocument('matchEvents', id, updates);
  };

  const deleteMatchEvent = (id: string) => {
    setMatchEvents(prev => prev.filter(m => m.id !== id));
    firebaseService.deleteDocument('matchEvents', id);
  };

  // Player actions
  const addPlayerInternal = (rawData: Omit<Player, 'id'> & { id?: string }) => {
    const isStaffUser = currentUser?.role === 'admin' || currentUser?.role === 'coach';
    // A parent's own registration is always unpaid and priced by the group; only staff may mark a
    // child as paid or set a custom fee (firestore.rules enforces the same).
    const playerData: Omit<Player, 'id'> & { id?: string } =
      FIREBASE_MODE && !isStaffUser
        ? { ...rawData, paymentStatus: 'pending', lastPaymentDate: undefined, feeSetByStaff: undefined }
        : rawData;
    const playerId = playerData.id || `pl-${Date.now()}`;
    const todayStr = new Date().toISOString().split('T')[0];
    const isPaid = playerData.paymentStatus === 'paid';
    const period = getCurrentBillingPeriod();

    const newPlayer: Player = {
      ...playerData,
      // Stored in lower case so it matches the signed-in email exactly (queries and firestore.rules).
      parentEmail: (playerData.parentEmail || '').trim().toLowerCase(),
      id: playerId,
      createdAt: playerData.createdAt ?? Date.now(),
      lastPaymentDate: isPaid ? todayStr : playerData.lastPaymentDate,
    };
    setPlayers(prev => [newPlayer, ...prev]);
    const saved = firebaseService.saveDocument('players', newPlayer.id, newPlayer);

    // With Firebase, a parent's bills are created by the server when they pay (it decides the amount).
    if (FIREBASE_MODE && !isStaffUser) return { player: newPlayer, saved };

    // Also create initial billing record for current billing period
    const paddedMonth = period.dueDate.slice(5, 7);
    const newBill: BillingRecord = {
      id: `bill-${Date.now()}`,
      playerId: newPlayer.id,
      parentEmail: newPlayer.parentEmail,
      playerName: `${newPlayer.firstName} ${newPlayer.lastName}`,
      groupName: newPlayer.groupName,
      month: period.month,
      year: period.year,
      amount: newPlayer.monthlyFee,
      status: isPaid ? 'paid' : 'pending',
      dueDate: period.dueDate,
      paidAt: isPaid ? todayStr : undefined,
      paymentMethod: isPaid ? 'visa' : undefined,
      transactionId: isPaid ? `TX-${Math.floor(10000 + Math.random() * 90000)}` : undefined,
      trainingType: newPlayer.isIndividualTraining ? 'individual' : 'standard',
      receiptNumber: `INV-${period.year}-${paddedMonth}-${Math.floor(100 + Math.random() * 900)}`,
    };
    setBillingRecords(prev => [newBill, ...prev]);
    firebaseService.saveDocument('billingRecords', newBill.id, newBill);

    return { player: newPlayer, saved };
  };

  const addPlayer = (playerData: Omit<Player, 'id'> & { id?: string }): Player => addPlayerInternal(playerData).player;

  /** Like addPlayer, but resolves once the child is stored (needed before starting a payment). */
  const addPlayerAsync = async (playerData: Omit<Player, 'id'> & { id?: string }) => {
    const { player, saved } = addPlayerInternal(playerData);
    return { player, saved: FIREBASE_MODE ? await saved : true };
  };

  const updatePlayer = (id: string, rawUpdates: Partial<Player>) => {
    const updates: Partial<Player> =
      rawUpdates.parentEmail !== undefined
        ? { ...rawUpdates, parentEmail: rawUpdates.parentEmail.trim().toLowerCase() }
        : rawUpdates;
    setPlayers(prev =>
      prev.map(p => {
        if (p.id !== id) return p;
        return { ...p, ...updates };
      })
    );
    firebaseService.saveDocument('players', id, updates);

    // Keep the parent's email on the player's bills in step, so the parent can still see them.
    if (updates.parentEmail !== undefined) {
      const newEmail = updates.parentEmail;
      setBillingRecords(prev => prev.map(b => (b.playerId === id ? { ...b, parentEmail: newEmail } : b)));
      billingRecords
        .filter(b => b.playerId === id)
        .forEach(b => firebaseService.saveDocument('billingRecords', b.id, { parentEmail: newEmail }));
    }

    // Keep billing records synced if name, groupName, or monthlyFee changed
    if (updates.firstName || updates.lastName || updates.groupName || updates.monthlyFee !== undefined) {
      setBillingRecords(prev =>
        prev.map(b => {
          if (b.playerId !== id) return b;
          const targetPlayer = players.find(p => p.id === id);
          const firstName = updates.firstName ?? targetPlayer?.firstName ?? '';
          const lastName = updates.lastName ?? targetPlayer?.lastName ?? '';
          return {
            ...b,
            playerName: `${firstName} ${lastName}`.trim() || b.playerName,
            groupName: updates.groupName ?? b.groupName,
            amount: b.status !== 'paid' && updates.monthlyFee !== undefined ? updates.monthlyFee : b.amount,
          };
        })
      );
      // Unpaid bills are saved too, so reminders show the new fee.
      const saved = players.find(p => p.id === id);
      billingRecords
        .filter(b => b.playerId === id && b.status !== 'paid')
        .forEach(b =>
          firebaseService.saveDocument('billingRecords', b.id, {
            playerName:
              `${updates.firstName ?? saved?.firstName ?? ''} ${updates.lastName ?? saved?.lastName ?? ''}`.trim() ||
              b.playerName,
            groupName: updates.groupName ?? b.groupName,
            amount: updates.monthlyFee ?? b.amount,
          })
        );
    }
  };

  const deletePlayer = (id: string) => {
    setPlayers(prev => prev.filter(p => p.id !== id));
    const billsToRemove = billingRecords.filter(b => b.playerId === id);
    setBillingRecords(prev => prev.filter(b => b.playerId !== id));
    firebaseService.deleteDocument('players', id);
    billsToRemove.forEach(b => firebaseService.deleteDocument('billingRecords', b.id));
  };

  // Billing actions
  // Reloads the signed-in parent's children and bills, e.g. after coming back from the bank's page.
  // (Payments are confirmed on the server: see lib/server/payments.ts.)
  const refreshParentData = async () => {
    if (!FIREBASE_MODE || !currentUser || currentUser.role !== 'parent') return;
    if (!currentUser.email || !currentUser.emailVerified) return;
    await loadParentDataRef.current?.(currentUser.id, currentUser.email);
  };

  const sendPaymentReminders = async (playerIds: string[]) => {
    const result = await sendReminders(playerIds);
    if (result.sent.length > 0) {
      // The server stored the date on the overdue bills; show it here as well.
      const sentTo = new Set(result.sent);
      const date = tbilisiToday().ymd;
      setBillingRecords(prev =>
        prev.map(rec =>
          sentTo.has(rec.playerId) && effectiveBillStatus(rec, date) === 'overdue' ? { ...rec, reminderSentAt: date } : rec
        )
      );
    }
    return { success: result.sent.length > 0, message: result.message };
  };

  const markRecordPaidManually = (recordId: string) => {
    const todayStr = new Date().toISOString().split('T')[0];
    const txId = `ADMIN-CASH-${Math.floor(1000 + Math.random() * 9000)}`;

    const bill = billingRecords.find(b => b.id === recordId);

    setBillingRecords(prev =>
      prev.map(rec => {
        if (rec.id === recordId) {
          return {
            ...rec,
            status: 'paid',
            paidAt: todayStr,
            paymentMethod: 'cash',
            transactionId: txId,
          };
        }
        return rec;
      })
    );
    firebaseService.saveDocument('billingRecords', recordId, {
      status: 'paid',
      paidAt: todayStr,
      paymentMethod: 'cash',
      transactionId: txId,
    });

    if (bill) {
      setPlayers(prev =>
        prev.map(p => (p.id === bill.playerId ? { ...p, paymentStatus: 'paid', lastPaymentDate: todayStr } : p))
      );
      firebaseService.saveDocument('players', bill.playerId, {
        paymentStatus: 'paid',
        lastPaymentDate: todayStr,
      });
    }
  };

  // CMS Actions: News
  const addNewsItem = (item: Omit<NewsItem, 'id' | 'slug'>) => {
    const newItem: NewsItem = {
      ...item,
      id: `news-${Date.now()}`,
      slug: `article-${Date.now()}`,
    };
    setNews(prev => [newItem, ...prev]);
    firebaseService.saveDocument('news', newItem.id, newItem);
  };

  const updateNewsItem = (id: string, updates: Partial<NewsItem>) => {
    setNews(prev => prev.map(n => (n.id === id ? { ...n, ...updates } : n)));
    firebaseService.saveDocument('news', id, updates);
  };

  const deleteNewsItem = (id: string) => {
    setNews(prev => prev.filter(n => n.id !== id));
    firebaseService.deleteDocument('news', id);
  };

  // CMS Actions: Coaches
  const addCoach = (coach: Omit<Coach, 'id'>) => {
    const newCoach: Coach = {
      ...coach,
      id: `coach-${Date.now()}`,
    };
    setCoaches(prev => [...prev, newCoach]);
    firebaseService.saveDocument('coaches', newCoach.id, newCoach);
  };

  const updateCoach = (id: string, updates: Partial<Coach>) => {
    setCoaches(prev => prev.map(c => (c.id === id ? { ...c, ...updates } : c)));
    firebaseService.saveDocument('coaches', id, updates);
  };

  const deleteCoach = (id: string) => {
    setCoaches(prev => prev.filter(c => c.id !== id));
    firebaseService.deleteDocument('coaches', id);
  };

  // CMS Actions: Locations
  const addLocation = (loc: Omit<LocationItem, 'id' | 'slug'>) => {
    const id = `loc-${Date.now()}`;
    const newLoc: LocationItem = {
      ...loc,
      id,
      slug: id,
    };
    setLocations(prev => [...prev, newLoc]);
    firebaseService.saveDocument('locations', newLoc.id, newLoc);
  };

  const updateLocation = (id: string, updates: Partial<LocationItem>) => {
    setLocations(prev => prev.map(l => (l.id === id ? { ...l, ...updates } : l)));
    firebaseService.saveDocument('locations', id, updates);
  };

  const deleteLocation = (id: string) => {
    setLocations(prev => prev.filter(l => l.id !== id));
    firebaseService.deleteDocument('locations', id);
  };

  // CMS Actions: Groups
  const addGroup = (grp: Omit<AcademyGroup, 'id'>) => {
    const newGrp: AcademyGroup = {
      ...grp,
      id: `grp-${Date.now()}`,
    };
    setGroups(prev => [...prev, newGrp]);
    firebaseService.saveDocument('teamGroups', newGrp.id, { ...newGrp, coach: newGrp.coachName });
  };

  const updateGroup = (id: string, updates: Partial<AcademyGroup>) => {
    setGroups(prev => prev.map(g => (g.id === id ? { ...g, ...updates } : g)));
    firebaseService.saveDocument('teamGroups', id, {
      ...updates,
      ...(updates.coachName ? { coach: updates.coachName } : {}),
    });
  };

  const deleteGroup = (id: string) => {
    setGroups(prev => prev.filter(g => g.id !== id));
    firebaseService.deleteDocument('teamGroups', id);
  };

  return (
    <AcademyContext.Provider
      value={{
        isLoaded,
        currentUser,
        players: shownPlayers,
        groups,
        matchEvents,
        billingRecords: shownBills,
        news,
        coaches,
        staff,
        locations,
        loginAs,
        logout,
        refreshEmailVerification,
        addMatchEvent,
        updateMatchEvent,
        deleteMatchEvent,
        addPlayer,
        addPlayerAsync,
        updatePlayer,
        deletePlayer,
        refreshParentData,
        sendPaymentReminders,
        markRecordPaidManually,
        addNewsItem,
        updateNewsItem,
        deleteNewsItem,
        addCoach,
        updateCoach,
        deleteCoach,
        addLocation,
        updateLocation,
        deleteLocation,
        addGroup,
        updateGroup,
        deleteGroup,
      }}
    >
      {children}
    </AcademyContext.Provider>
  );
}

export function useAcademy() {
  const context = useContext(AcademyContext);
  if (!context) {
    throw new Error('useAcademy must be used within an AcademyProvider');
  }
  return context;
}
