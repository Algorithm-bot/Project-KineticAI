import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { UserProfile, FitnessProfile, AuthState } from '@/types/user';
import {
  signInWithGoogle,
  signInWithEmail,
  registerWithEmail,
  signOut as firebaseSignOut,
  onAuthStateChange,
  resetPassword,
} from '@/lib/firebase/auth';
import {
  getUserProfile,
  createUserProfile,
  updateFitnessProfile,
  updateUserProfile as updateUserProfileFirestore,
} from '@/lib/firebase/firestore';

interface AuthStore extends AuthState {
  // Actions
  initialize: () => () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  completeOnboarding: (profile: FitnessProfile) => Promise<void>;
  updateProfile: (data: Partial<UserProfile>) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  clearError: () => void;
  setLoading: (loading: boolean) => void;
  waitForAuth: () => Promise<UserProfile | null>;
}

const INITIAL_STATE: AuthState = {
  user: null,
  isLoading: true,
  isAuthenticated: false,
  error: null,
};

// Invalidates stale async onAuthStateChange fetches across sign-out / rapid auth changes
let activeAuthRequestId = 0;

export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      ...INITIAL_STATE,

      initialize: () => {
  let isDisposed = false;
  set({ isLoading: true, error: null });

  const unsubscribe = onAuthStateChange(
    // 1st argument: auth state callback
    async (firebaseUser) => {
      const requestId = ++activeAuthRequestId;

      if (!firebaseUser) {
        if (!isDisposed) {
          set({ user: null, isAuthenticated: false, isLoading: false });
        }
        return;
      }

      if (!isDisposed) {
        set({ isLoading: true, error: null });
      }

      try {
        let profile = await getUserProfile(firebaseUser.uid);
        if (isDisposed || requestId !== activeAuthRequestId) return;

        if (!profile) {
          const newProfile: Omit<UserProfile, 'uid' | 'createdAt' | 'updatedAt'> = {
            email: firebaseUser.email ?? '',
            displayName: firebaseUser.displayName ?? 'User',
            ...(firebaseUser.photoURL ? { photoURL: firebaseUser.photoURL } : {}),
            hasCompletedOnboarding: false,
          };

          await createUserProfile(firebaseUser.uid, newProfile);
          if (isDisposed || requestId !== activeAuthRequestId) return;

          profile = await getUserProfile(firebaseUser.uid);
          if (isDisposed || requestId !== activeAuthRequestId) return;
        }

        if (profile) {
          set({
            user: profile,
            isAuthenticated: true,
            isLoading: false,
            error: null,
          });
        } else {
          set({
            user: null,
            isAuthenticated: false,
            isLoading: false,
            error: 'Failed to initialize user profile',
          });
        }
      } catch (error) {
        if (isDisposed || requestId !== activeAuthRequestId) return;
        console.error('Auth initialization error:', error);
        set({
          user: null,
          isAuthenticated: false,
          error: 'Failed to load profile',
          isLoading: false,
        });
      }
    },
    // 2nd argument: error callback (placed AFTER the closing `}` above)
    (error) => {
      if (isDisposed) return;
      ++activeAuthRequestId;
      console.error('Auth listener error:', error);
      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        error: error.message,
      });
    }
  );

  return () => {
    isDisposed = true;
    unsubscribe();
  };
},

      signInWithGoogle: async () => {
        set({ isLoading: true, error: null });
        try {
          await signInWithGoogle();
          // onAuthStateChange will finish loading the profile and set isLoading: false
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : 'Google sign-in failed';
          set({ error: message, isLoading: false });
          throw error;
        }
      },

      signInWithEmail: async (email: string, password: string) => {
        set({ isLoading: true, error: null });
        try {
          await signInWithEmail(email, password);
          // onAuthStateChange will finish loading the profile and set isLoading: false
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : 'Email sign-in failed';
          set({ error: message, isLoading: false });
          throw error;
        }
      },

      registerWithEmail: async (email: string, password: string) => {
        set({ isLoading: true, error: null });
        try {
          await registerWithEmail(email, password);
          // onAuthStateChange will create/load the profile and set isLoading: false
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : 'Registration failed';
          set({ error: message, isLoading: false });
          throw error;
        }
      },

      signOut: async () => {
        set({ isLoading: true, error: null });
        try {
          await firebaseSignOut();
          ++activeAuthRequestId;
          set({ user: null, isAuthenticated: false, isLoading: false, error: null });
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : 'Sign out failed';
          set({ error: message, isLoading: false });
          throw error;
        }
      },

      completeOnboarding: async (fitnessProfile: FitnessProfile) => {
        const { user } = get();
        if (!user) throw new Error('No user logged in');

        set({ isLoading: true, error: null });
        try {
          await updateFitnessProfile(user.uid, fitnessProfile);
          set((state) =>
            state.user && state.user.uid === user.uid
              ? {
                  user: {
                    ...state.user,
                    fitnessProfile,
                    hasCompletedOnboarding: true,
                    updatedAt: new Date(),
                  },
                  isLoading: false,
                }
              : { isLoading: false }
          );
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : 'Failed to save profile';
          set({ error: message, isLoading: false });
          throw error;
        }
      },

      updateProfile: async (data: Partial<UserProfile>) => {
        const { user } = get();
        if (!user) throw new Error('No user logged in');

        // Prevent accidental overwrites of immutable identifiers/timestamps
        const safeData = { ...data };
        delete safeData.uid;
        delete safeData.createdAt;

        set({ isLoading: true, error: null });
        try {
          await updateUserProfileFirestore(user.uid, safeData);
          set((state) =>
            state.user && state.user.uid === user.uid
              ? {
                  user: {
                    ...state.user,
                    ...safeData,
                    uid: state.user.uid,
                    createdAt: state.user.createdAt,
                    updatedAt: new Date(),
                  },
                  isLoading: false,
                }
              : { isLoading: false }
          );
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : 'Failed to update profile';
          set({ error: message, isLoading: false });
          throw error;
        }
      },

      resetPassword: async (email: string) => {
        set({ isLoading: true, error: null });
        try {
          await resetPassword(email);
          set({ isLoading: false });
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : 'Password reset failed';
          set({ error: message, isLoading: false });
          throw error;
        }
      },

      clearError: () => set({ error: null }),

      setLoading: (loading: boolean) => set({ isLoading: loading }),

      waitForAuth: () => {
        return new Promise<UserProfile | null>((resolve) => {
          const state = get();
          if (!state.isLoading && state.isAuthenticated && state.user) {
            resolve(state.user);
            return;
          }

          const unsubscribe = useAuthStore.subscribe((newState) => {
            if (!newState.isLoading && newState.isAuthenticated && newState.user) {
              unsubscribe();
              resolve(newState.user);
            }
          });
        });
      },
    }),
    {
      name: 'sahiform-auth',
      // Note: JSON serialization turns Date fields (createdAt, updatedAt) into strings on reload
      // Only persist user profile data, NOT isAuthenticated - that must come from Firebase auth state
      partialize: (state) => ({
        user: state.user,
      }),
    }
  )
);