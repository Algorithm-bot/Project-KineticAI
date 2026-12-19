import { motion } from 'framer-motion';
import { Zap, Target, Sparkles, Shield } from 'lucide-react';

export function HeroSection() {
  return (
    <section className="relative px-4 sm:px-6 py-16 sm:py-24 overflow-hidden">
      <div className="container-wide">
        {/* Background glow */}
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 1, delay: 0.2, ease: [0.25, 0.46, 0.45, 0.94] }}
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-primary/5 blur-3xl pointer-events-none"
        />

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
          className="relative max-w-3xl text-center mx-auto"
        >
          {/* Badge */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1, duration: 0.4 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 text-primary text-caption font-medium mb-6"
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
            </span>
            <span>Real-time AI Form Coaching</span>
          </motion.div>

          {/* Headline */}
          <h1 className="text-display-xl sm:text-6xl font-bold tracking-tight text-foreground mb-6">
            Train Smarter
            <br />
            <span className="gradient-text">With AI Precision</span>
          </h1>

          {/* Subheadline */}
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            className="text-body-lg text-muted-foreground mb-8 max-w-xl mx-auto"
          >
            Real-time pose detection, instant form feedback, and personalized coaching — all running locally on your device. No cloud, no compromise.
          </motion.p>

          {/* CTA Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.5 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4"
          >
            <a
              href="#exercises"
              className="btn-primary-lg gap-2 w-full sm:w-auto"
            >
              <Zap className="h-5 w-5" />
              Start Training
            </a>
            <a
              href="#features"
              className="btn-secondary gap-2 w-full sm:w-auto"
            >
              <Target className="h-5 w-5" />
              Learn More
            </a>
          </motion.div>

          {/* Trust indicators */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.5 }}
            className="mt-12 flex flex-wrap items-center justify-center gap-6 text-caption text-muted-foreground"
          >
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-primary" />
              <span>100% Local Processing</span>
            </div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <span>AI-Powered Coaching</span>
            </div>
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-primary" />
              <span>Clinical-Grade Accuracy</span>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}