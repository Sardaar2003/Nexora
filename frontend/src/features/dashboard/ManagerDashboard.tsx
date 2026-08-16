import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, AlertTriangle, Users, ArrowUpRight } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { api } from '../../utils/api';

export const ManagerDashboard: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/analytics/dashboard?days=30')
      .then((res: any) => setData(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="h-48 bg-slate-300 dark:bg-slate-800 rounded-xl animate-pulse" />;
  }

  const kpis = data?.kpis || {};
  const members = data?.memberPerformance || [];
  const recentOrders = data?.recentOrders || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 flex items-center">
          Group Operations Dashboard
          <span className="ml-3 px-2.5 py-0.5 rounded-full text-xs font-bold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
            MANAGER SCOPE
          </span>
        </h1>
        <p className="text-xs text-slate-500 dark:text-dark-muted mt-1">
          Operational activity and order execution metrics restricted to your assigned group members.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Orders Executed</div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">
            {kpis.successfulOrders || 0}
          </div>
          <div className="text-xs text-emerald-500 mt-1">Out of {kpis.totalOrders || 0} total group orders</div>
        </Card>

        <Card>
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Group Success Rate</div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">
            {kpis.successRate}%
          </div>
          <div className="text-xs text-emerald-500 mt-1">{kpis.successfulOrders} successful transfers</div>
        </Card>

        <Card>
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Group Members</div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">
            {kpis.totalMembers || 0}
          </div>
          <div className="text-xs text-slate-500 mt-1">Assigned group team</div>
        </Card>

        <Card>
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Failed / Flagged</div>
          <div className="text-2xl font-black text-rose-500 mt-2">
            {kpis.failedOrders || 0}
          </div>
          <div className="text-xs text-slate-500 mt-1">Requires review</div>
        </Card>
      </div>

      {/* Member Activity Breakdown */}
      <Card title="Group Member Performance Matrix" subtitle="Order activity breakdown per assigned member">
        <div className="overflow-x-auto mt-4">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 dark:bg-slate-900 text-slate-500 font-semibold border-b border-slate-200 dark:border-slate-800 uppercase tracking-wider">
              <tr>
                <th className="p-3">Member Name</th>
                <th className="p-3">Email</th>
                <th className="p-3 text-center">Total Orders</th>
                <th className="p-3 text-center">Success</th>
                <th className="p-3 text-center">Failed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {members.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-4 text-center text-slate-500">No member activity recorded.</td>
                </tr>
              ) : (
                members.map((m: any, idx: number) => (
                  <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-900/40">
                    <td className="p-3 font-semibold text-slate-900 dark:text-slate-100">{m.memberName}</td>
                    <td className="p-3 text-slate-500">{m.email}</td>
                    <td className="p-3 text-center font-bold">{m.totalOrders}</td>
                    <td className="p-3 text-center text-emerald-500 font-bold">{m.success}</td>
                    <td className="p-3 text-center text-rose-500 font-bold">{m.failed}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
