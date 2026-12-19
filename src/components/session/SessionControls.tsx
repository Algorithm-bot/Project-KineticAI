import { useSessionStore } from '@/stores/sessionStore';
import { Play, Pause, Square, RotateCcw, ClipboardList } from 'lucide-react';
import { motion } from 'framer-motion';

interface SessionControlsProps {
  onStart: () => void;
  onEnd: () => void;
  onReset: () => void;
  onReview?: () => void;
}

export function SessionControls({ onStart, onEnd, onReset, onReview }: SessionControlsProps) {
  const status = useSessionStore((s) => s.status);
  const pauseSession = useSessionStore((s) => s.pauseSession);
  const resumeSession = useSessionStore((s) => s.resumeSession);

  return (
    <div className="flex items-center justify-center gap-3 p-4">
      {status === 'idle' && (
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={onStart}
          className="btn-primary-lg min-w-[140px] py-4 gap-3"
        >
          <Play className="h-6 w-6" />
          <span className="text-base font-medium">Start Session</span>
        </motion.button>
      )}

      {status === 'active' && (
        <>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={pauseSession}
            className="btn-secondary-lg min-w-[120px] py-4 gap-3"
          >
            <Pause className="h-6 w-6" />
            <span className="text-base font-medium">Pause</span>
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={onEnd}
            className="btn-destructive-lg min-w-[120px] py-4 gap-3"
          >
            <Square className="h-6 w-6" />
            <span className="text-base font-medium">End</span>
          </motion.button>
        </>
      )}

      {status === 'paused' && (
        <>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={resumeSession}
            className="btn-primary-lg min-w-[120px] py-4 gap-3"
          >
            <Play className="h-6 w-6" />
            <span className="text-base font-medium">Resume</span>
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={onEnd}
            className="btn-destructive-lg min-w-[120px] py-4 gap-3"
          >
            <Square className="h-6 w-6" />
            <span className="text-base font-medium">End</span>
          </motion.button>
        </>
      )}

      {status === 'completed' && (
        <>
          {onReview && (
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={onReview}
              className="btn-primary-lg min-w-[160px] py-4 gap-3"
            >
              <ClipboardList className="h-6 w-6" />
              <span className="text-base font-medium">Review Session</span>
            </motion.button>
          )}
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={onReset}
            className="btn-secondary-lg min-w-[140px] py-4 gap-3"
          >
            <RotateCcw className="h-6 w-6" />
            <span className="text-base font-medium">New Session</span>
          </motion.button>
        </>
      )}
    </div>
  );
}