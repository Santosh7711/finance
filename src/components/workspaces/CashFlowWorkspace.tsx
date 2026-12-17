import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Calendar,
  CheckCircle2,
  FileSearch,
  Landmark,
  RotateCcw,
  ShieldAlert,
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
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { analyticsEngine } from '../../services/analyticsEngine';
import {
  CollectionPriorityPoint,
  DashboardSnapshot,
  ExplainableTopic,
} from '../../types/finsight';
import { exportToCsv } from '../../utils/csvExport';
import {
  formatINRChartAxis,
  formatINRCompact,
  formatPercent,
} from '../../utils/formatters';
import { Customer360Drawer } from '../drawers/Customer360Drawer';
import { TransactionDrawer, TransactionRow } from '../drawers/TransactionDrawer';
import { AnalyticalChartCard, ChartExpandModal } from './AnalyticalPrimitives';
import { SegmentedTabGroup, WorkspaceHeader } from './WorkspaceShared';

interface CashFlowWorkspaceProps {
  snapshot: DashboardSnapshot;
  requestedTab?: string;
  onAskAI: (prompt: string) => void;
  onBackHome: () => void;
  onExplain: (topic: ExplainableTopic) => void;
}

type CashTab = 'overview' | 'receivables' | 'payables' | 'cash-bank';
type ArSortField = 'customerName' | 'dueDate' | 'outstandingAmount' | 'overdueDays';
type ApSortField = 'vendorName' | 'dueDate' | 'outstandingAmount' | 'overdueDays';
type AgingBucketKey = '0-30' | '31-60' | '61-90' | '90+';

type ExpandedCashChartId =
  | 'cf-forecast'
  | 'cf-waterfall'
  | 'cf-area'
  | 'cf-priority'
  | 'cf-efficiency'
  | 'cf-collections-vs-ap'
  | 'cf-dso-dpo'
  | null;

const CASH_TABS: { id: CashTab; label: string }[] = [
  { id: 'overview', label: 'Cash Overview' },
  { id: 'receivables', label: 'Receivables' },
  { id: 'payables', label: 'Payables' },
  { id: 'cash-bank', label: 'Cash & Bank' },
];

const QUADRANT_COLORS: Record<CollectionPriorityPoint['quadrant'], string> = {
  'Immediate Escalate': '#E05260',
  'Structured Follow-Up': '#F59E0B',
  'Watch Early': '#0891B2',
  Healthy: '#059669',
};

export const CashFlowWorkspace: React.FC<CashFlowWorkspaceProps> = ({
  snapshot,
  requestedTab,
  onAskAI,
  onBackHome,
  onExplain,
}) => {
  const [activeTab, setActiveTab] = useState<CashTab>('overview');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [txDrawerOpen, setTxDrawerOpen] = useState(false);

  // Interactive cross-filters
  const [arCustomerFilter, setArCustomerFilter] = useState<string | null>(null);
  const [arBucketFilter, setArBucketFilter] = useState<AgingBucketKey | null>(null);
  const [calendarSlotFilter, setCalendarSlotFilter] = useState<string | null>(null);
  const [forecastMode, setForecastMode] = useState<'all' | 'projected'>('all');
  const [expandedChart, setExpandedChart] = useState<ExpandedCashChartId>(null);

  const [arSort, setArSort] = useState<{ field: ArSortField; dir: 'asc' | 'desc' }>({
    field: 'overdueDays',
    dir: 'desc',
  });
  const [apSort, setApSort] = useState<{ field: ApSortField; dir: 'asc' | 'desc' }>({
    field: 'dueDate',
    dir: 'asc',
  });

  useEffect(() => {
    if (requestedTab && CASH_TABS.some((t) => t.id === requestedTab)) {
      setActiveTab(requestedTab as CashTab);
    }
  }, [requestedTab]);

  useEffect(() => {
    setArCustomerFilter(null);
    setArBucketFilter(null);
    setCalendarSlotFilter(null);
  }, [snapshot.company.id, snapshot.periodLabel]);

  const toggleArSort = (field: ArSortField) => {
    setArSort((p) =>
      p.field === field
        ? { field, dir: p.dir === 'asc' ? 'desc' : 'asc' }
        : { field, dir: field === 'customerName' || field === 'dueDate' ? 'asc' : 'desc' }
    );
  };

  const toggleApSort = (field: ApSortField) => {
    setApSort((p) =>
      p.field === field
        ? { field, dir: p.dir === 'asc' ? 'desc' : 'asc' }
        : { field, dir: field === 'vendorName' || field === 'dueDate' ? 'asc' : 'desc' }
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

  const cf = snapshot.cashFlow;
  const cfa = snapshot.cashFlowAnalytics;
  const cashKpi = snapshot.kpis.find((k) => k.id === 'cashBalance')!;

  const cashWaterfallData = useMemo(
    () =>
      cf.waterfall.map((s) => ({
        ...s,
        base: s.isTotal ? 0 : Math.max(0, Math.min(s.start, s.end)),
        bar: s.isTotal ? Math.max(0, s.value) : Math.abs(s.end - s.start),
      })),
    [cf.waterfall]
  );

  // Split historical vs projected closing cash cleanly for dual-line forecast chart
  const forecastSeries = useMemo(() => {
    const raw = forecastMode === 'projected'
      ? cfa.weeklyLiquidityForecast.filter((w) => w.isProjected)
      : cfa.weeklyLiquidityForecast;

    return raw.map((w, idx, arr) => {
      const nextIsProj = arr[idx + 1]?.isProjected;
      return {
        ...w,
        actualCashLine: !w.isProjected ? w.closingCash : undefined,
        projectedCashLine: w.isProjected || nextIsProj ? w.closingCash : undefined,
      };
    });
  }, [cfa.weeklyLiquidityForecast, forecastMode]);

  const cashTransactions: TransactionRow[] = useMemo(() => {
    const recRows: TransactionRow[] = snapshot.receipts.map((r) => {
      const cust = snapshot.customers.find((c) => c.customerId === r.customerId);
      return {
        id: r.receiptId,
        date: r.date,
        party: cust?.name || r.customerId,
        reference: `${r.mode} · Ref ${r.invoiceId}`,
        categoryOrLedger: 'Customer Receipt',
        status: 'Settled',
        amount: r.amount,
        source: 'TallyPrime',
        customerId: r.customerId,
      };
    });

    const billRows: TransactionRow[] = snapshot.vendorBills.map((b) => ({
      id: b.billId,
      date: b.dueDate,
      party: b.vendorName,
      reference: b.gstItcEligible ? 'ITC Verified' : 'GSTR-2B Hold',
      categoryOrLedger: `Vendor Payable (${b.ledgerId})`,
      status: b.status,
      amount: b.totalAmount,
      outstanding: b.outstandingAmount,
      overdueDays: b.overdueDays,
      source: 'TallyPrime',
    }));

    return [...recRows, ...billRows].sort((a, b) => b.date.localeCompare(a.date));
  }, [snapshot]);

  const collectionPriorities = useMemo(() => {
    const mult = arSort.dir === 'asc' ? 1 : -1;
    return [...snapshot.invoices]
      .filter((i) => {
        if (i.outstandingAmount <= 0) return false;
        if (arCustomerFilter && i.customerId !== arCustomerFilter) return false;
        if (arBucketFilter === '0-30' && i.overdueDays > 30) return false;
        if (arBucketFilter === '31-60' && (i.overdueDays <= 30 || i.overdueDays > 60)) return false;
        if (arBucketFilter === '61-90' && (i.overdueDays <= 60 || i.overdueDays > 90)) return false;
        if (arBucketFilter === '90+' && i.overdueDays <= 90) return false;
        return true;
      })
      .sort((a, b) => {
        if (arSort.field === 'customerName') return a.customerName.localeCompare(b.customerName) * mult;
        if (arSort.field === 'dueDate') return a.dueDate.localeCompare(b.dueDate) * mult;
        if (arSort.field === 'outstandingAmount') return (a.outstandingAmount - b.outstandingAmount) * mult;
        return (a.overdueDays - b.overdueDays) * mult || b.outstandingAmount - a.outstandingAmount;
      });
  }, [snapshot.invoices, arSort, arCustomerFilter, arBucketFilter]);

  const activeCalendarSlot = useMemo(
    () => cfa.vendorPaymentCalendar.find((s) => s.slotId === calendarSlotFilter) || null,
    [cfa.vendorPaymentCalendar, calendarSlotFilter]
  );

  const upcomingPayables = useMemo(() => {
    const mult = apSort.dir === 'asc' ? 1 : -1;
    const slotBillIds = activeCalendarSlot
      ? new Set(activeCalendarSlot.items.map((i) => i.id))
      : null;

    return [...snapshot.vendorBills]
      .filter((b) => {
        if (b.outstandingAmount <= 0) return false;
        if (slotBillIds && !slotBillIds.has(b.billId)) return false;
        return true;
      })
      .sort((a, b) => {
        if (apSort.field === 'vendorName') return a.vendorName.localeCompare(b.vendorName) * mult;
        if (apSort.field === 'dueDate') return a.dueDate.localeCompare(b.dueDate) * mult;
        if (apSort.field === 'outstandingAmount') return (a.outstandingAmount - b.outstandingAmount) * mult;
        return (a.overdueDays - b.overdueDays) * mult;
      });
  }, [snapshot.vendorBills, apSort, activeCalendarSlot]);

  const handleExportCsv = () => {
    if (activeTab === 'receivables') {
      exportToCsv(
        `${snapshot.company.shortName}_receivables_liquidity.csv`,
        ['Invoice ID', 'Customer', 'Due Date', 'Total Incl GST (INR)', 'Outstanding (INR)', 'Overdue Days', 'Status'],
        collectionPriorities.map((i) => [
          i.invoiceId,
          i.customerName,
          i.dueDate,
          i.totalAmount,
          i.outstandingAmount,
          i.overdueDays,
          i.status,
        ])
      );
      return;
    }
    if (activeTab === 'payables') {
      exportToCsv(
        `${snapshot.company.shortName}_payables_and_dso_dpo.csv`,
        ['Bill ID', 'Vendor', 'Due Date', 'Outstanding (INR)', 'Overdue Days', 'ITC Eligible', 'Status'],
        snapshot.vendorBills.map((b) => [
          b.billId,
          b.vendorName,
          b.dueDate,
          b.outstandingAmount,
          b.overdueDays,
          b.gstItcEligible ? 'Yes' : 'No',
          b.status,
        ])
      );
      return;
    }
    if (activeTab === 'cash-bank') {
      exportToCsv(
        `${snapshot.company.shortName}_bank_liquidity.csv`,
        ['Bank', 'Account Type', 'Masked Number', 'IFSC', 'Balance (INR)', 'Share %'],
        snapshot.cashPosition.bankAccounts.map((a) => [
          a.bankName,
          a.accountType,
          a.maskedNumber,
          a.ifsc,
          a.balance,
          ((a.balance / (cf.closingCash || 1)) * 100).toFixed(1),
        ])
      );
      return;
    }
    exportToCsv(
      `${snapshot.company.shortName}_weekly_liquidity_forecast.csv`,
      ['Week', 'Window', 'Type', 'Inflow (INR)', 'Outflow (INR)', 'Net Flow (INR)', 'Closing Cash (INR)', 'Min Threshold (INR)'],
      cfa.weeklyLiquidityForecast.map((w) => [
        w.label,
        w.dateRange,
        w.isProjected ? 'Projected' : 'Actual',
        w.inflow,
        w.outflow,
        w.netFlow,
        w.closingCash,
        w.minThreshold,
      ])
    );
  };

  const bufferHeadroom = cf.closingCash - cfa.minCashThreshold;
  const summaryFinding =
    cfa.shortfallWeeksCount > 0
      ? `Liquidity Alert: Closing cash is ${formatINRCompact(cf.closingCash)} today, but projected April supplier + GSTR-3B outflows dip below the ${formatINRCompact(cfa.minCashThreshold)} safety floor in ${cfa.shortfallWeeksCount} week(s) (trough ${formatINRCompact(cfa.minProjectedCash)} in ${cfa.minProjectedWeekLabel}) unless overdue AR clears.`
      : `Liquidity Intelligence: Closing cash stands at ${formatINRCompact(cf.closingCash)} (+${formatINRCompact(bufferHeadroom)} above minimum safety threshold) with ${formatPercent(cfa.avgCollectionEfficiencyPct)} collection efficiency and a ${cfa.avgCccDays}-day cash conversion cycle.`;

  const activeArFilterLabel = useMemo(() => {
    const parts: string[] = [];
    if (arCustomerFilter) {
      const cust = snapshot.customers.find((c) => c.customerId === arCustomerFilter);
      if (cust) parts.push(cust.name.split(' ').slice(0, 2).join(' '));
    }
    if (arBucketFilter) parts.push(`${arBucketFilter}d`);
    return parts.length > 0 ? parts.join(' · ') : null;
  }, [arCustomerFilter, arBucketFilter, snapshot.customers]);

  const maxHeatmapCell = Math.max(
    1,
    ...cfa.receivableHeatmap.flatMap((r) => [r.bucket0to30, r.bucket31to60, r.bucket61to90, r.bucket90Plus])
  );

  const renderForecastChart = (heightClass: string) => (
    <div className={`${heightClass} w-full`}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={forecastSeries} margin={{ top: 12, right: 16, left: 4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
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
              const w = payload[0].payload;
              return (
                <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs space-y-1 min-w-[235px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#14243A]">
                      {w.label} ({w.dateRange})
                    </span>
                    <span className={`text-[10px] font-semibold ${w.isProjected ? 'text-[#2563EB]' : 'text-[#14243A]'}`}>
                      {w.isProjected ? 'PROJECTED' : 'ACTUAL'}
                    </span>
                  </div>
                  <p className="font-mono-num text-[#059669]">Inflow: +{formatINRCompact(w.inflow)}</p>
                  <p className="font-mono-num text-[#E05260]">Outflow: −{formatINRCompact(w.outflow)}</p>
                  <p className="font-mono-num font-bold text-[#14243A] pt-1 border-t border-[#E4E8EF]">
                    Closing Cash: {formatINRCompact(w.closingCash)}
                  </p>
                  <p className={`text-[11px] font-mono-num ${w.isBelowThreshold ? 'text-[#E05260] font-semibold' : 'text-[#64748B]'}`}>
                    {w.isBelowThreshold
                      ? `Below safety floor by ${formatINRCompact(w.shortfallAmount)}`
                      : `Buffer above floor: +${formatINRCompact(w.closingCash - w.minThreshold)}`}
                  </p>
                  <p className="text-[11px] text-[#64748B]">{w.driverNote}</p>
                </div>
              );
            }}
          />
          <ReferenceLine
            y={cfa.minCashThreshold}
            stroke="#E05260"
            strokeDasharray="5 5"
            strokeWidth={1.75}
            label={{
              value: `Min Safety Buffer (${formatINRCompact(cfa.minCashThreshold)})`,
              position: 'insideTopRight',
              fill: '#E05260',
              fontSize: 11,
            }}
          />
          {forecastMode === 'all' && (
            <ReferenceLine
              x="Mar W4"
              stroke="#94A3B8"
              strokeDasharray="3 3"
              label={{ value: 'Forecast ->', position: 'top', fill: '#64748B', fontSize: 10 }}
            />
          )}
          <Bar dataKey="inflow" name="Weekly Inflow" fill="#059669" fillOpacity={0.25} radius={[3, 3, 0, 0]} maxBarSize={20} />
          <Bar dataKey="outflow" name="Weekly Outflow" fill="#E05260" fillOpacity={0.2} radius={[3, 3, 0, 0]} maxBarSize={20} />
          <Line
            type="monotone"
            dataKey="actualCashLine"
            name="Actual Closing Cash"
            stroke="#14243A"
            strokeWidth={2.75}
            dot={{ r: 3.5, fill: '#14243A' }}
            connectNulls={false}
          />
          <Line
            type="monotone"
            dataKey="projectedCashLine"
            name="Projected Cash Runway"
            stroke="#2563EB"
            strokeWidth={2.75}
            strokeDasharray="6 4"
            dot={{ r: 3.5, fill: '#2563EB' }}
            connectNulls={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );

  const renderWaterfallChart = (heightClass: string) => (
    <div className={`${heightClass} w-full`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={cashWaterfallData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={{ stroke: '#E4E8EF' }} tickLine={false} />
          <YAxis tickFormatter={formatINRChartAxis} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={56} />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const row = payload[0].payload;
              return (
                <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs min-w-[190px]">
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
          <Bar dataKey="base" stackId="cwf" fill="transparent" isAnimationActive={false} />
          <Bar dataKey="bar" stackId="cwf" radius={[4, 4, 0, 0]} maxBarSize={42}>
            {cashWaterfallData.map((entry) => (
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

  const renderStackedAreaChart = (heightClass: string) => (
    <div className={`${heightClass} w-full`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={cfa.inflowOutflowAreaSeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={formatINRChartAxis} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={54} />
          <Tooltip
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload;
              return (
                <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs space-y-1 min-w-[215px]">
                  <p className="font-semibold text-[#14243A]">
                    {label} · {p.isProjected ? 'Projected Cash' : 'Tally Actual'}
                  </p>
                  <p className="font-mono-num text-[#059669]">
                    Total Inflow: {formatINRCompact(p.customerReceipts + p.otherInflows)}
                  </p>
                  <p className="font-mono-num text-[#E05260]">
                    Supplier Outflow: {formatINRCompact(p.supplierOutflows)}
                  </p>
                  <p className="font-mono-num text-[#D97706]">
                    Opex &amp; GST Outflow: {formatINRCompact(p.opexAndTaxOutflows)}
                  </p>
                </div>
              );
            }}
          />
          <ReferenceLine
            x={cfa.inflowOutflowAreaSeries.find((d) => d.isProjected)?.label}
            stroke="#94A3B8"
            strokeDasharray="3 3"
          />
          <Area
            type="monotone"
            dataKey="customerReceipts"
            name="Customer Receipts"
            stroke="#059669"
            fill="#059669"
            fillOpacity={0.22}
            strokeWidth={2}
          />
          <Area
            type="monotone"
            dataKey="supplierOutflows"
            stackId="out"
            name="Supplier Outflows"
            stroke="#E05260"
            fill="#E05260"
            fillOpacity={0.25}
            strokeWidth={1.75}
          />
          <Area
            type="monotone"
            dataKey="opexAndTaxOutflows"
            stackId="out"
            name="Opex & GST"
            stroke="#F59E0B"
            fill="#F59E0B"
            fillOpacity={0.2}
            strokeWidth={1.75}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );

  const renderPriorityScatterChart = (heightClass: string) => (
    <div className={`${heightClass} w-full`}>
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 14, right: 20, left: 4, bottom: 12 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" />
          <XAxis
            type="number"
            dataKey="maxOverdueDays"
            name="Max Overdue Days"
            tickFormatter={(v) => `${v}d`}
            tick={{ fontSize: 11, fill: '#64748B' }}
            axisLine={{ stroke: '#E4E8EF' }}
            tickLine={false}
          />
          <YAxis
            type="number"
            dataKey="overdueAr"
            name="Overdue AR"
            tickFormatter={formatINRChartAxis}
            tick={{ fontSize: 11, fill: '#64748B' }}
            axisLine={false}
            tickLine={false}
            width={56}
          />
          <ZAxis type="number" dataKey="outstandingAr" range={[140, 720]} name="Total Open AR" />
          <ReferenceLine x={45} stroke="#94A3B8" strokeDasharray="4 4" label={{ value: '45d Watch', position: 'top', fill: '#64748B', fontSize: 10 }} />
          <ReferenceLine y={3000000} stroke="#94A3B8" strokeDasharray="4 4" label={{ value: '₹30L High', position: 'right', fill: '#64748B', fontSize: 10 }} />
          <Tooltip
            cursor={{ strokeDasharray: '3 3' }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as CollectionPriorityPoint;
              return (
                <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs space-y-1 min-w-[230px]">
                  <p className="font-semibold text-[#14243A]">{p.name}</p>
                  <p className="text-[11px] font-semibold" style={{ color: QUADRANT_COLORS[p.quadrant] }}>
                    {p.quadrant} {p.hasStalledDeal ? '· Blocks Zoho Deal' : ''}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 pt-1 font-mono-num">
                    <span>Overdue AR: {formatINRCompact(p.overdueAr)}</span>
                    <span>Max Aging: {p.maxOverdueDays}d</span>
                    <span>Total AR: {formatINRCompact(p.outstandingAr)}</span>
                    <span>Credit Used: {p.creditUtilizationPct}%</span>
                  </div>
                </div>
              );
            }}
          />
          <Scatter
            data={cfa.collectionPriorityMatrix}
            onClick={(node) => {
              const p = node as unknown as CollectionPriorityPoint;
              if (p?.customerId) {
                setArCustomerFilter((prev) => (prev === p.customerId ? null : p.customerId));
              }
            }}
            style={{ cursor: 'pointer' }}
          >
            {cfa.collectionPriorityMatrix.map((entry) => (
              <Cell
                key={entry.customerId}
                fill={QUADRANT_COLORS[entry.quadrant]}
                fillOpacity={arCustomerFilter && arCustomerFilter !== entry.customerId ? 0.3 : 0.86}
                stroke={arCustomerFilter === entry.customerId ? '#14243A' : '#FFFFFF'}
                strokeWidth={arCustomerFilter === entry.customerId ? 2.5 : 1.5}
              />
            ))}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );

  const renderEfficiencyChart = (heightClass: string) => (
    <div className={`${heightClass} w-full`}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={cfa.collectionEfficiencySeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
          <YAxis
            yAxisId="left"
            tickFormatter={formatINRChartAxis}
            tick={{ fontSize: 11, fill: '#64748B' }}
            axisLine={false}
            tickLine={false}
            width={52}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            domain={[60, 115]}
            tickFormatter={(v) => `${v}%`}
            tick={{ fontSize: 11, fill: '#2563EB' }}
            axisLine={false}
            tickLine={false}
            width={42}
          />
          <Tooltip
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload;
              return (
                <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs space-y-1 min-w-[205px]">
                  <p className="font-semibold text-[#14243A]">{label}</p>
                  <p className="font-mono-num text-[#64748B]">Billed (Incl GST): {formatINRCompact(p.billedInclGst)}</p>
                  <p className="font-mono-num text-[#059669]">Collected: {formatINRCompact(p.collected)}</p>
                  <p className="font-mono-num font-bold text-[#2563EB] pt-1 border-t border-[#E4E8EF]">
                    Efficiency: {formatPercent(p.efficiencyPct)} (Target 92%)
                  </p>
                </div>
              );
            }}
          />
          <ReferenceLine yAxisId="right" y={92} stroke="#059669" strokeDasharray="4 4" />
          <Bar yAxisId="left" dataKey="billedInclGst" name="Billed Incl. GST" fill="#E2E8F0" radius={[3, 3, 0, 0]} maxBarSize={22} />
          <Bar yAxisId="left" dataKey="collected" name="Receipts Collected" fill="#0891B2" radius={[3, 3, 0, 0]} maxBarSize={22} />
          <Line yAxisId="right" type="monotone" dataKey="efficiencyPct" name="Efficiency %" stroke="#2563EB" strokeWidth={2.25} dot={{ r: 2.5, fill: '#2563EB' }} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );

  const renderCollectionsVsApChart = (heightClass: string) => (
    <div className={`${heightClass} w-full`}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={cfa.collectionsVsObligations} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
          <XAxis dataKey="periodLabel" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={formatINRChartAxis} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={54} />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload;
              return (
                <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs space-y-1 min-w-[215px]">
                  <p className="font-semibold text-[#14243A]">{p.periodLabel} ({p.dateWindow})</p>
                  <p className="font-mono-num text-[#059669]">Expected Collections: {formatINRCompact(p.expectedCollections)}</p>
                  <p className="font-mono-num text-[#E05260]">Payment Obligations: {formatINRCompact(p.paymentObligations)}</p>
                  <p className={`font-mono-num font-bold pt-1 border-t border-[#E4E8EF] ${p.netGap >= 0 ? 'text-[#059669]' : 'text-[#E05260]'}`}>
                    Net Weekly Gap: {p.netGap >= 0 ? '+' : ''}{formatINRCompact(p.netGap)}
                  </p>
                </div>
              );
            }}
          />
          <Bar dataKey="expectedCollections" name="Expected Collections" fill="#059669" radius={[3, 3, 0, 0]} maxBarSize={20} />
          <Bar dataKey="paymentObligations" name="Payment Obligations" fill="#E05260" fillOpacity={0.8} radius={[3, 3, 0, 0]} maxBarSize={20} />
          <Line type="monotone" dataKey="netGap" name="Net Gap" stroke="#14243A" strokeWidth={2.25} dot={{ r: 3, fill: '#14243A' }} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );

  const renderDsoDpoChart = (heightClass: string) => (
    <div className={`${heightClass} w-full`}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={cfa.dsoDpoSeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={(v) => `${v}d`} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={44} />
          <Tooltip
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload;
              return (
                <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs space-y-1 min-w-[200px]">
                  <p className="font-semibold text-[#14243A]">{label}</p>
                  <p className="font-mono-num text-[#E05260] font-semibold">DSO (Debtors): {p.dsoDays} days</p>
                  <p className="font-mono-num text-[#0891B2] font-semibold">DPO (Creditors): {p.dpoDays} days</p>
                  <p className="font-mono-num font-bold text-[#14243A] pt-1 border-t border-[#E4E8EF]">
                    Cash Conversion Gap: {p.cashConversionDays} days
                  </p>
                </div>
              );
            }}
          />
          <Bar dataKey="cashConversionDays" name="Cash Conversion Gap (d)" fill="#E2E8F0" radius={[3, 3, 0, 0]} maxBarSize={24} />
          <Line type="monotone" dataKey="dsoDays" name="DSO (Days)" stroke="#E05260" strokeWidth={2.5} dot={{ r: 3, fill: '#E05260' }} />
          <Line type="monotone" dataKey="dpoDays" name="DPO (Days)" stroke="#0891B2" strokeWidth={2.5} dot={{ r: 3, fill: '#0891B2' }} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );

  return (
    <div className="space-y-5">
      <WorkspaceHeader
        title="Cash Flow · Liquidity Intelligence"
        sourceLabel={`TallyPrime Treasury, Bank & Working Capital (${snapshot.company.tallyCompanyCode}) · ${snapshot.periodLabel}`}
        summaryFinding={summaryFinding}
        tabs={CASH_TABS}
        activeTab={activeTab}
        onSelectTab={(id) => setActiveTab(id as CashTab)}
        onExportCsv={handleExportCsv}
        onAskAI={() =>
          onAskAI(
            `Analyze our 8-week liquidity runway, minimum cash threshold risk, DSO/DPO cycle, and overdue AR collection priorities for ${snapshot.company.shortName}.`
          )
        }
        onBackHome={onBackHome}
      />

      {/* DISTINCT 3-ZONE TREASURY LIQUIDITY & RUNWAY BAR (Deliberately different from Revenue's Hero Strip) */}
      <div className="card-surface grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#E4E8EF]">
        {/* Zone 1: Closing Cash vs Minimum Threshold */}
        <div className="lg:col-span-4 p-4 sm:p-5 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[11px] text-[#64748B]">Spot Treasury Position vs Safety Floor</span>
              <div className="flex items-baseline gap-2 mt-0.5">
                <p className="text-2xl font-bold font-mono-num text-[#14243A]">
                  {formatINRCompact(cf.closingCash)}
                </p>
                <span className="text-[11px] font-mono-num text-[#64748B]">
                  Floor {formatINRCompact(cfa.minCashThreshold)}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onExplain(analyticsEngine.explainChart('cf-forecast', snapshot))}
              className="text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
            >
              Explain
            </button>
          </div>
          <div className="flex items-center gap-2 text-xs">
            {cfa.shortfallWeeksCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#E05260]">
                <ShieldAlert className="w-3.5 h-3.5" />
                {cfa.shortfallWeeksCount} projected week(s) dip below floor ({cfa.minProjectedWeekLabel}: {formatINRCompact(cfa.minProjectedCash)})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#059669]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Buffer intact · Lowest proj {formatINRCompact(cfa.minProjectedCash)} ({cfa.minProjectedWeekLabel})
              </span>
            )}
          </div>
        </div>

        {/* Zone 2: Reconciled Period Cash Bridge */}
        <div className="lg:col-span-4 p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-[11px] text-[#64748B]">
            <span>TallyPrime Period Movement (Actual)</span>
            <span className="font-mono-num font-semibold text-[#059669]">
              Diff: ₹{cf.reconciliationDiff}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs font-mono-num">
            <div>
              <span className="text-[11px] font-sans text-[#64748B] block">Opening</span>
              <span className="font-semibold text-[#14243A]">{formatINRCompact(cf.openingCash)}</span>
            </div>
            <div>
              <span className="text-[11px] font-sans text-[#64748B] block">Inflows</span>
              <span className="font-semibold text-[#059669]">+{formatINRCompact(cf.totalInflows)}</span>
            </div>
            <div>
              <span className="text-[11px] font-sans text-[#64748B] block">Outflows</span>
              <span className="font-semibold text-[#E05260]">−{formatINRCompact(cf.totalOutflows)}</span>
            </div>
          </div>
          <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[#E4E8EF]">
            <span className="text-[#64748B]">Net Movement</span>
            <span className={`font-mono-num font-bold ${cf.netCashMovement >= 0 ? 'text-[#059669]' : 'text-[#E05260]'}`}>
              {cf.netCashMovement >= 0 ? '+' : ''}{formatINRCompact(cf.netCashMovement)}
            </span>
          </div>
        </div>

        {/* Zone 3: Working Capital Velocity */}
        <div className="lg:col-span-4 p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Working Capital &amp; Conversion Cycle</span>
            <button
              type="button"
              onClick={() => setTxDrawerOpen(true)}
              className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
            >
              <FileSearch className="w-3 h-3" />
              <span>Cash Register</span>
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs font-mono-num">
            <div>
              <span className="text-[11px] font-sans text-[#64748B] block">Avg DSO</span>
              <span className="font-bold text-[#E05260]">{cfa.avgDsoDays}d</span>
            </div>
            <div>
              <span className="text-[11px] font-sans text-[#64748B] block">Avg DPO</span>
              <span className="font-bold text-[#0891B2]">{cfa.avgDpoDays}d</span>
            </div>
            <div>
              <span className="text-[11px] font-sans text-[#64748B] block">Coll. Eff.</span>
              <span className="font-bold text-[#14243A]">{formatPercent(cfa.avgCollectionEfficiencyPct)}</span>
            </div>
          </div>
          <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[#E4E8EF]">
            <span className="text-[#64748B]">
              Overdue AR: <strong className="font-mono-num text-[#E05260]">{formatINRCompact(snapshot.overdueReceivables)}</strong>
            </span>
            <span className="text-[#64748B]">
              Open AP: <strong className="font-mono-num text-[#14243A]">{formatINRCompact(cf.totalPayables)}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* 1. CASH OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* Dominant Weekly Liquidity Forecast with Minimum Threshold */}
          <AnalyticalChartCard
            title="Weekly Liquidity Forecast vs Minimum Safety Cash Threshold"
            sourceMeta="TallyPrime Bank Cash (Actuals) + Scheduled AR/AP & GSTR-3B (Projected)"
            comparisonTag="Actual vs Projected Runway"
            finding={
              cfa.shortfallWeeksCount > 0
                ? `Projected cash dips below the ${formatINRCompact(cfa.minCashThreshold)} safety floor during ${cfa.shortfallWeeksCount} week(s), hitting a trough of ${formatINRCompact(cfa.minProjectedCash)} in ${cfa.minProjectedWeekLabel} due to April supplier settlements & GSTR-3B.`
                : `Projected cash stays above the ${formatINRCompact(cfa.minCashThreshold)} safety threshold across all 8 forward weeks, bottoming at ${formatINRCompact(cfa.minProjectedCash)} in ${cfa.minProjectedWeekLabel}.`
            }
            recommendedAction={
              cfa.shortfallWeeksCount > 0
                ? `Accelerate recovery of top >60d overdue debtors (${formatINRCompact(snapshot.overdueReceivables)} overdue) prior to Apr 15 to eliminate the liquidity dip.`
                : 'Deploy surplus liquidity above safety floor into short-term sweep FDs while maintaining GSTR-3B reserve.'
            }
            findingTone={cfa.shortfallWeeksCount > 0 ? 'risk' : 'positive'}
            rightHeaderExtra={
              <SegmentedTabGroup
                items={[
                  { id: 'all', label: 'Actual + Forecast' },
                  { id: 'projected', label: '8W Forecast Only' },
                ]}
                activeId={forecastMode}
                onChange={(id) => setForecastMode(id as 'all' | 'projected')}
                ariaLabel="Toggle forecast horizon"
              />
            }
            onExplain={() => onExplain(analyticsEngine.explainChart('cf-forecast', snapshot))}
            onDrillDown={() => setTxDrawerOpen(true)}
            drillDownLabel="Cash Register"
            onExpand={() => setExpandedChart('cf-forecast')}
            footer={
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3.5 h-0.5 bg-[#14243A]" /> Actual Cash (Mar)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3.5 h-0.5 border-t-2 border-dashed border-[#2563EB]" /> Projected Cash (Apr–May)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3.5 h-0.5 border-t-2 border-dashed border-[#E05260]" /> Min Safety Threshold
                  </span>
                </div>
                <span className="text-[11px] font-mono-num">
                  Treasury Reserve Floor (Opex + Covenant Buffer)
                </span>
              </div>
            }
          >
            {renderForecastChart('h-72')}
          </AnalyticalChartCard>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <AnalyticalChartCard
              className="lg:col-span-7"
              title="Opening-to-Closing Cash Movement Waterfall"
              sourceMeta="TallyPrime Bank & Cash Book · Exact Rupee Reconciliation"
              comparisonTag={`Diff: ₹${cf.reconciliationDiff}`}
              finding={`Customer collections (${formatINRCompact(cf.customerCollections)}) funded ${formatINRCompact(cf.supplierOutflows)} in supplier payments, ${formatINRCompact(cf.payrollAndOpexOutflows)} payroll/opex, and ${formatINRCompact(cf.gstAndTaxOutflows)} GST, yielding ${cf.netCashMovement >= 0 ? '+' : ''}${formatINRCompact(cf.netCashMovement)} net cash flow.`}
              recommendedAction="Click Explain to verify every cash inflow and outflow ledger group feeding the waterfall."
              findingTone={cf.netCashMovement >= 0 ? 'positive' : 'warning'}
              onExplain={() => onExplain(analyticsEngine.explainKpi(cashKpi, snapshot))}
              onExpand={() => setExpandedChart('cf-waterfall')}
              footer={
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#14243A]" /> Opening / Closing
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#059669]" /> Cash Inflows
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#E05260]" /> Cash Outflows
                    </span>
                  </div>
                  <span className="font-mono-num text-[#059669] font-semibold">
                    Closing {formatINRCompact(cf.closingCash)}
                  </span>
                </div>
              }
            >
              {renderWaterfallChart('h-64')}
            </AnalyticalChartCard>

            <AnalyticalChartCard
              className="lg:col-span-5"
              title="Cash Inflow vs Outflow Stacked Area (Actual vs Projected)"
              sourceMeta="TallyPrime Monthly Cash Flow + Forward Apr–May Estimate"
              comparisonTag={`${cfa.inflowOutflowAreaSeries.length} periods`}
              finding={`Monthly inflows averaged ${formatINRCompact(cf.totalInflows / Math.max(1, snapshot.monthCount))}, while stacked supplier and statutory GST outflows tighten net liquidity in projected April.`}
              recommendedAction="Stagger discretionary supplier advances away from the Apr 15–20 GSTR-3B outflow window."
              onExplain={() => onExplain(analyticsEngine.explainChart('cf-forecast', snapshot))}
              onExpand={() => setExpandedChart('cf-area')}
              footer={
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#059669]" /> Customer Receipts
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#E05260]" /> Supplier Outflows
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#F59E0B]" /> Opex &amp; GST
                  </span>
                </div>
              }
            >
              {renderStackedAreaChart('h-64')}
            </AnalyticalChartCard>
          </div>
        </div>
      )}

      {/* 2. RECEIVABLES TAB */}
      {activeTab === 'receivables' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Customer Collection Priority Matrix */}
            <AnalyticalChartCard
              className="lg:col-span-6"
              title="Customer Collection Priority Matrix (Aging vs Overdue Exposure)"
              sourceMeta="TallyPrime Sundry Debtors + Zoho Credit Hold Cross-Link"
              comparisonTag={`${cfa.collectionPriorityMatrix.filter((c) => c.quadrant === 'Immediate Escalate').length} immediate escalate`}
              finding={`${cfa.collectionPriorityMatrix[0]?.shortName || 'Top overdue debtor'} leads collection urgency at ${formatINRCompact(cfa.collectionPriorityMatrix[0]?.overdueAr || 0)} overdue (${cfa.collectionPriorityMatrix[0]?.maxOverdueDays || 0}d max), blocking active expansion pipeline.`}
              recommendedAction="Click any scatter bubble to filter the invoice collection queue below."
              findingTone="risk"
              activeFilterLabel={activeArFilterLabel}
              onClearFilter={() => {
                setArCustomerFilter(null);
                setArBucketFilter(null);
              }}
              onExplain={() => onExplain(analyticsEngine.explainChart('cf-priority', snapshot))}
              onExpand={() => setExpandedChart('cf-priority')}
              footer={
                <div className="flex flex-wrap items-center gap-4 text-[11px]">
                  {(Object.keys(QUADRANT_COLORS) as CollectionPriorityPoint['quadrant'][]).map((q) => (
                    <span key={q} className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: QUADRANT_COLORS[q] }} />
                      {q}
                    </span>
                  ))}
                </div>
              }
            >
              {renderPriorityScatterChart('h-64')}
            </AnalyticalChartCard>

            {/* Collection Efficiency Trend */}
            <AnalyticalChartCard
              className="lg:col-span-6"
              title="Collection Efficiency Trend (% Billed Incl. GST Realized)"
              sourceMeta="TallyPrime Receipts ÷ GST-Inclusive Sales Invoices"
              comparisonTag={`Avg ${formatPercent(cfa.avgCollectionEfficiencyPct)} vs 92% target`}
              finding={`Monthly collection efficiency averaged ${formatPercent(cfa.avgCollectionEfficiencyPct)} against the 92% treasury benchmark, leaving ${formatINRCompact(snapshot.overdueReceivables)} locked past 30 days.`}
              recommendedAction="Enforce auto-reminders at +15 days post-due and tie new CRM proposals to <45d aging clearance."
              findingTone={cfa.avgCollectionEfficiencyPct >= 90 ? 'positive' : 'warning'}
              onExplain={() => onExplain(analyticsEngine.explainChart('cf-efficiency', snapshot))}
              onExpand={() => setExpandedChart('cf-efficiency')}
              footer={
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#E2E8F0]" /> Billed Incl. GST
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#0891B2]" /> Receipts Collected
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-0.5 bg-[#2563EB]" /> Efficiency % (92% Target)
                  </span>
                </div>
              }
            >
              {renderEfficiencyChart('h-64')}
            </AnalyticalChartCard>
          </div>

          {/* Receivable Aging Heatmap by Customer × Aging Bucket */}
          <AnalyticalChartCard
            title="Receivable Aging Heatmap by Customer & Aging Bucket"
            sourceMeta={`TallyPrime Open Invoices · Reconciles 1:1 to ${formatINRCompact(snapshot.totalReceivables)} AR`}
            comparisonTag={`${formatINRCompact(snapshot.overdueReceivables)} overdue >30d`}
            finding={`Overdue receivables concentrate in ${cfa.receivableHeatmap.filter((r) => r.overdueAr > 0).length} account(s), led by ${cfa.receivableHeatmap[0]?.customerName || '—'} with ${formatINRCompact(cfa.receivableHeatmap[0]?.overdueAr || 0)} past due.`}
            recommendedAction="Click any customer cell or aging bucket to filter the invoice-level Collection Priorities table below."
            findingTone="warning"
            activeFilterLabel={activeArFilterLabel}
            onClearFilter={() => {
              setArCustomerFilter(null);
              setArBucketFilter(null);
            }}
            onExplain={() => onExplain(analyticsEngine.explainChart('aging', snapshot))}
            expandable={false}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="text-[#64748B] border-b border-[#E4E8EF]">
                    <th className="py-2 pr-4 text-left font-semibold min-w-[190px]">Customer Account</th>
                    <th className="py-2 px-2 text-center font-semibold min-w-[110px]">0–30 Days</th>
                    <th className="py-2 px-2 text-center font-semibold min-w-[110px]">31–60 Days</th>
                    <th className="py-2 px-2 text-center font-semibold min-w-[110px]">61–90 Days</th>
                    <th className="py-2 px-2 text-center font-semibold min-w-[110px]">90+ Days</th>
                    <th className="py-2 pl-4 text-right font-semibold min-w-[110px]">Total Open AR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E8EF]">
                  {cfa.receivableHeatmap.map((row) => {
                    const cells: { key: AgingBucketKey; val: number; colorRgb: string }[] = [
                      { key: '0-30', val: row.bucket0to30, colorRgb: '5, 150, 105' },
                      { key: '31-60', val: row.bucket31to60, colorRgb: '8, 145, 178' },
                      { key: '61-90', val: row.bucket61to90, colorRgb: '245, 158, 11' },
                      { key: '90+', val: row.bucket90Plus, colorRgb: '224, 82, 96' },
                    ];
                    return (
                      <tr key={row.customerId} className="hover:bg-[#F5F7FA]/60">
                        <td className="py-2.5 pr-4">
                          <button
                            type="button"
                            onClick={() => {
                              setArBucketFilter(null);
                              setArCustomerFilter((prev) =>
                                prev === row.customerId ? null : row.customerId
                              );
                            }}
                            className="text-left font-semibold text-[#14243A] hover:text-[#2563EB] cursor-pointer"
                          >
                            {row.customerName}
                            <span className="block text-[11px] font-normal text-[#64748B]">
                              {row.city} · Owner: {row.owner}
                            </span>
                          </button>
                        </td>
                        {cells.map((c) => {
                          const intensity = c.val > 0 ? Math.min(1, 0.18 + (c.val / maxHeatmapCell) * 0.75) : 0;
                          const isActiveCell =
                            arCustomerFilter === row.customerId && arBucketFilter === c.key;
                          const darkText = intensity < 0.6;
                          return (
                            <td key={c.key} className="p-1.5">
                              {c.val > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isActiveCell) {
                                      setArCustomerFilter(null);
                                      setArBucketFilter(null);
                                    } else {
                                      setArCustomerFilter(row.customerId);
                                      setArBucketFilter(c.key);
                                    }
                                  }}
                                  className={`w-full py-2 px-2 rounded-lg font-mono-num text-[11px] font-bold transition-transform hover:scale-[1.02] cursor-pointer ${
                                    isActiveCell ? 'ring-2 ring-[#14243A]' : ''
                                  }`}
                                  style={{
                                    backgroundColor: `rgba(${c.colorRgb}, ${intensity})`,
                                    color: darkText ? '#14243A' : '#FFFFFF',
                                  }}
                                >
                                  {formatINRCompact(c.val)}
                                </button>
                              ) : (
                                <div className="w-full py-2 text-center font-mono-num text-[11px] text-[#CBD5E1]">
                                  —
                                </div>
                              )}
                            </td>
                          );
                        })}
                        <td className="py-2.5 pl-4 text-right font-mono-num font-bold text-[#14243A]">
                          {formatINRCompact(row.totalAr)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </AnalyticalChartCard>

          {/* Collection Priorities Invoice Table */}
          <div className="card-surface overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E4E8EF] flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs text-[#64748B]">
                  {activeArFilterLabel ? `Filtered by ${activeArFilterLabel}` : 'Ranked by Overdue Days & Exposure'}
                </span>
                <h3 className="text-[15px] font-semibold text-[#14243A]">
                  Collection Priorities ({collectionPriorities.length} open invoices · Click for Customer 360)
                </h3>
              </div>
              <div className="flex items-center gap-3">
                {activeArFilterLabel && (
                  <button
                    type="button"
                    onClick={() => {
                      setArCustomerFilter(null);
                      setArBucketFilter(null);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Clear Filter</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setTxDrawerOpen(true)}
                  className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
                >
                  All Receipts &amp; Bills
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#F5F7FA] border-b border-[#E4E8EF] text-[#64748B]">
                    <th className="py-2.5 px-5 font-semibold">
                      <button type="button" onClick={() => toggleArSort('customerName')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer">
                        <span>Invoice &amp; Customer</span>
                        {sortIcon(arSort.field === 'customerName', arSort.dir)}
                      </button>
                    </th>
                    <th className="py-2.5 px-3 font-semibold">
                      <button type="button" onClick={() => toggleArSort('dueDate')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer">
                        <span>Due Date</span>
                        {sortIcon(arSort.field === 'dueDate', arSort.dir)}
                      </button>
                    </th>
                    <th className="py-2.5 px-4 font-semibold text-right">
                      <button type="button" onClick={() => toggleArSort('outstandingAmount')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer ml-auto">
                        <span>Outstanding</span>
                        {sortIcon(arSort.field === 'outstandingAmount', arSort.dir)}
                      </button>
                    </th>
                    <th className="py-2.5 px-5 font-semibold text-right">
                      <button type="button" onClick={() => toggleArSort('overdueDays')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer ml-auto">
                        <span>Overdue</span>
                        {sortIcon(arSort.field === 'overdueDays', arSort.dir)}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E8EF]">
                  {collectionPriorities.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-xs text-[#64748B]">
                        No open invoices match the selected aging filter.
                      </td>
                    </tr>
                  ) : (
                    collectionPriorities.map((inv) => (
                      <tr
                        key={inv.invoiceId}
                        onClick={() => setSelectedCustomerId(inv.customerId)}
                        className="hover:bg-[#F5F7FA] cursor-pointer"
                      >
                        <td className="py-3 px-5">
                          <span className="font-semibold text-[#14243A] block">{inv.customerName}</span>
                          <span className="text-[11px] font-mono-num text-[#64748B]">
                            {inv.invoiceId} · {inv.customerId}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono-num text-[#64748B]">{inv.dueDate}</td>
                        <td className="py-3 px-4 text-right font-mono-num font-bold text-[#14243A]">
                          {formatINRCompact(inv.outstandingAmount)}
                        </td>
                        <td
                          className={`py-3 px-5 text-right font-mono-num font-semibold ${
                            inv.overdueDays > 60
                              ? 'text-[#E05260]'
                              : inv.overdueDays > 30
                              ? 'text-[#D97706]'
                              : 'text-[#059669]'
                          }`}
                        >
                          {inv.overdueDays > 0 ? `${inv.overdueDays}d` : 'Current'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. PAYABLES TAB */}
      {activeTab === 'payables' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Interactive Vendor Payment Calendar */}
            <AnalyticalChartCard
              className="lg:col-span-6"
              title="Interactive Vendor & Statutory Payment Calendar"
              sourceMeta="TallyPrime Sundry Creditors + GSTR-3B Statutory Schedule"
              comparisonTag={`${formatINRCompact(cf.totalPayables)} AP + GST`}
              finding={`${formatINRCompact(cfa.vendorPaymentCalendar[0]?.totalDue || 0)} sits in overdue vendor backlog (including GSTR-2B ITC-hold bills), ahead of the Apr 20 statutory GSTR-3B settlement.`}
              recommendedAction="Click any calendar window below to filter the Payable Ledger table and withhold ITC-non-compliant bills."
              findingTone={cfa.vendorPaymentCalendar.some((s) => s.hasItcHold) ? 'warning' : 'neutral'}
              activeFilterLabel={activeCalendarSlot ? activeCalendarSlot.dateLabel : null}
              onClearFilter={() => setCalendarSlotFilter(null)}
              expandable={false}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {cfa.vendorPaymentCalendar.map((slot) => {
                  const isSelected = calendarSlotFilter === slot.slotId;
                  const isOverdueSlot = slot.slotId === 'cal-overdue';
                  return (
                    <button
                      key={slot.slotId}
                      type="button"
                      onClick={() =>
                        setCalendarSlotFilter((prev) =>
                          prev === slot.slotId ? null : slot.slotId
                        )
                      }
                      className={`text-left p-3.5 rounded-xl border transition-colors space-y-2 cursor-pointer ${
                        isSelected
                          ? 'bg-[#EFF6FF] border-[#2563EB]'
                          : 'bg-white border-[#E4E8EF] hover:bg-[#F5F7FA]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                              isOverdueSlot ? 'text-[#E05260]' : 'text-[#2563EB]'
                            }`}
                          >
                            <Calendar className="w-3 h-3" />
                            {slot.windowLabel}
                          </span>
                          <p className="text-xs font-semibold text-[#14243A] mt-0.5">
                            {slot.dateLabel}
                          </p>
                        </div>
                        <span className="font-mono-num text-sm font-bold text-[#14243A]">
                          {formatINRCompact(slot.totalDue)}
                        </span>
                      </div>

                      <div className="space-y-1 pt-1.5 border-t border-[#E4E8EF] text-[11px]">
                        {slot.items.length === 0 ? (
                          <span className="text-[#64748B]">No bills due in window</span>
                        ) : (
                          slot.items.map((item) => (
                            <div key={item.id} className="flex items-center justify-between gap-2">
                              <span className="text-[#14243A] truncate">
                                {item.vendorOrAuthority}
                                {!item.gstItcEligible && (
                                  <span className="text-[#E05260] font-semibold ml-1">· ITC Hold</span>
                                )}
                              </span>
                              <span className="font-mono-num text-[#64748B] shrink-0">
                                {formatINRCompact(item.amount)}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </AnalyticalChartCard>

            {/* Expected Collections vs Payment Obligations Timeline */}
            <AnalyticalChartCard
              className="lg:col-span-6"
              title="Expected Collections vs Payment Obligations Timeline"
              sourceMeta="8-Week Projected AR Receipts vs AP / Payroll / GST Outflows"
              comparisonTag="Weekly Net Liquidity Gap"
              finding={`Weeks with negative net cash gap require cash reserves from prior weeks; GSTR-3B (Apr W3) and early-April vendor settlements represent peak outflow concentration.`}
              recommendedAction="Time Jindal/Shenzhen bill disbursements immediately after scheduled OEM/hospital NEFT receipts clear."
              onExplain={() => onExplain(analyticsEngine.explainChart('cf-forecast', snapshot))}
              onExpand={() => setExpandedChart('cf-collections-vs-ap')}
              footer={
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#059669]" /> Expected Collections
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#E05260]" /> Payment Obligations
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-0.5 bg-[#14243A]" /> Net Weekly Gap
                  </span>
                </div>
              }
            >
              {renderCollectionsVsApChart('h-64')}
            </AnalyticalChartCard>
          </div>

          {/* DSO & DPO Trends with Documented Formulas */}
          <AnalyticalChartCard
            title="Days Sales Outstanding (DSO) vs Days Payable Outstanding (DPO) Trend"
            sourceMeta="TallyPrime Debtors, Creditors & Monthly Revenue / COGS"
            comparisonTag={`CCC: ${cfa.avgCccDays} days`}
            finding={`Average DSO (${cfa.avgDsoDays} days) exceeds DPO (${cfa.avgDpoDays} days) by ${cfa.avgCccDays} days, requiring working capital financing to bridge customer credit terms vs supplier settlement.`}
            recommendedAction="Click Explain Formula to verify exact numerator/denominator definitions and bring DSO closer to 30 days."
            findingTone={cfa.avgCccDays > 25 ? 'warning' : 'positive'}
            onExplain={() => onExplain(analyticsEngine.explainChart('cf-dso-dpo', snapshot))}
            onExpand={() => setExpandedChart('cf-dso-dpo')}
            footer={
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] bg-[#F5F7FA] p-3 rounded-xl border border-[#E4E8EF]">
                <div>
                  <span className="font-semibold text-[#E05260] block">Documented DSO Formula:</span>
                  <span className="font-mono-num text-[#14243A]">{cfa.dsoFormula}</span>
                </div>
                <div>
                  <span className="font-semibold text-[#0891B2] block">Documented DPO Formula:</span>
                  <span className="font-mono-num text-[#14243A]">{cfa.dpoFormula}</span>
                </div>
              </div>
            }
          >
            {renderDsoDpoChart('h-60')}
          </AnalyticalChartCard>

          {/* Vendor Payables Table */}
          <div className="card-surface overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E4E8EF] flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs text-[#64748B]">
                  TallyPrime Sundry Creditors · Reconciles to {formatINRCompact(cf.totalPayables)}
                </span>
                <h3 className="text-[15px] font-semibold text-[#14243A]">
                  Vendor Bills &amp; GSTR-2B ITC Hold Register ({upcomingPayables.length})
                </h3>
              </div>
              {activeCalendarSlot && (
                <button
                  type="button"
                  onClick={() => setCalendarSlotFilter(null)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Show All Vendor Bills</span>
                </button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#F5F7FA] border-b border-[#E4E8EF] text-[#64748B]">
                    <th className="py-2.5 px-5 font-semibold">
                      <button type="button" onClick={() => toggleApSort('vendorName')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer">
                        <span>Bill &amp; Vendor</span>
                        {sortIcon(apSort.field === 'vendorName', apSort.dir)}
                      </button>
                    </th>
                    <th className="py-2.5 px-3 font-semibold">
                      <button type="button" onClick={() => toggleApSort('dueDate')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer">
                        <span>Due Date</span>
                        {sortIcon(apSort.field === 'dueDate', apSort.dir)}
                      </button>
                    </th>
                    <th className="py-2.5 px-3 font-semibold">ITC Check</th>
                    <th className="py-2.5 px-4 font-semibold text-right">
                      <button type="button" onClick={() => toggleApSort('outstandingAmount')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer ml-auto">
                        <span>Outstanding</span>
                        {sortIcon(apSort.field === 'outstandingAmount', apSort.dir)}
                      </button>
                    </th>
                    <th className="py-2.5 px-5 font-semibold text-right">
                      <button type="button" onClick={() => toggleApSort('overdueDays')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer ml-auto">
                        <span>Status</span>
                        {sortIcon(apSort.field === 'overdueDays', apSort.dir)}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E8EF]">
                  {upcomingPayables.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-xs text-[#64748B]">
                        {activeCalendarSlot?.slotId === 'cal-w3'
                          ? 'Apr 16–22 window holds the statutory GSTR-3B tax remittance (no open vendor bills due).'
                          : 'No vendor bills due in this calendar window.'}
                      </td>
                    </tr>
                  ) : (
                    upcomingPayables.map((b) => (
                      <tr key={b.billId} className="hover:bg-[#F5F7FA]/60">
                        <td className="py-3 px-5">
                          <span className="font-semibold text-[#14243A] block">{b.vendorName}</span>
                          <span className="text-[11px] font-mono-num text-[#64748B]">
                            {b.billId} · {b.ledgerId}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono-num text-[#64748B]">{b.dueDate}</td>
                        <td className="py-3 px-3">
                          <span className={`font-medium ${b.gstItcEligible ? 'text-[#059669]' : 'text-[#E05260]'}`}>
                            {b.gstItcEligible ? 'GSTR-2B OK' : 'ITC Hold'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num font-bold text-[#14243A]">
                          {formatINRCompact(b.outstandingAmount)}
                        </td>
                        <td className="py-3 px-5 text-right font-mono-num">
                          <span className={b.status === 'Overdue' ? 'text-[#E05260] font-semibold' : 'text-[#2563EB] font-medium'}>
                            {b.status}
                            {b.overdueDays > 0 ? ` (${b.overdueDays}d)` : ''}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. CASH & BANK TAB */}
      {activeTab === 'cash-bank' && (
        <div className="space-y-5">
          {/* Bank-wise Liquidity Distribution Stacked Bar (Non-Donut) */}
          <AnalyticalChartCard
            title="Bank-wise Liquidity Distribution & Reserve Allocation"
            sourceMeta="TallyPrime Bank & Liquid FD Ledgers"
            comparisonTag={`Total ${formatINRCompact(cf.closingCash)} · Diff ₹0`}
            finding={`${snapshot.cashPosition.bankAccounts[0]?.bankName || 'Primary Current A/c'} holds ${formatPercent(((snapshot.cashPosition.bankAccounts[0]?.balance || 0) / (cf.closingCash || 1)) * 100, 0)} of corporate cash (${formatINRCompact(snapshot.cashPosition.bankAccounts[0]?.balance || 0)}), backed by liquid sweep and reserve accounts.`}
            recommendedAction="Keep immediate operating Current A/c funded above ₹1.2 Cr for April payroll & GST and sweep excess balances into treasury FD."
            findingTone="positive"
            onExplain={() => onExplain(analyticsEngine.explainKpi(cashKpi, snapshot))}
            onDrillDown={() => setTxDrawerOpen(true)}
            drillDownLabel="Bank Register"
            expandable={false}
          >
            <div className="space-y-4">
              <div className="h-6 w-full rounded-lg overflow-hidden flex bg-[#F1F5F9]">
                {snapshot.cashPosition.bankAccounts.map((acc, idx) => {
                  const share = (acc.balance / (cf.closingCash || 1)) * 100;
                  const colors = ['#14243A', '#2563EB', '#0891B2'];
                  return (
                    <div
                      key={acc.id}
                      style={{ width: `${share}%`, backgroundColor: colors[idx % colors.length] }}
                      className="h-full transition-all"
                      title={`${acc.bankName}: ${formatINRCompact(acc.balance)} (${formatPercent(share, 1)})`}
                    />
                  );
                })}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {snapshot.cashPosition.bankAccounts.map((acc, idx) => {
                  const share = (acc.balance / (cf.closingCash || 1)) * 100;
                  const swatchColors = ['bg-[#14243A]', 'bg-[#2563EB]', 'bg-[#0891B2]'];
                  return (
                    <div key={acc.id} className="p-4 rounded-xl border border-[#E4E8EF] bg-white space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2">
                          <span className={`w-2.5 h-2.5 rounded-xs mt-1 shrink-0 ${swatchColors[idx % swatchColors.length]}`} />
                          <div>
                            <span className="text-[11px] text-[#64748B] block">
                              {acc.accountType} · {acc.maskedNumber}
                            </span>
                            <h3 className="text-sm font-semibold text-[#14243A]">{acc.bankName}</h3>
                          </div>
                        </div>
                        <span className="text-xs font-mono-num font-bold text-[#2563EB]">
                          {formatPercent(share, 0)}
                        </span>
                      </div>
                      <p className="text-2xl font-bold font-mono-num text-[#14243A]">
                        {formatINRCompact(acc.balance)}
                      </p>
                      <div className="flex items-center justify-between text-[11px] font-mono-num text-[#64748B] pt-2 border-t border-[#E4E8EF]">
                        <span>IFSC: {acc.ifsc}</span>
                        <span className="inline-flex items-center gap-1 text-[#059669] font-sans font-medium">
                          <Landmark className="w-3 h-3" />
                          Reconciled
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </AnalyticalChartCard>

          <div className="card-surface p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              {cfa.shortfallWeeksCount > 0 ? (
                <AlertTriangle className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-[#059669] shrink-0 mt-0.5" />
              )}
              <div>
                <h3 className="text-sm font-semibold text-[#14243A]">
                  100% Bank-to-Balance-Sheet Tie-Out Verified
                </h3>
                <p className="text-xs text-[#64748B]">
                  Sum of {snapshot.cashPosition.bankAccounts.length} corporate bank &amp; FD accounts equals closing cash ({formatINRCompact(cf.closingCash)}) and Balance Sheet Cash &amp; Bank.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTxDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E4E8EF] hover:bg-[#F5F7FA] text-xs font-semibold text-[#14243A] cursor-pointer"
            >
              <FileSearch className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>Open Bank &amp; Cash Register</span>
            </button>
          </div>
        </div>
      )}

      {/* Fullscreen Chart Modal */}
      <ChartExpandModal
        isOpen={expandedChart !== null}
        onClose={() => setExpandedChart(null)}
        title={
          expandedChart === 'cf-forecast'
            ? 'Weekly Liquidity Forecast vs Minimum Safety Cash Threshold'
            : expandedChart === 'cf-waterfall'
            ? 'Opening-to-Closing Cash Movement Waterfall'
            : expandedChart === 'cf-area'
            ? 'Cash Inflow vs Outflow Stacked Area (Actual vs Projected)'
            : expandedChart === 'cf-priority'
            ? 'Customer Collection Priority Matrix'
            : expandedChart === 'cf-efficiency'
            ? 'Collection Efficiency Trend'
            : expandedChart === 'cf-collections-vs-ap'
            ? 'Expected Collections vs Payment Obligations Timeline'
            : 'DSO vs DPO & Cash Conversion Cycle'
        }
        subtitle={`${snapshot.company.name} · ${snapshot.periodLabel}`}
        finding={
          expandedChart === 'cf-forecast'
            ? `Minimum threshold is ${formatINRCompact(cfa.minCashThreshold)}; lowest projected cash is ${formatINRCompact(cfa.minProjectedCash)} in ${cfa.minProjectedWeekLabel}.`
            : expandedChart === 'cf-dso-dpo'
            ? `${cfa.dsoFormula} | ${cfa.dpoFormula}`
            : undefined
        }
        onExplain={
          expandedChart
            ? () => {
                if (expandedChart === 'cf-waterfall') {
                  onExplain(analyticsEngine.explainKpi(cashKpi, snapshot));
                } else {
                  const topicId =
                    expandedChart === 'cf-area' || expandedChart === 'cf-collections-vs-ap'
                      ? 'cf-forecast'
                      : expandedChart;
                  onExplain(analyticsEngine.explainChart(topicId, snapshot));
                }
              }
            : undefined
        }
      >
        {expandedChart === 'cf-forecast' && renderForecastChart('h-[430px]')}
        {expandedChart === 'cf-waterfall' && renderWaterfallChart('h-[430px]')}
        {expandedChart === 'cf-area' && renderStackedAreaChart('h-[430px]')}
        {expandedChart === 'cf-priority' && renderPriorityScatterChart('h-[430px]')}
        {expandedChart === 'cf-efficiency' && renderEfficiencyChart('h-[430px]')}
        {expandedChart === 'cf-collections-vs-ap' && renderCollectionsVsApChart('h-[430px]')}
        {expandedChart === 'cf-dso-dpo' && renderDsoDpoChart('h-[430px]')}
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
        title="Cash Receipts & Vendor Bills Register"
        subtitle={`${snapshot.company.shortName} · ${snapshot.periodLabel}`}
        rows={cashTransactions}
        onSelectCustomer={(cid) => {
          setTxDrawerOpen(false);
          setSelectedCustomerId(cid);
        }}
      />
    </div>
  );
};
