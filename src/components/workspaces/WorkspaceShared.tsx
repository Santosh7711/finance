import React from 'react';
import { Download, HelpCircle, Sparkles } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { WaterfallStep } from '../../types/finsight';
import { formatINRChartAxis, formatINRCompact } from '../../utils/formatters';

interface TabItem {
  id: string;
  label: string;
}

interface WorkspaceHeaderProps {
  title: string;
  sourceLabel: string;
  summaryFinding: string;
  tabs: TabItem[];
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  onExportCsv: () => void;
  onAskAI: () => void;
  onBackHome: () => void;
}

export interface SegmentedTabItem {
  id: string;
  label: string;
}

interface SegmentedTabGroupProps {
  items: readonly SegmentedTabItem[];
  activeId: string;
  onChange: (id: string) => void;
  surface?: 'white' | 'subtle';
  ariaLabel?: string;
}

export const SegmentedTabGroup: React.FC<SegmentedTabGroupProps> = ({
  items,
  activeId,
  onChange,
  surface = 'subtle',
  ariaLabel,
}) => {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex max-w-full flex-wrap items-center gap-1 p-1 rounded-xl border border-[#E4E8EF] ${
        surface === 'white' ? 'bg-white' : 'bg-[#F5F7FA]'
      }`}
    >
      {items.map((item) => {
        const isActive = activeId === item.id;
        return (
          <button
            key={item.id}
            role="tab"
            aria-selected={isActive}
            type="button"
            onClick={() => onChange(item.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
              isActive
                ? 'bg-[#2563EB] text-white font-semibold shadow-xs'
                : 'text-[#64748B] hover:text-[#14243A] hover:bg-white/70'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
};

export const WorkspaceHeader: React.FC<WorkspaceHeaderProps> = ({
  title,
  sourceLabel,
  summaryFinding,
  tabs,
  activeTab,
  onSelectTab,
  onExportCsv,
  onAskAI,
  onBackHome,
}) => {
  return (
    <div className="card-surface overflow-hidden">
      <div className="px-5 py-4 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-1 max-w-4xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
            <button
              type="button"
              onClick={onBackHome}
              className="hover:text-[#2563EB] transition-colors cursor-pointer"
            >
              Home
            </button>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-[#14243A]">{title}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{sourceLabel}</span>
          </div>
          <p className="text-sm sm:text-[15px] font-semibold text-[#14243A] leading-snug text-balance">
            {summaryFinding}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#E4E8EF] bg-white hover:bg-[#F5F7FA] text-xs font-medium text-[#14243A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#64748B]" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={onAskAI}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Ask AI</span>
          </button>
        </div>
      </div>

      {/* Contextual Secondary Tabs */}
      <div
        role="tablist"
        aria-label={`${title} workspace sections`}
        className="px-4 sm:px-5 border-t border-[#E4E8EF] bg-[#F5F7FA]/60 flex items-center gap-1 overflow-x-auto no-scrollbar"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`relative py-2.5 px-3 text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2563EB] ${
                isActive ? 'text-[#2563EB] font-semibold' : 'text-[#64748B] font-medium hover:text-[#14243A]'
              }`}
            >
              {tab.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-2 right-2 h-[2px] bg-[#2563EB] rounded-t"
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export interface SimpleKpi {
  label: string;
  value: string;
  delta?: string;
  source: 'TallyPrime' | 'Zoho CRM' | 'Tally + Zoho';
  tone?: 'positive' | 'negative' | 'warning' | 'neutral';
  subtext?: string;
  onExplain?: () => void;
}

export const WorkspaceKpiStrip: React.FC<{ items: SimpleKpi[] }> = ({ items }) => {
  const colsClass =
    items.length <= 4
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
      : items.length === 5
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-5'
      : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6';

  return (
    <div className={`grid ${colsClass} gap-3`}>
      {items.map((item) => {
        const deltaColor =
          item.tone === 'positive'
            ? 'text-[#059669]'
            : item.tone === 'negative'
            ? 'text-[#E05260]'
            : item.tone === 'warning'
            ? 'text-[#D97706]'
            : 'text-[#64748B]';

        return (
          <div key={item.label} className="card-surface p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#64748B] truncate">{item.label}</span>
              <span className="text-[10px] text-[#64748B]/80 shrink-0">{item.source}</span>
            </div>
            <p className="text-xl font-bold tracking-tight text-[#14243A] font-mono-num">
              {item.value}
            </p>
            {(item.delta || item.subtext || item.onExplain) && (
              <div className="pt-2 border-t border-[#E4E8EF] flex items-end justify-between gap-2 text-[11px]">
                <div className="min-w-0 flex flex-col gap-0.5">
                  {item.delta && (
                    <span className={`font-semibold font-mono-num truncate ${deltaColor}`}>
                      {item.delta}
                    </span>
                  )}
                  {item.subtext && <span className="text-[#64748B] truncate">{item.subtext}</span>}
                </div>
                {item.onExplain && (
                  <button
                    type="button"
                    onClick={item.onExplain}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] hover:text-[#1D4ED8] shrink-0 cursor-pointer"
                  >
                    <HelpCircle className="w-3 h-3" />
                    <span>Explain</span>
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

interface WaterfallChartCardProps {
  title: string;
  subtitle: string;
  steps: WaterfallStep[];
  reconciliationLabel?: string;
  onExplain?: () => void;
}

export const WaterfallChartCard: React.FC<WaterfallChartCardProps> = ({
  title,
  subtitle,
  steps,
  reconciliationLabel,
  onExplain,
}) => {
  const chartData = steps.map((s) => {
    const base = s.isTotal ? 0 : Math.min(s.start, s.end);
    const bar = s.isTotal ? s.value : Math.abs(s.end - s.start);
    return {
      ...s,
      base: Math.max(0, base),
      bar: Math.max(0, bar),
    };
  });

  return (
    <div className="card-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <span className="text-xs text-[#64748B]">{subtitle}</span>
          <h3 className="text-[15px] font-semibold text-[#14243A]">{title}</h3>
        </div>
        <div className="flex items-center gap-3">
          {reconciliationLabel && (
            <span className="text-xs font-mono-num font-medium text-[#059669]">
              {reconciliationLabel}
            </span>
          )}
          {onExplain && (
            <button
              type="button"
              onClick={onExplain}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Explain this</span>
            </button>
          )}
        </div>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: '#64748B' }}
              axisLine={{ stroke: '#E4E8EF' }}
              tickLine={false}
            />
            <YAxis
              tickFormatter={formatINRChartAxis}
              tick={{ fontSize: 11, fill: '#64748B' }}
              axisLine={false}
              tickLine={false}
              width={56}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || !payload.length) return null;
                const row = payload[0].payload as WaterfallStep;
                return (
                  <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs min-w-[180px]">
                    <p className="font-semibold text-[#14243A] mb-1">{row.label}</p>
                    <p className="font-mono-num font-bold text-[#14243A]">
                      {row.value > 0 && !row.isTotal ? '+' : ''}
                      {formatINRCompact(row.value)}
                    </p>
                    <p className="text-[11px] text-[#64748B] font-mono-num mt-0.5">
                      Running balance: {formatINRCompact(row.end)}
                    </p>
                  </div>
                );
              }}
            />
            <Bar dataKey="base" stackId="wf" fill="transparent" isAnimationActive={false} />
            <Bar dataKey="bar" stackId="wf" radius={[4, 4, 0, 0]} maxBarSize={44}>
              {chartData.map((entry) => {
                const fill =
                  entry.tone === 'total'
                    ? '#14243A'
                    : entry.tone === 'positive'
                    ? '#059669'
                    : entry.tone === 'negative'
                    ? '#E05260'
                    : '#2563EB';
                return <Cell key={entry.id} fill={fill} />;
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="flex flex-wrap items-center gap-5 pt-3 mt-3 border-t border-[#E4E8EF] text-xs text-[#64748B]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#14243A]" /> Subtotal / Balance
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#059669]" /> Positive Addition / Profit
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#E05260]" /> Deduction / Outflow
        </span>
      </div>
    </div>
  );
};

export interface InsightItem {
  title: string;
  detail: string;
  source: string;
}

export const InsightsPanel: React.FC<{ heading: string; insights: InsightItem[] }> = ({
  heading,
  insights,
}) => {
  return (
    <div className="card-surface p-5">
      <h3 className="text-[15px] font-semibold text-[#14243A] mb-3">{heading}</h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:divide-x md:divide-[#E4E8EF]">
        {insights.map((ins, i) => (
          <div
            key={ins.title}
            className={`${i === 0 ? 'md:pr-4' : i === 1 ? 'md:px-4' : 'md:pl-4'} space-y-1`}
          >
            <span className="text-[11px] text-[#64748B]">{ins.source}</span>
            <p className="text-xs font-semibold text-[#14243A]">{ins.title}</p>
            <p className="text-xs text-[#64748B] leading-relaxed">{ins.detail}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
