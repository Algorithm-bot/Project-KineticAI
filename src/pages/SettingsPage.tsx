import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, type TargetAndTransition, type Transition } from 'framer-motion';
import { useSettingsStore } from '@/stores/settingsStore';
import { useAuth } from '@/context/AuthProvider';
import { useHistoryStore } from '@/stores/historyStore';
import { useNutritionStore } from '@/stores/nutritionStore';
import { CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Activity, ArrowLeft, Monitor, Cpu, Gauge, LogOut, User, Shield, Trash2, AlertCircle, Sun, Moon, Download, Trash, Check } from 'lucide-react';
import type { ModelPreference } from '@/types/exercise';
import { format } from 'date-fns';
import { cn } from '@/lib/utils/cn';
import { AnimatedPage } from '@/components/layout/AnimatedPage';

const MODEL_OPTIONS: { value: ModelPreference; label: string; description: string }[] = [
  { value: 'lite', label: 'Lite', description: 'Fastest — best for compound movements (squat, push-up)' },
  { value: 'full', label: 'Full', description: 'Balanced — good for rehab and precision exercises' },
  { value: 'heavy', label: 'Heavy', description: 'Most accurate — best for slow movements and yoga' },
];

const THEME_OPTIONS = [
  { value: 'system' as const, label: 'System', description: 'Match your OS setting', icon: Monitor },
  { value: 'light' as const, label: 'Light', description: 'Always use light mode', icon: Sun },
  { value: 'dark' as const, label: 'Dark', description: 'Always use dark mode', icon: Moon },
];

export function SettingsPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const modelVariant = useSettingsStore((s) => s.modelVariant);
  const setModelVariant = useSettingsStore((s) => s.setModelVariant);
  const showAngles = useSettingsStore((s) => s.showAngles);
  const setShowAngles = useSettingsStore((s) => s.setShowAngles);
  const voiceCoaching = useSettingsStore((s) => s.voiceCoaching);
  const setVoiceCoaching = useSettingsStore((s) => s.setVoiceCoaching);
  const cameraDeviceId = useSettingsStore((s) => s.cameraDeviceId);
  const setCameraDeviceId = useSettingsStore((s) => s.setCameraDeviceId);
  const theme = useSettingsStore((s) => s.theme);
  const setTheme = useSettingsStore((s) => s.setTheme);

  const { sessionHistory, clearHistory } = useHistoryStore();
  const { meals, waterIntake, clearAll } = useNutritionStore();

  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    async function loadCameras() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        stream.getTracks().forEach((t) => t.stop());
        const devices = await navigator.mediaDevices.enumerateDevices();
        setCameras(devices.filter((d) => d.kind === 'videoinput'));
      } catch {
        // Camera access denied
      }
    }
    loadCameras();
  }, []);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOut();
      navigate('/auth');
    } catch {
      setIsSigningOut(false);
    }
  };

  const handleDeleteAccount = async () => {
    alert('Account deletion requires re-authentication. Please use Firebase Console or implement re-auth flow.');
    setShowDeleteConfirm(false);
  };

  const handleExportAllData = () => {
    setIsExporting(true);
    try {
      const now = new Date();
      const exportData = {
        version: '2.0.0',
        exportedAt: now.toISOString(),
        user: user ? {
          uid: user.uid,
          displayName: user.displayName,
          email: user.email,
          photoURL: user.photoURL,
          fitnessProfile: user.fitnessProfile,
        } : null,
        settings: {
          modelVariant,
          showAngles,
          voiceCoaching,
          theme,
        },
        workoutHistory: sessionHistory,
        nutritionData: {
          meals,
          waterIntake,
        },
      };

      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kineticai-backup-${format(now, 'yyyy-MM-dd')}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setIsExporting(false);
    }
  };

  const handleClearLocalData = () => {
    clearHistory();
    clearAll();
    useSettingsStore.getState().setModelVariant('lite');
    useSettingsStore.getState().setShowAngles(false);
    useSettingsStore.getState().setVoiceCoaching(false);
    useSettingsStore.getState().setCameraDeviceId(null);
    setShowClearConfirm(false);
  };

  return (
    <AnimatedPage showNav={false}>
      <header className="page-header">
        <div className="container-wide flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/')} className="btn-icon-sm">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="p-2 rounded-xl bg-primary/10">
            <Activity className="h-5 w-5 text-primary" />
          </div>
          <h1 className="text-display-sm text-foreground">Settings</h1>
        </div>
      </header>

      <main className="page-content">
        <div className="container-narrow space-y-6">
          {/* User Profile Header */}
          {user && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="card border-primary/20 bg-primary/5"
            >
              <CardContent className="pt-6">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                    {user.photoURL ? (
                      <img src={user.photoURL} alt={user.displayName} className="w-16 h-16 rounded-2xl" />
                    ) : (
                      <Activity className="h-8 w-8 text-primary" />
                    )}
                  </div>
                  <div className="flex-1">
                    <h2 className="text-heading-lg text-foreground">{user.displayName}</h2>
                    <p className="text-body-sm text-muted-foreground">{user.email}</p>
                    {user.fitnessProfile && (
                      <p className="text-caption text-muted-foreground mt-1">
                        Goal: {user.fitnessProfile.goal} · Level: {user.fitnessProfile.level} · {user.fitnessProfile.daysPerWeek} days/week
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </motion.div>
          )}

          {/* Appearance */}
          <SettingsCard
            title="Appearance"
            icon={Sun}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Select value={theme} onValueChange={(v) => setTheme(v as 'light' | 'dark' | 'system')}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select theme" />
              </SelectTrigger>
              <SelectContent>
                {THEME_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    <div className="flex items-center gap-3">
                      <opt.icon className="h-4 w-4" />
                      <div className="flex flex-col">
                        <span className="font-medium">{opt.label}</span>
                        <span className="text-caption text-muted-foreground">{opt.description}</span>
                      </div>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingsCard>

          {/* Model Variant */}
          <SettingsCard
            title="Pose Model"
            icon={Cpu}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.06 }}
          >
            <div className="space-y-2">
              {MODEL_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setModelVariant(opt.value)}
                  className={cn(
                    'flex w-full items-center justify-between rounded-xl p-4 text-left transition-all duration-150',
                    modelVariant === opt.value
                      ? 'bg-primary/5 border-primary/20 border'
                      : 'border-border hover:border-border-strong hover:bg-muted/50'
                  )}
                >
                  <div>
                    <p className="font-medium text-foreground">{opt.label}</p>
                    <p className="text-caption text-muted-foreground mt-0.5">{opt.description}</p>
                  </div>
                  {modelVariant === opt.value && (
                    <div className="flex items-center gap-2 text-primary">
                      <Check className="h-4 w-4" />
                      <Badge variant="default" className="text-caption">Active</Badge>
                    </div>
                  )}
                </button>
              ))}
            </div>
          </SettingsCard>

          {/* Camera Selection */}
          {cameras.length > 0 && (
            <SettingsCard
              title="Camera"
              icon={Monitor}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12 }}
            >
              <div className="space-y-2">
                {cameras.map((cam) => (
                  <button
                    key={cam.deviceId}
                    onClick={() => setCameraDeviceId(cam.deviceId)}
                    className={cn(
                      'flex w-full items-center justify-between rounded-xl p-4 text-left transition-all duration-150',
                      cameraDeviceId === cam.deviceId
                        ? 'bg-primary/5 border-primary/20 border'
                        : 'border-border hover:border-border-strong hover:bg-muted/50'
                    )}
                  >
                    <span className="text-body-sm text-foreground">{cam.label || `Camera ${cam.deviceId.slice(0, 8)}`}</span>
                    {cameraDeviceId === cam.deviceId && (
                      <Badge variant="default" className="text-caption">Active</Badge>
                    )}
                  </button>
                ))}
                <button
                  onClick={() => setCameraDeviceId(null)}
                  className={cn(
                    'flex w-full items-center justify-between rounded-xl p-4 text-left transition-all duration-150',
                    cameraDeviceId === null
                      ? 'bg-primary/5 border-primary/20 border'
                      : 'border-border hover:border-border-strong hover:bg-muted/50'
                  )}
                >
                  <span className="text-body-sm text-foreground">Auto (default)</span>
                  {cameraDeviceId === null && <Badge variant="default" className="text-caption">Active</Badge>}
                </button>
              </div>
            </SettingsCard>
          )}

          {/* Display & Voice */}
          <SettingsCard
            title="Display & Voice"
            icon={Gauge}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.18 }}
          >
            <div className="space-y-4">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-body-sm text-foreground">Show angle labels on skeleton</span>
                <input
                  type="checkbox"
                  checked={showAngles}
                  onChange={(e) => setShowAngles(e.target.checked)}
                  className="h-5 w-5 rounded border-border accent-primary focus-visible-ring"
                />
              </label>
              <Separator />
              <label className="flex items-start justify-between gap-4 cursor-pointer">
                <div className="flex-1">
                  <span className="text-body-sm text-foreground">Voice coaching</span>
                  <p className="text-caption text-muted-foreground mt-0.5">Speak coaching cues aloud via Web Speech API</p>
                </div>
                <input
                  type="checkbox"
                  checked={voiceCoaching}
                  onChange={(e) => setVoiceCoaching(e.target.checked)}
                  className="h-5 w-5 rounded border-border accent-primary focus-visible-ring flex-shrink-0 mt-1"
                />
              </label>
            </div>
          </SettingsCard>

          {/* Account */}
          <SettingsCard
            title="Account"
            icon={Shield}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.24 }}
          >
            <div className="space-y-4">
              <Button
                variant="secondary"
                className="w-full justify-start gap-3"
                onClick={handleSignOut}
                disabled={isSigningOut}
              >
                <LogOut className="h-5 w-5" />
                <div className="text-left">
                  <p className="font-medium text-foreground">Sign Out</p>
                  <p className="text-caption text-muted-foreground">Sign out of your account</p>
                </div>
                {isSigningOut && <span className="ml-auto animate-spin rounded-full h-4 w-4 border-2 border-current border-t-transparent" />}
              </Button>

              <Separator />

              <Button
                variant="destructive"
                className="w-full justify-start gap-3"
                onClick={() => setShowDeleteConfirm(true)}
              >
                <Trash2 className="h-5 w-5" />
                <div className="text-left">
                  <p className="font-medium text-foreground">Delete Account</p>
                  <p className="text-caption text-muted-foreground">Permanently delete your account and all data</p>
                </div>
              </Button>
            </div>
          </SettingsCard>

          {/* Data & Privacy */}
          <SettingsCard
            title="Data & Privacy"
            icon={User}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <div className="space-y-3">
              <p className="text-body-sm text-muted-foreground">
                All your workout data, form scores, and preferences are stored locally on your device.
                When signed in, data syncs to Firebase for backup and cross-device access.
              </p>
              <Button
                variant="secondary"
                className="w-full justify-start gap-2"
                onClick={handleExportAllData}
                disabled={isExporting}
              >
                <Download className="h-5 w-5" />
                <span>{isExporting ? 'Exporting...' : 'Export All Data (JSON)'}</span>
              </Button>
              <Button
                variant="secondary"
                className="w-full justify-start gap-2"
                onClick={() => setShowClearConfirm(true)}
              >
                <Trash className="h-5 w-5" />
                <span>Clear Local Data</span>
              </Button>
            </div>
          </SettingsCard>
        </div>
      </main>

      {/* Delete Account Confirmation Modal */}
      {showDeleteConfirm && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="w-full max-w-md card p-6"
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-2xl bg-accent-coral/10 flex items-center justify-center">
                <AlertCircle className="h-5 w-5 text-accent-coral" />
              </div>
              <h3 className="text-heading-lg text-foreground">Delete Account</h3>
            </div>
            <p className="text-body-sm text-muted-foreground mb-6">
              This will permanently delete your account, all workout history, settings, and synced data.
              This action cannot be undone.
            </p>
            <div className="flex gap-3">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => setShowDeleteConfirm(false)}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                className="flex-1"
                onClick={handleDeleteAccount}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete Permanently
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}

      {/* Clear Local Data Confirmation Modal */}
      {showClearConfirm && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="w-full max-w-md card p-6"
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-2xl bg-accent-amber/10 flex items-center justify-center">
                <Trash2 className="h-5 w-5 text-accent-amber" />
              </div>
              <h3 className="text-heading-lg text-foreground">Clear Local Data</h3>
            </div>
            <p className="text-body-sm text-muted-foreground mb-6">
              This will clear all locally stored workout history, nutrition data, and app settings.
              Your Firebase-synced data will remain if you're signed in.
              This action cannot be undone.
            </p>
            <div className="flex gap-3">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => setShowClearConfirm(false)}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                className="flex-1"
                onClick={handleClearLocalData}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Clear All Data
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatedPage>
  );
}

interface SettingsCardProps {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  initial?: TargetAndTransition | false;
  animate?: TargetAndTransition | false;
  transition?: Transition;
}

function SettingsCard({ title, icon: Icon, children, initial, animate, transition }: SettingsCardProps) {
  return (
    <motion.div
      initial={initial}
      animate={animate}
      transition={transition}
      className="card"
    >
      <div className="flex items-center gap-2 mb-4">
        <div className="p-2 rounded-xl bg-primary/10">
          <Icon className="h-5 w-5 text-primary" />
        </div>
        <h3 className="section-title">{title}</h3>
      </div>
      {children}
    </motion.div>
  );
}