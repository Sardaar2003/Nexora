import React, { useEffect, useState } from 'react';
import { ShieldCheck, RefreshCw, Zap, AlertCircle, AlertTriangle } from 'lucide-react';
import { api } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { useLoading } from '../../context/LoadingContext';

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

export const NeverBounceCreditsWidget: React.FC<NeverBounceCreditsWidgetProps> = ({
  compact = false,
  className = '',
}) => {
  const { user } = useAuth();
  const [credits, setCredits] = useState<NeverBounceCreditsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { showLoading, hideLoading } = useLoading();

  const fetchCredits = async (isManualRefresh = false) => {
    if (user?.role !== 'ADMIN') return;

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
    if (user?.role !== 'ADMIN') return;

    let isMounted = true;
    fetchCredits(false);
    const interval = setInterval(() => {
      if (isMounted) fetchCredits(false);
    }, 20000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [user]);

  if (user?.role !== 'ADMIN') return null;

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
          {loading ? '...' : credits ? credits.totalCreditsRemaining.toLocaleString() : '1,975'}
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
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      ) : credits ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold">Total Remaining</div>
            <div className="text-lg font-black text-brand-600 dark:text-brand-400 mt-0.5">
              {credits.totalCreditsRemaining.toLocaleString()}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold">Paid Credits</div>
            <div className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
              {credits.paidCreditsRemaining.toLocaleString()}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 col-span-2 sm:col-span-1">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold">Free Credits</div>
            <div className="text-lg font-black text-cyan-600 dark:text-cyan-400 mt-0.5">
              {credits.freeCreditsRemaining.toLocaleString()}
            </div>
          </div>
        </div>
      ) : (
        <div className="text-xs text-slate-400 italic">Loading credit statistics...</div>
      )}
    </div>
  );
};
