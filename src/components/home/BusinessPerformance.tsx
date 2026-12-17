import React, { useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChevronRight, HelpCircle, Info, ShieldCheck } from 'lucide-react';
import {
  AgingBucket,
  DashboardSnapshot,
  PipelineStageSummary,
} from '../../types/finsight';
import {
  formatINRChartAxis,
  formatINRCompact,
  formatPercent,
  formatSignedBps,
} from '../../utils/formatters';

interface BusinessPerformanceProps {
  snapshot: DashboardSnapshot;
  onInspectHealthMethodology: () => void;
  onInspectAgingBucket: (bucket: AgingBucket) => void;
  onInspectPipelineStage: (stage: PipelineStageSummary) => void;
  onInspectCategory: (categoryId: string) => void;
  onExplainChart: (chartId: 'trend' | 'health' | 'category' | 'aging' | 'pipeline') => void;
}

export const BusinessPerformance: React.FC<BusinessPerformanceProps> = ({
  snapshot,
  onInspectHealthMethodology,
  onInspectAgingBucket,
  onInspectPipelineStage,
  onInspectCategory,
  onExplainChart,
}) => {
  const [showBudgetLine, setShowBudgetLine] = useState(true);

  const healthColor =
    snapshot.healthScore.overallScore >= 80
      ? '#059669'
      : snapshot.healthScore.overallScore >= 68
      ? '#0891B2'
      : snapshot.healthScore.overallScore >= 55
      ? '#F59E0B'
      : '#E05260';

  const maxPipelineStageValue = Math.max(
    ...snapshot.pipelineStages.map((s) => s.totalValue),
    1
  );

  return (
    <section aria-label="Business Performance" className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-[#14243A]">Business Performance</h2>
          <p className="text-xs text-[#64748B]">
            12-column operational telemetry · Revenue velocity, health score, category mix, cash aging &amp; CRM funnel
          </p>
        </div>
      </div>

      {/* 12-Column Asymmetric Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 1. Large Revenue vs Expenses & Profit Trend (8 columns) */}
        <div className="lg:col-span-8 card-surface p-5 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#64748B] mb-0.5">
                <span>TallyPrime Monthly P&amp;L Trend</span>
                <span aria-hidden="true">·</span>
                <span>{snapshot.periodLabel}</span>
              </div>
              <h3 className="text-[15px] font-semibold text-[#14243A]">
                Revenue vs Total Expenses &amp; Net Profit
              </h3>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onExplainChart('trend')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Explain this</span>
              </button>
              <button
                type="button"
                onClick={() => setShowBudgetLine((v) => !v)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  showBudgetLine
                    ? 'bg-[#2563EB]/8 border-[#2563EB]/30 text-[#2563EB]'
                    : 'bg-[#F5F7FA] border-[#E4E8EF] text-[#64748B]'
                }`}
              >
                {showBudgetLine ? 'Budget Target: On' : 'Budget Target: Off'}
              </button>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={snapshot.monthlySeries}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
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
                  content={({ active, payload, label }) => {
                    if (!active || !payload || !payload.length) return null;
                    const row = payload[0].payload;
                    return (
                      <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs min-w-[210px]">
                        <p className="font-semibold text-[#14243A] mb-2 border-b border-[#E4E8EF] pb-1.5">
                          {label} · TallyPrime Ledger
                        </p>
                        <div className="space-y-1 font-mono-num">
                          <div className="flex justify-between gap-4">
                            <span className="text-[#64748B] font-sans">Revenue</span>
                            <span className="font-semibold text-[#14243A]">
                              {formatINRCompact(row.revenue)}
                            </span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-[#64748B] font-sans">COGS + Opex</span>
                            <span className="font-semibold text-[#0891B2]">
                              {formatINRCompact(row.expenses)}
                            </span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-[#64748B] font-sans">Net Profit</span>
                            <span className="font-semibold text-[#059669]">
                              {formatINRCompact(row.netProfit)} ({formatPercent(row.netMarginPct)})
                            </span>
                          </div>
                          {showBudgetLine && (
                            <div className="flex justify-between gap-4 pt-1 border-t border-[#E4E8EF]">
                              <span className="text-[#64748B] font-sans">Budget Revenue</span>
                              <span className="font-medium text-[#D97706]">
                                {formatINRCompact(row.budgetRevenue)}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="revenue"
                  name="Revenue"
                  fill="#2563EB"
                  radius={[4, 4, 0, 0]}
                  barSize={snapshot.monthlySeries.length > 6 ? 16 : 26}
                />
                <Bar
                  dataKey="expenses"
                  name="Total Expenses"
                  fill="#CBD5E1"
                  radius={[4, 4, 0, 0]}
                  barSize={snapshot.monthlySeries.length > 6 ? 16 : 26}
                />
                <Line
                  type="monotone"
                  dataKey="netProfit"
                  name="Net Profit"
                  stroke="#059669"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#059669', strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
                {showBudgetLine && (
                  <Line
                    type="monotone"
                    dataKey="budgetRevenue"
                    name="Budget Revenue"
                    stroke="#F59E0B"
                    strokeWidth={1.75}
                    strokeDasharray="4 4"
                    dot={false}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          {/* Chart Legend */}
          <div className="flex flex-wrap items-center gap-5 pt-3 mt-3 border-t border-[#E4E8EF] text-xs text-[#64748B]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#2563EB]" /> Revenue
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#CBD5E1]" /> COGS + Operating Expenses
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-[#059669]" /> Net Profit
            </span>
            {showBudgetLine && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 border-t-2 border-dashed border-[#F59E0B]" /> Budget Target
              </span>
            )}
          </div>
        </div>

        {/* 2. Financial Health Score with Transparent Methodology (4 columns) */}
        <div className="lg:col-span-4 card-surface p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <span className="text-xs text-[#64748B]">Composite Diagnostic</span>
                <h3 className="text-[15px] font-semibold text-[#14243A]">
                  Financial Health Score
                </h3>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onExplainChart('health')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Explain</span>
                </button>
                <button
                  type="button"
                  onClick={onInspectHealthMethodology}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] hover:text-[#14243A] transition-colors cursor-pointer"
                >
                  <Info className="w-3.5 h-3.5" />
                  <span>Methodology</span>
                </button>
              </div>
            </div>

            {/* Score Summary Row */}
            <div className="flex items-center gap-4 pb-4 border-b border-[#E4E8EF]">
              <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
                <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
                  <circle
                    cx="40"
                    cy="40"
                    r="33"
                    fill="none"
                    stroke="#E4E8EF"
                    strokeWidth="7"
                  />
                  <circle
                    cx="40"
                    cy="40"
                    r="33"
                    fill="none"
                    stroke={healthColor}
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={`${(snapshot.healthScore.overallScore / 100) * 207.3} 207.3`}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl font-bold text-[#14243A] font-mono-num leading-none">
                    {snapshot.healthScore.overallScore}
                  </span>
                  <span className="text-[10px] text-[#64748B] font-mono-num">/ 100</span>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" style={{ color: healthColor }} />
                  <span className="text-sm font-semibold text-[#14243A]">
                    {snapshot.healthScore.rating}
                  </span>
                  <span className="text-xs text-[#64748B] font-mono-num">
                    ({snapshot.healthScore.deltaVsComparison >= 0 ? '+' : ''}
                    {snapshot.healthScore.deltaVsComparison} pts)
                  </span>
                </div>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  {snapshot.healthScore.summary}
                </p>
              </div>
            </div>

            {/* 5 Weighted Pillars */}
            <div className="mt-4 space-y-2.5">
              {snapshot.healthScore.pillars.map((pillar) => {
                const barColor =
                  pillar.status === 'strong'
                    ? 'bg-[#059669]'
                    : pillar.status === 'moderate'
                    ? 'bg-[#0891B2]'
                    : 'bg-[#F59E0B]';

                return (
                  <div key={pillar.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#14243A] font-medium truncate pr-2">
                        {pillar.name}{' '}
                        <span className="text-[#64748B] font-normal">({pillar.weightPct}%)</span>
                      </span>
                      <span className="font-mono-num font-semibold text-[#14243A] shrink-0">
                        {pillar.score}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#F1F5F9] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColor}`}
                        style={{ width: `${pillar.score}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={onInspectHealthMethodology}
            className="mt-4 pt-3 border-t border-[#E4E8EF] w-full flex items-center justify-between text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] transition-colors"
          >
            <span>View transparent scoring formula &amp; inputs</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 3. Revenue Contribution by Business Category (4 columns) */}
        <div className="lg:col-span-4 card-surface p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div>
                <span className="text-xs text-[#64748B]">Category Margin Mix</span>
                <h3 className="text-[15px] font-semibold text-[#14243A]">
                  Revenue by Business Category
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onExplainChart('category')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer shrink-0"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Explain this</span>
              </button>
            </div>

            <div className="divide-y divide-[#E4E8EF]">
              {snapshot.categoryContributions.map((cat) => {
                const marginBad = cat.marginDeltaBps < -120;
                const marginGood = cat.marginDeltaBps > 50;
                return (
                  <button
                    key={cat.categoryId}
                    type="button"
                    onClick={() => onInspectCategory(cat.categoryId)}
                    className="w-full py-3 first:pt-1 last:pb-1 text-left hover:bg-[#F5F7FA] -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-semibold text-[#14243A] truncate">
                        {cat.categoryName}
                      </span>
                      <span className="text-xs font-bold font-mono-num text-[#14243A] shrink-0">
                        {formatINRCompact(cat.revenue)}
                      </span>
                    </div>

                    <div className="h-1.5 w-full rounded-full bg-[#F1F5F9] overflow-hidden mb-1.5">
                      <div
                        className="h-full rounded-full bg-[#2563EB]"
                        style={{ width: `${Math.max(8, cat.sharePct)}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-[#64748B] font-mono-num">
                      <span>{formatPercent(cat.sharePct)} share</span>
                      <span>
                        GM {formatPercent(cat.grossMarginPct)}{' '}
                        <span
                          className={
                            marginBad
                              ? 'text-[#E05260] font-semibold'
                              : marginGood
                              ? 'text-[#059669] font-semibold'
                              : 'text-[#64748B]'
                          }
                        >
                          ({formatSignedBps(cat.marginDeltaBps)})
                        </span>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 4. Cash Position & Receivable Aging (4 columns) */}
        <div className="lg:col-span-4 card-surface p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <span className="text-xs text-[#64748B]">TallyPrime Liquidity &amp; Debtors</span>
                <h3 className="text-[15px] font-semibold text-[#14243A]">
                  Cash Position &amp; Receivable Aging
                </h3>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <span className="text-xs font-mono-num font-semibold text-[#0891B2]">
                  {snapshot.cashPosition.runwayMonths}m buffer
                </span>
                <button
                  type="button"
                  onClick={() => onExplainChart('aging')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Explain</span>
                </button>
              </div>
            </div>

            {/* Cash Summary Strip */}
            <div className="grid grid-cols-2 gap-3 pb-3.5 mb-3.5 border-b border-[#E4E8EF]">
              <div>
                <span className="text-[11px] text-[#64748B]">Cash &amp; Liquid FD</span>
                <p className="text-base font-bold text-[#14243A] font-mono-num">
                  {formatINRCompact(snapshot.cashPosition.totalCash)}
                </p>
              </div>
              <div>
                <span className="text-[11px] text-[#64748B]">Open Receivables</span>
                <p className="text-base font-bold text-[#14243A] font-mono-num">
                  {formatINRCompact(snapshot.totalReceivables)}
                </p>
              </div>
            </div>

            {/* Aging Buckets */}
            <div className="space-y-2.5">
              {snapshot.receivableAging.map((b) => {
                const barColor =
                  b.severity === 'critical'
                    ? 'bg-[#E05260]'
                    : b.severity === 'high'
                    ? 'bg-[#F59E0B]'
                    : b.severity === 'watch'
                    ? 'bg-[#0891B2]'
                    : 'bg-[#059669]';

                return (
                  <button
                    key={b.bucket}
                    type="button"
                    onClick={() => onInspectAgingBucket(b)}
                    className="w-full text-left hover:bg-[#F5F7FA] -mx-2 px-2 py-1.5 rounded-lg transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-[#14243A]">
                        {b.bucket}{' '}
                        <span className="text-[11px] text-[#64748B] font-normal">
                          · {b.invoiceCount} inv
                        </span>
                      </span>
                      <span className="font-mono-num font-semibold text-[#14243A]">
                        {formatINRCompact(b.amount)}{' '}
                        <span className="text-[11px] text-[#64748B] font-normal">
                          ({formatPercent(b.sharePct, 0)})
                        </span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#F1F5F9] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColor}`}
                        style={{ width: `${Math.max(4, b.sharePct)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="mt-3 pt-3 border-t border-[#E4E8EF] text-[11px] text-[#64748B]">
            Click any aging bucket to inspect overdue TallyPrime invoices.
          </p>
        </div>

        {/* 5. Zoho Sales Pipeline (4 columns) */}
        <div className="lg:col-span-4 card-surface p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <span className="text-xs text-[#64748B]">Zoho CRM Deal Funnel</span>
                <h3 className="text-[15px] font-semibold text-[#14243A]">
                  Zoho Sales Pipeline
                </h3>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <span className="text-xs font-mono-num font-semibold text-[#2563EB]">
                  {formatINRCompact(snapshot.weightedOpenPipeline)} wtd
                </span>
                <button
                  type="button"
                  onClick={() => onExplainChart('pipeline')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Explain</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pb-3.5 mb-3.5 border-b border-[#E4E8EF]">
              <div>
                <span className="text-[11px] text-[#64748B]">Open Pipeline</span>
                <p className="text-base font-bold text-[#14243A] font-mono-num">
                  {formatINRCompact(snapshot.totalOpenPipeline)}
                </p>
              </div>
              <div>
                <span className="text-[11px] text-[#64748B]">Stalled Deals</span>
                <p className="text-base font-bold text-[#D97706] font-mono-num">
                  {formatINRCompact(snapshot.stalledPipelineValue)}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              {snapshot.pipelineStages.map((stage) => {
                const widthPct = (stage.totalValue / maxPipelineStageValue) * 100;
                const isClosed = stage.stage === 'Closed Won';
                return (
                  <button
                    key={stage.stage}
                    type="button"
                    onClick={() => onInspectPipelineStage(stage)}
                    className="w-full text-left hover:bg-[#F5F7FA] -mx-2 px-2 py-1.5 rounded-lg transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-[#14243A]">
                        {stage.stage}
                        <span className="text-[11px] text-[#64748B] font-normal">
                          {' '}
                          · {stage.dealCount}
                          {stage.stalledCount > 0 ? ` (${stage.stalledCount} stalled)` : ''}
                        </span>
                      </span>
                      <span className="font-mono-num font-semibold text-[#14243A]">
                        {formatINRCompact(stage.totalValue)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#F1F5F9] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          isClosed
                            ? 'bg-[#059669]'
                            : stage.stalledCount > 0
                            ? 'bg-[#F59E0B]'
                            : 'bg-[#0891B2]'
                        }`}
                        style={{ width: `${Math.max(6, widthPct)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="mt-3 pt-3 border-t border-[#E4E8EF] text-[11px] text-[#64748B]">
            Click any stage to inspect deals &amp; Tally credit status.
          </p>
        </div>
      </div>
    </section>
  );
};
