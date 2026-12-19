import { motion } from 'framer-motion';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import { cn } from '@/lib/utils/cn';

interface WeeklyProgressData {
  date: string;
  totalWorkouts: number;
  totalDuration: number;
  totalCalories: number;
  avgFormScore: number;
}

interface WeeklyProgressChartProps {
  weeklyProgress: WeeklyProgressData[];
  metric: 'workouts' | 'duration' | 'calories' | 'formScore';
}

const METRIC_CONFIG = {
  workouts: { key: 'totalWorkouts', color: '#00E676', label: 'Workouts', unit: '' },
  duration: { key: 'totalDuration', color: '#00B4D8', label: 'Duration (min)', unit: 'min' },
  calories: { key: 'totalCalories', color: '#FFB800', label: 'Calories', unit: 'kcal' },
  formScore: { key: 'avgFormScore', color: '#FF6B4A', label: 'Avg Form', unit: '%' },
} as const;

export function WeeklyProgressChart({ weeklyProgress, metric }: WeeklyProgressChartProps) {
  const config = METRIC_CONFIG[metric];
  const data = weeklyProgress.map((day) => ({
    ...day,
    label: formatDayLabel(day.date),
    value: day[config.key],
  }));

  const hasData = data.some(d => d.value > 0);

  if (!hasData) {
    return (
      <div className="h-48 flex items-center justify-center">
        <p className="text-body-sm text-muted-foreground">No data for this period</p>
      </div>
    );
  }

  return (
    <div className="h-48">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
          <XAxis type="number" stroke="var(--color-text-muted)" fontSize={11} tick={{ fill: 'var(--color-text-muted)' }} width={40} />
          <YAxis dataKey="label" type="category" stroke="var(--color-text-muted)" fontSize={11} tick={{ fill: 'var(--color-text-muted)' }} width={50} />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--color-bg-elevated-2)',
              border: '1px solid var(--color-border)',
              borderRadius: '12px',
              boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
            }}
            formatter={(value: unknown) => [typeof value === 'number' ? value : (value ? Number(value) : 0), config.label] as [number, string]}
            labelFormatter={(label) => label}
          />
          <Bar
            dataKey="value"
            fill={config.color}
            radius={[0, 8, 8, 0]}
            maxBarSize={32}
          >
            {data.map((entry, index) => (
              <motion.rect
                key={index}
                initial={{ width: 0 }}
                animate={{ width: entry.value > 0 ? undefined : 0 }}
                transition={{ delay: index * 0.08, duration: 0.5 }}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function formatDayLabel(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', { weekday: 'short' });
}

interface MetricSelectorProps {
  selectedMetric: 'workouts' | 'duration' | 'calories' | 'formScore';
  onChange: (metric: 'workouts' | 'duration' | 'calories' | 'formScore') => void;
}

export function MetricSelector({ selectedMetric, onChange }: MetricSelectorProps) {
  const metrics = [
    { value: 'workouts' as const, label: 'Workouts', icon: '🏋️' },
    { value: 'duration' as const, label: 'Duration', icon: '⏱️' },
    { value: 'calories' as const, label: 'Calories', icon: '🔥' },
    { value: 'formScore' as const, label: 'Form', icon: '🎯' },
  ];

  return (
    <div className="flex items-center gap-1 bg-muted rounded-xl p-1">
      {metrics.map((metric) => (
        <button
          key={metric.value}
          onClick={() => onChange(metric.value)}
          className={cn(
            'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-caption font-medium transition-all duration-150',
            selectedMetric === metric.value
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          )}
          aria-pressed={selectedMetric === metric.value}
        >
          <span>{metric.icon}</span>
          <span>{metric.label}</span>
        </button>
      ))}
    </div>
  );
}