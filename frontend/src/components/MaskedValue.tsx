import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../utils/api';
import { NoticeModal } from './ui/NoticeModal';

interface MaskedValueProps {
  orderId?: string;
  fieldKey: string;
  maskedValue: string;
}

export const MaskedValue: React.FC<MaskedValueProps> = ({ orderId, fieldKey, maskedValue }) => {
  const { hasPermission } = useAuth();
  const [unmasked, setUnmasked] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);
  const [notice, setNotice] = useState<{ isOpen: boolean; title?: string; message: string }>({
    isOpen: false,
    message: '',
  });

  const canUnmask = hasPermission('sensitive:view_original') && Boolean(orderId);

  const handleToggle = async () => {
    if (show) {
      setShow(false);
      return;
    }

    if (unmasked !== null) {
      setShow(true);
      return;
    }

    if (!orderId) return;

    try {
      setLoading(true);
      const res: any = await api.get(`/orders/${orderId}/unmask`);
      const payload = res.data?.unmaskedPayload || {};
      const originalVal = payload[fieldKey] || maskedValue;
      setUnmasked(String(originalVal));
      setShow(true);
    } catch (err: any) {
      setNotice({
        isOpen: true,
        title: 'Unmask Privilege Issue',
        message: err.message || 'Failed to unmask sensitive data.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <span className="inline-flex items-center space-x-2 font-mono text-xs">
        <span className={show ? 'text-emerald-500 font-bold bg-emerald-500/10 px-1.5 py-0.5 rounded' : 'text-slate-400'}>
          {show ? unmasked : maskedValue}
        </span>
        {canUnmask && (
          <button
            type="button"
            onClick={handleToggle}
            disabled={loading}
            className="text-slate-400 hover:text-brand-400 p-1 rounded transition-colors"
            title={show ? 'Hide original value' : 'View original sensitive data (Audited)'}
          >
            {loading ? (
              <span className="animate-pulse text-[10px]">...</span>
            ) : show ? (
              <EyeOff className="w-3.5 h-3.5 text-rose-400" />
            ) : (
              <Eye className="w-3.5 h-3.5" />
            )}
          </button>
        )}
      </span>

      <NoticeModal
        isOpen={notice.isOpen}
        onClose={() => setNotice({ isOpen: false, message: '' })}
        title={notice.title}
        message={notice.message}
      />
    </>
  );
};
