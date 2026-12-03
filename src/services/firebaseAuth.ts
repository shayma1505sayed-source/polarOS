import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(firebaseApp);

export interface GoogleAccountSummary {
  uid: string;
  name: string;
  email: string;
  photoURL: string;
  emailVerified: boolean;
}

export function toGoogleAccountSummary(user: User | null): GoogleAccountSummary | null {
  if (!user) return null;
  return {
    uid: user.uid,
    name: user.displayName || user.email?.split('@')[0] || 'Google User',
    email: user.email || '',
    photoURL: user.photoURL || '',
    emailVerified: Boolean(user.emailVerified),
  };
}

export async function signInWithGoogleAccount(
  forceSelectAccount = true
): Promise<{ summary: GoogleAccountSummary; idToken: string }> {
  const provider = new GoogleAuthProvider();
  provider.addScope('profile');
  provider.addScope('email');
  if (forceSelectAccount) {
    provider.setCustomParameters({ prompt: 'select_account' });
  }
  const result = await signInWithPopup(firebaseAuth, provider);
  const summary = toGoogleAccountSummary(result.user);
  if (!summary) {
    throw new Error('Google authentication did not return a user profile.');
  }
  const idToken = await result.user.getIdToken(true);
  if (!idToken) {
    throw new Error('Could not obtain a verifiable Google ID token.');
  }
  return { summary, idToken };
}

export async function getCurrentGoogleIdToken(forceRefresh = false): Promise<string | null> {
  const user = firebaseAuth.currentUser;
  if (!user) return null;
  try {
    return await user.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

export async function signOutGoogleAccount(): Promise<void> {
  await signOut(firebaseAuth);
}

export function subscribeGoogleAuth(
  callback: (user: GoogleAccountSummary | null, rawUser: User | null) => void
): () => void {
  return onAuthStateChanged(firebaseAuth, (user) => {
    callback(toGoogleAccountSummary(user), user);
  });
}
