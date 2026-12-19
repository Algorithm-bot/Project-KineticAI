import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Home,
  Activity,
  Dumbbell,
  BarChart2,
  Calendar,
  Utensils,
  Settings,
} from 'lucide-react';
import { cn } from '@/lib/utils/cn';

interface NavItem {
  path: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
  badge?: number;
}

interface BottomNavProps {
  className?: string;
}

const NAV_ITEMS: NavItem[] = [
  { path: '/', label: 'Home', icon: Home },
  { path: '/home', label: 'Exercises', icon: Dumbbell },
  { path: '/plan', label: 'Plan', icon: Calendar },
  { path: '/progress', label: 'Progress', icon: BarChart2 },
  { path: '/nutrition', label: 'Nutrition', icon: Utensils },
];

// Quick actions accessible from anywhere
const QUICK_ACTIONS: NavItem[] = [
  { path: '/session/quick', label: 'Quick Start', icon: Activity, exact: true },
  { path: '/settings', label: 'Settings', icon: Settings },
];

export function BottomNav({ className = '' }: BottomNavProps) {
  const location = useLocation();
  const navigate = useNavigate();

  const isActive = (path: string, exact = false) => {
    if (exact) return location.pathname === path;
    return location.pathname.startsWith(path) && path !== '/';
  };

  return (
    <nav className={cn('bottom-nav no-print', className)} role="navigation" aria-label="Main navigation">
      <div className="mx-auto max-w-screen-xl flex items-center justify-between px-2 sm:px-4">
        {/* Main nav items */}
        <div className="flex flex-1 justify-around">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.path);
            return (
              <motion.button
                key={item.path}
                onClick={() => navigate(item.path)}
                className={cn(
                  'bottom-nav-item relative',
                  active ? 'bottom-nav-item-active' : 'bottom-nav-item-inactive'
                )}
                aria-current={active ? 'page' : undefined}
                aria-label={item.label}
                whileTap={{ scale: 0.92 }}
                style={{ touchAction: 'manipulation' }}
              >
                <item.icon className="bottom-nav-icon" aria-hidden="true" />
                <span className="text-[10px] leading-none">{item.label}</span>
                {item.badge && item.badge > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-4 h-4 rounded-full bg-primary text-primary-foreground text-[9px] font-bold flex items-center justify-center px-1">
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                )}
                {active && (
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    className="absolute bottom-0 left-1/2 -translate-x-1/2 h-0.5 w-8 rounded-full bg-primary"
                  />
                )}
              </motion.button>
            );
          })}
        </div>

      

        {/* Quick actions - right side */}
        <div className="flex flex-1 justify-around">
          {QUICK_ACTIONS.map((item) => {
            const active = isActive(item.path, item.exact);
            return (
              <motion.button
                key={item.path}
                onClick={() => navigate(item.path)}
                className={cn(
                  'bottom-nav-item relative',
                  active ? 'bottom-nav-item-active' : 'bottom-nav-item-inactive'
                )}
                aria-current={active ? 'page' : undefined}
                aria-label={item.label}
                whileTap={{ scale: 0.92 }}
                style={{ touchAction: 'manipulation' }}
              >
                <item.icon className="bottom-nav-icon" aria-hidden="true" />
                <span className="text-[10px] leading-none">{item.label}</span>
                {active && (
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    className="absolute bottom-0 left-1/2 -translate-x-1/2 h-0.5 w-8 rounded-full bg-primary"
                  />
                )}
              </motion.button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}

// Desktop sidebar navigation
export function SidebarNav() {
  const location = useLocation();
  const navigate = useNavigate();

  const isActive = (path: string, exact = false) => {
    if (exact) return location.pathname === path;
    return location.pathname.startsWith(path) && path !== '/';
  };

  const allItems: Array<{ path: string; label: string; icon: typeof Home; exact?: boolean }> = [
    { path: '/', label: 'Dashboard', icon: Home },
    { path: '/home', label: 'Exercises', icon: Dumbbell },
    { path: '/plan', label: 'Workout Plan', icon: Calendar },
    { path: '/progress', label: 'Progress', icon: BarChart2 },
    { path: '/nutrition', label: 'Nutrition', icon: Utensils },
    { path: '/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <aside className="hidden lg:flex lg:flex-col fixed lg:static inset-y-0 left-0 z-40 w-64 glass-strong border-r border-border flex-col">
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-6 border-b border-border">
        <div className="p-2 rounded-xl bg-primary/10">
          <Activity className="h-6 w-6 text-primary" aria-hidden="true" />
        </div>
        <span className="font-display text-lg font-bold">KineticAI</span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" role="navigation" aria-label="Main navigation">
        {allItems.map((item) => {
          const active = isActive(item.path, item.exact ?? false);
          return (
            <motion.button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={cn(
                'flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150',
                active
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:text-foreground hover:bg-accent'
              )}
              aria-current={active ? 'page' : undefined}
              whileTap={{ scale: 0.98 }}
              style={{ touchAction: 'manipulation' }}
            >
              <item.icon className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </motion.button>
          );
        })}

        {/* Quick start button */}
        <motion.button
          onClick={() => navigate('/home')}
          className="mt-4 w-full btn-primary-lg justify-center gap-2"
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.98 }}
        >
          <Activity className="h-5 w-5" aria-hidden="true" />
          Start Workout
        </motion.button>
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-border">
        <p className="text-caption text-muted-foreground text-center">
          v2.0.0 · Built with care
        </p>
      </div>
    </aside>
  );
}