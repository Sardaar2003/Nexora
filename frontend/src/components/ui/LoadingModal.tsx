import React from 'react';
import { Sparkles, RefreshCw } from 'lucide-react';

interface LoadingModalProps {
  isOpen: boolean;
  message?: string;
}

export const LoadingModal: React.FC<LoadingModalProps> = ({
  isOpen,
  message = 'Processing request... Please wait',
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md animate-in fade-in duration-200">
      <div className="max-w-xs w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl text-center space-y-4 relative overflow-hidden">
        {/* Glow backdrop */}
        <div className="absolute -top-10 -left-10 w-32 h-32 bg-brand-500/20 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -bottom-10 -right-10 w-32 h-32 bg-cyan-500/20 rounded-full blur-2xl pointer-events-none" />

        {/* Animated Spinner Icon */}
        <div className="relative inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-tr from-brand-600 via-indigo-500 to-cyan-400 p-0.5 shadow-lg shadow-brand-500/30">
          <div className="w-full h-full bg-slate-900 rounded-[14px] flex items-center justify-center">
            <Sparkles className="w-8 h-8 text-brand-400 animate-pulse" />
          </div>
          <div className="absolute -bottom-1 -right-1 p-1 bg-brand-600 text-white rounded-full shadow">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          </div>
        </div>

        {/* Status Message */}
        <div className="space-y-1 relative z-10">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white tracking-tight">
            NEXORA Gateway
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
            {message}
          </p>
        </div>

        {/* Progress Bar Animation */}
        <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden relative">
          <div className="bg-gradient-to-r from-brand-500 via-indigo-500 to-cyan-400 h-full w-full animate-pulse rounded-full" />
        </div>
      </div>
    </div>
  );
};
