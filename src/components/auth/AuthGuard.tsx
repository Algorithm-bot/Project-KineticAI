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

  // Not authenticated - redirect to auth page (unless we're already on auth/onboarding)
  if (requireAuth && !isAuthenticated) {
    useEffect(() => {
      navigate('/auth', { replace: true, state: { from: location.pathname } });
    }, [navigate, location.pathname]);
    return null;
  }

  // Authenticated but needs onboarding - redirect to onboarding
  if (requireOnboarding && isAuthenticated && user && !user.hasCompletedOnboarding) {
    useEffect(() => {
      navigate('/onboarding', { replace: true });
    }, [navigate]);
    return null;
  }

  // All checks passed - render children
  return <>{children}</>;
}

// Public pages guard (for auth page - redirect if already authenticated)
export function PublicGuard({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated } = useAuth();
  const navigate = useNavigate();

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
    useEffect(() => {
      navigate('/', { replace: true });
    }, [navigate]);
    return null;
  }

  return <>{children}</>;
}

// Onboarding guard (for onboarding page - redirect if already completed or not authenticated)
export function OnboardingGuard({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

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

  if (!isAuthenticated) {
    useEffect(() => {
      navigate('/auth', { replace: true });
    }, [navigate]);
    return null;
  }

  if (user?.hasCompletedOnboarding) {
    useEffect(() => {
      navigate('/', { replace: true });
    }, [navigate]);
    return null;
  }

  return <>{children}</>;
}