import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  Edit3,
  Info,
  Layers,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  Treemap,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { analyticsEngine } from '../../services/analyticsEngine';
import {
  BiKeyFinding,
  computeBusinessPerformanceData,
  computeCustomerAnalyticsData,
  computePatternDiscoveryData,
  computeProfitabilityDriversData,
  computeSalesToCashData,
  CustomerBiSegment,
  ExplorerAggregation,
  ExplorerChartType,
  ExplorerDataSource,
  ExplorerDimension,
  ExplorerMeasure,
  ExplorerQueryConfig,
  getDefaultExplorerQuery,
  getValidExplorerAggregations,
  getValidExplorerDimensions,
  getValidExplorerMeasures,
  runExplorerQuery,
  sanitizeExplorerQuery,
  SavedExplorerView,
} from '../../services/biAnalyticsEngine';
import {
  DashboardSnapshot,
  ExplainableTopic,
  GlobalFilterState,
  WaterfallStep,
} from '../../types/finsight';
import { exportToCsv } from '../../utils/csvExport';
import {
  formatINRChartAxis,
  formatINRCompact,
  formatPercent,
  formatSignedPercent,
} from '../../utils/formatters';
import {
  BoxPlotChart,
  CorrelationHeatmap,
  KeyFindingsPanel,
  SankeyDiagram,
} from '../analytics/BiVisualPrimitives';
import { Customer360Drawer } from '../drawers/Customer360Drawer';
import { TransactionDrawer, TransactionRow } from '../drawers/TransactionDrawer';
import { AnalyticalChartCard, ChartExpandModal } from './AnalyticalPrimitives';
import { SegmentedTabGroup, WorkspaceHeader } from './WorkspaceShared';

export const EXPLORER_VIEWS_STORAGE_KEY = 'finsight_explorer_views_v1';

interface AnalyticsWorkspaceProps {
  snapshot: DashboardSnapshot;
  filters: GlobalFilterState;
  requestedTab?: string;
  demoResetKey?: number;
  onAskAI: (prompt: string) => void;
  onBackHome: () => void;
  onExplain: (topic: ExplainableTopic) => void;
}

type AnalyticsTabId =
  | 'business-performance'
  | 'profitability-drivers'
  | 'customer-analytics'
  | 'sales-to-cash'
  | 'pattern-discovery'
  | 'data-explorer';

const ANALYTICS_TABS: { id: AnalyticsTabId; label: string }[] = [
  { id: 'business-performance', label: 'Business Performance' },
  { id: 'profitability-drivers', label: 'Profitability Drivers' },
  { id: 'customer-analytics', label: 'Customer Analytics' },
  { id: 'sales-to-cash', label: 'Sales-to-Cash Analytics' },
  { id: 'pattern-discovery', label: 'Pattern Discovery' },
  { id: 'data-explorer', label: 'Data Explorer' },
];

const CHART_TYPES: ExplorerChartType[] = [
  'Bar chart',
  'Line chart',
  'Area chart',
  'Scatter plot',
  'Heatmap',
  'Treemap',
  'Table',
];

const DATA_SOURCES: ExplorerDataSource[] = ['TallyPrime', 'Zoho CRM', 'Combined'];

type ExpandedBiChartId =
  | 'bp-bubble'
  | 'bp-waterfall'
  | 'bp-correlation'
  | 'pd-sankey'
  | 'pd-pareto'
  | 'pd-scatter'
  | 'ca-bubble'
  | 'ca-pareto'
  | 's2c-sankey'
  | 'pat-correlation'
  | 'pat-sma'
  | 'pat-anomaly'
  | 'exp-main'
  | null;

function heatmapCellColors(intensity: number, invert = false): { bg: string; text: string } {
  const val = invert ? 1 - intensity : intensity;
  if (val >= 0.8) return { bg: '#2563EB', text: '#FFFFFF' };
  if (val >= 0.6) return { bg: '#DBEAFE', text: '#1E3A8A' };
  if (val >= 0.35) return { bg: '#F1F5F9', text: '#14243A' };
  if (val >= 0.15) return { bg: '#FEF3C7', text: '#92400E' };
  return { bg: '#FEE2E2', text: '#991B1B' };
}

const CostTreemapNode: React.FC<{
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  shortName?: string;
  actual?: number;
  shareOfTotalCostPct?: number;
  color?: string;
  onClickNode?: () => void;
}> = ({
  x = 0,
  y = 0,
  width = 0,
  height = 0,
  shortName,
  actual,
  shareOfTotalCostPct,
  color = '#2563EB',
  onClickNode,
}) => {
  if (width <= 8 || height <= 8 || !shortName) return null;
  return (
    <g onClick={onClickNode} style={{ cursor: onClickNode ? 'pointer' : 'default' }}>
      <rect
        x={x + 2}
        y={y + 2}
        width={Math.max(0, width - 4)}
        height={Math.max(0, height - 4)}
        rx={8}
        fill={color}
        stroke="#FFFFFF"
        strokeWidth={1.5}
      />
      {width > 76 && height > 44 && (
        <>
          <text x={x + 10} y={y + 22} fill="#FFFFFF" fontSize={11.5} fontWeight={600}>
            {shortName}
          </text>
          <text
            x={x + 10}
            y={y + 39}
            fill="#E2E8F0"
            fontSize={10.5}
            fontFamily="JetBrains Mono, monospace"
          >
            {formatINRCompact(actual ?? 0, 1)} · {formatPercent(shareOfTotalCostPct ?? 0)}
          </text>
        </>
      )}
    </g>
  );
};

const ExplorerTreemapNode: React.FC<{
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  label?: string;
  formatted?: string;
  sharePct?: number;
  index?: number;
  onSelect?: () => void;
}> = ({ x = 0, y = 0, width = 0, height = 0, label, formatted, sharePct, index = 0, onSelect }) => {
  if (width <= 8 || height <= 8 || !label) return null;
  const palette = ['#14243A', '#2563EB', '#0891B2', '#059669', '#F59E0B', '#64748B'];
  const fill = palette[index % palette.length];
  return (
    <g onClick={onSelect} style={{ cursor: 'pointer' }}>
      <rect
        x={x + 2}
        y={y + 2}
        width={Math.max(0, width - 4)}
        height={Math.max(0, height - 4)}
        rx={8}
        fill={fill}
        stroke="#FFFFFF"
        strokeWidth={1.5}
      />
      {width > 70 && height > 42 && (
        <>
          <text x={x + 10} y={y + 21} fill="#FFFFFF" fontSize={11.5} fontWeight={600}>
            {label.slice(0, 20)}
          </text>
          <text
            x={x + 10}
            y={y + 38}
            fill="#E2E8F0"
            fontSize={10.5}
            fontFamily="JetBrains Mono, monospace"
          >
            {formatted} {sharePct ? `(${formatPercent(sharePct)})` : ''}
          </text>
        </>
      )}
    </g>
  );
};

const CollapsibleSupportingSection: React.FC<{
  title: string;
  subtitle: string;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}> = ({ title, subtitle, isOpen, onToggle, children }) => (
  <div className="card-surface overflow-hidden">
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={isOpen}
      className="w-full px-5 py-3.5 flex items-center justify-between gap-3 bg-white hover:bg-[#F5F7FA]/70 transition-colors cursor-pointer text-left"
    >
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-[#14243A]">{title}</h3>
        <p className="text-xs text-[#64748B]">{subtitle}</p>
      </div>
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] shrink-0">
        <span>{isOpen ? 'Hide Details' : 'Expand Supporting Analysis'}</span>
        {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </span>
    </button>
    {isOpen && <div className="p-5 pt-2 border-t border-[#E4E8EF] space-y-5">{children}</div>}
  </div>
);

export const AnalyticsWorkspace: React.FC<AnalyticsWorkspaceProps> = ({
  snapshot,
  filters,
  requestedTab,
  demoResetKey,
  onAskAI,
  onBackHome,
  onExplain,
}) => {
  const [activeTab, setActiveTab] = useState<AnalyticsTabId>('business-performance');
  const [expandedChart, setExpandedChart] = useState<ExpandedBiChartId>(null);

  // Drill-down drawers
  const [txDrawer, setTxDrawer] = useState<{
    title: string;
    subtitle: string;
    rows: TransactionRow[];
  } | null>(null);
  const [customerDrawerId, setCustomerDrawerId] = useState<string | null>(null);

  // Progressive disclosure toggles per tab
  const [supportingOpen, setSupportingOpen] = useState<Record<string, boolean>>({
    bp: false,
    pd: false,
    ca: false,
    s2c: false,
    pat: false,
  });

  // Tab-local interactive controls
  const [waterfallMode, setWaterfallMode] = useState<'revenue' | 'profit'>('profit');
  const [selectedSegmentFilter, setSelectedSegmentFilter] = useState<CustomerBiSegment | null>(null);
  const [smaMetric, setSmaMetric] = useState<'revenue' | 'expenses' | 'netProfit'>('revenue');

  // Tab 6: Data Explorer State + localStorage Saved Views
  const [explorerQuery, setExplorerQuery] = useState<ExplorerQueryConfig>(() =>
    getDefaultExplorerQuery()
  );
  const [savedViews, setSavedViews] = useState<SavedExplorerView[]>(() => {
    try {
      const raw = localStorage.getItem(EXPLORER_VIEWS_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as SavedExplorerView[];
    } catch {
      // Ignore storage error
    }
    return [
      {
        id: 'view-default-cust-rev',
        name: 'Top Customers by Revenue',
        updatedAt: 'Preset',
        config: getDefaultExplorerQuery(),
      },
      {
        id: 'view-default-s2c-owner',
        name: 'Sales Owner Pipeline vs Overdue AR',
        updatedAt: 'Preset',
        config: sanitizeExplorerQuery({
          source: 'Combined',
          dimension: 'Sales Owner',
          measure: 'Pipeline Value',
          aggregation: 'Sum',
          chartType: 'Bar chart',
          sortDir: 'desc',
          limit: 10,
          searchFilter: '',
        }),
      },
    ];
  });
  const [newViewName, setNewViewName] = useState('');
  const [editingViewId, setEditingViewId] = useState<string | null>(null);
  const [editingViewName, setEditingViewName] = useState('');

  useEffect(() => {
    if (requestedTab && ANALYTICS_TABS.some((t) => t.id === requestedTab)) {
      setActiveTab(requestedTab as AnalyticsTabId);
    }
  }, [requestedTab]);

  useEffect(() => {
    if (demoResetKey && demoResetKey > 0) {
      setSelectedSegmentFilter(null);
      setExplorerQuery(getDefaultExplorerQuery());
    }
  }, [demoResetKey]);

  const persistViews = (next: SavedExplorerView[]) => {
    setSavedViews(next);
    try {
      localStorage.setItem(EXPLORER_VIEWS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  // Compute tab datasets deterministically
  const bpData = useMemo(
    () => computeBusinessPerformanceData(snapshot, filters),
    [snapshot, filters]
  );
  const pdData = useMemo(
    () => computeProfitabilityDriversData(snapshot, filters),
    [snapshot, filters]
  );
  const caData = useMemo(
    () => computeCustomerAnalyticsData(snapshot, filters),
    [snapshot, filters]
  );
  const s2cData = useMemo(
    () => computeSalesToCashData(snapshot, filters),
    [snapshot, filters]
  );
  const patData = useMemo(
    () => computePatternDiscoveryData(snapshot, filters),
    [snapshot, filters]
  );
  const explorerResult = useMemo(
    () => runExplorerQuery(explorerQuery, snapshot, filters),
    [explorerQuery, snapshot, filters]
  );

  const openFindingDrill = (f: BiKeyFinding) => {
    setTxDrawer({
      title: f.drillTitle,
      subtitle: f.drillSubtitle,
      rows: f.drillRows,
    });
  };

  const summaryFindingText = useMemo(() => {
    if (activeTab === 'business-performance') {
      return `${bpData.topDriverSummary.topSegment} drives ${formatPercent(bpData.topDriverSummary.topSegmentSharePct)} of customer billing; ${bpData.topDriverSummary.bestMonthLabel} delivered peak PAT (${formatINRCompact(bpData.topDriverSummary.bestMonthProfit)}).`;
    }
    if (activeTab === 'profitability-drivers') {
      const gm = pdData.marginWaterfall.find((m) => m.id === 'mw-gp')?.pctValue ?? 0;
      const nm = pdData.marginWaterfall.find((m) => m.id === 'mw-pat')?.pctValue ?? 0;
      return `${formatPercent(gm)} Gross Margin converts to ${formatPercent(nm)} Net Margin after departmental Opex, unallocated corporate costs, and D&A.`;
    }
    if (activeTab === 'customer-analytics') {
      const riskCount = caData.segmentSummary.find((s) => s.segment === 'High-Value High-Risk')?.count ?? 0;
      return `Top ${caData.paretoVitalFewCount} accounts concentrate ${formatPercent(caData.paretoVitalFewSharePct)} of revenue; ${riskCount} high-value account(s) require credit risk follow-up.`;
    }
    if (activeTab === 'sales-to-cash') {
      return `${s2cData.summaryMetrics.wonInvoicedCount}/${s2cData.summaryMetrics.closedWonCount} Closed-Won deals are linked to Tally invoices (${formatINRCompact(s2cData.summaryMetrics.wonAwaitingInvoiceValue)} awaiting billing); ${s2cData.summaryMetrics.unmatchedInvoiceCount} direct Tally invoices carry no deal ID.`;
    }
    if (activeTab === 'pattern-discovery') {
      return `${patData.zScoreOutliers.length} statistical Z-score outlier month(s) and ${patData.duplicateCandidates.length} duplicate-payment candidate(s) identified across ${filters.financialYear}.`;
    }
    return `Self-service Data Explorer: ${explorerResult.config.source} · ${explorerResult.config.dimension} × ${explorerResult.config.measure} (${explorerResult.formattedSummaryValue}).`;
  }, [activeTab, bpData, pdData, caData, s2cData, patData, explorerResult, filters.financialYear]);

  const handleExportTabCsv = () => {
    if (activeTab === 'business-performance') {
      exportToCsv(
        `finsight_business_performance_${snapshot.company.id}.csv`,
        ['Month', 'Revenue', 'Net Profit', 'MoM Rev %', 'MoM PAT %', 'YoY Rev %', 'YoY PAT %'],
        bpData.growthMatrix.map((g) => [
          g.label,
          g.revenue,
          g.netProfit,
          g.momRevenuePct ?? 'N/A',
          g.momProfitPct ?? 'N/A',
          g.yoyRevenuePct ?? 'N/A',
          g.yoyProfitPct ?? 'N/A',
        ])
      );
      return;
    }
    if (activeTab === 'profitability-drivers') {
      exportToCsv(
        `finsight_profitability_drivers_${snapshot.company.id}.csv`,
        ['Ledger Code', 'Ledger Name', 'Group', 'Actual (INR)', 'Budget (INR)', 'Variance %', 'Share %', 'Cumulative %'],
        pdData.expensePareto.map((e) => [
          e.code,
          e.name,
          e.group,
          e.actual,
          e.budget,
          e.variancePct,
          e.sharePct,
          e.cumulativePct,
        ])
      );
      return;
    }
    if (activeTab === 'customer-analytics') {
      exportToCsv(
        `finsight_customer_analytics_${snapshot.company.id}.csv`,
        ['Customer', 'BI Segment', 'Cohort', 'Revenue', 'GM %', 'Growth %', 'Outstanding AR', 'Overdue AR', 'Risk Score'],
        caData.customers.map((c) => [
          c.name,
          c.biSegment,
          c.cohortLabel,
          c.bookedRevenue,
          c.grossMarginPct,
          c.growthPct,
          c.outstandingAr,
          c.overdueAr,
          c.riskScore,
        ])
      );
      return;
    }
    if (activeTab === 'sales-to-cash') {
      exportToCsv(
        `finsight_sales_to_cash_${snapshot.company.id}.csv`,
        ['Owner', 'Closed Won', 'Linked Invoiced', 'Won Awaiting Invoice', 'Open Pipeline', 'Collection %', 'Linked Overdue AR', 'Avg Cycle Days'],
        s2cData.ownerS2CMatrix.map((o) => [
          o.owner,
          o.closedWonValue,
          o.linkedInvoicedTotal,
          o.wonUnbilledValue,
          o.openPipelineValue,
          o.collectionRatePct,
          o.linkedOverdueAr,
          o.avgCycleDays,
        ])
      );
      return;
    }
    if (activeTab === 'pattern-discovery') {
      exportToCsv(
        `finsight_pattern_discovery_${snapshot.company.id}.csv`,
        ['Month', 'Revenue', '3M SMA Rev', 'Opex', '3M SMA Opex', 'Net Profit', '3M SMA PAT'],
        patData.movingAverageSeries.map((m) => [
          m.label,
          m.revenue,
          m.revenueSma3,
          m.expenses,
          m.expensesSma3,
          m.netProfit,
          m.netProfitSma3,
        ])
      );
      return;
    }
    exportToCsv(
      `finsight_data_explorer_${explorerResult.config.dimension.toLowerCase().replace(/\s+/g, '_')}.csv`,
      [explorerResult.config.dimension, `${explorerResult.config.aggregation} ${explorerResult.config.measure}`, 'Share %', 'Records', 'Source'],
      explorerResult.rows.map((r) => [r.label, r.value, r.sharePct, r.recordCount, r.sourceBadge])
    );
  };

  // Filtered Customer Analytics subset when a BI segment card is clicked
  const displayedCustomers = useMemo(() => {
    if (!selectedSegmentFilter) return caData.customers;
    return caData.customers.filter((c) => c.biSegment === selectedSegmentFilter);
  }, [caData.customers, selectedSegmentFilter]);

  // Helper to render Waterfall chart (for Tab 1 Budget Variance)
  const renderBudgetWaterfall = (steps: WaterfallStep[], heightClass = 'h-72') => {
    const chartData = steps.map((s) => ({
      ...s,
      base: s.isTotal ? 0 : Math.min(s.start, s.end),
      bar: s.isTotal ? Math.abs(s.value) : Math.abs(s.end - s.start),
    }));
    return (
      <div className={`${heightClass} w-full`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={{ stroke: '#E4E8EF' }} tickLine={false} />
            <YAxis tickFormatter={formatINRChartAxis} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={58} />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const row = payload[0].payload as WaterfallStep;
                return (
                  <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs min-w-[175px]">
                    <p className="font-semibold text-[#14243A] mb-1">{row.label}</p>
                    <p className="font-mono-num font-bold text-[#14243A]">
                      {row.value > 0 && !row.isTotal ? '+' : ''}
                      {formatINRCompact(row.value)}
                    </p>
                    <p className="text-[11px] text-[#64748B] font-mono-num mt-0.5">
                      Bridge Total: {formatINRCompact(row.end)}
                    </p>
                  </div>
                );
              }}
            />
            <Bar dataKey="base" stackId="wf" fill="transparent" isAnimationActive={false} />
            <Bar dataKey="bar" stackId="wf" radius={[4, 4, 0, 0]} maxBarSize={44}>
              {chartData.map((entry) => (
                <Cell
                  key={entry.id}
                  fill={
                    entry.tone === 'total'
                      ? '#14243A'
                      : entry.tone === 'positive'
                      ? '#059669'
                      : '#E05260'
                  }
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  };

  // Explorer Query Updater Helpers
  const updateExplorerSource = (source: ExplorerDataSource) => {
    setExplorerQuery((prev) => sanitizeExplorerQuery({ ...prev, source }));
  };
  const updateExplorerDimension = (dimension: ExplorerDimension) => {
    setExplorerQuery((prev) => sanitizeExplorerQuery({ ...prev, dimension }));
  };
  const updateExplorerMeasure = (measure: ExplorerMeasure) => {
    setExplorerQuery((prev) => sanitizeExplorerQuery({ ...prev, measure }));
  };

  const handleSaveView = () => {
    const trimmed = newViewName.trim();
    if (!trimmed) return;
    const nextView: SavedExplorerView = {
      id: `view-${Date.now()}`,
      name: trimmed,
      updatedAt: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
      config: explorerQuery,
    };
    persistViews([nextView, ...savedViews]);
    setNewViewName('');
  };

  const handleRenameView = (id: string) => {
    const trimmed = editingViewName.trim();
    if (!trimmed) return;
    persistViews(
      savedViews.map((v) =>
        v.id === id ? { ...v, name: trimmed, updatedAt: 'Renamed' } : v
      )
    );
    setEditingViewId(null);
    setEditingViewName('');
  };

  const handleDeleteView = (id: string) => {
    persistViews(savedViews.filter((v) => v.id !== id));
  };

  // Explorer Visualization Renderer
  const renderExplorerVisualization = (heightClass = 'h-[360px]') => {
    const rows = explorerResult.rows;
    const fmtVal = (v: number) =>
      explorerResult.isPercentageMeasure
        ? formatPercent(v)
        : explorerResult.isCountMeasure
        ? `${Math.round(v)}`
        : formatINRCompact(v, 1);

    if (rows.length === 0) {
      return (
        <div className="h-64 flex flex-col items-center justify-center text-center gap-2 border border-dashed border-[#E4E8EF] rounded-xl bg-[#F5F7FA]/50 p-6">
          <p className="text-sm font-semibold text-[#14243A]">No matching explorer records</p>
          <p className="text-xs text-[#64748B]">Clear your dimension search filter or switch data source.</p>
        </div>
      );
    }

    const ct = explorerQuery.chartType;

    if (ct === 'Table') {
      return (
        <div className="overflow-x-auto border border-[#E4E8EF] rounded-xl">
          <table className="w-full text-xs">
            <thead className="bg-[#F5F7FA] text-[#64748B] border-b border-[#E4E8EF]">
              <tr>
                <th className="py-2.5 px-3.5 text-left font-semibold">{explorerQuery.dimension}</th>
                <th className="py-2.5 px-3.5 text-right font-semibold">
                  {explorerQuery.aggregation} {explorerQuery.measure}
                </th>
                <th className="py-2.5 px-3.5 text-right font-semibold">Share %</th>
                <th className="py-2.5 px-3.5 text-right font-semibold">Secondary Context</th>
                <th className="py-2.5 px-3.5 text-right font-semibold">Records</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E8EF]">
              {rows.map((r) => (
                <tr
                  key={r.key}
                  onClick={() =>
                    setTxDrawer({
                      title: `${r.label} · ${explorerQuery.measure}`,
                      subtitle: `${r.sourceBadge} underlying records`,
                      rows: r.drillRows,
                    })
                  }
                  className="hover:bg-[#F5F7FA] cursor-pointer transition-colors"
                >
                  <td className="py-2.5 px-3.5 font-semibold text-[#14243A]">{r.label}</td>
                  <td className="py-2.5 px-3.5 text-right font-mono-num font-bold text-[#2563EB]">
                    {fmtVal(r.value)}
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono-num text-[#64748B]">
                    {r.sharePct > 0 ? formatPercent(r.sharePct) : '—'}
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono-num text-[#64748B]">
                    {r.secondaryLabel}: {formatINRCompact(r.secondaryValue, 1)}
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono-num text-[#14243A]">
                    {r.drillRows.length}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    if (ct === 'Heatmap') {
      const maxVal = Math.max(...rows.map((r) => r.value), 1);
      const minVal = Math.min(...rows.map((r) => r.value), 0);
      const span = maxVal - minVal || 1;
      return (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {rows.map((r) => {
            const intensity = (r.value - minVal) / span;
            const c = heatmapCellColors(intensity);
            return (
              <button
                key={r.key}
                type="button"
                onClick={() =>
                  setTxDrawer({
                    title: `${r.label} · ${explorerQuery.measure}`,
                    subtitle: `${r.sourceBadge} records`,
                    rows: r.drillRows,
                  })
                }
                style={{ backgroundColor: c.bg, color: c.text }}
                className="p-3.5 rounded-xl border border-[#E4E8EF] text-left transition-transform hover:scale-[1.01] cursor-pointer"
              >
                <span className="text-xs font-semibold block truncate">{r.label}</span>
                <span className="text-base font-bold font-mono-num block mt-1">{fmtVal(r.value)}</span>
                <span className="text-[11px] opacity-80 block mt-0.5">
                  {r.sharePct > 0 ? `${formatPercent(r.sharePct)} share · ` : ''}
                  {r.drillRows.length} records
                </span>
              </button>
            );
          })}
        </div>
      );
    }

    if (ct === 'Treemap') {
      const treeData = rows.map((r) => ({
        ...r,
        name: r.label,
        size: Math.max(1, r.value),
        formatted: fmtVal(r.value),
      }));
      return (
        <div className={`${heightClass} w-full`}>
          <ResponsiveContainer width="100%" height="100%">
            <Treemap
              data={treeData}
              dataKey="size"
              aspectRatio={4 / 3}
              stroke="#FFFFFF"
              content={<ExplorerTreemapNode />}
              onClick={(node: unknown) => {
                const payload = node as { label?: string; drillRows?: TransactionRow[]; sourceBadge?: string };
                if (payload?.drillRows) {
                  setTxDrawer({
                    title: `${payload.label} · ${explorerQuery.measure}`,
                    subtitle: `${payload.sourceBadge ?? explorerQuery.source} records`,
                    rows: payload.drillRows,
                  });
                }
              }}
            >
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const item = payload[0].payload as typeof treeData[number];
                  return (
                    <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs">
                      <p className="font-semibold text-[#14243A]">{item.label}</p>
                      <p className="font-mono-num font-bold text-[#2563EB] mt-1">{item.formatted}</p>
                      <p className="text-[#64748B] mt-0.5">{item.drillRows.length} records (click to inspect)</p>
                    </div>
                  );
                }}
              />
            </Treemap>
          </ResponsiveContainer>
        </div>
      );
    }

    if (ct === 'Scatter plot') {
      return (
        <div className={`${heightClass} w-full`}>
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 12, right: 18, left: 4, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" />
              <XAxis
                type="number"
                dataKey="value"
                name={explorerQuery.measure}
                tickFormatter={(v) =>
                  explorerResult.isPercentageMeasure
                    ? `${v}%`
                    : explorerResult.isCountMeasure
                    ? `${v}`
                    : formatINRChartAxis(v)
                }
                tick={{ fontSize: 11, fill: '#64748B' }}
              />
              <YAxis
                type="number"
                dataKey="secondaryValue"
                name={rows[0]?.secondaryLabel ?? 'Secondary'}
                tickFormatter={formatINRChartAxis}
                tick={{ fontSize: 11, fill: '#64748B' }}
                width={58}
              />
              <ZAxis type="number" dataKey="recordCount" range={[90, 420]} />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const r = payload[0].payload as typeof rows[number];
                  return (
                    <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs space-y-1">
                      <p className="font-semibold text-[#14243A]">{r.label}</p>
                      <p className="font-mono-num text-[#2563EB]">
                        {explorerQuery.measure}: {fmtVal(r.value)}
                      </p>
                      <p className="font-mono-num text-[#64748B]">
                        {r.secondaryLabel}: {formatINRCompact(r.secondaryValue)}
                      </p>
                    </div>
                  );
                }}
              />
              <Scatter
                data={rows}
                fill="#2563EB"
                onClick={(pt: unknown) => {
                  const row = pt as typeof rows[number];
                  if (row?.drillRows) {
                    setTxDrawer({
                      title: `${row.label} · ${explorerQuery.measure}`,
                      subtitle: `${row.sourceBadge} records`,
                      rows: row.drillRows,
                    });
                  }
                }}
                style={{ cursor: 'pointer' }}
              />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      );
    }

    if (ct === 'Line chart') {
      return (
        <div className={`${heightClass} w-full`}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rows} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={{ stroke: '#E4E8EF' }} tickLine={false} />
              <YAxis
                tickFormatter={(v) =>
                  explorerResult.isPercentageMeasure
                    ? `${v}%`
                    : explorerResult.isCountMeasure
                    ? `${v}`
                    : formatINRChartAxis(v)
                }
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
                width={58}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const r = payload[0].payload as typeof rows[number];
                  return (
                    <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs">
                      <p className="font-semibold text-[#14243A]">{r.label}</p>
                      <p className="font-mono-num font-bold text-[#2563EB] mt-1">{fmtVal(r.value)}</p>
                      <p className="text-[#64748B] mt-0.5">{r.drillRows.length} records</p>
                    </div>
                  );
                }}
              />
              <Line type="monotone" dataKey="value" stroke="#2563EB" strokeWidth={2.5} dot={{ r: 4, fill: '#2563EB' }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      );
    }

    if (ct === 'Area chart') {
      return (
        <div className={`${heightClass} w-full`}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={rows} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={{ stroke: '#E4E8EF' }} tickLine={false} />
              <YAxis
                tickFormatter={(v) =>
                  explorerResult.isPercentageMeasure
                    ? `${v}%`
                    : explorerResult.isCountMeasure
                    ? `${v}`
                    : formatINRChartAxis(v)
                }
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
                width={58}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const r = payload[0].payload as typeof rows[number];
                  return (
                    <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs">
                      <p className="font-semibold text-[#14243A]">{r.label}</p>
                      <p className="font-mono-num font-bold text-[#0891B2] mt-1">{fmtVal(r.value)}</p>
                    </div>
                  );
                }}
              />
              <Area type="monotone" dataKey="value" stroke="#0891B2" fill="#0891B2" fillOpacity={0.18} strokeWidth={2.5} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      );
    }

    // Default: Bar chart
    return (
      <div className={`${heightClass} w-full`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={{ stroke: '#E4E8EF' }} tickLine={false} />
            <YAxis
              tickFormatter={(v) =>
                explorerResult.isPercentageMeasure
                  ? `${v}%`
                  : explorerResult.isCountMeasure
                  ? `${v}`
                  : formatINRChartAxis(v)
              }
              tick={{ fontSize: 11, fill: '#64748B' }}
              axisLine={false}
              tickLine={false}
              width={58}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const r = payload[0].payload as typeof rows[number];
                return (
                  <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs space-y-1">
                    <p className="font-semibold text-[#14243A]">{r.label}</p>
                    <p className="font-mono-num font-bold text-[#2563EB]">{fmtVal(r.value)}</p>
                    {r.sharePct > 0 && (
                      <p className="text-[#64748B] font-mono-num">{formatPercent(r.sharePct)} share</p>
                    )}
                    <p className="text-[11px] text-[#64748B]">Click bar to inspect {r.drillRows.length} records</p>
                  </div>
                );
              }}
            />
            <Bar
              dataKey="value"
              fill="#2563EB"
              radius={[6, 6, 0, 0]}
              maxBarSize={46}
              className="cursor-pointer"
              onClick={(barData: unknown) => {
                const row = barData as typeof rows[number];
                if (row?.drillRows) {
                  setTxDrawer({
                    title: `${row.label} · ${explorerQuery.measure}`,
                    subtitle: `${row.sourceBadge} underlying records`,
                    rows: row.drillRows,
                  });
                }
              }}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <WorkspaceHeader
        title="Analytics"
        sourceLabel="TallyPrime × Zoho CRM · Cross-System BI & Discovery"
        summaryFinding={summaryFindingText}
        tabs={ANALYTICS_TABS}
        activeTab={activeTab}
        onSelectTab={(t) => setActiveTab(t as AnalyticsTabId)}
        onExportCsv={handleExportTabCsv}
        onAskAI={() =>
          onAskAI(`Analyze key patterns and anomalies in ${ANALYTICS_TABS.find((t) => t.id === activeTab)?.label} for ${snapshot.company.shortName}.`)
        }
        onBackHome={onBackHome}
      />

      {/* ================================================================= */}
      {/* TAB 1: BUSINESS PERFORMANCE                                       */}
      {/* ================================================================= */}
      {activeTab === 'business-performance' && (
        <div className="space-y-5">
          {/* Primary Analytical Canvas: Monthly Financial Performance Heatmap */}
          <AnalyticalChartCard
            title="Monthly Financial Performance Heatmap"
            sourceMeta="TallyPrime · Monthly P&L & Budget Masters"
            comparisonTag={`${bpData.heatmapMonths.length} months (${snapshot.periodLabel})`}
            finding={`${bpData.topDriverSummary.bestMonthLabel} achieved peak Net Profit (${formatINRCompact(bpData.topDriverSummary.bestMonthProfit)}); row intensities highlight relative highs vs monthly lows per KPI.`}
            recommendedAction="Inspect amber/red Opex & margin dip months directly in the budget bridge below."
            findingTone="positive"
            expandable={false}
            onExplain={() => onExplain(analyticsEngine.explainChart('bi-performance', snapshot))}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse min-w-[740px]">
                <thead>
                  <tr className="border-b border-[#E4E8EF]">
                    <th className="py-2 pr-3 text-left font-semibold text-[#64748B]">KPI Metric</th>
                    {bpData.heatmapMonths.map((m) => (
                      <th key={m.monthKey} className="py-2 px-1 text-center font-semibold text-[#14243A]">
                        {m.label}
                      </th>
                    ))}
                    <th className="py-2 pl-3 text-right font-semibold text-[#14243A]">Period Total / Avg</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E8EF]">
                  {bpData.performanceHeatmap.map((row) => (
                    <tr key={row.metricId}>
                      <td className="py-2 pr-3 font-medium text-[#14243A] whitespace-nowrap">
                        {row.metricLabel}
                      </td>
                      {row.cells.map((cell) => {
                        const c = heatmapCellColors(cell.intensity);
                        return (
                          <td key={cell.monthKey} className="p-1">
                            <div
                              style={{ backgroundColor: c.bg, color: c.text }}
                              className="py-1.5 px-1 rounded-md text-center font-mono-num text-[11px] font-semibold"
                              title={`${row.metricLabel} (${cell.label}): ${cell.formattedValue}`}
                            >
                              {cell.formattedValue}
                            </div>
                          </td>
                        );
                      })}
                      <td className="py-2 pl-3 text-right font-mono-num font-bold text-[#14243A] whitespace-nowrap">
                        {row.periodTotalOrAvg}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </AnalyticalChartCard>

          {/* 2-Column Analytical Grid: Budget Variance Waterfall + Revenue vs Profitability Bubble */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <AnalyticalChartCard
              className="xl:col-span-6"
              title="Actual vs Budget Variance Waterfall"
              sourceMeta="TallyPrime · Approved Operating Plan"
              comparisonTag={`Reconciliation Diff: ₹${waterfallMode === 'revenue' ? bpData.revenueBudgetDiff : bpData.profitBudgetDiff}`}
              finding={
                waterfallMode === 'profit'
                  ? `Net Profit variance reconciles exact Sales Volume, COGS Margin, and Opex Spend impacts from Budget PAT to Actual PAT.`
                  : `Quarterly Revenue variances track exact top-line beats or shortfalls against approved monthly targets.`
              }
              onExplain={() => onExplain(analyticsEngine.explainChart('bi-performance', snapshot))}
              onExpand={() => setExpandedChart('bp-waterfall')}
              rightHeaderExtra={
                <SegmentedTabGroup
                  items={[
                    { id: 'profit', label: 'PAT Bridge' },
                    { id: 'revenue', label: 'Revenue Bridge' },
                  ]}
                  activeId={waterfallMode}
                  onChange={(v) => setWaterfallMode(v as 'revenue' | 'profit')}
                />
              }
            >
              {renderBudgetWaterfall(
                waterfallMode === 'revenue' ? bpData.revenueBudgetWaterfall : bpData.profitBudgetWaterfall
              )}
            </AnalyticalChartCard>

            <AnalyticalChartCard
              className="xl:col-span-6"
              title="Monthly Revenue vs Net Margin % Bubble Analysis"
              sourceMeta="TallyPrime · Monthly P&L (Bubble Size = Net Profit ₹)"
              comparisonTag={snapshot.periodLabel}
              finding="Months above the 12% Net Margin line combined strong billing scale with controlled freight and overhead spend."
              onExplain={() => onExplain(analyticsEngine.explainChart('bi-performance', snapshot))}
              onExpand={() => setExpandedChart('bp-bubble')}
            >
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 14, right: 18, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" />
                    <XAxis
                      type="number"
                      dataKey="revenue"
                      name="Revenue"
                      tickFormatter={formatINRChartAxis}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                    />
                    <YAxis
                      type="number"
                      dataKey="netMarginPct"
                      name="Net Margin %"
                      unit="%"
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      width={44}
                    />
                    <ZAxis type="number" dataKey="netProfit" range={[90, 480]} />
                    <ReferenceLine y={12} stroke="#059669" strokeDasharray="4 4" />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const d = payload[0].payload as typeof bpData.revenueProfitabilityBubbles[number];
                        return (
                          <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs space-y-1">
                            <p className="font-semibold text-[#14243A]">{d.label}</p>
                            <p className="font-mono-num">Revenue: {formatINRCompact(d.revenue)}</p>
                            <p className="font-mono-num text-[#059669]">Net Profit: {formatINRCompact(d.netProfit)}</p>
                            <p className="font-mono-num">Net Margin: {formatPercent(d.netMarginPct)}</p>
                            <p className="font-mono-num text-[#64748B]">Budget Attain: {formatPercent(d.budgetAttainmentPct)}</p>
                          </div>
                        );
                      }}
                    />
                    <Scatter data={bpData.revenueProfitabilityBubbles} fill="#2563EB">
                      {bpData.revenueProfitabilityBubbles.map((b) => (
                        <Cell
                          key={b.monthKey}
                          fill={b.netMarginPct >= 12 ? '#059669' : b.netMarginPct >= 9 ? '#2563EB' : '#E05260'}
                        />
                      ))}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </AnalyticalChartCard>
          </div>

          {/* Business Segment Contribution Analysis */}
          <AnalyticalChartCard
            title="Business Segment Contribution Analysis"
            sourceMeta="TallyPrime Customer Ledger + Zoho CRM Accounts"
            comparisonTag="Enterprise · Mid-Market · Government"
            finding={`${bpData.topDriverSummary.topSegment} contributes ${formatPercent(bpData.topDriverSummary.topSegmentSharePct)} of total billed customer revenue.`}
            findingTone="positive"
            expandable={false}
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              <div className="lg:col-span-5 h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bpData.segmentContributions} layout="vertical" margin={{ top: 4, right: 18, left: 10, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" horizontal={false} />
                    <XAxis type="number" tickFormatter={formatINRChartAxis} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis type="category" dataKey="segment" tick={{ fontSize: 11, fill: '#14243A' }} width={86} />
                    <Tooltip
                      formatter={(val: unknown) => [formatINRCompact(Number(val)), 'Amount']}
                    />
                    <Bar dataKey="bookedRevenue" name="Booked Revenue" fill="#14243A" radius={[0, 4, 4, 0]} barSize={16} />
                    <Bar dataKey="openPipeline" name="Open CRM Pipeline" fill="#0891B2" radius={[0, 4, 4, 0]} barSize={16} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="lg:col-span-7 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#F5F7FA] text-[#64748B] border-b border-[#E4E8EF]">
                    <tr>
                      <th className="py-2 px-3 text-left font-semibold">Segment</th>
                      <th className="py-2 px-3 text-right font-semibold">Accts</th>
                      <th className="py-2 px-3 text-right font-semibold">Booked Rev</th>
                      <th className="py-2 px-3 text-right font-semibold">Share %</th>
                      <th className="py-2 px-3 text-right font-semibold">Weighted GM %</th>
                      <th className="py-2 px-3 text-right font-semibold">Overdue AR</th>
                      <th className="py-2 px-3 text-right font-semibold">Open Pipeline</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E8EF]">
                    {bpData.segmentContributions.map((seg) => (
                      <tr key={seg.segment}>
                        <td className="py-2.5 px-3 font-semibold text-[#14243A]">{seg.segment}</td>
                        <td className="py-2.5 px-3 text-right font-mono-num">{seg.customerCount}</td>
                        <td className="py-2.5 px-3 text-right font-mono-num font-semibold">{formatINRCompact(seg.bookedRevenue)}</td>
                        <td className="py-2.5 px-3 text-right font-mono-num">{formatPercent(seg.sharePct)}</td>
                        <td className="py-2.5 px-3 text-right font-mono-num text-[#059669]">{formatPercent(seg.grossMarginPct)}</td>
                        <td className={`py-2.5 px-3 text-right font-mono-num ${seg.overdueAr > 0 ? 'text-[#E05260] font-semibold' : 'text-[#64748B]'}`}>
                          {formatINRCompact(seg.overdueAr)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num text-[#2563EB]">{formatINRCompact(seg.openPipeline)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </AnalyticalChartCard>

          {/* Progressive Disclosure Supporting Analysis */}
          <CollapsibleSupportingSection
            title="Supporting Analysis: YoY & MoM Growth Matrix, Department Comparison & KPI Correlations"
            subtitle="Inspect period-over-period growth rates, cost-center spend efficiency, and Pearson correlation matrix"
            isOpen={supportingOpen.bp}
            onToggle={() => setSupportingOpen((p) => ({ ...p, bp: !p.bp }))}
          >
            {/* YoY & MoM Growth Matrix */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-[#14243A]">
                Month-over-Month (MoM) &amp; Year-over-Year (YoY) Growth Matrix
              </h4>
              <div className="overflow-x-auto border border-[#E4E8EF] rounded-xl">
                <table className="w-full text-xs">
                  <thead className="bg-[#F5F7FA] text-[#64748B] border-b border-[#E4E8EF]">
                    <tr>
                      <th className="py-2 px-3 text-left font-semibold">Month</th>
                      <th className="py-2 px-3 text-right font-semibold">Revenue</th>
                      <th className="py-2 px-3 text-right font-semibold">MoM Rev %</th>
                      <th className="py-2 px-3 text-right font-semibold">YoY Rev %</th>
                      <th className="py-2 px-3 text-right font-semibold">Net Profit</th>
                      <th className="py-2 px-3 text-right font-semibold">MoM PAT %</th>
                      <th className="py-2 px-3 text-right font-semibold">YoY PAT %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E8EF]">
                    {bpData.growthMatrix.map((g) => (
                      <tr key={g.monthKey}>
                        <td className="py-2 px-3 font-medium text-[#14243A]">{g.label}</td>
                        <td className="py-2 px-3 text-right font-mono-num">{formatINRCompact(g.revenue)}</td>
                        <td className={`py-2 px-3 text-right font-mono-num ${(g.momRevenuePct ?? 0) >= 0 ? 'text-[#059669]' : 'text-[#E05260]'}`}>
                          {g.momRevenuePct !== null ? formatSignedPercent(g.momRevenuePct) : 'N/A'}
                        </td>
                        <td className={`py-2 px-3 text-right font-mono-num ${(g.yoyRevenuePct ?? 0) >= 0 ? 'text-[#059669]' : 'text-[#E05260]'}`}>
                          {g.yoyRevenuePct !== null ? formatSignedPercent(g.yoyRevenuePct) : 'Base FY'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono-num">{formatINRCompact(g.netProfit)}</td>
                        <td className={`py-2 px-3 text-right font-mono-num ${(g.momProfitPct ?? 0) >= 0 ? 'text-[#059669]' : 'text-[#E05260]'}`}>
                          {g.momProfitPct !== null ? formatSignedPercent(g.momProfitPct) : 'N/A'}
                        </td>
                        <td className={`py-2 px-3 text-right font-mono-num ${(g.yoyProfitPct ?? 0) >= 0 ? 'text-[#059669]' : 'text-[#E05260]'}`}>
                          {g.yoyProfitPct !== null ? formatSignedPercent(g.yoyProfitPct) : 'Base FY'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
              {/* Department Performance Comparison */}
              <div className="xl:col-span-6 space-y-2">
                <h4 className="text-xs font-semibold text-[#14243A]">
                  Department Cost Center Actual vs Budget
                </h4>
                <div className="overflow-x-auto border border-[#E4E8EF] rounded-xl">
                  <table className="w-full text-xs">
                    <thead className="bg-[#F5F7FA] text-[#64748B] border-b border-[#E4E8EF]">
                      <tr>
                        <th className="py-2 px-3 text-left font-semibold">Department</th>
                        <th className="py-2 px-3 text-right font-semibold">Actual</th>
                        <th className="py-2 px-3 text-right font-semibold">Budget</th>
                        <th className="py-2 px-3 text-right font-semibold">Var %</th>
                        <th className="py-2 px-3 text-right font-semibold">Cost/Head</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E8EF]">
                      {bpData.departmentComparison.map((d) => (
                        <tr key={d.departmentId}>
                          <td className="py-2 px-3 font-medium text-[#14243A]">{d.departmentName}</td>
                          <td className="py-2 px-3 text-right font-mono-num">{formatINRCompact(d.actual)}</td>
                          <td className="py-2 px-3 text-right font-mono-num text-[#64748B]">{formatINRCompact(d.budget)}</td>
                          <td className={`py-2 px-3 text-right font-mono-num font-semibold ${d.variancePct > 5 ? 'text-[#E05260]' : 'text-[#059669]'}`}>
                            {formatSignedPercent(d.variancePct)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono-num text-[#64748B]">{formatINRCompact(d.spendPerEmployee)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Financial KPI Correlation Matrix */}
              <div className="xl:col-span-6 space-y-2">
                <h4 className="text-xs font-semibold text-[#14243A]">
                  Financial KPI Correlation Matrix (Pearson r)
                </h4>
                <CorrelationHeatmap matrix={bpData.correlationMatrix} />
              </div>
            </div>
          </CollapsibleSupportingSection>

          <KeyFindingsPanel findings={bpData.keyFindings} onInspectFinding={openFindingDrill} />
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: PROFITABILITY DRIVERS                                      */}
      {/* ================================================================= */}
      {activeTab === 'profitability-drivers' && (
        <div className="space-y-5">
          {/* Primary Visual: Revenue-to-Net-Profit Sankey Diagram */}
          <AnalyticalChartCard
            title="Revenue-to-Net-Profit Value Flow (Sankey Diagram)"
            sourceMeta="TallyPrime · P&L Cost & Margin Flow"
            comparisonTag={`Reconciliation Diff: ₹${pdData.sankeyReconciliationDiff}`}
            finding={`Reconciles 100% of ${snapshot.periodLabel} Revenue through Direct COGS, Gross Profit, 5 Departmental Cost Centers, Unallocated Corporate Overheads, and Int & Dep down to Net Profit.`}
            recommendedAction="Click any node or hover flow ribbons to audit cost absorption across stages."
            onExplain={() => onExplain(analyticsEngine.explainChart('bi-sankey-profit', snapshot))}
            onExpand={() => setExpandedChart('pd-sankey')}
          >
            <SankeyDiagram
              nodes={pdData.sankeyNodes}
              links={pdData.sankeyLinks}
              height={370}
              onSelectNode={(n) => {
                setTxDrawer({
                  title: `${n.label} Breakdown`,
                  subtitle: `TallyPrime P&L ledgers (${snapshot.periodLabel})`,
                  rows: snapshot.ledgerExpenses.map((l) => ({
                    id: l.code,
                    date: snapshot.periodLabel,
                    party: l.name,
                    reference: `Budget ${formatINRCompact(l.budget)}`,
                    categoryOrLedger: l.group,
                    status: formatSignedPercent(l.variancePct),
                    amount: l.actual,
                    source: 'TallyPrime',
                  })),
                });
              }}
            />
          </AnalyticalChartCard>

          {/* Explicit Cost Allocation Boundary Notice */}
          <div className="card-surface p-4 flex items-start gap-3 bg-[#F5F7FA]">
            <Info className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
            <p className="text-xs text-[#14243A] leading-relaxed">
              <strong className="font-semibold">Cost Allocation Transparency:</strong>{' '}
              {pdData.costAllocationLimitationNote}
            </p>
          </div>

          {/* Profit Margin Decomposition Waterfall + Expense Pareto */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <AnalyticalChartCard
              className="xl:col-span-6"
              title="Profit Margin Decomposition Waterfall (% of Revenue)"
              sourceMeta="TallyPrime · Common-Size P&L Bridge"
              comparisonTag="100.0% Revenue Base"
              finding={`Gross Margin of ${formatPercent(pdData.marginWaterfall[2]?.pctValue ?? 0)} steps down to ${formatPercent(pdData.marginWaterfall[7]?.pctValue ?? 0)} Net Margin across operating cost layers.`}
              onExplain={() => onExplain(analyticsEngine.explainChart('bi-sankey-profit', snapshot))}
              expandable={false}
            >
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={pdData.marginWaterfall.map((m) => ({
                      ...m,
                      base: m.isTotal ? 0 : Math.min(m.startPct, m.endPct),
                      bar: m.isTotal ? m.pctValue : Math.abs(m.endPct - m.startPct),
                    }))}
                    margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: '#64748B' }} axisLine={{ stroke: '#E4E8EF' }} tickLine={false} />
                    <YAxis unit="%" domain={[0, 105]} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={44} />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const row = payload[0].payload as typeof pdData.marginWaterfall[number];
                        return (
                          <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs space-y-1">
                            <p className="font-semibold text-[#14243A]">{row.label}</p>
                            <p className="font-mono-num font-bold text-[#2563EB]">
                              {row.pctValue > 0 && !row.isTotal ? '+' : ''}
                              {formatPercent(row.pctValue)} of Revenue
                            </p>
                            <p className="font-mono-num text-[#64748B]">{formatINRCompact(row.amount)}</p>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="base" stackId="mw" fill="transparent" isAnimationActive={false} />
                    <Bar dataKey="bar" stackId="mw" radius={[4, 4, 0, 0]} maxBarSize={38}>
                      {pdData.marginWaterfall.map((step) => (
                        <Cell
                          key={step.id}
                          fill={
                            step.tone === 'positive'
                              ? '#059669'
                              : step.tone === 'negative'
                              ? '#E05260'
                              : step.tone === 'neutral'
                              ? '#F59E0B'
                              : '#14243A'
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </AnalyticalChartCard>

            <AnalyticalChartCard
              className="xl:col-span-6"
              title="Expense Contribution Pareto (Direct + Indirect Ledgers)"
              sourceMeta="TallyPrime · All Cost Ledgers Sorted Descending"
              comparisonTag="80% Cost Concentration Threshold"
              finding={`Top ${pdData.expensePareto.filter((e) => e.isTop80).length} cost ledgers generate over 80% of total enterprise cost structure.`}
              onExpand={() => setExpandedChart('pd-pareto')}
            >
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={pdData.expensePareto} margin={{ top: 10, right: 16, left: 0, bottom: 24 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
                    <XAxis
                      dataKey="code"
                      tick={{ fontSize: 10.5, fill: '#64748B' }}
                      axisLine={{ stroke: '#E4E8EF' }}
                      tickLine={false}
                    />
                    <YAxis yAxisId="left" tickFormatter={formatINRChartAxis} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={56} />
                    <YAxis yAxisId="right" orientation="right" domain={[0, 105]} unit="%" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={44} />
                    <ReferenceLine yAxisId="right" y={80} stroke="#F59E0B" strokeDasharray="4 4" />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const row = payload[0].payload as typeof pdData.expensePareto[number];
                        return (
                          <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs space-y-1">
                            <p className="font-semibold text-[#14243A]">{row.code} · {row.name}</p>
                            <p className="font-mono-num">Actual: {formatINRCompact(row.actual)} ({formatPercent(row.sharePct)})</p>
                            <p className="font-mono-num text-[#2563EB]">Cumulative: {formatPercent(row.cumulativePct)}</p>
                            <p className={`font-mono-num ${row.variancePct > 8 ? 'text-[#E05260]' : 'text-[#64748B]'}`}>
                              Budget Variance: {formatSignedPercent(row.variancePct)}
                            </p>
                          </div>
                        );
                      }}
                    />
                    <Bar yAxisId="left" dataKey="actual" radius={[4, 4, 0, 0]} maxBarSize={36}>
                      {pdData.expensePareto.map((e) => (
                        <Cell key={e.ledgerId} fill={e.variancePct >= 10 ? '#E05260' : e.isTop80 ? '#14243A' : '#64748B'} />
                      ))}
                    </Bar>
                    <Line yAxisId="right" type="monotone" dataKey="cumulativePct" stroke="#2563EB" strokeWidth={2.5} dot={{ r: 3.5 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </AnalyticalChartCard>
          </div>

          {/* Customer Revenue vs Profitability Scatter */}
          <AnalyticalChartCard
            title="Customer Revenue vs Direct Gross Margin % Scatter"
            sourceMeta="TallyPrime · Customer Taxable Billing × Category GM (Excludes Unallocated Opex)"
            comparisonTag={`${pdData.customerProfitScatter.length} active accounts`}
            finding="Accounts in the upper-right quadrant combine high invoice scale with strong AMC/consumables margin mix."
            onExpand={() => setExpandedChart('pd-scatter')}
          >
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 12, right: 20, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" />
                  <XAxis type="number" dataKey="bookedRevenue" name="Revenue" tickFormatter={formatINRChartAxis} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis type="number" dataKey="grossMarginPct" name="Gross Margin %" unit="%" domain={['auto', 'auto']} tick={{ fontSize: 11, fill: '#64748B' }} width={48} />
                  <ZAxis type="number" dataKey="grossProfit" range={[110, 520]} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const c = payload[0].payload as typeof pdData.customerProfitScatter[number];
                      return (
                        <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs space-y-1">
                          <p className="font-semibold text-[#14243A]">{c.name}</p>
                          <p className="font-mono-num">Revenue: {formatINRCompact(c.bookedRevenue)}</p>
                          <p className="font-mono-num text-[#059669]">Direct GM: {formatPercent(c.grossMarginPct)} ({formatINRCompact(c.grossProfit)})</p>
                          <p className="text-[#64748B]">Click bubble to open Customer 360°</p>
                        </div>
                      );
                    }}
                  />
                  <Scatter
                    data={pdData.customerProfitScatter}
                    fill="#0891B2"
                    onClick={(pt: unknown) => {
                      const c = pt as typeof pdData.customerProfitScatter[number];
                      if (c?.customerId) setCustomerDrawerId(c.customerId);
                    }}
                    style={{ cursor: 'pointer' }}
                  >
                    {pdData.customerProfitScatter.map((c) => (
                      <Cell key={c.customerId} fill={c.overdueAr > 3_000_000 ? '#E05260' : c.grossMarginPct >= 42 ? '#059669' : '#2563EB'} />
                    ))}
                  </Scatter>
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </AnalyticalChartCard>

          {/* Progressive Disclosure Supporting Analysis */}
          <CollapsibleSupportingSection
            title="Supporting Analysis: Department Spend Heatmap, Cost Treemap & Segment Margin Bridge"
            subtitle="Inspect monthly department spend intensity, cost category treemap, and segment gross margin vs company net margin"
            isOpen={supportingOpen.pd}
            onToggle={() => setSupportingOpen((p) => ({ ...p, pd: !p.pd }))}
          >
            {/* Department Spend Heatmap */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-semibold text-[#14243A]">
                  Department Cost Center Spend Heatmap (Opex Only — No Direct Dept Revenue)
                </h4>
                <span className="text-[11px] text-[#64748B]">Red = Peak spend month within department</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse min-w-[720px]">
                  <thead>
                    <tr className="border-b border-[#E4E8EF]">
                      <th className="py-2 pr-3 text-left font-semibold text-[#64748B]">Cost Center</th>
                      {pdData.departmentHeatmap.months.map((m) => (
                        <th key={m.monthKey} className="py-2 px-1 text-center font-semibold text-[#14243A]">{m.label}</th>
                      ))}
                      <th className="py-2 pl-3 text-right font-semibold text-[#14243A]">Budget Var %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E8EF]">
                    {pdData.departmentHeatmap.rows.map((r) => (
                      <tr key={r.departmentId}>
                        <td className="py-2 pr-3 font-medium text-[#14243A] whitespace-nowrap">{r.departmentName}</td>
                        {r.cells.map((cell) => {
                          const c = heatmapCellColors(cell.intensity, true); // Higher spend = warmer/redder
                          return (
                            <td key={cell.monthKey} className="p-1">
                              <div style={{ backgroundColor: c.bg, color: c.text }} className="py-1.5 px-1 rounded text-center font-mono-num text-[11px] font-semibold">
                                {formatINRCompact(cell.actual, 1)}
                              </div>
                            </td>
                          );
                        })}
                        <td className={`py-2 pl-3 text-right font-mono-num font-semibold ${r.variancePct > 5 ? 'text-[#E05260]' : 'text-[#059669]'}`}>
                          {formatSignedPercent(r.variancePct)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
              {/* Cost Category Treemap */}
              <div className="xl:col-span-6 space-y-2">
                <h4 className="text-xs font-semibold text-[#14243A]">Cost Category Contribution Treemap</h4>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <Treemap
                      data={pdData.costCategoryTreemap.map((c) => ({ ...c, size: c.actual }))}
                      dataKey="size"
                      aspectRatio={4 / 3}
                      stroke="#FFFFFF"
                      content={<CostTreemapNode />}
                    >
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const item = payload[0].payload as typeof pdData.costCategoryTreemap[number];
                          return (
                            <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs">
                              <p className="font-semibold text-[#14243A]">{item.name}</p>
                              <p className="font-mono-num font-bold text-[#2563EB] mt-1">
                                {formatINRCompact(item.actual)} ({formatPercent(item.shareOfTotalCostPct)})
                              </p>
                              <p className="text-[#64748B] font-mono-num">Budget var: {formatSignedPercent(item.variancePct)}</p>
                            </div>
                          );
                        }}
                      />
                    </Treemap>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Segment Gross Margin vs Company Net Margin */}
              <div className="xl:col-span-6 space-y-2">
                <h4 className="text-xs font-semibold text-[#14243A]">
                  Segment Gross Margin % vs Company Gross &amp; Net Margin %
                </h4>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={pdData.segmentMarginComparison} margin={{ top: 10, right: 14, left: 0, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
                      <XAxis dataKey="segment" tick={{ fontSize: 11, fill: '#14243A' }} axisLine={{ stroke: '#E4E8EF' }} tickLine={false} />
                      <YAxis unit="%" domain={[0, 65]} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={44} />
                      <Tooltip formatter={(v: unknown) => [formatPercent(Number(v)), 'Margin']} />
                      <Bar dataKey="segmentGrossMarginPct" name="Segment Gross Margin %" fill="#059669" radius={[4, 4, 0, 0]} maxBarSize={36} />
                      <Bar dataKey="companyGrossMarginPct" name="Company Avg GM %" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={36} />
                      <Bar dataKey="companyNetMarginPct" name="Company Net Margin %" fill="#14243A" radius={[4, 4, 0, 0]} maxBarSize={36} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </CollapsibleSupportingSection>

          <KeyFindingsPanel
            findings={pdData.keyFindings}
            onInspectFinding={openFindingDrill}
            onInspectCustomer={(id) => setCustomerDrawerId(id)}
          />
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: CUSTOMER ANALYTICS                                         */}
      {/* ================================================================= */}
      {activeTab === 'customer-analytics' && (
        <div className="space-y-5">
          {/* Rule-Based Customer Segmentation Matrix */}
          <section className="card-surface p-5 space-y-3.5" aria-label="Rule-based customer segmentation">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] text-[#64748B]">
                  Transparent Rule-Based Classification · Click any segment to filter customer analytics
                </span>
                <h2 className="text-[15px] font-semibold text-[#14243A]">
                  Customer Value, Margin &amp; Risk Segmentation Matrix
                </h2>
              </div>
              {selectedSegmentFilter && (
                <button
                  type="button"
                  onClick={() => setSelectedSegmentFilter(null)}
                  className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-xs font-semibold text-[#2563EB] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Clear Segment Filter ({selectedSegmentFilter})</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {caData.segmentSummary.map((seg) => {
                const isSelected = selectedSegmentFilter === seg.segment;
                return (
                  <button
                    key={seg.segment}
                    type="button"
                    onClick={() =>
                      setSelectedSegmentFilter((prev) => (prev === seg.segment ? null : seg.segment))
                    }
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                      isSelected
                        ? 'border-[#2563EB] bg-[#EFF6FF]/60 ring-2 ring-[#2563EB]/20'
                        : 'border-[#E4E8EF] bg-white hover:bg-[#F5F7FA]'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14243A]">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: seg.color }} />
                          {seg.segment}
                        </span>
                        <span className="font-mono-num text-xs font-bold text-[#14243A]">{seg.count}</span>
                      </div>
                      <p className="text-[11px] text-[#64748B] leading-snug">{seg.ruleDefinition}</p>
                    </div>
                    <div className="pt-2 border-t border-[#E4E8EF] flex items-center justify-between text-[11px] font-mono-num">
                      <span className="font-semibold text-[#14243A]">{formatINRCompact(seg.revenue, 1)}</span>
                      <span className={seg.overdueAr > 0 ? 'text-[#E05260] font-semibold' : 'text-[#059669]'}>
                        {seg.overdueAr > 0 ? `${formatINRCompact(seg.overdueAr, 1)} OD` : 'Clean AR'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Primary Row: Revenue vs Overdue Exposure Bubble + Customer Pareto */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <AnalyticalChartCard
              className="xl:col-span-6"
              title="Revenue vs Overdue AR Exposure Bubble Chart"
              sourceMeta="TallyPrime · Customer Billing vs Sundry Debtors Overdue"
              activeFilterLabel={selectedSegmentFilter}
              onClearFilter={() => setSelectedSegmentFilter(null)}
              finding="Accounts in the upper-right combine large invoice billing with elevated overdue exposure; bubble size scales with credit limit utilization."
              onExpand={() => setExpandedChart('ca-bubble')}
            >
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 14, right: 18, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" />
                    <XAxis type="number" dataKey="bookedRevenue" name="Booked Revenue" tickFormatter={formatINRChartAxis} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis type="number" dataKey="overdueAr" name="Overdue AR" tickFormatter={formatINRChartAxis} tick={{ fontSize: 11, fill: '#64748B' }} width={56} />
                    <ZAxis type="number" dataKey="creditUtilizationPct" range={[110, 540]} />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const c = payload[0].payload as typeof displayedCustomers[number];
                        return (
                          <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs space-y-1">
                            <p className="font-semibold text-[#14243A]">{c.name}</p>
                            <p className="text-[#2563EB] font-medium">{c.biSegment}</p>
                            <p className="font-mono-num">Revenue: {formatINRCompact(c.bookedRevenue)}</p>
                            <p className="font-mono-num text-[#E05260]">Overdue AR: {formatINRCompact(c.overdueAr)} ({c.maxOverdueDays}d)</p>
                            <p className="font-mono-num text-[#64748B]">Credit Limit Used: {c.creditUtilizationPct}%</p>
                          </div>
                        );
                      }}
                    />
                    <Scatter
                      data={displayedCustomers}
                      onClick={(pt: unknown) => {
                        const c = pt as typeof displayedCustomers[number];
                        if (c?.customerId) setCustomerDrawerId(c.customerId);
                      }}
                      style={{ cursor: 'pointer' }}
                    >
                      {displayedCustomers.map((c) => (
                        <Cell
                          key={c.customerId}
                          fill={
                            c.biSegment === 'High-Value High-Risk'
                              ? '#E05260'
                              : c.biSegment === 'Strategic'
                              ? '#059669'
                              : c.biSegment === 'Low-Margin'
                              ? '#F59E0B'
                              : '#2563EB'
                          }
                        />
                      ))}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </AnalyticalChartCard>

            <AnalyticalChartCard
              className="xl:col-span-6"
              title="Customer Cohort Retention & Quarterly Revenue"
              sourceMeta="TallyPrime Historical Invoices (First Recorded Invoice FY)"
              comparisonTag="FY24-25 Legacy vs FY25-26 New Cohort"
              finding={`FY24-25 cohort retains active repeat billing into Q4 FY26 (${formatINRCompact(caData.cohorts[0]?.quarters[4]?.revenue ?? 0)}), complemented by FY25-26 cohort expansion.`}
              expandable={false}
            >
              <div className="space-y-3">
                <div className="overflow-x-auto border border-[#E4E8EF] rounded-xl">
                  <table className="w-full text-xs">
                    <thead className="bg-[#F5F7FA] text-[#64748B] border-b border-[#E4E8EF]">
                      <tr>
                        <th className="py-2 px-3 text-left font-semibold">Cohort</th>
                        <th className="py-2 px-2 text-right font-semibold">Accts</th>
                        {caData.cohorts[0]?.quarters.map((q) => (
                          <th key={q.quarterKey} className="py-2 px-2 text-center font-semibold">{q.label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E8EF]">
                      {caData.cohorts.map((cohort) => (
                        <tr key={cohort.cohortLabel}>
                          <td className="py-2.5 px-3 font-semibold text-[#14243A] whitespace-nowrap">{cohort.cohortLabel}</td>
                          <td className="py-2.5 px-2 text-right font-mono-num">{cohort.acquiredCustomers}</td>
                          {cohort.quarters.map((q) => {
                            const bg =
                              q.revenue === 0
                                ? '#F8FAFC'
                                : q.retentionPct >= 66
                                ? '#DCFCE7'
                                : '#DBEAFE';
                            return (
                              <td key={q.quarterKey} className="p-1.5">
                                <div style={{ backgroundColor: bg }} className="p-1.5 rounded-lg text-center">
                                  <span className="block font-mono-num font-bold text-[#14243A] text-[11px]">
                                    {q.revenue > 0 ? formatINRCompact(q.revenue, 1) : '—'}
                                  </span>
                                  <span className="block text-[10px] text-[#64748B] font-mono-num">
                                    {q.activeCustomers > 0 ? `${q.activeCustomers} acct (${q.retentionPct}%)` : '0 active'}
                                  </span>
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Repeat vs Expansion Revenue Trend */}
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={caData.retentionSeries} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: '#64748B' }} axisLine={{ stroke: '#E4E8EF' }} tickLine={false} />
                      <YAxis yAxisId="left" tickFormatter={formatINRChartAxis} tick={{ fontSize: 10.5, fill: '#64748B' }} axisLine={false} tickLine={false} width={54} />
                      <YAxis yAxisId="right" orientation="right" domain={[50, 100]} unit="%" tick={{ fontSize: 10.5, fill: '#64748B' }} axisLine={false} tickLine={false} width={40} />
                      <Tooltip formatter={(v: unknown, name: unknown) => [String(name).includes('%') ? formatPercent(Number(v)) : formatINRCompact(Number(v)), String(name)]} />
                      <Bar yAxisId="left" dataKey="repeatRevenue" stackId="ret" name="Repeat & AMC Revenue" fill="#14243A" />
                      <Bar yAxisId="left" dataKey="newExpansionRevenue" stackId="ret" name="New & Expansion" fill="#0891B2" radius={[4, 4, 0, 0]} />
                      <Line yAxisId="right" type="monotone" dataKey="retentionRatePct" name="Retention %" stroke="#059669" strokeWidth={2} dot={false} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </AnalyticalChartCard>
          </div>

          {/* Customer Revenue & Collection Behaviour Heatmap */}
          <AnalyticalChartCard
            title="Customer Revenue, Margin & Collection Behaviour Matrix"
            sourceMeta="TallyPrime Debtors + Zoho CRM Activity"
            activeFilterLabel={selectedSegmentFilter}
            onClearFilter={() => setSelectedSegmentFilter(null)}
            finding="Click any customer row to inspect full TallyPrime ledger history, receipts, and Zoho CRM activity in Customer 360°."
            expandable={false}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F5F7FA] text-[#64748B] border-b border-[#E4E8EF]">
                  <tr>
                    <th className="py-2.5 px-3 text-left font-semibold">Customer</th>
                    <th className="py-2.5 px-3 text-left font-semibold">BI Segment &amp; Rule Trigger</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Revenue</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Growth</th>
                    <th className="py-2.5 px-3 text-right font-semibold">GM %</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Collection %</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Overdue AR</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Risk Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E8EF]">
                  {displayedCustomers.map((c) => (
                    <tr
                      key={c.customerId}
                      onClick={() => setCustomerDrawerId(c.customerId)}
                      className="hover:bg-[#F5F7FA] cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-[#14243A] block">{c.name}</span>
                        <span className="text-[11px] text-[#64748B]">{c.tier} · {c.owner}</span>
                      </td>
                      <td className="py-2.5 px-3 max-w-[260px]">
                        <span className="font-semibold text-[#2563EB] block">{c.biSegment}</span>
                        <span className="text-[11px] text-[#64748B] block truncate" title={c.ruleMatchReason}>{c.ruleMatchReason}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num font-semibold">{formatINRCompact(c.bookedRevenue)}</td>
                      <td className={`py-2.5 px-3 text-right font-mono-num ${c.growthPct >= 0 ? 'text-[#059669]' : 'text-[#E05260]'}`}>
                        {formatSignedPercent(c.growthPct)} <span className="text-[10px] text-[#64748B]">({c.growthBasisLabel})</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num">{formatPercent(c.grossMarginPct)}</td>
                      <td className="py-2.5 px-3 text-right font-mono-num">{formatPercent(c.collectionRatioPct)}</td>
                      <td className={`py-2.5 px-3 text-right font-mono-num font-semibold ${c.overdueAr > 0 ? 'text-[#E05260]' : 'text-[#059669]'}`}>
                        {c.overdueAr > 0 ? `${formatINRCompact(c.overdueAr)} (${c.maxOverdueDays}d)` : 'Clean'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num font-bold">
                        <span className={c.riskScore >= 55 ? 'text-[#E05260]' : c.riskScore >= 30 ? 'text-[#D97706]' : 'text-[#059669]'}>
                          {c.riskScore}/100
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </AnalyticalChartCard>

          <CollapsibleSupportingSection
            title="Supporting Analysis: Customer Concentration Pareto & Growth vs Profitability Matrix"
            subtitle="Inspect 80/20 billing concentration curve and YoY/H2 growth vs gross margin dispersion"
            isOpen={supportingOpen.ca}
            onToggle={() => setSupportingOpen((p) => ({ ...p, ca: !p.ca }))}
          >
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
              <div className="xl:col-span-6 space-y-2">
                <h4 className="text-xs font-semibold text-[#14243A]">Customer Revenue Pareto (80/20 Curve)</h4>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={snapshot.revenueAnalytics.customerPareto} margin={{ top: 10, right: 16, left: 0, bottom: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
                      <XAxis dataKey="shortName" tick={{ fontSize: 10.5, fill: '#64748B' }} axisLine={{ stroke: '#E4E8EF' }} tickLine={false} />
                      <YAxis yAxisId="left" tickFormatter={formatINRChartAxis} tick={{ fontSize: 10.5, fill: '#64748B' }} axisLine={false} tickLine={false} width={54} />
                      <YAxis yAxisId="right" orientation="right" domain={[0, 105]} unit="%" tick={{ fontSize: 10.5, fill: '#64748B' }} axisLine={false} tickLine={false} width={40} />
                      <ReferenceLine yAxisId="right" y={80} stroke="#F59E0B" strokeDasharray="4 4" />
                      <Tooltip formatter={(v: unknown, n: unknown) => [String(n).includes('%') ? formatPercent(Number(v)) : formatINRCompact(Number(v)), String(n)]} />
                      <Bar yAxisId="left" dataKey="bookedRevenue" name="Booked Revenue" fill="#14243A" radius={[4, 4, 0, 0]} maxBarSize={36} />
                      <Line yAxisId="right" type="monotone" dataKey="cumulativePct" name="Cumulative %" stroke="#2563EB" strokeWidth={2.5} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="xl:col-span-6 space-y-2">
                <h4 className="text-xs font-semibold text-[#14243A]">Customer Growth % vs Gross Margin %</h4>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 12, right: 18, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" />
                      <XAxis type="number" dataKey="growthPct" name="Growth %" unit="%" tick={{ fontSize: 11, fill: '#64748B' }} />
                      <YAxis type="number" dataKey="grossMarginPct" name="Gross Margin %" unit="%" domain={['auto', 'auto']} tick={{ fontSize: 11, fill: '#64748B' }} width={44} />
                      <ZAxis type="number" dataKey="bookedRevenue" range={[100, 440]} />
                      <ReferenceLine x={0} stroke="#CBD5E1" />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const c = payload[0].payload as typeof displayedCustomers[number];
                          return (
                            <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs space-y-1">
                              <p className="font-semibold text-[#14243A]">{c.name}</p>
                              <p className="font-mono-num">Growth ({c.growthBasisLabel}): {formatSignedPercent(c.growthPct)}</p>
                              <p className="font-mono-num text-[#059669]">Weighted GM: {formatPercent(c.grossMarginPct)}</p>
                            </div>
                          );
                        }}
                      />
                      <Scatter data={displayedCustomers} fill="#059669" />
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </CollapsibleSupportingSection>

          <KeyFindingsPanel
            findings={caData.keyFindings}
            onInspectFinding={openFindingDrill}
            onInspectCustomer={(id) => setCustomerDrawerId(id)}
          />
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: SALES-TO-CASH ANALYTICS (STRICT RELATIONAL JOINS ONLY)     */}
      {/* ================================================================= */}
      {activeTab === 'sales-to-cash' && (
        <div className="space-y-5">
          {/* Compact Cycle & Conversion KPI Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              {
                label: 'Deal → Invoice',
                val: formatPercent(s2cData.summaryMetrics.dealToInvoicePct),
                sub: `${s2cData.summaryMetrics.wonInvoicedCount}/${s2cData.summaryMetrics.closedWonCount} won deals`,
                tone: 'text-[#2563EB]',
              },
              {
                label: 'Invoice → Cash',
                val: formatPercent(s2cData.summaryMetrics.overallInvoiceToPaymentPct),
                sub: `${snapshot.periodLabel} realization`,
                tone: 'text-[#059669]',
              },
              {
                label: 'Avg Sales Cycle',
                val: `${s2cData.summaryMetrics.avgSalesCycleDays}d`,
                sub: 'Created → Closed Won',
                tone: 'text-[#14243A]',
              },
              {
                label: 'Avg Invoicing Lag',
                val: `${s2cData.summaryMetrics.avgInvoicingDelayDays}d`,
                sub: 'Won Date → Tally Inv',
                tone: s2cData.summaryMetrics.avgInvoicingDelayDays > 25 ? 'text-[#D97706]' : 'text-[#14243A]',
              },
              {
                label: 'Avg Collection Lag',
                val: `${s2cData.summaryMetrics.avgCollectionDurationDays}d`,
                sub: 'Invoice → Receipt',
                tone: 'text-[#14243A]',
              },
              {
                label: 'Open CRM Pipeline',
                val: formatINRCompact(s2cData.summaryMetrics.openPipelineValueSeparate),
                sub: 'Kept separate from Tally',
                tone: 'text-[#0891B2]',
              },
            ].map((k) => (
              <div key={k.label} className="card-surface p-3.5 space-y-1">
                <span className="text-[11px] font-medium text-[#64748B] block">{k.label}</span>
                <span className={`text-lg font-bold font-mono-num block ${k.tone}`}>{k.val}</span>
                <span className="text-[11px] text-[#64748B] block truncate">{k.sub}</span>
              </div>
            ))}
          </div>

          {/* Strict Relational Integrity Callout */}
          <div className="card-surface p-4 flex items-start gap-3 bg-[#F5F7FA]">
            <Layers className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
            <p className="text-xs text-[#14243A] leading-relaxed">
              <strong className="font-semibold">Strict Relational Audit:</strong> Deals connect to TallyPrime invoices exclusively via{' '}
              <code className="font-mono-num bg-white px-1.5 py-0.5 rounded border border-[#E4E8EF]">invoice.linkedDealId</code> and receipts via{' '}
              <code className="font-mono-num bg-white px-1.5 py-0.5 rounded border border-[#E4E8EF]">receipt.invoiceId</code>.{' '}
              Open Zoho pipeline ({formatINRCompact(s2cData.summaryMetrics.openPipelineValueSeparate)}) is strictly isolated from booked Tally revenue; unmatched direct Tally invoices ({s2cData.summaryMetrics.unmatchedInvoiceCount}) are reported separately.
            </p>
          </div>

          {/* Sales-to-Cash Sankey Diagram */}
          <AnalyticalChartCard
            title="Cross-System Sales-to-Cash Flow (Zoho CRM → TallyPrime Invoices → Receipts)"
            sourceMeta="Zoho CRM Deals × TallyPrime Invoices & Receipts"
            comparisonTag={`Explicit Link Rate: ${formatPercent(s2cData.summaryMetrics.dealToInvoicePct)}`}
            finding={`${formatINRCompact(s2cData.summaryMetrics.wonAwaitingInvoiceValue)} in Closed-Won deals is awaiting Tally invoicing, while ${formatINRCompact(s2cData.summaryMetrics.unmatchedInvoicedTotalInclGst)} in direct Tally orders bypassed CRM deal linkage.`}
            onExplain={() => onExplain(analyticsEngine.explainChart('bi-sankey-s2c', snapshot))}
            onExpand={() => setExpandedChart('s2c-sankey')}
          >
            <SankeyDiagram nodes={s2cData.sankeyNodes} links={s2cData.sankeyLinks} height={380} />
          </AnalyticalChartCard>

          {/* Operational Exception Queues (2-Column Action Cards) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Won Deals Awaiting Invoicing + Pipeline w/ Overdue Exposure */}
            <div className="xl:col-span-6 space-y-5">
              <div className="card-surface p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] text-[#64748B]">Zoho Closed Won with Zero Linked Tally Invoices</span>
                    <h3 className="text-sm font-semibold text-[#14243A]">
                      Won Deals Awaiting Invoicing ({s2cData.wonDealsAwaitingInvoicing.length})
                    </h3>
                  </div>
                  <span className="text-xs font-mono-num font-bold text-[#D97706]">
                    {formatINRCompact(s2cData.summaryMetrics.wonAwaitingInvoiceValue)}
                  </span>
                </div>
                {s2cData.wonDealsAwaitingInvoicing.length === 0 ? (
                  <p className="text-xs text-[#059669]">All Closed-Won deals have matching Tally invoices.</p>
                ) : (
                  <div className="space-y-2">
                    {s2cData.wonDealsAwaitingInvoicing.map((d) => (
                      <div
                        key={d.dealId}
                        onClick={() => setCustomerDrawerId(d.customerId)}
                        className="p-3 rounded-xl border border-[#E4E8EF] bg-[#FFFBEB]/60 hover:bg-[#FEF3C7]/40 cursor-pointer flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#14243A] truncate">
                            {d.dealId} · {d.dealName}
                          </p>
                          <p className="text-[11px] text-[#64748B]">
                            {d.customerName} · Won {d.closedWonDate ?? d.expectedCloseDate} · Owner: {d.owner}
                          </p>
                        </div>
                        <span className="text-xs font-mono-num font-bold text-[#14243A] shrink-0">
                          {formatINRCompact(d.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="card-surface p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] text-[#64748B]">Cross-System Credit &amp; Deal Collision</span>
                    <h3 className="text-sm font-semibold text-[#14243A]">
                      Customers with Active Pipeline &amp; Overdue AR ({s2cData.pipelineWithOverdueExposure.length})
                    </h3>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-[#F5F7FA] text-[#64748B] border-b border-[#E4E8EF]">
                      <tr>
                        <th className="py-2 px-2.5 text-left font-semibold">Customer</th>
                        <th className="py-2 px-2.5 text-right font-semibold">Open Pipeline</th>
                        <th className="py-2 px-2.5 text-right font-semibold">Overdue AR</th>
                        <th className="py-2 px-2.5 text-right font-semibold">Max Delay</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E8EF]">
                      {s2cData.pipelineWithOverdueExposure.map((p) => (
                        <tr
                          key={p.customerId}
                          onClick={() => setCustomerDrawerId(p.customerId)}
                          className="hover:bg-[#F5F7FA] cursor-pointer"
                        >
                          <td className="py-2 px-2.5">
                            <span className="font-semibold text-[#14243A] block">{p.customerName}</span>
                            <span className="text-[11px] text-[#64748B]">
                              {p.openDealCount} open deal(s){p.stalledDealCount > 0 ? ` (${p.stalledDealCount} stalled)` : ''}
                            </span>
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono-num text-[#2563EB] font-semibold">
                            {formatINRCompact(p.openPipelineValue)}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono-num text-[#E05260] font-semibold">
                            {formatINRCompact(p.overdueAr)}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono-num">{p.maxOverdueDays}d</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Delayed Collections + Unmatched Direct Tally Invoices */}
            <div className="xl:col-span-6 space-y-5">
              <div className="card-surface p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] text-[#64748B]">TallyPrime Invoices Past Due Date</span>
                    <h3 className="text-sm font-semibold text-[#14243A]">
                      Invoiced Customers with Delayed Collections ({s2cData.invoicedDelayedCollections.length})
                    </h3>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-[#F5F7FA] text-[#64748B] border-b border-[#E4E8EF]">
                      <tr>
                        <th className="py-2 px-2.5 text-left font-semibold">Invoice &amp; Customer</th>
                        <th className="py-2 px-2.5 text-left font-semibold">Deal Link</th>
                        <th className="py-2 px-2.5 text-right font-semibold">Outstanding</th>
                        <th className="py-2 px-2.5 text-right font-semibold">Overdue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E8EF]">
                      {s2cData.invoicedDelayedCollections.map((inv) => (
                        <tr
                          key={inv.invoiceId}
                          onClick={() => setCustomerDrawerId(inv.customerId)}
                          className="hover:bg-[#F5F7FA] cursor-pointer"
                        >
                          <td className="py-2 px-2.5">
                            <span className="font-semibold text-[#14243A] block">{inv.invoiceId}</span>
                            <span className="text-[11px] text-[#64748B]">{inv.customerName}</span>
                          </td>
                          <td className="py-2 px-2.5 font-mono-num text-[11px] text-[#64748B]">
                            {inv.linkedDealId ?? 'Direct (No Deal ID)'}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono-num font-semibold text-[#E05260]">
                            {formatINRCompact(inv.outstandingAmount)}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono-num font-bold text-[#E05260]">
                            {inv.overdueDays}d
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="card-surface p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] text-[#64748B]">Separated Intentionally (Zero Name-Guessing)</span>
                    <h3 className="text-sm font-semibold text-[#14243A]">
                      Unmatched Direct Tally Invoices ({s2cData.unmatchedDirectInvoices.length})
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setTxDrawer({
                        title: 'Unmatched Direct Tally Invoices',
                        subtitle: 'Invoices without an explicit Zoho CRM linkedDealId',
                        rows: s2cData.unmatchedDirectInvoices.map((i) => ({
                          id: i.invoiceId,
                          date: i.issueDate,
                          party: i.customerName,
                          reference: 'No Zoho Deal ID',
                          categoryOrLedger: i.categoryId,
                          status: i.status,
                          amount: i.taxableAmount,
                          outstanding: i.outstandingAmount,
                          overdueDays: i.overdueDays,
                          source: 'TallyPrime',
                          customerId: i.customerId,
                        })),
                      })
                    }
                    className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
                  >
                    Inspect All →
                  </button>
                </div>
                <p className="text-xs text-[#64748B]">
                  {formatINRCompact(s2cData.summaryMetrics.unmatchedInvoicedTaxable)} taxable (
                  {formatINRCompact(s2cData.summaryMetrics.unmatchedCollectedAmount)} collected /{' '}
                  {formatINRCompact(s2cData.summaryMetrics.unmatchedOutstandingAmount)} open) entered TallyPrime directly as repeat, AMC, or framework orders without a linked Zoho opportunity ID.
                </p>
              </div>
            </div>
          </div>

          <CollapsibleSupportingSection
            title="Supporting Analysis: Sales Owner Revenue vs Collection Matrix & Linked Deal Trace"
            subtitle="Compare sales owners across booked closures, unbilled deals, pipeline, and downstream collection realization"
            isOpen={supportingOpen.s2c}
            onToggle={() => setSupportingOpen((p) => ({ ...p, s2c: !p.s2c }))}
          >
            <div className="overflow-x-auto border border-[#E4E8EF] rounded-xl">
              <table className="w-full text-xs">
                <thead className="bg-[#F5F7FA] text-[#64748B] border-b border-[#E4E8EF]">
                  <tr>
                    <th className="py-2.5 px-3 text-left font-semibold">Sales Owner</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Closed Won</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Linked Invoiced</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Won Unbilled</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Open Pipeline</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Collection %</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Overdue AR</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Avg Cycle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E8EF]">
                  {s2cData.ownerS2CMatrix.map((o) => (
                    <tr key={o.owner}>
                      <td className="py-2.5 px-3 font-semibold text-[#14243A]">{o.owner}</td>
                      <td className="py-2.5 px-3 text-right font-mono-num">{formatINRCompact(o.closedWonValue)}</td>
                      <td className="py-2.5 px-3 text-right font-mono-num">{formatINRCompact(o.linkedInvoicedTotal)}</td>
                      <td className={`py-2.5 px-3 text-right font-mono-num ${o.wonUnbilledValue > 0 ? 'text-[#D97706] font-semibold' : 'text-[#64748B]'}`}>
                        {formatINRCompact(o.wonUnbilledValue)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num text-[#2563EB]">{formatINRCompact(o.openPipelineValue)}</td>
                      <td className="py-2.5 px-3 text-right font-mono-num text-[#059669] font-semibold">{formatPercent(o.collectionRatePct)}</td>
                      <td className={`py-2.5 px-3 text-right font-mono-num ${o.linkedOverdueAr > 0 ? 'text-[#E05260] font-semibold' : 'text-[#64748B]'}`}>
                        {formatINRCompact(o.linkedOverdueAr)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num">{o.avgCycleDays}d</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CollapsibleSupportingSection>

          <KeyFindingsPanel
            findings={s2cData.keyFindings}
            onInspectFinding={openFindingDrill}
            onInspectCustomer={(id) => setCustomerDrawerId(id)}
          />
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 5: PATTERN DISCOVERY                                          */}
      {/* ================================================================= */}
      {activeTab === 'pattern-discovery' && (
        <div className="space-y-5">
          {/* Primary Row: Correlation Matrix + 3M Moving Average Trend */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <AnalyticalChartCard
              className="xl:col-span-6"
              title="Multivariate Correlation Matrix (Pearson r)"
              sourceMeta="TallyPrime · 12-Month Full FY Series"
              comparisonTag="Correlation ≠ Causation"
              finding="Measures linear co-movement across Revenue, COGS, Opex, Freight, Net Margin %, and Closing Cash. Strong r signals statistical association, not causal proof."
              onExplain={() => onExplain(analyticsEngine.explainChart('bi-correlation', snapshot))}
              onExpand={() => setExpandedChart('pat-correlation')}
            >
              <CorrelationHeatmap matrix={patData.correlationMatrix} />
            </AnalyticalChartCard>

            <AnalyticalChartCard
              className="xl:col-span-6"
              title="Actual vs 3-Month Moving Average (3M SMA)"
              sourceMeta="TallyPrime · Trend Smoothing & Momentum"
              comparisonTag={filters.financialYear}
              finding="Actual peaks or troughs diverging sharply from the 3M SMA curve indicate seasonal surges or isolated cost spikes."
              onExpand={() => setExpandedChart('pat-sma')}
              rightHeaderExtra={
                <SegmentedTabGroup
                  items={[
                    { id: 'revenue', label: 'Revenue' },
                    { id: 'expenses', label: 'Opex' },
                    { id: 'netProfit', label: 'Net Profit' },
                  ]}
                  activeId={smaMetric}
                  onChange={(v) => setSmaMetric(v as 'revenue' | 'expenses' | 'netProfit')}
                />
              }
            >
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={patData.movingAverageSeries} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={{ stroke: '#E4E8EF' }} tickLine={false} />
                    <YAxis tickFormatter={formatINRChartAxis} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={56} />
                    <Tooltip formatter={(v: unknown, n: unknown) => [formatINRCompact(Number(v)), String(n)]} />
                    <Line
                      type="monotone"
                      dataKey={smaMetric}
                      name="Actual Monthly"
                      stroke="#2563EB"
                      strokeWidth={2.5}
                      dot={{ r: 3.5 }}
                    />
                    <Line
                      type="monotone"
                      dataKey={`${smaMetric}Sma3`}
                      name="3-Month Moving Avg"
                      stroke="#059669"
                      strokeWidth={2.2}
                      strokeDasharray="5 4"
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </AnalyticalChartCard>
          </div>

          {/* Box Plots (Quartiles & Outliers) + Expense Anomaly Scatter */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <AnalyticalChartCard
              className="xl:col-span-7"
              title="Distribution Box Plots (Min, Q1, Median, Q3, Max & IQR Outliers)"
              sourceMeta="TallyPrime · Invoice Taxable Values & Collection Delays"
              comparisonTag="1.5×IQR Outlier Rule"
              finding={`Invoice median sits at ${formatINRCompact(patData.boxPlots.invoiceValues.median)}, while overdue invoice tail reaches ${Math.round(patData.boxPlots.overdueDelays.max)} days.`}
              onExplain={() => onExplain(analyticsEngine.explainChart('bi-boxplot', snapshot))}
              expandable={false}
            >
              <div className="space-y-3">
                <BoxPlotChart
                  stats={patData.boxPlots.invoiceValues}
                  accentColor="#2563EB"
                  onSelectOutlier={(o) => {
                    if (o.customerId) setCustomerDrawerId(o.customerId);
                  }}
                />
                <BoxPlotChart
                  stats={patData.boxPlots.overdueDelays}
                  accentColor="#E05260"
                  onSelectOutlier={(o) => {
                    if (o.customerId) setCustomerDrawerId(o.customerId);
                  }}
                />
                <BoxPlotChart
                  stats={patData.boxPlots.receiptDays}
                  accentColor="#0891B2"
                  onSelectOutlier={(o) => {
                    if (o.customerId) setCustomerDrawerId(o.customerId);
                  }}
                />
              </div>
            </AnalyticalChartCard>

            <AnalyticalChartCard
              className="xl:col-span-5"
              title="Expense Anomaly Scatter (Actual Spend vs Budget Variance %)"
              sourceMeta="TallyPrime · Operating Expense Ledgers"
              comparisonTag="+10% Anomaly Threshold"
              finding="Ledgers positioned above the +10% dashed line signal cost spikes requiring voucher-level audit."
              onExpand={() => setExpandedChart('pat-anomaly')}
            >
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 14, right: 16, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" />
                    <XAxis type="number" dataKey="actual" name="Actual Spend" tickFormatter={formatINRChartAxis} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis type="number" dataKey="variancePct" name="Budget Var %" unit="%" tick={{ fontSize: 11, fill: '#64748B' }} width={44} />
                    <ReferenceLine y={10} stroke="#E05260" strokeDasharray="4 4" />
                    <ReferenceLine y={0} stroke="#CBD5E1" />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const l = payload[0].payload as typeof patData.expenseAnomalyScatter[number];
                        return (
                          <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs space-y-1">
                            <p className="font-semibold text-[#14243A]">{l.name}</p>
                            <p className="font-mono-num">Actual: {formatINRCompact(l.actual)} (Budget {formatINRCompact(l.budget)})</p>
                            <p className={`font-mono-num font-bold ${l.isAnomaly ? 'text-[#E05260]' : 'text-[#059669]'}`}>
                              Variance: {formatSignedPercent(l.variancePct)}
                            </p>
                          </div>
                        );
                      }}
                    />
                    <Scatter data={patData.expenseAnomalyScatter}>
                      {patData.expenseAnomalyScatter.map((l) => (
                        <Cell key={l.ledgerId} fill={l.isAnomaly ? '#E05260' : '#2563EB'} />
                      ))}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </AnalyticalChartCard>
          </div>

          <CollapsibleSupportingSection
            title="Supporting Analysis: Seasonality Index Heatmap, Z-Score Outliers, HHI & Transaction Distribution"
            subtitle="Inspect normalized monthly seasonality indices (Mean = 100), Z-score anomalies, duplicate payment candidates, and HHI concentration"
            isOpen={supportingOpen.pat}
            onToggle={() => setSupportingOpen((p) => ({ ...p, pat: !p.pat }))}
          >
            {/* Monthly Seasonality Heatmap */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-[#14243A]">
                Monthly Seasonality Index Heatmap (FY Mean = 100)
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse min-w-[740px]">
                  <thead>
                    <tr className="border-b border-[#E4E8EF]">
                      <th className="py-2 pr-3 text-left font-semibold text-[#64748B]">Metric</th>
                      {patData.seasonalityHeatmap.months.map((m) => (
                        <th key={m.monthKey} className="py-2 px-1 text-center font-semibold text-[#14243A]">{m.label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E8EF]">
                    {patData.seasonalityHeatmap.rows.map((r) => (
                      <tr key={r.metricLabel}>
                        <td className="py-2 pr-3 font-medium text-[#14243A] whitespace-nowrap">{r.metricLabel}</td>
                        {r.cells.map((cell) => {
                          const c = heatmapCellColors(cell.intensity);
                          return (
                            <td key={cell.monthKey} className="p-1">
                              <div
                                style={{ backgroundColor: c.bg, color: c.text }}
                                className="py-1.5 px-1 rounded text-center font-mono-num text-[11px] font-semibold"
                                title={`${cell.label}: ${formatINRCompact(cell.rawValue)} (Index ${cell.indexVsMean})`}
                              >
                                {cell.indexVsMean}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
              {/* Z-Score Outliers & Duplicate Payments */}
              <div className="xl:col-span-7 space-y-3">
                <h4 className="text-xs font-semibold text-[#14243A]">
                  Z-Score Monthly Outliers (|z| &gt;= 1.35) &amp; Duplicate Payment Signals
                </h4>
                <div className="space-y-2">
                  {patData.zScoreOutliers.map((o) => (
                    <div key={o.id} className="p-3 rounded-xl border border-[#E4E8EF] bg-[#F5F7FA] flex items-start justify-between gap-3 text-xs">
                      <div>
                        <p className="font-semibold text-[#14243A]">
                          {o.monthLabel} · {o.metric} ({o.direction} Outlier)
                        </p>
                        <p className="text-[#64748B] mt-0.5">{o.explanation}</p>
                      </div>
                      <div className="text-right font-mono-num shrink-0">
                        <span className={`font-bold block ${o.zScore > 0 && o.metric === 'Operating Expenses' ? 'text-[#E05260]' : 'text-[#2563EB]'}`}>
                          z = {o.zScore > 0 ? '+' : ''}{o.zScore}σ
                        </span>
                        <span className="text-[11px] text-[#64748B]">{o.formattedValue}</span>
                      </div>
                    </div>
                  ))}
                  {patData.duplicateCandidates.map((dup) => (
                    <div key={dup.paymentIds.join('-')} className="p-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] flex items-start gap-2.5 text-xs">
                      <AlertTriangle className="w-4 h-4 text-[#E05260] shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-[#991B1B]">
                          Potential Duplicate Vendor Payment: {dup.vendorName} ({formatINRCompact(dup.amount)})
                        </p>
                        <p className="text-[#7F1D1D] mt-0.5">
                          Vouchers {dup.paymentIds.join(' & ')} settled {dup.daysApart} day(s) apart ({dup.dates.join(' / ')}).
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Concentration HHI & Invoice Value Distribution Histogram */}
              <div className="xl:col-span-5 space-y-3">
                <div className="p-3.5 rounded-xl border border-[#E4E8EF] bg-white space-y-1">
                  <span className="text-[11px] text-[#64748B]">Herfindahl-Hirschman Concentration Index (HHI)</span>
                  <div className="flex items-baseline justify-between">
                    <span className="text-lg font-bold font-mono-num text-[#14243A]">
                      {patData.concentrationMetrics.hhiScore.toLocaleString('en-IN')}
                    </span>
                    <span className="text-xs font-semibold text-[#2563EB]">
                      {patData.concentrationMetrics.hhiClassification}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#64748B]">
                    Top 3 customers represent {formatPercent(patData.concentrationMetrics.top3SharePct)} of total billing.
                  </p>
                </div>

                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={patData.invoiceDistributionBins} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
                      <XAxis dataKey="binLabel" tick={{ fontSize: 10.5, fill: '#64748B' }} axisLine={{ stroke: '#E4E8EF' }} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10.5, fill: '#64748B' }} axisLine={false} tickLine={false} width={28} />
                      <Tooltip formatter={(v: unknown) => [`${v} invoices`, 'Count']} />
                      <Bar dataKey="count" name="Invoice Count" fill="#0891B2" radius={[4, 4, 0, 0]} maxBarSize={42} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </CollapsibleSupportingSection>

          <KeyFindingsPanel findings={patData.keyFindings} onInspectFinding={openFindingDrill} />
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 6: DATA EXPLORER (SELF-SERVICE VISUAL BI BUILDER)             */}
      {/* ================================================================= */}
      {activeTab === 'data-explorer' && (
        <div className="space-y-5">
          {/* Query Builder Controls */}
          <section className="card-surface p-5 space-y-4" aria-label="Self-service data explorer controls">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#2563EB]" />
                <div>
                  <h2 className="text-[15px] font-semibold text-[#14243A]">
                    Self-Service Financial &amp; CRM Data Explorer
                  </h2>
                  <p className="text-xs text-[#64748B]">{explorerResult.validationNote}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setExplorerQuery(getDefaultExplorerQuery())}
                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[#E4E8EF] bg-white hover:bg-[#F5F7FA] text-xs font-medium text-[#64748B] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Query</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportTabCsv}
                  className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-[#14243A] hover:bg-[#1E3A5F] text-white text-xs font-medium cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Result CSV</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              {/* Data Source */}
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[#64748B] block">Data Source</span>
                <select
                  value={explorerQuery.source}
                  onChange={(e) => updateExplorerSource(e.target.value as ExplorerDataSource)}
                  className="w-full h-9 px-2.5 rounded-lg border border-[#E4E8EF] bg-white text-[#14243A] font-medium focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                >
                  {DATA_SOURCES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </label>

              {/* Dimension */}
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[#64748B] block">Dimension (Group By)</span>
                <select
                  value={explorerQuery.dimension}
                  onChange={(e) => updateExplorerDimension(e.target.value as ExplorerDimension)}
                  className="w-full h-9 px-2.5 rounded-lg border border-[#E4E8EF] bg-white text-[#14243A] font-medium focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                >
                  {getValidExplorerDimensions(explorerQuery.source).map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </label>

              {/* Measure */}
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[#64748B] block">Measure</span>
                <select
                  value={explorerQuery.measure}
                  onChange={(e) => updateExplorerMeasure(e.target.value as ExplorerMeasure)}
                  className="w-full h-9 px-2.5 rounded-lg border border-[#E4E8EF] bg-white text-[#14243A] font-medium focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                >
                  {getValidExplorerMeasures(explorerQuery.source, explorerQuery.dimension).map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </label>

              {/* Aggregation */}
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[#64748B] block">Aggregation</span>
                <select
                  value={explorerQuery.aggregation}
                  onChange={(e) =>
                    setExplorerQuery((p) => ({ ...p, aggregation: e.target.value as ExplorerAggregation }))
                  }
                  className="w-full h-9 px-2.5 rounded-lg border border-[#E4E8EF] bg-white text-[#14243A] font-medium focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                >
                  {getValidExplorerAggregations(explorerQuery.measure).map((a) => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
              </label>

              {/* Chart Type */}
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[#64748B] block">Visualization</span>
                <select
                  value={explorerQuery.chartType}
                  onChange={(e) =>
                    setExplorerQuery((p) => ({ ...p, chartType: e.target.value as ExplorerChartType }))
                  }
                  className="w-full h-9 px-2.5 rounded-lg border border-[#E4E8EF] bg-white text-[#14243A] font-medium focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                >
                  {CHART_TYPES.map((ct) => (
                    <option key={ct} value={ct}>{ct}</option>
                  ))}
                </select>
              </label>

              {/* Sort & Top-N */}
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-[#64748B] block">Order</span>
                  <select
                    value={explorerQuery.sortDir}
                    onChange={(e) =>
                      setExplorerQuery((p) => ({ ...p, sortDir: e.target.value as 'asc' | 'desc' }))
                    }
                    className="w-full h-9 px-2 rounded-lg border border-[#E4E8EF] bg-white text-[#14243A] font-medium"
                  >
                    <option value="desc">Desc</option>
                    <option value="asc">Asc</option>
                  </select>
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-[#64748B] block">Top N</span>
                  <select
                    value={explorerQuery.limit}
                    onChange={(e) =>
                      setExplorerQuery((p) => ({ ...p, limit: Number(e.target.value) }))
                    }
                    className="w-full h-9 px-2 rounded-lg border border-[#E4E8EF] bg-white text-[#14243A] font-medium"
                  >
                    <option value={5}>Top 5</option>
                    <option value={10}>Top 10</option>
                    <option value={20}>All (20)</option>
                  </select>
                </label>
              </div>
            </div>

            {/* Filter & Save Custom View Bar */}
            <div className="pt-3 border-t border-[#E4E8EF] flex flex-wrap items-center justify-between gap-3">
              <div className="relative min-w-[220px] flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={explorerQuery.searchFilter}
                  onChange={(e) =>
                    setExplorerQuery((p) => ({ ...p, searchFilter: e.target.value }))
                  }
                  placeholder={`Filter ${explorerQuery.dimension.toLowerCase()}...`}
                  className="w-full h-8 pl-8 pr-3 rounded-lg border border-[#E4E8EF] bg-[#F5F7FA] text-xs text-[#14243A] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={newViewName}
                  onChange={(e) => setNewViewName(e.target.value)}
                  placeholder="Name custom view..."
                  className="h-8 px-3 rounded-lg border border-[#E4E8EF] bg-white text-xs text-[#14243A] w-44 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
                <button
                  type="button"
                  onClick={handleSaveView}
                  disabled={!newViewName.trim()}
                  className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save View</span>
                </button>
              </div>
            </div>
          </section>

          {/* Saved Custom Views Library (localStorage persisted) */}
          <section className="card-surface p-4 space-y-2.5" aria-label="Saved explorer views">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#14243A]">
              <Bookmark className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>Saved Analytical Views ({savedViews.length})</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {savedViews.map((v) => (
                <div
                  key={v.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E4E8EF] bg-[#F5F7FA] text-xs"
                >
                  {editingViewId === v.id ? (
                    <>
                      <input
                        type="text"
                        value={editingViewName}
                        onChange={(e) => setEditingViewName(e.target.value)}
                        className="h-6 px-2 rounded border border-[#2563EB] bg-white text-xs w-36"
                      />
                      <button
                        type="button"
                        onClick={() => handleRenameView(v.id)}
                        className="text-[#059669] hover:text-[#047857] cursor-pointer"
                        aria-label="Confirm rename"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setExplorerQuery(sanitizeExplorerQuery(v.config))}
                        className="font-semibold text-[#14243A] hover:text-[#2563EB] cursor-pointer"
                      >
                        {v.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingViewId(v.id);
                          setEditingViewName(v.name);
                        }}
                        className="text-[#64748B] hover:text-[#14243A] cursor-pointer ml-1"
                        title="Rename view"
                        aria-label={`Rename ${v.name}`}
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteView(v.id)}
                        className="text-[#64748B] hover:text-[#E05260] cursor-pointer"
                        title="Delete view"
                        aria-label={`Delete ${v.name}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Explorer Output Canvas */}
          <AnalyticalChartCard
            title={`${explorerQuery.aggregation} of ${explorerQuery.measure} by ${explorerQuery.dimension}`}
            sourceMeta={`${explorerQuery.source} · ${explorerQuery.chartType}`}
            comparisonTag={`Total / Summary: ${explorerResult.formattedSummaryValue}`}
            finding={explorerResult.summaryFindings[0]}
            recommendedAction={explorerResult.summaryFindings[2]}
            onExpand={() => setExpandedChart('exp-main')}
            onDrillDown={() => {
              const allDrill = explorerResult.rows.flatMap((r) => r.drillRows);
              setTxDrawer({
                title: `Explorer Underlying Records (${allDrill.length})`,
                subtitle: `${explorerQuery.source} · ${explorerQuery.dimension} × ${explorerQuery.measure}`,
                rows: allDrill,
              });
            }}
            drillDownLabel={`Records (${explorerResult.rows.reduce((s, r) => s + r.drillRows.length, 0)})`}
          >
            {renderExplorerVisualization('h-[380px]')}
          </AnalyticalChartCard>

          {/* Compact Calculated Summary Notes */}
          <div className="card-surface p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
            {explorerResult.summaryFindings.map((note, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-[#F5F7FA] border border-[#E4E8EF] text-xs text-[#14243A] leading-relaxed">
                <span className="font-semibold text-[#2563EB] mr-1">Note {idx + 1}:</span>
                {note}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* FULLSCREEN CHART EXPAND MODAL                                     */}
      {/* ================================================================= */}
      <ChartExpandModal
        isOpen={expandedChart !== null}
        onClose={() => setExpandedChart(null)}
        title={
          expandedChart === 'bp-waterfall'
            ? 'Actual vs Budget Variance Waterfall'
            : expandedChart === 'bp-bubble'
            ? 'Monthly Revenue vs Net Margin % Bubble Analysis'
            : expandedChart === 'pd-sankey'
            ? 'Revenue-to-Net-Profit Sankey Diagram'
            : expandedChart === 'pd-pareto'
            ? 'Expense Contribution Pareto'
            : expandedChart === 'pd-scatter'
            ? 'Customer Revenue vs Gross Margin %'
            : expandedChart === 'ca-bubble'
            ? 'Revenue vs Overdue Exposure Bubble Chart'
            : expandedChart === 's2c-sankey'
            ? 'Cross-System Sales-to-Cash Sankey'
            : expandedChart === 'pat-correlation'
            ? 'Multivariate Pearson Correlation Matrix'
            : expandedChart === 'pat-sma'
            ? 'Actual vs 3-Month Moving Average'
            : expandedChart === 'pat-anomaly'
            ? 'Expense Anomaly Scatter'
            : `${explorerQuery.aggregation} of ${explorerQuery.measure} by ${explorerQuery.dimension}`
        }
        subtitle={`${snapshot.company.shortName} · ${snapshot.periodLabel}`}
      >
        {expandedChart === 'bp-waterfall' &&
          renderBudgetWaterfall(
            waterfallMode === 'revenue' ? bpData.revenueBudgetWaterfall : bpData.profitBudgetWaterfall,
            'h-[440px]'
          )}
        {expandedChart === 'bp-bubble' && (
          <div className="h-[440px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 14, right: 20, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" />
                <XAxis type="number" dataKey="revenue" tickFormatter={formatINRChartAxis} />
                <YAxis type="number" dataKey="netMarginPct" unit="%" width={48} />
                <ZAxis type="number" dataKey="netProfit" range={[120, 620]} />
                <ReferenceLine y={12} stroke="#059669" strokeDasharray="4 4" />
                <Tooltip />
                <Scatter data={bpData.revenueProfitabilityBubbles} fill="#2563EB" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        )}
        {expandedChart === 'pd-sankey' && (
          <SankeyDiagram nodes={pdData.sankeyNodes} links={pdData.sankeyLinks} height={460} />
        )}
        {expandedChart === 'pd-pareto' && (
          <div className="h-[440px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={pdData.expensePareto}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis yAxisId="left" tickFormatter={formatINRChartAxis} />
                <YAxis yAxisId="right" orientation="right" domain={[0, 105]} unit="%" />
                <ReferenceLine yAxisId="right" y={80} stroke="#F59E0B" strokeDasharray="4 4" />
                <Tooltip />
                <Bar yAxisId="left" dataKey="actual" fill="#14243A" />
                <Line yAxisId="right" type="monotone" dataKey="cumulativePct" stroke="#2563EB" strokeWidth={2.5} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
        {expandedChart === 'pd-scatter' && (
          <div className="h-[440px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" />
                <XAxis type="number" dataKey="bookedRevenue" tickFormatter={formatINRChartAxis} />
                <YAxis type="number" dataKey="grossMarginPct" unit="%" />
                <ZAxis type="number" dataKey="grossProfit" range={[140, 620]} />
                <Tooltip />
                <Scatter data={pdData.customerProfitScatter} fill="#0891B2" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        )}
        {expandedChart === 'ca-bubble' && (
          <div className="h-[440px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" />
                <XAxis type="number" dataKey="bookedRevenue" tickFormatter={formatINRChartAxis} />
                <YAxis type="number" dataKey="overdueAr" tickFormatter={formatINRChartAxis} />
                <ZAxis type="number" dataKey="creditUtilizationPct" range={[140, 620]} />
                <Tooltip />
                <Scatter data={displayedCustomers} fill="#2563EB" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        )}
        {expandedChart === 's2c-sankey' && (
          <SankeyDiagram nodes={s2cData.sankeyNodes} links={s2cData.sankeyLinks} height={460} />
        )}
        {expandedChart === 'pat-correlation' && <CorrelationHeatmap matrix={patData.correlationMatrix} />}
        {expandedChart === 'pat-sma' && (
          <div className="h-[440px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={patData.movingAverageSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
                <XAxis dataKey="label" />
                <YAxis tickFormatter={formatINRChartAxis} />
                <Tooltip />
                <Line type="monotone" dataKey={smaMetric} stroke="#2563EB" strokeWidth={2.5} />
                <Line type="monotone" dataKey={`${smaMetric}Sma3`} stroke="#059669" strokeWidth={2.5} strokeDasharray="5 4" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
        {expandedChart === 'pat-anomaly' && (
          <div className="h-[440px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" />
                <XAxis type="number" dataKey="actual" tickFormatter={formatINRChartAxis} />
                <YAxis type="number" dataKey="variancePct" unit="%" />
                <ReferenceLine y={10} stroke="#E05260" strokeDasharray="4 4" />
                <Tooltip />
                <Scatter data={patData.expenseAnomalyScatter} fill="#E05260" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        )}
        {expandedChart === 'exp-main' && renderExplorerVisualization('h-[460px]')}
      </ChartExpandModal>

      {/* Supporting Drawers */}
      <TransactionDrawer
        isOpen={txDrawer !== null}
        onClose={() => setTxDrawer(null)}
        title={txDrawer?.title ?? ''}
        subtitle={txDrawer?.subtitle ?? ''}
        rows={txDrawer?.rows ?? []}
        onSelectCustomer={(id) => {
          setTxDrawer(null);
          setCustomerDrawerId(id);
        }}
      />

      <Customer360Drawer
        customerId={customerDrawerId}
        snapshot={snapshot}
        onClose={() => setCustomerDrawerId(null)}
        onAskAI={(prompt) => {
          setCustomerDrawerId(null);
          onAskAI(prompt);
        }}
      />
    </div>
  );
};
