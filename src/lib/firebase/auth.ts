import { FirebaseError } from 'firebase/app';
import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  type User as FirebaseUser,
  type UserCredential,
  updateProfile,
  sendPasswordResetEmail,
} from 'firebase/auth';
import { firebaseAuth } from './config';

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'Invalid email or password.',
  'auth/user-not-found': 'No account found with this email.',
  'auth/wrong-password': 'Invalid email or password.',
  'auth/email-already-in-use': 'An account with this email already exists.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/weak-password': 'Password must be at least 6 characters.',
  'auth/user-disabled': 'This account has been disabled.',
  'auth/too-many-requests': 'Too many attempts. Please try again later.',
  'auth/network-request-failed': 'Network error. Check your connection and try again.',
  'auth/popup-closed-by-user': 'Sign-in popup was closed before completing.',
  'auth/popup-blocked': 'Sign-in popup was blocked by your browser. Please allow popups and try again.',
  'auth/cancelled-popup-request': 'Sign-in was cancelled. Please try again.',
  'auth/account-exists-with-different-credential':
    'An account already exists with this email using a different sign-in method.',
};

export class AuthActionError extends Error {
  readonly code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'AuthActionError';
    this.code = code;
  }
}

function toAuthError(error: unknown, fallback: string): Error {
  if (error instanceof FirebaseError) {
    const message = AUTH_ERROR_MESSAGES[error.code] ?? error.message ?? fallback;
    return new AuthActionError(message, error.code);
  }
  if (error instanceof Error) {
    return error;
  }
  return new Error(fallback);
}

export async function signInWithGoogle(): Promise<UserCredential> {
  try {
    return await signInWithPopup(firebaseAuth, googleProvider);
  } catch (error) {
    throw toAuthError(error, 'Google sign-in failed.');
  }
}

export async function signInWithEmail(email: string, password: string): Promise<UserCredential> {
  try {
    return await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
  } catch (error) {
    throw toAuthError(error, 'Email sign-in failed.');
  }
}

export async function registerWithEmail(email: string, password: string): Promise<UserCredential> {
  try {
    return await createUserWithEmailAndPassword(firebaseAuth, email.trim(), password);
  } catch (error) {
    throw toAuthError(error, 'Registration failed.');
  }
}

export async function signOut(): Promise<void> {
  try {
    return await firebaseSignOut(firebaseAuth);
  } catch (error) {
    throw toAuthError(error, 'Sign out failed.');
  }
}

export async function updateUserProfile(
  displayName: string,
  photoURL?: string | null
): Promise<void> {
  const user = firebaseAuth.currentUser;
  if (!user) throw new Error('No authenticated user');

  const profileData: { displayName: string; photoURL?: string | null } = { displayName };
  if (photoURL !== undefined) {
    profileData.photoURL = photoURL;
  }

  try {
    return await updateProfile(user, profileData);
  } catch (error) {
    throw toAuthError(error, 'Failed to update profile.');
  }
}

export async function resetPassword(email: string): Promise<void> {
  try {
    return await sendPasswordResetEmail(firebaseAuth, email.trim());
  } catch (error) {
    throw toAuthError(error, 'Password reset failed.');
  }
}

export function onAuthStateChange(
  callback: (user: FirebaseUser | null) => void,
  onError?: (error: Error) => void
): () => void {
  return onAuthStateChanged(
    firebaseAuth,
    callback,
    onError ? (error) => onError(error) : undefined
  );
}

export function getCurrentUser(): FirebaseUser | null {
  return firebaseAuth.currentUser;
}

export function getIdToken(forceRefresh = false): Promise<string | null> {
  const user = firebaseAuth.currentUser;
  if (!user) return Promise.resolve(null);
  return user.getIdToken(forceRefresh);
}