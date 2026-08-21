import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Users,
  Clock,
  ShieldCheck,
  Activity,
  Zap,
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { api } from '../../utils/api';

const CustomAreaTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl text-xs font-mono">
        <p className="font-bold text-slate-900 dark:text-white mb-1.5">{label}</p>
        <div className="space-y-1">
          <p className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center">
            <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
            Success: <span className="ml-1 font-bold">{payload[0]?.value || 0}</span>
          </p>
          <p className="text-rose-600 dark:text-rose-400 font-semibold flex items-center">
            <AlertTriangle className="w-3.5 h-3.5 mr-1" />
            Failed / Violated: <span className="ml-1 font-bold">{payload[1]?.value || 0}</span>
          </p>
        </div>
      </div>
    );
  }
  return null;
};

export const AdminDashboard: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [rangeDays, setRangeDays] = useState(30);

  useEffect(() => {
    fetchDashboard(rangeDays);
    const interval = setInterval(() => {
      fetchDashboard(rangeDays, false);
    }, 5000); // 5s live polling for instant real-time KPI updates
    return () => clearInterval(interval);
  }, [rangeDays]);

  const fetchDashboard = async (days: number, showLoading = true) => {
    if (showLoading && !data) setLoading(true);
    try {
      const res: any = await api.get(`/analytics/dashboard?days=${days}`);
      setData(res.data);
    } catch (err: any) {
      console.error(err);
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-64 bg-slate-300 dark:bg-slate-800 rounded-lg" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-slate-300 dark:bg-slate-800 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const trends = data?.volumeTrends || [];

  return (
    <div className="space-y-6">
      {/* Header & Date Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 flex items-center">
            NEXORA Enterprise Dashboard
            <span className="ml-3 px-2.5 py-0.5 rounded-full text-xs font-bold bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-500/20">
              ADMIN SCOPE
            </span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-dark-muted mt-1">
            System-wide order execution metrics, user distribution, and real-time integration logs (Auto-Refreshes live).
          </p>
        </div>

        <div className="flex items-center space-x-2">
          {[
            { label: 'Today', days: 1 },
            { label: 'Last 7 Days', days: 7 },
            { label: 'Last 30 Days', days: 30 },
            { label: 'Last 90 Days', days: 90 },
          ].map((item) => (
            <button
              key={item.days}
              onClick={() => setRangeDays(item.days)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                rangeDays === item.days
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Pending Registration Approval Alert Banner */}
      {kpis.pendingApprovalUsers > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border-2 border-amber-500/30 flex items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center space-x-3">
            <Clock className="w-6 h-6 text-amber-500 animate-pulse flex-shrink-0" />
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                {kpis.pendingApprovalUsers} Registration Request{kpis.pendingApprovalUsers > 1 ? 's' : ''} Pending Approval
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                New members registered and are waiting for your approval to gain login access.
              </p>
            </div>
          </div>
          <Link to="/users">
            <Button size="sm" className="bg-amber-600 hover:bg-amber-700 text-white font-bold whitespace-nowrap" icon={ShieldCheck}>
              Review Approvals
            </Button>
          </Link>
        </div>
      )}

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <Card className="border-l-4 border-l-emerald-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-dark-muted uppercase tracking-wider">
              Total Orders Executed
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-500">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white">
              {kpis.totalOrders || 0}
            </div>
            <div className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold mt-1 flex items-center">
              <TrendingUp className="w-3.5 h-3.5 mr-1" />
              {kpis.successfulOrders || 0} Approved • {kpis.failedOrders + kpis.violatedOrders} Failed / Violated
            </div>
          </div>
        </Card>

        <Card className="border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-dark-muted uppercase tracking-wider">
              Avg Gateway Latency
            </span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
              <Zap className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white flex items-baseline space-x-1">
              <span>{kpis.avgLatencyMs || 118}</span>
              <span className="text-xs font-normal text-slate-400">ms</span>
            </div>
            <div className="text-xs text-amber-600 dark:text-amber-400 font-semibold mt-1 flex items-center">
              ⚡ Real-Time Velocity
            </div>
          </div>
        </Card>

        <Card className="border-l-4 border-l-brand-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-dark-muted uppercase tracking-wider">
              Overall Success Rate
            </span>
            <div className="p-2 rounded-xl bg-brand-500/10 text-brand-500">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white">
              {kpis.successRate}%
            </div>
            <div className="text-xs text-slate-500 dark:text-dark-muted mt-1">
              {kpis.successfulOrders} successful / {kpis.failedOrders + kpis.violatedOrders} failed
            </div>
          </div>
        </Card>

        <Card className="border-l-4 border-l-cyan-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-dark-muted uppercase tracking-wider">
              Users / Groups
            </span>
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-500">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white">
              {kpis.activeUsers} <span className="text-xs font-normal text-slate-500">/ {kpis.totalGroups} groups</span>
            </div>
            <div className="text-xs text-amber-600 dark:text-amber-400 font-semibold mt-1">
              {kpis.pendingApprovalUsers || 0} pending approval
            </div>
          </div>
        </Card>

        <Card className="border-l-4 border-l-rose-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-dark-muted uppercase tracking-wider">
              Pending / Violations
            </span>
            <div className="p-2 rounded-xl bg-rose-500/10 text-rose-500">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white">
              {kpis.pendingOrders} <span className="text-xs font-normal text-slate-500">pending</span>
            </div>
            <div className="text-xs text-rose-500 font-medium mt-1">
              {kpis.violatedOrders} compliance violations
            </div>
          </div>
        </Card>
      </div>

      {/* Chart Section */}
      <Card title="Order Processing Volume & Execution Trends" subtitle="Daily execution history over selected timeframe">
        <div className="h-72 w-full mt-4">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trends} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colorSuccess" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorFailed" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ef4444" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
              <XAxis dataKey="date" stroke="#64748b" fontSize={11} tickLine={false} />
              <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
              <Tooltip content={<CustomAreaTooltip />} />
              <Area type="monotone" dataKey="success" stroke="#10b981" fillOpacity={1} fill="url(#colorSuccess)" name="Success" />
              <Area type="monotone" dataKey="failed" stroke="#ef4444" fillOpacity={1} fill="url(#colorFailed)" name="Failed" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
};
