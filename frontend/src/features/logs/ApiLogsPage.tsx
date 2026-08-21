import React, { useEffect, useState } from 'react';
import { Card } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { NoticeModal } from '../../components/ui/NoticeModal';
import { ApiLogItem } from '../../types';
import { formatDate } from '../../utils/formatters';
import { api } from '../../utils/api';
import { Search, Eye, AlertCircle, RefreshCw, Trash2, AlertTriangle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLoading } from '../../context/LoadingContext';

export const ApiLogsPage: React.FC = () => {
  const { user } = useAuth();
  const { showLoading, hideLoading } = useLoading();
  const [logs, setLogs] = useState<ApiLogItem[]>([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedLog, setSelectedLog] = useState<ApiLogItem | null>(null);
  const [showPurgeModal, setShowPurgeModal] = useState(false);

  // Notice Alert Modal state
  const [notice, setNotice] = useState<{ isOpen: boolean; title?: string; message: string }>({
    isOpen: false,
    message: '',
  });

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
    fetchLogs(1, true);
  };

  const handlePurgeAllLogs = async () => {
    setShowPurgeModal(false);
    showLoading('Purging all API security logs from database...');
    try {
      const res: any = await api.delete('/apilogs/purge-all');
      setNotice({
        isOpen: true,
        title: 'API Logs Purged',
        message: res.data?.message || 'Successfully purged all API security logs from database.',
      });
      fetchLogs(1, true);
    } catch (err: any) {
      setNotice({
        isOpen: true,
        title: 'Purge Failed',
        message: err.message || 'Failed to purge API security log records.',
      });
    } finally {
      hideLoading();
    }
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
          {user?.role === 'ADMIN' && (
            <Button
              variant="outline"
              icon={Trash2}
              onClick={() => setShowPurgeModal(true)}
              className="border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
            >
              Purge All Logs
            </Button>
          )}
          <Button variant="outline" icon={RefreshCw} onClick={() => fetchLogs(pagination.page, true)}>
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
            <option value="200">200 OK</option>
            <option value="201">201 Created</option>
            <option value="400">400 Bad Request</option>
            <option value="403">403 Forbidden</option>
            <option value="409">409 Conflict (Violated)</option>
            <option value="500">500 Server Error</option>
          </Select>

          <Button type="submit" variant="primary">Filter Logs</Button>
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
                      log.httpStatus === 200 || log.httpStatus === 201 ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'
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

      {/* Log Details Modal */}
      {selectedLog && (
        <Modal
          isOpen={!!selectedLog}
          onClose={() => setSelectedLog(null)}
          title={`API Request Inspection - ${selectedLog.requestId}`}
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-900/60 p-3 rounded-lg border border-slate-200 dark:border-slate-800 font-mono">
              <div><span className="text-slate-400">Order ID:</span> {selectedLog.orderId || 'N/A'}</div>
              <div><span className="text-slate-400">Method:</span> {selectedLog.method}</div>
              <div><span className="text-slate-400">Endpoint:</span> {selectedLog.endpoint}</div>
              <div><span className="text-slate-400">HTTP Status:</span> {selectedLog.httpStatus}</div>
              <div><span className="text-slate-400">Duration:</span> {selectedLog.durationMs}ms</div>
              <div><span className="text-slate-400">Timestamp:</span> {formatDate(selectedLog.createdAt)}</div>
            </div>

            {selectedLog.errorDetails && (
              <div>
                <label className="font-bold text-rose-500 block mb-1">Execution Error Details</label>
                <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-lg font-mono">
                  {selectedLog.errorDetails}
                </div>
              </div>
            )}

            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Sanitized Request Payload</label>
              <pre className="p-3 bg-slate-900 text-slate-300 rounded-lg overflow-x-auto font-mono text-[11px]">
                {JSON.stringify(selectedLog.sanitizedRequest, null, 2)}
              </pre>
            </div>

            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Sanitized Response Data</label>
              <pre className="p-3 bg-slate-900 text-slate-300 rounded-lg overflow-x-auto font-mono text-[11px]">
                {JSON.stringify(selectedLog.sanitizedResponse, null, 2)}
              </pre>
            </div>
          </div>
        </Modal>
      )}

      {/* Purge All API Logs Confirmation Modal */}
      {showPurgeModal && (
        <Modal
          isOpen={showPurgeModal}
          onClose={() => setShowPurgeModal(false)}
          title="Confirm API Security Logs Purge"
        >
          <div className="space-y-4 pt-2">
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 flex items-start space-x-3">
              <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-bold">Permanent Database Action</p>
                <p className="mt-1">
                  Are you sure you want to permanently delete <strong>ALL API security log records</strong> from the MongoDB database?
                </p>
                <p className="mt-1 font-semibold text-rose-500">
                  This action cannot be undone and will permanently erase diagnostic audit history.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              <Button variant="ghost" onClick={() => setShowPurgeModal(false)}>
                Cancel
              </Button>
              <Button
                variant="outline"
                icon={Trash2}
                onClick={handlePurgeAllLogs}
                className="bg-rose-600 hover:bg-rose-700 text-white border-none"
              >
                Permanently Purge All Logs
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Notice Alert Modal */}
      <NoticeModal
        isOpen={notice.isOpen}
        onClose={() => setNotice({ isOpen: false, message: '' })}
        title={notice.title}
        message={notice.message}
      />
    </div>
  );
};
