import { useRef, useEffect, useCallback, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { getExerciseById } from '@/data/exercises';
import { useCamera } from '@/hooks/useCamera';
import { usePoseDetection } from '@/hooks/usePoseDetection';
import { useExerciseSession } from '@/hooks/useExerciseSession';
import { useSettingsStore } from '@/stores/settingsStore';
import { useSessionStore } from '@/stores/sessionStore';
import { FPSCounter } from '@/components/common/FPSCounter';
import { FormScoreBar } from '@/components/common/FormScoreBar';
import { RepDots } from '@/components/common/RepDots';
import { MetricsPanel } from '@/components/session/MetricsPanel';
import { SessionControls } from '@/components/session/SessionControls';
import { FormVisualFeedback } from '@/components/session/FormVisualFeedback';
import { VoiceCoach } from '@/components/session/VoiceCoach';
import { CameraOverlay } from '@/components/session/CameraOverlay';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { Activity, ArrowLeft, Brain, Camera, CameraOff, Eye, EyeOff, Mic, MicOff, SwitchCamera, X, Maximize2, Minimize2 } from 'lucide-react';
import { playRepBeep } from '@/lib/utils/audio';
import { useVoiceCoaching } from '@/hooks/useVoiceCoaching';
import { useAICoaching } from '@/hooks/useAICoaching';
import { cn } from '@/lib/utils/cn';

export function SessionPage() {
  const { exerciseId } = useParams<{ exerciseId: string }>();
  const navigate = useNavigate();
  const exercise = exerciseId ? getExerciseById(exerciseId) : undefined;

  const cameraDeviceId = useSettingsStore((s) => s.cameraDeviceId);
  const showAngles = useSettingsStore((s) => s.showAngles);
  const setShowAngles = useSettingsStore((s) => s.setShowAngles);
  const voiceCoaching = useSettingsStore((s) => s.voiceCoaching);
  const setVoiceCoaching = useSettingsStore((s) => s.setVoiceCoaching);
  const aiCoaching = useSettingsStore((s) => s.aiCoaching);
  const setAICoaching = useSettingsStore((s) => s.setAICoaching);

  const {
    videoRef,
    status: cameraStatus,
    error: cameraError,
    startCamera,
    stopCamera,
    facingMode,
    switchFacingMode,
  } = useCamera(cameraDeviceId);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const { landmarksRef, jointAnglesRef } = usePoseDetection({
    videoRef,
    canvasRef,
    enabled: cameraStatus === 'active',
    exerciseId,
  });

  const { handleStart, handleEnd, handleReset } = useExerciseSession({
    exercise: exercise ?? null,
    landmarksRef,
    jointAnglesRef,
  });

  // Reset session when exercise changes (e.g., navigating from bicep-curl to squat)
  const resetSession = useSessionStore((s) => s.resetSession);
  useEffect(() => {
    if (exerciseId) {
      resetSession();
    }
  }, [exerciseId, resetSession]);

  // AI Coaching
  const aiCoachingEnabled = useSettingsStore((s) => s.aiCoaching);
  useAICoaching({
    exercise: exercise ?? null,
    jointAnglesRef,
    enabled: aiCoachingEnabled,
    intervalMs: 8000,
  });

  // Voice coaching
  useVoiceCoaching();

  // Audio beep on new rep
  const repCount = useSessionStore((s) => s.repCount);
  const prevRepCountRef = useRef(0);

  useEffect(() => {
    if (repCount > prevRepCountRef.current && prevRepCountRef.current > 0) {
      playRepBeep();
    }
    prevRepCountRef.current = repCount;
  }, [repCount]);

  // Auto-start camera
  useEffect(() => {
    startCamera();
  }, [startCamera]);

  // Elapsed timer
  const sessionStatus = useSessionStore((s) => s.status);
  const startTime = useSessionStore((s) => s.startTime);
  const setElapsed = useSessionStore((s) => s.setElapsed);

  useEffect(() => {
    if (sessionStatus !== 'active' || !startTime) return;

    const interval = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);

    return () => clearInterval(interval);
  }, [sessionStatus, startTime, setElapsed]);

  const handleReview = useCallback(() => {
    if (exerciseId) navigate(`/review/${exerciseId}`);
  }, [navigate, exerciseId]);

  const handleToggleCamera = useCallback(async () => {
    if (cameraStatus === 'active') {
      stopCamera();
    } else {
      await startCamera();
    }
  }, [cameraStatus, stopCamera, startCamera]);

  const handleSwitchCamera = useCallback(async () => {
    await switchFacingMode();
  }, [switchFacingMode]);

  const handleToggleVoice = useCallback(() => {
    setVoiceCoaching(!voiceCoaching);
  }, [voiceCoaching, setVoiceCoaching]);

  const handleToggleAICoaching = useCallback(() => {
    setAICoaching(!aiCoaching);
  }, [aiCoaching, setAICoaching]);

  // Panel visibility state
  const [showPanel, setShowPanel] = useState(true);

  if (!exercise) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 bg-background">
        <p className="text-muted-foreground">Exercise not found.</p>
        <Button onClick={() => navigate('/')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to exercises
        </Button>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-background text-foreground">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-border px-4 py-2 sm:py-3" id="session-header">
        <div className="flex items-center gap-2 sm:gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/')} className="btn-icon-sm">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-primary/10">
              <Activity className="h-5 w-5 text-primary" />
            </div>
            <span className="font-display text-lg font-bold">FitAI</span>
          </div>
          <Separator orientation="vertical" className="h-6 hidden sm:block" />
          <span className="hidden sm:block text-body font-medium">{exercise.name}</span>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant={showAngles ? 'secondary' : 'ghost'}
            size="icon"
            className="btn-icon"
            onClick={() => setShowAngles(!showAngles)}
            title={showAngles ? 'Hide angles' : 'Show angles'}
          >
            {showAngles ? <Eye className="h-5 w-5" /> : <EyeOff className="h-5 w-5" />}
          </Button>
          <Button
            variant={voiceCoaching ? 'secondary' : 'ghost'}
            size="icon"
            className="btn-icon"
            onClick={handleToggleVoice}
            title={voiceCoaching ? 'Disable voice coaching' : 'Enable voice coaching'}
          >
            {voiceCoaching ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
          </Button>
          <Button
            variant={aiCoaching ? 'secondary' : 'ghost'}
            size="icon"
            className="btn-icon"
            onClick={handleToggleAICoaching}
            title={aiCoaching ? 'Disable AI coaching' : 'Enable AI coaching'}
          >
            <Brain className="h-5 w-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="btn-icon"
            onClick={handleSwitchCamera}
            disabled={cameraStatus === 'requesting'}
            title={facingMode === 'user' ? 'Switch to rear camera' : 'Switch to front camera'}
            aria-label={facingMode === 'user' ? 'Switch to rear camera' : 'Switch to front camera'}
          >
            <SwitchCamera className="h-5 w-5" />
          </Button>
          <Button
            variant={cameraStatus === 'active' ? 'secondary' : 'ghost'}
            size="icon"
            className="btn-icon"
            onClick={handleToggleCamera}
            title={cameraStatus === 'active' ? 'Stop camera' : 'Start camera'}
          >
            {cameraStatus === 'active' ? <Camera className="h-5 w-5" /> : <CameraOff className="h-5 w-5" />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="btn-icon"
            onClick={() => setShowPanel(!showPanel)}
            title={showPanel ? 'Hide panel' : 'Show panel'}
          >
            {showPanel ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
          </Button>
        </div>
      </header>

      {/* Main — split layout */}
      <main className="flex min-h-0 flex-1 relative">
        {/* Camera — Full width on mobile, 70% on desktop */}
        <div className="relative flex w-full lg:w-[70%] items-center justify-center bg-black lg:min-h-0">
          <video
            ref={videoRef}
            className={cn('h-full w-full object-cover', facingMode === 'user' && '-scale-x-100')}
            playsInline
            muted
          />
          <canvas
            ref={canvasRef}
            className={cn('pointer-events-none absolute inset-0 h-full w-full', facingMode === 'user' && '-scale-x-100')}
          />

          {/* FPS overlay */}
          <div className="absolute top-4 left-4 glass px-3 py-1.5 rounded-xl">
            <FPSCounter />
          </div>

          {/* Exercise indicator */}
          <div className="absolute top-4 right-4 glass px-3 py-1.5 rounded-xl text-caption font-medium">
            {exercise.name}
          </div>

          {/* Wrong exercise camera overlay */}
          <CameraOverlay />

          {/* Camera status overlays */}
          <AnimatePresence mode="wait">
            {cameraStatus === 'idle' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 flex flex-col items-center justify-center bg-black/60"
              >
                <Camera className="mb-4 h-12 w-12 text-muted-foreground" />
                <p className="mb-4 text-white text-body">Camera is not active</p>
                <Button onClick={startCamera} className="btn-primary">
                  Start Camera
                </Button>
              </motion.div>
            )}

            {cameraStatus === 'requesting' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="absolute inset-0 flex flex-col items-center justify-center bg-black/60"
              >
                <div className="mb-4 h-8 w-8 animate-spin rounded-full border-2 border-white border-t-transparent" />
                <p className="text-white text-body">Requesting camera access...</p>
              </motion.div>
            )}

            {(cameraStatus === 'denied' || cameraStatus === 'error') && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 p-6"
              >
                <CameraOff className="mb-4 h-12 w-12 text-error" />
                <p className="mb-2 text-center text-white text-heading-md">
                  {cameraStatus === 'denied' ? 'Camera access denied' : 'Camera error'}
                </p>
                <p className="mb-4 text-center text-body-sm text-muted-foreground">{cameraError}</p>
                <Button onClick={startCamera} className="btn-primary">
                  Try Again
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Vertical separator - desktop only */}
        <Separator orientation="vertical" className="hidden lg:block" />

        {/* Side panel — desktop: 30%, mobile: bottom sheet */}
        <AnimatePresence mode="wait">
          {showPanel && (
            <>
              {/* Panel - Desktop sidebar / Mobile bottom sheet */}
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', damping: 30, stiffness: 300 }}
                className={cn(
                  'flex flex-col overflow-y-auto bg-background',
                  'lg:w-[30%] lg:flex lg:static lg:z-auto',
                  'fixed bottom-0 left-0 right-0 top-[56px] lg:top-auto z-50 lg:shadow-none shadow-2xl border-l border-border lg:border-l lg:border-border'
                )}
                style={{
                  maxHeight: 'calc(100vh - 56px)'
                }}
              >
                <div className="flex h-full flex-col">
                  {/* Panel header - mobile only */}
                  <div className="lg:hidden flex items-center justify-between p-4 border-b border-border sticky top-0 bg-background/95 backdrop-blur z-10">
                    <h3 className="font-display text-lg font-bold">Coaching</h3>
                    <Button variant="ghost" size="icon" onClick={() => setShowPanel(false)} className="btn-icon-sm">
                      <X className="h-5 w-5" />
                    </Button>
                  </div>

                  {/* Panel content */}
                  <div className="flex-1 flex flex-col overflow-y-auto p-4 lg:p-6 space-y-4">
                    <VoiceCoach enabled={voiceCoaching} />
                    <FormVisualFeedback />
                    <MetricsPanel />
                    <FormScoreBar />
                    <RepDots />
                    <div className="mt-auto border-t border-border pt-4 lg:mt-auto">
                      <SessionControls
                        onStart={handleStart}
                        onEnd={handleEnd}
                        onReset={handleReset}
                        onReview={handleReview}
                      />
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Backdrop - mobile only */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="lg:hidden fixed inset-0 bg-black/50 z-40"
                onClick={() => setShowPanel(false)}
              />
            </>
          )}

          {/* Mobile bottom sheet trigger - shows when panel is closed */}
          {!showPanel && (
            <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
              <motion.button
                onClick={() => setShowPanel(true)}
                className="w-full btn-primary-lg justify-center gap-2 border-t border-border bg-background"
                whileTap={{ scale: 0.98 }}
              >
                <Activity className="h-5 w-5" aria-hidden="true" />
                Show Coaching Panel
              </motion.button>
            </div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
