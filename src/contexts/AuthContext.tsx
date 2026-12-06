import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  User,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  signOut as fbSignOut,
  onAuthStateChanged
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from '../services/firebase';
import { UserProfile } from '../types';
import { localVault } from '../services/localVault';

interface AuthContextType {
  currentUser: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  isGuest: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, pass: string) => Promise<void>;
  signUpWithEmail: (email: string, pass: string, displayName?: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  sendVerification: () => Promise<void>;
  continueAsGuest: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function syncUserProfileToFirestore(user: User, fallbackName?: string): Promise<UserProfile> {
  const now = new Date().toISOString();
  const resolvedDisplayName = (fallbackName || user.displayName || user.email?.split('@')[0] || 'Vault User').substring(0, 100);
  const resolvedEmail = (user.email || 'user@pocketvault.app').substring(0, 200);
  const resolvedPhotoUrl = user.photoURL ? user.photoURL.substring(0, 500) : undefined;

  const baseProfile: UserProfile = {
    uid: user.uid,
    displayName: resolvedDisplayName,
    email: resolvedEmail,
    ...(resolvedPhotoUrl ? { photoURL: resolvedPhotoUrl } : {}),
    storageUsedBytes: 0,
    itemCount: 0,
    createdAt: now,
    updatedAt: now
  };

  try {
    const userDocRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userDocRef);
    if (snap.exists()) {
      const existing = snap.data() as Partial<UserProfile>;
      const patch: Record<string, string> = {
        uid: user.uid,
        displayName: resolvedDisplayName,
        email: resolvedEmail,
        updatedAt: now,
        ...(resolvedPhotoUrl ? { photoURL: resolvedPhotoUrl } : {})
      };
      await updateDoc(userDocRef, patch);
      return {
        ...baseProfile,
        storageUsedBytes: typeof existing.storageUsedBytes === 'number' ? existing.storageUsedBytes : 0,
        itemCount: typeof existing.itemCount === 'number' ? existing.itemCount : 0,
        createdAt: existing.createdAt || now,
        updatedAt: now
      };
    } else {
      await setDoc(userDocRef, baseProfile);
      return baseProfile;
    }
  } catch (err) {
    console.warn('Could not sync profile to Firestore (offline or unconfigured):', err);
    return baseProfile;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isGuest, setIsGuest] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setCurrentUser(user);
        setIsGuest(false);
        localStorage.removeItem('pocketvault_active_guest');

        const quickProfile: UserProfile = {
          uid: user.uid,
          displayName: user.displayName || user.email?.split('@')[0] || 'Vault User',
          email: user.email || 'user@pocketvault.app',
          photoURL: user.photoURL || undefined,
          storageUsedBytes: 0,
          itemCount: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        setUserProfile(quickProfile);
        setLoading(false);

        const synced = await syncUserProfileToFirestore(user);
        setUserProfile(synced);
      } else {
        setCurrentUser(null);
        setIsGuest(true);
        localStorage.setItem('pocketvault_active_guest', 'true');
        setUserProfile(localVault.getProfile('guest-user'));
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const error = err as { code?: string; message?: string };
      if (error.code === 'auth/popup-closed-by-user') {
        throw new Error('Google sign-in was cancelled.');
      } else if (error.code === 'auth/popup-blocked') {
        throw new Error('Popup was blocked by your browser. Please allow popups for this site and try again.');
      } else if (error.code === 'auth/unauthorized-domain') {
        throw new Error('This app domain is not yet authorized in Firebase Console Authentication settings.');
      } else if (error.code === 'auth/operation-not-allowed') {
        throw new Error('Google Sign-In is not enabled in Firebase Console yet.');
      }
      throw new Error(error.message || 'Failed to sign in with Google');
    }
  };

  const signInWithEmail = async (email: string, pass: string) => {
    try {
      await signInWithEmailAndPassword(auth, email.trim(), pass);
    } catch (err: unknown) {
      const error = err as { code?: string; message?: string };
      if (
        error.code === 'auth/user-not-found' ||
        error.code === 'auth/wrong-password' ||
        error.code === 'auth/invalid-credential'
      ) {
        throw new Error('Invalid email or password. Please verify and try again.');
      } else if (error.code === 'auth/too-many-requests') {
        throw new Error('Access temporarily blocked due to multiple failed attempts. Try again later.');
      } else if (error.code === 'auth/operation-not-allowed') {
        throw new Error('Email/Password sign-in is not enabled in Firebase Console yet.');
      }
      throw new Error(error.message || 'Failed to sign in.');
    }
  };

  const signUpWithEmail = async (email: string, pass: string, displayName?: string) => {
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), pass);
      if (cred.user) {
        const cleanName = displayName?.trim();
        if (cleanName) {
          try {
            await updateProfile(cred.user, { displayName: cleanName });
          } catch {}
        }
        try {
          await sendEmailVerification(cred.user);
        } catch {}
        const synced = await syncUserProfileToFirestore(cred.user, cleanName);
        setUserProfile(synced);
      }
    } catch (err: unknown) {
      const error = err as { code?: string; message?: string };
      if (error.code === 'auth/email-already-in-use') {
        throw new Error('An account already exists with this email address.');
      } else if (error.code === 'auth/weak-password') {
        throw new Error('Password should be at least 6 characters long.');
      } else if (error.code === 'auth/operation-not-allowed') {
        throw new Error('Email/Password registration is not enabled in Firebase Console yet.');
      }
      throw new Error(error.message || 'Failed to create account.');
    }
  };

  const resetPassword = async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err: unknown) {
      const error = err as { message?: string };
      throw new Error(error.message || 'Failed to send password reset email.');
    }
  };

  const sendVerification = async () => {
    if (currentUser) {
      await sendEmailVerification(currentUser);
    }
  };

  const continueAsGuest = () => {
    setIsGuest(true);
    setCurrentUser(null);
    localStorage.setItem('pocketvault_active_guest', 'true');
    setUserProfile(localVault.getProfile('guest-user'));
  };

  const signOut = async () => {
    try {
      await fbSignOut(auth);
    } catch {}
    setCurrentUser(null);
    setIsGuest(true);
    localStorage.setItem('pocketvault_active_guest', 'true');
    setUserProfile(localVault.getProfile('guest-user'));
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        userProfile,
        loading,
        isGuest,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        resetPassword,
        sendVerification,
        continueAsGuest,
        signOut
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
