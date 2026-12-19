import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useAuthStore } from '@/stores/authStore';
import type { AuthState, FitnessProfile, UserProfile } from '@/types/user';

interface AuthContextValue {
  user: AuthState['user'];
  isLoading: boolean;
  isAuthenticated: boolean;
  error: string | null;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  completeOnboarding: (profile: FitnessProfile) => Promise<void>;
  updateProfile: (data: Partial<UserProfile>) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const user = useAuthStore((state) => state.user);
  const isLoading = useAuthStore((state) => state.isLoading);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const error = useAuthStore((state) => state.error);
  const initialize = useAuthStore((state) => state.initialize);
  const signInWithGoogle = useAuthStore((state) => state.signInWithGoogle);
  const signInWithEmail = useAuthStore((state) => state.signInWithEmail);
  const registerWithEmail = useAuthStore((state) => state.registerWithEmail);
  const signOut = useAuthStore((state) => state.signOut);
  const completeOnboarding = useAuthStore((state) => state.completeOnboarding);
  const updateProfile = useAuthStore((state) => state.updateProfile);
  const resetPassword = useAuthStore((state) => state.resetPassword);
  const clearError = useAuthStore((state) => state.clearError);

  useEffect(() => {
    // Ensure initialize() returns a synchronous cleanup function (or undefined), not a Promise
    const unsubscribe = initialize();
    return unsubscribe;
  }, [initialize]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated,
      error,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      signOut,
      completeOnboarding,
      updateProfile,
      resetPassword,
      clearError,
    }),
    [
      user,
      isLoading,
      isAuthenticated,
      error,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      signOut,
      completeOnboarding,
      updateProfile,
      resetPassword,
      clearError,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

// Convenience hooks for specific auth data (note: these bypass AuthProvider's guard)
export function useUser(): AuthState['user'] {
  return useAuthStore((state) => state.user);
}

export function useIsAuthenticated(): boolean {
  return useAuthStore((state) => state.isAuthenticated);
}

export function useIsLoading(): boolean {
  return useAuthStore((state) => state.isLoading);
}

export function useAuthError(): string | null {
  return useAuthStore((state) => state.error);
}