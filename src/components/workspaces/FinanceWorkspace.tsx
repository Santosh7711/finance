import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, ChevronRight, FileSearch, HelpCircle } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { analyticsEngine } from '../../services/analyticsEngine';
import { DashboardSnapshot, ExplainableTopic } from '../../types/finsight';
import { exportToCsv } from '../../utils/csvExport';
import {
  formatINRChartAxis,
  formatINRCompact,
  formatPercent,
  formatSignedBps,
  formatSignedPercent,
} from '../../utils/formatters';
import { TransactionDrawer, TransactionRow } from '../drawers/TransactionDrawer';
import {
  InsightsPanel,
  SimpleKpi,
  WaterfallChartCard,
  WorkspaceHeader,
  WorkspaceKpiStrip,
} from './WorkspaceShared';

interface FinanceWorkspaceProps {
  snapshot: DashboardSnapshot;
  requestedTab?: string;
  onAskAI: (prompt: string) => void;
  onBackHome: () => void;
  onExplain: (topic: ExplainableTopic) => void;
}

type FinanceTab = 'overview' | 'pnl' | 'balance-sheet' | 'expenses' | 'gst' | 'departments';
type DeptSortField = 'departmentName' | 'headcount' | 'actual' | 'budget' | 'sharePct' | 'variancePct';

const FINANCE_TABS: { id: FinanceTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'pnl', label: 'Profit & Loss' },
  { id: 'balance-sheet', label: 'Balance Sheet' },
  { id: 'expenses', label: 'Expenses' },
  { id: 'gst', label: 'GST & Tax' },
  { id: 'departments', label: 'Departments' },
];

const DONUT_COLORS = ['#14243A', '#2563EB', '#0891B2', '#059669', '#F59E0B', '#64748B'];

export const FinanceWorkspace: React.FC<FinanceWorkspaceProps> = ({
  snapshot,
  requestedTab,
  onAskAI,
  onBackHome,
  onExplain,
}) => {
  const [activeTab, setActiveTab] = useState<FinanceTab>('overview');
  const [expandedPnl, setExpandedPnl] = useState<Record<string, boolean>>({
    'pnl-rev': true,
    'pnl-opex-dept': true,
  });
  const [expandedBs, setExpandedBs] = useState<Record<string, boolean>>({
    'bs-ca': true,
    'bs-cl': true,
    'bs-eq': true,
  });
  const [txDrawerOpen, setTxDrawerOpen] = useState(false);
  const [deptSort, setDeptSort] = useState<{ field: DeptSortField; dir: 'asc' | 'desc' }>({
    field: 'actual',
    dir: 'desc',
  });

  useEffect(() => {
    if (requestedTab && FINANCE_TABS.some((t) => t.id === requestedTab)) {
      setActiveTab(requestedTab as FinanceTab);
    }
  }, [requestedTab]);

  const sortedDepartments = useMemo(() => {
    const mult = deptSort.dir === 'asc' ? 1 : -1;
    return [...snapshot.departmentExpenses].sort((a, b) => {
      if (deptSort.field === 'departmentName') return a.departmentName.localeCompare(b.departmentName) * mult;
      return (a[deptSort.field] - b[deptSort.field]) * mult;
    });
  }, [snapshot.departmentExpenses, deptSort]);

  const toggleDeptSort = (field: DeptSortField) => {
    setDeptSort((prev) =>
      prev.field === field
        ? { field, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { field, dir: field === 'departmentName' ? 'asc' : 'desc' }
    );
  };

  const renderDeptSortIcon = (field: DeptSortField) => {
    if (deptSort.field !== field) return <ArrowUpDown className="w-3 h-3 opacity-50" />;
    return deptSort.dir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-[#2563EB]" />
    ) : (
      <ArrowDown className="w-3 h-3 text-[#2563EB]" />
    );
  };

  const revKpi = snapshot.kpis.find((k) => k.id === 'revenue')!;
  const gpKpi = snapshot.kpis.find((k) => k.id === 'grossProfit')!;
  const npKpi = snapshot.kpis.find((k) => k.id === 'netProfit')!;
  const marginKpi = snapshot.kpis.find((k) => k.id === 'netMargin')!;

  const ebitdaRow = snapshot.pnlRows.find((r) => r.id === 'pnl-ebitda')!;
  const bs = snapshot.balanceSheet;

  const financeKpis: SimpleKpi[] = [
    {
      label: 'Revenue (GST Excl.)',
      value: revKpi.formattedValue,
      delta: revKpi.deltaLabel,
      source: 'TallyPrime',
      tone: revKpi.sentiment === 'positive' ? 'positive' : 'negative',
      subtext: 'Taxable invoiced revenue',
      onExplain: () => onExplain(analyticsEngine.explainKpi(revKpi, snapshot)),
    },
    {
      label: 'Gross Profit',
      value: gpKpi.formattedValue,
      delta: `${formatPercent((gpKpi.value / (revKpi.value || 1)) * 100)} gross margin`,
      source: 'TallyPrime',
      tone: gpKpi.sentiment === 'positive' ? 'positive' : 'warning',
      subtext: 'After material & job work',
      onExplain: () => onExplain(analyticsEngine.explainKpi(gpKpi, snapshot)),
    },
    {
      label: 'EBITDA',
      value: formatINRCompact(ebitdaRow.actual),
      delta: `${formatSignedPercent(ebitdaRow.variancePct)} ${snapshot.comparisonLabel}`,
      source: 'TallyPrime',
      tone: ebitdaRow.variancePct >= 0 ? 'positive' : 'warning',
      subtext: `${formatPercent((ebitdaRow.actual / (revKpi.value || 1)) * 100)} EBITDA margin`,
    },
    {
      label: 'Net Profit (PAT)',
      value: npKpi.formattedValue,
      delta: `${marginKpi.formattedValue} margin (${formatSignedBps(marginKpi.deltaPct)})`,
      source: 'TallyPrime',
      tone: npKpi.sentiment === 'positive' ? 'positive' : npKpi.sentiment === 'warning' ? 'warning' : 'negative',
      subtext: `Unallocated: ${formatINRCompact(snapshot.unallocatedCorporateCost)}`,
      onExplain: () => onExplain(analyticsEngine.explainKpi(npKpi, snapshot)),
    },
    {
      label: 'Working Capital',
      value: formatINRCompact(bs.workingCapital),
      delta: `Current Ratio ${bs.currentRatio.toFixed(2)}x`,
      source: 'TallyPrime',
      tone: bs.currentRatio >= 1.5 ? 'positive' : 'warning',
      subtext: `Quick Ratio ${bs.quickRatio.toFixed(2)}x`,
      onExplain: () =>
        onExplain({
          id: 'explain-wc',
          title: 'Net Working Capital & Liquidity',
          source: 'TallyPrime · Schedule III Balance Sheet',
          currentValue: formatINRCompact(bs.workingCapital),
          formula: 'Working Capital = Total Current Assets − Total Current Liabilities',
          calculationSteps: [
            `Total Current Assets: ${formatINRCompact(bs.assets.totalCurrent)}`,
            `Less Total Current Liabilities: −${formatINRCompact(bs.liabilitiesAndEquity.totalCurrentLiabilities)}`,
            `Net Working Capital: ${formatINRCompact(bs.workingCapital)}`,
            `Current Ratio: ${bs.currentRatio.toFixed(2)}x · Quick Ratio: ${bs.quickRatio.toFixed(2)}x`,
          ],
          comparisonLabel: 'Balance Sheet Check',
          comparisonValue: `Diff ₹${bs.reconciliationDiff}`,
          deltaSummary: 'Assets === Liabilities + Equity',
          contributingFactors: bs.assets.current.map((a) => ({
            factor: a.label,
            impact: formatINRCompact(a.amount),
            direction: 'positive',
          })),
          supportingRecords: bs.liabilitiesAndEquity.currentLiabilities.map((l) => ({
            label: l.label,
            detail: l.note,
            value: formatINRCompact(l.amount),
          })),
          followUpPrompt: `Analyze working capital and liquidity ratios for ${snapshot.company.shortName}.`,
        }),
    },
  ];

  // Build searchable Tally ledger & payment/invoice transactions for drill-down
  const ledgerTransactions: TransactionRow[] = useMemo(() => {
    const invTx: TransactionRow[] = snapshot.invoices.map((inv) => ({
      id: inv.invoiceId,
      date: inv.issueDate,
      party: inv.customerName,
      reference: `Due ${inv.dueDate}`,
      categoryOrLedger: '4001 · Domestic Sales (GST Excl.)',
      status: inv.status,
      amount: inv.taxableAmount,
      outstanding: inv.outstandingAmount,
      overdueDays: inv.overdueDays,
      source: 'TallyPrime',
      customerId: inv.customerId,
    }));

    const billTx: TransactionRow[] = snapshot.vendorBills.map((b) => ({
      id: b.billId,
      date: b.issueDate,
      party: b.vendorName,
      reference: b.gstItcEligible ? 'GSTR-2B Eligible' : 'ITC Watch',
      categoryOrLedger: b.ledgerId,
      status: b.status,
      amount: b.totalAmount,
      outstanding: b.outstandingAmount,
      overdueDays: b.overdueDays,
      source: 'TallyPrime',
    }));

    return [...invTx, ...billTx].sort((a, b) => b.date.localeCompare(a.date));
  }, [snapshot]);

  const handleExportCsv = () => {
    if (activeTab === 'pnl' || activeTab === 'overview') {
      const flatRows: (string | number)[][] = [];
      snapshot.pnlRows.forEach((row) => {
        flatRows.push([
          row.label,
          row.source,
          row.actual,
          row.comparison,
          row.varianceAmount,
          row.variancePct.toFixed(2),
        ]);
        row.children?.forEach((ch) => {
          flatRows.push([
            `  ${ch.label}`,
            ch.source,
            ch.actual,
            ch.comparison,
            ch.varianceAmount,
            ch.variancePct.toFixed(2),
          ]);
        });
      });
      exportToCsv(
        `${snapshot.company.shortName}_pnl_${snapshot.periodLabel}.csv`,
        ['Line Item', 'Source', 'Actual (INR)', 'Comparison (INR)', 'Variance (INR)', 'Variance %'],
        flatRows
      );
      return;
    }

    if (activeTab === 'balance-sheet') {
      const rows: (string | number)[][] = [
        ['ASSETS — Non-Current', '', '', ''],
        ...bs.assets.nonCurrent.map((a) => [a.label, a.amount, a.priorAmount, a.note]),
        ['ASSETS — Current', '', '', ''],
        ...bs.assets.current.map((a) => [a.label, a.amount, a.priorAmount, a.note]),
        ['Total Assets', bs.assets.totalAssets, '', 'Reconciled'],
        ['EQUITY & LIABILITIES — Equity', '', '', ''],
        ...bs.liabilitiesAndEquity.equity.map((e) => [e.label, e.amount, e.priorAmount, e.note]),
        ['Non-Current Liabilities', '', '', ''],
        ...bs.liabilitiesAndEquity.nonCurrentLiabilities.map((l) => [l.label, l.amount, l.priorAmount, l.note]),
        ['Current Liabilities', '', '', ''],
        ...bs.liabilitiesAndEquity.currentLiabilities.map((l) => [l.label, l.amount, l.priorAmount, l.note]),
        ['Total Liabilities & Equity', bs.liabilitiesAndEquity.totalLiabilitiesAndEquity, '', 'Reconciled'],
      ];
      exportToCsv(
        `${snapshot.company.shortName}_balance_sheet.csv`,
        ['Account', 'Current (INR)', 'Prior (INR)', 'Note'],
        rows
      );
      return;
    }

    if (activeTab === 'expenses') {
      exportToCsv(
        `${snapshot.company.shortName}_expenses.csv`,
        ['Code', 'Ledger', 'Group', 'Actual (INR)', 'Budget (INR)', 'Variance (INR)', 'Variance %'],
        snapshot.ledgerExpenses.map((l) => [
          l.code,
          l.name,
          l.group,
          l.actual,
          l.budget,
          l.varianceAmount,
          l.variancePct.toFixed(1),
        ])
      );
      return;
    }

    if (activeTab === 'gst') {
      exportToCsv(
        `${snapshot.company.shortName}_gst_summary.csv`,
        ['Month', 'Output GST (INR)', 'Input Tax Credit (INR)', 'Net Payable (INR)'],
        snapshot.gstSummary.monthlyGst.map((g) => [g.label, g.output, g.itc, g.netPayable])
      );
      return;
    }

    exportToCsv(
      `${snapshot.company.shortName}_departments.csv`,
      ['Department', 'Head', 'Headcount', 'Actual (INR)', 'Budget (INR)', 'Variance %'],
      [
        ...snapshot.departmentExpenses.map((d) => [
          d.departmentName,
          d.head,
          d.headcount,
          d.actual,
          d.budget,
          d.variancePct.toFixed(1),
        ]),
        [
          'Unallocated Corporate Overheads',
          'Corporate',
          0,
          snapshot.unallocatedCorporateCost,
          snapshot.unallocatedCorporateBudget,
          (((snapshot.unallocatedCorporateCost - snapshot.unallocatedCorporateBudget) /
            (snapshot.unallocatedCorporateBudget || 1)) *
            100).toFixed(1),
        ],
      ]
    );
  };

  const summaryFinding =
    snapshot.company.id === 'COMP-KPE'
      ? `TallyPrime books show ${revKpi.formattedValue} GST-exclusive revenue (${formatSignedPercent(revKpi.deltaPct)} ${snapshot.comparisonLabel}), with net margin compressed to ${marginKpi.formattedValue} due to alloy COGS and Q3 freight/ERP spikes.`
      : `TallyPrime books show ${revKpi.formattedValue} GST-exclusive revenue and ${marginKpi.formattedValue} net margin, supported by a ${bs.currentRatio.toFixed(2)}x current ratio and ${formatINRCompact(bs.workingCapital)} working capital.`;

  return (
    <div className="space-y-5">
      <WorkspaceHeader
        title="Finance"
        sourceLabel={`TallyPrime General Ledger (${snapshot.company.tallyCompanyCode}) · ${snapshot.periodLabel}`}
        summaryFinding={summaryFinding}
        tabs={FINANCE_TABS}
        activeTab={activeTab}
        onSelectTab={(id) => setActiveTab(id as FinanceTab)}
        onExportCsv={handleExportCsv}
        onAskAI={() =>
          onAskAI(`Analyze Finance P&L, Balance Sheet ratios, and expense variances for ${snapshot.company.shortName}.`)
        }
        onBackHome={onBackHome}
      />

      <WorkspaceKpiStrip items={financeKpis} />

      {/* 1. OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7">
              <WaterfallChartCard
                title="Profit Waterfall (GST-Exclusive Revenue to Net PAT)"
                subtitle="TallyPrime Margin Bridge · Direct Costs, Allocated Opex & Unallocated Overheads"
                steps={snapshot.profitWaterfall}
                reconciliationLabel={`Net PAT: ${npKpi.formattedValue} (${marginKpi.formattedValue})`}
                onExplain={() => onExplain(analyticsEngine.explainKpi(npKpi, snapshot))}
              />
            </div>

            <div className="lg:col-span-5 card-surface p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div>
                    <span className="text-xs text-[#64748B]">TallyPrime Margin Trajectory</span>
                    <h3 className="text-[15px] font-semibold text-[#14243A]">
                      Gross Margin % vs Net Margin %
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onExplain(analyticsEngine.explainKpi(marginKpi, snapshot))}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer shrink-0"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>Explain this</span>
                  </button>
                </div>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={snapshot.monthlySeries}
                      margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        axisLine={{ stroke: '#E4E8EF' }}
                        tickLine={false}
                      />
                      <YAxis
                        tickFormatter={(v) => `${v}%`}
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        content={({ active, payload, label }) => {
                          if (!active || !payload?.length) return null;
                          const row = payload[0].payload;
                          return (
                            <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs">
                              <p className="font-semibold text-[#14243A] mb-1">{label}</p>
                              <p className="font-mono-num text-[#2563EB]">
                                Gross Margin: {formatPercent(row.grossMarginPct)}
                              </p>
                              <p className="font-mono-num text-[#059669]">
                                Net Margin: {formatPercent(row.netMarginPct)}
                              </p>
                            </div>
                          );
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="grossMarginPct"
                        stroke="#2563EB"
                        strokeWidth={2.25}
                        dot={{ r: 2.5 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="netMarginPct"
                        stroke="#059669"
                        strokeWidth={2.25}
                        dot={{ r: 2.5 }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E4E8EF] flex items-center justify-between text-xs">
                <div className="flex items-center gap-4 text-[#64748B]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-0.5 bg-[#2563EB]" /> Gross %
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-0.5 bg-[#059669]" /> Net %
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setTxDrawerOpen(true)}
                  className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
                >
                  <FileSearch className="w-3.5 h-3.5" />
                  <span>Inspect Ledger Vouchers</span>
                </button>
              </div>
            </div>
          </div>

          <InsightsPanel
            heading="Financial Storytelling & Ledger Insights"
            insights={[
              {
                source: 'TallyPrime P&L',
                title: 'Direct Cost vs Operating Leverage',
                detail: `Direct COGS absorbed ${formatPercent((snapshot.profitWaterfall[1].value * -1 / (revKpi.value || 1)) * 100)} of GST-exclusive revenue, leaving ${gpKpi.formattedValue} gross profit before department and unallocated overheads.`,
              },
              {
                source: 'Cost Accounting Rule',
                title: 'Unallocated Overheads Kept Separate',
                detail: `${formatINRCompact(snapshot.unallocatedCorporateCost)} in audit, insurance, and corporate retainers is isolated from department budgets so operational owners are measured strictly on controllable spend.`,
              },
              {
                source: 'Balance Sheet Check',
                title: 'Full Trial Balance Reconciliation',
                detail: `Total Assets (${formatINRCompact(bs.assets.totalAssets)}) equal Liabilities + Equity (${formatINRCompact(bs.liabilitiesAndEquity.totalLiabilitiesAndEquity)}) with ₹${bs.reconciliationDiff} variance.`,
              },
            ]}
          />
        </div>
      )}

      {/* 2. PROFIT & LOSS TAB */}
      {activeTab === 'pnl' && (
        <div className="space-y-5">
          <div className="card-surface overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E4E8EF] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-semibold text-[#14243A]">
                  Expandable Income Statement (Profit &amp; Loss)
                </h2>
                <p className="text-xs text-[#64748B]">
                  GST-exclusive revenue · Click rows with arrows to expand category and department ledgers
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTxDrawerOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E4E8EF] hover:bg-[#F5F7FA] text-xs font-medium text-[#14243A] cursor-pointer"
              >
                <FileSearch className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>View Supporting Vouchers</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#F5F7FA] border-b border-[#E4E8EF] text-[#64748B]">
                    <th className="py-2.5 px-5 font-semibold">Particulars</th>
                    <th className="py-2.5 px-3 font-semibold">Source</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Current Period</th>
                    <th className="py-2.5 px-4 font-semibold text-right">
                      {snapshot.comparisonLabel}
                    </th>
                    <th className="py-2.5 px-4 font-semibold text-right">Variance (₹)</th>
                    <th className="py-2.5 px-5 font-semibold text-right">Variance %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E8EF]">
                  {snapshot.pnlRows.map((row) => {
                    const hasChildren = !!(row.children && row.children.length > 0);
                    const isOpen = !!expandedPnl[row.id];
                    const isCostRow =
                      row.id === 'pnl-cogs' ||
                      row.id === 'pnl-opex-dept' ||
                      row.id === 'pnl-unalloc' ||
                      row.id === 'pnl-da';
                    const favorable = isCostRow
                      ? row.varianceAmount <= 0
                      : row.varianceAmount >= 0;

                    return (
                      <React.Fragment key={row.id}>
                        <tr
                          onClick={() =>
                            hasChildren &&
                            setExpandedPnl((prev) => ({ ...prev, [row.id]: !prev[row.id] }))
                          }
                          className={`${
                            row.isHighlight
                              ? 'bg-[#F5F7FA] font-semibold'
                              : row.isSubtotal
                              ? 'bg-slate-50/70 font-semibold'
                              : 'bg-white'
                          } ${hasChildren ? 'cursor-pointer hover:bg-[#F5F7FA]' : ''}`}
                        >
                          <td className="py-3 px-5 text-[#14243A] flex items-center gap-2">
                            {hasChildren ? (
                              isOpen ? (
                                <ChevronDown className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                              )
                            ) : (
                              <span className="w-3.5 shrink-0" />
                            )}
                            <span>{row.label}</span>
                          </td>
                          <td className="py-3 px-3 text-[#64748B]">{row.source}</td>
                          <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#14243A]">
                            {formatINRCompact(row.actual)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono-num text-[#64748B]">
                            {formatINRCompact(row.comparison)}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono-num font-medium ${
                              favorable ? 'text-[#059669]' : 'text-[#E05260]'
                            }`}
                          >
                            {row.varianceAmount >= 0 ? '+' : ''}
                            {formatINRCompact(row.varianceAmount)}
                          </td>
                          <td
                            className={`py-3 px-5 text-right font-mono-num font-semibold ${
                              favorable ? 'text-[#059669]' : 'text-[#E05260]'
                            }`}
                          >
                            {formatSignedPercent(row.variancePct)}
                          </td>
                        </tr>

                        {hasChildren &&
                          isOpen &&
                          row.children!.map((child) => (
                            <tr key={child.id} className="bg-white hover:bg-[#F5F7FA]/50">
                              <td className="py-2.5 pl-12 pr-5 text-[#64748B]">{child.label}</td>
                              <td className="py-2.5 px-3 text-[#64748B]">{child.source}</td>
                              <td className="py-2.5 px-4 text-right font-mono-num text-[#14243A]">
                                {formatINRCompact(child.actual)}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono-num text-[#64748B]">
                                {formatINRCompact(child.comparison)}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono-num text-[#64748B]">
                                {child.varianceAmount >= 0 ? '+' : ''}
                                {formatINRCompact(child.varianceAmount)}
                              </td>
                              <td className="py-2.5 px-5 text-right font-mono-num text-[#64748B]">
                                {formatSignedPercent(child.variancePct)}
                              </td>
                            </tr>
                          ))}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. BALANCE SHEET TAB */}
      {activeTab === 'balance-sheet' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Assets Side */}
            <div className="lg:col-span-6 card-surface overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E4E8EF] flex items-center justify-between">
                <div>
                  <span className="text-xs text-[#64748B]">TallyPrime Schedule III</span>
                  <h2 className="text-[15px] font-semibold text-[#14243A]">Assets</h2>
                </div>
                <span className="text-sm font-bold font-mono-num text-[#14243A]">
                  {formatINRCompact(bs.assets.totalAssets)}
                </span>
              </div>

              <div className="divide-y divide-[#E4E8EF] text-xs">
                {/* Non-current Assets */}
                <button
                  type="button"
                  onClick={() => setExpandedBs((p) => ({ ...p, 'bs-nca': !p['bs-nca'] }))}
                  className="w-full px-5 py-3 bg-[#F5F7FA] flex items-center justify-between font-semibold text-[#14243A]"
                >
                  <span className="flex items-center gap-1.5">
                    {expandedBs['bs-nca'] ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                    Non-Current Assets
                  </span>
                  <span className="font-mono-num">{formatINRCompact(bs.assets.totalNonCurrent)}</span>
                </button>
                {expandedBs['bs-nca'] &&
                  bs.assets.nonCurrent.map((item) => (
                    <div key={item.id} className="px-5 py-2.5 pl-9 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-medium text-[#14243A]">{item.label}</p>
                        <p className="text-[11px] text-[#64748B]">{item.note}</p>
                      </div>
                      <span className="font-mono-num font-semibold text-[#14243A]">
                        {formatINRCompact(item.amount)}
                      </span>
                    </div>
                  ))}

                {/* Current Assets */}
                <button
                  type="button"
                  onClick={() => setExpandedBs((p) => ({ ...p, 'bs-ca': !p['bs-ca'] }))}
                  className="w-full px-5 py-3 bg-[#F5F7FA] flex items-center justify-between font-semibold text-[#14243A]"
                >
                  <span className="flex items-center gap-1.5">
                    {expandedBs['bs-ca'] ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                    Current Assets
                  </span>
                  <span className="font-mono-num">{formatINRCompact(bs.assets.totalCurrent)}</span>
                </button>
                {expandedBs['bs-ca'] &&
                  bs.assets.current.map((item) => (
                    <div key={item.id} className="px-5 py-2.5 pl-9 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-medium text-[#14243A]">{item.label}</p>
                        <p className="text-[11px] text-[#64748B]">{item.note}</p>
                      </div>
                      <span className="font-mono-num font-semibold text-[#14243A]">
                        {formatINRCompact(item.amount)}
                      </span>
                    </div>
                  ))}
              </div>
            </div>

            {/* Liabilities & Equity Side */}
            <div className="lg:col-span-6 card-surface overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E4E8EF] flex items-center justify-between">
                <div>
                  <span className="text-xs text-[#64748B]">
                    Reconciled · Diff: ₹{bs.reconciliationDiff}
                  </span>
                  <h2 className="text-[15px] font-semibold text-[#14243A]">
                    Liabilities &amp; Equity
                  </h2>
                </div>
                <span className="text-sm font-bold font-mono-num text-[#14243A]">
                  {formatINRCompact(bs.liabilitiesAndEquity.totalLiabilitiesAndEquity)}
                </span>
              </div>

              <div className="divide-y divide-[#E4E8EF] text-xs">
                {/* Equity */}
                <button
                  type="button"
                  onClick={() => setExpandedBs((p) => ({ ...p, 'bs-eq': !p['bs-eq'] }))}
                  className="w-full px-5 py-3 bg-[#F5F7FA] flex items-center justify-between font-semibold text-[#14243A]"
                >
                  <span className="flex items-center gap-1.5">
                    {expandedBs['bs-eq'] ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                    Shareholders&apos; Equity
                  </span>
                  <span className="font-mono-num">
                    {formatINRCompact(bs.liabilitiesAndEquity.totalEquity)}
                  </span>
                </button>
                {expandedBs['bs-eq'] &&
                  bs.liabilitiesAndEquity.equity.map((item) => (
                    <div key={item.id} className="px-5 py-2.5 pl-9 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-medium text-[#14243A]">{item.label}</p>
                        <p className="text-[11px] text-[#64748B]">{item.note}</p>
                      </div>
                      <span className="font-mono-num font-semibold text-[#14243A]">
                        {formatINRCompact(item.amount)}
                      </span>
                    </div>
                  ))}

                {/* Non-current Liabilities */}
                <button
                  type="button"
                  onClick={() => setExpandedBs((p) => ({ ...p, 'bs-ncl': !p['bs-ncl'] }))}
                  className="w-full px-5 py-3 bg-[#F5F7FA] flex items-center justify-between font-semibold text-[#14243A]"
                >
                  <span className="flex items-center gap-1.5">
                    {expandedBs['bs-ncl'] ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                    Non-Current Liabilities
                  </span>
                  <span className="font-mono-num">
                    {formatINRCompact(bs.liabilitiesAndEquity.totalNonCurrentLiabilities)}
                  </span>
                </button>
                {expandedBs['bs-ncl'] &&
                  bs.liabilitiesAndEquity.nonCurrentLiabilities.map((item) => (
                    <div key={item.id} className="px-5 py-2.5 pl-9 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-medium text-[#14243A]">{item.label}</p>
                        <p className="text-[11px] text-[#64748B]">{item.note}</p>
                      </div>
                      <span className="font-mono-num font-semibold text-[#14243A]">
                        {formatINRCompact(item.amount)}
                      </span>
                    </div>
                  ))}

                {/* Current Liabilities */}
                <button
                  type="button"
                  onClick={() => setExpandedBs((p) => ({ ...p, 'bs-cl': !p['bs-cl'] }))}
                  className="w-full px-5 py-3 bg-[#F5F7FA] flex items-center justify-between font-semibold text-[#14243A]"
                >
                  <span className="flex items-center gap-1.5">
                    {expandedBs['bs-cl'] ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                    Current Liabilities
                  </span>
                  <span className="font-mono-num">
                    {formatINRCompact(bs.liabilitiesAndEquity.totalCurrentLiabilities)}
                  </span>
                </button>
                {expandedBs['bs-cl'] &&
                  bs.liabilitiesAndEquity.currentLiabilities.map((item) => (
                    <div key={item.id} className="px-5 py-2.5 pl-9 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-medium text-[#14243A]">{item.label}</p>
                        <p className="text-[11px] text-[#64748B]">{item.note}</p>
                      </div>
                      <span className="font-mono-num font-semibold text-[#14243A]">
                        {formatINRCompact(item.amount)}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          </div>

          {/* Liquidity Ratios Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="card-surface p-4">
              <span className="text-xs text-[#64748B]">Net Working Capital</span>
              <p className="text-lg font-bold font-mono-num text-[#14243A] mt-1">
                {formatINRCompact(bs.workingCapital)}
              </p>
            </div>
            <div className="card-surface p-4">
              <span className="text-xs text-[#64748B]">Current Ratio</span>
              <p className="text-lg font-bold font-mono-num text-[#059669] mt-1">
                {bs.currentRatio.toFixed(2)}x
              </p>
            </div>
            <div className="card-surface p-4">
              <span className="text-xs text-[#64748B]">Quick Ratio</span>
              <p className="text-lg font-bold font-mono-num text-[#0891B2] mt-1">
                {bs.quickRatio.toFixed(2)}x
              </p>
            </div>
            <div className="card-surface p-4">
              <span className="text-xs text-[#64748B]">Debt to Equity</span>
              <p className="text-lg font-bold font-mono-num text-[#14243A] mt-1">
                {bs.debtToEquity.toFixed(2)}x
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 4. EXPENSES TAB */}
      {activeTab === 'expenses' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 card-surface p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <span className="text-xs text-[#64748B]">TallyPrime Indirect Ledgers</span>
                  <h2 className="text-[15px] font-semibold text-[#14243A]">
                    Expense Drivers: Actual vs Approved Budget
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setTxDrawerOpen(true)}
                  className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
                >
                  Inspect Bills
                </button>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={snapshot.ledgerExpenses}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 20, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" horizontal={false} />
                    <XAxis
                      type="number"
                      tickFormatter={formatINRChartAxis}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={150}
                      tick={{ fontSize: 11, fill: '#14243A' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const row = payload[0].payload;
                        return (
                          <div className="bg-white border border-[#E4E8EF] rounded-xl shadow-lg p-3 text-xs">
                            <p className="font-semibold text-[#14243A] mb-1">
                              {row.code} · {row.name}
                            </p>
                            <p className="font-mono-num">Actual: {formatINRCompact(row.actual)}</p>
                            <p className="font-mono-num text-[#64748B]">
                              Budget: {formatINRCompact(row.budget)}
                            </p>
                            <p
                              className={`font-mono-num font-semibold mt-1 ${
                                row.variancePct > 8 ? 'text-[#E05260]' : 'text-[#059669]'
                              }`}
                            >
                              Variance: {formatSignedPercent(row.variancePct)}
                            </p>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="budget" name="Budget" fill="#CBD5E1" radius={[0, 4, 4, 0]} barSize={10} />
                    <Bar dataKey="actual" name="Actual" radius={[0, 4, 4, 0]} barSize={10}>
                      {snapshot.ledgerExpenses.map((entry) => (
                        <Cell
                          key={entry.ledgerId}
                          fill={entry.isAnomaly ? '#E05260' : '#2563EB'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 card-surface p-5">
              <span className="text-xs text-[#64748B]">Cost Mix Share</span>
              <h2 className="text-[15px] font-semibold text-[#14243A] mb-2">
                Operating Expense Distribution
              </h2>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={snapshot.ledgerExpenses}
                      dataKey="actual"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={2}
                    >
                      {snapshot.ledgerExpenses.map((entry, idx) => (
                        <Cell
                          key={entry.ledgerId}
                          fill={DONUT_COLORS[idx % DONUT_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val) => formatINRCompact(Number(val ?? 0))}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="divide-y divide-[#E4E8EF] text-xs mt-2">
                {snapshot.ledgerExpenses.map((l, idx) => (
                  <div key={l.ledgerId} className="py-2 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 truncate text-[#14243A]">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                      />
                      <span className="truncate">{l.name}</span>
                    </span>
                    <span className="font-mono-num font-semibold text-[#14243A] shrink-0">
                      {formatINRCompact(l.actual)}{' '}
                      <span
                        className={`text-[11px] ${
                          l.isAnomaly ? 'text-[#E05260]' : 'text-[#64748B]'
                        }`}
                      >
                        ({formatSignedPercent(l.variancePct)})
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. GST & TAX TAB */}
      {activeTab === 'gst' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="card-surface p-4">
              <span className="text-xs text-[#64748B]">Output GST Liability</span>
              <p className="text-xl font-bold font-mono-num text-[#14243A] mt-1">
                {formatINRCompact(snapshot.gstSummary.output)}
              </p>
              <span className="text-[11px] text-[#64748B]">GSTIN: {snapshot.company.gstin}</span>
            </div>
            <div className="card-surface p-4">
              <span className="text-xs text-[#64748B]">Eligible Input Credit (ITC)</span>
              <p className="text-xl font-bold font-mono-num text-[#0891B2] mt-1">
                {formatINRCompact(snapshot.gstSummary.inputCredit)}
              </p>
              <span className="text-[11px] text-[#64748B]">Reconciled GSTR-2B</span>
            </div>
            <div className="card-surface p-4">
              <span className="text-xs text-[#64748B]">Net Cash GST Payable</span>
              <p className="text-xl font-bold font-mono-num text-[#14243A] mt-1">
                {formatINRCompact(snapshot.gstSummary.netPayable)}
              </p>
              <span className="text-[11px] text-[#64748B]">Output minus eligible ITC</span>
            </div>
            <div className="card-surface p-4">
              <span className="text-xs text-[#64748B]">ITC at Compliance Risk</span>
              <p className="text-xl font-bold font-mono-num text-[#E05260] mt-1">
                {formatINRCompact(snapshot.gstSummary.blockedItcRisk)}
              </p>
              <span className="text-[11px] text-[#64748B]">Non-compliant vendor filings</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 card-surface p-5">
              <span className="text-xs text-[#64748B]">Monthly Statutory Flow</span>
              <h3 className="text-[15px] font-semibold text-[#14243A] mb-3">
                Output GST vs Input Tax Credit &amp; Net Cash Liability
              </h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={snapshot.gstSummary.monthlyGst}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={formatINRChartAxis} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={52} />
                    <Tooltip formatter={(v) => formatINRCompact(Number(v ?? 0))} />
                    <Bar dataKey="output" name="Output GST" fill="#14243A" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="itc" name="Input Tax Credit" fill="#0891B2" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="netPayable" name="Net Cash GST" fill="#2563EB" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 card-surface overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E4E8EF]">
                <h3 className="text-[15px] font-semibold text-[#14243A]">
                  Vendor GST Compliance &amp; ITC Register
                </h3>
              </div>
              <div className="divide-y divide-[#E4E8EF]">
                {snapshot.vendors.map((v) => (
                  <div key={v.vendorId} className="px-5 py-3 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-semibold text-[#14243A]">{v.name}</p>
                      <p className="text-[11px] font-mono-num text-[#64748B]">
                        {v.gstin} · {v.category}
                      </p>
                    </div>
                    <span
                      className={`font-semibold ${
                        v.gstCompliant ? 'text-[#059669]' : 'text-[#E05260]'
                      }`}
                    >
                      {v.gstCompliant ? 'GSTR-2B Verified' : 'ITC Hold Risk'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. DEPARTMENTS TAB */}
      {activeTab === 'departments' && (
        <div className="space-y-5">
          <div className="card-surface overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E4E8EF] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-semibold text-[#14243A]">
                  Department Cost Center &amp; Budget Contribution
                </h2>
                <p className="text-xs text-[#64748B]">
                  Unallocated corporate costs are isolated below department centers for clean accountability
                </p>
              </div>
              <span className="text-xs font-mono-num text-[#64748B]">
                Total Opex: {formatINRCompact(
                  snapshot.departmentExpenses.reduce((s, d) => s + d.actual, 0) +
                    snapshot.unallocatedCorporateCost
                )}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#F5F7FA] border-b border-[#E4E8EF] text-[#64748B]">
                    <th className="py-2.5 px-5 font-semibold">
                      <button type="button" onClick={() => toggleDeptSort('departmentName')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer">
                        <span>Cost Center</span>
                        {renderDeptSortIcon('departmentName')}
                      </button>
                    </th>
                    <th className="py-2.5 px-4 font-semibold">Owner</th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      <button type="button" onClick={() => toggleDeptSort('headcount')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer ml-auto">
                        <span>Headcount</span>
                        {renderDeptSortIcon('headcount')}
                      </button>
                    </th>
                    <th className="py-2.5 px-4 font-semibold text-right">
                      <button type="button" onClick={() => toggleDeptSort('actual')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer ml-auto">
                        <span>Actual</span>
                        {renderDeptSortIcon('actual')}
                      </button>
                    </th>
                    <th className="py-2.5 px-4 font-semibold text-right">
                      <button type="button" onClick={() => toggleDeptSort('budget')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer ml-auto">
                        <span>Budget</span>
                        {renderDeptSortIcon('budget')}
                      </button>
                    </th>
                    <th className="py-2.5 px-4 font-semibold text-right">
                      <button type="button" onClick={() => toggleDeptSort('sharePct')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer ml-auto">
                        <span>Share</span>
                        {renderDeptSortIcon('sharePct')}
                      </button>
                    </th>
                    <th className="py-2.5 px-5 font-semibold text-right">
                      <button type="button" onClick={() => toggleDeptSort('variancePct')} className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer ml-auto">
                        <span>Variance</span>
                        {renderDeptSortIcon('variancePct')}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E8EF]">
                  {sortedDepartments.map((d) => (
                    <tr key={d.departmentId} className="hover:bg-[#F5F7FA]/60">
                      <td className="py-3 px-5 font-semibold text-[#14243A]">{d.departmentName}</td>
                      <td className="py-3 px-4 text-[#64748B]">{d.head}</td>
                      <td className="py-3 px-3 text-right font-mono-num text-[#64748B]">
                        {d.headcount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#14243A]">
                        {formatINRCompact(d.actual)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-[#64748B]">
                        {formatINRCompact(d.budget)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-[#64748B]">
                        {formatPercent(d.sharePct)}
                      </td>
                      <td
                        className={`py-3 px-5 text-right font-mono-num font-semibold ${
                          d.variancePct > 5 ? 'text-[#E05260]' : 'text-[#059669]'
                        }`}
                      >
                        {formatSignedPercent(d.variancePct)}
                      </td>
                    </tr>
                  ))}
                  {/* Unallocated Corporate Row */}
                  <tr className="bg-[#F5F7FA]">
                    <td className="py-3 px-5 font-semibold text-[#14243A]">
                      Unallocated Corporate Overheads (Isolated)
                    </td>
                    <td className="py-3 px-4 text-[#64748B]">Corporate / Board</td>
                    <td className="py-3 px-3 text-right font-mono-num text-[#64748B]">—</td>
                    <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#14243A]">
                      {formatINRCompact(snapshot.unallocatedCorporateCost)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num text-[#64748B]">
                      {formatINRCompact(snapshot.unallocatedCorporateBudget)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num text-[#64748B]">
                      {formatPercent(
                        (snapshot.unallocatedCorporateCost /
                          (snapshot.departmentExpenses.reduce((s, d) => s + d.actual, 0) +
                            snapshot.unallocatedCorporateCost || 1)) *
                          100
                      )}
                    </td>
                    <td className="py-3 px-5 text-right font-mono-num text-[#64748B]">
                      {formatSignedPercent(
                        ((snapshot.unallocatedCorporateCost - snapshot.unallocatedCorporateBudget) /
                          (snapshot.unallocatedCorporateBudget || 1)) *
                          100
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <TransactionDrawer
        isOpen={txDrawerOpen}
        onClose={() => setTxDrawerOpen(false)}
        title="TallyPrime General Ledger Vouchers"
        subtitle={`${snapshot.company.shortName} · ${snapshot.periodLabel}`}
        rows={ledgerTransactions}
      />
    </div>
  );
};
