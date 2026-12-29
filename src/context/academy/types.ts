// Shared data types for the academy (people, groups, matches, bills) and the context API.
import type { LocationItem, NewsItem, Coach, StaffMember } from '../../data/mockData';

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
  /**
   * Firebase only: whether the account's email is confirmed. Parents see their children and bills
   * only after confirming (see firestore.rules). Undefined in the local demo mode.
   */
  emailVerified?: boolean;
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
  /**
   * True when a coach/admin set this child's fee themselves (e.g. a discount). Online payments then
   * charge `monthlyFee`; otherwise the server charges the group's fee. Parents cannot set this.
   */
  feeSetByStaff?: boolean;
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

/** How a bill was paid. Card brands come from Bank of Georgia's payment details. */
export type PaymentMethod =
  | 'visa'
  | 'mastercard'
  | 'amex'
  | 'card'
  | 'apple_pay'
  | 'google_pay'
  | 'bog_p2p'
  | 'bog_loyalty'
  | 'bnpl'
  | 'bog_loan'
  | 'gift_card'
  | 'cash';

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
  paymentMethod?: PaymentMethod;
  /** Bank of Georgia order this bill was paid with (set by the server). */
  bogOrderId?: string;
  /** Amount the bank returned to the payer, if any (set by the server). */
  refundedAmount?: number;
  transactionId?: string;
  trainingType: 'standard' | 'individual';
  receiptNumber?: string;
  reminderSentAt?: string;
}

export interface AcademyContextType {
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
  /** Firebase only: re-checks whether the signed-in user confirmed their email; loads their data if so. */
  refreshEmailVerification: () => Promise<boolean>;
  // Match & Tournament actions (Coach & Admin)
  addMatchEvent: (event: Omit<MatchEvent, 'id' | 'status'>) => void;
  updateMatchEvent: (id: string, updates: Partial<MatchEvent>) => void;
  deleteMatchEvent: (id: string) => void;
  // Player actions (Admin & Registration)
  addPlayer: (player: Omit<Player, 'id'> & { id?: string }) => Player;
  /** Resolves once the child is stored; saved is false if Firestore refused it. */
  addPlayerAsync: (player: Omit<Player, 'id'> & { id?: string }) => Promise<{ player: Player; saved: boolean }>;
  updatePlayer: (id: string, updates: Partial<Player>) => void;
  deletePlayer: (id: string) => void;
  // Billing actions (Parent & Admin)
  /** Reloads the signed-in parent's children and bills (after an online payment). */
  refreshParentData: () => Promise<void>;
  /** Emails the parents of these children about their overdue bills; the message says what really happened. */
  sendPaymentReminders: (playerIds: string[]) => Promise<{ success: boolean; message: string }>;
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
