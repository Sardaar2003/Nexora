export function formatCurrency(amount: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(amount || 0);
}

export function formatDate(dateStr?: string | Date): string {
  if (!dateStr) return 'N/A';
  const d = new Date(dateStr);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function getStatusBadgeProps(status: string): { variant: 'success' | 'danger' | 'warning' | 'info' | 'secondary'; label: string; iconSymbol: string } {
  switch (status) {
    case 'SUCCESS':
      return { variant: 'success', label: 'SUCCESS', iconSymbol: '✓' };
    case 'FAILED':
      return { variant: 'danger', label: 'FAILED', iconSymbol: '✕' };
    case 'DECLINED':
      return { variant: 'warning', label: 'DECLINED', iconSymbol: '⊘' };
    case 'VIOLATED':
      return { variant: 'danger', label: 'VIOLATED', iconSymbol: '⚠' };
    case 'PROCESSING':
      return { variant: 'info', label: 'PROCESSING', iconSymbol: '◷' };
    case 'SUBMITTED':
      return { variant: 'info', label: 'SUBMITTED', iconSymbol: '↑' };
    default:
      return { variant: 'secondary', label: status, iconSymbol: '•' };
  }
}
