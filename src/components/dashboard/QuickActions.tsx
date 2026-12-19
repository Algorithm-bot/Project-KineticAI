import { Dumbbell, Timer, Target, BarChart2, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

interface QuickActionsProps {
  onStartWorkout: () => void;
  hasWorkout: boolean;
}

export function QuickActions({ onStartWorkout, hasWorkout }: QuickActionsProps) {
  return (
    <div className="space-y-3">
      {/* Primary CTA - Start Workout */}
      <button
        onClick={onStartWorkout}
        className={cn(
          'w-full btn-primary-lg justify-start gap-4 p-5 rounded-2xl',
          'hover:shadow-lg hover:shadow-primary/20 transition-all duration-200'
        )}
        style={{ touchAction: 'manipulation' }}
      >
        <div className="p-3 rounded-xl bg-primary/20">
          <Dumbbell className="h-6 w-6 text-primary" aria-hidden="true" />
        </div>
        <div className="flex-1 text-left">
          <p className="font-semibold text-lg text-primary-foreground">
            {hasWorkout ? 'Continue Workout' : 'Start Freestyle'}
          </p>
          <p className="text-body-sm text-primary-foreground/70">
            {hasWorkout ? 'Pick up where you left off' : 'Choose any exercise to begin'}
          </p>
        </div>
        <ChevronRight className="h-5 w-5 text-primary-foreground/50" aria-hidden="true" />
      </button>

      {/* Secondary actions grid */}
      <div className="grid grid-cols-2 gap-3">
        <QuickActionButton
          icon={Timer}
          iconColor="text-info"
          bgColor="bg-info/10"
          label="Quick Timer"
          description="Rest timer & intervals"
          onClick={() => console.log('Timer')}
        />
        <QuickActionButton
          icon={Target}
          iconColor="text-accent-amber"
          bgColor="bg-accent-amber/10"
          label="PR Tracker"
          description="View personal records"
          onClick={() => console.log('PR Tracker')}
        />
        <QuickActionButton
          icon={Dumbbell}
          iconColor="text-accent-coral"
          bgColor="bg-accent-coral/10"
          label="Exercise Library"
          description="Browse all movements"
          onClick={() => console.log('Exercise Library')}
        />
        <QuickActionButton
          icon={BarChart2}
          iconColor="text-accent-amber"
          bgColor="bg-accent-amber/10"
          label="Progress"
          description="Charts & analytics"
          onClick={() => console.log('Progress')}
        />
      </div>
    </div>
  );
}

interface QuickActionButtonProps {
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  bgColor: string;
  label: string;
  description: string;
  onClick: () => void;
}

function QuickActionButton({ icon: Icon, iconColor, bgColor, label, description, onClick }: QuickActionButtonProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'card p-4 flex flex-col items-start gap-3 text-left hover:shadow-md transition-all duration-200',
        'group'
      )}
      style={{ touchAction: 'manipulation' }}
    >
      <div className={cn('p-2 rounded-xl', iconColor, bgColor)}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <div>
        <p className="font-medium text-foreground">{label}</p>
        <p className="text-caption text-muted-foreground">{description}</p>
      </div>
    </button>
  );
}