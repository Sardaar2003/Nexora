import React, { useEffect, useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { NoticeModal } from '../../components/ui/NoticeModal';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { MaskedValue } from '../../components/MaskedValue';
import { Order } from '../../types';
import { formatDate } from '../../utils/formatters';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../utils/api';
import { RefreshCw, Trash2, AlertTriangle } from 'lucide-react';

interface OrderDetailModalProps {
  orderId: string | null;
  onClose: () => void;
  onOrderUpdated?: () => void;
}

export const OrderDetailModal: React.FC<OrderDetailModalProps> = ({ orderId, onClose, onOrderUpdated }) => {
  const [order, setOrder] = useState<Order | null>(null);
  const [apiLog, setApiLog] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<{ isOpen: boolean; title?: string; message: string }>({
    isOpen: false,
    message: '',
  });

  const { hasPermission } = useAuth();

  useEffect(() => {
    if (orderId) {
      fetchOrderDetails(orderId);
    }
  }, [orderId]);

  const fetchOrderDetails = async (id: string) => {
    setLoading(true);
    try {
      const res: any = await api.get(`/orders/${id}`);
      setOrder(res.data);

      if (hasPermission('api_logs:view')) {
        api.get(`/apilogs?orderId=${id}`)
          .then((logRes: any) => {
            const logs = logRes.data?.logs || [];
            if (logs.length > 0) setApiLog(logs[0]);
          })
          .catch(() => {});
      }
    } catch (err: any) {
      console.error(err);
      setNotice({
        isOpen: true,
        title: 'Order Inspection Issue',
        message: err.message || 'Unable to load order details.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRetry = async () => {
    if (!order) return;
    setRetrying(true);
    try {
      const res: any = await api.post(`/orders/${order.orderId}/retry`);
      setOrder(res.data);
      if (onOrderUpdated) onOrderUpdated();
    } catch (err: any) {
      setNotice({
        isOpen: true,
        title: 'Order Retry Execution Issue',
        message: err.message || 'Retry execution failed. Please check payload or gateway availability.',
      });
    } finally {
      setRetrying(false);
    }
  };

  const handleDeleteOrder = async () => {
    if (!order) return;
    setDeleting(true);
    try {
      await api.delete(`/orders/${order.orderId}`);
      if (onOrderUpdated) onOrderUpdated();
      onClose();
    } catch (err: any) {
      setNotice({
        isOpen: true,
        title: 'Delete Order Issue',
        message: err.message || 'Failed to delete order from database.',
      });
    } finally {
      setDeleting(false);
    }
  };

  if (!orderId) return null;

  return (
    <>
      <Modal
        isOpen={Boolean(orderId)}
        onClose={onClose}
        title={order ? `Order Details: ${order.orderId}` : 'Loading Order...'}
        subtitle={order ? `Submitted ${formatDate(order.createdAt)}` : ''}
        maxWidth="2xl"
      >
        {loading || !order ? (
          <div className="py-8 text-center text-xs text-slate-500 animate-pulse">Loading order details...</div>
        ) : (
          <div className="space-y-6">
            {/* Header Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
              <div>
                <span className="text-slate-500 block">Status:</span>
                <div className="mt-1"><Badge status={order.status} /></div>
              </div>
              <div>
                <span className="text-slate-500 block">Gateway Order ID (data.id):</span>
                <span className="font-mono font-bold text-brand-600 dark:text-brand-400 mt-1 block">
                  {order.executionDetails?.externalReference ? `#${order.executionDetails.externalReference}` : 'N/A'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Order Type:</span>
                <span className="font-bold text-slate-900 dark:text-white mt-1 block">{order.orderType}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Customer Ref:</span>
                <span className="font-mono text-slate-700 dark:text-slate-300 mt-1 block">{order.customerReference}</span>
              </div>
            </div>

            {/* Order360 v2.2 Metadata Summary (Next Bill, Environment, Duplicate Ref) */}
            {(order.executionDetails?.nextBillDate ||
              order.executionDetails?.gatewayEnvironment ||
              order.executionDetails?.duplicateOrderId) && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
                {order.executionDetails?.gatewayEnvironment && (
                  <div>
                    <span className="text-slate-500 block">Gateway Env:</span>
                    <span className="font-mono font-bold uppercase text-cyan-500 mt-0.5 block">
                      {order.executionDetails.gatewayEnvironment}
                    </span>
                  </div>
                )}
                {order.executionDetails?.nextBillDate && (
                  <div>
                    <span className="text-slate-500 block">First / Next Bill (PT):</span>
                    <span className="font-mono font-bold text-emerald-500 mt-0.5 block">
                      {order.executionDetails.nextBillDate}
                    </span>
                  </div>
                )}
                {order.executionDetails?.duplicateOrderId && (
                  <div>
                    <span className="text-slate-500 block">Existing Duplicate Order:</span>
                    <span className="font-mono font-bold text-amber-500 mt-0.5 block">
                      #{order.executionDetails.duplicateOrderId}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Order360 v2.2 Ambiguous 502 / [Q1IS Do-Not-Resend Warning */}
            {order.executionDetails?.doNotResend && (
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs flex items-start space-x-3">
                <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5 text-amber-400" />
                <div className="space-y-1">
                  <div className="font-bold text-amber-300">
                    Do Not Resend — Ambiguous or Duplicate Gateway Outcome
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {order.executionDetails.outcome === 'duplicate'
                      ? `An active order already exists (${order.executionDetails.duplicateOrderId || 'duplicate detected'}). Resending is blocked.`
                      : `The upstream gateway returned an ambiguous outcome (HTTP ${order.executionDetails.httpStatus || '502/Timeout'}). Do not resend or double-bill. Contact support@order360.io with RequestId [${order.executionDetails.requestId || 'N/A'}] and TRACKINGID [${order.payload?.TRACKINGID || 'N/A'}].`}
                  </p>
                </div>
              </div>
            )}

            {/* Submitted Payload Section */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Submitted Payload Data (Masked)
              </h4>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                {Object.entries(order.payload || {}).map(([key, val]) => (
                  <div key={key} className="flex justify-between items-center text-xs py-1 border-b border-slate-200/40 dark:border-slate-800/40">
                    <span className="text-slate-500 font-mono">{key}:</span>
                    <MaskedValue orderId={order.orderId} fieldKey={key} maskedValue={String(val)} />
                  </div>
                ))}
              </div>
            </div>

            {/* Status History Timeline */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Lifecycle Status History
              </h4>
              <div className="space-y-2">
                {order.statusHistory.map((item, idx) => (
                  <div key={idx} className="flex items-start justify-between text-xs p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800">
                    <div className="space-y-0.5">
                      <Badge status={item.status} />
                      {item.note && <p className="text-[11px] text-slate-500 mt-1">{item.note}</p>}
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">{formatDate(item.timestamp)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Diagnostic API Log Excerpt */}
            {apiLog && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Sanitized Diagnostic API Log Excerpt
                </h4>
                <div className="p-3 rounded-xl bg-slate-900 dark:bg-slate-950 border border-slate-800 text-slate-200 font-mono text-[11px] space-y-1">
                  <div>HTTP {apiLog.httpStatus} • {apiLog.durationMs}ms • Request ID: {apiLog.requestId}</div>
                  {apiLog.errorDetails && <div className="text-rose-400 font-semibold mt-1">Error: {apiLog.errorDetails}</div>}
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center space-x-2">
                {hasPermission('orders:retry') &&
                  (order.status === 'FAILED' || order.status === 'DECLINED') &&
                  !order.executionDetails?.doNotResend && (
                    <Button onClick={handleRetry} loading={retrying} icon={RefreshCw} variant="danger">
                      Retry Order Execution
                    </Button>
                  )}
                {hasPermission('orders:manage') && (
                  <Button onClick={handleDeleteOrder} loading={deleting} icon={Trash2} variant="ghost" className="text-rose-500 hover:bg-rose-500/10">
                    Delete Order Record
                  </Button>
                )}
              </div>

              <Button variant="outline" onClick={onClose}>Close Window</Button>
            </div>
          </div>
        )}
      </Modal>

      <NoticeModal
        isOpen={notice.isOpen}
        onClose={() => setNotice({ isOpen: false, message: '' })}
        title={notice.title}
        message={notice.message}
      />
    </>
  );
};
