import React from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

interface NoticeModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  message: string;
  type?: 'error' | 'warning' | 'info';
}

export const NoticeModal: React.FC<NoticeModalProps> = ({
  isOpen,
  onClose,
  title,
  message,
  type = 'error',
}) => {
  const IconComp = type === 'warning' ? AlertTriangle : type === 'info' ? Info : AlertCircle;

  const headerTitle = title || (type === 'error' ? 'Feature Execution Issue' : type === 'warning' ? 'Warning Alert' : 'Notification');

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={headerTitle} maxWidth="md">
      <div className="space-y-5 text-xs py-1">
        <div
          className={`p-4 rounded-2xl border flex items-start space-x-3.5 ${
            type === 'warning'
              ? 'bg-amber-500/10 border-amber-500/20 text-amber-300'
              : type === 'info'
              ? 'bg-cyan-500/10 border-cyan-500/20 text-cyan-300'
              : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
          }`}
        >
          <IconComp className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <div className="space-y-1.5 flex-1">
            <h4 className="font-bold text-sm leading-snug">{headerTitle}</h4>
            <p className="text-xs leading-relaxed text-slate-300">{message}</p>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button icon={X} onClick={onClose}>
            Acknowledge & Close
          </Button>
        </div>
      </div>
    </Modal>
  );
};
