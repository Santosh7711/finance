import React from 'react';
import { AlertCircle, FolderOpen, RotateCcw } from 'lucide-react';

export const DashboardLoadingSkeleton: React.FC = () => {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading financial intelligence">
      {/* Executive Briefing Skeleton */}
      <div className="h-52 rounded-2xl bg-[#14243A]/90 p-6 flex flex-col justify-between">
        <div className="h-4 w-48 bg-white/15 rounded" />
        <div className="h-7 w-3/4 bg-white/20 rounded" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-16 bg-white/10 rounded-xl" />
          <div className="h-16 bg-white/10 rounded-xl" />
          <div className="h-16 bg-white/10 rounded-xl" />
        </div>
      </div>

      {/* KPI Row Skeleton */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {Array.from({ length: 7 }).map((_, idx) => (
          <div key={idx} className="card-surface p-4 h-32 flex flex-col justify-between">
            <div className="h-3 w-20 bg-slate-200 rounded" />
            <div className="h-6 w-24 bg-slate-200 rounded" />
            <div className="h-3 w-28 bg-slate-100 rounded" />
          </div>
        ))}
      </div>

      {/* Bento Grid Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 card-surface h-88 p-5">
          <div className="h-4 w-56 bg-slate-200 rounded mb-4" />
          <div className="h-68 bg-slate-100 rounded-xl" />
        </div>
        <div className="lg:col-span-4 card-surface h-88 p-5">
          <div className="h-4 w-40 bg-slate-200 rounded mb-4" />
          <div className="h-68 bg-slate-100 rounded-xl" />
        </div>
      </div>
    </div>
  );
};

interface EmptyStateProps {
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyStateView: React.FC<EmptyStateProps> = ({
  title = 'No financial records match this filter',
  description = 'Adjust the selected financial year, date range, or company filter to inspect TallyPrime and Zoho CRM metrics.',
  actionLabel = 'Reset to Default View',
  onAction,
}) => {
  return (
    <div className="card-surface p-12 text-center max-w-xl mx-auto my-8">
      <div className="w-11 h-11 rounded-xl bg-[#F5F7FA] border border-[#E4E8EF] flex items-center justify-center mx-auto mb-4">
        <FolderOpen className="w-5 h-5 text-[#64748B]" />
      </div>
      <h3 className="text-base font-semibold text-[#14243A] mb-1.5">{title}</h3>
      <p className="text-sm text-[#64748B] mb-5">{description}</p>
      {onAction && (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{actionLabel}</span>
        </button>
      )}
    </div>
  );
};

interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry: () => void;
}

export const ErrorStateView: React.FC<ErrorStateProps> = ({
  title = 'Unable to synchronize TallyPrime & Zoho CRM feed',
  description = 'The simulated data gateway returned a transient timeout. Retry synchronization or inspect connector status.',
  onRetry,
}) => {
  return (
    <div className="card-surface p-10 text-center max-w-xl mx-auto my-8 border-[#E05260]/30">
      <div className="w-11 h-11 rounded-xl bg-[#E05260]/10 flex items-center justify-center mx-auto mb-4">
        <AlertCircle className="w-5 h-5 text-[#E05260]" />
      </div>
      <h3 className="text-base font-semibold text-[#14243A] mb-1.5">{title}</h3>
      <p className="text-sm text-[#64748B] mb-5">{description}</p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span>Retry Data Sync</span>
      </button>
    </div>
  );
};
