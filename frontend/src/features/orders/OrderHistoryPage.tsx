import React, { useEffect, useState } from 'react';
import { Search, RefreshCw, Eye, Download, Trash2, AlertTriangle } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Modal } from '../../components/ui/Modal';
import { NoticeModal } from '../../components/ui/NoticeModal';
import { OrderDetailModal } from './OrderDetailModal';
import { Order, OrderTypePluginInfo } from '../../types';
import { formatDate } from '../../utils/formatters';
import { api } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { useLoading } from '../../context/LoadingContext';

export const OrderHistoryPage: React.FC = () => {
  const { user } = useAuth();
  const { showLoading, hideLoading } = useLoading();
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderTypes, setOrderTypes] = useState<OrderTypePluginInfo[]>([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [showPurgeModal, setShowPurgeModal] = useState(false);

  // Custom Feature Alert Modal State
  const [notice, setNotice] = useState<{ isOpen: boolean; title?: string; message: string }>({
    isOpen: false,
    message: '',
  });

  useEffect(() => {
    api
      .get('/order-types?includeAll=true')
      .then((res: any) => setOrderTypes(res.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchOrders(pagination.page, false);
  }, [search, statusFilter, typeFilter]);

  const fetchOrders = async (page = 1, isManual = false) => {
    setLoading(true);
    showLoading(isManual ? 'Refreshing order execution history...' : 'Loading order repository & history...');
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '10',
      });
      if (search) params.append('search', search);
      if (statusFilter) params.append('status', statusFilter);
      if (typeFilter) params.append('orderType', typeFilter);

      const res: any = await api.get(`/orders?${params.toString()}`);
      setOrders(res.data?.orders || []);
      setPagination(res.data?.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 });
    } catch (err: any) {
      console.error(err);
      setNotice({
        isOpen: true,
        title: 'Order History Feature Issue',
        message: err.message || 'Unable to fetch orders from server.',
      });
    } finally {
      setLoading(false);
      hideLoading();
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    showLoading('Generating and exporting CSV report...');
    try {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (statusFilter) params.append('status', statusFilter);
      if (typeFilter) params.append('orderType', typeFilter);

      const blobData: any = await api.get(`/orders/export/csv?${params.toString()}`, {
        responseType: 'blob',
      });

      const blob = new Blob([blobData], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `NEXORA-${typeFilter || 'ALL'}-Report-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setNotice({
        isOpen: true,
        title: 'CSV Export Feature Issue',
        message: err.message || 'Failed to generate CSV export report. Please try again.',
      });
    } finally {
      setExporting(false);
      hideLoading();
    }
  };

  const handlePurgeAllOrders = async () => {
    setShowPurgeModal(false);
    showLoading('Purging all order execution records from database...');
    try {
      const res: any = await api.delete('/orders/purge-all');
      setNotice({
        isOpen: true,
        title: 'Database Purge Completed',
        message: res.data?.message || 'Successfully purged all order records from database.',
      });
      fetchOrders(1, true);
    } catch (err: any) {
      setNotice({
        isOpen: true,
        title: 'Purge Failed',
        message: err.message || 'Failed to purge order records.',
      });
    } finally {
      hideLoading();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-slate-100">Order Execution History</h1>
          <p className="text-xs text-slate-500 dark:text-dark-muted mt-1">
            Search, filter, and inspect detailed lifecycle status histories, sanitized API logs, and export CSV reports.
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
              Purge All Orders
            </Button>
          )}
          {(user?.role === 'ADMIN' || user?.role === 'MANAGER') && (
            <Button variant="outline" icon={Download} loading={exporting} onClick={handleExportCsv}>
              Export CSV Report
            </Button>
          )}
          <Button variant="outline" icon={RefreshCw} onClick={() => fetchOrders(pagination.page, true)}>
            Refresh List
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
          <Input
            icon={Search}
            placeholder="Search by Order ID or Reference..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="SUCCESS">SUCCESS</option>
            <option value="FAILED">FAILED</option>
            <option value="DECLINED">DECLINED</option>
            <option value="VIOLATED">VIOLATED</option>
            <option value="PROCESSING">PROCESSING</option>
            <option value="SUBMITTED">SUBMITTED</option>
          </Select>

          <Select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="">All Order Types</option>
            {orderTypes.length > 0 ? (
              orderTypes.map((ot) => (
                <option key={ot.typeId} value={ot.typeId}>
                  {ot.name} ({ot.typeId})
                </option>
              ))
            ) : (
              <>
                <option value="TYPE_IMPORT_SALE">ImportSale — Credit Card (TYPE_IMPORT_SALE)</option>
                <option value="TYPE_IMPORT_SALE_ACH">ImportSale — ACH / Checking Account (TYPE_IMPORT_SALE_ACH)</option>
              </>
            )}
          </Select>
        </div>
      </Card>

      {/* Order Table */}
      <Card className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 text-slate-500 font-bold uppercase tracking-wider">
                <th className="p-3.5">Order ID</th>
                <th className="p-3.5">Gateway Order ID (data.id)</th>
                <th className="p-3.5">Order Type</th>
                <th className="p-3.5">Customer Ref</th>
                <th className="p-3.5">Submitted By</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Created Date</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-400 font-medium">
                    {loading ? 'Fetching order execution history...' : 'No orders match your filter criteria.'}
                  </td>
                </tr>
              ) : (
                orders.map((ord) => (
                  <tr key={ord._id} className="hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors">
                    <td className="p-3.5 font-mono font-bold text-slate-900 dark:text-white">{ord.orderId}</td>
                    <td className="p-3.5 font-mono font-bold text-brand-600 dark:text-brand-400">
                      {ord.executionDetails?.externalReference ? `#${ord.executionDetails.externalReference}` : 'N/A'}
                    </td>
                    <td className="p-3.5">
                      <span className="px-2 py-0.5 rounded bg-brand-500/10 text-brand-400 font-mono text-[10px] font-semibold">
                        {ord.orderType}
                      </span>
                    </td>
                    <td className="p-3.5 font-mono text-slate-500">{ord.customerReference}</td>
                    <td className="p-3.5 font-medium text-slate-800 dark:text-slate-200">
                      {ord.userId?.firstName} {ord.userId?.lastName}
                    </td>
                    <td className="p-3.5"><Badge status={ord.status} /></td>
                    <td className="p-3.5 text-slate-500 text-[11px]">{formatDate(ord.createdAt)}</td>
                    <td className="p-3.5 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={Eye}
                        onClick={() => setSelectedOrderId(ord.orderId)}
                      >
                        Inspect
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex items-center justify-between pt-4 pb-4 px-4 border-t border-slate-200 dark:border-slate-800 text-xs">
          <span className="text-slate-500">
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} total orders)
          </span>
          <div className="flex space-x-2">
            <Button
              size="sm"
              variant="outline"
              disabled={pagination.page <= 1}
              onClick={() => fetchOrders(pagination.page - 1)}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => fetchOrders(pagination.page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>

      {/* Order Inspection Detail Modal */}
      {selectedOrderId && (
        <OrderDetailModal
          orderId={selectedOrderId}
          onClose={() => setSelectedOrderId(null)}
        />
      )}

      {/* Purge All Orders Confirmation Modal */}
      {showPurgeModal && (
        <Modal
          isOpen={showPurgeModal}
          onClose={() => setShowPurgeModal(false)}
          title="Confirm Order Database Purge"
        >
          <div className="space-y-4 pt-2">
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 flex items-start space-x-3">
              <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-bold">Permanent Database Action</p>
                <p className="mt-1">
                  Are you sure you want to permanently delete <strong>ALL order execution records</strong> from the MongoDB database?
                </p>
                <p className="mt-1 font-semibold text-rose-500">
                  This action cannot be undone and will reset order history analytics.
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
                onClick={handlePurgeAllOrders}
                className="bg-rose-600 hover:bg-rose-700 text-white border-none"
              >
                Permanently Purge All Orders
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Feature Notice Alert Modal */}
      <NoticeModal
        isOpen={notice.isOpen}
        onClose={() => setNotice({ isOpen: false, message: '' })}
        title={notice.title}
        message={notice.message}
      />
    </div>
  );
};
