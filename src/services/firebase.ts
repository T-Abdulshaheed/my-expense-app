import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import {
  getAuth,
  Auth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut as fbSignOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  Firestore,
  doc,
  getDoc,
  setDoc,
} from 'firebase/firestore';
import { AppData } from '../types';

// Your web app's Firebase configuration (supports .env overrides if provided)
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyCVMLYIKUJH0GUmf-IdRHDcY0iGOirMUno",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "my-expense-app-cac21.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "my-expense-app-cac21",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "my-expense-app-cac21.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "681743331084",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:681743331084:web:9c31f34812f79a4201a329",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-JZWZR3DLQZ",
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    !firebaseConfig.apiKey.includes('your_')
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

if (isFirebaseConfigured) {
  app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  isSupported()
    .then((supported) => {
      if (supported && app) getAnalytics(app);
    })
    .catch(() => {});
}

export function subscribeToAuth(callback: (user: User | null) => void): () => void {
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  if (!auth) throw new Error('Firebase is not configured yet.');
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName: string
): Promise<User> {
  if (!auth) throw new Error('Firebase is not configured yet.');
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  if (displayName.trim()) {
    await updateProfile(cred.user, { displayName: displayName.trim() });
  }
  return cred.user;
}

export async function signInWithGoogleAndDrive(): Promise<{
  user: User;
  driveAccessToken: string | null;
}> {
  if (!auth) throw new Error('Firebase is not configured yet.');
  const provider = new GoogleAuthProvider();
  provider.addScope('https://www.googleapis.com/auth/drive.file');
  provider.setCustomParameters({ prompt: 'select_account' });

  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const driveAccessToken = credential?.accessToken ?? null;
  return { user: result.user, driveAccessToken };
}

export async function logoutFirebase(): Promise<void> {
  if (!auth) return;
  await fbSignOut(auth);
}

export async function saveUserDataToCloud(uid: string, data: AppData): Promise<void> {
  if (!db) return;
  const ref = doc(db, 'users', uid, 'appData', 'main');
  await setDoc(ref, { ...data, updatedAt: new Date().toISOString() }, { merge: true });
}

export async function loadUserDataFromCloud(uid: string): Promise<AppData | null> {
  if (!db) return null;
  const ref = doc(db, 'users', uid, 'appData', 'main');
  const snap = await getDoc(ref);
  if (snap.exists()) {
    return snap.data() as AppData;
  }
  return null;
}
