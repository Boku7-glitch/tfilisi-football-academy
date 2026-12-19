import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  reload,
  signOut as fbSignOut,
  updateProfile,
  onAuthStateChanged as fbOnAuthStateChanged,
  type User,
} from 'firebase/auth';
import {
  doc,
  setDoc,
  getDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  where,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from './config';
import type { BillingRecord, Player } from '@/context/AcademyContext';

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function errorCode(error: unknown): string | undefined {
  return typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code: unknown }).code)
    : undefined;
}
import {
  locationsData,
  teamGroupsData,
  coachesData,
  staffData,
  newsData,
  type LocationItem,
  type TeamGroup,
  type Coach,
  type StaffMember,
  type NewsItem,
} from '@/data/mockData';

async function fetchCollectionWithFallback<T>(
    collectionName: string,
    fallbackData: T[]
): Promise<T[]> {
  if (!isFirebaseConfigured() || !db) {
    return fallbackData;
  }

  try {
    const snapshot = await getDocs(collection(db, collectionName));
    if (snapshot.empty) {
      return fallbackData;
    }
    return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
  } catch (error) {
    console.warn(`Firestore read fallback for "${collectionName}":`, error);
    return fallbackData;
  }
}

export const catalogService = {
  getLocations: () =>
      fetchCollectionWithFallback<LocationItem>('locations', locationsData),

  getTeamGroups: () =>
      fetchCollectionWithFallback<TeamGroup>('teamGroups', teamGroupsData),

  getCoaches: () =>
      fetchCollectionWithFallback<Coach>('coaches', coachesData),

  getStaff: () =>
      fetchCollectionWithFallback<StaffMember>('staff', staffData),

  getNews: () =>
      fetchCollectionWithFallback<NewsItem>('news', newsData),
};

export const {
  getLocations,
  getTeamGroups,
  getCoaches,
  getStaff,
  getNews,
} = catalogService;

// ── Failed writes ──
// The site updates the screen straight away and saves to Firestore in the background. If that save
// fails (no permission, no connection…), listeners registered here are told, so the user can be warned
// instead of believing the change was saved. See components/WriteErrorToaster.tsx.
export type WriteErrorInfo = { action: 'save' | 'delete'; collection: string; id: string; code?: string };
const writeErrorListeners = new Set<(info: WriteErrorInfo) => void>();

export function onWriteError(listener: (info: WriteErrorInfo) => void): () => void {
  writeErrorListeners.add(listener);
  return () => {
    writeErrorListeners.delete(listener);
  };
}

function reportWriteError(info: WriteErrorInfo) {
  writeErrorListeners.forEach((listener) => {
    try {
      listener(info);
    } catch {
      // a broken listener must not break saving
    }
  });
}

export const firebaseService = {
  // 1. Sign Up User. Every new account is a parent; coaches and admins are promoted
  // by changing users/{uid}.role in the Firebase console (users cannot change it themselves).
  async signUp(
      email: string,
      password: string,
      userData: { fullName: string; phone?: string }
  ) {
    if (!isFirebaseConfigured() || !auth || !db) {
      return {
        success: false,
        fallback: true,
        error: 'Firebase is not configured yet. Running in local mode.',
      };
    }

    try {
      const userCred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(userCred.user, { displayName: userData.fullName });

      // Save user profile in Firestore 'users' collection
      await setDoc(doc(db, 'users', userCred.user.uid), {
        uid: userCred.user.uid,
        email: email.trim().toLowerCase(),
        fullName: userData.fullName,
        role: 'parent',
        phone: userData.phone || '',
        createdAt: new Date().toISOString(),
      });

      // Ask the new parent to confirm their email. Until they do, firestore.rules hide
      // children and bills from them, so nobody can see a child by signing up with someone else's email.
      try {
        auth.languageCode = 'ka';
        await sendEmailVerification(userCred.user);
      } catch (e) {
        console.warn('Firebase sendEmailVerification failed:', e);
      }

      return { success: true, user: userCred.user };
    } catch (error) {
      console.error('Firebase sign up error:', error);
      return { success: false, error: errorMessage(error) };
    }
  },

  // 2. Sign In User
  async signIn(email: string, password: string) {
    if (!isFirebaseConfigured() || !auth || !db) {
      return {
        success: false,
        fallback: true,
        error: 'Firebase is not configured yet. Running in local mode.',
      };
    }

    try {
      const userCred = await signInWithEmailAndPassword(auth, email, password);
      // Fetch profile
      const userDoc = await getDoc(doc(db, 'users', userCred.user.uid));
      const profileData = userDoc.exists() ? userDoc.data() : null;

      return { success: true, user: userCred.user, profile: profileData };
    } catch (error) {
      console.error('Firebase sign in error:', error);
      return { success: false, error: errorMessage(error) };
    }
  },

  // 3. Sign Out
  async signOut() {
    if (!isFirebaseConfigured() || !auth) return;
    try {
      await fbSignOut(auth);
    } catch (e) {
      console.error('Firebase sign out error:', e);
    }
  },

  // 4. Send Password Reset Email
  async resetPassword(email: string) {
    if (!isFirebaseConfigured() || !auth) {
      return {
        success: true,
        fallback: true,
        message: `პაროლის აღდგენის ბმული გაგზავნილია ელ-ფოსტაზე (${email}).`,
      };
    }

    try {
      await sendPasswordResetEmail(auth, email);
      return {
        success: true,
        message: `პაროლის აღდგენის ინსტრუქცია გაგზავნილია თქვენს ელ-ფოსტაზე (${email}).`,
      };
    } catch (error) {
      console.error('Firebase reset password error:', error);
      let errorMsg = 'პაროლის აღდგენა ვერ მოხერხდა. სცადეთ მოგვიანებით.';
      if (errorCode(error) === 'auth/user-not-found') {
        errorMsg = 'მომხმარებელი ამ ელ-ფოსტით ვერ მოიძებნა.';
      } else if (errorCode(error) === 'auth/invalid-email') {
        errorMsg = 'გთხოვთ შეიყვანოთ სწორი ელ-ფოსტის მისამართი.';
      }
      return { success: false, error: errorMsg };
    }
  },

  // 5. Send the "confirm your email" link again to the signed-in user
  async sendVerificationEmail() {
    if (!isFirebaseConfigured() || !auth?.currentUser) {
      return { success: false, error: 'გთხოვთ ჯერ შეხვიდეთ სისტემაში.' };
    }
    try {
      auth.languageCode = 'ka';
      await sendEmailVerification(auth.currentUser);
      return { success: true };
    } catch (error) {
      console.warn('Firebase sendEmailVerification failed:', error);
      return {
        success: false,
        error:
          errorCode(error) === 'auth/too-many-requests'
            ? 'ბმული ახლახან გაიგზავნა. გთხოვთ, რამდენიმე წუთში სცადოთ თავიდან.'
            : 'ბმულის გაგზავნა ვერ მოხერხდა. სცადეთ მოგვიანებით.',
      };
    }
  },

  // 5b. Check whether the signed-in user has clicked the confirmation link in the meantime.
  // The ID token is refreshed as well, so firestore.rules see email_verified == true right away.
  async refreshEmailVerified(): Promise<boolean> {
    if (!isFirebaseConfigured() || !auth?.currentUser) return false;
    try {
      await reload(auth.currentUser);
      if (!auth.currentUser.emailVerified) return false;
      await auth.currentUser.getIdToken(true);
      return true;
    } catch (e) {
      console.warn('Firebase reload failed:', e);
      return false;
    }
  },

  // 6. Get Players for Parent by Email
  async getPlayersForParent(parentEmail: string): Promise<Player[]> {
    if (!isFirebaseConfigured() || !db) return [];
    try {
      const q = query(collection(db, 'players'), where('parentEmail', '==', parentEmail));
      const snapshot = await getDocs(q);
      return snapshot.docs.map((d) => ({ ...d.data(), id: d.id }) as Player);
    } catch (e) {
      console.error('Firestore get players error:', e);
      return [];
    }
  },

  // 6b. Get only the bills that belong to this parent's children
  async getBillingForParent(parentEmail: string): Promise<BillingRecord[]> {
    if (!isFirebaseConfigured() || !db) return [];
    try {
      const q = query(collection(db, 'billingRecords'), where('parentEmail', '==', parentEmail));
      const snapshot = await getDocs(q);
      return snapshot.docs.map((d) => ({ ...d.data(), id: d.id }) as BillingRecord);
    } catch (e) {
      console.error('Firestore get billing error:', e);
      return [];
    }
  },

  // 7. Get User Profile from Firestore
  async getUserProfile(uid: string) {
    if (!isFirebaseConfigured() || !db) return null;
    try {
      const userDoc = await getDoc(doc(db, 'users', uid));
      return userDoc.exists() ? userDoc.data() : null;
    } catch (e) {
      console.warn('Firestore getUserProfile failed:', e);
      return null;
    }
  },

  // 7b. ID token of the signed-in user, for calls to our own API routes
  async getIdToken(): Promise<string | null> {
    if (!isFirebaseConfigured() || !auth?.currentUser) return null;
    try {
      return await auth.currentUser.getIdToken();
    } catch (e) {
      console.warn('Firebase getIdToken failed:', e);
      return null;
    }
  },

  // 8. Subscribe to Firebase Auth State Changes
  onAuthStateChanged(callback: (user: User | null) => void) {
    if (!isFirebaseConfigured() || !auth) return () => {};
    return fbOnAuthStateChanged(auth, callback);
  },

  // 9. Generic Firestore Read / Upsert / Delete for Academy Data & CMS
  async fetchCollection<T>(collectionName: string): Promise<T[] | null> {
    if (!isFirebaseConfigured() || !db) return null;
    try {
      const snapshot = await getDocs(collection(db, collectionName));
      return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
    } catch (e) {
      console.warn(`Firestore fetchCollection("${collectionName}") skipped:`, e);
      return null;
    }
  },

  async saveDocument<T extends object>(collectionName: string, id: string, data: T) {
    if (!isFirebaseConfigured() || !db) return false;
    try {
      const cleanData = Object.fromEntries(
        Object.entries(data).filter(([, value]) => value !== undefined)
      );
      await setDoc(doc(db, collectionName, id), cleanData, { merge: true });
      return true;
    } catch (e) {
      console.warn(`Firestore saveDocument("${collectionName}/${id}") skipped:`, e);
      reportWriteError({ action: 'save', collection: collectionName, id, code: errorCode(e) });
      return false;
    }
  },

  async deleteDocument(collectionName: string, id: string) {
    if (!isFirebaseConfigured() || !db) return false;
    try {
      await deleteDoc(doc(db, collectionName, id));
      return true;
    } catch (e) {
      console.warn(`Firestore deleteDocument("${collectionName}/${id}") skipped:`, e);
      reportWriteError({ action: 'delete', collection: collectionName, id, code: errorCode(e) });
      return false;
    }
  },
};