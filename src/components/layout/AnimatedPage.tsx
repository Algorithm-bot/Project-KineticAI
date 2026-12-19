import { motion, AnimatePresence } from 'framer-motion';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils/cn';
import { BottomNav } from './BottomNav';

interface AnimatedPageProps {
  children: ReactNode;
  className?: string;
  showNav?: boolean;
}

export function AnimatedPage({ children, className = '', showNav = true }: AnimatedPageProps) {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={window.location.pathname}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.25, ease: [0.25, 0.46, 0.45, 0.94] }}
        className={cn('min-h-screen bg-background flex flex-col', className)}
      >
        {children}
        {showNav && <BottomNav />}
      </motion.div>
    </AnimatePresence>
  );
}