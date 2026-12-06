import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import bundledConfig from '@/firebase-applet-config.json';

function pickEnvOrBundled(envValue: unknown, fallbackValue: string): { value: string; fromEnv: boolean } {
  if (typeof envValue === 'string' && envValue.trim().length > 0) {
    return { value: envValue.trim(), fromEnv: true };
  }
  return { value: fallbackValue, fromEnv: false };
}

const apiKeyPick = pickEnvOrBundled(import.meta.env.VITE_FIREBASE_API_KEY, bundledConfig.apiKey);
const authDomainPick = pickEnvOrBundled(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN, bundledConfig.authDomain);
const projectIdPick = pickEnvOrBundled(import.meta.env.VITE_FIREBASE_PROJECT_ID, bundledConfig.projectId);
const storageBucketPick = pickEnvOrBundled(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET, bundledConfig.storageBucket);
const messagingSenderIdPick = pickEnvOrBundled(
  import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  bundledConfig.messagingSenderId
);
const appIdPick = pickEnvOrBundled(import.meta.env.VITE_FIREBASE_APP_ID, bundledConfig.appId);
const databaseIdPick = pickEnvOrBundled(
  import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID,
  bundledConfig.firestoreDatabaseId
);

export const resolvedFirebaseConfig = {
  apiKey: apiKeyPick.value,
  authDomain: authDomainPick.value,
  projectId: projectIdPick.value,
  storageBucket: storageBucketPick.value,
  messagingSenderId: messagingSenderIdPick.value,
  appId: appIdPick.value,
  firestoreDatabaseId: databaseIdPick.value,
};

const envFlags = [
  apiKeyPick.fromEnv,
  authDomainPick.fromEnv,
  projectIdPick.fromEnv,
  storageBucketPick.fromEnv,
  messagingSenderIdPick.fromEnv,
  appIdPick.fromEnv,
  databaseIdPick.fromEnv,
];

export const firebaseConfigSource: 'env' | 'mixed' | 'bundled' = envFlags.every(Boolean)
  ? 'env'
  : envFlags.some(Boolean)
  ? 'mixed'
  : 'bundled';

// Initialize Firebase App
const app = getApps().length > 0 ? getApp() : initializeApp(resolvedFirebaseConfig);

// CRITICAL: Specify firestoreDatabaseId so named Firestore databases resolve properly
export const db = resolvedFirebaseConfig.firestoreDatabaseId
  ? getFirestore(app, resolvedFirebaseConfig.firestoreDatabaseId)
  : getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Error Handling protocol as required by Firebase Integration Skill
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

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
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

export interface CloudHealthResult {
  firestoreReachable: boolean;
  errorMessage?: string;
  checkedAt: string;
  configSource: 'env' | 'mixed' | 'bundled';
  projectId: string;
  databaseId: string;
  storageBucket: string;
  hostname: string;
}

// Connection check on boot and diagnostics
export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firebase client is currently offline or connecting.');
    }
    return false;
  }
}

export async function runCloudHealthCheck(): Promise<CloudHealthResult> {
  const base: Omit<CloudHealthResult, 'firestoreReachable' | 'errorMessage'> = {
    checkedAt: new Date().toISOString(),
    configSource: firebaseConfigSource,
    projectId: resolvedFirebaseConfig.projectId,
    databaseId: resolvedFirebaseConfig.firestoreDatabaseId || '(default)',
    storageBucket: resolvedFirebaseConfig.storageBucket,
    hostname: typeof window !== 'undefined' ? window.location.hostname : 'unknown',
  };

  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { ...base, firestoreReachable: true };
  } catch (error) {
    return {
      ...base,
      firestoreReachable: false,
      errorMessage: error instanceof Error ? error.message : String(error),
    };
  }
}

// Non-blocking initialization test
testConnection().catch(() => {});
