import { useEffect, type ReactNode } from 'react';
import { useAuth } from '@/context/AuthProvider';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Activity, Loader2 } from 'lucide-react';

interface AuthGuardProps {
  children: ReactNode;
  requireAuth?: boolean;
  requireOnboarding?: boolean;
}

export function AuthGuard({
  children,
  requireAuth = true,
  requireOnboarding = true,
}: AuthGuardProps) {
  const { isLoading, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Navigation effects - always called, logic inside
  useEffect(() => {
    if (isLoading) return;
    if (requireAuth && !isAuthenticated) {
      navigate('/auth', { replace: true, state: { from: location.pathname } });
    }
  }, [isLoading, isAuthenticated, requireAuth, navigate, location.pathname]);

  useEffect(() => {
    if (isLoading) return;
    if (requireOnboarding && isAuthenticated && user && !user.hasCompletedOnboarding) {
      navigate('/onboarding', { replace: true });
    }
  }, [isLoading, isAuthenticated, user, requireOnboarding, navigate]);

  // Show loading screen while auth initializes
  if (isLoading) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="min-h-screen bg-background flex flex-col items-center justify-center gap-6 p-4"
        role="status"
        aria-label="Loading your profile"
      >
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          className="p-4 rounded-2xl bg-primary/10"
        >
          <Activity className="h-10 w-10 text-primary" aria-hidden="true" />
        </motion.div>
        <div className="flex items-center gap-3">
          <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
          <span className="text-body font-medium text-foreground">Loading...</span>
        </div>
        <p className="text-caption text-muted-foreground">Restoring your session</p>
      </motion.div>
    );
  }

  // Not authenticated - show nothing (redirect handled by effect)
  if (requireAuth && !isAuthenticated) {
    return null;
  }

  // Authenticated but needs onboarding - show nothing (redirect handled by effect)
  if (requireOnboarding && isAuthenticated && user && !user.hasCompletedOnboarding) {
    return null;
  }

  // All checks passed - render children
  return <>{children}</>;
}

// Public pages guard (for auth page - redirect if already authenticated)
export function PublicGuard({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isLoading) return;
    if (isAuthenticated) {
      navigate('/', { replace: true });
    }
  }, [isLoading, isAuthenticated, navigate]);

  if (isLoading) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="min-h-screen bg-background flex flex-col items-center justify-center gap-6 p-4"
      >
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          className="p-4 rounded-2xl bg-primary/10"
        >
          <Activity className="h-10 w-10 text-primary" aria-hidden="true" />
        </motion.div>
        <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
      </motion.div>
    );
  }

  if (isAuthenticated) {
    return null;
  }

  return <>{children}</>;
}

// Onboarding guard (for onboarding page - redirect if already completed or not authenticated)
export function OnboardingGuard({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      navigate('/auth', { replace: true });
    }
  }, [isLoading, isAuthenticated, navigate]);

  useEffect(() => {
    if (isLoading) return;
    if (user?.hasCompletedOnboarding) {
      navigate('/', { replace: true });
    }
  }, [isLoading, user, navigate]);

  if (isLoading) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="min-h-screen bg-background flex flex-col items-center justify-center gap-6 p-4"
      >
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          className="p-4 rounded-2xl bg-primary/10"
        >
          <Activity className="h-10 w-10 text-primary" aria-hidden="true" />
        </motion.div>
        <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
      </motion.div>
    );
  }

  if (!isAuthenticated || user?.hasCompletedOnboarding) {
    return null;
  }

  return <>{children}</>;
}