import React from 'react';
import type { VerificationStatus, QueryStatus } from '@/types';

interface StatusBadgeProps {
  status?: VerificationStatus | QueryStatus | string;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status = '', className = '' }) => {
  switch (status) {
    case 'Verified':
    case 'Resolved':
      return (
        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#DDF3E8] text-[#145A42] border border-[#BCE5D2] ${className}`}
        >
          {status}
        </span>
      );
    case 'Pending Verification':
    case 'In Progress':
      return (
        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 ${className}`}
        >
          {status}
        </span>
      );
    case 'Returned for Correction':
      return (
        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-orange-50 text-orange-800 border border-orange-200 ${className}`}
        >
          Returned
        </span>
      );
    case 'Rejected':
    case 'Open':
      return (
        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-200 ${className}`}
        >
          {status}
        </span>
      );
    default:
      return (
        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#F5F9F6] text-[#64756B] border border-[#DFEAE2] ${className}`}
        >
          {status || '—'}
        </span>
      );
  }
};

export const StreamBadge: React.FC<{ type: 'Aided' | 'SF' | string }> = ({ type }) => {
  const isAided = type === 'Aided';
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider ${
        isAided
          ? 'bg-[#EBF7F0] text-[#145A42] border border-[#CDEED9]'
          : 'bg-[#DDF3E8] text-[#145A42] border border-[#BCE5D2]'
      }`}
    >
      {type}
    </span>
  );
};
