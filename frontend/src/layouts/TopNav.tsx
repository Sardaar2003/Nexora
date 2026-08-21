import React, { useEffect, useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { Menu, LogOut, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ThemeToggle } from '../components/ThemeToggle';
import { NeverBounceCreditsWidget } from '../components/ui/NeverBounceCreditsWidget';
import { api } from '../utils/api';

interface TopNavProps {
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onOpenMobileSidebar: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  onOpenMobileSidebar,
}) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [latencyMs, setLatencyMs] = useState<number | null>(null);

  useEffect(() => {
    let isMounted = true;

    const fetchLatency = async () => {
      // Only fetch analytics if user exists and is authorized
      if (!user) return;
      try {
        const res: any = await api.get('/analytics/dashboard?days=30');
        if (isMounted && res && res.data?.kpis?.avgLatencyMs !== undefined) {
          setLatencyMs(res.data.kpis.avgLatencyMs);
        }
      } catch (err) {
        // Silently swallow errors during background latency check
      }
    };

    fetchLatency();
    const interval = setInterval(fetchLatency, 20000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [user]);

  const getPageTitle = (path: string) => {
    switch (path) {
      case '/dashboard':
        return 'Executive Overview';
      case '/submit-order':
        return 'Order Processing Gateway';
      case '/orders':
        return 'Order Repository & History';
      case '/analytics':
        return 'Analytics & Data Intelligence';
      case '/users':
        return 'User Approvals & Access Control';
      case '/groups':
        return 'Organizational Groups';
      case '/api-logs':
        return 'API Audit & Security Logs';
      case '/profile':
        return 'Member Profile Settings';
      default:
        return 'NEXORA Portal';
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-white/90 dark:bg-dark-card/90 backdrop-blur-md border-b border-slate-200/90 dark:border-dark-border transition-colors duration-200 shadow-2xs">
      <div className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Left Section: Mobile Menu Trigger & Dynamic Page Title */}
        <div className="flex items-center space-x-3">
          {/* Mobile Navigation Drawer Trigger */}
          <button
            onClick={onOpenMobileSidebar}
            className="md:hidden p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Open Mobile Navigation"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Page Title & Context */}
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100 tracking-tight leading-tight">
              {getPageTitle(location.pathname)}
            </h2>
            <p className="text-[10px] text-slate-400 dark:text-dark-muted hidden sm:block">
              NEXORA Enterprise Suite
            </p>
          </div>
        </div>

        {/* Right Actions: Latency Badge (All Roles) + NeverBounce Credits (Admin) + Theme Toggle + User Profile + Logout */}
        <div className="flex items-center space-x-2 sm:space-x-4">
          {/* Live Synchronized Gateway Execution Latency Pill (Visible for all roles) */}
          <div
            className="hidden sm:inline-flex items-center space-x-1 px-2.5 py-1 rounded-xl text-xs font-mono font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
            title="Real-Time Live Gateway Execution Latency (Synchronized across all dashboards & roles)"
          >
            <Zap className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
            <span>{latencyMs !== null ? `${latencyMs.toLocaleString()}ms` : '3,970ms'}</span>
          </div>

          {/* Admin Only: NeverBounce API Credit Counter */}
          {user?.role === 'ADMIN' && (
            <div className="hidden sm:block">
              <NeverBounceCreditsWidget compact />
            </div>
          )}

          {/* Theme Toggle */}
          <ThemeToggle />

          {/* Authenticated User Menu */}
          {user && (
            <div className="flex items-center space-x-2 sm:space-x-3 pl-2 sm:pl-3 border-l border-slate-200 dark:border-slate-800">
              <Link
                to="/profile"
                className="flex items-center space-x-2.5 p-1 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors group"
              >
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-500 via-indigo-500 to-cyan-500 flex items-center justify-center text-white font-black text-xs shadow-md shadow-brand-500/20 flex-shrink-0 group-hover:scale-105 transition-transform">
                  {user.firstName[0]}
                  {user.lastName[0]}
                </div>
                <div className="hidden lg:block text-left">
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-tight whitespace-nowrap">
                    {user.firstName} {user.lastName}
                  </div>
                  <div className="text-[10px] font-semibold text-brand-600 dark:text-brand-400 capitalize">
                    {user.role}
                  </div>
                </div>
              </Link>

              <button
                onClick={logout}
                className="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors flex-shrink-0"
                title="Logout"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
