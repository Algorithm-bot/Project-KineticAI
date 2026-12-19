import { motion } from 'framer-motion';
import { Activity, Brain, Target, Zap, Shield, BarChart2 } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

const features = [
  {
    icon: Activity,
    title: 'Real-time Pose Detection',
    description: 'MediaPipe BlazePose runs entirely in your browser at 30fps. No video uploads, no latency.',
    accent: 'primary',
  },
  {
    icon: Brain,
    title: 'AI Form Coaching',
    description: 'Gemini analyzes your movement patterns and provides personalized cues — like having a PT in your pocket.',
    accent: 'accent-blue',
  },
  {
    icon: Target,
    title: 'Precision Rep Counting',
    description: 'Phase detection with joint-angle analysis counts every rep accurately. Tracks depth, symmetry, and tempo.',
    accent: 'accent-amber',
  },
  {
    icon: Zap,
    title: 'Instant Feedback',
    description: 'Visual, audio, and haptic cues guide you in real-time. Form score updates every frame.',
    accent: 'accent-coral',
  },
  {
    icon: Shield,
    title: 'Privacy First',
    description: 'All processing happens on-device. Your camera feed never leaves your browser. Works offline.',
    accent: 'primary',
  },
  {
    icon: BarChart2,
    title: 'Progress Analytics',
    description: 'Track form trends, volume, fatigue onset, and calories burned. Export beautiful PDF reports.',
    accent: 'accent-amber',
  },
];

const accentStyles: Record<string, string> = {
  primary: 'text-primary bg-primary/10',
  'accent-blue': 'text-info bg-info/10',
  'accent-amber': 'text-accent-amber bg-accent-amber/10',
  'accent-coral': 'text-accent-coral bg-accent-coral/10',
};

export function FeaturesSection() {
  return (
    <section id="features" className="px-4 sm:px-6 py-16 sm:py-24">
      <div className="container-wide">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-16"
        >
          <h2 className="text-display-md text-foreground mb-4">Why KineticAI?</h2>
          <p className="text-body text-muted-foreground max-w-2xl mx-auto">
            Everything you need to train with confidence — from your first rep to your next PR.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {features.map((feature, i) => (
            <motion.article
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-100px' }}
              transition={{ delay: i * 0.08, duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="card card-hover p-6 group"
            >
              <div className={cn('p-3 rounded-2xl w-fit mb-4', accentStyles[feature.accent])}>
                <feature.icon className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="text-heading-lg text-foreground mb-2 group-hover:text-primary transition-colors">
                {feature.title}
              </h3>
              <p className="text-body-sm text-muted-foreground leading-relaxed">
                {feature.description}
              </p>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}