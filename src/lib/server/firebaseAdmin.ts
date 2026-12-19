import 'server-only';
import { cert, getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

// Server-side Firebase access with a service account. It bypasses firestore.rules, so it is
// only used by the payment routes, after they have checked who is asking.
//
// Needs three environment variables (Vercel → Settings → Environment Variables, and .env.local):
//   NEXT_PUBLIC_FIREBASE_PROJECT_ID   (already set)
//   FIREBASE_ADMIN_CLIENT_EMAIL       "client_email" from the service-account JSON file
//   FIREBASE_ADMIN_PRIVATE_KEY        "private_key" from the same file, pasted as it is

export function isFirebaseAdminConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL &&
      process.env.FIREBASE_ADMIN_PRIVATE_KEY
  );
}

function adminApp(): App {
  if (getApps().length > 0) return getApp();
  if (!isFirebaseAdminConfigured()) {
    throw new Error('Firebase Admin is not configured (FIREBASE_ADMIN_CLIENT_EMAIL / FIREBASE_ADMIN_PRIVATE_KEY).');
  }
  return initializeApp({
    credential: cert({
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
      // Pasted keys often arrive with literal "\n" instead of line breaks.
      privateKey: (process.env.FIREBASE_ADMIN_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
    }),
  });
}

export function adminDb() {
  return getFirestore(adminApp());
}

export function adminAuth() {
  return getAuth(adminApp());
}

/** Checks the caller's Firebase ID token ("Authorization: Bearer …"). Returns null if missing or invalid. */
export async function verifyCaller(authorizationHeader: string | null) {
  const header = authorizationHeader || '';
  const idToken = header.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : '';
  if (!idToken) return null;
  try {
    const decoded = await adminAuth().verifyIdToken(idToken);
    return {
      uid: decoded.uid,
      email: (decoded.email || '').trim().toLowerCase(),
      emailVerified: decoded.email_verified === true,
    };
  } catch {
    return null;
  }
}
