import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import type { ExerciseConfig } from '@/types/exercise';
import { AnimatedPage } from '@/components/layout/AnimatedPage';
import { HeroSection } from '@/components/layout/HeroSection';
import { FeaturesSection } from '@/components/layout/FeaturesSection';
import { ExerciseGrid } from '@/components/exercise/ExerciseGrid';
import { useHistoryStore } from '@/stores/historyStore';
import { Activity, Settings, Sparkles, Zap } from 'lucide-react';

export function HomePage() {
  const navigate = useNavigate();
  const addRecent = useHistoryStore((s) => s.addRecent);
  const recentExercises = useHistoryStore((s) => s.recentExercises);

  const handleSelect = useCallback(
    (exercise: ExerciseConfig) => {
      addRecent(exercise.id, exercise.name);
      navigate(`/session/${exercise.id}`);
    },
    [navigate, addRecent],
  );

  return (
    <AnimatedPage className="bg-background text-foreground">
      {/* Floating nav - only for non-auth pages */}
      <nav className="fixed top-0 left-0 right-0 z-50 glass-strong border-b border-border lg:hidden">
        <div className="mx-auto flex max-w-screen-xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-primary/10">
              <Activity className="h-5 w-5 text-primary" />
            </div>
            <span className="font-display text-lg font-bold">KineticAI</span>
          </div>
          <button
            onClick={() => navigate('/settings')}
            className="btn-icon relative"
            title="Settings"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </nav>

      {/* Content */}
      <div className="pt-16 lg:pt-0 pb-24 lg:pb-0">
        {/* Hero */}
        <HeroSection />

        {/* Features */}
        <FeaturesSection />

        {/* Exercise Library */}
        <section id="exercises" className="px-4 sm:px-6 py-12">
          <div className="container-wide">
            {/* Recent exercises */}
            {recentExercises.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="mb-10"
              >
                <div className="flex items-center justify-between mb-4">
                  <p className="text-caption text-muted-foreground uppercase tracking-wider">
                    Continue where you left off
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {recentExercises.map((recent) => (
                    <motion.button
                      key={recent.id}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => {
                        addRecent(recent.id, recent.name);
                        navigate(`/session/${recent.id}`);
                      }}
                      className="btn-secondary gap-2 px-4 py-2"
                      style={{ touchAction: 'manipulation' }}
                    >
                      <Activity className="h-4 w-4 text-primary" />
                      <span className="font-medium">{recent.name}</span>
                    </motion.button>
                  ))}
                </div>
              </motion.div>
            )}

            {/* Grid header */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="mb-8"
            >
              <h2 className="text-display-md text-foreground">Exercise Library</h2>
              <p className="mt-2 text-body text-muted-foreground">
                Select an exercise to start your session with real-time form coaching
              </p>
            </motion.div>

            <ExerciseGrid onSelect={handleSelect} />
          </div>
        </section>

        {/* Footer CTA */}
        <section className="px-4 sm:px-6 py-12">
          <div className="container-narrow">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="card p-6 sm:p-8 text-center"
            >
              <div className="p-3 rounded-2xl bg-primary/10 mx-auto mb-4 w-fit">
                <Sparkles className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-display-sm text-foreground mb-2">Ready to train smarter?</h3>
              <p className="text-body text-muted-foreground mb-6 max-w-md mx-auto">
                Get real-time form feedback, AI coaching, and detailed progress tracking — all running locally on your device.
              </p>
              <button
                onClick={() => navigate('/home')}
                className="btn-primary-lg gap-2"
              >
                <Zap className="h-5 w-5" />
                Start Training
              </button>
            </motion.div>
          </div>
        </section>
      </div>

      {/* Footer */}
      <footer className="border-t border-border px-4 py-8 lg:hidden">
        <div className="container-wide flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-caption text-muted-foreground">
            <Activity className="h-4 w-4" />
            <span>KineticAI — Built with care</span>
          </div>
          <p className="text-caption text-muted-foreground/50">
            All processing runs on your device. No data ever leaves your browser.
          </p>
        </div>
      </footer>
    </AnimatedPage>
  );
}