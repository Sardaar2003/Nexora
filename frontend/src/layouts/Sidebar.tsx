import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  PlusCircle,
  History,
  BarChart3,
  AlertTriangle,
  Users,
  FolderGit2,
  FileCode,
  Sparkles,
  ChevronLeft,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) => {
  const { hasPermission } = useAuth();
  const location = useLocation();

  const coreNavItems = [
    { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, permission: 'dashboard:view:self' },
    { label: 'Submit Order', path: '/submit-order', icon: PlusCircle, permission: 'orders:create' },
    { label: 'Order History', path: '/orders', icon: History, permission: 'orders:view:self' },
    { label: 'Analytics', path: '/analytics', icon: BarChart3, permission: 'analytics:view' },
    { label: 'Failure Report', path: '/failure-analysis', icon: AlertTriangle, permission: 'analytics:view' },
  ];

  const adminNavItems = [
    { label: 'User Management', path: '/users', icon: Users, permission: 'users:manage' },
    { label: 'Groups', path: '/groups', icon: FolderGit2, permission: 'groups:manage' },
    { label: 'API Security Logs', path: '/api-logs', icon: FileCode, permission: 'api_logs:view' },
  ];

  const visibleCoreItems = coreNavItems.filter((item) => hasPermission(item.permission));
  const visibleAdminItems = adminNavItems.filter((item) => hasPermission(item.permission));

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-dark-card text-slate-800 dark:text-slate-100 border-r border-slate-200 dark:border-dark-border transition-colors duration-300 shadow-xl relative">
      {/* Brand Header & Primary Sidebar Toggle */}
      <div
        className={`h-16 flex items-center border-b border-slate-200 dark:border-dark-border flex-shrink-0 ${
          collapsed ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        <div className="flex items-center space-x-3 min-w-0">
          <button
            type="button"
            onClick={onToggleCollapse}
            className="w-9 h-9 rounded-xl bg-gradient-to-tr from-brand-500 via-indigo-500 to-cyan-400 p-0.5 shadow-md shadow-brand-500/20 flex-shrink-0 hover:scale-105 transition-transform"
            title={collapsed ? 'Click to expand sidebar' : 'Click to collapse sidebar'}
          >
            <div className="w-full h-full bg-slate-900 dark:bg-slate-950 rounded-[10px] flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-brand-400" />
            </div>
          </button>
          {!collapsed && (
            <Link to="/dashboard" onClick={onCloseMobile} className="flex items-center">
              <span className="text-lg font-black tracking-wider text-slate-900 dark:text-white whitespace-nowrap">
                NEXORA<span className="text-brand-500 dark:text-brand-400 font-light ml-1 text-xs">PORTAL</span>
              </span>
            </Link>
          )}
        </div>

        {/* Mobile Close Button */}
        <button
          onClick={onCloseMobile}
          className="md:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Desktop Collapse Button when Expanded */}
        {!collapsed && (
          <button
            onClick={onToggleCollapse}
            className="hidden md:flex items-center justify-center p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Collapse Sidebar"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Navigation List */}
      <div className="flex-1 overflow-y-auto py-4 px-2.5 space-y-6 scrollbar-none">
        {/* Core Operations */}
        {visibleCoreItems.length > 0 && (
          <div>
            {!collapsed ? (
              <h3 className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                Core Operations
              </h3>
            ) : (
              <div className="h-px bg-slate-200 dark:bg-slate-800 my-2" />
            )}
            <nav className="space-y-1.5">
              {visibleCoreItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={onCloseMobile}
                    className={`flex items-center rounded-xl text-xs font-semibold transition-all group ${
                      collapsed ? 'justify-center p-2.5' : 'space-x-3 px-3 py-2.5'
                    } ${
                      isActive
                        ? 'bg-brand-600 text-white font-bold shadow-lg shadow-brand-600/30'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
                    }`}
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon
                      className={`w-4 h-4 flex-shrink-0 ${
                        isActive
                          ? 'text-white'
                          : 'text-slate-400 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white'
                      }`}
                    />
                    {!collapsed && <span className="whitespace-nowrap">{item.label}</span>}
                  </Link>
                );
              })}
            </nav>
          </div>
        )}

        {/* Administration */}
        {visibleAdminItems.length > 0 && (
          <div>
            {!collapsed ? (
              <h3 className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                Administration
              </h3>
            ) : (
              <div className="h-px bg-slate-200 dark:bg-slate-800 my-2" />
            )}
            <nav className="space-y-1.5">
              {visibleAdminItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={onCloseMobile}
                    className={`flex items-center rounded-xl text-xs font-semibold transition-all group ${
                      collapsed ? 'justify-center p-2.5' : 'space-x-3 px-3 py-2.5'
                    } ${
                      isActive
                        ? 'bg-brand-600 text-white font-bold shadow-lg shadow-brand-600/30'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
                    }`}
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon
                      className={`w-4 h-4 flex-shrink-0 ${
                        isActive
                          ? 'text-white'
                          : 'text-slate-400 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white'
                      }`}
                    />
                    {!collapsed && <span className="whitespace-nowrap">{item.label}</span>}
                  </Link>
                );
              })}
            </nav>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:block fixed left-0 top-0 bottom-0 z-40 transition-all duration-300 ${
          collapsed ? 'w-16' : 'w-64'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs" onClick={onCloseMobile} />
          <div className="relative flex-1 max-w-xs w-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
