import { Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { HomePage } from '@/pages/HomePage';
import { SessionPage } from '@/pages/SessionPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { ReviewPage } from '@/pages/ReviewPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { AuthPage } from '@/pages/AuthPage';
import { OnboardingPage } from '@/pages/OnboardingPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { PlanPage } from '@/pages/PlanPage';
import { NutritionPage } from '@/pages/NutritionPage';
import { ProgressPage } from '@/pages/ProgressPage';
import { SidebarNav } from '@/components/layout/BottomNav';

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/" element={<DashboardPage />} />
        <Route path="home" element={<HomePage />} />
        <Route path="session/:exerciseId" element={<SessionPage />} />
        <Route path="review/:exerciseId" element={<ReviewPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="plan" element={<PlanPage />} />
        <Route path="nutrition" element={<NutritionPage />} />
        <Route path="progress" element={<ProgressPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AnimatePresence>
  );
}

export function App() {
  return (
    <div className="flex min-h-screen">
      {/* Desktop sidebar */}
      <SidebarNav />

      {/* Main content */}
      <main className="flex-1 lg:ml-64 min-w-0">
        <AnimatedRoutes />
      </main>
    </div>
  );
}