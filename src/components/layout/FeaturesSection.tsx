import { motion } from 'framer-motion';
import { staggerContainer, staggerItem } from '@/lib/utils/animations';
import { Zap, Brain, Shield, DollarSign } from 'lucide-react';

const FEATURES = [
  {
    icon: Zap,
    title: 'Real-Time Tracking',
    description: '33 keypoints tracked at 30+ FPS using MediaPipe. Sub-20ms inference directly in your browser.',
    gradient: 'from-[var(--color-light-green)/20] to-[var(--color-light-green)/5]',
    iconColor: 'text-[var(--color-light-green)]',
    borderColor: 'hover:border-[var(--color-light-green)]/30',
  },
  {
    icon: Brain,
    title: 'AI Coaching',
    description: 'Gemini-powered coaching feedback after every set. Rep counting, form scoring, and fatigue detection.',
    gradient: 'from-[var(--color-light-green-bright)/20] to-[var(--color-light-green-bright)/5]',
    iconColor: 'text-[var(--color-light-green-bright)]',
    borderColor: 'hover:border-[var(--color-light-green-bright)]/30',
  },
  {
    icon: Shield,
    title: 'Privacy-First',
    description: 'Zero data leaves your device. All inference runs client-side. No server, no uploads, no tracking.',
    gradient: 'from-[var(--color-white)/15] to-[var(--color-white)/3]',
    iconColor: 'text-[var(--color-white)]',
    borderColor: 'hover:border-[var(--color-white)]/20',
  },
  {
    icon: DollarSign,
    title: 'Completely Free',
    description: 'No subscription, no sign-up, no app download. Open a browser tab and start training immediately.',
    gradient: 'from-[var(--color-light-green-dark)/20] to-[var(--color-light-green-dark)/5]',
    iconColor: 'text-[var(--color-light-green-dark)]',
    borderColor: 'hover:border-[var(--color-light-green-dark)]/30',
  },
];

export function FeaturesSection() {
  return (
    <section className="relative px-6 py-24">
      <div className="mx-auto max-w-5xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }}
          transition={{ duration: 0.6 }}
          className="mb-12 text-center"
        >
          <p className="text-xs font-medium tracking-[0.2em] uppercase text-[var(--color-light-green)]">
            Why SahiForm
          </p>
          <h2 className="mt-3 font-heading text-3xl font-bold tracking-tight md:text-4xl">
            Clinical-grade motion analysis.
            <br />
            <span className="text-muted-foreground">In your browser.</span>
          </h2>
        </motion.div>

        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-50px' }}
          className="grid grid-cols-1 gap-4 md:grid-cols-2"
        >
          {FEATURES.map((feature) => (
            <motion.div
              key={feature.title}
              variants={staggerItem}
              className={`group relative overflow-hidden rounded-2xl border border-white/[0.04] bg-gradient-to-br ${feature.gradient} p-6 transition-all duration-300 ${feature.borderColor}`}
            >
              {/* Subtle inner glow on hover */}
              <div className="absolute inset-0 rounded-2xl opacity-0 transition-opacity duration-300 group-hover:opacity-100 bg-gradient-to-br from-white/[0.02] to-transparent" />

              <div className="relative">
                <feature.icon className={`mb-4 h-6 w-6 ${feature.iconColor}`} />
                <h3 className="mb-2 font-heading text-lg font-semibold">{feature.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{feature.description}</p>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
