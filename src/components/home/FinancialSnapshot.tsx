import React from 'react';
import { ArrowDownRight, ArrowUpRight, HelpCircle, Minus } from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';
import { KpiMetric } from '../../types/finsight';

interface FinancialSnapshotProps {
  kpis: KpiMetric[];
  onSelectKpi: (kpi: KpiMetric) => void;
  onExplainKpi: (kpi: KpiMetric) => void;
}

export const FinancialSnapshot: React.FC<FinancialSnapshotProps> = ({
  kpis,
  onSelectKpi,
  onExplainKpi,
}) => {
  return (
    <section aria-label="Financial Snapshot">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="text-sm font-semibold text-[#14243A]">Financial Snapshot</h2>
          <p className="text-xs text-[#64748B]">
            Unified TallyPrime &amp; Zoho CRM indicators · Click a metric to inspect or use Explain this for formula &amp; drivers
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
        {kpis.map((kpi) => {
          const strokeColor =
            kpi.sentiment === 'positive'
              ? '#059669'
              : kpi.sentiment === 'warning'
              ? '#F59E0B'
              : kpi.sentiment === 'negative'
              ? '#E05260'
              : '#2563EB';

          const deltaColorClass =
            kpi.id === 'receivables'
              ? kpi.sentiment === 'negative'
                ? 'text-[#E05260]'
                : 'text-[#D97706]'
              : kpi.sentiment === 'positive'
              ? 'text-[#059669]'
              : kpi.sentiment === 'warning'
              ? 'text-[#D97706]'
              : kpi.sentiment === 'negative'
              ? 'text-[#E05260]'
              : 'text-[#64748B]';

          const gradId = `spark-${kpi.id}`;

          return (
            <div
              key={kpi.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelectKpi(kpi)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectKpi(kpi);
                }
              }}
              className="card-surface-hover p-3.5 text-left flex flex-col justify-between gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] group cursor-pointer"
            >
              {/* Header line */}
              <div className="flex items-center justify-between gap-1 w-full">
                <span className="text-xs font-medium text-[#64748B] truncate">{kpi.label}</span>
                <span className="text-[10px] text-[#64748B]/80 shrink-0">{kpi.source}</span>
              </div>

              {/* Value + Sparkline */}
              <div className="flex items-end justify-between gap-2 w-full">
                <span className="text-[20px] font-bold tracking-tight text-[#14243A] font-mono-num leading-none group-hover:text-[#2563EB] transition-colors">
                  {kpi.formattedValue}
                </span>

                <div className="w-16 h-8 shrink-0" aria-hidden="true">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={kpi.sparkline} margin={{ top: 2, right: 1, bottom: 2, left: 1 }}>
                      <defs>
                        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={strokeColor} stopOpacity={0.22} />
                          <stop offset="100%" stopColor={strokeColor} stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <Area
                        type="monotone"
                        dataKey="value"
                        stroke={strokeColor}
                        strokeWidth={1.75}
                        fill={`url(#${gradId})`}
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Delta & Explain trigger */}
              <div className="pt-2 border-t border-[#E4E8EF] w-full flex flex-col gap-0.5">
                <div className={`flex items-center gap-1 text-[11px] font-semibold font-mono-num ${deltaColorClass}`}>
                  {kpi.deltaPct > 0.1 ? (
                    <ArrowUpRight className="w-3 h-3 shrink-0" />
                  ) : kpi.deltaPct < -0.1 ? (
                    <ArrowDownRight className="w-3 h-3 shrink-0" />
                  ) : (
                    <Minus className="w-3 h-3 shrink-0" />
                  )}
                  <span className="truncate">{kpi.deltaLabel}</span>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] text-[#64748B] truncate">{kpi.subtitle}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onExplainKpi(kpi);
                    }}
                    className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#2563EB] hover:text-[#1D4ED8] shrink-0 cursor-pointer"
                    title={`Explain ${kpi.label}`}
                  >
                    <HelpCircle className="w-3 h-3" />
                    <span>Explain</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
