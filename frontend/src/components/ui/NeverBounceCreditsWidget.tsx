import React, { useEffect, useState } from 'react';
import { ShieldCheck, RefreshCw, Zap, AlertCircle, AlertTriangle } from 'lucide-react';
import { api } from '../../utils/api';

export interface NeverBounceCreditsData {
  totalCreditsRemaining: number;
  paidCreditsRemaining: number;
  freeCreditsRemaining: number;
  paidCreditsUsed?: number;
  freeCreditsUsed?: number;
  isMocked?: boolean;
  message?: string;
}

interface NeverBounceCreditsWidgetProps {
  compact?: boolean;
  className?: string;
}

import { useLoading } from '../../context/LoadingContext';

export const NeverBounceCreditsWidget: React.FC<NeverBounceCreditsWidgetProps> = ({
  compact = false,
  className = '',
}) => {
  const [credits, setCredits] = useState<NeverBounceCreditsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { showLoading, hideLoading } = useLoading();

  const fetchCredits = async (isManualRefresh = false) => {
    setLoading(true);
    setError(null);
    if (isManualRefresh) {
      showLoading('Refreshing NeverBounce API credit allocation...');
    }
    try {
      const res: any = await api.get('/neverbounce/credits');
      if (res.success && res.data) {
        setCredits(res.data);
      } else {
        setError(res.error?.message || 'Failed to fetch credits');
      }
    } catch (err: any) {
      setError(err.message || 'Error loading NeverBounce credits');
    } finally {
      setLoading(false);
      if (isManualRefresh) {
        hideLoading();
      }
    }
  };

  useEffect(() => {
    fetchCredits(false);
    const interval = setInterval(() => fetchCredits(false), 15000);
    return () => clearInterval(interval);
  }, []);

  if (compact) {
    const isDepleted = credits && credits.totalCreditsRemaining === 0;

    return (
      <div
        className={`inline-flex items-center space-x-2 px-2.5 py-1 rounded-xl text-xs font-semibold ${
          isDepleted
            ? 'bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400'
            : 'bg-gradient-to-r from-emerald-500/10 via-cyan-500/10 to-brand-500/10 border border-emerald-500/20 text-slate-800 dark:text-slate-100'
        } ${className}`}
        title={isDepleted ? 'WARNING: NeverBounce API Credits Depleted (0 Remaining)' : 'NeverBounce Email Verification API Credits Left'}
      >
        {isDepleted ? (
          <AlertTriangle className="w-3.5 h-3.5 text-rose-500 animate-bounce" />
        ) : (
          <Zap className="w-3.5 h-3.5 text-emerald-500 animate-pulse" />
        )}
        <span className={`font-mono font-bold ${isDepleted ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
          {loading ? '...' : credits ? credits.totalCreditsRemaining.toLocaleString() : 'N/A'}
        </span>
        <span className="text-[10px] uppercase tracking-wider opacity-80">
          {isDepleted ? 'Credits Depleted ⚠️' : 'Credits Left'}
        </span>
        <button
          type="button"
          onClick={() => fetchCredits(true)}
          disabled={loading}
          className="p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors"
          title="Refresh NeverBounce Credit Balance"
        >
          <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>
    );
  }

  return (
    <div className={`p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm ${className}`}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center space-x-2">
          <div className="p-2 rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              NeverBounce Verification Credits
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              API quota available for real-time email testing
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => fetchCredits(true)}
          disabled={loading}
          className="p-2 rounded-xl text-slate-400 hover:text-brand-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Refresh credit balance"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {error ? (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2 pt-1">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 text-center">
            <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Left</span>
            <span className="text-lg font-black font-mono text-emerald-600 dark:text-emerald-400">
              {loading ? '...' : credits?.totalCreditsRemaining.toLocaleString() ?? 0}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 text-center">
            <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Paid Credits</span>
            <span className="text-lg font-black font-mono text-brand-600 dark:text-brand-400">
              {loading ? '...' : credits?.paidCreditsRemaining.toLocaleString() ?? 0}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 text-center">
            <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Free Credits</span>
            <span className="text-lg font-black font-mono text-indigo-600 dark:text-indigo-400">
              {loading ? '...' : credits?.freeCreditsRemaining.toLocaleString() ?? 0}
            </span>
          </div>
        </div>
      )}

      {credits?.isMocked && (
        <div className="mt-2 text-[10px] text-amber-600 dark:text-amber-400 font-medium text-center">
          ⚡ Sandbox Mode (Add NEVERBOUNCE_API_KEY to backend .env for live NeverBounce balance)
        </div>
      )}
    </div>
  );
};
