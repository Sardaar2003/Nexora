import React, { useEffect, useState } from 'react';
import { Card } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import {
  AlertTriangle,
  ShieldAlert,
  CreditCard,
  ServerCrash,
  FileCheck,
  Clock,
  Lock,
  Filter,
  RefreshCw,
  Info,
  Calendar,
  Layers,
  User,
  ChevronDown,
  Check,
  Eye,
  FileText,
  X,
  Terminal,
  ArrowRight,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { api } from '../../utils/api';

export const failureCategoryConfig: Record<
  string,
  { label: string; badgeBg: string; textColor: string; borderColor: string; icon: React.FC<any>; description: string }
> = {
  POLICY_DUPLICATE_VIOLATION: {
    label: 'Policy Duplicate Violation',
    badgeBg: 'bg-purple-500/10 dark:bg-purple-950/30',
    textColor: 'text-purple-700 dark:text-purple-300',
    borderColor: 'border-purple-500/30',
    icon: ShieldAlert,
    description: 'Single-execution product policy intercept. Duplicate order attempt blocked prior to gateway.',
  },
  GATEWAY_DECLINED: {
    label: 'Gateway Declined',
    badgeBg: 'bg-amber-500/10 dark:bg-amber-950/30',
    textColor: 'text-amber-700 dark:text-amber-300',
    borderColor: 'border-amber-500/30',
    icon: CreditCard,
    description: 'Issuer bank or upstream processor refused transaction (Insufficient funds, Fraud filter).',
  },
  GATEWAY_EXECUTION_FAILURE: {
    label: 'Gateway Execution Failure',
    badgeBg: 'bg-rose-500/10 dark:bg-rose-950/30',
    textColor: 'text-rose-700 dark:text-rose-300',
    borderColor: 'border-rose-500/30',
    icon: ServerCrash,
    description: 'Upstream gateway server outage, HTTP 5xx responses, or XML-Proxy connection resets.',
  },
  SCHEMA_VALIDATION_ERROR: {
    label: 'Schema Validation Error',
    badgeBg: 'bg-sky-500/10 dark:bg-sky-950/30',
    textColor: 'text-sky-700 dark:text-sky-300',
    borderColor: 'border-sky-500/30',
    icon: FileCheck,
    description: 'Pre-flight checksum failure (Luhn card algorithm, ABA routing validation, missing fields).',
  },
  SYSTEM_TIMEOUT_ERROR: {
    label: 'System Timeout',
    badgeBg: 'bg-orange-500/10 dark:bg-orange-950/30',
    textColor: 'text-orange-700 dark:text-orange-300',
    borderColor: 'border-orange-500/30',
    icon: Clock,
    description: 'Execution duration exceeded configured maximum timeout threshold (>5000ms).',
  },
  AUTH_PERMISSION_DENIED: {
    label: 'Auth / Permission Denied',
    badgeBg: 'bg-slate-500/10 dark:bg-slate-800/40',
    textColor: 'text-slate-700 dark:text-slate-300',
    borderColor: 'border-slate-500/30',
    icon: Lock,
    description: 'Blocked due to unapproved account status, disabled user, or active session eviction.',
  },
};

interface FailureAnalysisProps {
  rangeDays?: number;
}

export const FailureAnalysisDashboard: React.FC<FailureAnalysisProps> = ({ rangeDays = 30 }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [days, setDays] = useState<number>(rangeDays);
  const [isDropdownOpen, setIsDropdownOpen] = useState<boolean>(false);
  const [selectedDiagnosticOrder, setSelectedDiagnosticOrder] = useState<any>(null);

  const dropdownRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchFailureData = async (daysVal: number, catFilter: string, showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      let url = `/analytics/failure-analysis?days=${daysVal}`;
      if (catFilter !== 'ALL') {
        url += `&category=${catFilter}`;
      }
      const res: any = await api.get(url);
      setData(res.data);
    } catch (err) {
      console.error('Failed to fetch failure analysis telemetry:', err);
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  useEffect(() => {
    fetchFailureData(days, selectedCategory);
  }, [days, selectedCategory]);

  const kpis = data?.kpis || {};
  const breakdown = data?.categoryBreakdown || [];
  const dailyTrends = data?.dailyTrends || [];
  const recentFailures = data?.recentFailures || [];

  const currentCategoryLabel =
    selectedCategory === 'ALL'
      ? 'All Failure Categories'
      : failureCategoryConfig[selectedCategory]?.label || selectedCategory;

  return (
    <div className="space-y-6">
      {/* Controls & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-dark-card p-4 rounded-2xl border border-slate-200 dark:border-dark-border shadow-sm">
        <div className="flex items-center space-x-2 relative" ref={dropdownRef}>
          <Filter className="w-4 h-4 text-brand-500" />
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Category Filter:</span>
          
          {/* Custom Rounded Dropdown Trigger */}
          <button
            type="button"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="flex items-center space-x-2 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800/80 transition-all focus:outline-none focus:ring-2 focus:ring-brand-500/50"
          >
            <span>{currentCategoryLabel}</span>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isDropdownOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* Custom Rounded Popover Menu */}
          {isDropdownOpen && (
            <div className="absolute left-24 top-10 z-50 w-64 p-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl backdrop-blur-md animate-in fade-in zoom-in-95 duration-150">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('ALL');
                  setIsDropdownOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                  selectedCategory === 'ALL'
                    ? 'bg-brand-500/10 text-brand-600 dark:text-brand-400'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center space-x-2">
                  <Filter className="w-3.5 h-3.5" />
                  <span>All Failure Categories</span>
                </div>
                {selectedCategory === 'ALL' && <Check className="w-3.5 h-3.5 text-brand-500" />}
              </button>

              <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

              <div className="space-y-0.5">
                {Object.entries(failureCategoryConfig).map(([key, cfg]) => {
                  const ItemIcon = cfg.icon;
                  const isSelected = selectedCategory === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(key);
                        setIsDropdownOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                        isSelected
                          ? `${cfg.badgeBg} ${cfg.textColor}`
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center space-x-2 truncate">
                        <ItemIcon className={`w-3.5 h-3.5 flex-shrink-0 ${cfg.textColor}`} />
                        <span className="truncate">{cfg.label}</span>
                      </div>
                      {isSelected && <Check className={`w-3.5 h-3.5 flex-shrink-0 ${cfg.textColor}`} />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center space-x-2">
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center">
            <Calendar className="w-3.5 h-3.5 mr-1" /> Time Horizon:
          </span>
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                days === d
                  ? 'bg-brand-600 text-white shadow-md shadow-brand-500/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {d} Days
            </button>
          ))}
          <button
            onClick={() => fetchFailureData(days, selectedCategory, true)}
            className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-brand-500 transition-colors"
            title="Refresh Telemetry"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-brand-500' : ''}`} />
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-l-4 border-l-rose-500">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted">
              Total Failures Analyzed
            </span>
            <div className="p-2 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white">
              {kpis.totalFailures || 0}
            </div>
            <div className="text-xs text-rose-600 dark:text-rose-400 font-semibold mt-1">
              Categorized System Intercepts
            </div>
          </div>
        </Card>

        <Card className="border-l-4 border-l-purple-500">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted">
              Policy Duplicate Intercepts
            </span>
            <div className="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
              <ShieldAlert className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white">
              {kpis.policyViolationsCount || 0}
            </div>
            <div className="text-xs text-purple-600 dark:text-purple-400 font-semibold mt-1">
              Single-Execution Policy Blocks
            </div>
          </div>
        </Card>

        <Card className="border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted">
              Gateway Declines
            </span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white">
              {kpis.gatewayDeclinesCount || 0}
            </div>
            <div className="text-xs text-amber-600 dark:text-amber-400 font-semibold mt-1">
              Issuer Card / Account Refusals
            </div>
          </div>
        </Card>

        <Card className="border-l-4 border-l-sky-500">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted">
              Schema Validation Failures
            </span>
            <div className="p-2 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
              <FileCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white">
              {kpis.validationErrorsCount || 0}
            </div>
            <div className="text-xs text-sky-600 dark:text-sky-400 font-semibold mt-1">
              Pre-flight Luhn & ABA Checksums
            </div>
          </div>
        </Card>
      </div>

      {/* Main Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Daily Failure Velocity Chart */}
        <div className="lg:col-span-7">
          <Card title="Daily Failure Velocity by Time Window" subtitle="Automated failure tracking across all active integration channels">
            <div className="h-72 w-full mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyTrends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                  <XAxis dataKey="date" stroke="#64748b" fontSize={10} tickLine={false} />
                  <YAxis stroke="#64748b" fontSize={10} tickLine={false} />
                  <Tooltip
                    content={({ active, payload, label }: any) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl text-xs font-mono">
                            <p className="font-bold text-slate-900 dark:text-white mb-1.5">{label}</p>
                            <p className="text-rose-600 dark:text-rose-400 font-semibold">
                              Total Failures: {payload[0].value}
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="totalFailures" fill="#f43f5e" radius={[6, 6, 0, 0]}>
                    {dailyTrends.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={entry.totalFailures > 0 ? '#f43f5e' : '#64748b'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        {/* Category Breakdown Matrix */}
        <div className="lg:col-span-5">
          <Card title="Failure Category Breakdown Matrix" subtitle="Categorized percentage distribution of order failures">
            <div className="space-y-3.5 mt-3">
              {breakdown.map((item: any) => {
                const cfg = failureCategoryConfig[item.categoryKey] || {
                  label: item.categoryKey,
                  badgeBg: 'bg-slate-500/10',
                  textColor: 'text-slate-600 dark:text-slate-400',
                  borderColor: 'border-slate-500/20',
                  icon: Info,
                };
                const IconComponent = cfg.icon;

                return (
                  <div key={item.categoryKey} className="space-y-1.5">
                    <div className="flex justify-between items-center text-xs font-semibold">
                      <span className={`flex items-center font-bold ${cfg.textColor}`}>
                        <IconComponent className="w-3.5 h-3.5 mr-1.5 flex-shrink-0" />
                        {cfg.label}
                      </span>
                      <span className="font-mono text-slate-700 dark:text-slate-300 font-bold">
                        {item.count} ({item.percentage}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-200 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-500 ${
                          item.categoryKey === 'POLICY_DUPLICATE_VIOLATION'
                            ? 'bg-purple-500'
                            : item.categoryKey === 'GATEWAY_DECLINED'
                            ? 'bg-amber-500'
                            : item.categoryKey === 'GATEWAY_EXECUTION_FAILURE'
                            ? 'bg-rose-500'
                            : item.categoryKey === 'SCHEMA_VALIDATION_ERROR'
                            ? 'bg-sky-500'
                            : item.categoryKey === 'SYSTEM_TIMEOUT_ERROR'
                            ? 'bg-orange-500'
                            : 'bg-slate-500'
                        }`}
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>

      {/* Categorized Failure Log Table */}
      <Card title="Categorized Failure Telemetry Log" subtitle="Detailed audit trail with root causes and error classifications">
        <div className="overflow-x-auto mt-2">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-dark-border text-slate-400 dark:text-dark-muted font-bold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-3">Order ID</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3">Customer Ref</th>
                <th className="py-3 px-3">Submitted By</th>
                <th className="py-3 px-3">Root Cause / Diagnostic Note</th>
                <th className="py-3 px-3">Timestamp</th>
                <th className="py-3 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-mono">
              {recentFailures.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500 dark:text-slate-400 text-xs">
                    No failure records found matching current category filter and time range.
                  </td>
                </tr>
              ) : (
                recentFailures.map((fail: any) => {
                  const cfg = failureCategoryConfig[fail.failureCategory] || {
                    label: fail.failureCategory,
                    badgeBg: 'bg-slate-500/10',
                    textColor: 'text-slate-600',
                    borderColor: 'border-slate-500/20',
                    icon: Info,
                  };
                  const CatIcon = cfg.icon;
                  const userName = fail.user ? `${fail.user.firstName || ''} ${fail.user.lastName || ''}`.trim() || fail.user.email : 'System';

                  return (
                    <tr key={fail._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-3 font-bold text-brand-600 dark:text-brand-400 whitespace-nowrap">
                        {fail.orderId}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[10px] font-bold border ${cfg.badgeBg} ${cfg.textColor} ${cfg.borderColor}`}
                        >
                          <CatIcon className="w-3 h-3 mr-1" />
                          {cfg.label}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {fail.customerReference}
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap font-sans">
                        <div className="flex items-center space-x-1">
                          <User className="w-3 h-3 text-slate-400" />
                          <span>{userName}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-400 max-w-xs truncate font-sans text-[11px]" title={fail.errorDetails}>
                        {fail.errorDetails}
                      </td>
                      <td className="py-3 px-3 text-slate-400 whitespace-nowrap text-[10px]">
                        {new Date(fail.createdAt).toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap font-sans">
                        <button
                          type="button"
                          onClick={() => setSelectedDiagnosticOrder(fail)}
                          className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-brand-500/10 text-brand-600 dark:text-brand-400 hover:bg-brand-500/20 transition-all border border-brand-500/20"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Inspect</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Failure Diagnostic & Root Cause Report Modal */}
      <Modal
        isOpen={!!selectedDiagnosticOrder}
        onClose={() => setSelectedDiagnosticOrder(null)}
        title={`Failure Diagnostic: Order ${selectedDiagnosticOrder?.orderId || ''}`}
        subtitle="Detailed root cause breakdown, error category, and remediation analysis."
        maxWidth="2xl"
      >
        {selectedDiagnosticOrder && (
          <div className="space-y-4 text-xs font-sans">
            {/* Header Status Banner */}
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <AlertTriangle className="w-5 h-5 text-rose-400 flex-shrink-0" />
                  <span className="font-bold text-sm text-white">Execution Intercepted / Failed</span>
                </div>
                <span className="px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold bg-rose-950/60 text-rose-300 border border-rose-500/30">
                  STATUS: {selectedDiagnosticOrder.status}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed font-mono">
                Order Reference: <strong className="text-white">{selectedDiagnosticOrder.customerReference}</strong> | Order Type: <strong className="text-cyan-400">{selectedDiagnosticOrder.orderType}</strong>
              </p>
            </div>

            {/* Failure Classification */}
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-slate-400 text-xs font-bold uppercase tracking-wider">Failure Category Classification:</span>
                <span className="font-bold text-xs text-purple-400 font-mono">
                  {failureCategoryConfig[selectedDiagnosticOrder.failureCategory]?.label || selectedDiagnosticOrder.failureCategory}
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {failureCategoryConfig[selectedDiagnosticOrder.failureCategory]?.description || 'System intercepted standard execution.'}
              </p>
            </div>

            {/* Diagnostic Trace / Raw Error Message */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 font-mono space-y-2">
              <div className="flex items-center justify-between text-slate-400 border-b border-slate-800 pb-2 text-[10px] uppercase font-bold tracking-wider">
                <div className="flex items-center space-x-1.5">
                  <Terminal className="w-3.5 h-3.5 text-rose-400" />
                  <span>Upstream Gateway Error Trace</span>
                </div>
                <span>{new Date(selectedDiagnosticOrder.createdAt).toLocaleString()}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-black/60 border border-slate-900 text-rose-400 font-mono text-[11px] whitespace-pre-wrap break-all">
                {selectedDiagnosticOrder.errorDetails || 'No additional error detail recorded.'}
              </div>
            </div>

            {/* Actionable Remediation Guidance */}
            <div className="p-4 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-200 space-y-2">
              <h4 className="font-bold text-xs text-cyan-400 flex items-center">
                <Check className="w-4 h-4 mr-1.5" /> Actionable Remediation Recommendation
              </h4>
              <p className="text-[11px] leading-relaxed text-slate-300">
                {selectedDiagnosticOrder.failureCategory === 'POLICY_DUPLICATE_VIOLATION'
                  ? 'Order execution was blocked by the single-execution policy guard. Ensure a unique TRACKINGID UUID or wait 5 seconds before re-trying.'
                  : selectedDiagnosticOrder.failureCategory === 'SCHEMA_VALIDATION_ERROR'
                  ? 'Pre-flight checksum or input schema validation failed. Re-verify credit card number (Luhn) or routing number (ABA) before re-submitting.'
                  : selectedDiagnosticOrder.failureCategory === 'GATEWAY_DECLINED'
                  ? 'Issuer bank declined transaction. Confirm billing address, ZIP code, or account balance with customer.'
                  : selectedDiagnosticOrder.failureCategory === 'SYSTEM_TIMEOUT_ERROR'
                  ? 'Upstream gateway timed out (502 / >30s). For Order360 ACH sales, DO NOT resend — confirm status with support@order360.io using TRACKINGID and RequestId first.'
                  : 'Review order payload parameters and retry submission or contact platform administrator.'}
              </p>
            </div>

            <div className="flex justify-end pt-2">
              <Button icon={X} onClick={() => setSelectedDiagnosticOrder(null)}>
                Close Diagnostic Report
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
