'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  LocationItem,
  NewsItem,
  Coach,
  StaffMember,
  TeamGroup,
  locationsData as initialLocationsData,
  coachesData as initialCoachesData,
  staffData as initialStaffData,
  newsData as initialNewsData,
  teamGroupsData as initialTeamGroupsData,
} from '../data/mockData';
import { catalogService, firebaseService } from '../lib/firebase/service';
import { isFirebaseConfigured } from '../lib/firebase/config';

export type UserRole = 'admin' | 'coach' | 'parent' | 'guest';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  avatar?: string;
  assignedGroupId?: string;
  assignedPlayerId?: string;
}

export interface Player {
  id: string;
  firstName: string;
  lastName: string;
  birthYear: number;
  age: number;
  position: string;
  jerseyNumber: number;
  groupId: string;
  groupName: string;
  coachId: string;
  coachName: string;
  locationId: string;
  locationName: string;
  parentName: string;
  parentPhone: string;
  parentEmail: string;
  isIndividualTraining: boolean;
  monthlyFee: number;
  paymentStatus: 'paid' | 'overdue' | 'pending';
  lastPaymentDate?: string;
  attendanceRate: number;
  photo?: string;
  medicalClearance: boolean;
  notes?: string;
  createdAt?: number;
}

export interface AcademyGroup {
  id: string;
  name: string;
  category: string;
  ageRange?: string;
  birthYears: string;
  coachId: string;
  coachName: string;
  coachRole?: string;
  locationId: string;
  locationName: string;
  days: string;
  hours: string;
  pitch: string;
  intensity?: string;
  monthlyFee: number;
  studentCount: number;
  maxCapacity: number;
}

export interface MatchEvent {
  id: string;
  groupId: string;
  groupName: string;
  type: 'match' | 'tournament' | 'friendly';
  title: string;
  opponent: string;
  date: string;
  time: string;
  venue: string;
  notes?: string;
  status: 'upcoming' | 'completed' | 'cancelled';
  score?: string;
  createdByCoachId: string;
  createdAt?: number;
}

export interface BillingRecord {
  id: string;
  playerId: string;
  /** Lower-case email of the player's parent; lets parents load only their own bills. */
  parentEmail?: string;
  playerName: string;
  groupName: string;
  month: string;
  year: number;
  amount: number;
  status: 'paid' | 'overdue' | 'pending';
  dueDate: string;
  paidAt?: string;
  paymentMethod?: 'visa' | 'mastercard' | 'apple_pay' | 'google_pay';
  transactionId?: string;
  trainingType: 'standard' | 'individual';
  receiptNumber?: string;
  reminderSentAt?: string;
}

interface AcademyContextType {
  isLoaded: boolean;
  currentUser: AuthUser | null;
  players: Player[];
  groups: AcademyGroup[];
  matchEvents: MatchEvent[];
  billingRecords: BillingRecord[];
  news: NewsItem[];
  coaches: Coach[];
  staff: StaffMember[];
  locations: LocationItem[];
  // Auth actions
  loginAs: (role: UserRole, customUser?: Partial<AuthUser>) => void;
  logout: () => void;
  // Match & Tournament actions (Coach & Admin)
  addMatchEvent: (event: Omit<MatchEvent, 'id' | 'status'>) => void;
  updateMatchEvent: (id: string, updates: Partial<MatchEvent>) => void;
  deleteMatchEvent: (id: string) => void;
  // Player actions (Admin & Registration)
  addPlayer: (player: Omit<Player, 'id'> & { id?: string }) => Player;
  updatePlayer: (id: string, updates: Partial<Player>) => void;
  deletePlayer: (id: string) => void;
  // Billing actions (Parent & Admin)
  payBillingRecord: (recordId: string, method: 'visa' | 'mastercard' | 'apple_pay' | 'google_pay') => Promise<boolean>;
  sendPaymentReminder: (playerId: string) => { success: boolean; message: string };
  markRecordPaidManually: (recordId: string) => void;
  // CMS actions (News, Coaches, Locations, Groups)
  addNewsItem: (item: Omit<NewsItem, 'id' | 'slug'>) => void;
  updateNewsItem: (id: string, updates: Partial<NewsItem>) => void;
  deleteNewsItem: (id: string) => void;
  addCoach: (coach: Omit<Coach, 'id'>) => void;
  updateCoach: (id: string, updates: Partial<Coach>) => void;
  deleteCoach: (id: string) => void;
  addLocation: (loc: Omit<LocationItem, 'id' | 'slug'>) => void;
  updateLocation: (id: string, updates: Partial<LocationItem>) => void;
  deleteLocation: (id: string) => void;
  addGroup: (grp: Omit<AcademyGroup, 'id'>) => void;
  updateGroup: (id: string, updates: Partial<AcademyGroup>) => void;
  deleteGroup: (id: string) => void;
}

const GEORGIAN_MONTHS = [
  'იანვარი',
  'თებერვალი',
  'მარტი',
  'აპრილი',
  'მაისი',
  'ივნისი',
  'ივლისი',
  'აგვისტო',
  'სექტემბერი',
  'ოქტომბერი',
  'ნოემბერი',
  'დეკემბერი',
];

export function getCurrentBillingPeriod() {
  const now = new Date();
  const year = now.getFullYear();
  const monthIdx = now.getMonth();
  const month = GEORGIAN_MONTHS[monthIdx] || 'დეკემბერი';
  const paddedMonth = String(monthIdx + 1).padStart(2, '0');
  return {
    month,
    year,
    dueDate: `${year}-${paddedMonth}-25`,
  };
}

const STORAGE_KEYS = {
  USER: 'tfilisi_auth_user',
  PLAYERS: 'tfilisi_players_v5',
  GROUPS: 'tfilisi_groups_v5',
  MATCHES: 'tfilisi_matches_v5',
  BILLING: 'tfilisi_billing_v5',
  NEWS: 'tfilisi_news_v5',
  COACHES: 'tfilisi_coaches_v5',
  STAFF: 'tfilisi_staff_v5',
  LOCATIONS: 'tfilisi_locations_v5',
};

const LEGACY_GROUP_ID_MAP: Record<string, string> = {
  'grp-vaz-u5': 'vaz-u5',
  'grp-vaz-u6': 'vaz-u6',
  'grp-vaz-u7-17': 'vaz-u7',
  'grp-vaz-u8-18': 'vaz-u8',
  'grp-vaz-u9': 'vaz-u9',
  'grp-vaz-u10-1': 'vaz-u10-1',
  'grp-vaz-u10-2': 'vaz-u10-2',
  'grp-vaz-u11-1': 'vaz-u11-1',
  'grp-vaz-u11-2': 'vaz-u11-2',
  'grp-vaz-u12': 'vaz-u12',
  'grp-vark105-u7': 'vark105-u7',
  'grp-vark105-u8': 'vark105-u8',
  'grp-seselia-all': 'seselia-all',
  'grp-isani-u5u6': 'isani-u5',
  'grp-isani-u7u8': 'isani-u7u8',
  'grp-isani-u9u10u11-a': 'isani-u9u10u11',
  'grp-isani-u9u10u11-b': 'isani-u9u10u11-b',
  'grp-u12-saburtalo': 'vaz-u12',
};

function normalizeGroupId(groupId: string): string {
  return LEGACY_GROUP_ID_MAP[groupId] || groupId;
}

function sanitizeCoachText(text: string): string {
  return text
    .replaceAll('ვაჩე ალქაიძე', 'ვაჩე ალფაიძე')
    .replaceAll('კატო ჯობლიძე', 'ტატო ჯოგლიძე');
}

function mapTeamGroupsToAcademyGroups(
  teamGroups: (TeamGroup | AcademyGroup)[],
  locations: LocationItem[],
  coaches: Coach[]
): AcademyGroup[] {
  return teamGroups.map((raw) => {
    const loc = locations.find((l) => l.id === raw.locationId);
    const coachText = sanitizeCoachText(
      'coachName' in raw && raw.coachName ? raw.coachName : ('coach' in raw ? raw.coach : '')
    );
    const primaryCoachName = coachText.split('/')[0]?.trim() || '';
    const matchedCoach = coaches.find(
      (c) => c.name === primaryCoachName || coachText.includes(c.name)
    );
    const locationName =
      ('locationName' in raw && raw.locationName) ||
      (loc ? `${loc.name} (${loc.address})` : raw.locationId);

    return {
      id: raw.id,
      name: raw.name,
      category: raw.category,
      ageRange: raw.ageRange,
      birthYears: raw.birthYears,
      coachId: ('coachId' in raw && raw.coachId) || matchedCoach?.id || '',
      coachName: coachText,
      coachRole: raw.coachRole,
      locationId: raw.locationId,
      locationName,
      days: raw.days,
      hours: raw.hours,
      pitch: raw.pitch,
      intensity: raw.intensity,
      monthlyFee: raw.monthlyFee,
      studentCount: 'studentCount' in raw ? raw.studentCount : 0,
      maxCapacity:
        'maxCapacity' in raw
          ? raw.maxCapacity
          : raw.locationId === 'varketili-seselia'
          ? 30
          : 20,
    };
  });
}

const INITIAL_GROUPS: AcademyGroup[] = mapTeamGroupsToAcademyGroups(
  initialTeamGroupsData,
  initialLocationsData,
  initialCoachesData
);

const INITIAL_PLAYERS: Player[] = [
  {
    id: 'pl-01',
    firstName: 'ნიკოლოზ',
    lastName: 'ბერიძე',
    birthYear: 2014,
    age: 12,
    position: 'შემტევი ნახევარმცველი',
    jerseyNumber: 10,
    groupId: 'vaz-u12',
    groupName: 'ვაზისუბანი U-12',
    coachId: 'c-niko-pant',
    coachName: 'ნიკოლოზ ფანცულაია / ილია გორდაძე',
    locationId: 'vazissubani',
    locationName: 'ვაზისუბანი (172-ე სკოლა)',
    parentName: 'ზურაბ ბერიძე',
    parentPhone: '+995 599 12 34 56',
    parentEmail: 'parent@tbilisifa.ge',
    isIndividualTraining: false,
    monthlyFee: 150,
    paymentStatus: 'pending',
    attendanceRate: 96,
    medicalClearance: true,
    notes: 'კაპიტანი, გამორჩეული ხედვა და ტექნიკა',
  },
  {
    id: 'pl-02',
    firstName: 'ლუკა',
    lastName: 'მაისურაძე',
    birthYear: 2016,
    age: 10,
    position: 'ცენტრალური მცველი',
    jerseyNumber: 4,
    groupId: 'vaz-u10-1',
    groupName: 'ვაზისუბანი U-10 (1-ლი გუნდი)',
    coachId: 'c-vache-alk',
    coachName: 'ვაჩე ალფაიძე / ილია გორდაძე',
    locationId: 'vazissubani',
    locationName: 'ვაზისუბანი (172-ე სკოლა)',
    parentName: 'ნინო მაისურაძე',
    parentPhone: '+995 577 98 76 54',
    parentEmail: 'nino.maisuradze@gmail.com',
    isIndividualTraining: false,
    monthlyFee: 150,
    paymentStatus: 'paid',
    lastPaymentDate: '2026-10-05',
    attendanceRate: 92,
    medicalClearance: true,
    notes: 'სტაბილური დაცვა',
  },
  {
    id: 'pl-03',
    firstName: 'ალექსანდრე',
    lastName: 'კალანდაძე',
    birthYear: 2016,
    age: 10,
    position: 'თავდამსხმელი',
    jerseyNumber: 9,
    groupId: 'isani-u9u10u11',
    groupName: 'ისანი U-9 / U-10 / U-11 (1-ლი ნაკადი)',
    coachId: 'c-giorgi-melq',
    coachName: 'გიორგი მელქაძე',
    locationId: 'isani',
    locationName: 'ისანი, 5 დეკემბერი, მანავის ქუჩა',
    parentName: 'ირაკლი კალანდაძე',
    parentPhone: '+995 595 44 33 22',
    parentEmail: 'irakli.kal@yahoo.com',
    isIndividualTraining: false,
    monthlyFee: 150,
    paymentStatus: 'overdue',
    attendanceRate: 88,
    medicalClearance: true,
    notes: 'შესახსენებელია მიმდინარე თვის დავალიანება (150₾)',
  },
  {
    id: 'pl-04',
    firstName: 'სანდრო',
    lastName: 'ჯაფარიძე',
    birthYear: 2019,
    age: 7,
    position: 'მეკარე',
    jerseyNumber: 1,
    groupId: 'vark105-u7',
    groupName: 'ვარკეთილი U-7',
    coachId: 'c-vark-tbc',
    coachName: 'ლევან ბოტკოველი',
    locationId: 'varketili-105',
    locationName: 'ვარკეთილი (105-ე სკოლა)',
    parentName: 'თამარ ჯაფარიძე',
    parentPhone: '+995 598 11 22 33',
    parentEmail: 'tamar.j@gmail.com',
    isIndividualTraining: false,
    monthlyFee: 150,
    paymentStatus: 'paid',
    lastPaymentDate: '2026-10-03',
    attendanceRate: 100,
    medicalClearance: true,
    notes: 'მეკარე',
  },
  {
    id: 'pl-05',
    firstName: 'გიორგი',
    lastName: 'ღვინიაშვილი',
    birthYear: 2018,
    age: 8,
    position: 'ფლანგის შემტევი',
    jerseyNumber: 7,
    groupId: 'vaz-u8',
    groupName: 'ვაზისუბანი U-8',
    coachId: 'c-tazo-iash',
    coachName: 'თაზო იაშვილი / ირაკლი ყაველაშვილი',
    locationId: 'vazissubani',
    locationName: 'ვაზისუბანი (172-ე სკოლა)',
    parentName: 'მამუკა ღვინიაშვილი',
    parentPhone: '+995 591 77 88 99',
    parentEmail: 'mamuka.gh@gmail.com',
    isIndividualTraining: false,
    monthlyFee: 150,
    paymentStatus: 'overdue',
    attendanceRate: 85,
    medicalClearance: true,
    notes: 'დავალიანება 150₾',
  },
  {
    id: 'pl-06',
    firstName: 'დაჩი',
    lastName: 'ჩხეიძე',
    birthYear: 2015,
    age: 11,
    position: 'საყრდენი ნახევარმცველი',
    jerseyNumber: 6,
    groupId: 'vaz-u11-1',
    groupName: 'ვაზისუბანი U-11 (1-ლი გუნდი)',
    coachId: 'c-kato-job',
    coachName: 'ტატო ჯოგლიძე / ლაშა ხომასურიძე',
    locationId: 'vazissubani',
    locationName: 'ვაზისუბანი (172-ე სკოლა)',
    parentName: 'ეკა ჩხეიძე',
    parentPhone: '+995 599 33 55 77',
    parentEmail: 'eka.chkheidze@mail.ru',
    isIndividualTraining: false,
    monthlyFee: 150,
    paymentStatus: 'paid',
    lastPaymentDate: '2026-10-08',
    attendanceRate: 98,
    medicalClearance: true,
  },
];

const INITIAL_MATCHES: MatchEvent[] = [
  {
    id: 'match-01',
    groupId: 'vaz-u12',
    groupName: 'ვაზისუბანი U-12',
    type: 'tournament',
    title: 'ტფილისის შემოდგომის თასი - 1/4 ფინალი',
    opponent: 'დინამო თბილისი U-12',
    date: '2026-10-24',
    time: '12:00',
    venue: 'ვაზისუბნის კომპლექსი (172-ე სკოლა)',
    notes: 'შეკრება 11:00-ზე. ფორმა: ძირითადი ლურჯი ეკიპირება. წყალი უზრუნველყოფილია.',
    status: 'upcoming',
    createdByCoachId: 'c-niko-pant',
  },
  {
    id: 'match-02',
    groupId: 'isani-u9u10u11',
    groupName: 'ისანი U-9 / U-10 / U-11 (1-ლი ნაკადი)',
    type: 'match',
    title: 'საბავშვო ლიგა - ტური 8',
    opponent: 'საბურთალო U-11',
    date: '2026-10-28',
    time: '15:00',
    venue: 'ისანი, 5 დეკემბერი, მანავის ქუჩა',
    notes: 'ოფიციალური კალენდარული თამაში. მშობლების დასწრება თავისუფალია.',
    status: 'upcoming',
    createdByCoachId: 'c-giorgi-melq',
  },
  {
    id: 'match-03',
    groupId: 'vaz-u10-1',
    groupName: 'ვაზისუბანი U-10 (1-ლი გუნდი)',
    type: 'friendly',
    title: 'საკონტროლო ამხანაგური მატჩი',
    opponent: 'ლოკომოტივი U-10',
    date: '2026-10-18',
    time: '14:30',
    venue: 'ვაზისუბნის მინი სტადიონი',
    notes: 'ტაქტიკური სქემის გამოცდა',
    status: 'completed',
    score: '3 - 1 (მოგება)',
    createdByCoachId: 'c-vache-alk',
  },
];

const INITIAL_BILLING: BillingRecord[] = [
  {
    id: 'bill-01',
    playerId: 'pl-01',
    playerName: 'ნიკოლოზ ბერიძე',
    groupName: 'ვაზისუბანი U-12',
    month: 'ოქტომბერი',
    year: 2026,
    amount: 150,
    status: 'pending',
    dueDate: '2026-10-25',
    trainingType: 'standard',
    receiptNumber: 'INV-2026-10-01',
  },
  {
    id: 'bill-01-prev',
    playerId: 'pl-01',
    playerName: 'ნიკოლოზ ბერიძე',
    groupName: 'ვაზისუბანი U-12',
    month: 'სექტემბერი',
    year: 2026,
    amount: 150,
    status: 'paid',
    dueDate: '2026-09-25',
    paidAt: '2026-09-21',
    paymentMethod: 'visa',
    transactionId: 'TX-94821',
    trainingType: 'standard',
    receiptNumber: 'INV-2026-09-14',
  },
  {
    id: 'bill-02',
    playerId: 'pl-02',
    playerName: 'ლუკა მაისურაძე',
    groupName: 'ვაზისუბანი U-10 (1-ლი გუნდი)',
    month: 'ოქტომბერი',
    year: 2026,
    amount: 150,
    status: 'paid',
    dueDate: '2026-10-25',
    paidAt: '2026-10-05',
    paymentMethod: 'apple_pay',
    transactionId: 'TX-94883',
    trainingType: 'standard',
    receiptNumber: 'INV-2026-10-02',
  },
  {
    id: 'bill-03',
    playerId: 'pl-03',
    playerName: 'ალექსანდრე კალანდაძე',
    groupName: 'ისანი U-9 / U-10 / U-11 (1-ლი ნაკადი)',
    month: 'ოქტომბერი',
    year: 2026,
    amount: 150,
    status: 'overdue',
    dueDate: '2026-10-15',
    trainingType: 'standard',
    receiptNumber: 'INV-2026-10-03',
  },
  {
    id: 'bill-04',
    playerId: 'pl-04',
    playerName: 'სანდრო ჯაფარიძე',
    groupName: 'ვარკეთილი U-7',
    month: 'ოქტომბერი',
    year: 2026,
    amount: 150,
    status: 'paid',
    dueDate: '2026-10-25',
    paidAt: '2026-10-03',
    paymentMethod: 'mastercard',
    transactionId: 'TX-94750',
    trainingType: 'standard',
    receiptNumber: 'INV-2026-10-04',
  },
  {
    id: 'bill-05',
    playerId: 'pl-05',
    playerName: 'გიორგი ღვინიაშვილი',
    groupName: 'ვაზისუბანი U-8',
    month: 'ოქტომბერი',
    year: 2026,
    amount: 150,
    status: 'overdue',
    dueDate: '2026-10-10',
    trainingType: 'standard',
    receiptNumber: 'INV-2026-10-05',
  },
  {
    id: 'bill-06',
    playerId: 'pl-06',
    playerName: 'დაჩი ჩხეიძე',
    groupName: 'ვაზისუბანი U-11 (1-ლი გუნდი)',
    month: 'ოქტომბერი',
    year: 2026,
    amount: 150,
    status: 'paid',
    dueDate: '2026-10-25',
    paidAt: '2026-10-08',
    paymentMethod: 'google_pay',
    transactionId: 'TX-94911',
    trainingType: 'standard',
    receiptNumber: 'INV-2026-10-06',
  },
];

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
  const isLoaded = storageLoaded && authReady;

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
      } else if (email) {
        const [parentPlayers, fbMatches, parentBilling] = await Promise.all([
          firebaseService.getPlayersForParent(email),
          firebaseService.fetchCollection<MatchEvent>('matchEvents'),
          firebaseService.getBillingForParent(email),
        ]);
        if (!isMounted || lastUid !== fbUser.uid) return;
        setPlayers((prev) => mergeById(parentPlayers.map(migratePlayer), prev));
        if (fbMatches) setMatchEvents((prev) => mergeById(fbMatches, prev));
        setBillingRecords((prev) => mergeById(parentBilling, prev));
      }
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
  const addPlayer = (playerData: Omit<Player, 'id'> & { id?: string }): Player => {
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
    firebaseService.saveDocument('players', newPlayer.id, newPlayer);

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

    return newPlayer;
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
  const payBillingRecord = async (
    recordId: string,
    method: 'visa' | 'mastercard' | 'apple_pay' | 'google_pay'
  ): Promise<boolean> => {
    await new Promise(resolve => setTimeout(resolve, 800));

    const todayStr = new Date().toISOString().split('T')[0];
    const txId = `TX-${Math.floor(10000 + Math.random() * 90000)}`;

    const targetBill = billingRecords.find(b => b.id === recordId);

    setBillingRecords(prev =>
      prev.map(rec => {
        if (rec.id === recordId) {
          return {
            ...rec,
            status: 'paid',
            paidAt: todayStr,
            paymentMethod: method,
            transactionId: txId,
          };
        }
        return rec;
      })
    );
    firebaseService.saveDocument('billingRecords', recordId, {
      status: 'paid',
      paidAt: todayStr,
      paymentMethod: method,
      transactionId: txId,
    });

    if (targetBill) {
      setPlayers(prev =>
        prev.map(pl => {
          if (targetBill.playerId === pl.id) {
            return {
              ...pl,
              paymentStatus: 'paid',
              lastPaymentDate: todayStr,
            };
          }
          return pl;
        })
      );
      firebaseService.saveDocument('players', targetBill.playerId, {
        paymentStatus: 'paid',
        lastPaymentDate: todayStr,
      });
    }

    return true;
  };

  const sendPaymentReminder = (playerId: string) => {
    const player = players.find(p => p.id === playerId);
    if (!player) return { success: false, message: 'მოთამაშე ვერ მოიძებნა' };

    const nowIso = new Date().toLocaleDateString('ka-GE');
    setBillingRecords(prev =>
      prev.map(rec => {
        if (rec.playerId === playerId && rec.status !== 'paid') {
          firebaseService.saveDocument('billingRecords', rec.id, { reminderSentAt: nowIso });
          return { ...rec, reminderSentAt: nowIso };
        }
        return rec;
      })
    );

    return {
      success: true,
      message: `შეტყობინება გადახდის შესახებ წარმატებით გაეგზავნა მშობელს: ${player.parentName} (${player.parentPhone})`,
    };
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
            transactionId: txId,
          };
        }
        return rec;
      })
    );
    firebaseService.saveDocument('billingRecords', recordId, {
      status: 'paid',
      paidAt: todayStr,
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
        players,
        groups,
        matchEvents,
        billingRecords,
        news,
        coaches,
        staff,
        locations,
        loginAs,
        logout,
        addMatchEvent,
        updateMatchEvent,
        deleteMatchEvent,
        addPlayer,
        updatePlayer,
        deletePlayer,
        payBillingRecord,
        sendPaymentReminder,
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
