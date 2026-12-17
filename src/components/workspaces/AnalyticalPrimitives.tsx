import React, { useEffect } from 'react';
import {
  FileSearch,
  HelpCircle,
  Maximize2,
  RotateCcw,
  X,
} from 'lucide-react';

interface AnalyticalChartCardProps {
  title: string;
  sourceMeta: string;
  comparisonTag?: string;
  finding: string;
  recommendedAction?: string;
  findingTone?: 'neutral' | 'positive' | 'warning' | 'risk';
  activeFilterLabel?: string | null;
  onClearFilter?: () => void;
  onExplain?: () => void;
  onDrillDown?: () => void;
  drillDownLabel?: string;
  expandable?: boolean;
  onExpand?: () => void;
  rightHeaderExtra?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

export const AnalyticalChartCard: React.FC<AnalyticalChartCardProps> = ({
  title,
  sourceMeta,
  comparisonTag,
  finding,
  recommendedAction,
  findingTone = 'neutral',
  activeFilterLabel,
  onClearFilter,
  onExplain,
  onDrillDown,
  drillDownLabel = 'Records',
  expandable = true,
  onExpand,
  rightHeaderExtra,
  footer,
  className = '',
  children,
}) => {
  const toneText =
    findingTone === 'positive'
      ? 'text-[#059669]'
      : findingTone === 'warning'
      ? 'text-[#D97706]'
      : findingTone === 'risk'
      ? 'text-[#E05260]'
      : 'text-[#2563EB]';

  return (
    <section className={`card-surface p-5 flex flex-col justify-between gap-3.5 ${className}`}>
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#64748B]">
              <span>{sourceMeta}</span>
              {comparisonTag && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#14243A]/75">{comparisonTag}</span>
                </>
              )}
            </div>
            <h2 className="text-[15px] font-semibold text-[#14243A] leading-snug mt-0.5">
              {title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {rightHeaderExtra}
            {activeFilterLabel && onClearFilter && (
              <button
                type="button"
                onClick={onClearFilter}
                className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[11px] font-semibold text-[#2563EB] hover:bg-[#DBEAFE] transition-colors cursor-pointer"
              >
                <span>{activeFilterLabel}</span>
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
            {onExplain && (
              <button
                type="button"
                onClick={onExplain}
                className="inline-flex items-center gap-1 h-7 px-2 rounded-lg text-xs font-medium text-[#2563EB] hover:bg-[#F5F7FA] transition-colors cursor-pointer"
                title="Explain calculation and drivers"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Explain</span>
              </button>
            )}
            {onDrillDown && (
              <button
                type="button"
                onClick={onDrillDown}
                className="inline-flex items-center gap-1 h-7 px-2 rounded-lg text-xs font-medium text-[#14243A] hover:bg-[#F5F7FA] transition-colors cursor-pointer"
                title="Inspect supporting records"
              >
                <FileSearch className="w-3.5 h-3.5 text-[#64748B]" />
                <span>{drillDownLabel}</span>
              </button>
            )}
            {expandable && onExpand && (
              <button
                type="button"
                onClick={onExpand}
                className="inline-flex items-center justify-center w-7 h-7 rounded-lg border border-[#E4E8EF] bg-white hover:bg-[#F5F7FA] text-[#64748B] hover:text-[#14243A] transition-colors cursor-pointer"
                aria-label={`Expand ${title} to full screen`}
                title="Expand chart"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Quantified Business Finding & Recommended Action */}
        <div className="px-3.5 py-2.5 rounded-xl bg-[#F5F7FA] border border-[#E4E8EF] space-y-1">
          <p className="text-xs text-[#14243A] leading-relaxed">
            <span className={`font-semibold ${toneText} mr-1.5`}>Key Finding:</span>
            <span>{finding}</span>
          </p>
          {recommendedAction && (
            <p className="text-[11px] text-[#64748B] leading-relaxed">
              <span className="font-semibold text-[#14243A] mr-1">Action:</span>
              <span>{recommendedAction}</span>
            </p>
          )}
        </div>
      </div>

      <div className="min-w-0 w-full">{children}</div>

      {footer && (
        <div className="pt-3 border-t border-[#E4E8EF] text-xs text-[#64748B]">{footer}</div>
      )}
    </section>
  );
};

interface ChartExpandModalProps {
  isOpen: boolean;
  title: string;
  subtitle: string;
  finding?: string;
  recommendedAction?: string;
  onClose: () => void;
  onExplain?: () => void;
  children: React.ReactNode;
}

export const ChartExpandModal: React.FC<ChartExpandModalProps> = ({
  isOpen,
  title,
  subtitle,
  finding,
  recommendedAction,
  onClose,
  onExplain,
  children,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#14243A]/40"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-6xl bg-white border border-[#E4E8EF] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 bg-[#14243A] text-white flex items-start justify-between gap-4">
          <div className="min-w-0">
            <span className="text-[11px] text-[#94A3B8] block">{subtitle}</span>
            <h2 className="text-base sm:text-lg font-semibold text-white truncate">{title}</h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onExplain && (
              <button
                type="button"
                onClick={onExplain}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5 text-[#60A5FA]" />
                <span>Explain</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-200 cursor-pointer"
              aria-label="Close full-screen chart"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          {finding && (
            <div className="px-4 py-3 rounded-xl bg-[#F5F7FA] border border-[#E4E8EF] space-y-1">
              <p className="text-xs sm:text-sm text-[#14243A]">
                <span className="font-semibold text-[#2563EB] mr-1.5">Key Finding:</span>
                {finding}
              </p>
              {recommendedAction && (
                <p className="text-xs text-[#64748B]">
                  <span className="font-semibold text-[#14243A] mr-1">Recommended Action:</span>
                  {recommendedAction}
                </p>
              )}
            </div>
          )}
          <div className="w-full min-h-[420px]">{children}</div>
        </div>
      </div>
    </div>
  );
};
