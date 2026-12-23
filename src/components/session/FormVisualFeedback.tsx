import { motion, AnimatePresence } from 'framer-motion';
import { useSessionStore } from '@/stores/sessionStore';
import { getScoreColor } from '@/lib/utils/formatters';
import { cn } from '@/lib/utils/cn';
import React from 'react';

interface FormVisualFeedbackProps {
  className?: string;
  showScoreRing?: boolean;
  showCueBanner?: boolean;
  showRepFlash?: boolean;
}

const severityStyles = {
  critical: { bg: 'bg-error/15', border: 'border-error/30', text: 'text-error', icon: '⚠' },
  warning: { bg: 'bg-warning/15', border: 'border-warning/30', text: 'text-warning', icon: '⚡' },
  info: { bg: 'bg-info/15', border: 'border-info/30', text: 'text-info', icon: '💡' },
};

export function FormVisualFeedback({
  className = '',
  showScoreRing = true,
  showCueBanner = true,
  showRepFlash = true,
}: FormVisualFeedbackProps) {
  const currentFormScore = useSessionStore((s) => s.currentFormScore);
  const currentCue = useSessionStore((s) => s.currentCue);
  const repCount = useSessionStore((s) => s.repCount);
  const status = useSessionStore((s) => s.status);
  const avgFormScore = useSessionStore((s) => s.avgFormScore);
  const repLog = useSessionStore((s) => s.repLog);

  const prevRepCountRef = React.useRef(repCount);
  const repFlashRef = React.useRef(false);

  // Trigger rep completion flash
  React.useEffect(() => {
    if (showRepFlash && repCount > prevRepCountRef.current && repCount > 0) {
      prevRepCountRef.current = repCount;
      repFlashRef.current = true;
      setTimeout(() => {
        repFlashRef.current = false;
      }, 300);
    }
  }, [repCount, showRepFlash]);

  // Color based on form score
  const scoreColor = getScoreColor(currentFormScore);
  const isActive = status === 'active';

  if (!isActive && currentFormScore === 0 && !currentCue) {
    return null;
  }

  const circumference = 2 * Math.PI * 70;

  return (
    <div className={cn('flex flex-col items-center gap-4', className)}>
      {/* Score Ring - Large visual indicator */}
      {showScoreRing && isActive && (
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="relative"
          style={{ width: 'clamp(120px, 35vw, 160px)', height: 'clamp(120px, 35vw, 160px)' }}
        >
          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 160 160">
            {/* Background circle */}
            <circle
              cx="80"
              cy="80"
              r="70"
              fill="none"
              stroke="currentColor"
              strokeWidth="12"
              className="text-muted-foreground/10"
            />
            {/* Progress circle */}
            <motion.circle
              cx="80"
              cy="80"
              r="70"
              fill="none"
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - currentFormScore / 100)}
              style={{ stroke: scoreColor }}
              animate={{ strokeDashoffset: circumference * (1 - currentFormScore / 100) }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
            />
          </svg>

          {/* Center content */}
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <motion.span
              key={currentFormScore}
              className="font-display text-3xl sm:text-4xl font-bold tabular-nums"
              style={{ color: scoreColor }}
              animate={{ scale: [1, 1.1, 1] }}
              transition={{ duration: 0.3 }}
            >
              {currentFormScore}
            </motion.span>
            <span className="text-caption text-muted-foreground uppercase tracking-wide">Form Score</span>
          </div>

          {/* Rep flash overlay */}
          <AnimatePresence mode="wait">
            {repFlashRef.current && (
              <motion.div
                initial={{ scale: 0.5, opacity: 1 }}
                animate={{ scale: 1.5, opacity: 0 }}
                exit={{ scale: 2, opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="absolute inset-0 rounded-full"
                style={{
                  border: '4px solid',
                  borderColor: scoreColor,
                }}
              />
            )}
          </AnimatePresence>
        </motion.div>
      )}

      {/* Coaching Cue Banner */}
      {showCueBanner && currentCue && (
        <AnimatePresence mode="wait">
          <motion.div
            key={currentCue.timestamp}
            initial={{ y: -50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -50, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className={cn(
              'w-full max-w-md px-4 py-3 rounded-xl text-center text-body font-medium shadow-lg',
              severityStyles[currentCue.severity].bg,
              severityStyles[currentCue.severity].border,
              severityStyles[currentCue.severity].text
            )}
            role="alert"
            aria-live="polite"
          >
            <div className="flex items-center justify-center gap-2">
              <span className="text-lg">{severityStyles[currentCue.severity].icon}</span>
              <span>{currentCue.message}</span>
            </div>
          </motion.div>
        </AnimatePresence>
      )}

      {/* Rep Progress Indicator */}
      {(repCount > 0 || avgFormScore > 0) && (
        <div className="w-full max-w-md space-y-2">
          <div className="flex items-center justify-between text-caption text-muted-foreground">
            <span>Average Form</span>
            <span className="font-mono font-bold" style={{ color: getScoreColor(avgFormScore) }}>
              {avgFormScore}/100
            </span>
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <motion.div
              className="h-full rounded-full"
              style={{ backgroundColor: getScoreColor(avgFormScore) }}
              initial={{ width: 0 }}
              animate={{ width: `${avgFormScore}%` }}
              transition={{ duration: 0.8, ease: 'easeOut' }}
            />
          </div>

          {/* Recent rep scores mini-chart */}
          {repLog.length > 0 && (
            <div className="h-16 flex items-end justify-between gap-1">
              {repLog.slice(-8).map((rep, i) => (
                <motion.div
                  key={rep.repNumber}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: `${(rep.formScore / 100) * 100}%`, opacity: 1 }}
                  transition={{ delay: i * 0.1, duration: 0.3 }}
                  className="flex-1 rounded-t"
                  style={{
                    backgroundColor: getScoreColor(rep.formScore),
                    minHeight: '4px',
                  }}
                  title={`Rep ${rep.repNumber}: ${rep.formScore}`}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}