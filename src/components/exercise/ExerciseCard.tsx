import { motion } from 'framer-motion';
import type { ExerciseConfig } from '@/types/exercise';
import { Dumbbell, Heart, Sparkles, ArrowRight } from 'lucide-react';

interface ExerciseCardProps {
  exercise: ExerciseConfig;
  onSelect: (exercise: ExerciseConfig) => void;
}

const categoryConfig = {
  'lower-body-strength': {
    icon: Dumbbell,
    label: 'Lower Body',
    gradient: 'from-[var(--color-light-green)/10] via-transparent to-transparent',
    accentColor: 'text-[var(--color-light-green)]',
    hoverBorder: 'group-hover:border-[var(--color-light-green)]/30',
    dotColor: 'bg-[var(--color-light-green)]',
  },
  'upper-body-strength': {
    icon: Dumbbell,
    label: 'Upper Body',
    gradient: 'from-[var(--color-light-green-bright)/10] via-transparent to-transparent',
    accentColor: 'text-[var(--color-light-green-bright)]',
    hoverBorder: 'group-hover:border-[var(--color-light-green-bright)]/30',
    dotColor: 'bg-[var(--color-light-green-bright)]',
  },
  'physio-rehab': {
    icon: Heart,
    label: 'Physio Rehab',
    gradient: 'from-[var(--color-white)/8] via-transparent to-transparent',
    accentColor: 'text-[var(--color-white)]',
    hoverBorder: 'group-hover:border-[var(--color-white)]/20',
    dotColor: 'bg-[var(--color-white)]',
  },
  'core-stability': {
    icon: Sparkles,
    label: 'Core',
    gradient: 'from-[var(--color-light-green-dark)/10] via-transparent to-transparent',
    accentColor: 'text-[var(--color-light-green-dark)]',
    hoverBorder: 'group-hover:border-[var(--color-light-green-dark)]/30',
    dotColor: 'bg-[var(--color-light-green-dark)]',
  },
  'yoga-mobility': {
    icon: Sparkles,
    label: 'Yoga',
    gradient: 'from-[var(--color-off-white)/8] via-transparent to-transparent',
    accentColor: 'text-[var(--color-off-white)]',
    hoverBorder: 'group-hover:border-[var(--color-off-white)]/20',
    dotColor: 'bg-[var(--color-off-white)]',
  },
} as const;

export function ExerciseCard({ exercise, onSelect }: ExerciseCardProps) {
  const config = categoryConfig[exercise.category] ?? categoryConfig['lower-body-strength'];
  const Icon = config.icon;

  return (
    <motion.button
      onClick={() => onSelect(exercise)}
      className={`group relative w-full overflow-hidden rounded-xl border border-white/[0.04] bg-gradient-to-br ${config.gradient} p-5 text-left transition-all duration-300 ${config.hoverBorder} hover:bg-white/[0.02]`}
      whileHover={{ y: -2, scale: 1.01 }}
      whileTap={{ scale: 0.99 }}
      transition={{ type: 'spring', stiffness: 400, damping: 25 }}
    >
      {/* Hover glow */}
      <div className="absolute inset-0 rounded-xl opacity-0 transition-opacity duration-500 group-hover:opacity-100 light-green-glow" />

      <div className="relative">
        {/* Category + icon row */}
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className={`h-2 w-2 rounded-full ${config.dotColor}`} />
            <span className={`text-xs font-medium tracking-wide uppercase ${config.accentColor}`}>
              {config.label}
            </span>
          </div>
          <Icon className="h-5 w-5 text-muted-foreground/40" />
        </div>

        {/* Exercise name */}
        <h3 className="mb-2 font-heading text-lg font-semibold tracking-tight">
          {exercise.name}
        </h3>

        {/* Description */}
        <p className="mb-4 text-sm leading-relaxed text-muted-foreground line-clamp-2">
          {exercise.description}
        </p>

        {/* Footer: stats + arrow */}
        <div className="flex items-center justify-between">
          <div className="flex gap-4 text-sm text-muted-foreground/70">
            <span>{exercise.targetReps} reps</span>
            <span className="text-white/10">|</span>
            <span>{exercise.targetSets} sets</span>
            <span className="text-white/10">|</span>
            <span>{exercise.restSeconds}s rest</span>
          </div>
          <ArrowRight className="h-4 w-4 text-muted-foreground/30 transition-all group-hover:translate-x-1 group-hover:text-foreground" />
        </div>
      </div>
    </motion.button>
  );
}
