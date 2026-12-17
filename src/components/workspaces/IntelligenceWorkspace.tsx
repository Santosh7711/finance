import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarRange,
  CheckCircle2,
  FileText,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { forecastEngine } from '../../services/forecastEngine';
import { insightsEngine } from '../../services/insightsEngine';
import { riskEngine } from '../../services/riskEngine';
import {
  DashboardSnapshot,
  ExplainableTopic,
  GlobalFilterState,
  InsightCategory,
  RiskReviewStatus,
  WorkspaceId,
} from '../../types/finsight';
import { exportToCsv } from '../../utils/csvExport';
import {
  formatINRChartAxis,
  formatINRCompact,
  formatPercent,
  formatSignedPercent,
} from '../../utils/formatters';
import { Customer360Drawer } from '../drawers/Customer360Drawer';
import { TransactionDrawer, TransactionRow } from '../drawers/TransactionDrawer';
import {
  SegmentedTabGroup,
  SimpleKpi,
  WorkspaceHeader,
  WorkspaceKpiStrip,
} from './WorkspaceShared';

interface IntelligenceWorkspaceProps {
  snapshot: DashboardSnapshot;
  filters: GlobalFilterState;
  requestedTab?: string;
  demoResetKey?: number;
  onChangeFilters: (next: GlobalFilterState) => void;
  onNavigateWorkspace: (ws: WorkspaceId, tab?: string) => void;
  onAskAI: (prompt: string) => void;
  onBackHome: () => void;
  onExplain: (topic: ExplainableTopic) => void;
}

type IntelTab = 'insights' | 'forecasting' | 'scenario' | 'risk';

const INTEL_TABS: { id: IntelTab; label: string }[] = [
  { id: 'insights', label: 'AI Insights' },
  { id: 'forecasting', label: 'Forecasting' },
  { id: 'scenario', label: 'Scenario Lab' },
  { id: 'risk', label: 'Risk & Actions' },
];

const RISK_STATUS_OPTIONS: RiskReviewStatus[] = [
  'New',
  'Under Review',
  'Action Assigned',
  'Resolved',
  'Dismissed',
];

const RISK_STORAGE_KEY = 'finsight_risk_statuses_v1';

export const IntelligenceWorkspace: React.FC<IntelligenceWorkspaceProps> = ({
  snapshot,
  filters,
  requestedTab,
  demoResetKey,
  onChangeFilters,
  onNavigateWorkspace,
  onAskAI,
  onBackHome,
  onExplain,
}) => {
  const [activeTab, setActiveTab] = useState<IntelTab>('insights');
  const [insightFilter, setInsightFilter] = useState<'all' | InsightCategory | 'cross_system'>('all');
  const [forecastMetric, setForecastMetric] = useState<'revenue' | 'cash'>('revenue');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [activeTxDrawer, setActiveTxDrawer] = useState<{
    title: string;
    subtitle: string;
    rows: TransactionRow[];
  } | null>(null);

  // Scenario Lab sliders
  const [revGrowthAdjPct, setRevGrowthAdjPct] = useState(5);
  const [expReductionPct, setExpReductionPct] = useState(4);
  const [overdueRecoveryPct, setOverdueRecoveryPct] = useState(50);
  const [dealConversionPct, setDealConversionPct] = useState(25);

  // Risk & Actions status filter & local persistence
  const [riskStatusFilter, setRiskStatusFilter] = useState<'all' | RiskReviewStatus>('all');
  const [reviewStatuses, setReviewStatuses] = useState<Record<string, RiskReviewStatus>>(() => {
    try {
      const saved = localStorage.getItem(RISK_STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    if (requestedTab && INTEL_TABS.some((t) => t.id === requestedTab)) {
      setActiveTab(requestedTab as IntelTab);
    }
  }, [requestedTab]);

  useEffect(() => {
    if (!demoResetKey) return;
    setActiveTab('insights');
    setInsightFilter('all');
    setForecastMetric('revenue');
    setActiveTxDrawer(null);
    setRevGrowthAdjPct(5);
    setExpReductionPct(4);
    setOverdueRecoveryPct(50);
    setDealConversionPct(25);
    setRiskStatusFilter('all');
    setReviewStatuses({});
  }, [demoResetKey]);

  useEffect(() => {
    try {
      localStorage.setItem(RISK_STORAGE_KEY, JSON.stringify(reviewStatuses));
    } catch {
      // Ignore storage quota errors
    }
  }, [reviewStatuses]);

  const insights = useMemo(
    () => insightsEngine.generateInsights(snapshot, filters),
    [snapshot, filters]
  );

  const forecast = useMemo(
    () => forecastEngine.generateForecast(snapshot, filters),
    [snapshot, filters]
  );

  const lastActualLabel = useMemo(() => {
    const actuals = forecast.series.filter((p) => !p.isForecast);
    return actuals.length > 0 ? actuals[actuals.length - 1].label : undefined;
  }, [forecast.series]);

  const riskQueue = useMemo(
    () => riskEngine.buildActionQueue(snapshot, insights),
    [snapshot, insights]
  );

  const filteredInsights = useMemo(() => {
    if (insightFilter === 'all') return insights;
    if (insightFilter === 'cross_system') return insights.filter((i) => i.isCrossSystem);
    return insights.filter((i) => i.category === insightFilter);
  }, [insights, insightFilter]);

  const getRiskStatus = (riskId: string, fallback: RiskReviewStatus): RiskReviewStatus =>
    reviewStatuses[`${snapshot.company.id}:${riskId}`] || fallback;

  const updateRiskStatus = (riskId: string, status: RiskReviewStatus) => {
    setReviewStatuses((prev) => ({
      ...prev,
      [`${snapshot.company.id}:${riskId}`]: status,
    }));
  };

  const filteredRiskQueue = useMemo(() => {
    if (riskStatusFilter === 'all') return riskQueue;
    return riskQueue.filter(
      (r) => getRiskStatus(r.id, r.defaultStatus) === riskStatusFilter
    );
  }, [riskQueue, riskStatusFilter, reviewStatuses, snapshot.company.id]);

  // Baseline P&L + Cash figures for Scenario Lab
  const revKpi = snapshot.kpis.find((k) => k.id === 'revenue')!;
  const gpKpi = snapshot.kpis.find((k) => k.id === 'grossProfit')!;
  const npKpi = snapshot.kpis.find((k) => k.id === 'netProfit')!;

  const scenario = useMemo(() => {
    const baseRev = revKpi.value;
    const baseCogs = baseRev - gpKpi.value;
    const cogsRatio = baseRev > 0 ? baseCogs / baseRev : 0.62;
    const baseOpex =
      snapshot.departmentExpenses.reduce((s, d) => s + d.actual, 0) +
      snapshot.unallocatedCorporateCost;
    const ebitda = gpKpi.value - baseOpex;
    const baseDaInt = Math.max(0, ebitda - npKpi.value);

    const growthRevDelta = Math.round(baseRev * (revGrowthAdjPct / 100));
    const pipelineBookedDelta = Math.round(
      snapshot.totalOpenPipeline * (dealConversionPct / 100)
    );
    const projectedRevenue = Math.max(0, baseRev + growthRevDelta + pipelineBookedDelta);

    const projectedCogs = Math.round(projectedRevenue * cogsRatio);
    const opexSavings = Math.round(baseOpex * (expReductionPct / 100));
    const projectedOpex = Math.max(0, baseOpex - opexSavings);
    const projectedExpenses = projectedCogs + projectedOpex + baseDaInt;

    const projectedNetProfit = projectedRevenue - projectedExpenses;
    const baseMarginPct = baseRev > 0 ? (npKpi.value / baseRev) * 100 : 0;
    const projectedMarginPct =
      projectedRevenue > 0 ? (projectedNetProfit / projectedRevenue) * 100 : 0;

    // Cash collections strictly distinguished from Booked Revenue:
    // 1. Existing baseline customer collections
    // 2. ~78% immediate cash realization on incremental GST-inclusive revenue delta
    // 3. Direct overdue AR collection recovery (lifts cash without inflating P&L revenue)
    const gstMultiplier = snapshot.company.id === 'COMP-KPE' ? 1.18 : 1.12;
    const incrementalRevCash = Math.round(
      (growthRevDelta + pipelineBookedDelta) * gstMultiplier * 0.78
    );
    const overdueRecoveryCash = Math.round(
      snapshot.overdueReceivables * (overdueRecoveryPct / 100)
    );

    const baseCollections = snapshot.cashFlow.customerCollections;
    const projectedCollections =
      baseCollections + incrementalRevCash + overdueRecoveryCash;

    const baseCash = snapshot.cashFlow.closingCash;
    const incrementalCogsCashOut = Math.round(
      (projectedCogs - baseCogs) * 0.85
    );
    const projectedCash =
      baseCash +
      incrementalRevCash +
      overdueRecoveryCash +
      opexSavings -
      incrementalCogsCashOut;

    return {
      baseRev,
      projectedRevenue,
      baseExpenses: baseCogs + baseOpex + baseDaInt,
      projectedExpenses,
      baseNetProfit: npKpi.value,
      projectedNetProfit,
      baseMarginPct,
      projectedMarginPct,
      baseCollections,
      projectedCollections,
      overdueRecoveryCash,
      incrementalRevCash,
      pipelineBookedDelta,
      opexSavings,
      baseCash,
      projectedCash,
      comparisonChart: [
        {
          metric: 'Booked Revenue',
          Baseline: baseRev,
          Projected: projectedRevenue,
        },
        {
          metric: 'Cash Collections',
          Baseline: baseCollections,
          Projected: projectedCollections,
        },
        {
          metric: 'Net Profit',
          Baseline: npKpi.value,
          Projected: projectedNetProfit,
        },
        {
          metric: 'Closing Cash',
          Baseline: baseCash,
          Projected: projectedCash,
        },
      ],
    };
  }, [
    revKpi.value,
    gpKpi.value,
    npKpi.value,
    snapshot,
    revGrowthAdjPct,
    expReductionPct,
    overdueRecoveryPct,
    dealConversionPct,
  ]);

  // Top KPI strip for Intelligence Workspace
  const intelKpis: SimpleKpi[] = [
    {
      label: 'Detected Signals',
      value: `${insights.length} signals`,
      delta: `${insights.filter((i) => i.isCrossSystem).length} cross-system · ${insights.filter((i) => i.category === 'risk').length} risks`,
      source: 'Tally + Zoho',
      tone: 'neutral',
      subtext: `Quantified over ${snapshot.periodLabel}`,
    },
    {
      label: '3M Forecast Revenue',
      value: forecast.enabled
        ? formatINRCompact(forecast.totals.baselineRevenue3M)
        : 'Requires ≥4M',
      delta: forecast.enabled
        ? `${forecast.selectedModel} · ${forecast.backtest.revenueWapePct}% WAPE`
        : `${forecast.historyMonthsUsed}M selected`,
      source: 'TallyPrime',
      tone: forecast.enabled ? 'positive' : 'warning',
      subtext: forecast.enabled
        ? `Range ${formatINRCompact(forecast.totals.revenueLower3M)}–${formatINRCompact(forecast.totals.revenueUpper3M)}`
        : 'Switch to 6M or Full FY',
    },
    {
      label: '3M Projected Cash',
      value: forecast.enabled
        ? formatINRCompact(forecast.totals.projectedEndingCashBaseline)
        : formatINRCompact(snapshot.cashPosition.totalCash),
      delta: forecast.enabled
        ? `${forecast.assumptions.collectionEfficiencyPct}% AR efficiency`
        : 'Current closing cash',
      source: 'TallyPrime',
      tone: 'positive',
      subtext: forecast.enabled
        ? `+${formatINRCompact(forecast.assumptions.overdueRecoveryPerMonth)}/mo AR recovery`
        : 'Insufficient horizon',
      onExplain: () =>
        onExplain({
          id: 'intel-cash-forecast',
          title: '3-Month Cash Forecast Model',
          source: 'Simulated Forecast Engine · TallyPrime Ledger Baseline',
          currentValue: forecast.enabled
            ? formatINRCompact(forecast.totals.projectedEndingCashBaseline)
            : 'Disabled (<4 months history)',
          whatChanged: forecast.enabled
            ? `Baseline cash projects from ${formatINRCompact(snapshot.cashPosition.totalCash)} to ${formatINRCompact(forecast.totals.projectedEndingCashBaseline)} over 3 months (${formatINRCompact(forecast.totals.projectedEndingCashLower)}–${formatINRCompact(forecast.totals.projectedEndingCashUpper)} 80% error range).`
            : 'Cash projection disabled because the selected window contains fewer than 4 historical months.',
          whatContributed: forecast.enabled
            ? `${forecast.selectedModel} model won walk-forward backtesting (${forecast.backtest.revenueWapePct}% revenue WAPE, MAE ${formatINRCompact(forecast.backtest.revenueMae)}), paired with ${forecast.assumptions.collectionEfficiencyPct}% AR collection efficiency.`
            : 'Minimum 4 months of ledger history is required for walk-forward validation.',
          whyItMatters:
            'Separating AR collection efficiency from P&L revenue growth prevents mistaking booked sales for immediate liquidity.',
          nextInvestigation:
            'Compare Optimistic vs Pessimistic cash bounds against upcoming vendor & GST payment obligations in Cash Flow.',
          causationNote:
            'Deterministic simulation derived from historical TallyPrime ledger cash flows and walk-forward MAE error bands; not a guaranteed treasury outcome.',
          formula:
            'Ending Cash(t) = Cash(t-1) + [Rev(t) × (1+GST) × Collection%] + Overdue Recovery − [Exp(t) × Settlement%]',
          calculationSteps: [
            `Selected Revenue/Expense Model: ${forecast.selectedModel} (lowest walk-forward WAPE)`,
            `Starting Closing Cash: ${formatINRCompact(snapshot.cashPosition.totalCash)}`,
            `Monthly Revenue Growth Assumption: ${formatSignedPercent(forecast.assumptions.revenueGrowthRatePct)}`,
            `Current AR Collection Efficiency: ${forecast.assumptions.collectionEfficiencyPct}%`,
            `Monthly Overdue AR Recovery: +${formatINRCompact(forecast.assumptions.overdueRecoveryPerMonth)}`,
            `Payable Settlement Cadence: ${forecast.assumptions.payableSettlementRatioPct}%`,
          ],
          comparisonLabel: '80% Error-Derived Range',
          comparisonValue: forecast.enabled
            ? `${formatINRCompact(forecast.totals.projectedEndingCashLower)} – ${formatINRCompact(forecast.totals.projectedEndingCashUpper)}`
            : 'N/A',
          deltaSummary: forecast.enabled
            ? `Pessimistic floor ${formatINRCompact(forecast.totals.projectedEndingCashPessimistic)}`
            : 'Select ≥4 months to compute',
          contributingFactors: [
            {
              factor: `${forecast.selectedModel} Revenue Backtest (WAPE / MAE)`,
              impact: `${forecast.backtest.revenueWapePct}% (${formatINRCompact(forecast.backtest.revenueMae)})`,
              direction: forecast.backtest.revenueWapePct <= 10 ? 'positive' : 'neutral',
            },
            {
              factor: `${forecast.selectedModel} Expense Backtest (WAPE / MAE)`,
              impact: `${forecast.backtest.expenseWapePct}% (${formatINRCompact(forecast.backtest.expenseMae)})`,
              direction: forecast.backtest.expenseWapePct <= 10 ? 'positive' : 'neutral',
            },
          ],
          supportingRecords: forecast.series
            .filter((p) => p.isForecast)
            .map((p) => ({
              label: p.label,
              detail: `Rev ${formatINRCompact(p.baselineRevenue || 0)} · Exp ${formatINRCompact(p.baselineExpenses || 0)}`,
              value: formatINRCompact(p.baselineCash || 0),
            })),
          followUpPrompt: `What drives our 3-month projected cash position for ${snapshot.company.shortName}?`,
        }),
    },
    {
      label: 'Prescriptive Queue',
      value: `${riskQueue.length} actions`,
      delta: `${riskQueue.filter((r) => r.priority === 'P1' || r.priority === 'P2').length} P1/P2 priority`,
      source: 'Tally + Zoho',
      tone: riskQueue.some((r) => r.priority === 'P1') ? 'negative' : 'warning',
      subtext: `${riskQueue.filter((r) => getRiskStatus(r.id, r.defaultStatus) === 'Resolved').length} resolved locally`,
    },
    {
      label: 'Scenario Profit Lift',
      value: `${scenario.projectedNetProfit - scenario.baseNetProfit >= 0 ? '+' : ''}${formatINRCompact(scenario.projectedNetProfit - scenario.baseNetProfit)}`,
      delta: `${formatPercent(scenario.projectedMarginPct)} simulated margin`,
      source: 'Tally + Zoho',
      tone: scenario.projectedNetProfit >= scenario.baseNetProfit ? 'positive' : 'negative',
      subtext: 'Interactive Scenario Lab output',
    },
  ];

  const handleExportCsv = () => {
    if (activeTab === 'insights') {
      exportToCsv(
        `${snapshot.company.shortName}_ai_insights.csv`,
        [
          'ID',
          'Category',
          'Cross-System',
          'Severity',
          'Title',
          'Current Value',
          'Prior Comparable',
          'Absolute Change',
          'Pct Change',
          'What Happened',
          'Why It Happened',
          'Impact',
          'Recommended Action',
          'Source',
        ],
        filteredInsights.map((i) => [
          i.id,
          i.category,
          i.isCrossSystem ? 'Yes' : 'No',
          i.severity,
          i.title,
          i.currentValueLabel,
          i.previousValueLabel,
          i.absoluteChangeLabel,
          i.pctChangeLabel,
          i.whatHappened,
          i.whyItHappened,
          i.impactLabel,
          i.recommendedAction,
          i.sourceSystem,
        ])
      );
      return;
    }
    if (activeTab === 'forecasting') {
      exportToCsv(
        `${snapshot.company.shortName}_forecast_3m_${forecast.selectedModel.toLowerCase().replace(/\s+/g, '_')}.csv`,
        [
          'Month',
          'Type',
          'Baseline Revenue',
          'MAE Lower Revenue',
          'MAE Upper Revenue',
          'Optimistic Revenue',
          'Pessimistic Revenue',
          'Baseline Expenses',
          'Baseline Cash',
          'MAE Lower Cash',
          'MAE Upper Cash',
        ],
        forecast.series.map((p) => [
          p.label,
          p.isForecast ? 'Forecast' : 'Actual',
          p.isForecast ? p.baselineRevenue || 0 : p.actualRevenue || 0,
          p.revenueLowerBound || '',
          p.revenueUpperBound || '',
          p.optimisticRevenue || '',
          p.pessimisticRevenue || '',
          p.isForecast ? p.baselineExpenses || 0 : p.actualExpenses || 0,
          p.isForecast ? p.baselineCash || 0 : p.actualCash || 0,
          p.cashLowerBound || '',
          p.cashUpperBound || '',
        ])
      );
      return;
    }
    if (activeTab === 'scenario') {
      exportToCsv(
        `${snapshot.company.shortName}_scenario_lab.csv`,
        ['Metric', 'Baseline (INR)', 'Simulated Projected (INR)', 'Variance (INR)'],
        scenario.comparisonChart.map((c) => [
          c.metric,
          c.Baseline,
          c.Projected,
          c.Projected - c.Baseline,
        ])
      );
      return;
    }
    exportToCsv(
      `${snapshot.company.shortName}_prescriptive_action_queue.csv`,
      [
        'Priority',
        'ID',
        'Title',
        'Category',
        'Severity',
        'Timeframe',
        'Estimated Impact',
        'Impact Qualification',
        'Owner',
        'Review Status',
        'Suggested Action',
      ],
      filteredRiskQueue.map((r) => [
        r.priority,
        r.id,
        r.title,
        r.category,
        r.severity,
        r.timeframe,
        r.impactLabel,
        r.impactQualification,
        r.responsibleTeam,
        getRiskStatus(r.id, r.defaultStatus),
        r.suggestedAction,
      ])
    );
  };

  const summaryFinding = `${insights.length} quantified intelligence signals (${insights.filter((i) => i.isCrossSystem).length} cross-system Tally × Zoho) & ${forecast.enabled ? `${forecast.selectedModel} forecast (${forecast.backtest.revenueWapePct}% WAPE)` : 'insufficient horizon for forecast'} over ${snapshot.periodLabel}.`;

  return (
    <div className="space-y-5">
      <WorkspaceHeader
        title="Intelligence"
        sourceLabel={`Simulated Explainable AI · ${snapshot.company.shortName} (${snapshot.periodLabel})`}
        summaryFinding={summaryFinding}
        tabs={INTEL_TABS}
        activeTab={activeTab}
        onSelectTab={(id) => setActiveTab(id as IntelTab)}
        onExportCsv={handleExportCsv}
        onAskAI={() =>
          onAskAI(`How is our business performing in ${snapshot.periodLabel} and what should management prioritize?`)
        }
        onBackHome={onBackHome}
      />

      <WorkspaceKpiStrip items={intelKpis} />

      {/* 1. AI INSIGHTS TAB */}
      {activeTab === 'insights' && (
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="min-w-0 max-w-full">
              <SegmentedTabGroup
                ariaLabel="Filter AI Insights by category"
                surface="white"
                activeId={insightFilter}
                onChange={(id) =>
                  setInsightFilter(id as 'all' | InsightCategory | 'cross_system')
                }
                items={[
                  { id: 'all', label: `All Signals (${insights.length})` },
                  {
                    id: 'cross_system',
                    label: `Cross-System (${insights.filter((i) => i.isCrossSystem).length})`,
                  },
                  {
                    id: 'performance',
                    label: `Performance (${insights.filter((i) => i.category === 'performance').length})`,
                  },
                  {
                    id: 'opportunity',
                    label: `Opportunities (${insights.filter((i) => i.category === 'opportunity').length})`,
                  },
                  {
                    id: 'risk',
                    label: `Risks (${insights.filter((i) => i.category === 'risk').length})`,
                  },
                ]}
              />
            </div>
            <span className="text-xs text-[#64748B]">
              Deterministic quantified variance &amp; cross-system detectors recalculate on filter change
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredInsights.map((ins) => {
              const severityText =
                ins.severity === 'critical'
                  ? 'text-[#E05260]'
                  : ins.severity === 'high'
                  ? 'text-[#D97706]'
                  : ins.severity === 'positive'
                  ? 'text-[#059669]'
                  : 'text-[#0891B2]';

              const categoryLabel = ins.isCrossSystem
                ? 'Cross-System'
                : ins.category === 'performance'
                ? 'Performance'
                : ins.category === 'opportunity'
                ? 'Opportunity'
                : 'Risk Signal';

              return (
                <div
                  key={ins.id}
                  className="card-surface p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                          <span className={severityText}>{categoryLabel}</span>
                          <span className="text-[#64748B]">·</span>
                          <span className="text-[#64748B] font-normal">{ins.sourceSystem}</span>
                        </div>
                        <h3 className="text-[15px] font-semibold text-[#14243A] leading-snug">
                          {ins.title}
                        </h3>
                      </div>
                      <span
                        className={`text-sm font-bold font-mono-num shrink-0 ${severityText}`}
                      >
                        {ins.impactLabel}
                      </span>
                    </div>

                    {/* Quantified Baseline vs Prior Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 rounded-lg bg-[#F5F7FA] border border-[#E4E8EF] text-xs">
                      <div>
                        <span className="text-[10px] text-[#64748B] block">Current</span>
                        <span className="font-mono-num font-semibold text-[#14243A]">
                          {ins.currentValueLabel}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#64748B] block">Comparable Prior</span>
                        <span className="font-mono-num font-medium text-[#64748B]">
                          {ins.previousValueLabel}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#64748B] block">Absolute Change</span>
                        <span className={`font-mono-num font-semibold ${severityText}`}>
                          {ins.absoluteChangeLabel}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#64748B] block">% Change</span>
                        <span className={`font-mono-num font-semibold ${severityText}`}>
                          {ins.pctChangeLabel}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div className="p-3 rounded-lg bg-[#F5F7FA] border border-[#E4E8EF]">
                        <span className="font-semibold text-[#14243A] block mb-0.5">
                          What happened
                        </span>
                        <p className="text-[#64748B] leading-relaxed">{ins.whatHappened}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-[#F5F7FA] border border-[#E4E8EF]">
                        <span className="font-semibold text-[#14243A] block mb-0.5">
                          Why it happened (Evidence)
                        </span>
                        <p className="text-[#64748B] leading-relaxed">{ins.whyItHappened}</p>
                      </div>
                    </div>

                    {ins.mainContributors.length > 0 && (
                      <div className="text-xs space-y-1">
                        <span className="text-[11px] font-semibold text-[#14243A] block">
                          Main Contributing Factors
                        </span>
                        <ul className="space-y-0.5 text-[#64748B]">
                          {ins.mainContributors.map((c, idx) => (
                            <li key={idx} className="leading-snug">
                              • {c}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                      {ins.supportingData.map((sd) => (
                        <div key={sd.label}>
                          <span className="text-[11px] text-[#64748B] block">{sd.label}</span>
                          <span className="font-mono-num font-semibold text-[#14243A]">
                            {sd.value}
                          </span>
                        </div>
                      ))}
                    </div>

                    {ins.dataQualityNote && (
                      <p className="text-[11px] text-[#64748B] bg-[#F5F7FA] border border-[#E4E8EF] rounded-lg px-2.5 py-1.5 leading-snug">
                        <span className="font-semibold text-[#14243A]">Data boundary: </span>
                        {ins.dataQualityNote}
                      </p>
                    )}

                    <div className="pt-2 border-t border-[#E4E8EF] text-xs">
                      <span className="font-semibold text-[#14243A]">Recommended action: </span>
                      <span className="text-[#64748B]">{ins.recommendedAction}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E4E8EF]">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onNavigateWorkspace(ins.targetWorkspace, ins.targetTab)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E4E8EF] hover:bg-[#F5F7FA] text-xs font-medium text-[#14243A] cursor-pointer"
                      >
                        <span>
                          Open{' '}
                          {ins.targetWorkspace === 'cashflow'
                            ? 'Cash Flow'
                            : ins.targetWorkspace.charAt(0).toUpperCase() +
                              ins.targetWorkspace.slice(1)}
                        </span>
                        <ArrowRight className="w-3 h-3 text-[#64748B]" />
                      </button>
                      {ins.relatedCustomerId && (
                        <button
                          type="button"
                          onClick={() => setSelectedCustomerId(ins.relatedCustomerId!)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#E4E8EF] hover:bg-[#F5F7FA] text-xs font-medium text-[#2563EB] cursor-pointer"
                        >
                          Customer 360
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onAskAI(ins.title)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Ask AI</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. FORECASTING TAB */}
      {activeTab === 'forecasting' && (
        <div className="space-y-5">
          {!forecast.enabled ? (
            <div className="card-surface p-8 text-center max-w-2xl mx-auto space-y-4">
              <div className="w-11 h-11 rounded-xl bg-[#F59E0B]/10 text-[#D97706] flex items-center justify-center mx-auto">
                <CalendarRange className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-base font-semibold text-[#14243A]">
                  Forecasting Disabled — Insufficient Historical Window
                </h2>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  {forecast.disabledReason}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onChangeFilters({ ...filters, dateRange: 'LAST_6M' })}
                  className="px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                >
                  Switch to Last 6 Months (H2)
                </button>
                <button
                  type="button"
                  onClick={() => onChangeFilters({ ...filters, dateRange: 'FULL_FY' })}
                  className="px-3.5 py-2 rounded-lg border border-[#E4E8EF] bg-white hover:bg-[#F5F7FA] text-xs font-medium text-[#14243A] cursor-pointer"
                >
                  Switch to Full FY (12 Months)
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-8 card-surface p-5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
                    <div className="min-w-0">
                      <span className="text-xs text-[#64748B]">
                        3-Month Forward Projection · Actual vs Optimistic / Baseline / Pessimistic
                      </span>
                      <h2 className="text-[15px] font-semibold text-[#14243A]">
                        {forecastMetric === 'revenue'
                          ? 'Revenue & Expense Trajectory (3-Month Forecast)'
                          : 'Cash Balance Projection (Collection & Payment Model)'}
                      </h2>
                    </div>

                    <div className="shrink-0 max-w-full">
                      <SegmentedTabGroup
                        ariaLabel="Select forecast metric"
                        surface="subtle"
                        activeId={forecastMetric}
                        onChange={(id) => setForecastMetric(id as 'revenue' | 'cash')}
                        items={[
                          { id: 'revenue', label: 'Revenue & Expenses' },
                          { id: 'cash', label: 'Cash Projection' },
                        ]}
                      />
                    </div>
                  </div>

                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart
                        data={forecast.series}
                        margin={{ top: 14, right: 12, left: 0, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 11, fill: '#64748B' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          tickFormatter={formatINRChartAxis}
                          tick={{ fontSize: 11, fill: '#64748B' }}
                          axisLine={false}
                          tickLine={false}
                          width={56}
                        />
                        <Tooltip formatter={(v) => formatINRCompact(Number(v ?? 0))} />
                        {lastActualLabel && (
                          <ReferenceLine
                            x={lastActualLabel}
                            stroke="#64748B"
                            strokeDasharray="3 3"
                            label={{
                              value: 'Forecast →',
                              position: 'top',
                              fill: '#64748B',
                              fontSize: 10,
                            }}
                          />
                        )}
                        {forecastMetric === 'revenue' ? (
                          <>
                            <Bar
                              dataKey="actualRevenue"
                              name="Actual Revenue"
                              fill="#14243A"
                              radius={[4, 4, 0, 0]}
                              maxBarSize={22}
                            />
                            <Bar
                              dataKey="actualExpenses"
                              name="Actual Expenses"
                              fill="#CBD5E1"
                              radius={[4, 4, 0, 0]}
                              maxBarSize={22}
                            />
                            <Line
                              type="monotone"
                              dataKey="revenueUpperBound"
                              name="80% MAE Upper"
                              stroke="#0891B2"
                              strokeWidth={1.5}
                              strokeDasharray="2 3"
                              dot={false}
                            />
                            <Line
                              type="monotone"
                              dataKey="revenueLowerBound"
                              name="80% MAE Lower"
                              stroke="#0891B2"
                              strokeWidth={1.5}
                              strokeDasharray="2 3"
                              dot={false}
                            />
                            <Line
                              type="monotone"
                              dataKey="optimisticRevenue"
                              name="Optimistic Rev"
                              stroke="#059669"
                              strokeWidth={2}
                              strokeDasharray="4 4"
                              dot={{ r: 3 }}
                            />
                            <Line
                              type="monotone"
                              dataKey="baselineRevenue"
                              name={`Baseline Rev (${forecast.selectedModel})`}
                              stroke="#2563EB"
                              strokeWidth={2.5}
                              dot={{ r: 3.5 }}
                            />
                            <Line
                              type="monotone"
                              dataKey="pessimisticRevenue"
                              name="Pessimistic Rev"
                              stroke="#E05260"
                              strokeWidth={2}
                              strokeDasharray="4 4"
                              dot={{ r: 3 }}
                            />
                            <Line
                              type="monotone"
                              dataKey="baselineExpenses"
                              name="Baseline Expenses"
                              stroke="#64748B"
                              strokeWidth={1.75}
                              dot={false}
                            />
                          </>
                        ) : (
                          <>
                            <Bar
                              dataKey="actualCash"
                              name="Actual Closing Cash"
                              fill="#14243A"
                              radius={[4, 4, 0, 0]}
                              maxBarSize={24}
                            />
                            <Line
                              type="monotone"
                              dataKey="cashUpperBound"
                              name="80% MAE Upper Cash"
                              stroke="#0891B2"
                              strokeWidth={1.5}
                              strokeDasharray="2 3"
                              dot={false}
                            />
                            <Line
                              type="monotone"
                              dataKey="cashLowerBound"
                              name="80% MAE Lower Cash"
                              stroke="#0891B2"
                              strokeWidth={1.5}
                              strokeDasharray="2 3"
                              dot={false}
                            />
                            <Line
                              type="monotone"
                              dataKey="optimisticCash"
                              name="Optimistic Cash"
                              stroke="#059669"
                              strokeWidth={2}
                              strokeDasharray="4 4"
                              dot={{ r: 3 }}
                            />
                            <Line
                              type="monotone"
                              dataKey="baselineCash"
                              name="Baseline Cash"
                              stroke="#2563EB"
                              strokeWidth={2.5}
                              dot={{ r: 3.5 }}
                            />
                            <Line
                              type="monotone"
                              dataKey="pessimisticCash"
                              name="Pessimistic Cash"
                              stroke="#E05260"
                              strokeWidth={2}
                              strokeDasharray="4 4"
                              dot={{ r: 3 }}
                            />
                          </>
                        )}
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="flex flex-wrap items-center gap-5 pt-3 mt-3 border-t border-[#E4E8EF] text-xs text-[#64748B]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#14243A]" /> Historical Actual
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-0.5 bg-[#2563EB]" /> Baseline ({forecast.selectedModel})
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-0.5 border-t-2 border-dotted border-[#0891B2]" /> 80% Error Bound (MAE)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-0.5 border-t-2 border-dashed border-[#059669]" /> Optimistic
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-0.5 border-t-2 border-dashed border-[#E05260]" /> Pessimistic
                    </span>
                  </div>
                </div>

                {/* Assumptions & Backtesting Error */}
                <div className="lg:col-span-4 space-y-4">
                  <div className="card-surface p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs text-[#64748B]">Auto-Selected Baseline</span>
                        <h3 className="text-sm font-semibold text-[#14243A]">
                          {forecast.selectedModel} &amp; Cash Assumptions
                        </h3>
                      </div>
                      <span className="text-[11px] font-semibold text-[#2563EB]">
                        Lowest WAPE
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B] leading-relaxed">
                      {forecast.methodology}
                    </p>
                    <div className="divide-y divide-[#E4E8EF] text-xs">
                      <div className="py-2 flex justify-between">
                        <span className="text-[#64748B]">Monthly Revenue Growth</span>
                        <span className="font-mono-num font-semibold text-[#14243A]">
                          {formatSignedPercent(forecast.assumptions.revenueGrowthRatePct)}/mo
                        </span>
                      </div>
                      <div className="py-2 flex justify-between">
                        <span className="text-[#64748B]">Monthly Expense Inflation</span>
                        <span className="font-mono-num font-semibold text-[#14243A]">
                          +{forecast.assumptions.expenseInflationPct}%/mo
                        </span>
                      </div>
                      <div className="py-2 flex justify-between">
                        <span className="text-[#64748B]">AR Collection Efficiency</span>
                        <span className="font-mono-num font-semibold text-[#059669]">
                          {forecast.assumptions.collectionEfficiencyPct}%
                        </span>
                      </div>
                      <div className="py-2 flex justify-between">
                        <span className="text-[#64748B]">Overdue AR Recovery</span>
                        <span className="font-mono-num font-semibold text-[#2563EB]">
                          +{formatINRCompact(forecast.assumptions.overdueRecoveryPerMonth)}/mo
                        </span>
                      </div>
                      <div className="py-2 flex justify-between">
                        <span className="text-[#64748B]">Payable Settlement Ratio</span>
                        <span className="font-mono-num font-semibold text-[#14243A]">
                          {forecast.assumptions.payableSettlementRatioPct}%
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="card-surface p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-[#14243A]">
                        Walk-Forward Error ({forecast.backtest.holdoutMonths}M Holdout)
                      </h3>
                      <span className="text-xs font-mono-num font-semibold text-[#0891B2]">
                        {forecast.historyMonthsUsed}M History
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="p-2.5 rounded-lg bg-[#F5F7FA] border border-[#E4E8EF]">
                        <span className="text-[11px] text-[#64748B]">Revenue WAPE</span>
                        <p className="text-sm font-bold font-mono-num text-[#14243A]">
                          {forecast.backtest.revenueWapePct}%
                        </p>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#F5F7FA] border border-[#E4E8EF]">
                        <span className="text-[11px] text-[#64748B]">Revenue MAE</span>
                        <p className="text-sm font-bold font-mono-num text-[#14243A]">
                          {formatINRCompact(forecast.backtest.revenueMae)}
                        </p>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#F5F7FA] border border-[#E4E8EF]">
                        <span className="text-[11px] text-[#64748B]">Expense WAPE</span>
                        <p className="text-sm font-bold font-mono-num text-[#14243A]">
                          {forecast.backtest.expenseWapePct}%
                        </p>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#F5F7FA] border border-[#E4E8EF]">
                        <span className="text-[11px] text-[#64748B]">Revenue MAPE</span>
                        <p className="text-sm font-bold font-mono-num text-[#14243A]">
                          {forecast.backtest.revenueMapePct}%
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-[#64748B] leading-relaxed">
                      {forecast.backtest.confidenceNote}
                    </p>
                  </div>
                </div>
              </div>

              {/* 3 Scenario Summary Row */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="card-surface p-4 space-y-1">
                  <span className="text-xs font-semibold text-[#059669]">Optimistic Case (3M)</span>
                  <p className="text-lg font-bold font-mono-num text-[#14243A]">
                    {formatINRCompact(forecast.totals.optimisticRevenue3M)} Revenue
                  </p>
                  <p className="text-xs font-mono-num text-[#64748B]">
                    Ending Cash: {formatINRCompact(forecast.totals.projectedEndingCashOptimistic)}
                  </p>
                </div>
                <div className="card-surface p-4 space-y-1">
                  <span className="text-xs font-semibold text-[#2563EB]">
                    Baseline Case ({forecast.selectedModel} · 3M)
                  </span>
                  <p className="text-lg font-bold font-mono-num text-[#14243A]">
                    {formatINRCompact(forecast.totals.baselineRevenue3M)} Revenue
                  </p>
                  <p className="text-xs font-mono-num text-[#64748B]">
                    80% Error Range: {formatINRCompact(forecast.totals.revenueLower3M)} –{' '}
                    {formatINRCompact(forecast.totals.revenueUpper3M)}
                  </p>
                  <p className="text-xs font-mono-num text-[#64748B]">
                    Ending Cash: {formatINRCompact(forecast.totals.projectedEndingCashBaseline)} (
                    {formatINRCompact(forecast.totals.projectedEndingCashLower)}–
                    {formatINRCompact(forecast.totals.projectedEndingCashUpper)})
                  </p>
                </div>
                <div className="card-surface p-4 space-y-1">
                  <span className="text-xs font-semibold text-[#E05260]">Pessimistic Case (3M)</span>
                  <p className="text-lg font-bold font-mono-num text-[#14243A]">
                    {formatINRCompact(forecast.totals.pessimisticRevenue3M)} Revenue
                  </p>
                  <p className="text-xs font-mono-num text-[#64748B]">
                    Ending Cash: {formatINRCompact(forecast.totals.projectedEndingCashPessimistic)}
                  </p>
                </div>
              </div>

              {/* 4-Model Walk-Forward Leaderboard + Step-by-Step Holdout Errors */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 card-surface p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-xs text-[#64748B]">Model Selection Transparency</span>
                      <h3 className="text-sm font-semibold text-[#14243A]">
                        4-Model Walk-Forward Backtest Comparison
                      </h3>
                    </div>
                    <span className="text-xs font-semibold text-[#2563EB]">
                      Winner: {forecast.selectedModel}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead className="border-b border-[#E4E8EF] text-[#64748B]">
                        <tr>
                          <th className="py-2 pr-3 font-semibold">Model</th>
                          <th className="py-2 px-2 font-semibold">Status</th>
                          <th className="py-2 px-2 font-semibold text-right">Rev MAE</th>
                          <th className="py-2 px-2 font-semibold text-right">Rev WAPE</th>
                          <th className="py-2 px-2 font-semibold text-right">Rev MAPE</th>
                          <th className="py-2 pl-2 font-semibold text-right">Exp WAPE</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4E8EF]">
                        {forecast.modelComparisons.map((m) => (
                          <tr key={m.model} className={m.isSelected ? 'bg-[#2563EB]/5' : ''}>
                            <td className="py-2.5 pr-3">
                              <span className="font-semibold text-[#14243A] block">{m.model}</span>
                              <span className="text-[11px] text-[#64748B] block">
                                {m.unavailableReason || m.description}
                              </span>
                            </td>
                            <td className="py-2.5 px-2 whitespace-nowrap">
                              {!m.available ? (
                                <span className="text-[#64748B]">Unavailable</span>
                              ) : m.isSelected ? (
                                <span className="font-semibold text-[#2563EB]">Selected</span>
                              ) : (
                                <span className="text-[#64748B]">Evaluated</span>
                              )}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono-num text-[#14243A]">
                              {m.available ? formatINRCompact(m.revenueMae) : '—'}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono-num font-semibold text-[#14243A]">
                              {m.available ? `${m.revenueWapePct}%` : '—'}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono-num text-[#64748B]">
                              {m.available ? `${m.revenueMapePct}%` : '—'}
                            </td>
                            <td className="py-2.5 pl-2 text-right font-mono-num text-[#64748B]">
                              {m.available ? `${m.expenseWapePct}%` : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="lg:col-span-5 card-surface p-5 space-y-3">
                  <div>
                    <span className="text-xs text-[#64748B]">Out-of-Sample Holdout Audit</span>
                    <h3 className="text-sm font-semibold text-[#14243A]">
                      {forecast.selectedModel} Walk-Forward Backtest Steps
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead className="border-b border-[#E4E8EF] text-[#64748B]">
                        <tr>
                          <th className="py-2 pr-2 font-semibold">Month</th>
                          <th className="py-2 px-2 font-semibold text-right">Actual</th>
                          <th className="py-2 px-2 font-semibold text-right">Predicted</th>
                          <th className="py-2 px-2 font-semibold text-right">Abs Error</th>
                          <th className="py-2 pl-2 font-semibold text-right">Err %</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4E8EF]">
                        {forecast.backtestSteps.map((st) => (
                          <tr key={st.monthLabel}>
                            <td className="py-2 pr-2 font-medium text-[#14243A]">
                              {st.monthLabel}
                            </td>
                            <td className="py-2 px-2 text-right font-mono-num text-[#14243A]">
                              {formatINRCompact(st.actualRevenue)}
                            </td>
                            <td className="py-2 px-2 text-right font-mono-num text-[#64748B]">
                              {formatINRCompact(st.predictedRevenue)}
                            </td>
                            <td className="py-2 px-2 text-right font-mono-num text-[#D97706]">
                              {formatINRCompact(st.absError)}
                            </td>
                            <td className="py-2 pl-2 text-right font-mono-num text-[#64748B]">
                              {st.absPctError}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. SCENARIO LAB TAB */}
      {activeTab === 'scenario' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Interactive Levers */}
            <div className="lg:col-span-5 card-surface p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs text-[#2563EB] font-semibold">
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Interactive Financial Simulation</span>
                  </div>
                  <h2 className="text-[15px] font-semibold text-[#14243A] mt-0.5">
                    Adjust Revenue, Cost &amp; Cash Levers
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRevGrowthAdjPct(0);
                    setExpReductionPct(0);
                    setOverdueRecoveryPct(0);
                    setDealConversionPct(0);
                  }}
                  disabled={
                    revGrowthAdjPct === 0 &&
                    expReductionPct === 0 &&
                    overdueRecoveryPct === 0 &&
                    dealConversionPct === 0
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E4E8EF] bg-white hover:bg-[#F5F7FA] disabled:opacity-50 disabled:cursor-not-allowed text-xs font-medium text-[#14243A] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3 text-[#64748B]" />
                  <span>Reset Baseline</span>
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-[#14243A]">Revenue Growth Adjustment</span>
                    <span className="font-mono-num font-bold text-[#2563EB]">
                      {revGrowthAdjPct >= 0 ? '+' : ''}
                      {revGrowthAdjPct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-15}
                    max={25}
                    step={1}
                    value={revGrowthAdjPct}
                    onChange={(e) => setRevGrowthAdjPct(Number(e.target.value))}
                    className="w-full accent-[#2563EB] cursor-pointer"
                  />
                  <p className="text-[11px] text-[#64748B]">
                    Adjusts GST-exclusive booked sales &amp; proportional direct material COGS.
                  </p>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-[#14243A]">Operating Expense Reduction</span>
                    <span className="font-mono-num font-bold text-[#059669]">
                      -{expReductionPct}% ({formatINRCompact(scenario.opexSavings)} saved)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    step={1}
                    value={expReductionPct}
                    onChange={(e) => setExpReductionPct(Number(e.target.value))}
                    className="w-full accent-[#059669] cursor-pointer"
                  />
                  <p className="text-[11px] text-[#64748B]">
                    Targets discretionary freight, IT cloud, and indirect overhead variance.
                  </p>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-[#14243A]">Overdue Collection Recovery</span>
                    <span className="font-mono-num font-bold text-[#0891B2]">
                      {overdueRecoveryPct}% (+{formatINRCompact(scenario.overdueRecoveryCash)} cash)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={overdueRecoveryPct}
                    onChange={(e) => setOverdueRecoveryPct(Number(e.target.value))}
                    className="w-full accent-[#0891B2] cursor-pointer"
                  />
                  <p className="text-[11px] text-[#64748B]">
                    Collects existing &gt;30d debtors ({formatINRCompact(snapshot.overdueReceivables)}). Increases Cash Collections without inflating Revenue.
                  </p>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-[#14243A]">Open Zoho Pipeline Conversion</span>
                    <span className="font-mono-num font-bold text-[#2563EB]">
                      {dealConversionPct}% (+{formatINRCompact(scenario.pipelineBookedDelta)} rev)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={60}
                    step={5}
                    value={dealConversionPct}
                    onChange={(e) => setDealConversionPct(Number(e.target.value))}
                    className="w-full accent-[#2563EB] cursor-pointer"
                  />
                  <p className="text-[11px] text-[#64748B]">
                    Converts open Zoho CRM pipeline ({formatINRCompact(snapshot.totalOpenPipeline)}) into booked Tally invoices.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F5F7FA] border border-[#E4E8EF] text-xs space-y-1">
                <span className="font-semibold text-[#14243A] block">
                  Accounting Distinction: Cash Collections vs Revenue
                </span>
                <p className="text-[#64748B] leading-relaxed">
                  Overdue AR recovery adds{' '}
                  <span className="font-mono-num font-semibold text-[#0891B2]">
                    +{formatINRCompact(scenario.overdueRecoveryCash)}
                  </span>{' '}
                  strictly to cash collections &amp; closing bank balance, whereas new sales conversion adds{' '}
                  <span className="font-mono-num font-semibold text-[#2563EB]">
                    +{formatINRCompact(scenario.pipelineBookedDelta)}
                  </span>{' '}
                  to P&amp;L revenue with a 78% immediate cash realization assumption.
                </p>
              </div>
            </div>

            {/* Baseline vs Projected Results */}
            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="card-surface p-4">
                  <span className="text-[11px] text-[#64748B]">Projected Booked Revenue</span>
                  <p className="text-lg font-bold font-mono-num text-[#14243A] mt-0.5">
                    {formatINRCompact(scenario.projectedRevenue)}
                  </p>
                  <span className="text-[11px] font-mono-num text-[#2563EB]">
                    Base {formatINRCompact(scenario.baseRev)}
                  </span>
                </div>
                <div className="card-surface p-4">
                  <span className="text-[11px] text-[#64748B]">Projected Expenses</span>
                  <p className="text-lg font-bold font-mono-num text-[#14243A] mt-0.5">
                    {formatINRCompact(scenario.projectedExpenses)}
                  </p>
                  <span className="text-[11px] font-mono-num text-[#64748B]">
                    Base {formatINRCompact(scenario.baseExpenses)}
                  </span>
                </div>
                <div className="card-surface p-4">
                  <span className="text-[11px] text-[#64748B]">Projected Net Profit</span>
                  <p className="text-lg font-bold font-mono-num text-[#059669] mt-0.5">
                    {formatINRCompact(scenario.projectedNetProfit)}
                  </p>
                  <span className="text-[11px] font-mono-num text-[#059669]">
                    Margin {formatPercent(scenario.projectedMarginPct)} (base{' '}
                    {formatPercent(scenario.baseMarginPct)})
                  </span>
                </div>
                <div className="card-surface p-4">
                  <span className="text-[11px] text-[#64748B]">Cash Collections (Distinct)</span>
                  <p className="text-lg font-bold font-mono-num text-[#0891B2] mt-0.5">
                    {formatINRCompact(scenario.projectedCollections)}
                  </p>
                  <span className="text-[11px] font-mono-num text-[#0891B2]">
                    +{formatINRCompact(scenario.projectedCollections - scenario.baseCollections)} vs base
                  </span>
                </div>
                <div className="card-surface p-4 col-span-2">
                  <span className="text-[11px] text-[#64748B]">Simulated Closing Cash Position</span>
                  <div className="flex items-baseline gap-3 mt-0.5">
                    <p className="text-lg font-bold font-mono-num text-[#14243A]">
                      {formatINRCompact(scenario.projectedCash)}
                    </p>
                    <span className="text-xs font-mono-num font-semibold text-[#059669]">
                      ({scenario.projectedCash - scenario.baseCash >= 0 ? '+' : ''}
                      {formatINRCompact(scenario.projectedCash - scenario.baseCash)} net cash lift)
                    </span>
                  </div>
                </div>
              </div>

              <div className="card-surface p-5">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <span className="text-xs text-[#64748B]">Side-by-Side Comparison</span>
                    <h3 className="text-[15px] font-semibold text-[#14243A]">
                      Baseline vs Simulated Financial &amp; Cash Impact
                    </h3>
                  </div>
                  <TrendingUp className="w-4 h-4 text-[#2563EB]" />
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={scenario.comparisonChart}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
                      <XAxis
                        dataKey="metric"
                        tick={{ fontSize: 11, fill: '#14243A' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tickFormatter={formatINRChartAxis}
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        axisLine={false}
                        tickLine={false}
                        width={56}
                      />
                      <Tooltip formatter={(v) => formatINRCompact(Number(v ?? 0))} />
                      <Bar dataKey="Baseline" fill="#CBD5E1" radius={[4, 4, 0, 0]} maxBarSize={36} />
                      <Bar dataKey="Projected" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={36} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. RISK & ACTIONS TAB */}
      {activeTab === 'risk' && (
        <div className="space-y-4">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="min-w-0 max-w-full">
              <SegmentedTabGroup
                ariaLabel="Filter risk queue by review status"
                surface="white"
                activeId={riskStatusFilter}
                onChange={(id) => setRiskStatusFilter(id as 'all' | RiskReviewStatus)}
                items={(['all', ...RISK_STATUS_OPTIONS] as const).map((status) => ({
                  id: status,
                  label: status === 'all' ? `All Actions (${riskQueue.length})` : status,
                }))}
              />
            </div>
            <span className="text-xs text-[#64748B]">
              Review statuses persist locally in browser storage · Duplicate candidates are never classified as fraud
            </span>
          </div>

          <div className="card-surface divide-y divide-[#E4E8EF]">
            {filteredRiskQueue.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#64748B]">
                No risk items match the selected review status.
              </div>
            ) : (
              filteredRiskQueue.map((item) => {
                const status = getRiskStatus(item.id, item.defaultStatus);
                const sevColor =
                  item.severity === 'critical'
                    ? 'text-[#E05260]'
                    : item.severity === 'high'
                    ? 'text-[#D97706]'
                    : item.severity === 'medium'
                    ? 'text-[#0891B2]'
                    : 'text-[#64748B]';

                const priorityColor =
                  item.priority === 'P1'
                    ? 'text-[#E05260]'
                    : item.priority === 'P2'
                    ? 'text-[#D97706]'
                    : item.priority === 'P3'
                    ? 'text-[#0891B2]'
                    : 'text-[#64748B]';

                return (
                  <div
                    key={item.id}
                    className="p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4 hover:bg-[#F5F7FA]/50"
                  >
                    <div className="space-y-2 max-w-3xl">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className={`font-mono-num font-bold ${priorityColor}`}>
                          {item.priority}
                        </span>
                        <span className="text-[#64748B]">·</span>
                        <span className={`font-semibold uppercase tracking-wide ${sevColor}`}>
                          {item.severity}
                        </span>
                        <span className="text-[#64748B]">·</span>
                        <span className="font-medium text-[#14243A]">{item.category}</span>
                        <span className="text-[#64748B]">·</span>
                        <span className="text-[#64748B]">{item.sourceSystem}</span>
                        <span className="text-[#64748B]">·</span>
                        <span className="text-[#64748B]">Owner: {item.responsibleTeam}</span>
                        <span className="text-[#64748B]">·</span>
                        <span className="font-medium text-[#14243A]">{item.timeframe}</span>
                      </div>

                      <h3 className="text-sm font-semibold text-[#14243A]">{item.title}</h3>
                      <p className="text-xs text-[#64748B] leading-relaxed">{item.evidence}</p>

                      {item.isCandidateOnly && (
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#D97706] bg-[#F59E0B]/8 border border-[#F59E0B]/25 rounded-lg px-2.5 py-1">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Potential duplicate candidate — verify UTR and vendor ledger before concluding (not classified as confirmed fraud).
                          </span>
                        </div>
                      )}

                      <p className="text-xs text-[#14243A]">
                        <span className="font-semibold">Prescriptive Action: </span>
                        <span className="text-[#64748B]">{item.suggestedAction}</span>
                      </p>

                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => onNavigateWorkspace(item.targetWorkspace, item.targetTab)}
                          className="text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
                        >
                          Open supporting workspace →
                        </button>
                        {item.supportingRecords.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setActiveTxDrawer({
                                title: item.title,
                                subtitle: `${item.priority} Supporting Records · ${item.sourceSystem}`,
                                rows: item.supportingRecords,
                              })
                            }
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#14243A] hover:text-[#2563EB] cursor-pointer"
                          >
                            <FileText className="w-3 h-3 text-[#64748B]" />
                            <span>Inspect Records ({item.supportingRecords.length})</span>
                          </button>
                        )}
                        {item.relatedCustomerId && (
                          <button
                            type="button"
                            onClick={() => setSelectedCustomerId(item.relatedCustomerId!)}
                            className="text-xs font-medium text-[#0891B2] hover:underline cursor-pointer"
                          >
                            Inspect Customer 360
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onAskAI(item.title)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] hover:text-[#14243A] cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3 text-[#2563EB]" />
                          <span>Ask AI</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between gap-3 shrink-0">
                      <div className="lg:text-right">
                        <span className="text-[11px] text-[#64748B] block">Estimated Impact</span>
                        <span className={`text-base font-bold font-mono-num ${sevColor}`}>
                          {item.impactLabel}
                        </span>
                        <span className="text-[10px] text-[#64748B] block max-w-[200px] leading-snug mt-0.5">
                          {item.impactQualification}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {status === 'Resolved' ? (
                          <CheckCircle2 className="w-4 h-4 text-[#059669]" />
                        ) : (
                          <ShieldAlert className="w-4 h-4 text-[#64748B]" />
                        )}
                        <select
                          aria-label={`Review status for ${item.title}`}
                          value={status}
                          onChange={(e) =>
                            updateRiskStatus(item.id, e.target.value as RiskReviewStatus)
                          }
                          className="h-8 rounded-lg border border-[#E4E8EF] bg-white px-2.5 text-xs font-medium text-[#14243A] cursor-pointer"
                        >
                          {RISK_STATUS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      <Customer360Drawer
        customerId={selectedCustomerId}
        snapshot={snapshot}
        onClose={() => setSelectedCustomerId(null)}
        onAskAI={onAskAI}
      />

      <TransactionDrawer
        isOpen={Boolean(activeTxDrawer)}
        onClose={() => setActiveTxDrawer(null)}
        title={activeTxDrawer?.title || ''}
        subtitle={activeTxDrawer?.subtitle || ''}
        rows={activeTxDrawer?.rows || []}
        onSelectCustomer={(customerId) => {
          setActiveTxDrawer(null);
          setSelectedCustomerId(customerId);
        }}
      />
    </div>
  );
};
