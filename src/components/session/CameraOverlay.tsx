import { motion, AnimatePresence } from 'framer-motion';
import { useSessionStore } from '@/stores/sessionStore';
import { cn } from '@/lib/utils/cn';

interface CameraOverlayProps {
  className?: string;
}

export function CameraOverlay({ className = '' }: CameraOverlayProps) {
  const currentCue = useSessionStore((s) => s.currentCue);
  const status = useSessionStore((s) => s.status);

  // Only show for exercise-mismatch cues
  const isMismatchCue = currentCue?.jointName === 'exercise-mismatch';

  if (!isMismatchCue || status !== 'active') {
    return null;
  }

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={currentCue.timestamp}
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        className={cn(
          'absolute inset-0 flex flex-col items-center justify-center pointer-events-none',
          'bg-gradient-to-b from-error/20 via-transparent to-error/20',
          className
        )}
        role="alert"
        aria-live="assertive"
      >
        {/* Pulsing border */}
        <motion.div
          className="absolute inset-0 border-4 rounded-[inherit] pointer-events-none"
          style={{ borderColor: 'var(--color-error)' }}
          animate={{ borderWidth: [4, 8, 4], opacity: [0.6, 0.3, 0.6] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Center warning card */}
        <motion.div
          initial={{ y: 50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -50, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 25, delay: 0.1 }}
          className="w-full max-w-md mx-4 px-6 py-5 rounded-2xl text-center"
          style={{
            background: 'linear-gradient(135deg, var(--color-error)/95 0%, var(--color-error)/85 100%)',
            border: '1px solid var(--color-error)',
            boxShadow: '0 20px 40px -10px var(--color-error)/40, 0 0 0 1px var(--color-error)/20 inset',
            backdropFilter: 'blur(20px)',
          }}
        >
          <div className="flex flex-col items-center gap-3">
            {/* Warning icon with pulse */}
            <motion.span
              animate={{ scale: [1, 1.15, 1] }}
              transition={{ duration: 1, repeat: Infinity, ease: 'easeInOut' }}
              className="text-5xl"
              aria-hidden="true"
            >
              ⚠️
            </motion.span>

            {/* Main message */}
            <motion.p
              key={currentCue.message}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-white text-body-lg font-semibold leading-relaxed"
            >
              {currentCue.message.replace('⚠️ ', '')}
            </motion.p>

            {/* Subtle hint */}
            <p className="text-white/70 text-caption uppercase tracking-wider">
              Correct your form to continue
            </p>
          </div>
        </motion.div>

        {/* Bottom indicator bar */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="absolute bottom-16 left-1/2 -translate-x-1/2 flex items-center gap-2 px-4 py-2 rounded-full"
          style={{
            background: 'rgba(0, 0, 0, 0.7)',
            border: '1px solid var(--color-error)/50',
            backdropFilter: 'blur(10px)',
          }}
        >
          <motion.span
            animate={{ opacity: [1, 0.4, 1] }}
            transition={{ duration: 1, repeat: Infinity }}
            className="text-white/90 text-caption font-medium"
          >
            WRONG EXERCISE DETECTED
          </motion.span>
          <motion.div
            animate={{ width: [0, 100, 0] }}
            transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
            className="h-1 w-24 bg-error rounded-full"
          />
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}