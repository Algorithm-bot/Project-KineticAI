import { motion } from 'framer-motion';
import type { ExerciseConfig } from '@/types/exercise';
import { Dumbbell, Target, Timer, Flame } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

interface ExerciseCardProps {
  exercise: ExerciseConfig;
  onSelect: (exercise: ExerciseConfig) => void;
}

const categoryColors: Record<string, string> = {
  'lower-body-strength': 'text-blue-400 bg-blue-400/10',
  'upper-body-strength': 'text-purple-400 bg-purple-400/10',
  'physio-rehab': 'text-green-400 bg-green-400/10',
  'yoga-mobility': 'text-amber-400 bg-amber-400/10',
  'core-stability': 'text-orange-400 bg-orange-400/10',
};

const categoryIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  'lower-body-strength': Dumbbell,
  'upper-body-strength': Target,
  'physio-rehab': Flame,
  'yoga-mobility': Timer,
  'core-stability': Dumbbell,
};

export function ExerciseCard({ exercise, onSelect }: ExerciseCardProps) {
  const categoryStyle = categoryColors[exercise.category] || 'text-primary bg-primary/10';
  const CategoryIcon = categoryIcons[exercise.category] || Dumbbell;

  return (
    <button
      onClick={() => onSelect(exercise)}
      className={cn(
        'card card-hover p-4 flex flex-col',
        'group relative overflow-hidden'
      )}
      style={{ touchAction: 'manipulation' }}
    >
      {/* Category badge */}
      <div className={cn('flex items-center gap-1.5 px-2.5 py-1 rounded-full text-caption font-medium mb-3', categoryStyle)}>
        <CategoryIcon className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{exercise.category.replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase())}</span>
      </div>

      {/* Exercise name */}
      <h3 className="text-heading-md text-foreground mb-2 group-hover:text-primary transition-colors">
        {exercise.name}
      </h3>

      {/* Description */}
      <p className="text-body-sm text-muted-foreground mb-4 flex-1">
        {exercise.description}
      </p>

      {/* Stats */}
      <div className="flex items-center justify-between pt-3 border-t border-border">
        <div className="flex items-center gap-3 text-caption text-muted-foreground">
          <span className="flex items-center gap-1">
            <Target className="h-3.5 w-3.5" />
            {exercise.targetReps} reps × {exercise.targetSets} sets
          </span>
          <span className="flex items-center gap-1">
            <Flame className="h-3.5 w-3.5" />
            {exercise.restSeconds}s rest
          </span>
        </div>

        {/* Arrow indicator */}
        <motion.div
          initial={{ x: 0 }}
          whileHover={{ x: 4 }}
          className="p-2 rounded-xl bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors"
        >
          <Dumbbell className="h-4 w-4" />
        </motion.div>
      </div>
    </button>
  );
}