import React from 'react';
import { TopNav } from './TopNav';

interface AppLayoutProps {
  children: React.ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ children }) => {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-dark-bg text-slate-900 dark:text-slate-100 transition-colors duration-200 flex flex-col font-sans">
      <TopNav />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-in fade-in duration-200">
        {children}
      </main>
      <footer className="border-t border-slate-200 dark:border-dark-border py-4 bg-white dark:bg-dark-card/50">
        <div className="max-w-7xl mx-auto px-4 text-center text-xs text-slate-500 dark:text-dark-muted font-medium">
          NEXORA Portal &copy; 2026. Enterprise Order Management, Analytics & API Security System. All rights reserved.
        </div>
      </footer>
    </div>
  );
};
