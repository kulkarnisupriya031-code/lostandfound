import { CheckCircle2, Clock, ShieldAlert } from 'lucide-react';

export function StatusIndicator({ status }: { status: string }) {
  const normalized = status.toLowerCase();
  let colorClass = 'text-slate-700';
  let icon = <Clock className="w-3.5 h-3.5 shrink-0" />;

  if (
    normalized === 'recovered' ||
    normalized === 'returned' ||
    normalized === 'approved' ||
    normalized === 'verified' ||
    normalized === 'completed'
  ) {
    colorClass = 'text-emerald-700';
    icon = <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />;
  } else if (
    normalized === 'possible match' ||
    normalized === 'claim pending' ||
    normalized === 'pending' ||
    normalized === 'under review'
  ) {
    colorClass = 'text-amber-700';
    icon = <Clock className="w-3.5 h-3.5 shrink-0" />;
  } else if (normalized === 'available' || normalized === 'active') {
    colorClass = 'text-teal-700';
    icon = <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />;
  } else if (normalized === 'rejected' || normalized === 'closed' || normalized === 'unclaimed') {
    colorClass = 'text-slate-500';
    icon = <ShieldAlert className="w-3.5 h-3.5 shrink-0" />;
  }

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${colorClass} whitespace-nowrap`}>
      {icon}
      <span>{status}</span>
    </span>
  );
}
