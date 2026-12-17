import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  CalendarClock,
  CheckCircle2,
  Filter,
  RotateCcw,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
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
  DashboardSnapshot,
  DealStage,
  ExplainableTopic,
  RevenueParetoPoint,
} from '../../types/finsight';
import { exportToCsv } from '../../utils/csvExport';
import {
  formatINRChartAxis,
  formatINRCompact,
  formatPercent,
  formatSignedBps,
  formatSignedPercent,
} from '../../utils/formatters';
import { Customer360Drawer } from '../drawers/Customer360Drawer';
import { TransactionDrawer, TransactionRow } from '../drawers/TransactionDrawer';
import { AnalyticalChartCard, ChartExpandModal } from './AnalyticalPrimitives';
import { SegmentedTabGroup, WorkspaceHeader } from './WorkspaceShared';

interface RevenueWorkspaceProps {
  snapshot: DashboardSnapshot;
  requestedTab?: string;
  onAskAI: (prompt: string) => void;
  onBackHome: () => void;
  onExplain: (topic: ExplainableTopic) => void;
}

type RevenueTab = 'overview' | 'pipeline' | 'customers' | 'sales-performance';
type CustSortField =
  | 'name'
  | 'bookedRevenueExclGst'
  | 'validInvoiceCount'
  | 'outstandingAr'
  | 'overdueAr'
  | 'openPipelineValue';
type OwnerSortField =
  | 'owner'
  | 'closedWonValue'
  | 'openPipelineValue'
  | 'weightedPipelineValue'
  | 'winRatePct'
  | 'avgCycleDays'
  | 'linkedOverdueAr';

type ExpandedRevenueChartId =
  | 'rev-waterfall'
  | 'rev-bullet'
  | 'rev-category'
  | 'rev-retention'
  | 'rev-funnel'
  | 'rev-treemap'
  | 'rev-pareto'
  | 'rev-scatter'
  | 'rev-heatmap'
  | null;

const REVENUE_TABS: { id: RevenueTab; label: string }[] = [
  { id: 'overview', label: 'Revenue Overview' },
  { id: 'pipeline', label: 'Sales Pipeline' },
  { id: 'customers', label: 'Customers' },
  { id: 'sales-performance', label: 'Sales Performance' },
];

const TIER_COLORS: Record<RevenueParetoPoint['healthTier'], string> = {
  star: '#059669',
  steady: '#2563EB',
  watch: '#F59E0B',
  risk: '#E05260',
};

const TIER_LABELS: Record<RevenueParetoPoint['healthTier'], string> = {
  star: 'High-Margin & Clean AR',
  steady: 'Healthy Growth',
  watch: 'AR Watch',
  risk: 'Overdue >60d Risk',
};

interface CustomTreemapContentProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  name?: string;
  shortName?: string;
  bookedRevenue?: number;
  sharePct?: number;
  healthTier?: RevenueParetoPoint['healthTier'];
  customerId?: string;
  selectedCustomerFilter?: string | null;
  onSelectTile?: (customerId: string) => void;
}

const CustomerTreemapNode: React.FC<CustomTreemapContentProps> = (props) => {
  const {
    x = 0,
    y = 0,
    width = 0,
    height = 0,
    shortName,
    bookedRevenue,
    sharePct,
    healthTier = 'steady',
    customerId,
    selectedCustomerFilter,
    onSelectTile,
  } = props;

  if (width <= 6 || height <= 6 || !customerId) return null;

  const isSelected = selectedCustomerFilter === customerId;
  const isDimmed = Boolean(selectedCustomerFilter && !isSelected);
  const fill = TIER_COLORS[healthTier] || '#2563EB';

  return (
    <g
      onClick={() => onSelectTile?.(customerId)}
      style={{ cursor: 'pointer', opacity: isDimmed ? 0.42 : 1 }}
    >
      <rect
        x={x + 2}
        y={y + 2}
        width={Math.max(0, width - 4)}
        height={Math.max(0, height - 4)}
        rx={8}
        fill={fill}
        stroke={isSelected ? '#14243A' : '#FFFFFF'}
        strokeWidth={isSelected ? 2.5 : 1.5}
      />
      {width > 74 && height > 46 && (
        <>
          <text
            x={x + 10}
            y={y + 22}
            fill="#FFFFFF"
            fontSize={12}
            fontWeight={700}
            fontFamily="Manrope, sans-serif"
          >
            {shortName}
          </text>
          <text
            x={x + 10}
            y={y + 39}
            fill="#FFFFFF"
            fillOpacity={0.92}
            fontSize={11}
            fontWeight={600}
            fontFamily="JetBrains Mono, monospace"
          >
            {formatINRCompact(bookedRevenue || 0)} ({formatPercent(sharePct || 0, 0)})
          </text>
        </>
      )}
    </g>
  );
};

export const RevenueWorkspace: React.FC<RevenueWorkspaceProps> = ({
  snapshot,
  requestedTab,
  onAskAI,
  onBackHome,
  onExplain,
}) => {
  const [activeTab, setActiveTab] = useState<RevenueTab>('overview');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [txDrawerOpen, setTxDrawerOpen] = useState(false);

  // Interactive cross-chart filters
  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(null);
  const [selectedStageFilter, setSelectedStageFilter] = useState<DealStage | null>(null);
  const [selectedCustomerFilter, setSelectedCustomerFilter] = useState<string | null>(null);
  const [selectedOwnerFilter, setSelectedOwnerFilter] = useState<string | null>(null);
  const [categoryViewMode, setCategoryViewMode] = useState<'mix' | 'category'>('mix');
  const [expandedChart, setExpandedChart] = useState<ExpandedRevenueChartId>(null);

  const [custSort, setCustSort] = useState<{ field: CustSortField; dir: 'asc' | 'desc' }>({
    field: 'bookedRevenueExclGst',
    dir: 'desc',
  });
  const [ownerSort, setOwnerSort] = useState<{ field: OwnerSortField; dir: 'asc' | 'desc' }>({
    field: 'weightedPipelineValue',
    dir: 'desc',
  });

  useEffect(() => {
    if (requestedTab && REVENUE_TABS.some((t) => t.id === requestedTab)) {
      setActiveTab(requestedTab as RevenueTab);
    }
  }, [requestedTab]);

  // Reset cross-filters when company/FY changes
  useEffect(() => {
    setSelectedMonthKey(null);
    setSelectedStageFilter(null);
    setSelectedCustomerFilter(null);
    setSelectedOwnerFilter(null);
  }, [snapshot.company.id, snapshot.periodLabel]);

  const ra = snapshot.revenueAnalytics;
  const revKpi = snapshot.kpis.find((k) => k.id === 'revenue')!;
  const pipeKpi = snapshot.kpis.find((k) => k.id === 'pipeline')!;

  const openDeals = useMemo(
    () => snapshot.deals.filter((d) => d.stage !== 'Closed Won' && d.stage !== 'Closed Lost'),
    [snapshot.deals]
  );
  const delayedDeals = useMemo(() => openDeals.filter((d) => d.stalled), [openDeals]);

  // Waterfall data pre-calculated for Recharts
  const revWaterfallData = useMemo(
    () =>
      ra.decompositionWaterfall.map((s) => ({
        ...s,
        base: s.isTotal ? 0 : Math.max(0, Math.min(s.start, s.end)),
        bar: s.isTotal ? Math.max(0, s.value) : Math.abs(s.end - s.start),
      })),
    [ra.decompositionWaterfall]
  );

  // Filtered deals for Pipeline & Timeline
  const filteredTimelineDeals = useMemo(() => {
    return ra.dealTimeline.filter((d) => {
      if (selectedStageFilter && d.stage !== selectedStageFilter) return false;
      if (selectedOwnerFilter && d.owner !== selectedOwnerFilter) return false;
      return true;
    });
  }, [ra.dealTimeline, selectedStageFilter, selectedOwnerFilter]);

  // Filtered & sorted Customers
  const sortedCustomers = useMemo(() => {
    const mult = custSort.dir === 'asc' ? 1 : -1;
    return [...snapshot.customerPerformance]
      .filter((c) => !selectedCustomerFilter || c.customerId === selectedCustomerFilter)
      .sort((a, b) => {
        if (custSort.field === 'name') return a.name.localeCompare(b.name) * mult;
        return (a[custSort.field] - b[custSort.field]) * mult;
      });
  }, [snapshot.customerPerformance, custSort, selectedCustomerFilter]);

  // Filtered & sorted Owners
  const sortedOwners = useMemo(() => {
    const mult = ownerSort.dir === 'asc' ? 1 : -1;
    return [...snapshot.salesOwnerPerformance]
      .filter((o) => !selectedOwnerFilter || o.owner === selectedOwnerFilter)
      .sort((a, b) => {
        if (ownerSort.field === 'owner') return a.owner.localeCompare(b.owner) * mult;
        return (a[ownerSort.field] - b[ownerSort.field]) * mult;
      });
  }, [snapshot.salesOwnerPerformance, ownerSort, selectedOwnerFilter]);

  const ownerScopedDeals = useMemo(() => {
    return snapshot.deals.filter((d) => !selectedOwnerFilter || d.owner === selectedOwnerFilter);
  }, [snapshot.deals, selectedOwnerFilter]);

  const toggleCustSort = (field: CustSortField) => {
    setCustSort((p) =>
      p.field === field
        ? { field, dir: p.dir === 'asc' ? 'desc' : 'asc' }
        : { field, dir: field === 'name' ? 'asc' : 'desc' }
    );
  };

  const toggleOwnerSort = (field: OwnerSortField) => {
    setOwnerSort((p) =>
      p.field === field
        ? { field, dir: p.dir === 'asc' ? 'desc' : 'asc' }
        : { field, dir: field === 'owner' ? 'asc' : 'desc' }
    );
  };

  const sortIcon = (active: boolean, dir: 'asc' | 'desc') => {
    if (!active) return <ArrowUpDown className="w-3 h-3 opacity-50" />;
    return dir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-[#2563EB]" />
    ) : (
      <ArrowDown className="w-3 h-3 text-[#2563EB]" />
    );
  };

  const combinedTransactions: TransactionRow[] = useMemo(() => {
    const invs: TransactionRow[] = snapshot.invoices
      .filter((i) => (!selectedMonthKey || i.monthKey === selectedMonthKey) && (!selectedCustomerFilter || i.customerId === selectedCustomerFilter))
      .map((i) => ({
        id: i.invoiceId,
        date: i.issueDate,
        party: i.customerName,
        reference: `Taxable ${formatINRCompact(i.taxableAmount)}`,
        categoryOrLedger: 'Tally Sales (GST Excl.)',
        status: i.status,
        amount: i.taxableAmount,
        outstanding: i.outstandingAmount,
        overdueDays: i.overdueDays,
        source: 'TallyPrime',
        customerId: i.customerId,
      }));
    const deals: TransactionRow[] = snapshot.deals
      .filter((d) => (!selectedStageFilter || d.stage === selectedStageFilter) && (!selectedCustomerFilter || d.customerId === selectedCustomerFilter))
      .map((d) => ({
        id: d.dealId,
        date: d.expectedCloseDate,
        party: d.customerName,
        reference: `${d.stage} · ${d.probability}%`,
        categoryOrLedger: d.dealName,
        status: d.stalled ? 'Stalled' : d.stage,
        amount: d.amount,
        source: 'Zoho CRM',
        customerId: d.customerId,
      }));
    return [...invs, ...deals];
  }, [snapshot.invoices, snapshot.deals, selectedMonthKey, selectedCustomerFilter, selectedStageFilter]);

  const handleExportCsv = () => {
    if (activeTab === 'customers') {
      exportToCsv(
        `${snapshot.company.shortName}_customers_growth_pareto.csv`,
        [
          'Customer ID',
          'Customer Name',
          'Segment',
          'Owner',
          'Tally Booked Rev Excl GST (INR)',
          'Share %',
          'Gross Margin %',
          'Open AR (INR)',
          'Overdue AR (INR)',
          'Zoho Open Pipeline (INR)',
        ],
        ra.customerPareto.map((c) => [
          c.customerId,
          c.name,
          c.segment,
          c.owner,
          c.bookedRevenue,
          c.sharePct.toFixed(1),
          c.grossMarginPct.toFixed(1),
          c.outstandingAr,
          c.overdueAr,
          c.openPipeline,
        ])
      );
      return;
    }
    if (activeTab === 'pipeline') {
      exportToCsv(
        `${snapshot.company.shortName}_zoho_pipeline.csv`,
        ['Deal ID', 'Customer', 'Deal Name', 'Stage', 'Amount (INR)', 'Weighted (INR)', 'Prob %', 'Expected Close', 'Days in Stage', 'Stalled', 'Owner'],
        snapshot.deals.map((d) => [
          d.dealId,
          d.customerName,
          d.dealName,
          d.stage,
          d.amount,
          Math.round(d.amount * (d.probability / 100)),
          d.probability,
          d.expectedCloseDate,
          d.daysInStage,
          d.stalled ? 'Yes' : 'No',
          d.owner,
        ])
      );
      return;
    }
    if (activeTab === 'sales-performance') {
      exportToCsv(
        `${snapshot.company.shortName}_sales_owners.csv`,
        ['Owner', 'Closed Won (INR)', 'Open Pipeline (INR)', 'Weighted Pipeline (INR)', 'Win Rate %', 'Avg Cycle Days', 'Linked Overdue AR (INR)'],
        snapshot.salesOwnerPerformance.map((o) => [
          o.owner,
          o.closedWonValue,
          o.openPipelineValue,
          o.weightedPipelineValue,
          o.winRatePct.toFixed(1),
          o.avgCycleDays,
          o.linkedOverdueAr,
        ])
      );
      return;
    }
    exportToCsv(
      `${snapshot.company.shortName}_revenue_growth_overview.csv`,
      ['Month', 'Actual Revenue (INR)', 'Target Revenue (INR)', 'Attainment %', 'Repeat Revenue (INR)', 'New Expansion (INR)', 'Retention %'],
      ra.monthlyTargets.map((m, idx) => {
        const ret = ra.retentionAcquisitionSeries[idx];
        return [
          m.label,
          m.actual,
          m.target,
          m.attainmentPct.toFixed(1),
          ret?.repeatRevenue ?? 0,
          ret?.newExpansionRevenue ?? 0,
          ret?.retentionRatePct.toFixed(1) ?? '0',
        ];
      })
    );
  };

  const summaryFinding =
    snapshot.company.id === 'COMP-KPE'
      ? `Growth Intelligence: Booked TallyPrime revenue reached ${revKpi.formattedValue} (${formatSignedPercent(revKpi.deltaPct)} ${snapshot.comparisonLabel}), with ${ra.vitalFewCount} accounts driving ${formatPercent(ra.vitalFewSharePct)} of sales while ${formatINRCompact(snapshot.stalledPipelineValue)} in Zoho pipeline sits credit-stalled.`
      : `Growth Intelligence: Booked revenue reached ${revKpi.formattedValue} (${formatSignedPercent(revKpi.deltaPct)} ${snapshot.comparisonLabel}) led by ${formatPercent(ra.repeatSharePct)} repeat & SaaS/AMC mix, while ${formatINRCompact(snapshot.stalledPipelineValue)} of late-stage hospital pipeline awaits legal clearance.`;

  // Top & Bottom Insights
  const topMixGroup = ra.productServiceMix[0];
  const recurringGroup = ra.productServiceMix.find((g) => g.groupType === 'Service & Recurring AMC');
  const maxFunnelValue = Math.max(1, ...snapshot.pipelineStages.map((s) => s.totalValue));
  const selectedMonthRow = ra.monthlyTargets.find((m) => m.monthKey === selectedMonthKey);
  const selectedCustLabel = selectedCustomerFilter
    ? snapshot.customerPerformance.find((c) => c.customerId === selectedCustomerFilter)?.name
    : null;

  // Render reusable charts for both inline cards & fullscreen modal
  const renderWaterfallChart = (heightClass: string) => (
    <div className={`${heightClass} w-full`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={revWaterfallData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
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
            width={58}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const row = payload[0].payload;
              return (
                <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs min-w-[200px]">
                  <p className="font-semibold text-[#14243A] mb-1">{row.label}</p>
                  <p
                    className={`font-mono-num font-bold ${
                      row.isTotal
                        ? 'text-[#14243A]'
                        : row.value >= 0
                        ? 'text-[#059669]'
                        : 'text-[#E05260]'
                    }`}
                  >
                    {row.value > 0 && !row.isTotal ? '+' : ''}
                    {formatINRCompact(row.value)}
                  </p>
                  <p className="text-[11px] text-[#64748B] font-mono-num mt-0.5">
                    Running total: {formatINRCompact(row.end)}
                  </p>
                </div>
              );
            }}
          />
          <Bar dataKey="base" stackId="rwf" fill="transparent" isAnimationActive={false} />
          <Bar dataKey="bar" stackId="rwf" radius={[4, 4, 0, 0]} maxBarSize={48}>
            {revWaterfallData.map((entry) => (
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

  const renderRetentionChart = (heightClass: string) => (
    <div className={`${heightClass} w-full`}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          data={ra.retentionAcquisitionSeries}
          margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
          <YAxis
            yAxisId="left"
            tickFormatter={formatINRChartAxis}
            tick={{ fontSize: 11, fill: '#64748B' }}
            axisLine={false}
            tickLine={false}
            width={54}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            domain={[80, 100]}
            tickFormatter={(v) => `${v}%`}
            tick={{ fontSize: 11, fill: '#059669' }}
            axisLine={false}
            tickLine={false}
            width={42}
          />
          <Tooltip
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload;
              return (
                <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs space-y-1 min-w-[210px]">
                  <p className="font-semibold text-[#14243A]">{label}</p>
                  <p className="font-mono-num text-[#14243A]">
                    Repeat Base: {formatINRCompact(p.repeatRevenue)}
                  </p>
                  <p className="font-mono-num text-[#0891B2]">
                    New / Expansion: {formatINRCompact(p.newExpansionRevenue)}
                  </p>
                  <p className="font-mono-num font-semibold text-[#059669] pt-1 border-t border-[#E4E8EF]">
                    Retention Rate: {formatPercent(p.retentionRatePct)} ({p.activeAccounts} accts)
                  </p>
                </div>
              );
            }}
          />
          <Bar
            yAxisId="left"
            dataKey="repeatRevenue"
            stackId="ret"
            name="Repeat Business"
            fill="#14243A"
            radius={[0, 0, 0, 0]}
            maxBarSize={28}
          />
          <Bar
            yAxisId="left"
            dataKey="newExpansionRevenue"
            stackId="ret"
            name="New & Expansion"
            fill="#0891B2"
            radius={[4, 4, 0, 0]}
            maxBarSize={28}
          />
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="retentionRatePct"
            name="Retention Rate %"
            stroke="#059669"
            strokeWidth={2.25}
            dot={{ r: 2.5, fill: '#059669' }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );

  const renderParetoChart = (heightClass: string) => (
    <div className={`${heightClass} w-full`}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          data={ra.customerPareto}
          margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
          <XAxis
            dataKey="shortName"
            tick={{ fontSize: 11, fill: '#64748B' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            yAxisId="left"
            tickFormatter={formatINRChartAxis}
            tick={{ fontSize: 11, fill: '#64748B' }}
            axisLine={false}
            tickLine={false}
            width={54}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            domain={[0, 100]}
            tickFormatter={(v) => `${v}%`}
            tick={{ fontSize: 11, fill: '#14243A' }}
            axisLine={false}
            tickLine={false}
            width={42}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as RevenueParetoPoint;
              return (
                <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs space-y-1 min-w-[220px]">
                  <p className="font-semibold text-[#14243A]">{p.name}</p>
                  <p className="font-mono-num text-[#2563EB] font-bold">
                    Booked Rev: {formatINRCompact(p.bookedRevenue)} ({formatPercent(p.sharePct)})
                  </p>
                  <p className="font-mono-num text-[#14243A]">
                    Cumulative Share: {formatPercent(p.cumulativePct)}
                  </p>
                  <p className="font-mono-num text-[#64748B]">
                    Est. Gross Margin: {formatPercent(p.grossMarginPct)} · AR {formatINRCompact(p.outstandingAr)}
                  </p>
                </div>
              );
            }}
          />
          <ReferenceLine
            yAxisId="right"
            y={80}
            stroke="#F59E0B"
            strokeDasharray="4 4"
            label={{ value: '80% Cutoff', position: 'insideTopRight', fill: '#D97706', fontSize: 10 }}
          />
          <Bar
            yAxisId="left"
            dataKey="bookedRevenue"
            radius={[4, 4, 0, 0]}
            maxBarSize={44}
            onClick={(entry) => {
              const cid = (entry as unknown as RevenueParetoPoint)?.customerId;
              if (cid) {
                setSelectedCustomerFilter((prev) => (prev === cid ? null : cid));
              }
            }}
            style={{ cursor: 'pointer' }}
          >
            {ra.customerPareto.map((entry) => {
              const isSelected = selectedCustomerFilter === entry.customerId;
              const fill = isSelected
                ? '#14243A'
                : entry.isTop80
                ? '#2563EB'
                : '#CBD5E1';
              return (
                <Cell
                  key={entry.customerId}
                  fill={fill}
                  opacity={selectedCustomerFilter && !isSelected ? 0.45 : 1}
                />
              );
            })}
          </Bar>
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="cumulativePct"
            stroke="#14243A"
            strokeWidth={2.25}
            dot={{ r: 3.5, fill: '#14243A' }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );

  const renderScatterChart = (heightClass: string) => (
    <div className={`${heightClass} w-full`}>
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 14, right: 20, left: 4, bottom: 12 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" />
          <XAxis
            type="number"
            dataKey="bookedRevenue"
            name="Booked Revenue"
            tickFormatter={formatINRChartAxis}
            tick={{ fontSize: 11, fill: '#64748B' }}
            axisLine={{ stroke: '#E4E8EF' }}
            tickLine={false}
          />
          <YAxis
            type="number"
            dataKey="grossMarginPct"
            name="Gross Margin %"
            domain={['dataMin - 4', 'dataMax + 4']}
            tickFormatter={(v) => `${v}%`}
            tick={{ fontSize: 11, fill: '#64748B' }}
            axisLine={false}
            tickLine={false}
            width={48}
          />
          <ZAxis type="number" dataKey="outstandingAr" range={[120, 780]} name="Open AR" />
          <ReferenceLine
            x={ra.avgCustomerRevenue}
            stroke="#94A3B8"
            strokeDasharray="4 4"
            label={{ value: 'Avg Rev', position: 'top', fill: '#64748B', fontSize: 10 }}
          />
          <ReferenceLine
            y={ra.avgCustomerMarginPct}
            stroke="#94A3B8"
            strokeDasharray="4 4"
            label={{ value: 'Avg GM%', position: 'right', fill: '#64748B', fontSize: 10 }}
          />
          <Tooltip
            cursor={{ strokeDasharray: '3 3' }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as RevenueParetoPoint;
              return (
                <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs space-y-1 min-w-[230px]">
                  <p className="font-semibold text-[#14243A]">{p.name}</p>
                  <p className="text-[11px] text-[#64748B]">
                    {p.segment} · {TIER_LABELS[p.healthTier]}
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-1 font-mono-num">
                    <span>Revenue: {formatINRCompact(p.bookedRevenue)}</span>
                    <span className="font-semibold text-[#059669]">
                      GM: {formatPercent(p.grossMarginPct)}
                    </span>
                    <span>Open AR: {formatINRCompact(p.outstandingAr)}</span>
                    <span className={p.overdueAr > 0 ? 'text-[#E05260] font-semibold' : 'text-[#059669]'}>
                      Overdue: {formatINRCompact(p.overdueAr)}
                    </span>
                  </div>
                </div>
              );
            }}
          />
          <Scatter
            data={ra.customerPareto}
            onClick={(node) => {
              const p = node as unknown as RevenueParetoPoint;
              if (p?.customerId) {
                setSelectedCustomerFilter((prev) => (prev === p.customerId ? null : p.customerId));
              }
            }}
            style={{ cursor: 'pointer' }}
          >
            {ra.customerPareto.map((entry) => (
              <Cell
                key={entry.customerId}
                fill={TIER_COLORS[entry.healthTier]}
                fillOpacity={
                  selectedCustomerFilter && selectedCustomerFilter !== entry.customerId ? 0.3 : 0.85
                }
                stroke={selectedCustomerFilter === entry.customerId ? '#14243A' : '#FFFFFF'}
                strokeWidth={selectedCustomerFilter === entry.customerId ? 2.5 : 1.5}
              />
            ))}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );

  const renderTreemapChart = (heightClass: string) => (
    <div className={`${heightClass} w-full`}>
      <ResponsiveContainer width="100%" height="100%">
        <Treemap
          data={ra.customerPareto.map((c) => ({
            ...c,
            size: Math.max(100000, c.bookedRevenue),
          }))}
          dataKey="size"
          aspectRatio={4 / 3}
          stroke="#FFFFFF"
          content={
            <CustomerTreemapNode
              selectedCustomerFilter={selectedCustomerFilter}
              onSelectTile={(cid) =>
                setSelectedCustomerFilter((prev) => (prev === cid ? null : cid))
              }
            />
          }
        >
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as RevenueParetoPoint;
              return (
                <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs space-y-1 min-w-[220px]">
                  <p className="font-semibold text-[#14243A]">{p.name}</p>
                  <p className="font-mono-num text-[#2563EB] font-bold">
                    Booked: {formatINRCompact(p.bookedRevenue)} ({formatPercent(p.sharePct)})
                  </p>
                  <p className="font-mono-num text-[#64748B]">
                    GM: {formatPercent(p.grossMarginPct)} · Open AR: {formatINRCompact(p.outstandingAr)}
                  </p>
                  <p className="text-[11px] text-[#64748B]">Click tile to filter table below</p>
                </div>
              );
            }}
          />
        </Treemap>
      </ResponsiveContainer>
    </div>
  );

  return (
    <div className="space-y-5">
      <WorkspaceHeader
        title="Revenue · Growth Intelligence"
        sourceLabel={`TallyPrime Sales Ledger + Zoho CRM (${snapshot.company.zohoOrgId}) · ${snapshot.periodLabel}`}
        summaryFinding={summaryFinding}
        tabs={REVENUE_TABS}
        activeTab={activeTab}
        onSelectTab={(id) => setActiveTab(id as RevenueTab)}
        onExportCsv={handleExportCsv}
        onAskAI={() =>
          onAskAI(
            `Analyze revenue decomposition, customer 80/20 concentration, target attainment, and pipeline closure velocity for ${snapshot.company.shortName}.`
          )
        }
        onBackHome={onBackHome}
      />

      {/* DISTINCT ASYMMETRIC GROWTH PULSE STRIP (Deliberately different from Cash Flow's Treasury Runway Bar) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 card-surface p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[11px] text-[#64748B]">
                TallyPrime Actuals · GST-Exclusive Booked Revenue
              </span>
              <div className="flex items-baseline gap-2.5 mt-1">
                <p className="text-2xl sm:text-[26px] font-bold tracking-tight text-[#14243A] font-mono-num">
                  {revKpi.formattedValue}
                </p>
                <span
                  className={`text-xs font-mono-num font-semibold ${
                    revKpi.sentiment === 'positive' ? 'text-[#059669]' : 'text-[#E05260]'
                  }`}
                >
                  {revKpi.deltaLabel}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onExplain(analyticsEngine.explainKpi(revKpi, snapshot))}
              className="text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] shrink-0 cursor-pointer"
            >
              Explain
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-[#64748B]">
              <span>Budget Target Attainment ({ra.monthsOnTarget}/{ra.monthlyTargets.length} mo on plan)</span>
              <span className="font-mono-num font-semibold text-[#14243A]">
                {formatPercent(ra.targetAttainmentPct)}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#F1F5F9] overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  ra.targetAttainmentPct >= 98 ? 'bg-[#059669]' : 'bg-[#2563EB]'
                }`}
                style={{ width: `${Math.min(100, ra.targetAttainmentPct)}%` }}
              />
            </div>
          </div>

          <div className="pt-2.5 border-t border-[#E4E8EF] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
            <span>Booked invoices kept strictly separate from Zoho pipeline</span>
            <button
              type="button"
              onClick={() => setTxDrawerOpen(true)}
              className="font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
            >
              Inspect {snapshot.invoices.length} Invoices
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 card-surface grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E4E8EF]">
          <div className="p-4 flex flex-col justify-between gap-1.5">
            <span className="text-[11px] text-[#64748B]">Zoho Weighted Pipeline</span>
            <p className="text-lg font-bold font-mono-num text-[#2563EB]">
              {formatINRCompact(snapshot.weightedOpenPipeline)}
            </p>
            <div className="text-[11px] text-[#64748B] space-y-0.5">
              <span className="block font-mono-num">
                {formatINRCompact(snapshot.totalOpenPipeline)} gross ({openDeals.length} deals)
              </span>
              <span className="block text-[#D97706] font-medium font-mono-num">
                {formatINRCompact(snapshot.stalledPipelineValue)} stalled
              </span>
            </div>
          </div>

          <div className="p-4 flex flex-col justify-between gap-1.5">
            <span className="text-[11px] text-[#64748B]">80/20 Concentration</span>
            <p className="text-lg font-bold font-mono-num text-[#14243A]">
              {ra.vitalFewCount} of {ra.customerPareto.length} accts
            </p>
            <div className="text-[11px] text-[#64748B] space-y-0.5">
              <span className="block font-mono-num">
                Generate {formatPercent(ra.vitalFewSharePct)} of revenue
              </span>
              <span className="block text-[#64748B]">
                Top: {ra.customerPareto[0]?.shortName || '—'}
              </span>
            </div>
          </div>

          <div className="p-4 flex flex-col justify-between gap-1.5">
            <span className="text-[11px] text-[#64748B]">Closed Won &amp; Win Rate</span>
            <p className="text-lg font-bold font-mono-num text-[#059669]">
              {formatINRCompact(snapshot.closedWonValue)}
            </p>
            <div className="text-[11px] text-[#64748B] space-y-0.5">
              <span className="block font-mono-num">
                {formatPercent(snapshot.overallWinRatePct)} historical win rate
              </span>
              <span className="block">CRM converted bookings</span>
            </div>
          </div>

          <div className="p-4 flex flex-col justify-between gap-1.5">
            <span className="text-[11px] text-[#64748B]">Repeat &amp; Recurring Mix</span>
            <p className="text-lg font-bold font-mono-num text-[#14243A]">
              {formatPercent(ra.repeatSharePct)}
            </p>
            <div className="text-[11px] text-[#64748B] space-y-0.5">
              <span className="block font-mono-num text-[#059669] font-medium">
                {formatPercent(ra.avgRetentionRatePct)} account retention
              </span>
              <span className="block font-mono-num">
                {formatPercent(recurringGroup?.grossMarginPct || 0)} AMC GM
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 1. REVENUE OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* Dominant Growth Bridge + Monthly Bullet Targets */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <AnalyticalChartCard
              className="lg:col-span-7"
              title="Revenue Decomposition Waterfall (Category Growth Bridge)"
              sourceMeta="TallyPrime Sales Ledger"
              comparisonTag={snapshot.comparisonLabel}
              finding={ra.decompositionFinding}
              recommendedAction={`Protect margin expansion in ${recurringGroup?.groupType || 'Service & AMC'} while accelerating Q1 conversion on top pipeline deals.`}
              findingTone={revKpi.deltaPct >= 0 ? 'positive' : 'warning'}
              onExplain={() => onExplain(analyticsEngine.explainChart('rev-waterfall', snapshot))}
              onDrillDown={() => setTxDrawerOpen(true)}
              drillDownLabel="Invoices"
              onExpand={() => setExpandedChart('rev-waterfall')}
              footer={
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#14243A]" /> Baseline &amp; Total
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#059669]" /> Category Expansion
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#E05260]" /> Category Contraction
                    </span>
                  </div>
                  <span className="font-mono-num text-[#059669] font-medium">
                    100% tied to P&amp;L Revenue
                  </span>
                </div>
              }
            >
              {renderWaterfallChart('h-72')}
            </AnalyticalChartCard>

            {/* Monthly Sales Target vs Actual Bullet Charts */}
            <AnalyticalChartCard
              className="lg:col-span-5"
              title="Monthly Sales Target vs Actual (Bullet Charts)"
              sourceMeta="TallyPrime Monthly Sales vs Approved Budget"
              comparisonTag={`${ra.monthsOnTarget}/${ra.monthlyTargets.length} mo achieved`}
              finding={
                selectedMonthRow
                  ? `${selectedMonthRow.label}: Booked ${formatINRCompact(selectedMonthRow.actual)} against ${formatINRCompact(selectedMonthRow.target)} target (${formatSignedPercent(selectedMonthRow.variancePct)} variance).`
                  : `Cumulative target attainment stands at ${formatPercent(ra.targetAttainmentPct)} across ${ra.monthlyTargets.length} months, with ${ra.monthsOnTarget} months exceeding plan.`
              }
              recommendedAction={
                selectedMonthKey
                  ? 'Click the active month chip or Inspect Invoices to view month-specific vouchers.'
                  : 'Click any monthly bullet bar to inspect month-level vouchers and budget gap.'
              }
              findingTone={ra.targetAttainmentPct >= 98 ? 'positive' : 'warning'}
              activeFilterLabel={selectedMonthRow ? `Month: ${selectedMonthRow.label}` : null}
              onClearFilter={() => setSelectedMonthKey(null)}
              onExplain={() => onExplain(analyticsEngine.explainChart('rev-bullet', snapshot))}
              onExpand={() => setExpandedChart('rev-bullet')}
              footer={
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#2563EB]" /> Actual
                    <span className="w-0.5 h-3 bg-[#14243A] ml-2" /> Target Marker
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#CBD5E1] ml-2" /> Prior FY
                  </span>
                  <span className="font-mono-num">Scale: ₹0 – {formatINRCompact(Math.max(...ra.monthlyTargets.map((m) => Math.max(m.actual, m.target) * 1.1)))}</span>
                </div>
              }
            >
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {(() => {
                  const maxScale = Math.max(
                    1,
                    ...ra.monthlyTargets.map((m) => Math.max(m.actual, m.target, m.priorYear) * 1.12)
                  );
                  return ra.monthlyTargets.slice(-8).map((m) => {
                    const actualPct = Math.min(100, (m.actual / maxScale) * 100);
                    const targetPct = Math.min(100, (m.target / maxScale) * 100);
                    const priorPct = Math.min(100, (m.priorYear / maxScale) * 100);
                    const isSelected = selectedMonthKey === m.monthKey;
                    const beatTarget = m.actual >= m.target;
                    return (
                      <button
                        key={m.monthKey}
                        type="button"
                        onClick={() =>
                          setSelectedMonthKey((prev) => (prev === m.monthKey ? null : m.monthKey))
                        }
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#EFF6FF] ring-1 ring-[#2563EB]'
                            : 'hover:bg-[#F5F7FA]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-medium text-[#14243A] w-16 shrink-0">{m.label}</span>
                          <div className="flex items-center gap-2 font-mono-num text-[11px]">
                            <span className="font-semibold text-[#14243A]">
                              {formatINRCompact(m.actual)}
                            </span>
                            <span className="text-[#64748B]">/ {formatINRCompact(m.target)}</span>
                            <span
                              className={`font-semibold w-14 text-right ${
                                beatTarget ? 'text-[#059669]' : 'text-[#E05260]'
                              }`}
                            >
                              {formatSignedPercent(m.variancePct)}
                            </span>
                          </div>
                        </div>
                        <div className="relative h-3.5 w-full rounded bg-[#F1F5F9] overflow-hidden">
                          {/* Qualitative 85% / 100% bands */}
                          <div
                            className="absolute inset-y-0 left-0 bg-[#E2E8F0]/70"
                            style={{ width: `${Math.min(100, targetPct * 0.85)}%` }}
                          />
                          {/* Prior year reference bar */}
                          <div
                            className="absolute top-0.5 bottom-0.5 left-0 bg-[#CBD5E1] rounded-r-xs opacity-60"
                            style={{ width: `${priorPct}%` }}
                          />
                          {/* Actual value bar */}
                          <div
                            className={`absolute top-1 bottom-1 left-0 rounded-r-xs transition-all ${
                              beatTarget ? 'bg-[#059669]' : 'bg-[#2563EB]'
                            }`}
                            style={{ width: `${actualPct}%` }}
                          />
                          {/* Crisp Target Tick */}
                          <div
                            className="absolute inset-y-0 w-[2.5px] bg-[#14243A]"
                            style={{ left: `calc(${targetPct}% - 1px)` }}
                            title={`Target: ${formatINRCompact(m.target)}`}
                          />
                        </div>
                      </button>
                    );
                  });
                })()}
              </div>
            </AnalyticalChartCard>
          </div>

          {/* Second Row: Product/Service Category Mix + Customer Retention & Repeat Business */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <AnalyticalChartCard
              className="lg:col-span-6"
              title="Revenue Contribution by Product, Service & Business Category"
              sourceMeta="TallyPrime Category Cost Centers"
              comparisonTag={categoryViewMode === 'mix' ? 'Business Model Mix' : 'Category Breakdown'}
              finding={`${topMixGroup?.groupType || 'Product & Systems'} accounts for ${formatPercent(topMixGroup?.sharePct || 0)} of revenue at ${formatPercent(topMixGroup?.grossMarginPct || 0)} gross margin, whereas ${recurringGroup?.groupType || 'Service & AMC'} yields ${formatPercent(recurringGroup?.grossMarginPct || 0)} GM.`}
              recommendedAction="Shift commercial incentives toward recurring AMC/SaaS bundles to expand blended gross margin."
              findingTone="neutral"
              rightHeaderExtra={
                <SegmentedTabGroup
                  items={[
                    { id: 'mix', label: 'Product vs Service' },
                    { id: 'category', label: 'Categories' },
                  ]}
                  activeId={categoryViewMode}
                  onChange={(id) => setCategoryViewMode(id as 'mix' | 'category')}
                  ariaLabel="Toggle category view mode"
                />
              }
              onExplain={() => onExplain(analyticsEngine.explainChart('category', snapshot))}
              onExpand={() => setExpandedChart('rev-category')}
            >
              {categoryViewMode === 'mix' ? (
                <div className="space-y-4">
                  <div className="h-5 w-full rounded-lg overflow-hidden flex bg-[#F1F5F9]">
                    {ra.productServiceMix.map((g, idx) => {
                      const colors = ['#14243A', '#059669', '#0891B2'];
                      return (
                        <div
                          key={g.groupType}
                          style={{ width: `${g.sharePct}%`, backgroundColor: colors[idx % colors.length] }}
                          className="h-full transition-all"
                          title={`${g.groupType}: ${formatINRCompact(g.revenue)} (${formatPercent(g.sharePct)})`}
                        />
                      );
                    })}
                  </div>
                  <div className="divide-y divide-[#E4E8EF]">
                    {ra.productServiceMix.map((g, idx) => {
                      const dotColors = ['bg-[#14243A]', 'bg-[#059669]', 'bg-[#0891B2]'];
                      return (
                        <div key={g.groupType} className="py-3 flex items-center justify-between gap-3 text-xs">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className={`w-2.5 h-2.5 rounded-xs ${dotColors[idx % dotColors.length]}`} />
                              <span className="font-semibold text-[#14243A]">{g.groupType}</span>
                            </div>
                            <span className="text-[11px] text-[#64748B] ml-4.5 block">
                              {g.categoryCount} active product/service line(s) · GP {formatINRCompact(g.grossProfit)}
                            </span>
                          </div>
                          <div className="text-right font-mono-num shrink-0">
                            <p className="font-bold text-[#14243A]">
                              {formatINRCompact(g.revenue)} · {formatPercent(g.sharePct, 0)}
                            </p>
                            <p className="text-[11px] font-semibold text-[#059669]">
                              {formatPercent(g.grossMarginPct)} Gross Margin
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={snapshot.categoryContributions}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" horizontal={false} />
                      <XAxis type="number" tickFormatter={formatINRChartAxis} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                      <YAxis
                        type="category"
                        dataKey="categoryName"
                        width={145}
                        tick={{ fontSize: 11, fill: '#14243A' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const c = payload[0].payload;
                          return (
                            <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs space-y-1">
                              <p className="font-semibold text-[#14243A]">{c.categoryName}</p>
                              <p className="font-mono-num text-[#2563EB] font-bold">
                                Revenue: {formatINRCompact(c.revenue)} ({formatPercent(c.sharePct)})
                              </p>
                              <p className="font-mono-num text-[#059669]">
                                GM: {formatPercent(c.grossMarginPct)} ({formatSignedBps(c.marginDeltaBps)})
                              </p>
                            </div>
                          );
                        }}
                      />
                      <Bar dataKey="revenue" fill="#2563EB" radius={[0, 4, 4, 0]} maxBarSize={24} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </AnalyticalChartCard>

            <AnalyticalChartCard
              className="lg:col-span-6"
              title="Customer Acquisition, Retention & Repeat Business Trends"
              sourceMeta="TallyPrime Repeat Accounts + New Expansion Orders"
              comparisonTag={`${formatPercent(ra.avgRetentionRatePct)} avg retention`}
              finding={`Repeat account orders and recurring contracts generate ${formatPercent(ra.repeatSharePct)} of total booked revenue, maintaining an average ${formatPercent(ra.avgRetentionRatePct)} account retention rate.`}
              recommendedAction="Protect renewal velocity on accounts with overdue balances so credit holds do not disrupt repeat orders."
              findingTone="positive"
              onExplain={() => onExplain(analyticsEngine.explainChart('rev-retention', snapshot))}
              onExpand={() => setExpandedChart('rev-retention')}
              footer={
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#14243A]" /> Repeat Business
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#0891B2]" /> New &amp; Expansion
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-0.5 bg-[#059669]" /> Retention Rate %
                  </span>
                </div>
              }
            >
              {renderRetentionChart('h-60')}
            </AnalyticalChartCard>
          </div>
        </div>
      )}

      {/* 2. SALES PIPELINE TAB */}
      {activeTab === 'pipeline' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Interactive Sales Conversion Funnel */}
            <AnalyticalChartCard
              className="lg:col-span-7"
              title="Interactive Sales Conversion Funnel (Stage Value & Drop-Off)"
              sourceMeta="Zoho CRM Active & Closed Won Opportunities"
              comparisonTag={`${formatPercent(snapshot.overallWinRatePct)} win rate`}
              finding={`${formatINRCompact(snapshot.totalOpenPipeline)} gross open pipeline weights down to ${formatINRCompact(snapshot.weightedOpenPipeline)}, with ${delayedDeals.length} stalled deal(s) holding ${formatINRCompact(snapshot.stalledPipelineValue)} in late stages.`}
              recommendedAction="Click any funnel stage bar to filter the Deal Closure Timeline and isolate stuck deals."
              findingTone={snapshot.stalledPipelineValue > snapshot.totalOpenPipeline * 0.25 ? 'warning' : 'positive'}
              activeFilterLabel={selectedStageFilter ? `Stage: ${selectedStageFilter}` : null}
              onClearFilter={() => setSelectedStageFilter(null)}
              onExplain={() => onExplain(analyticsEngine.explainKpi(pipeKpi, snapshot))}
              onExpand={() => setExpandedChart('rev-funnel')}
            >
              <div className="space-y-3">
                {snapshot.pipelineStages.map((stage, idx) => {
                  const widthPct = Math.max(18, (stage.totalValue / maxFunnelValue) * 100);
                  const weightedWidthPct = Math.max(8, (stage.weightedValue / maxFunnelValue) * 100);
                  const isSelected = selectedStageFilter === stage.stage;
                  const stageColors = ['#64748B', '#0891B2', '#2563EB', '#1D4ED8', '#059669'];
                  const barColor = stageColors[idx % stageColors.length];

                  return (
                    <button
                      key={stage.stage}
                      type="button"
                      onClick={() =>
                        setSelectedStageFilter((prev) => (prev === stage.stage ? null : stage.stage))
                      }
                      className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#EFF6FF] border-[#2563EB]'
                          : 'bg-white border-[#E4E8EF] hover:bg-[#F5F7FA]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-semibold text-[#14243A]">{stage.stage}</span>
                          <span className="text-[11px] font-mono-num text-[#64748B]">
                            {stage.dealCount} deal{stage.dealCount === 1 ? '' : 's'} · Avg {stage.avgDaysInStage}d
                          </span>
                          {stage.stalledCount > 0 && (
                            <span className="text-[11px] font-semibold text-[#D97706]">
                              {stage.stalledCount} stalled
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 font-mono-num shrink-0">
                          <span className="text-[#64748B]">
                            Gross {formatINRCompact(stage.totalValue)}
                          </span>
                          <span className="font-bold text-[#14243A]">
                            Wtd {formatINRCompact(stage.weightedValue)}
                          </span>
                          {idx < snapshot.pipelineStages.length - 1 && (
                            <span className="inline-flex items-center gap-0.5 text-[11px] text-[#059669] font-semibold">
                              <ArrowRight className="w-3 h-3" />
                              {stage.conversionToNextPct}%
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="relative h-5 w-full rounded-md bg-[#F1F5F9] overflow-hidden flex items-center">
                        <div
                          className="h-full rounded-md opacity-30 transition-all"
                          style={{ width: `${widthPct}%`, backgroundColor: barColor }}
                        />
                        <div
                          className="absolute inset-y-0 left-0 rounded-md transition-all"
                          style={{ width: `${weightedWidthPct}%`, backgroundColor: barColor }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </AnalyticalChartCard>

            {/* Deal Closure Timeline */}
            <AnalyticalChartCard
              className="lg:col-span-5"
              title="Deal Closure Timeline & Delayed Opportunities"
              sourceMeta="Zoho CRM Expected Close Horizon"
              comparisonTag={`${filteredTimelineDeals.length} deal(s)`}
              finding={`${delayedDeals.length} opportunities worth ${formatINRCompact(snapshot.stalledPipelineValue)} are delayed/stalled, creating near-term bookings slippage risk unless credit or legal blockers clear.`}
              recommendedAction="Click any deal row to open the unified Customer 360 drawer and resolve credit or legal holds."
              findingTone={delayedDeals.length > 0 ? 'warning' : 'positive'}
              activeFilterLabel={selectedStageFilter ? `Filtered: ${selectedStageFilter}` : null}
              onClearFilter={() => setSelectedStageFilter(null)}
              onDrillDown={() => setTxDrawerOpen(true)}
              drillDownLabel="All Deals"
            >
              <div className="space-y-2.5 max-h-[370px] overflow-y-auto pr-1">
                {filteredTimelineDeals.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[#64748B]">
                    No opportunities match the active stage filter.
                  </div>
                ) : (
                  filteredTimelineDeals.map((d) => {
                    const isDelayed = d.stalled || d.timelineBucket === 'Delayed / Overdue';
                    const isWon = d.stage === 'Closed Won';
                    return (
                      <button
                        key={d.dealId}
                        type="button"
                        onClick={() => setSelectedCustomerId(d.customerId)}
                        className="w-full text-left p-3 rounded-xl border border-[#E4E8EF] hover:bg-[#F5F7FA] transition-colors space-y-1.5 cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <span className="font-semibold text-[#14243A] block truncate">
                              {d.dealName}
                            </span>
                            <span className="text-[11px] text-[#64748B] block truncate">
                              {d.customerName} · {d.owner}
                            </span>
                          </div>
                          <div className="text-right font-mono-num shrink-0">
                            <span
                              className={`font-bold block ${
                                isWon
                                  ? 'text-[#059669]'
                                  : isDelayed
                                  ? 'text-[#D97706]'
                                  : 'text-[#2563EB]'
                              }`}
                            >
                              {formatINRCompact(d.amount)}
                            </span>
                            <span className="text-[11px] text-[#64748B]">{d.probability}% prob</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1 border-t border-[#E4E8EF]/70">
                          <span className="inline-flex items-center gap-1 font-mono-num text-[#64748B]">
                            <CalendarClock className="w-3 h-3" />
                            Close {d.expectedCloseDate} · {d.timelineBucket}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              isWon
                                ? 'text-[#059669]'
                                : isDelayed
                                ? 'text-[#E05260]'
                                : 'text-[#2563EB]'
                            }`}
                          >
                            {isWon ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : isDelayed ? (
                              <AlertTriangle className="w-3 h-3" />
                            ) : null}
                            {d.stage} ({d.daysInStage}d)
                          </span>
                        </div>

                        {d.stallReason && (
                          <p className="text-[11px] text-[#E05260] leading-snug">
                            Blocker: {d.stallReason}
                          </p>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </AnalyticalChartCard>
          </div>
        </div>
      )}

      {/* 3. CUSTOMERS TAB */}
      {activeTab === 'customers' && (
        <div className="space-y-5">
          {selectedCustLabel && (
            <div className="card-surface px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-[#14243A]">
                <Filter className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>
                  Filtered to customer: <strong className="font-semibold">{selectedCustLabel}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomerFilter(null)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Customer Filter</span>
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Customer Revenue Treemap */}
            <AnalyticalChartCard
              className="lg:col-span-6"
              title="Customer Revenue Concentration Treemap"
              sourceMeta="TallyPrime Customer Taxable Sales"
              comparisonTag={`${ra.customerPareto.length} active accounts`}
              finding={`Top account ${ra.customerPareto[0]?.shortName || ''} contributes ${formatPercent(ra.customerPareto[0]?.sharePct || 0)} (${formatINRCompact(ra.customerPareto[0]?.bookedRevenue || 0)}), while color coding flags accounts carrying >60d overdue receivables.`}
              recommendedAction="Click any customer tile to filter the customer table, or click a table row for full Customer 360."
              activeFilterLabel={selectedCustLabel ? ra.customerPareto.find((c) => c.customerId === selectedCustomerFilter)?.shortName : null}
              onClearFilter={() => setSelectedCustomerFilter(null)}
              onExplain={() => onExplain(analyticsEngine.explainChart('rev-pareto', snapshot))}
              onExpand={() => setExpandedChart('rev-treemap')}
              footer={
                <div className="flex flex-wrap items-center gap-4 text-[11px]">
                  {(Object.keys(TIER_COLORS) as RevenueParetoPoint['healthTier'][]).map((tier) => (
                    <span key={tier} className="inline-flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-xs"
                        style={{ backgroundColor: TIER_COLORS[tier] }}
                      />
                      {TIER_LABELS[tier]}
                    </span>
                  ))}
                </div>
              }
            >
              {renderTreemapChart('h-64')}
            </AnalyticalChartCard>

            {/* Pareto 80/20 Chart */}
            <AnalyticalChartCard
              className="lg:col-span-6"
              title="80/20 Customer Pareto Analysis"
              sourceMeta="TallyPrime Cumulative Revenue Share"
              comparisonTag={`Vital ${ra.vitalFewCount} = ${formatPercent(ra.vitalFewSharePct)}`}
              finding={`${ra.vitalFewCount} of ${ra.customerPareto.length} customers generate ${formatPercent(ra.vitalFewSharePct)} of booked revenue, creating high key-account dependency.`}
              recommendedAction="Prioritize multi-year AMC renewals and expansion deals on mid-tier accounts to diversify concentration."
              findingTone={ra.vitalFewSharePct >= 78 ? 'warning' : 'neutral'}
              activeFilterLabel={selectedCustLabel ? ra.customerPareto.find((c) => c.customerId === selectedCustomerFilter)?.shortName : null}
              onClearFilter={() => setSelectedCustomerFilter(null)}
              onExplain={() => onExplain(analyticsEngine.explainChart('rev-pareto', snapshot))}
              onExpand={() => setExpandedChart('rev-pareto')}
            >
              {renderParetoChart('h-64')}
            </AnalyticalChartCard>
          </div>

          {/* Customer Profitability Scatter Plot */}
          <AnalyticalChartCard
            title="Customer Profitability vs Revenue & Receivables Exposure (Bubble = Open AR)"
            sourceMeta="TallyPrime Debtors + Category Gross Margin"
            comparisonTag={`Avg GM ${formatPercent(ra.avgCustomerMarginPct)}`}
            finding={`Accounts average ${formatINRCompact(ra.avgCustomerRevenue)} revenue at ${formatPercent(ra.avgCustomerMarginPct)} gross margin; large red/amber bubbles indicate high AR exposure weighing on cash realization.`}
            recommendedAction="Click any customer bubble to filter and open Customer 360 for margin & credit terms negotiation."
            activeFilterLabel={selectedCustLabel ? ra.customerPareto.find((c) => c.customerId === selectedCustomerFilter)?.shortName : null}
            onClearFilter={() => setSelectedCustomerFilter(null)}
            onExplain={() => onExplain(analyticsEngine.explainChart('rev-scatter', snapshot))}
            onExpand={() => setExpandedChart('rev-scatter')}
            footer={
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span>X-Axis: Booked Revenue (INR) · Y-Axis: Estimated Gross Margin % · Bubble Size: Total Open AR</span>
                <span className="font-mono-num">
                  Avg Benchmark: {formatINRCompact(ra.avgCustomerRevenue)} / {formatPercent(ra.avgCustomerMarginPct)} GM
                </span>
              </div>
            }
          >
            {renderScatterChart('h-72')}
          </AnalyticalChartCard>

          {/* Unified Customer Table */}
          <div className="card-surface overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E4E8EF] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[15px] font-semibold text-[#14243A]">
                  Unified Customer Ledger &amp; CRM Table ({sortedCustomers.length})
                </h3>
                <p className="text-xs text-[#64748B]">
                  Click any customer row to open the Unified Customer 360 Drawer
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#F5F7FA] border-b border-[#E4E8EF] text-[#64748B]">
                    <th className="py-2.5 px-5 font-semibold">
                      <button type="button" onClick={() => toggleCustSort('name')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer">
                        <span>Customer (Shared ID)</span>
                        {sortIcon(custSort.field === 'name', custSort.dir)}
                      </button>
                    </th>
                    <th className="py-2.5 px-3 font-semibold">Owner</th>
                    <th className="py-2.5 px-4 font-semibold text-right">
                      <button type="button" onClick={() => toggleCustSort('bookedRevenueExclGst')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer ml-auto">
                        <span>Booked Rev (Tally)</span>
                        {sortIcon(custSort.field === 'bookedRevenueExclGst', custSort.dir)}
                      </button>
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right">Est. GM %</th>
                    <th className="py-2.5 px-4 font-semibold text-right">
                      <button type="button" onClick={() => toggleCustSort('outstandingAr')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer ml-auto">
                        <span>Open AR</span>
                        {sortIcon(custSort.field === 'outstandingAr', custSort.dir)}
                      </button>
                    </th>
                    <th className="py-2.5 px-4 font-semibold text-right">
                      <button type="button" onClick={() => toggleCustSort('overdueAr')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer ml-auto">
                        <span>Overdue AR</span>
                        {sortIcon(custSort.field === 'overdueAr', custSort.dir)}
                      </button>
                    </th>
                    <th className="py-2.5 px-5 font-semibold text-right">
                      <button type="button" onClick={() => toggleCustSort('openPipelineValue')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer ml-auto">
                        <span>Open Pipeline (Zoho)</span>
                        {sortIcon(custSort.field === 'openPipelineValue', custSort.dir)}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E8EF]">
                  {sortedCustomers.map((c) => {
                    const paretoMeta = ra.customerPareto.find((p) => p.customerId === c.customerId);
                    return (
                      <tr
                        key={c.customerId}
                        onClick={() => setSelectedCustomerId(c.customerId)}
                        className="hover:bg-[#F5F7FA] cursor-pointer"
                      >
                        <td className="py-3 px-5">
                          <span className="font-semibold text-[#14243A] block">{c.name}</span>
                          <span className="text-[11px] font-mono-num text-[#64748B]">
                            {c.customerId} · {c.segment} · {c.city}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-[#64748B]">{c.owner}</td>
                        <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#14243A]">
                          {formatINRCompact(c.bookedRevenueExclGst)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono-num text-[#059669] font-medium">
                          {formatPercent(paretoMeta?.grossMarginPct || 0)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num text-[#14243A]">
                          {formatINRCompact(c.outstandingAr)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono-num font-semibold ${
                            c.overdueAr > 0 ? 'text-[#E05260]' : 'text-[#059669]'
                          }`}
                        >
                          {c.overdueAr > 0 ? `${formatINRCompact(c.overdueAr)} (${c.maxOverdueDays}d)` : '₹0'}
                        </td>
                        <td className="py-3 px-5 text-right font-mono-num font-semibold text-[#2563EB]">
                          {formatINRCompact(c.openPipelineValue)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. SALES PERFORMANCE TAB */}
      {activeTab === 'sales-performance' && (
        <div className="space-y-5">
          {/* Sales Owner Performance Heatmap by Month */}
          <AnalyticalChartCard
            title="Sales Owner Monthly Commercial Performance Heatmap"
            sourceMeta="TallyPrime Owner Portfolio Invoices + Zoho CRM Bookings"
            comparisonTag={`Last ${ra.heatmapMonths.length} active months`}
            finding={`${ra.ownerMonthlyHeatmap[0]?.owner || 'Lead AE'} generated ${formatINRCompact(ra.ownerMonthlyHeatmap[0]?.totalCommercial || 0)} in combined bookings & invoiced velocity, while ${snapshot.salesOwnerPerformance.reduce((s, o) => s + o.stalledDealCount, 0)} deal(s) remain stalled across owner portfolios.`}
            recommendedAction="Click any owner row or heatmap cell to filter the scorecard and inspect owner deals below."
            activeFilterLabel={selectedOwnerFilter ? `Owner: ${selectedOwnerFilter}` : null}
            onClearFilter={() => setSelectedOwnerFilter(null)}
            onExplain={() => onExplain(analyticsEngine.explainKpi(pipeKpi, snapshot))}
            onExpand={() => setExpandedChart('rev-heatmap')}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="text-[#64748B] border-b border-[#E4E8EF]">
                    <th className="py-2 pr-4 text-left font-semibold min-w-[160px]">Sales Owner</th>
                    {ra.heatmapMonths.map((hm) => (
                      <th key={hm.monthKey} className="py-2 px-2 text-center font-semibold min-w-[92px]">
                        {hm.label}
                      </th>
                    ))}
                    <th className="py-2 pl-4 text-right font-semibold min-w-[100px]">Total Velocity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E8EF]">
                  {ra.ownerMonthlyHeatmap.map((row) => {
                    const isSelectedOwner = selectedOwnerFilter === row.owner;
                    return (
                      <tr
                        key={row.owner}
                        className={isSelectedOwner ? 'bg-[#EFF6FF]/60' : 'hover:bg-[#F5F7FA]/60'}
                      >
                        <td className="py-2.5 pr-4">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedOwnerFilter((prev) => (prev === row.owner ? null : row.owner))
                            }
                            className="text-left font-semibold text-[#14243A] hover:text-[#2563EB] cursor-pointer"
                          >
                            {row.owner}
                            {row.stalledCount > 0 && (
                              <span className="block text-[11px] font-normal text-[#D97706]">
                                {row.stalledCount} stalled deal(s)
                              </span>
                            )}
                          </button>
                        </td>
                        {row.cells.map((cell) => {
                          const alpha = +(0.12 + cell.intensity * 0.78).toFixed(2);
                          const isDark = cell.intensity >= 0.55;
                          return (
                            <td key={cell.monthKey} className="p-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedOwnerFilter((prev) =>
                                    prev === row.owner ? null : row.owner
                                  )
                                }
                                title={`${row.owner} · ${cell.label}: ${formatINRCompact(cell.totalCommercialScore)} (${cell.dealCount} touches/invoices)`}
                                className="w-full py-2.5 px-2 rounded-lg text-center font-mono-num transition-transform hover:scale-[1.02] cursor-pointer"
                                style={{
                                  backgroundColor: `rgba(37, 99, 235, ${alpha})`,
                                  color: isDark ? '#FFFFFF' : '#14243A',
                                }}
                              >
                                <span className="text-[11px] font-bold block">
                                  {formatINRCompact(cell.totalCommercialScore)}
                                </span>
                                <span
                                  className="text-[10px] block"
                                  style={{ opacity: isDark ? 0.85 : 0.7 }}
                                >
                                  {cell.dealCount} rec
                                </span>
                              </button>
                            </td>
                          );
                        })}
                        <td className="py-2.5 pl-4 text-right font-mono-num font-bold text-[#14243A]">
                          {formatINRCompact(row.totalCommercial)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </AnalyticalChartCard>

          {/* Owner Scorecard Table */}
          <div className="card-surface overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E4E8EF] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[15px] font-semibold text-[#14243A]">
                  Sales Executive Scorecard &amp; Credit Discipline
                </h3>
                <p className="text-xs text-[#64748B]">
                  Links Zoho CRM bookings and weighted pipeline against TallyPrime account overdue AR
                </p>
              </div>
              {selectedOwnerFilter && (
                <button
                  type="button"
                  onClick={() => setSelectedOwnerFilter(null)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Show All Owners</span>
                </button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#F5F7FA] border-b border-[#E4E8EF] text-[#64748B]">
                    <th className="py-2.5 px-5 font-semibold">
                      <button type="button" onClick={() => toggleOwnerSort('owner')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer">
                        <span>Sales Owner</span>
                        {sortIcon(ownerSort.field === 'owner', ownerSort.dir)}
                      </button>
                    </th>
                    <th className="py-2.5 px-4 font-semibold text-right">
                      <button type="button" onClick={() => toggleOwnerSort('closedWonValue')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer ml-auto">
                        <span>Closed Won</span>
                        {sortIcon(ownerSort.field === 'closedWonValue', ownerSort.dir)}
                      </button>
                    </th>
                    <th className="py-2.5 px-4 font-semibold text-right">
                      <button type="button" onClick={() => toggleOwnerSort('openPipelineValue')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer ml-auto">
                        <span>Open Pipeline</span>
                        {sortIcon(ownerSort.field === 'openPipelineValue', ownerSort.dir)}
                      </button>
                    </th>
                    <th className="py-2.5 px-4 font-semibold text-right">
                      <button type="button" onClick={() => toggleOwnerSort('weightedPipelineValue')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer ml-auto">
                        <span>Weighted Pipeline</span>
                        {sortIcon(ownerSort.field === 'weightedPipelineValue', ownerSort.dir)}
                      </button>
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      <button type="button" onClick={() => toggleOwnerSort('winRatePct')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer ml-auto">
                        <span>Win Rate</span>
                        {sortIcon(ownerSort.field === 'winRatePct', ownerSort.dir)}
                      </button>
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      <button type="button" onClick={() => toggleOwnerSort('avgCycleDays')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer ml-auto">
                        <span>Avg Cycle</span>
                        {sortIcon(ownerSort.field === 'avgCycleDays', ownerSort.dir)}
                      </button>
                    </th>
                    <th className="py-2.5 px-5 font-semibold text-right">
                      <button type="button" onClick={() => toggleOwnerSort('linkedOverdueAr')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer ml-auto">
                        <span>Account Overdue AR</span>
                        {sortIcon(ownerSort.field === 'linkedOverdueAr', ownerSort.dir)}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E8EF]">
                  {sortedOwners.map((o) => (
                    <tr
                      key={o.owner}
                      onClick={() =>
                        setSelectedOwnerFilter((prev) => (prev === o.owner ? null : o.owner))
                      }
                      className="hover:bg-[#F5F7FA] cursor-pointer"
                    >
                      <td className="py-3 px-5 font-semibold text-[#14243A]">
                        {o.owner}
                        {o.stalledDealCount > 0 && (
                          <span className="block text-[11px] font-normal text-[#D97706]">
                            {o.stalledDealCount} stalled deal(s)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#059669]">
                        {formatINRCompact(o.closedWonValue)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-[#14243A]">
                        {formatINRCompact(o.openPipelineValue)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#2563EB]">
                        {formatINRCompact(o.weightedPipelineValue)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num text-[#14243A]">
                        {formatPercent(o.winRatePct)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num text-[#64748B]">
                        {o.avgCycleDays}d
                      </td>
                      <td
                        className={`py-3 px-5 text-right font-mono-num font-semibold ${
                          o.linkedOverdueAr > 0 ? 'text-[#E05260]' : 'text-[#059669]'
                        }`}
                      >
                        {formatINRCompact(o.linkedOverdueAr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Owner Portfolio Deals Drilldown */}
          <div className="card-surface overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E4E8EF] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#14243A]">
                {selectedOwnerFilter ? `${selectedOwnerFilter}'s Opportunities` : 'All Owner Opportunities'} ({ownerScopedDeals.length})
              </h3>
              <span className="text-xs text-[#64748B]">Click any deal for Customer 360</span>
            </div>
            <div className="divide-y divide-[#E4E8EF]">
              {ownerScopedDeals.map((d) => (
                <button
                  key={d.dealId}
                  type="button"
                  onClick={() => setSelectedCustomerId(d.customerId)}
                  className="w-full px-5 py-3 text-left hover:bg-[#F5F7FA] flex items-center justify-between gap-4 text-xs cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#14243A] truncate">{d.dealName}</p>
                    <p className="text-[11px] text-[#64748B]">
                      {d.customerName} · {d.owner} · {d.stage} ({d.probability}%)
                    </p>
                  </div>
                  <div className="text-right font-mono-num shrink-0">
                    <span className="font-bold text-[#14243A] block">{formatINRCompact(d.amount)}</span>
                    <span className={`text-[11px] ${d.stalled ? 'text-[#E05260]' : 'text-[#64748B]'}`}>
                      {d.stalled ? `Stalled ${d.daysInStage}d` : `Close ${d.expectedCloseDate}`}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Chart Modal */}
      <ChartExpandModal
        isOpen={expandedChart !== null}
        onClose={() => setExpandedChart(null)}
        title={
          expandedChart === 'rev-waterfall'
            ? 'Revenue Decomposition Waterfall'
            : expandedChart === 'rev-bullet'
            ? 'Monthly Sales Target vs Actual (Bullet Charts)'
            : expandedChart === 'rev-retention'
            ? 'Customer Acquisition, Retention & Repeat Business Trends'
            : expandedChart === 'rev-treemap'
            ? 'Customer Revenue Concentration Treemap'
            : expandedChart === 'rev-pareto'
            ? '80/20 Customer Pareto Analysis'
            : expandedChart === 'rev-scatter'
            ? 'Customer Profitability vs Revenue & Receivables Risk'
            : expandedChart === 'rev-category'
            ? 'Revenue Contribution by Product, Service & Business Category'
            : expandedChart === 'rev-funnel'
            ? 'Interactive Sales Conversion Funnel'
            : 'Sales Owner Performance Heatmap'
        }
        subtitle={`${snapshot.company.name} · ${snapshot.periodLabel}`}
        finding={
          expandedChart === 'rev-waterfall'
            ? ra.decompositionFinding
            : expandedChart === 'rev-pareto' || expandedChart === 'rev-treemap'
            ? `${ra.vitalFewCount} of ${ra.customerPareto.length} customers generate ${formatPercent(ra.vitalFewSharePct)} of booked revenue.`
            : expandedChart === 'rev-scatter'
            ? `Portfolio average margin is ${formatPercent(ra.avgCustomerMarginPct)} across ${formatINRCompact(ra.avgCustomerRevenue)} mean customer revenue.`
            : undefined
        }
        onExplain={
          expandedChart
            ? () => {
                const topicMap: Record<Exclude<ExpandedRevenueChartId, null>, string> = {
                  'rev-waterfall': 'rev-waterfall',
                  'rev-bullet': 'rev-bullet',
                  'rev-category': 'category',
                  'rev-retention': 'rev-retention',
                  'rev-funnel': 'pipeline',
                  'rev-treemap': 'rev-pareto',
                  'rev-pareto': 'rev-pareto',
                  'rev-scatter': 'rev-scatter',
                  'rev-heatmap': 'pipeline',
                };
                onExplain(analyticsEngine.explainChart(topicMap[expandedChart], snapshot));
              }
            : undefined
        }
      >
        {expandedChart === 'rev-waterfall' && renderWaterfallChart('h-[430px]')}
        {expandedChart === 'rev-retention' && renderRetentionChart('h-[430px]')}
        {expandedChart === 'rev-treemap' && renderTreemapChart('h-[430px]')}
        {expandedChart === 'rev-pareto' && renderParetoChart('h-[430px]')}
        {expandedChart === 'rev-scatter' && renderScatterChart('h-[430px]')}
        {expandedChart === 'rev-bullet' && (
          <div className="space-y-3">
            {ra.monthlyTargets.map((m) => {
              const maxScale = Math.max(1, ...ra.monthlyTargets.map((x) => Math.max(x.actual, x.target) * 1.12));
              const actualPct = Math.min(100, (m.actual / maxScale) * 100);
              const targetPct = Math.min(100, (m.target / maxScale) * 100);
              const beat = m.actual >= m.target;
              return (
                <div key={m.monthKey} className="space-y-1">
                  <div className="flex justify-between text-xs font-mono-num">
                    <span className="font-semibold text-[#14243A] font-sans">{m.label}</span>
                    <span>
                      Actual {formatINRCompact(m.actual)} / Target {formatINRCompact(m.target)} ({formatSignedPercent(m.variancePct)})
                    </span>
                  </div>
                  <div className="relative h-4 rounded bg-[#F1F5F9]">
                    <div
                      className={`h-full rounded-l ${beat ? 'bg-[#059669]' : 'bg-[#2563EB]'}`}
                      style={{ width: `${actualPct}%` }}
                    />
                    <div
                      className="absolute inset-y-0 w-0.5 bg-[#14243A]"
                      style={{ left: `${targetPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {expandedChart === 'rev-category' && (
          <div className="h-[430px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={snapshot.categoryContributions} layout="vertical" margin={{ left: 20, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" horizontal={false} />
                <XAxis type="number" tickFormatter={formatINRChartAxis} />
                <YAxis type="category" dataKey="categoryName" width={180} tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v) => formatINRCompact(Number(v ?? 0))} />
                <Bar dataKey="revenue" name="Booked Revenue" fill="#2563EB" radius={[0, 4, 4, 0]} />
                <Bar dataKey="grossProfit" name="Gross Profit" fill="#059669" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
        {expandedChart === 'rev-funnel' && (
          <div className="h-[430px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={snapshot.pipelineStages}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
                <XAxis dataKey="stage" />
                <YAxis tickFormatter={formatINRChartAxis} />
                <Tooltip formatter={(v) => formatINRCompact(Number(v ?? 0))} />
                <Bar dataKey="totalValue" name="Gross Stage Value" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="weightedValue" name="Weighted Forecast" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
        {expandedChart === 'rev-heatmap' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E4E8EF] text-[#64748B]">
                  <th className="py-2 text-left">Sales Owner</th>
                  {ra.heatmapMonths.map((hm) => (
                    <th key={hm.monthKey} className="py-2 text-center">{hm.label}</th>
                  ))}
                  <th className="py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E8EF]">
                {ra.ownerMonthlyHeatmap.map((row) => (
                  <tr key={row.owner}>
                    <td className="py-3 font-semibold text-[#14243A]">{row.owner}</td>
                    {row.cells.map((cell) => (
                      <td key={cell.monthKey} className="p-2 text-center font-mono-num">
                        {formatINRCompact(cell.totalCommercialScore)}
                      </td>
                    ))}
                    <td className="py-3 text-right font-mono-num font-bold text-[#14243A]">
                      {formatINRCompact(row.totalCommercial)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ChartExpandModal>

      <Customer360Drawer
        customerId={selectedCustomerId}
        snapshot={snapshot}
        onClose={() => setSelectedCustomerId(null)}
        onAskAI={onAskAI}
      />

      <TransactionDrawer
        isOpen={txDrawerOpen}
        onClose={() => setTxDrawerOpen(false)}
        title="Revenue Invoices & Zoho Deals"
        subtitle={`${snapshot.company.shortName} · ${snapshot.periodLabel}${selectedMonthRow ? ` · ${selectedMonthRow.label}` : ''}`}
        rows={combinedTransactions}
        onSelectCustomer={(cid) => {
          setTxDrawerOpen(false);
          setSelectedCustomerId(cid);
        }}
      />
    </div>
  );
};
