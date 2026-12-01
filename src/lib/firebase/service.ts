import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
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
  addDoc,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from './config';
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

export const firebaseService = {
  // 1. Sign Up User (Parent or Coach)
  async signUp(
      email: string,
      password: string,
      userData: { fullName: string; role: 'parent' | 'coach'; phone?: string }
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
        email: email,
        fullName: userData.fullName,
        role: userData.role,
        phone: userData.phone || '',
        createdAt: new Date().toISOString(),
      });

      return { success: true, user: userCred.user };
    } catch (error: any) {
      console.error('Firebase sign up error:', error);
      return { success: false, error: error.message };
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
    } catch (error: any) {
      console.error('Firebase sign in error:', error);
      return { success: false, error: error.message };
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
    } catch (error: any) {
      console.error('Firebase reset password error:', error);
      let errorMsg = 'პაროლის აღდგენა ვერ მოხერხდა. სცადეთ მოგვიანებით.';
      if (error.code === 'auth/user-not-found') {
        errorMsg = 'მომხმარებელი ამ ელ-ფოსტით ვერ მოიძებნა.';
      } else if (error.code === 'auth/invalid-email') {
        errorMsg = 'გთხოვთ შეიყვანოთ სწორი ელ-ფოსტის მისამართი.';
      }
      return { success: false, error: errorMsg };
    }
  },

  // 5. Save Player to Firestore
  async savePlayer(playerData: any) {
    if (!isFirebaseConfigured() || !db) return null;
    try {
      const docRef = await addDoc(collection(db, 'players'), {
        ...playerData,
        createdAt: new Date().toISOString(),
      });
      return docRef.id;
    } catch (e) {
      console.error('Firestore save player error:', e);
      return null;
    }
  },

  // 6. Get Players for Parent by Email
  async getPlayersForParent(parentEmail: string) {
    if (!isFirebaseConfigured() || !db) return [];
    try {
      const q = query(collection(db, 'players'), where('parentEmail', '==', parentEmail));
      const snapshot = await getDocs(q);
      return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (e) {
      console.error('Firestore get players error:', e);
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
      return false;
    }
  },
};