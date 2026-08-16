import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Sparkles, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { api } from '../../utils/api';

export const UserDashboard: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/analytics/dashboard?days=30')
      .then((res: any) => setData(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const kpis = data?.kpis || {};
  const recentOrders = data?.recentOrders || [];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-brand-600 via-indigo-600 to-purple-600 dark:from-brand-950 dark:via-slate-900 dark:to-slate-900 text-white border border-brand-500/20 rounded-2xl p-6 shadow-lg shadow-brand-500/10 relative overflow-hidden">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/20 dark:bg-brand-500/20 text-white dark:text-brand-300 border border-white/30 dark:border-brand-500/30 mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Welcome Back</span>
            </div>
            <h1 className="text-2xl font-black text-white">
              Hello, {user?.firstName} {user?.lastName} 👋
            </h1>
            <p className="text-xs text-white/90 dark:text-slate-300 mt-1 max-w-xl">
              NEXORA Centralized Order Portal. Submit new execution requests, monitor live statuses, and inspect masked audit credentials.
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <Link to="/submit-order">
              <Button icon={PlusCircle} className="bg-white text-brand-700 hover:bg-slate-100 dark:bg-brand-600 dark:text-white dark:hover:bg-brand-500 font-bold border-0 shadow-md">
                Submit New Order
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-l-4 border-l-brand-500">
          <div className="text-xs font-semibold text-slate-500 dark:text-dark-muted uppercase tracking-wider">My Total Submissions</div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">{kpis.totalOrders || 0}</div>
          <div className="text-xs text-slate-500 dark:text-dark-muted mt-1">Submitted orders</div>
        </Card>

        <Card className="border-l-4 border-l-emerald-500">
          <div className="text-xs font-semibold text-slate-500 dark:text-dark-muted uppercase tracking-wider">Orders Executed</div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">{kpis.successfulOrders || 0}</div>
          <div className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold mt-1">Out of {kpis.totalOrders || 0} submitted</div>
        </Card>

        <Card className="border-l-4 border-l-cyan-500">
          <div className="text-xs font-semibold text-slate-500 dark:text-dark-muted uppercase tracking-wider">Success Rate</div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">{kpis.successRate || 0}%</div>
          <div className="text-xs text-cyan-600 dark:text-cyan-400 font-semibold mt-1">{kpis.successfulOrders || 0} executed</div>
        </Card>

        <Card className="border-l-4 border-l-amber-500">
          <div className="text-xs font-semibold text-slate-500 dark:text-dark-muted uppercase tracking-wider">Pending / Failed</div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-2">{kpis.pendingOrders || 0} / {kpis.failedOrders || 0}</div>
          <div className="text-xs text-slate-500 dark:text-dark-muted mt-1">Status queue</div>
        </Card>
      </div>

      {/* Recent Activity */}
      <Card
        title="My Recent Order Submissions"
        subtitle="Live status lifecycle of your latest requests"
        action={
          <Link to="/orders" className="text-xs text-brand-600 dark:text-brand-400 hover:underline flex items-center font-bold">
            View Order History <ArrowRight className="w-3.5 h-3.5 ml-1" />
          </Link>
        }
      >
        <div className="space-y-3 mt-4">
          {recentOrders.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500">
              No orders submitted yet. Click "Submit New Order" above to create your first transaction.
            </div>
          ) : (
            recentOrders.map((ord: any) => (
              <div key={ord._id} className="flex items-center justify-between p-4 rounded-xl bg-slate-50/70 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 hover:border-brand-300 dark:hover:border-slate-700 transition-all">
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">{ord.orderId}</span>
                    <Badge status={ord.status} />
                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300/60 dark:border-slate-700 font-mono font-bold">
                      {ord.orderType}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-dark-muted">Ref: {ord.customerReference}</div>
                </div>

                <div className="text-right">
                  <div className="text-sm font-bold text-slate-900 dark:text-white">{formatCurrency(ord.amount)}</div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">{formatDate(ord.createdAt)}</div>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
};
