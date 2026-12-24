import { useSessionStore } from '@/stores/sessionStore';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils/cn';

/**
 * Displays the current rep count as a floating element in the camera view.
 * Positioned in the top-right corner of the camera container.
 */
export function RepCounterDisplay() {
  const repCount = useSessionStore((s) => s.repCount);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className={cn(
        'absolute top-4 right-4 z-10 flex items-center gap-1',
        'text-2xl font-bold text-white shadow-md backdrop-blur-sm bg-black/50 rounded-lg p-1'
      )}
      aria-label={`Rep count: ${repCount}`}
    >
      {repCount > 0 && (
        <span className="text-4xl">Rep {repCount}</span>
      )}
    </motion.div>
  );
}