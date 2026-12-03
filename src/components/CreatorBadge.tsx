import React from 'react';
import { ShieldCheck } from 'lucide-react';

interface CreatorBadgeProps {
  compact?: boolean;
  className?: string;
}

export const CreatorBadge: React.FC<CreatorBadgeProps> = ({ compact = false, className = '' }) => {
  return (
    <span
      title="Verified Official POLAR OS Creator"
      className={`inline-flex items-center gap-1 rounded-full border border-sky-300/60 bg-gradient-to-r from-slate-200 via-sky-100 to-cyan-200 text-slate-900 shadow-sm shrink-0 ${
        compact ? 'px-1.5 py-0.5 text-[10px] font-bold' : 'px-2.5 py-0.5 text-[11px] font-bold'
      } ${className}`}
    >
      <ShieldCheck className={compact ? 'w-3 h-3 text-sky-700' : 'w-3.5 h-3.5 text-sky-700'} />
      <span>Official Creator</span>
    </span>
  );
};
