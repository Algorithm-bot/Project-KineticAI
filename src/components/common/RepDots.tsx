import { useSessionStore } from '@/stores/sessionStore';
import { motion } from 'framer-motion';
import { getScoreColor } from '@/lib/utils/formatters';
import { cn } from '@/lib/utils/cn';

/**
 * Row of coloured dots showing recent rep quality scores.
 * Uses design system colors for consistency.
 */
export function RepDots() {
  const repLog = useSessionStore((s) => s.repLog);

  if (repLog.length === 0) return null;

  // Show last 20 reps max
  const recent = repLog.slice(-20);

  return (
    <div className="flex flex-wrap items-center gap-1.5 px-4 py-2">
      {recent.map((rep, index) => (
        <motion.div
          key={rep.repNumber}
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: index * 0.05, duration: 0.2, ease: 'easeOut' }}
          className={cn(
            'h-2.5 w-2.5 rounded-full transition-colors',
            getScoreColor(rep.formScore).replace('text-', 'bg-')
          )}
          title={`Rep ${rep.repNumber}: ${rep.formScore}/100`}
        />
      ))}
    </div>
  );
}