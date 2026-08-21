import React, { useState } from 'react';
import { CheckCircle2, XCircle, AlertTriangle, RefreshCw, Sparkles, Check } from 'lucide-react';
import { api } from '../../utils/api';

export interface NeverBounceResult {
  email: string;
  result: 'valid' | 'invalid' | 'disposable' | 'catch_all' | 'unknown';
  isValid: boolean;
  flags?: string[];
  suggestedCorrection?: string;
  isMocked?: boolean;
  message?: string;
}

interface NeverBounceEmailTesterProps {
  value: string;
  onChange: (val: string) => void;
  onValidated?: (result: NeverBounceResult) => void;
  label?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
}

import { useLoading } from '../../context/LoadingContext';

export const NeverBounceEmailTester: React.FC<NeverBounceEmailTesterProps> = ({
  value,
  onChange,
  onValidated,
  label = 'Email Address',
  placeholder = 'user@example.com',
  required = false,
  disabled = false,
  className = '',
}) => {
  const [loading, setLoading] = useState(false);
  const [verificationResult, setVerificationResult] = useState<NeverBounceResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { showLoading, hideLoading } = useLoading();

  const handleVerify = async () => {
    if (!value || !value.trim()) {
      setError('Please enter an email address to verify.');
      setVerificationResult(null);
      return;
    }

    setLoading(true);
    setError(null);
    showLoading(`Validating email address (${value.trim()}) with NeverBounce...`);

    try {
      const res: any = await api.post('/neverbounce/verify', { email: value.trim() });
      if (res.success && res.data) {
        const data: NeverBounceResult = res.data;
        setVerificationResult(data);
        onValidated?.(data);

        // Auto-populate the valid email or suggested correction into parent form
        if (data.isValid && data.email) {
          onChange(data.email);
        } else if (data.suggestedCorrection) {
          // If a typo was found, auto-populate the corrected email
          onChange(data.suggestedCorrection);
        }
      } else {
        setError(res.error?.message || 'Verification failed');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to connect to verification server');
    } finally {
      setLoading(false);
      hideLoading();
    }
  };

  const applySuggestedCorrection = (correctedEmail: string) => {
    onChange(correctedEmail);
    setVerificationResult((prev) => (prev ? { ...prev, email: correctedEmail, isValid: true, result: 'valid', suggestedCorrection: undefined } : null));
  };

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      <div className="relative flex items-center gap-2">
        <div className="relative flex-1">
          <input
            type="email"
            value={value}
            disabled={disabled}
            onChange={(e) => {
              onChange(e.target.value);
              if (verificationResult) setVerificationResult(null);
              if (error) setError(null);
            }}
            placeholder={placeholder}
            className={`w-full rounded-xl border px-3.5 py-2.5 text-xs font-medium bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 transition-all ${
              verificationResult?.isValid
                ? 'border-emerald-500/80 focus:ring-emerald-500/20 pr-8'
                : verificationResult && !verificationResult.isValid
                ? 'border-rose-500/80 focus:ring-rose-500/20'
                : 'border-slate-300 dark:border-slate-700 focus:border-brand-500 focus:ring-brand-500/20'
            }`}
          />
          {verificationResult?.isValid && (
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 text-emerald-500" title="NeverBounce Validated & Auto-Populated">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleVerify}
          disabled={loading || !value || disabled}
          className={`flex-shrink-0 inline-flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm ${
            verificationResult?.isValid
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20'
              : 'bg-gradient-to-r from-brand-600 to-indigo-600 hover:from-brand-700 hover:to-indigo-700 text-white'
          }`}
        >
          {loading ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          ) : verificationResult?.isValid ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-white" />
          ) : (
            <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
          )}
          <span>
            {loading
              ? 'Testing...'
              : verificationResult?.isValid
              ? 'Verified'
              : 'Verify Email'}
          </span>
        </button>
      </div>

      {/* Suggested Typo Correction Notice */}
      {verificationResult?.suggestedCorrection && (
        <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs flex items-center justify-between">
          <div className="flex items-center space-x-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0" />
            <span>Did you mean <strong>{verificationResult.suggestedCorrection}</strong>?</span>
          </div>
          <button
            type="button"
            onClick={() => applySuggestedCorrection(verificationResult.suggestedCorrection!)}
            className="px-2 py-1 rounded bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold transition-colors flex items-center space-x-1"
          >
            <Check className="w-3 h-3" />
            <span>Auto-Populate</span>
          </button>
        </div>
      )}

      {/* Verification Status Badge */}
      {verificationResult && !verificationResult.suggestedCorrection && (
        <div className="flex items-center space-x-2 pt-0.5">
          {verificationResult.isValid ? (
            <div className="inline-flex items-center space-x-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-lg">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Valid & Auto-Populated by NeverBounce</span>
              {verificationResult.isMocked && <span className="opacity-75 text-[10px] ml-1">(Sandbox Mode)</span>}
            </div>
          ) : verificationResult.result === 'disposable' ? (
            <div className="inline-flex items-center space-x-1 text-[11px] font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-lg">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Disposable / Temporary Email Detected</span>
            </div>
          ) : (
            <div className="inline-flex items-center space-x-1 text-[11px] font-bold text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 px-2.5 py-1 rounded-lg">
              <XCircle className="w-3.5 h-3.5" />
              <span>Invalid Email Address ({verificationResult.result})</span>
            </div>
          )}
        </div>
      )}

      {error && (
        <p className="text-[11px] font-medium text-rose-500 flex items-center space-x-1">
          <XCircle className="w-3 h-3 flex-shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
};
