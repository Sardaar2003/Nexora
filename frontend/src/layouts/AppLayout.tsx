import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { TopNav } from './TopNav';
import { Sidebar } from './Sidebar';
import { useLoading } from '../context/LoadingContext';

interface AppLayoutProps {
  children: React.ReactNode;
}

const PAGE_NAMES: Record<string, string> = {
  '/dashboard': 'Executive Overview',
  '/submit-order': 'Order Processing Gateway',
  '/orders': 'Order Repository & History',
  '/analytics': 'Analytics & Data Intelligence',
  '/users': 'User Approvals & Access Control',
  '/groups': 'Organizational Groups',
  '/api-logs': 'API Audit & Security Logs',
  '/profile': 'Member Profile Settings',
};

export const AppLayout: React.FC<AppLayoutProps> = ({ children }) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const location = useLocation();
  const { showLoading, hideLoading } = useLoading();

  useEffect(() => {
    const pageTitle = PAGE_NAMES[location.pathname] || 'NEXORA Portal';
    showLoading(`Loading ${pageTitle}...`);

    const timer = setTimeout(() => {
      hideLoading();
    }, 450);

    return () => clearTimeout(timer);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-dark-bg text-slate-900 dark:text-slate-100 transition-colors duration-200 flex font-sans">
      {/* Sidebar Navigation */}
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* Main Container Area */}
      <div className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${sidebarCollapsed ? 'md:pl-16' : 'md:pl-64'}`}>
        {/* Top Header Navbar */}
        <TopNav
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={() => setSidebarCollapsed((prev) => !prev)}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        />

        {/* Dynamic Main Page Content */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-in fade-in duration-200">
          {children}
        </main>

        {/* App Footer */}
        <footer className="border-t border-slate-200 dark:border-dark-border py-4 bg-white dark:bg-dark-card/50">
          <div className="max-w-7xl mx-auto px-4 text-center text-xs text-slate-500 dark:text-dark-muted font-medium">
            NEXORA Portal &copy; 2026. Enterprise Order Management, Analytics & API Security System. All rights reserved.
          </div>
        </footer>
      </div>
    </div>
  );
};
