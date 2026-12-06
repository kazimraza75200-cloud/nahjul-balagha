import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { EncryptedVaultPayload, UserPreferences } from '../types/nahj';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup connectivity test per Firebase Integration guidelines
export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await firebaseSignOut(auth);
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

function sanitizeDisplayName(raw: string | null | undefined): string {
  const trimmed = (raw || 'Reader').trim().slice(0, 100);
  return trimmed.length > 0 ? trimmed : 'Reader';
}

function clampDailyGoal(goal: number): number {
  if (!Number.isFinite(goal)) return 3;
  return Math.max(1, Math.min(50, Math.round(goal)));
}

export async function ensureUserProfileDoc(
  user: User,
  defaults: UserPreferences
): Promise<UserPreferences> {
  if (!VALID_ID_REGEX.test(user.uid)) {
    throw new Error('Invalid user identifier.');
  }
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        displayName: sanitizeDisplayName(data.displayName),
        preferredLang: ['ur', 'en', 'ar', 'fa'].includes(data.preferredLang)
          ? data.preferredLang
          : defaults.preferredLang,
        preferredFont: ['jameel', 'noto', 'amiri'].includes(data.preferredFont)
          ? data.preferredFont
          : defaults.preferredFont,
        themeMode: ['blue', 'dark'].includes(data.themeMode)
          ? data.themeMode
          : defaults.themeMode,
        dailyGoal: clampDailyGoal(Number(data.dailyGoal)),
        encryptionEnabled: Boolean(data.encryptionEnabled),
      };
    }

    const initialPrefs: UserPreferences = {
      displayName: sanitizeDisplayName(user.displayName || defaults.displayName),
      preferredLang: defaults.preferredLang,
      preferredFont: defaults.preferredFont,
      themeMode: defaults.themeMode,
      dailyGoal: clampDailyGoal(defaults.dailyGoal),
      encryptionEnabled: false,
    };

    await setDoc(ref, {
      ownerId: user.uid,
      displayName: initialPrefs.displayName,
      preferredLang: initialPrefs.preferredLang,
      preferredFont: initialPrefs.preferredFont,
      themeMode: initialPrefs.themeMode,
      dailyGoal: initialPrefs.dailyGoal,
      encryptionEnabled: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return initialPrefs;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferencesDoc(
  uid: string,
  prefs: Omit<UserPreferences, 'encryptionEnabled'>
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    await updateDoc(ref, {
      displayName: sanitizeDisplayName(prefs.displayName),
      preferredLang: prefs.preferredLang,
      preferredFont: prefs.preferredFont,
      themeMode: prefs.themeMode,
      dailyGoal: clampDailyGoal(prefs.dailyGoal),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setEncryptionEnabledDoc(uid: string, enabled: boolean): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    await updateDoc(ref, {
      encryptionEnabled: enabled,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveEncryptedVaultDoc(
  uid: string,
  payload: EncryptedVaultPayload,
  rotateKey = false
): Promise<void> {
  const path = `users/${uid}/vault/primary`;
  const ref = doc(db, 'users', uid, 'vault', 'primary');
  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        algorithm: payload.algorithm,
        kdf: payload.kdf,
        iterations: payload.iterations,
        salt: payload.salt,
        iv: payload.iv,
        ciphertext: payload.ciphertext,
        keyCheck: payload.keyCheck,
        entryCount: Math.max(0, Math.min(1000, Math.round(payload.entryCount))),
        version: Math.max(1, Math.min(100, Math.round(payload.version))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (rotateKey) {
      await updateDoc(ref, {
        iterations: payload.iterations,
        salt: payload.salt,
        iv: payload.iv,
        ciphertext: payload.ciphertext,
        keyCheck: payload.keyCheck,
        entryCount: Math.max(0, Math.min(1000, Math.round(payload.entryCount))),
        version: Math.max(1, Math.min(100, Math.round(payload.version))),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        iv: payload.iv,
        ciphertext: payload.ciphertext,
        entryCount: Math.max(0, Math.min(1000, Math.round(payload.entryCount))),
        version: Math.max(1, Math.min(100, Math.round(payload.version))),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToEncryptedVault(
  uid: string,
  onVaultData: (vault: EncryptedVaultPayload | null) => void,
  onErrorCallback?: (error: Error) => void
): Unsubscribe {
  const path = `users/${uid}/vault/primary`;
  const ref = doc(db, 'users', uid, 'vault', 'primary');
  return onSnapshot(
    ref,
    (snapshot) => {
      if (!snapshot.exists()) {
        onVaultData(null);
        return;
      }
      const d = snapshot.data();
      onVaultData({
        algorithm: 'AES-256-GCM',
        kdf: 'PBKDF2-SHA256',
        iterations: Number(d.iterations) || 150000,
        salt: String(d.salt || ''),
        iv: String(d.iv || ''),
        ciphertext: String(d.ciphertext || ''),
        keyCheck: String(d.keyCheck || ''),
        entryCount: Number(d.entryCount) || 0,
        version: Number(d.version) || 1,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onErrorCallback && wrapped instanceof Error) {
          onErrorCallback(wrapped);
        }
      }
    }
  );
}
