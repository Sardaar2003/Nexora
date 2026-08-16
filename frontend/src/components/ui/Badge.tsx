import React from 'react';
import { getStatusBadgeProps } from '../../utils/formatters';

interface BadgeProps {
  status?: string;
  variant?: 'success' | 'danger' | 'warning' | 'info' | 'secondary';
  label?: string;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ status, variant, label, className = '' }) => {
  const badgeProps = status ? getStatusBadgeProps(status) : { variant: variant || 'secondary', label: label || '', iconSymbol: '•' };

  const variantStyles = {
    success: 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20',
    danger: 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-500/20',
    warning: 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-500/20',
    info: 'bg-cyan-50 dark:bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 border-cyan-200 dark:border-cyan-500/20',
    secondary: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${variantStyles[badgeProps.variant]} ${className}`}
    >
      <span className="mr-1 font-mono text-[10px]">{badgeProps.iconSymbol}</span>
      {badgeProps.label}
    </span>
  );
};
