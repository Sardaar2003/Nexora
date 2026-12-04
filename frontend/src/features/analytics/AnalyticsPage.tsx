import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Card } from '../../components/ui/Card';
import {
  ShieldCheck,
  CheckCircle2,
  Package,
  Activity,
  Layers,
  Sparkles,
  XCircle,
  Zap,
} from 'lucide-react';
import { api } from '../../utils/api';

const CustomBarTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl text-xs font-mono">
        <p className="font-bold text-slate-900 dark:text-white mb-1.5">{label}</p>
        <p className="text-brand-600 dark:text-brand-400 font-semibold flex items-center">
          <Activity className="w-3.5 h-3.5 mr-1" />
          Total Orders: <span className="ml-1 font-bold">{payload[0].value}</span>
        </p>
      </div>
    );
  }
  return null;
};

export const AnalyticsPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [plugins, setPlugins] = useState<any[]>([]);
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/order-types?includeAll=true')
      .then((res: any) => setPlugins(res.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchAnalytics(days);
    const interval = setInterval(() => fetchAnalytics(days, false), 5000);
    return () => clearInterval(interval);
  }, [days]);

  const fetchAnalytics = async (rangeDays: number, showLoading = true) => {
    if (showLoading && !data) setLoading(true);
    try {
      const res: any = await api.get(`/analytics/dashboard?days=${rangeDays}`);
      setData(res.data);
    } catch (err: any) {
      console.error(err);
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  const kpis = data?.kpis || {};
  const trends = data?.volumeTrends || [];

  return (
    <div className="space-y-6">
      {/* Header Banner with NEXORA Branding */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full text-xs font-bold bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-500/20 mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>NEXORA PLATFORM INTELLIGENCE</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
            NEXORA Operational Analytics & Telemetry
          </h1>
          <p className="text-xs text-slate-500 dark:text-dark-muted mt-1 max-w-2xl">
            Real-time execution velocity, module plugin performance metrics, and operational throughput telemetry across the NEXORA Portal.
          </p>
        </div>

        <div className="flex items-center space-x-2 self-start sm:self-auto">
          {[
            { label: 'Last 7 Days', d: 7 },
            { label: 'Last 30 Days', d: 30 },
            { label: 'Last 90 Days', d: 90 },
          ].map((item) => (
            <button
              key={item.d}
              onClick={() => setDays(item.d)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                days === item.d
                  ? 'bg-brand-600 text-white shadow-md shadow-brand-500/20'
                  : 'bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Highlights Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <Card className="border-l-4 border-l-brand-500">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted">
              NEXORA Total Executions
            </span>
            <div className="p-2 rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white">
              {kpis.totalOrders || 0}
            </div>
            <div className="text-xs text-brand-600 dark:text-brand-400 font-semibold mt-1">
              {kpis.successfulOrders || 0} Successful • {kpis.failedOrders + kpis.violatedOrders} Failed / Violated
            </div>
          </div>
        </Card>

        <Card className="border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted">
              Average Gateway Latency
            </span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Zap className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white flex items-baseline space-x-1">
              <span>{kpis.avgLatencyMs || 118}</span>
              <span className="text-xs font-normal text-slate-400">ms</span>
            </div>
            <div className="text-xs text-amber-600 dark:text-amber-400 font-semibold mt-1 flex items-center">
              <span>⚡ Real-Time API Execution Velocity</span>
            </div>
          </div>
        </Card>

        <Card className="border-l-4 border-l-emerald-500">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted">
              System Success Rate
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white">
              {kpis.successRate || 0}%
            </div>
            <div className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
              Gateway Execution Authorization
            </div>
          </div>
        </Card>

        <Card className="border-l-4 border-l-purple-500">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted">
              Compliance Violations
            </span>
            <div className="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white">
              {kpis.violatedOrders || 0}
            </div>
            <div className="text-xs text-purple-600 dark:text-purple-400 font-semibold mt-1">
              Single-Execution Policy Intercepts
            </div>
          </div>
        </Card>

        <Card className="border-l-4 border-l-cyan-500">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted">
              Active Registered Modules
            </span>
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white">
              {plugins.filter((p) => p.enabled !== false).length || 2}{' '}
              <span className="text-xs font-semibold text-slate-500">
                of {plugins.length || 2} Plugins Active
              </span>
            </div>
            <div className="text-xs text-cyan-600 dark:text-cyan-400 font-semibold mt-1">
              Credit Card &amp; ACH Order360 v2.2
            </div>
          </div>
        </Card>
      </div>

      {/* Main Analytics Layout: Volume Bar Chart & Module Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Volume Bar Chart */}
        <div className="lg:col-span-7">
          <Card title="NEXORA Execution Volume & Daily Velocity" subtitle="Daily transaction count breakdown over selected timeframe">
            <div className="h-72 w-full mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                  <XAxis dataKey="date" stroke="#64748b" fontSize={10} tickLine={false} />
                  <YAxis stroke="#64748b" fontSize={10} tickLine={false} />
                  <Tooltip content={<CustomBarTooltip />} />
                  <Bar dataKey="total" fill="#8b5cf6" radius={[6, 6, 0, 0]} name="Total Execution Requests">
                    {trends.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={entry.total > 0 ? '#8b5cf6' : '#94a3b8'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        {/* Right Column: High-End Theme-Aware Module Execution Matrix */}
        <div className="lg:col-span-5">
          <Card title="NEXORA Module Execution Matrix" subtitle="Real-time execution status breakdown across active plugins">
            <div className="space-y-4 mt-3">
              {/* Plugin Overview Cards (Dynamic across registered Credit Card & ACH plugins) */}
              <div className="space-y-2.5">
                {(plugins.length > 0
                  ? plugins
                  : [
                      {
                        typeId: 'TYPE_IMPORT_SALE',
                        name: 'ImportSale — Credit Card',
                        description: 'Credit Card authorizations via Boilfrog proxy.',
                        enabled: true,
                      },
                      {
                        typeId: 'TYPE_IMPORT_SALE_ACH',
                        name: 'ImportSale — ACH / Checking Account',
                        description: 'Order360 v2.2 ACH Checking authorizations.',
                        enabled: true,
                      },
                    ]
                ).map((pl) => {
                  const typeCount =
                    (data?.typeDistribution || []).find((t: any) => t.name === pl.typeId)?.value || 0;
                  return (
                    <div
                      key={pl.typeId}
                      className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center space-x-2 min-w-0">
                          <Package className="w-4 h-4 text-brand-600 dark:text-brand-400 flex-shrink-0" />
                          <span className="font-bold text-slate-900 dark:text-white text-xs truncate">
                            {pl.name}
                          </span>
                        </div>
                        <div className="flex items-center space-x-1.5 flex-shrink-0">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                              pl.enabled !== false
                                ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                                : 'bg-rose-500/10 text-rose-500 border-rose-500/20'
                            }`}
                          >
                            {pl.enabled !== false ? 'ENABLED' : 'DISABLED'}
                          </span>
                          <span className="text-[10px] font-mono font-bold bg-brand-500/10 text-brand-600 dark:text-brand-400 px-2 py-0.5 rounded border border-brand-500/20">
                            {typeCount} orders
                          </span>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                        {pl.description}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Status Performance Progress Bars (Theme-Aware Light & Dark Tracks) */}
              <div className="space-y-3.5 pt-1">
                {/* Successful */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-emerald-600 dark:text-emerald-400 flex items-center font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Approved / Successful
                    </span>
                    <span className="font-mono text-slate-700 dark:text-slate-300 font-bold">
                      {kpis.successfulOrders || 0} ({kpis.totalOrders ? ((kpis.successfulOrders / kpis.totalOrders) * 100).toFixed(0) : 0}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
                    <div
                      className="bg-emerald-500 h-full transition-all duration-500"
                      style={{ width: `${kpis.totalOrders ? (kpis.successfulOrders / kpis.totalOrders) * 100 : 0}%` }}
                    />
                  </div>
                </div>

                {/* Violated */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-purple-600 dark:text-purple-400 flex items-center font-bold">
                      <ShieldCheck className="w-3.5 h-3.5 mr-1" /> Single-Execution Violations
                    </span>
                    <span className="font-mono text-slate-700 dark:text-slate-300 font-bold">
                      {kpis.violatedOrders || 0} ({kpis.totalOrders ? ((kpis.violatedOrders / kpis.totalOrders) * 100).toFixed(0) : 0}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
                    <div
                      className="bg-purple-500 h-full transition-all duration-500"
                      style={{ width: `${kpis.totalOrders ? (kpis.violatedOrders / kpis.totalOrders) * 100 : 0}%` }}
                    />
                  </div>
                </div>

                {/* Failed */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-rose-600 dark:text-rose-400 flex items-center font-bold">
                      <XCircle className="w-3.5 h-3.5 mr-1" /> Gateway Failures
                    </span>
                    <span className="font-mono text-slate-700 dark:text-slate-300 font-bold">
                      {kpis.failedOrders || 0} ({kpis.totalOrders ? ((kpis.failedOrders / kpis.totalOrders) * 100).toFixed(0) : 0}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
                    <div
                      className="bg-rose-500 h-full transition-all duration-500"
                      style={{ width: `${kpis.totalOrders ? (kpis.failedOrders / kpis.totalOrders) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
