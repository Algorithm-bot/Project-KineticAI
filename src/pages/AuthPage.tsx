import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { Loader2, Mail, Lock, Eye, EyeOff, Activity, Sparkles } from 'lucide-react';
import { useAuth } from '@/context/AuthProvider';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthPage() {
  const navigate = useNavigate();
  const { signInWithGoogle, signInWithEmail, registerWithEmail, isLoading, error, clearError } =
    useAuth();

  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState('');
  const [loadingMethod, setLoadingMethod] = useState<'google' | 'email' | null>(null);

  const isBusy = isLoading || loadingMethod !== null;

  const handleGoogleSignIn = async () => {
    if (isBusy) return;
    setLocalError('');
    clearError();
    setLoadingMethod('google');

    try {
      await signInWithGoogle();
      await useAuthStore.getState().waitForAuth();
      navigate('/onboarding');
    } catch {
      // Handled by auth store
    } finally {
      setLoadingMethod(null);
    }
  };

  const handleEmailAuth = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isBusy) return;

    setLocalError('');
    clearError();

    const trimmedEmail = email.trim();

    if (!trimmedEmail || !password) {
      setLocalError('Please fill in all fields');
      return;
    }

    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setLocalError('Please enter a valid email address');
      return;
    }

    if (!isLogin && password.length < 6) {
      setLocalError('Password must be at least 6 characters');
      return;
    }

    setLoadingMethod('email');

    try {
      if (isLogin) {
        await signInWithEmail(trimmedEmail, password);
        navigate('/dashboard');
      } else {
        await registerWithEmail(trimmedEmail, password);
        navigate('/onboarding');
      }
    } catch {
      // Handled by auth store
    } finally {
      setLoadingMethod(null);
    }
  };

  const displayError = error || localError;

  return (
    <main className="min-h-screen bg-background flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        {/* Logo */}
        <div className="text-center mb-10">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.1, duration: 0.5, ease: [0.34, 1.56, 0.64, 1] }}
            className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 mb-4"
          >
            <Activity className="h-8 w-8 text-primary" aria-hidden="true" />
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.4 }}
            className="font-display text-3xl font-bold tracking-tight text-foreground"
          >
            KineticAI
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.4 }}
            className="mt-2 text-body text-muted-foreground"
          >
            {isLogin ? 'Welcome back' : 'Create your account'}
          </motion.p>
        </div>

        {/* Error Display */}
        {displayError && (
          <motion.div
            role="alert"
            aria-live="polite"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 p-4 rounded-xl bg-error/10 border border-error/20 text-error text-body-sm"
          >
            {displayError}
          </motion.div>
        )}

        {/* Card Container */}
        <Card className="space-y-6">
          <CardContent className="space-y-6 pt-6 pb-8">

            {/* Google Sign In */}
            <Button
              type="button"
              variant="secondary"
              className="w-full justify-center gap-3 py-3"
              onClick={handleGoogleSignIn}
              disabled={isBusy}
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="currentColor"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="currentColor"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="currentColor"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span>Continue with Google</span>
              {loadingMethod === 'google' && (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              )}
            </Button>

            {/* Divider */}
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-caption text-muted-foreground">
                <span className="bg-card px-2">or continue with email</span>
              </div>
            </div>

            {/* Email Form */}
            <form onSubmit={handleEmailAuth} noValidate className="space-y-4">
              <div>
                <Label htmlFor="email" className="text-body-sm">
                  Email
                </Label>
                <div className="relative mt-1.5">
                  <Mail
                    className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    disabled={isBusy}
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="pl-10"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="password" className="text-body-sm">
                  Password
                </Label>
                <div className="relative mt-1.5">
                  <Lock
                    className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    disabled={loadingMethod !== null}
                    autoComplete={isLogin ? 'current-password' : 'new-password'}
                    className="pl-10 pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    disabled={loadingMethod !== null}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground disabled:opacity-50"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                className="w-full py-3 gap-2"
                disabled={loadingMethod !== null}
              >
                {loadingMethod === 'email' ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                    <span>{isLogin ? 'Signing in...' : 'Creating account...'}</span>
                  </>
                ) : isLogin ? (
                  'Sign In'
                ) : (
                  'Create Account'
                )}
              </Button>
            </form>

            {/* Toggle */}
            <p className="text-center text-body-sm text-muted-foreground">
              {isLogin ? "Don't have an account?" : 'Already have an account?'}{' '}
              <button
                type="button"
                disabled={loadingMethod !== null}
                onClick={() => {
                  setIsLogin((prev) => !prev);
                  setLocalError('');
                  clearError();
                }}
                className="ml-1 text-primary font-medium hover:underline disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLogin ? 'Sign Up' : 'Sign In'}
              </button>
            </p>

            {/* Features hint */}
            <div className="pt-4 border-t border-border">
              <p className="text-center text-caption text-muted-foreground mb-3">
                By continuing, you agree to our Terms of Service and Privacy Policy
              </p>
              <div className="flex items-center justify-center gap-4">
                <FeatureHint icon={Sparkles} text="AI Coaching" />
                <FeatureHint icon={Activity} text="Pose Tracking" />
                <FeatureHint icon={Sparkles} text="Smart Plans" />
              </div>
            </div>

          </CardContent>
        </Card>
      </motion.div>
    </main>
  );
}

function FeatureHint({ icon: Icon, text }: { icon: React.ComponentType<{ className?: string }>; text: string }) {
  return (
    <div className="flex items-center gap-1.5 text-caption text-muted-foreground/80">
      <Icon className="h-3.5 w-3.5" />
      <span>{text}</span>
    </div>
  );
}