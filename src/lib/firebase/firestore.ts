import {
  doc,
  setDoc,
  getDoc,
  updateDoc,
  onSnapshot,
  collection,
  query,
  addDoc,
  serverTimestamp,
  type DocumentReference,
  type DocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { firestoreDb } from './config';
import type { UserProfile, FitnessProfile } from '@/types/user';

const USERS_COLLECTION = 'users';

function userDocRef(uid: string): DocumentReference {
  return doc(firestoreDb, USERS_COLLECTION, uid);
}

export async function createUserProfile(
  uid: string,
  data: Omit<UserProfile, 'uid' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const now = new Date();
  const profile: UserProfile = {
    ...data,
    uid,
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(userDocRef(uid), {
    ...profile,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const snap = await getDoc(userDocRef(uid));
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    ...data,
    uid,
    createdAt: data.createdAt?.toDate() ?? new Date(),
    updatedAt: data.updatedAt?.toDate() ?? new Date(),
  } as UserProfile;
}

export async function updateUserProfile(
  uid: string,
  data: Partial<Omit<UserProfile, 'uid' | 'createdAt'>>
): Promise<void> {
  await updateDoc(userDocRef(uid), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function updateFitnessProfile(
  uid: string,
  fitnessProfile: FitnessProfile
): Promise<void> {
  await updateUserProfile(uid, { fitnessProfile, hasCompletedOnboarding: true });
}

export function subscribeToUserProfile(
  uid: string,
  callback: (profile: UserProfile | null) => void
): Unsubscribe {
  return onSnapshot(userDocRef(uid), (snap: DocumentSnapshot) => {
    if (!snap.exists()) {
      callback(null);
      return;
    }
    const data = snap.data();
    callback({
      ...data,
      uid,
      createdAt: data.createdAt?.toDate() ?? new Date(),
      updatedAt: data.updatedAt?.toDate() ?? new Date(),
    } as UserProfile);
  });
}

// Generic helpers for other collections
export async function addDocument<T extends Record<string, unknown>>(
  collectionName: string,
  data: T
): Promise<string> {
  const docRef = await addDoc(collection(firestoreDb, collectionName), {
    ...data,
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

export function subscribeToCollection<T>(
  collectionName: string,
  callback: (docs: (T & { id: string })[]) => void,
  constraints: Parameters<typeof query>[1][] = []
): Unsubscribe {
  const q = query(collection(firestoreDb, collectionName), ...constraints);
  return onSnapshot(q, (snapshot) => {
    const docs = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as (T & { id: string })[];
    callback(docs);
  });
}