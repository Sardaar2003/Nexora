import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  PlusCircle,
  History,
  BarChart3,
  Users,
  FolderGit2,
  FileCode,
  LogOut,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ThemeToggle } from '../components/ThemeToggle';

export const TopNav: React.FC = () => {
  const { user, logout, hasPermission } = useAuth();
  const location = useLocation();

  const navItems = [
    { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, permission: 'dashboard:view:self' },
    { label: 'Submit Order', path: '/submit-order', icon: PlusCircle, permission: 'orders:create' },
    { label: 'Order History', path: '/orders', icon: History, permission: 'orders:view:self' },
    { label: 'Analytics', path: '/analytics', icon: BarChart3, permission: 'analytics:view' },
    { label: 'Users', path: '/users', icon: Users, permission: 'users:manage' },
    { label: 'Groups', path: '/groups', icon: FolderGit2, permission: 'groups:manage' },
    { label: 'API Logs', path: '/api-logs', icon: FileCode, permission: 'api_logs:view' },
  ];

  const visibleNavItems = navItems.filter((item) => hasPermission(item.permission));

  return (
    <header className="sticky top-0 z-40 bg-white/90 dark:bg-dark-card/90 backdrop-blur-md border-b border-slate-200/90 dark:border-dark-border transition-colors duration-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-2">
          {/* Logo Branding */}
          <div className="flex-shrink-0 flex items-center">
            <Link to="/dashboard" className="flex items-center space-x-2.5">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-brand-600 via-indigo-500 to-cyan-400 p-0.5 shadow-md shadow-brand-500/20 flex-shrink-0">
                <div className="w-full h-full bg-slate-900 rounded-[10px] flex items-center justify-center">
                  <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-brand-400" />
                </div>
              </div>
              <span className="text-lg sm:text-xl font-black tracking-wider text-slate-900 dark:text-white whitespace-nowrap">
                NEXORA<span className="text-brand-500 font-light ml-1 text-xs sm:text-sm">PORTAL</span>
              </span>
            </Link>
          </div>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center space-x-1 overflow-x-auto py-1 scrollbar-none">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex-shrink-0 ${
                    isActive
                      ? 'bg-brand-50 dark:bg-brand-500/10 text-brand-700 dark:text-brand-400 border border-brand-200/80 dark:border-brand-500/20 font-bold shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-brand-600 dark:text-brand-400' : 'text-slate-400'}`} />
                  <span className="whitespace-nowrap">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Actions: Theme Toggle + Profile + Logout */}
          <div className="flex-shrink-0 flex items-center space-x-2 sm:space-x-3">
            <ThemeToggle />

            {user && (
              <div className="flex items-center space-x-2 sm:space-x-3 pl-2 border-l border-slate-200 dark:border-slate-800">
                <Link
                  to="/profile"
                  className="flex items-center space-x-2 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-500 to-cyan-500 flex items-center justify-center text-white font-bold text-xs shadow-sm flex-shrink-0">
                    {user.firstName[0]}
                    {user.lastName[0]}
                  </div>
                  <div className="hidden xl:block text-left">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-tight whitespace-nowrap">
                      {user.firstName} {user.lastName}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-dark-muted capitalize">
                      {user.role}
                    </div>
                  </div>
                </Link>

                <button
                  onClick={logout}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors flex-shrink-0"
                  title="Logout"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
