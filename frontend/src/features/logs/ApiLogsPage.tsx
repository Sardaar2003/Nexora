import React, { useEffect, useState } from 'react';
import { Card } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { ApiLogItem } from '../../types';
import { formatDate } from '../../utils/formatters';
import { api } from '../../utils/api';
import { Search, Eye, AlertCircle, RefreshCw } from 'lucide-react';

import { useLoading } from '../../context/LoadingContext';

export const ApiLogsPage: React.FC = () => {
  const { showLoading, hideLoading } = useLoading();
  const [logs, setLogs] = useState<ApiLogItem[]>([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedLog, setSelectedLog] = useState<ApiLogItem | null>(null);

  useEffect(() => {
    fetchLogs(1, false);
  }, [statusFilter]);

  const fetchLogs = async (page = 1, isManual = false) => {
    setLoading(true);
    showLoading(isManual ? 'Refreshing API audit & security logs...' : 'Loading API security logs...');
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '10',
      });
      if (search) params.append('orderId', search);
      if (statusFilter) params.append('status', statusFilter);

      const res: any = await api.get(`/apilogs?${params.toString()}`);
      setLogs(res.data?.logs || []);
      setPagination(res.data?.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 });
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
      hideLoading();
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLogs(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-slate-100">API Execution Logs</h1>
          <p className="text-xs text-slate-500 dark:text-dark-muted mt-1">
            Troubleshooting diagnostic log records for external and internal integration execution requests.
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Button variant="outline" icon={RefreshCw} onClick={() => fetchLogs(pagination.page)}>
            Refresh Logs
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <Card className="p-4">
        <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
          <Input
            icon={Search}
            placeholder="Search by Order ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All HTTP Statuses</option>
            <option value="200">HTTP 200 (Success)</option>
            <option value="400">HTTP 400 (Bad Request / XML Error)</option>
            <option value="409">HTTP 409 (Duplicate Violation)</option>
            <option value="500">HTTP 500 (Gateway Error)</option>
          </Select>

          <Button type="submit" variant="secondary">
            Apply Filters
          </Button>
        </form>
      </Card>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 font-semibold border-b border-slate-200 dark:border-slate-800 uppercase tracking-wider">
              <tr>
                <th className="p-3.5">Request ID</th>
                <th className="p-3.5">Order ID</th>
                <th className="p-3.5">Service Name</th>
                <th className="p-3.5">Endpoint</th>
                <th className="p-3.5">HTTP Status</th>
                <th className="p-3.5">Latency</th>
                <th className="p-3.5">Timestamp</th>
                <th className="p-3.5 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {logs.length === 0 ? (
                <tr><td colSpan={8} className="p-8 text-center text-slate-400 font-medium">{loading ? 'Loading API security logs...' : 'No API logs match your filter criteria.'}</td></tr>
              ) : logs.map((log) => (
                <tr key={log._id} className="hover:bg-slate-50 dark:hover:bg-slate-900/40">
                  <td className="p-3.5 font-mono font-bold text-slate-900 dark:text-white">{log.requestId}</td>
                  <td className="p-3.5 font-mono text-brand-400">{log.orderId || 'N/A'}</td>
                  <td className="p-3.5 font-semibold text-slate-800 dark:text-slate-200">{log.serviceName}</td>
                  <td className="p-3.5 font-mono text-slate-500 text-[11px]">{log.endpoint}</td>
                  <td className="p-3.5">
                    <span className={`px-2 py-0.5 rounded font-mono font-bold text-[10px] ${
                      log.httpStatus === 200 ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'
                    }`}>
                      {log.httpStatus}
                    </span>
                  </td>
                  <td className="p-3.5 font-mono text-slate-400">{log.durationMs}ms</td>
                  <td className="p-3.5 text-slate-400 text-[11px]">{formatDate(log.createdAt)}</td>
                  <td className="p-3.5 text-right">
                    <Button size="sm" variant="ghost" icon={Eye} onClick={() => setSelectedLog(log)}>View</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800 text-xs">
          <span className="text-slate-500">
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} total logs)
          </span>
          <div className="flex space-x-2">
            <Button
              size="sm"
              variant="outline"
              disabled={pagination.page <= 1}
              onClick={() => fetchLogs(pagination.page - 1)}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => fetchLogs(pagination.page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>

      {/* Inspect Log Modal */}
      {selectedLog && (
        <Modal isOpen={Boolean(selectedLog)} onClose={() => setSelectedLog(null)} title={`API Log Detail: ${selectedLog.requestId}`}>
          <div className="space-y-4 text-xs font-mono">
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 space-y-1.5 shadow-inner">
              <div className="flex items-center justify-between">
                <span className="font-bold text-brand-400 text-sm">{selectedLog.method} {selectedLog.endpoint}</span>
                <span className={`px-2.5 py-0.5 rounded font-bold text-xs ${
                  selectedLog.httpStatus === 200 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                }`}>
                  HTTP {selectedLog.httpStatus}
                </span>
              </div>
              <div className="text-slate-400 text-[11px]">Duration: {selectedLog.durationMs}ms • Timestamp: {formatDate(selectedLog.createdAt)}</div>
              {selectedLog.errorDetails && (
                <div className="mt-2 p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-sans font-semibold flex items-start space-x-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-400" />
                  <span>Error: {selectedLog.errorDetails}</span>
                </div>
              )}
            </div>

            <div>
              <h4 className="font-bold text-slate-300 font-sans text-xs uppercase tracking-wider mb-1.5">Sanitized Request Payload</h4>
              <pre className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-emerald-400 overflow-x-auto text-[11px] leading-relaxed shadow-inner">
                {JSON.stringify(selectedLog.sanitizedRequest, null, 2)}
              </pre>
            </div>

            <div>
              <h4 className="font-bold text-slate-300 font-sans text-xs uppercase tracking-wider mb-1.5">Sanitized Response Payload</h4>
              <pre className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-cyan-300 overflow-x-auto text-[11px] leading-relaxed shadow-inner">
                {JSON.stringify(selectedLog.sanitizedResponse, null, 2)}
              </pre>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
