import { useSessionStore } from '@/stores/sessionStore';
import { motion } from 'framer-motion';
import { getScoreColor } from '@/lib/utils/formatters';

/**
 * Animated colour gradient bar showing the current form score (0-100).
 * Uses design system colors for consistency.
 */
export function FormScoreBar() {
  const currentFormScore = useSessionStore((s) => s.currentFormScore);
  const status = useSessionStore((s) => s.status);

  if (status !== 'active') return null;

  const scoreColor = getScoreColor(currentFormScore);

  return (
    <div className="w-full">
      <div className="flex items-center justify-between text-caption text-muted-foreground mb-1">
        <span>Form Score</span>
        <span className="font-mono font-bold tabular-nums" style={{ color: scoreColor }}>
          {currentFormScore}/100
        </span>
      </div>
      <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: scoreColor }}
          initial={{ width: 0 }}
          animate={{ width: `${currentFormScore}%` }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
        />
      </div>
    </div>
  );
}