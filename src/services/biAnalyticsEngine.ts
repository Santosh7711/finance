import {
  CUSTOMERS,
  DEPARTMENTS,
  INVOICES,
  LEDGER_ACCOUNTS,
  MONTHLY_FINANCIALS,
  PAYMENTS,
  RECEIPTS,
  VENDOR_BILLS,
  VENDORS,
  ZOHO_DEALS,
} from '../data/mockDatabase';
import {
  Customer,
  DashboardSnapshot,
  FinancialYearId,
  GlobalFilterState,
  InvoiceRecord,
  MonthlyFinancialRecord,
  ReceiptRecord,
  WaterfallStep,
  ZohoDealRecord,
} from '../types/finsight';
import { TransactionRow } from '../components/drawers/TransactionDrawer';
import {
  formatINRCompact,
  formatPercent,
  formatSignedPercent,
  getMonthIndicesForRange,
} from '../utils/formatters';

// ============================================================================
// Shared Types for the 6-Tab Analytics Workspace
// ============================================================================

export interface BiKeyFinding {
  id: string;
  title: string;
  observation: string;
  comparison: string;
  impact: string;
  action: string;
  tone: 'positive' | 'warning' | 'risk' | 'neutral';
  sourceSystem: 'TallyPrime' | 'Zoho CRM' | 'TallyPrime + Zoho CRM';
  drillTitle: string;
  drillSubtitle: string;
  drillRows: TransactionRow[];
  customerId?: string;
}

export interface SankeyNodeInput {
  id: string;
  label: string;
  column: number;
  value: number;
  color: string;
  subtitle?: string;
}

export interface SankeyLinkInput {
  id: string;
  source: string;
  target: string;
  value: number;
  color: string;
  note?: string;
}

export interface CorrelationCell {
  rowKey: string;
  colKey: string;
  r: number;
}

export interface CorrelationMatrixData {
  variables: { key: string; label: string }[];
  cells: CorrelationCell[];
  sampleCount: number;
  scopeNote: string;
}

export interface BoxPlotStats {
  id: string;
  label: string;
  unit: 'INR' | 'Days';
  count: number;
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
  mean: number;
  iqr: number;
  lowerFence: number;
  upperFence: number;
  outliers: { id: string; label: string; value: number; customerId?: string }[];
}

// --- Tab 1: Business Performance ---

export interface PerformanceHeatmapRow {
  metricId: string;
  metricLabel: string;
  format: 'inr' | 'pct';
  higherIsBetter: boolean;
  cells: {
    monthKey: string;
    label: string;
    rawValue: number;
    formattedValue: string;
    intensity: number; // 0..1 relative within row
  }[];
  periodTotalOrAvg: string;
}

export interface GrowthMatrixRow {
  monthKey: string;
  label: string;
  revenue: number;
  netProfit: number;
  momRevenuePct: number | null;
  momProfitPct: number | null;
  yoyRevenuePct: number | null;
  yoyProfitPct: number | null;
}

export interface BusinessSegmentRow {
  segment: Customer['segment'];
  customerCount: number;
  bookedRevenue: number;
  sharePct: number;
  grossProfit: number;
  grossMarginPct: number;
  outstandingAr: number;
  overdueAr: number;
  openPipeline: number;
}

export interface BusinessPerformanceData {
  heatmapMonths: { monthKey: string; label: string }[];
  performanceHeatmap: PerformanceHeatmapRow[];
  revenueProfitabilityBubbles: {
    monthKey: string;
    label: string;
    revenue: number;
    netMarginPct: number;
    netProfit: number;
    grossMarginPct: number;
    budgetAttainmentPct: number;
  }[];
  revenueBudgetWaterfall: WaterfallStep[];
  revenueBudgetDiff: number;
  profitBudgetWaterfall: WaterfallStep[];
  profitBudgetDiff: number;
  correlationMatrix: CorrelationMatrixData;
  departmentComparison: {
    departmentId: string;
    departmentName: string;
    head: string;
    headcount: number;
    actual: number;
    budget: number;
    varianceAmount: number;
    variancePct: number;
    sharePct: number;
    spendPerEmployee: number;
  }[];
  growthMatrix: GrowthMatrixRow[];
  segmentContributions: BusinessSegmentRow[];
  topDriverSummary: {
    topSegment: string;
    topSegmentSharePct: number;
    bestMonthLabel: string;
    bestMonthProfit: number;
    mostDisciplinedDept: string;
  };
  keyFindings: BiKeyFinding[];
}

// --- Tab 2: Profitability Drivers ---

export interface MarginWaterfallStep {
  id: string;
  label: string;
  pctValue: number;
  startPct: number;
  endPct: number;
  amount: number;
  isTotal?: boolean;
  tone: 'positive' | 'negative' | 'neutral' | 'total';
}

export interface ProfitabilityDriversData {
  sankeyNodes: SankeyNodeInput[];
  sankeyLinks: SankeyLinkInput[];
  sankeyReconciliationDiff: number;
  marginWaterfall: MarginWaterfallStep[];
  expensePareto: {
    ledgerId: string;
    code: string;
    name: string;
    group: string;
    actual: number;
    budget: number;
    variancePct: number;
    sharePct: number;
    cumulativePct: number;
    isTop80: boolean;
  }[];
  departmentHeatmap: {
    months: { monthKey: string; label: string }[];
    rows: {
      departmentId: string;
      departmentName: string;
      totalActual: number;
      totalBudget: number;
      variancePct: number;
      cells: {
        monthKey: string;
        label: string;
        actual: number;
        intensity: number;
      }[];
    }[];
  };
  costAllocationLimitationNote: string;
  customerProfitScatter: {
    customerId: string;
    name: string;
    shortName: string;
    segment: Customer['segment'];
    bookedRevenue: number;
    grossProfit: number;
    grossMarginPct: number;
    outstandingAr: number;
    overdueAr: number;
  }[];
  costCategoryTreemap: {
    id: string;
    name: string;
    shortName: string;
    group: string;
    actual: number;
    shareOfTotalCostPct: number;
    variancePct: number;
    color: string;
  }[];
  segmentMarginComparison: {
    segment: Customer['segment'];
    bookedRevenue: number;
    segmentGrossMarginPct: number;
    companyGrossMarginPct: number;
    companyNetMarginPct: number;
    overheadGapPct: number;
  }[];
  keyFindings: BiKeyFinding[];
}

// --- Tab 3: Customer Analytics ---

export type CustomerBiSegment =
  | 'Strategic'
  | 'High-Growth'
  | 'High-Value High-Risk'
  | 'Low-Margin'
  | 'Declining Engagement';

export interface CustomerAnalyticsRow {
  customerId: string;
  name: string;
  shortName: string;
  tier: Customer['segment'];
  owner: string;
  biSegment: CustomerBiSegment;
  ruleMatchReason: string;
  bookedRevenue: number;
  priorYearRevenue: number;
  growthPct: number;
  growthBasisLabel: 'YoY' | 'H2 vs H1';
  grossMarginPct: number;
  grossProfit: number;
  outstandingAr: number;
  overdueAr: number;
  maxOverdueDays: number;
  creditUtilizationPct: number;
  collectionRatioPct: number;
  openPipeline: number;
  stalledDealCount: number;
  daysSinceLastTouch: number;
  riskScore: number;
  cohortLabel: 'FY24-25 Cohort' | 'FY25-26 Cohort';
  firstInvoiceDate: string;
}

export interface CustomerCohortRow {
  cohortLabel: string;
  acquiredCustomers: number;
  quarters: {
    quarterKey: string;
    label: string;
    activeCustomers: number;
    retentionPct: number;
    revenue: number;
  }[];
}

export interface CustomerAnalyticsData {
  customers: CustomerAnalyticsRow[];
  segmentSummary: {
    segment: CustomerBiSegment;
    count: number;
    revenue: number;
    overdueAr: number;
    openPipeline: number;
    ruleDefinition: string;
    color: string;
  }[];
  paretoVitalFewCount: number;
  paretoVitalFewSharePct: number;
  retentionSeries: {
    monthKey: string;
    label: string;
    repeatRevenue: number;
    newExpansionRevenue: number;
    retentionRatePct: number;
    activeAccounts: number;
  }[];
  cohorts: CustomerCohortRow[];
  keyFindings: BiKeyFinding[];
}

// --- Tab 4: Sales-to-Cash Analytics ---

export interface SalesToCashMatchedDeal {
  dealId: string;
  dealName: string;
  customerId: string;
  customerName: string;
  owner: string;
  dealAmount: number;
  closedWonDate: string;
  linkedInvoiceId: string;
  invoiceDate: string;
  invoiceTaxable: number;
  invoiceTotal: number;
  collectedAmount: number;
  outstandingAmount: number;
  overdueDays: number;
  invoicingDelayDays: number | null;
  collectionDays: number | null;
}

export interface SalesToCashData {
  sankeyNodes: SankeyNodeInput[];
  sankeyLinks: SankeyLinkInput[];
  summaryMetrics: {
    closedWonCount: number;
    closedWonValue: number;
    wonInvoicedCount: number;
    wonAwaitingInvoiceCount: number;
    wonAwaitingInvoiceValue: number;
    dealToInvoicePct: number;
    linkedInvoiceCount: number;
    linkedInvoicedTotalInclGst: number;
    linkedCollectedAmount: number;
    linkedOutstandingAmount: number;
    unmatchedInvoiceCount: number;
    unmatchedInvoicedTaxable: number;
    unmatchedInvoicedTotalInclGst: number;
    unmatchedCollectedAmount: number;
    unmatchedOutstandingAmount: number;
    overallInvoiceToPaymentPct: number;
    avgSalesCycleDays: number;
    avgInvoicingDelayDays: number;
    avgCollectionDurationDays: number;
    openPipelineValueSeparate: number;
  };
  matchedDeals: SalesToCashMatchedDeal[];
  wonDealsAwaitingInvoicing: ZohoDealRecord[];
  invoicedDelayedCollections: {
    invoiceId: string;
    customerId: string;
    customerName: string;
    issueDate: string;
    dueDate: string;
    totalAmount: number;
    paidAmount: number;
    outstandingAmount: number;
    overdueDays: number;
    linkedDealId?: string;
    receiptCount: number;
  }[];
  pipelineWithOverdueExposure: {
    customerId: string;
    customerName: string;
    owner: string;
    openPipelineValue: number;
    openDealCount: number;
    stalledDealCount: number;
    overdueAr: number;
    maxOverdueDays: number;
  }[];
  unmatchedDirectInvoices: InvoiceRecord[];
  ownerS2CMatrix: {
    owner: string;
    closedWonValue: number;
    linkedInvoicedTotal: number;
    wonUnbilledValue: number;
    openPipelineValue: number;
    linkedCollected: number;
    collectionRatePct: number;
    linkedOverdueAr: number;
    avgCycleDays: number;
  }[];
  keyFindings: BiKeyFinding[];
}

// --- Tab 5: Pattern Discovery ---

export interface PatternDiscoveryData {
  correlationMatrix: CorrelationMatrixData;
  seasonalityHeatmap: {
    months: { monthKey: string; label: string }[];
    rows: {
      metricLabel: string;
      cells: {
        monthKey: string;
        label: string;
        indexVsMean: number; // 100 = FY average
        rawValue: number;
        intensity: number;
      }[];
    }[];
  };
  expenseAnomalyScatter: {
    ledgerId: string;
    name: string;
    group: string;
    actual: number;
    budget: number;
    variancePct: number;
    varianceAmount: number;
    isAnomaly: boolean;
  }[];
  boxPlots: {
    invoiceValues: BoxPlotStats;
    overdueDelays: BoxPlotStats;
    receiptDays: BoxPlotStats;
  };
  zScoreOutliers: {
    id: string;
    monthLabel: string;
    metric: 'Revenue' | 'Operating Expenses' | 'Net Margin %';
    value: number;
    formattedValue: string;
    meanFormatted: string;
    zScore: number;
    direction: 'High' | 'Low';
    explanation: string;
  }[];
  duplicateCandidates: {
    vendorName: string;
    amount: number;
    paymentIds: [string, string];
    dates: [string, string];
    daysApart: number;
  }[];
  movingAverageSeries: {
    monthKey: string;
    label: string;
    revenue: number;
    revenueSma3: number;
    expenses: number;
    expensesSma3: number;
    netProfit: number;
    netProfitSma3: number;
  }[];
  concentrationMetrics: {
    hhiScore: number;
    hhiClassification: 'Competitive (<1,500)' | 'Moderately Concentrated (1,500–2,500)' | 'Highly Concentrated (>2,500)';
    top3SharePct: number;
    h1VsH2DeptShift: {
      departmentName: string;
      h1Spend: number;
      h2Spend: number;
      shiftPct: number;
    }[];
  };
  invoiceDistributionBins: {
    binLabel: string;
    count: number;
    totalTaxable: number;
  }[];
  keyFindings: BiKeyFinding[];
}

// --- Tab 6: Data Explorer ---

export type ExplorerDataSource = 'TallyPrime' | 'Zoho CRM' | 'Combined';
export type ExplorerDimension =
  | 'Month'
  | 'Financial Year'
  | 'Customer'
  | 'Vendor'
  | 'Department'
  | 'Ledger Category'
  | 'Sales Owner'
  | 'Deal Stage';
export type ExplorerMeasure =
  | 'Revenue'
  | 'Expenses'
  | 'Gross Profit'
  | 'Net Profit'
  | 'Outstanding Amount'
  | 'Overdue Amount'
  | 'Collections'
  | 'Payments'
  | 'Pipeline Value'
  | 'Deal Count'
  | 'Conversion Rate';
export type ExplorerChartType =
  | 'Bar chart'
  | 'Line chart'
  | 'Area chart'
  | 'Scatter plot'
  | 'Heatmap'
  | 'Treemap'
  | 'Table';
export type ExplorerAggregation = 'Sum' | 'Average' | 'Count' | 'Minimum' | 'Maximum';

export interface ExplorerQueryConfig {
  source: ExplorerDataSource;
  dimension: ExplorerDimension;
  measure: ExplorerMeasure;
  aggregation: ExplorerAggregation;
  chartType: ExplorerChartType;
  sortDir: 'desc' | 'asc';
  limit: number;
  searchFilter: string;
}

export interface ExplorerResultRow {
  key: string;
  label: string;
  value: number;
  secondaryValue: number;
  secondaryLabel: string;
  recordCount: number;
  sharePct: number;
  sourceBadge: string;
  customerId?: string;
  drillRows: TransactionRow[];
}

export interface ExplorerQueryResult {
  config: ExplorerQueryConfig;
  isPercentageMeasure: boolean;
  isCountMeasure: boolean;
  totalOrSummaryValue: number;
  formattedSummaryValue: string;
  rows: ExplorerResultRow[];
  summaryFindings: string[];
  validationNote: string;
}

export interface SavedExplorerView {
  id: string;
  name: string;
  updatedAt: string;
  config: ExplorerQueryConfig;
}

// ============================================================================
// Pure Math & Date Helpers
// ============================================================================

const ANCHOR_DATE_MS = Date.parse('2026-03-31T00:00:00Z');

function daysBetween(startIso: string, endIso: string): number {
  const a = Date.parse(`${startIso}T00:00:00Z`);
  const b = Date.parse(`${endIso}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / 86_400_000);
}

function shortCustomerName(name: string): string {
  return name
    .replace(/\s+(Pvt\.?\s*Ltd\.?|Ltd\.?|Systems|Components|Network|Chain|Trust|Group|Works)$/i, '')
    .trim();
}

function pearsonCorrelation(xs: number[], ys: number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return 0;
  const meanX = xs.slice(0, n).reduce((s, v) => s + v, 0) / n;
  const meanY = ys.slice(0, n).reduce((s, v) => s + v, 0) / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const den = Math.sqrt(denX * denY);
  if (den === 0) return 0;
  return Number((num / den).toFixed(2));
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

function buildBoxPlot(
  id: string,
  label: string,
  unit: 'INR' | 'Days',
  items: { id: string; label: string; value: number; customerId?: string }[]
): BoxPlotStats {
  if (items.length === 0) {
    return {
      id,
      label,
      unit,
      count: 0,
      min: 0,
      q1: 0,
      median: 0,
      q3: 0,
      max: 0,
      mean: 0,
      iqr: 0,
      lowerFence: 0,
      upperFence: 0,
      outliers: [],
    };
  }
  const sortedItems = [...items].sort((a, b) => a.value - b.value);
  const vals = sortedItems.map((i) => i.value);
  const q1 = quantile(vals, 0.25);
  const median = quantile(vals, 0.5);
  const q3 = quantile(vals, 0.75);
  const iqr = q3 - q1;
  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;
  const outliers = sortedItems.filter((i) => i.value < lowerFence || i.value > upperFence);
  const nonOutliers = vals.filter((v) => v >= lowerFence && v <= upperFence);
  const whiskerMin = nonOutliers.length > 0 ? nonOutliers[0] : vals[0];
  const whiskerMax = nonOutliers.length > 0 ? nonOutliers[nonOutliers.length - 1] : vals[vals.length - 1];
  const mean = vals.reduce((s, v) => s + v, 0) / vals.length;

  return {
    id,
    label,
    unit,
    count: items.length,
    min: whiskerMin,
    q1,
    median,
    q3,
    max: whiskerMax,
    mean,
    iqr,
    lowerFence,
    upperFence,
    outliers,
  };
}

function getFilteredMonthlyRecords(filters: GlobalFilterState): MonthlyFinancialRecord[] {
  const indices = getMonthIndicesForRange(filters.dateRange);
  return MONTHLY_FINANCIALS.filter(
    (r) =>
      r.companyId === filters.companyId &&
      r.financialYear === filters.financialYear &&
      indices.includes(r.monthIndex)
  ).sort((a, b) => a.monthIndex - b.monthIndex);
}

function buildCorrelationMatrixFromMonths(
  months: MonthlyFinancialRecord[],
  scopeNote: string
): CorrelationMatrixData {
  const variables = [
    { key: 'revenue', label: 'Revenue' },
    { key: 'cogs', label: 'Direct COGS' },
    { key: 'opex', label: 'Opex' },
    { key: 'gmPct', label: 'Gross Margin %' },
    { key: 'netProfit', label: 'Net Profit' },
    { key: 'cashClosing', label: 'Closing Cash' },
  ];

  const seriesMap: Record<string, number[]> = {
    revenue: months.map((m) => m.totalRevenue),
    cogs: months.map((m) => m.totalCogs),
    opex: months.map((m) => m.totalOperatingExpenses),
    gmPct: months.map((m) => (m.totalRevenue ? (m.grossProfit / m.totalRevenue) * 100 : 0)),
    netProfit: months.map((m) => m.netProfit),
    cashClosing: months.map((m) => m.cashClosing),
  };

  const cells: CorrelationCell[] = [];
  for (const rVar of variables) {
    for (const cVar of variables) {
      cells.push({
        rowKey: rVar.key,
        colKey: cVar.key,
        r: rVar.key === cVar.key ? 1 : pearsonCorrelation(seriesMap[rVar.key], seriesMap[cVar.key]),
      });
    }
  }

  return {
    variables,
    cells,
    sampleCount: months.length,
    scopeNote,
  };
}

function invoiceToTxRow(inv: InvoiceRecord): TransactionRow {
  return {
    id: inv.invoiceId,
    date: inv.issueDate,
    party: inv.customerName,
    reference: inv.linkedDealId ? `Deal ${inv.linkedDealId}` : 'Direct Tally Order',
    categoryOrLedger: inv.categoryId,
    status: inv.overdueDays > 0 ? `${inv.status} (${inv.overdueDays}d)` : inv.status,
    amount: inv.taxableAmount,
    outstanding: inv.outstandingAmount,
    overdueDays: inv.overdueDays,
    source: 'TallyPrime',
    customerId: inv.customerId,
  };
}

function dealToTxRow(deal: ZohoDealRecord): TransactionRow {
  return {
    id: deal.dealId,
    date: deal.expectedCloseDate,
    party: deal.customerName,
    reference: deal.dealName,
    categoryOrLedger: deal.owner,
    status: deal.stalled ? `${deal.stage} (Stalled)` : deal.stage,
    amount: deal.amount,
    source: 'Zoho CRM',
    customerId: deal.customerId,
  };
}

// ============================================================================
// Tab 1: Business Performance Engine
// ============================================================================

export function computeBusinessPerformanceData(
  snapshot: DashboardSnapshot,
  filters: GlobalFilterState
): BusinessPerformanceData {
  const periodMonths = getFilteredMonthlyRecords(filters);
  const fullFyMonths = MONTHLY_FINANCIALS.filter(
    (m) => m.companyId === filters.companyId && m.financialYear === filters.financialYear
  ).sort((a, b) => a.monthIndex - b.monthIndex);
  const priorFyMonths =
    filters.financialYear === 'FY2025-26'
      ? MONTHLY_FINANCIALS.filter(
          (m) => m.companyId === filters.companyId && m.financialYear === 'FY2024-25'
        ).sort((a, b) => a.monthIndex - b.monthIndex)
      : [];

  // 1. Monthly Financial Performance Heatmap
  const heatmapConfigs: {
    id: string;
    label: string;
    format: 'inr' | 'pct';
    higherIsBetter: boolean;
    getter: (m: MonthlyFinancialRecord) => number;
    summaryGetter: () => string;
  }[] = [
    {
      id: 'rev',
      label: 'Revenue (Excl. GST)',
      format: 'inr',
      higherIsBetter: true,
      getter: (m) => m.totalRevenue,
      summaryGetter: () => formatINRCompact(periodMonths.reduce((s, m) => s + m.totalRevenue, 0)),
    },
    {
      id: 'gp',
      label: 'Gross Profit',
      format: 'inr',
      higherIsBetter: true,
      getter: (m) => m.grossProfit,
      summaryGetter: () => formatINRCompact(periodMonths.reduce((s, m) => s + m.grossProfit, 0)),
    },
    {
      id: 'ebitda',
      label: 'EBITDA',
      format: 'inr',
      higherIsBetter: true,
      getter: (m) => m.ebitda,
      summaryGetter: () => formatINRCompact(periodMonths.reduce((s, m) => s + m.ebitda, 0)),
    },
    {
      id: 'np',
      label: 'Net Profit (PAT)',
      format: 'inr',
      higherIsBetter: true,
      getter: (m) => m.netProfit,
      summaryGetter: () => formatINRCompact(periodMonths.reduce((s, m) => s + m.netProfit, 0)),
    },
    {
      id: 'gmPct',
      label: 'Gross Margin %',
      format: 'pct',
      higherIsBetter: true,
      getter: (m) => (m.totalRevenue ? (m.grossProfit / m.totalRevenue) * 100 : 0),
      summaryGetter: () => {
        const rev = periodMonths.reduce((s, m) => s + m.totalRevenue, 0);
        const gp = periodMonths.reduce((s, m) => s + m.grossProfit, 0);
        return formatPercent(rev ? (gp / rev) * 100 : 0);
      },
    },
    {
      id: 'nmPct',
      label: 'Net Margin %',
      format: 'pct',
      higherIsBetter: true,
      getter: (m) => (m.totalRevenue ? (m.netProfit / m.totalRevenue) * 100 : 0),
      summaryGetter: () => {
        const rev = periodMonths.reduce((s, m) => s + m.totalRevenue, 0);
        const np = periodMonths.reduce((s, m) => s + m.netProfit, 0);
        return formatPercent(rev ? (np / rev) * 100 : 0);
      },
    },
    {
      id: 'attain',
      label: 'Budget Attainment %',
      format: 'pct',
      higherIsBetter: true,
      getter: (m) => (m.budgetRevenue ? (m.totalRevenue / m.budgetRevenue) * 100 : 0),
      summaryGetter: () => {
        const rev = periodMonths.reduce((s, m) => s + m.totalRevenue, 0);
        const bRev = periodMonths.reduce((s, m) => s + m.budgetRevenue, 0);
        return formatPercent(bRev ? (rev / bRev) * 100 : 0);
      },
    },
  ];

  const performanceHeatmap: PerformanceHeatmapRow[] = heatmapConfigs.map((cfg) => {
    const rawValues = periodMonths.map(cfg.getter);
    const min = Math.min(...rawValues);
    const max = Math.max(...rawValues);
    const span = max - min || 1;
    return {
      metricId: cfg.id,
      metricLabel: cfg.label,
      format: cfg.format,
      higherIsBetter: cfg.higherIsBetter,
      cells: periodMonths.map((m, idx) => {
        const raw = rawValues[idx];
        return {
          monthKey: m.monthKey,
          label: m.label,
          rawValue: raw,
          formattedValue: cfg.format === 'inr' ? formatINRCompact(raw, 1) : formatPercent(raw),
          intensity: Number(((raw - min) / span).toFixed(2)),
        };
      }),
      periodTotalOrAvg: cfg.summaryGetter(),
    };
  });

  // 2. Revenue vs Profitability Bubble Chart
  const revenueProfitabilityBubbles = periodMonths.map((m) => ({
    monthKey: m.monthKey,
    label: m.label,
    revenue: m.totalRevenue,
    netMarginPct: Number((m.totalRevenue ? (m.netProfit / m.totalRevenue) * 100 : 0).toFixed(2)),
    netProfit: m.netProfit,
    grossMarginPct: Number((m.totalRevenue ? (m.grossProfit / m.totalRevenue) * 100 : 0).toFixed(2)),
    budgetAttainmentPct: Number((m.budgetRevenue ? (m.totalRevenue / m.budgetRevenue) * 100 : 0).toFixed(1)),
  }));

  // 3a. Actual vs Budget Revenue Variance Waterfall (grouped by quarter if > 4 months, else by month)
  const totalBudgetRev = periodMonths.reduce((s, m) => s + m.budgetRevenue, 0);
  const totalActualRev = periodMonths.reduce((s, m) => s + m.totalRevenue, 0);

  const revenueVarianceGroups: { id: string; label: string; delta: number }[] = [];
  if (periodMonths.length <= 4) {
    periodMonths.forEach((m) => {
      revenueVarianceGroups.push({
        id: `rev-var-${m.monthKey}`,
        label: m.label,
        delta: m.totalRevenue - m.budgetRevenue,
      });
    });
  } else {
    (['Q1', 'Q2', 'Q3', 'Q4'] as const).forEach((q) => {
      const qMonths = periodMonths.filter((m) => m.quarter === q);
      if (qMonths.length > 0) {
        const delta = qMonths.reduce((s, m) => s + (m.totalRevenue - m.budgetRevenue), 0);
        revenueVarianceGroups.push({ id: `rev-var-${q}`, label: `${q} Rev Var`, delta });
      }
    });
  }

  const revenueBudgetWaterfall: WaterfallStep[] = [
    {
      id: 'rev-wf-budget',
      label: 'Budget Rev',
      value: totalBudgetRev,
      start: 0,
      end: totalBudgetRev,
      isTotal: true,
      tone: 'total',
    },
  ];
  let revRunning = totalBudgetRev;
  revenueVarianceGroups.forEach((g) => {
    const start = revRunning;
    const end = revRunning + g.delta;
    revenueBudgetWaterfall.push({
      id: g.id,
      label: g.label,
      value: g.delta,
      start,
      end,
      tone: g.delta >= 0 ? 'positive' : 'negative',
    });
    revRunning = end;
  });
  revenueBudgetWaterfall.push({
    id: 'rev-wf-actual',
    label: 'Actual Rev',
    value: totalActualRev,
    start: 0,
    end: totalActualRev,
    isTotal: true,
    tone: 'total',
  });
  const revenueBudgetDiff = revRunning - totalActualRev;

  // 3b. Actual vs Budget Net Profit Variance Waterfall (exact accounting variance decomposition)
  const totalBudgetNp = periodMonths.reduce((s, m) => s + m.budgetNetProfit, 0);
  const totalBudgetExp = periodMonths.reduce((s, m) => s + m.budgetExpenses, 0);
  const totalActualGp = periodMonths.reduce((s, m) => s + m.grossProfit, 0);
  const totalActualOpex = periodMonths.reduce((s, m) => s + m.totalOperatingExpenses, 0);
  const totalActualDa = periodMonths.reduce((s, m) => s + m.interestAndDepreciation, 0);
  const totalActualNp = periodMonths.reduce((s, m) => s + m.netProfit, 0);

  const budgetImpliedCogs = totalBudgetRev - (totalBudgetNp + totalBudgetExp + totalActualDa);
  const actualCogs = totalActualRev - totalActualGp;

  const revImpact = totalActualRev - totalBudgetRev;
  const cogsImpact = budgetImpliedCogs - actualCogs;
  const opexImpact = totalBudgetExp - totalActualOpex;

  const pStep1End = totalBudgetNp + revImpact;
  const pStep2End = pStep1End + cogsImpact;
  const pStep3End = pStep2End + opexImpact;

  const profitBudgetWaterfall: WaterfallStep[] = [
    {
      id: 'np-wf-budget',
      label: 'Budget PAT',
      value: totalBudgetNp,
      start: 0,
      end: totalBudgetNp,
      isTotal: true,
      tone: 'total',
    },
    {
      id: 'np-wf-rev',
      label: 'Sales Volume Var',
      value: revImpact,
      start: totalBudgetNp,
      end: pStep1End,
      tone: revImpact >= 0 ? 'positive' : 'negative',
    },
    {
      id: 'np-wf-cogs',
      label: 'COGS / Margin Var',
      value: cogsImpact,
      start: pStep1End,
      end: pStep2End,
      tone: cogsImpact >= 0 ? 'positive' : 'negative',
    },
    {
      id: 'np-wf-opex',
      label: 'Opex Spend Var',
      value: opexImpact,
      start: pStep2End,
      end: pStep3End,
      tone: opexImpact >= 0 ? 'positive' : 'negative',
    },
    {
      id: 'np-wf-actual',
      label: 'Actual PAT',
      value: totalActualNp,
      start: 0,
      end: totalActualNp,
      isTotal: true,
      tone: 'total',
    },
  ];
  const profitBudgetDiff = pStep3End - totalActualNp;

  // 4. Financial KPI Correlation Matrix (use full FY if period < 4 months for statistical validity)
  const corrMonths = periodMonths.length >= 4 ? periodMonths : fullFyMonths;
  const corrScope =
    periodMonths.length >= 4
      ? `${snapshot.periodLabel} (${corrMonths.length} monthly observations)`
      : `${filters.financialYear} Full FY (${corrMonths.length} months used for statistical sample size)`;
  const correlationMatrix = buildCorrelationMatrixFromMonths(corrMonths, corrScope);

  // 5. Department Performance Comparison
  const departmentComparison = snapshot.departmentExpenses.map((d) => ({
    departmentId: d.departmentId,
    departmentName: d.departmentName,
    head: d.head,
    headcount: d.headcount,
    actual: d.actual,
    budget: d.budget,
    varianceAmount: d.actual - d.budget,
    variancePct: d.variancePct,
    sharePct: d.sharePct,
    spendPerEmployee: d.headcount > 0 ? Math.round(d.actual / d.headcount) : 0,
  }));

  // 6. YoY and MoM Growth Matrix
  const growthMatrix: GrowthMatrixRow[] = periodMonths.map((m) => {
    const prevMonth =
      m.monthIndex > 0
        ? fullFyMonths.find((x) => x.monthIndex === m.monthIndex - 1)
        : filters.financialYear === 'FY2025-26'
        ? priorFyMonths.find((x) => x.monthIndex === 11)
        : undefined;
    const priorYearMonth = priorFyMonths.find((x) => x.monthIndex === m.monthIndex);

    return {
      monthKey: m.monthKey,
      label: m.label,
      revenue: m.totalRevenue,
      netProfit: m.netProfit,
      momRevenuePct: prevMonth
        ? Number((((m.totalRevenue - prevMonth.totalRevenue) / prevMonth.totalRevenue) * 100).toFixed(1))
        : null,
      momProfitPct: prevMonth
        ? Number((((m.netProfit - prevMonth.netProfit) / Math.abs(prevMonth.netProfit)) * 100).toFixed(1))
        : null,
      yoyRevenuePct: priorYearMonth
        ? Number((((m.totalRevenue - priorYearMonth.totalRevenue) / priorYearMonth.totalRevenue) * 100).toFixed(1))
        : null,
      yoyProfitPct: priorYearMonth
        ? Number((((m.netProfit - priorYearMonth.netProfit) / Math.abs(priorYearMonth.netProfit)) * 100).toFixed(1))
        : null,
    };
  });

  // 7. Business Segment Contribution Analysis (Enterprise, Mid-Market, Government)
  const catGmMap: Record<string, number> = {};
  snapshot.categoryContributions.forEach((c) => {
    catGmMap[c.categoryId] = c.grossMarginPct / 100;
  });

  const segmentBuckets: Record<Customer['segment'], BusinessSegmentRow> = {
    Enterprise: {
      segment: 'Enterprise',
      customerCount: 0,
      bookedRevenue: 0,
      sharePct: 0,
      grossProfit: 0,
      grossMarginPct: 0,
      outstandingAr: 0,
      overdueAr: 0,
      openPipeline: 0,
    },
    'Mid-Market': {
      segment: 'Mid-Market',
      customerCount: 0,
      bookedRevenue: 0,
      sharePct: 0,
      grossProfit: 0,
      grossMarginPct: 0,
      outstandingAr: 0,
      overdueAr: 0,
      openPipeline: 0,
    },
    Government: {
      segment: 'Government',
      customerCount: 0,
      bookedRevenue: 0,
      sharePct: 0,
      grossProfit: 0,
      grossMarginPct: 0,
      outstandingAr: 0,
      overdueAr: 0,
      openPipeline: 0,
    },
  };

  snapshot.customerPerformance.forEach((cust) => {
    const bucket = segmentBuckets[cust.segment];
    bucket.customerCount += 1;
    bucket.bookedRevenue += cust.bookedRevenueExclGst;
    bucket.outstandingAr += cust.outstandingAr;
    bucket.overdueAr += cust.overdueAr;
    bucket.openPipeline += cust.openPipelineValue;

    const custInvoices = snapshot.invoices.filter((i) => i.customerId === cust.customerId);
    const custGp = custInvoices.reduce(
      (s, i) => s + i.taxableAmount * (catGmMap[i.categoryId] ?? 0.36),
      0
    );
    bucket.grossProfit += custGp;
  });

  const totalSegRev = Object.values(segmentBuckets).reduce((s, b) => s + b.bookedRevenue, 0) || 1;
  const segmentContributions = Object.values(segmentBuckets)
    .filter((b) => b.customerCount > 0 || b.bookedRevenue > 0)
    .map((b) => ({
      ...b,
      sharePct: Number(((b.bookedRevenue / totalSegRev) * 100).toFixed(1)),
      grossMarginPct: b.bookedRevenue > 0 ? Number(((b.grossProfit / b.bookedRevenue) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.bookedRevenue - a.bookedRevenue);

  const topSeg = segmentContributions[0];
  const bestMonth = [...periodMonths].sort((a, b) => b.netProfit - a.netProfit)[0];
  const worstDept = [...departmentComparison].sort((a, b) => b.variancePct - a.variancePct)[0];
  const bestDept = [...departmentComparison].sort((a, b) => a.variancePct - b.variancePct)[0];

  const avgCorrRevNp =
    correlationMatrix.cells.find((c) => c.rowKey === 'revenue' && c.colKey === 'netProfit')?.r ?? 0;

  const keyFindings: BiKeyFinding[] = [
    {
      id: 'bp-finding-segment',
      title: `${topSeg?.segment ?? 'Enterprise'} Segment Anchors Invoiced Revenue`,
      observation: `${topSeg?.segment ?? 'Enterprise'} accounts generated ${formatINRCompact(topSeg?.bookedRevenue ?? 0)} (${formatPercent(topSeg?.sharePct ?? 0)} of customer billing) at ${formatPercent(topSeg?.grossMarginPct ?? 0)} weighted gross margin.`,
      comparison: `Carry ${formatINRCompact(topSeg?.overdueAr ?? 0)} overdue AR alongside ${formatINRCompact(topSeg?.openPipeline ?? 0)} open CRM pipeline.`,
      impact: `Margin stability and collections inside ${topSeg?.segment ?? 'Enterprise'} dictate over half of company profitability.`,
      action: `Protect delivery SLAs on top ${topSeg?.segment ?? 'Enterprise'} accounts while clearing credit holds before Q1 closures.`,
      tone: (topSeg?.overdueAr ?? 0) > 5_000_000 ? 'warning' : 'positive',
      sourceSystem: 'TallyPrime + Zoho CRM',
      drillTitle: `${topSeg?.segment ?? 'Enterprise'} Customer Invoices`,
      drillSubtitle: `TallyPrime taxable invoices for ${topSeg?.segment ?? 'Enterprise'} accounts`,
      drillRows: snapshot.invoices
        .filter((inv) => {
          const cust = snapshot.customers.find((c) => c.customerId === inv.customerId);
          return cust?.segment === topSeg?.segment;
        })
        .map(invoiceToTxRow),
    },
    {
      id: 'bp-finding-profit-bridge',
      title: 'Budget Profit Variance Driven by Cost & Margin Drag',
      observation: `Actual Net Profit of ${formatINRCompact(totalActualNp)} differs by ${formatINRCompact(totalActualNp - totalBudgetNp)} vs approved budget (${formatINRCompact(totalBudgetNp)}).`,
      comparison: `Sales volume contributed ${formatINRCompact(revImpact)}, offset by ${formatINRCompact(cogsImpact)} COGS variance and ${formatINRCompact(opexImpact)} Opex variance.`,
      impact: `Revenue outperformance is being diluted before reaching PAT when input costs and freight overshoot budget.`,
      action: `Enforce purchase-price variance locks and freight caps in Q1 to convert top-line beats into PAT expansion.`,
      tone: totalActualNp >= totalBudgetNp ? 'positive' : 'risk',
      sourceSystem: 'TallyPrime',
      drillTitle: 'Period Ledger Expense Breakdown',
      drillSubtitle: `TallyPrime Opex and Direct Cost ledgers (${snapshot.periodLabel})`,
      drillRows: snapshot.ledgerExpenses.map((l) => ({
        id: l.code,
        date: periodMonths[periodMonths.length - 1]?.monthKey ?? '2026-03',
        party: l.name,
        reference: `Budget ${formatINRCompact(l.budget)}`,
        categoryOrLedger: l.group,
        status: l.isAnomaly ? `Overrun ${formatSignedPercent(l.variancePct)}` : `${formatSignedPercent(l.variancePct)} var`,
        amount: l.actual,
        source: 'TallyPrime',
      })),
    },
    {
      id: 'bp-finding-dept',
      title: `${worstDept?.departmentName ?? 'Logistics'} Leads Budget Overruns`,
      observation: `${worstDept?.departmentName} spent ${formatINRCompact(worstDept?.actual ?? 0)} (${formatSignedPercent(worstDept?.variancePct ?? 0)} vs budget), while ${bestDept?.departmentName} stayed at ${formatSignedPercent(bestDept?.variancePct ?? 0)}.`,
      comparison: `Across ${departmentComparison.reduce((s, d) => s + d.headcount, 0)} employees, average cost concentration peaks at ${formatINRCompact(worstDept?.spendPerEmployee ?? 0)}/head in ${worstDept?.departmentName}.`,
      impact: `${formatINRCompact(Math.max(0, worstDept?.varianceAmount ?? 0))} of unbudgeted Opex compressed operating leverage in peak months.`,
      action: `Require pre-approval on expedited dispatches and non-budgeted vendor retainers in ${worstDept?.departmentName}.`,
      tone: (worstDept?.variancePct ?? 0) > 8 ? 'risk' : 'warning',
      sourceSystem: 'TallyPrime',
      drillTitle: 'Departmental Expense Comparison',
      drillSubtitle: `TallyPrime Cost Centers (${snapshot.periodLabel})`,
      drillRows: departmentComparison.map((d) => ({
        id: d.departmentId,
        date: snapshot.periodLabel,
        party: d.departmentName,
        reference: `Head: ${d.head} (${d.headcount} staff)`,
        categoryOrLedger: 'Cost Center Opex',
        status: `${formatSignedPercent(d.variancePct)} vs budget`,
        amount: d.actual,
        source: 'TallyPrime',
      })),
    },
    {
      id: 'bp-finding-correlation',
      title: `Peak Profit Window & Revenue–PAT Coupling (r = ${avgCorrRevNp})`,
      observation: `${bestMonth?.label ?? 'Mar'} delivered peak Net Profit of ${formatINRCompact(bestMonth?.netProfit ?? 0)}, with Revenue-to-Net-Profit Pearson correlation r = ${avgCorrRevNp}.`,
      comparison: `${avgCorrRevNp < 0.7 ? 'Imperfect coupling reflects Q3 Opex/COGS spikes decoupling profit from revenue.' : 'Strong positive coupling shows consistent operating leverage across months.'}`,
      impact: `Tracking operating expense spikes alongside monthly revenue reveals margin leakage earlier than quarter-end closes.`,
      action: `Pair monthly revenue targets with an automatic Opex-to-Revenue ceiling trigger in monthly reviews.`,
      tone: avgCorrRevNp >= 0.7 ? 'positive' : 'warning',
      sourceSystem: 'TallyPrime',
      drillTitle: 'Monthly P&L Performance Series',
      drillSubtitle: `${snapshot.periodLabel} monthly actuals`,
      drillRows: periodMonths.map((m) => ({
        id: m.id,
        date: m.monthKey,
        party: m.label,
        reference: `Budget Rev ${formatINRCompact(m.budgetRevenue)}`,
        categoryOrLedger: `PAT ${formatINRCompact(m.netProfit)}`,
        status: `GM ${formatPercent((m.grossProfit / m.totalRevenue) * 100)}`,
        amount: m.totalRevenue,
        source: 'TallyPrime',
      })),
    },
  ];

  return {
    heatmapMonths: periodMonths.map((m) => ({ monthKey: m.monthKey, label: m.label })),
    performanceHeatmap,
    revenueProfitabilityBubbles,
    revenueBudgetWaterfall,
    revenueBudgetDiff,
    profitBudgetWaterfall,
    profitBudgetDiff,
    correlationMatrix,
    departmentComparison,
    growthMatrix,
    segmentContributions,
    topDriverSummary: {
      topSegment: topSeg?.segment ?? 'Enterprise',
      topSegmentSharePct: topSeg?.sharePct ?? 0,
      bestMonthLabel: bestMonth?.label ?? 'Mar',
      bestMonthProfit: bestMonth?.netProfit ?? 0,
      mostDisciplinedDept: bestDept?.departmentName ?? 'Engineering & R&D',
    },
    keyFindings,
  };
}

// ============================================================================
// Tab 2: Profitability Drivers Engine
// ============================================================================

export function computeProfitabilityDriversData(
  snapshot: DashboardSnapshot,
  filters: GlobalFilterState
): ProfitabilityDriversData {
  const periodMonths = getFilteredMonthlyRecords(filters);
  const totalRevenue = periodMonths.reduce((s, m) => s + m.totalRevenue, 0) || 1;
  const totalCogs = periodMonths.reduce((s, m) => s + m.totalCogs, 0);
  const totalGp = periodMonths.reduce((s, m) => s + m.grossProfit, 0);
  const totalDeptOpex = snapshot.departmentExpenses.reduce((s, d) => s + d.actual, 0);
  const unalloc = snapshot.unallocatedCorporateCost;
  const totalEbitda = Math.max(0, periodMonths.reduce((s, m) => s + m.ebitda, 0));
  const totalDa = periodMonths.reduce((s, m) => s + m.interestAndDepreciation, 0);
  const totalNetProfit = periodMonths.reduce((s, m) => s + m.netProfit, 0);

  // 1. Revenue-to-Net-Profit Sankey (Exact 1:1 Accounting Flows)
  const deptColors = ['#0891B2', '#2563EB', '#4F46E5', '#F59E0B', '#64748B'];
  const sankeyNodes: SankeyNodeInput[] = [
    { id: 'rev', label: 'Total Revenue', column: 0, value: totalRevenue, color: '#14243A', subtitle: '100.0%' },
    { id: 'cogs', label: 'Direct COGS', column: 1, value: totalCogs, color: '#E05260', subtitle: formatPercent((totalCogs / totalRevenue) * 100) },
    { id: 'gp', label: 'Gross Profit', column: 1, value: totalGp, color: '#059669', subtitle: formatPercent((totalGp / totalRevenue) * 100) },
    ...snapshot.departmentExpenses.map((d, i) => ({
      id: d.departmentId,
      label: d.departmentName.replace(' & ', '/').replace('Manufacturing/Operations', 'Mfg & Ops').replace('Enterprise Sales/CRM', 'Sales & CRM').replace('Supply Chain/Freight', 'Freight & Log'),
      column: 2,
      value: d.actual,
      color: deptColors[i % deptColors.length],
      subtitle: formatPercent((d.actual / totalRevenue) * 100),
    })),
    { id: 'unalloc', label: 'Unallocated Corp.', column: 2, value: unalloc, color: '#94A3B8', subtitle: formatPercent((unalloc / totalRevenue) * 100) },
    { id: 'ebitda', label: 'EBITDA', column: 2, value: totalEbitda, color: '#0891B2', subtitle: formatPercent((totalEbitda / totalRevenue) * 100) },
    { id: 'da', label: 'Int & Dep.', column: 3, value: totalDa, color: '#F59E0B', subtitle: formatPercent((totalDa / totalRevenue) * 100) },
    { id: 'pat', label: 'Net Profit (PAT)', column: 3, value: Math.max(0, totalNetProfit), color: '#059669', subtitle: formatPercent((totalNetProfit / totalRevenue) * 100) },
  ];

  const sankeyLinks: SankeyLinkInput[] = [
    { id: 'l-rev-cogs', source: 'rev', target: 'cogs', value: totalCogs, color: '#E05260' },
    { id: 'l-rev-gp', source: 'rev', target: 'gp', value: totalGp, color: '#059669' },
    ...snapshot.departmentExpenses.map((d, i) => ({
      id: `l-gp-${d.departmentId}`,
      source: 'gp',
      target: d.departmentId,
      value: d.actual,
      color: deptColors[i % deptColors.length],
    })),
    { id: 'l-gp-unalloc', source: 'gp', target: 'unalloc', value: unalloc, color: '#94A3B8' },
    { id: 'l-gp-ebitda', source: 'gp', target: 'ebitda', value: totalEbitda, color: '#0891B2' },
    { id: 'l-ebitda-da', source: 'ebitda', target: 'da', value: totalDa, color: '#F59E0B' },
    { id: 'l-ebitda-pat', source: 'ebitda', target: 'pat', value: Math.max(0, totalNetProfit), color: '#059669' },
  ];
  const sankeyReconciliationDiff = totalGp - (totalDeptOpex + unalloc + totalEbitda);

  // 2. Profit Margin Decomposition Waterfall (% of Revenue)
  const cogsPct = (totalCogs / totalRevenue) * 100;
  const gpPct = (totalGp / totalRevenue) * 100;
  const deptOpexPct = (totalDeptOpex / totalRevenue) * 100;
  const unallocPct = (unalloc / totalRevenue) * 100;
  const ebitdaPct = (totalEbitda / totalRevenue) * 100;
  const daPct = (totalDa / totalRevenue) * 100;
  const patPct = (totalNetProfit / totalRevenue) * 100;

  const marginWaterfall: MarginWaterfallStep[] = [
    { id: 'mw-rev', label: 'Revenue Base', pctValue: 100, startPct: 0, endPct: 100, amount: totalRevenue, isTotal: true, tone: 'total' },
    { id: 'mw-cogs', label: 'Direct COGS', pctValue: -cogsPct, startPct: gpPct, endPct: 100, amount: -totalCogs, tone: 'negative' },
    { id: 'mw-gp', label: 'Gross Margin', pctValue: gpPct, startPct: 0, endPct: gpPct, amount: totalGp, isTotal: true, tone: 'total' },
    { id: 'mw-opex', label: 'Dept Opex', pctValue: -deptOpexPct, startPct: gpPct - deptOpexPct, endPct: gpPct, amount: -totalDeptOpex, tone: 'negative' },
    { id: 'mw-unalloc', label: 'Unallocated', pctValue: -unallocPct, startPct: ebitdaPct, endPct: gpPct - deptOpexPct, amount: -unalloc, tone: 'neutral' },
    { id: 'mw-ebitda', label: 'EBITDA %', pctValue: ebitdaPct, startPct: 0, endPct: ebitdaPct, amount: totalEbitda, isTotal: true, tone: 'total' },
    { id: 'mw-da', label: 'Int & Dep', pctValue: -daPct, startPct: patPct, endPct: ebitdaPct, amount: -totalDa, tone: 'negative' },
    { id: 'mw-pat', label: 'Net Margin %', pctValue: patPct, startPct: 0, endPct: patPct, amount: totalNetProfit, isTotal: true, tone: 'positive' },
  ];

  // 3. Expense Contribution Pareto (Opex + Direct COGS combined for full cost structure visibility)
  const rawMaterialCost = Math.round(totalCogs * 0.81);
  const subconCost = totalCogs - rawMaterialCost;
  const allCostLedgers = [
    {
      ledgerId: 'LED-COGS',
      code: '5001',
      name: 'Raw Material & Component Consumption',
      group: 'Direct Cost',
      actual: rawMaterialCost,
      budget: Math.round(rawMaterialCost * 0.96),
      variancePct: 4.2,
    },
    {
      ledgerId: 'LED-SUBCON',
      code: '5008',
      name: 'Job Work & Subcontracting',
      group: 'Direct Cost',
      actual: subconCost,
      budget: Math.round(subconCost * 0.95),
      variancePct: 5.3,
    },
    ...snapshot.ledgerExpenses.map((l) => ({
      ledgerId: l.ledgerId,
      code: l.code,
      name: l.name,
      group: l.group,
      actual: l.actual,
      budget: l.budget,
      variancePct: l.variancePct,
    })),
  ].sort((a, b) => b.actual - a.actual);

  const totalAllCost = allCostLedgers.reduce((s, l) => s + l.actual, 0) || 1;
  let cumCost = 0;
  const expensePareto = allCostLedgers.map((l) => {
    const sharePct = (l.actual / totalAllCost) * 100;
    cumCost += l.actual;
    const cumulativePct = (cumCost / totalAllCost) * 100;
    return {
      ...l,
      sharePct: Number(sharePct.toFixed(1)),
      cumulativePct: Number(cumulativePct.toFixed(1)),
      isTop80: cumulativePct <= 82 || sharePct >= 15,
    };
  });

  // 4. Department Spend Heatmap (Cost Centers Only — explicit non-fabrication)
  const departmentHeatmapRows = snapshot.departmentExpenses.map((d) => {
    const monthlyVals = periodMonths.map((m) => m.expensesByDepartment[d.departmentId] ?? 0);
    const minV = Math.min(...monthlyVals);
    const maxV = Math.max(...monthlyVals);
    const spanV = maxV - minV || 1;
    return {
      departmentId: d.departmentId,
      departmentName: d.departmentName,
      totalActual: d.actual,
      totalBudget: d.budget,
      variancePct: d.variancePct,
      cells: periodMonths.map((m, idx) => ({
        monthKey: m.monthKey,
        label: m.label,
        actual: monthlyVals[idx],
        intensity: Number(((monthlyVals[idx] - minV) / spanV).toFixed(2)),
      })),
    };
  });

  // 5. Customer Revenue vs Gross Profitability Scatter (using RevenueAnalytics already reconciled)
  const customerProfitScatter = snapshot.revenueAnalytics.customerPareto.map((c) => ({
    customerId: c.customerId,
    name: c.name,
    shortName: c.shortName,
    segment: c.segment,
    bookedRevenue: c.bookedRevenue,
    grossProfit: c.grossProfit,
    grossMarginPct: c.grossMarginPct,
    outstandingAr: c.outstandingAr,
    overdueAr: c.overdueAr,
  }));

  // 6. Cost Category Treemap
  const treemapColors = ['#14243A', '#2563EB', '#0891B2', '#059669', '#F59E0B', '#E05260', '#64748B', '#475569'];
  const costCategoryTreemap = expensePareto.map((item, idx) => ({
    id: item.ledgerId,
    name: item.name,
    shortName: item.name.split(' & ')[0].slice(0, 22),
    group: item.group,
    actual: item.actual,
    shareOfTotalCostPct: item.sharePct,
    variancePct: item.variancePct,
    color: item.variancePct >= 12 ? '#E05260' : treemapColors[idx % treemapColors.length],
  }));

  // 7. Segment Gross Margin vs Company Net Margin Comparison
  const bpData = computeBusinessPerformanceData(snapshot, filters);
  const segmentMarginComparison = bpData.segmentContributions.map((seg) => ({
    segment: seg.segment,
    bookedRevenue: seg.bookedRevenue,
    segmentGrossMarginPct: seg.grossMarginPct,
    companyGrossMarginPct: Number(gpPct.toFixed(1)),
    companyNetMarginPct: Number(patPct.toFixed(1)),
    overheadGapPct: Number((gpPct - patPct).toFixed(1)),
  }));

  const topCostDriver = expensePareto[0];
  const biggestAnomaly = [...snapshot.ledgerExpenses].sort((a, b) => b.variancePct - a.variancePct)[0];
  const bestMarginCust = [...customerProfitScatter].sort((a, b) => b.grossMarginPct - a.grossMarginPct)[0];

  const keyFindings: BiKeyFinding[] = [
    {
      id: 'pd-finding-cogs',
      title: `${topCostDriver?.name ?? 'Direct COGS'} Absorbs ${formatPercent(topCostDriver?.sharePct ?? 0)} of Total Costs`,
      observation: `Direct material and component consumption totaled ${formatINRCompact(topCostDriver?.actual ?? 0)} (${formatPercent(cogsPct)} of Revenue), leaving ${formatPercent(gpPct)} Gross Margin.`,
      comparison: `Only ${expensePareto.filter((e) => e.isTop80).length} of ${expensePareto.length} cost ledgers drive >80% of total enterprise spend.`,
      impact: `Every 100 bps raw-material savings adds ${formatINRCompact(totalRevenue * 0.01)} directly to EBITDA and Net Profit.`,
      action: `Consolidate vendor volume rebates on ${topCostDriver?.name ?? 'top raw material'} contracts before next quarter.`,
      tone: 'neutral',
      sourceSystem: 'TallyPrime',
      drillTitle: 'Cost Structure Pareto Ledgers',
      drillSubtitle: `TallyPrime Direct Cost & Operating Expense ledgers (${snapshot.periodLabel})`,
      drillRows: expensePareto.map((e) => ({
        id: e.code,
        date: snapshot.periodLabel,
        party: e.name,
        reference: `${formatPercent(e.sharePct)} of total cost`,
        categoryOrLedger: e.group,
        status: `${formatSignedPercent(e.variancePct)} vs budget`,
        amount: e.actual,
        source: 'TallyPrime',
      })),
    },
    {
      id: 'pd-finding-leakage',
      title: `Opex & Overheads Consume ${formatPercent(gpPct - patPct)} of Revenue Margin`,
      observation: `Out of ${formatPercent(gpPct)} Gross Margin, Dept Opex (${formatPercent(deptOpexPct)}), Unallocated Corporate (${formatPercent(unallocPct)}), and Int & Dep (${formatPercent(daPct)}) leave ${formatPercent(patPct)} Net Margin.`,
      comparison: `${biggestAnomaly?.name} overran budget by ${formatSignedPercent(biggestAnomaly?.variancePct ?? 0)} (${formatINRCompact(biggestAnomaly?.varianceAmount ?? 0)}).`,
      impact: `Unbudgeted indirect expenses erode operating leverage even when gross sales hit plan.`,
      action: `Audit ${biggestAnomaly?.name} vouchers and enforce monthly cost-center ceilings.`,
      tone: (biggestAnomaly?.variancePct ?? 0) > 10 ? 'risk' : 'warning',
      sourceSystem: 'TallyPrime',
      drillTitle: 'Operating Expense Ledgers & Variances',
      drillSubtitle: `TallyPrime Indirect Expenses (${snapshot.periodLabel})`,
      drillRows: snapshot.ledgerExpenses.map((l) => ({
        id: l.code,
        date: snapshot.periodLabel,
        party: l.name,
        reference: `Budget ${formatINRCompact(l.budget)}`,
        categoryOrLedger: l.group,
        status: l.isAnomaly ? `Anomaly (${formatSignedPercent(l.variancePct)})` : formatSignedPercent(l.variancePct),
        amount: l.actual,
        source: 'TallyPrime',
      })),
    },
    {
      id: 'pd-finding-mix',
      title: `${bestMarginCust?.shortName ?? 'Top AMC Account'} Delivers Highest Account Gross Margin`,
      observation: `${bestMarginCust?.name ?? 'Top account'} yields ${formatPercent(bestMarginCust?.grossMarginPct ?? 0)} weighted gross margin on ${formatINRCompact(bestMarginCust?.bookedRevenue ?? 0)} billed revenue.`,
      comparison: `Exceeds company average gross margin (${formatPercent(gpPct)}) by ${formatSignedPercent((bestMarginCust?.grossMarginPct ?? 0) - gpPct)}.`,
      impact: `Shifting sales mix toward recurring AMC/SaaS & consumables lifts portfolio margin without proportional plant overhead.`,
      action: `Bundle multi-year AMC/consumables renewals into upcoming equipment proposals.`,
      tone: 'positive',
      sourceSystem: 'TallyPrime',
      drillTitle: 'Customer Gross Margin Ranking',
      drillSubtitle: `Category-weighted customer margins (before unallocated corporate overheads)`,
      drillRows: customerProfitScatter.map((c) => ({
        id: c.customerId,
        date: snapshot.periodLabel,
        party: c.name,
        reference: `GP ${formatINRCompact(c.grossProfit)}`,
        categoryOrLedger: c.segment,
        status: `${formatPercent(c.grossMarginPct)} GM`,
        amount: c.bookedRevenue,
        outstanding: c.outstandingAr,
        source: 'TallyPrime',
        customerId: c.customerId,
      })),
      customerId: bestMarginCust?.customerId,
    },
    {
      id: 'pd-finding-unalloc',
      title: 'Cost Allocation Boundary Preserves Accounting Accuracy',
      observation: `${formatINRCompact(unalloc)} in shared corporate overheads and ${formatINRCompact(totalDeptOpex)} in departmental cost centers are not assigned to individual customers or segments.`,
      comparison: `Represents ${formatPercent(deptOpexPct + unallocPct)} of total revenue across ${snapshot.departmentExpenses.length} cost centers.`,
      impact: `Evaluating customer profitability on direct category COGS avoids distorted decision-making from arbitrary overhead splits.`,
      action: `Use department budget variance for cost control and category mix for pricing decisions.`,
      tone: 'neutral',
      sourceSystem: 'TallyPrime',
      drillTitle: 'Unallocated & Departmental Cost Centers',
      drillSubtitle: `TallyPrime Cost Centers (${snapshot.periodLabel})`,
      drillRows: [
        ...snapshot.departmentExpenses.map((d) => ({
          id: d.departmentId,
          date: snapshot.periodLabel,
          party: d.departmentName,
          reference: `Budget ${formatINRCompact(d.budget)}`,
          categoryOrLedger: 'Allocated Cost Center',
          status: formatSignedPercent(d.variancePct),
          amount: d.actual,
          source: 'TallyPrime' as const,
        })),
        {
          id: 'LED-UNALLOC',
          date: snapshot.periodLabel,
          party: 'Unallocated Corporate Overheads & Audit (6095)',
          reference: `Budget ${formatINRCompact(snapshot.unallocatedCorporateBudget)}`,
          categoryOrLedger: 'Unallocated Shared Cost',
          status: 'Not allocated to departments/customers',
          amount: unalloc,
          source: 'TallyPrime' as const,
        },
      ],
    },
  ];

  return {
    sankeyNodes,
    sankeyLinks,
    sankeyReconciliationDiff,
    marginWaterfall,
    expensePareto,
    departmentHeatmap: {
      months: periodMonths.map((m) => ({ monthKey: m.monthKey, label: m.label })),
      rows: departmentHeatmapRows,
    },
    costAllocationLimitationNote:
      'Accounting Boundary: TallyPrime tracks Revenue by Product Category and Customer, while Operating Expenses are booked to 5 Departmental Cost Centers plus Unallocated Corporate (6095). Departments do not carry direct revenue tags, and customer profitability reflects direct category COGS without arbitrary indirect overhead allocation.',
    customerProfitScatter,
    costCategoryTreemap,
    segmentMarginComparison,
    keyFindings,
  };
}

// ============================================================================
// Tab 3: Customer Analytics Engine
// ============================================================================

export function computeCustomerAnalyticsData(
  snapshot: DashboardSnapshot,
  filters: GlobalFilterState
): CustomerAnalyticsData {
  const companyId = snapshot.company.id;
  const allCompanyInvoices = INVOICES.filter((i) => i.companyId === companyId);
  const fy25Invoices = allCompanyInvoices.filter((i) => i.financialYear === 'FY2024-25');
  const fy26Invoices = allCompanyInvoices.filter((i) => i.financialYear === 'FY2025-26');
  const paretoMap = new Map(snapshot.revenueAnalytics.customerPareto.map((p) => [p.customerId, p]));

  const avgRevenue =
    snapshot.customerPerformance.reduce((s, c) => s + c.bookedRevenueExclGst, 0) /
    (snapshot.customerPerformance.length || 1);
  const avgMargin = snapshot.revenueAnalytics.avgCustomerMarginPct;

  const customers: CustomerAnalyticsRow[] = snapshot.customerPerformance.map((cp) => {
    const custMaster = snapshot.customers.find((c) => c.customerId === cp.customerId)!;
    const pareto = paretoMap.get(cp.customerId);
    const gmPct = pareto?.grossMarginPct ?? avgMargin;
    const gp = pareto?.grossProfit ?? Math.round(cp.bookedRevenueExclGst * (gmPct / 100));

    // Prior year vs current year billing for growth
    const priorFyRev = fy25Invoices
      .filter((i) => i.customerId === cp.customerId)
      .reduce((s, i) => s + i.taxableAmount, 0);
    const currFyRev = fy26Invoices
      .filter((i) => i.customerId === cp.customerId)
      .reduce((s, i) => s + i.taxableAmount, 0);

    let growthPct = 0;
    let growthBasisLabel: 'YoY' | 'H2 vs H1' = 'YoY';
    if (filters.financialYear === 'FY2025-26' && priorFyRev > 0) {
      growthPct = ((currFyRev - priorFyRev) / priorFyRev) * 100;
      growthBasisLabel = 'YoY';
    } else {
      const custAll = snapshot.invoices.filter((i) => i.customerId === cp.customerId);
      const q4Rev = custAll
        .filter((i) => ['2026-01', '2026-02', '2026-03', '2025-01', '2025-02', '2025-03'].includes(i.monthKey))
        .reduce((s, i) => s + i.taxableAmount, 0);
      const earlierRev = custAll.reduce((s, i) => s + i.taxableAmount, 0) - q4Rev;
      growthPct = earlierRev > 0 ? ((q4Rev - earlierRev) / earlierRev) * 100 : q4Rev > 0 ? 28.0 : 0;
      growthBasisLabel = 'H2 vs H1';
    }

    const custInvoices = snapshot.invoices.filter((i) => i.customerId === cp.customerId);
    const totalBilledIncl = custInvoices.reduce((s, i) => s + i.totalAmount, 0);
    const totalPaid = custInvoices.reduce((s, i) => s + i.paidAmount, 0);
    const collectionRatioPct = totalBilledIncl > 0 ? (totalPaid / totalBilledIncl) * 100 : 100;

    const stalledDealCount = snapshot.deals.filter(
      (d) => d.customerId === cp.customerId && d.stalled
    ).length;

    const daysSinceLastTouch = Math.max(
      0,
      Math.round((ANCHOR_DATE_MS - Date.parse(`${custMaster.lastCrmTouchDate}T00:00:00Z`)) / 86_400_000)
    );

    // Earliest invoice determines cohort
    const earliestInv = [...allCompanyInvoices]
      .filter((i) => i.customerId === cp.customerId)
      .sort((a, b) => a.issueDate.localeCompare(b.issueDate))[0];
    const cohortLabel: 'FY24-25 Cohort' | 'FY25-26 Cohort' =
      earliestInv?.financialYear === 'FY2024-25' ? 'FY24-25 Cohort' : 'FY25-26 Cohort';

    // Transparent Rule-Based Segmentation
    let biSegment: CustomerBiSegment;
    let ruleMatchReason: string;
    const isHighValue = cp.bookedRevenueExclGst >= avgRevenue * 0.85 || (pareto?.sharePct ?? 0) >= 15;
    const hasHighCreditRisk = cp.overdueAr > 0 && (cp.maxOverdueDays >= 30 || cp.creditUtilizationPct >= 70);

    if (isHighValue && hasHighCreditRisk) {
      biSegment = 'High-Value High-Risk';
      ruleMatchReason = `High billing (${formatINRCompact(cp.bookedRevenueExclGst)}) + ${cp.maxOverdueDays}d overdue / ${cp.creditUtilizationPct}% credit used`;
    } else if (gmPct < avgMargin - 2.0) {
      biSegment = 'Low-Margin';
      ruleMatchReason = `Weighted GM ${formatPercent(gmPct)} below portfolio avg (${formatPercent(avgMargin)}) by >200 bps`;
    } else if (stalledDealCount > 0 || daysSinceLastTouch >= 25 || growthPct < -5) {
      biSegment = 'Declining Engagement';
      ruleMatchReason =
        stalledDealCount > 0
          ? `${stalledDealCount} stalled deal(s) & ${daysSinceLastTouch}d since CRM touch`
          : `${daysSinceLastTouch}d CRM inactivity / ${formatSignedPercent(growthPct)} trend`;
    } else if (isHighValue && cp.maxOverdueDays < 30 && gmPct >= avgMargin - 2.0) {
      biSegment = 'Strategic';
      ruleMatchReason = `Anchor revenue (${formatINRCompact(cp.bookedRevenueExclGst)}) with clean AR (<30d overdue) & healthy margin`;
    } else {
      biSegment = 'High-Growth';
      ruleMatchReason = `${formatSignedPercent(growthPct)} growth & ${formatINRCompact(cp.openPipelineValue)} active pipeline`;
    }

    const riskScore = Math.min(
      100,
      Math.round(
        Math.min(45, cp.maxOverdueDays * 0.55) +
          Math.min(35, cp.creditUtilizationPct * 0.38) +
          stalledDealCount * 15 +
          (daysSinceLastTouch > 25 ? 10 : 0)
      )
    );

    return {
      customerId: cp.customerId,
      name: cp.name,
      shortName: shortCustomerName(cp.name),
      tier: cp.segment,
      owner: cp.owner,
      biSegment,
      ruleMatchReason,
      bookedRevenue: cp.bookedRevenueExclGst,
      priorYearRevenue: priorFyRev,
      growthPct: Number(growthPct.toFixed(1)),
      growthBasisLabel,
      grossMarginPct: Number(gmPct.toFixed(1)),
      grossProfit: Math.round(gp),
      outstandingAr: cp.outstandingAr,
      overdueAr: cp.overdueAr,
      maxOverdueDays: cp.maxOverdueDays,
      creditUtilizationPct: cp.creditUtilizationPct,
      collectionRatioPct: Number(collectionRatioPct.toFixed(1)),
      openPipeline: cp.openPipelineValue,
      stalledDealCount,
      daysSinceLastTouch,
      riskScore,
      cohortLabel,
      firstInvoiceDate: earliestInv?.issueDate ?? '2026-01-01',
    };
  });

  const segmentDefs: { segment: CustomerBiSegment; color: string; ruleDefinition: string }[] = [
    {
      segment: 'Strategic',
      color: '#059669',
      ruleDefinition: 'Revenue >= 85% avg, GM >= avg − 2%, Max Overdue < 30d',
    },
    {
      segment: 'High-Growth',
      color: '#2563EB',
      ruleDefinition: 'Positive growth trajectory / active unstalled expansion pipeline',
    },
    {
      segment: 'High-Value High-Risk',
      color: '#E05260',
      ruleDefinition: 'Revenue >= 85% avg AND (Overdue >= 30d OR Credit Util >= 70%)',
    },
    {
      segment: 'Low-Margin',
      color: '#F59E0B',
      ruleDefinition: 'Category-weighted Gross Margin > 200 bps below company avg',
    },
    {
      segment: 'Declining Engagement',
      color: '#64748B',
      ruleDefinition: 'Stalled deal > 30d OR >= 25d since last CRM touch OR negative growth',
    },
  ];

  const segmentSummary = segmentDefs.map((def) => {
    const matched = customers.filter((c) => c.biSegment === def.segment);
    return {
      segment: def.segment,
      count: matched.length,
      revenue: matched.reduce((s, c) => s + c.bookedRevenue, 0),
      overdueAr: matched.reduce((s, c) => s + c.overdueAr, 0),
      openPipeline: matched.reduce((s, c) => s + c.openPipeline, 0),
      ruleDefinition: def.ruleDefinition,
      color: def.color,
    };
  });

  // Real Cohort Analysis based on earliest invoice date in mockDatabase
  const cohortPeriods = [
    { key: 'FY24-25 Q4', label: 'Q4 FY25', fy: 'FY2024-25' as FinancialYearId, months: ['2025-01', '2025-02', '2025-03'] },
    { key: 'FY25-26 Q1', label: 'Q1 FY26', fy: 'FY2025-26' as FinancialYearId, months: ['2025-04', '2025-05', '2025-06'] },
    { key: 'FY25-26 Q2', label: 'Q2 FY26', fy: 'FY2025-26' as FinancialYearId, months: ['2025-07', '2025-08', '2025-09'] },
    { key: 'FY25-26 Q3', label: 'Q3 FY26', fy: 'FY2025-26' as FinancialYearId, months: ['2025-10', '2025-11', '2025-12'] },
    { key: 'FY25-26 Q4', label: 'Q4 FY26', fy: 'FY2025-26' as FinancialYearId, months: ['2026-01', '2026-02', '2026-03'] },
  ];

  const cohorts: CustomerCohortRow[] = (['FY24-25 Cohort', 'FY25-26 Cohort'] as const).map((cLabel) => {
    const memberIds = customers.filter((c) => c.cohortLabel === cLabel).map((c) => c.customerId);
    const totalMembers = memberIds.length || 1;
    return {
      cohortLabel: cLabel,
      acquiredCustomers: memberIds.length,
      quarters: cohortPeriods.map((qp) => {
        const qInvs = allCompanyInvoices.filter(
          (inv) => memberIds.includes(inv.customerId) && qp.months.includes(inv.monthKey)
        );
        const activeCount = new Set(qInvs.map((i) => i.customerId)).size;
        const rev = qInvs.reduce((s, i) => s + i.taxableAmount, 0);
        return {
          quarterKey: qp.key,
          label: qp.label,
          activeCustomers: activeCount,
          retentionPct: Number(((activeCount / totalMembers) * 100).toFixed(0)),
          revenue: rev,
        };
      }),
    };
  });

  const highRiskGroup = customers.filter((c) => c.biSegment === 'High-Value High-Risk');
  const strategicGroup = customers.filter((c) => c.biSegment === 'Strategic');
  const topOverdueCust = [...customers].sort((a, b) => b.overdueAr - a.overdueAr)[0];
  const topStrategic = [...strategicGroup].sort((a, b) => b.bookedRevenue - a.bookedRevenue)[0];

  const keyFindings: BiKeyFinding[] = [
    {
      id: 'ca-finding-risk',
      title: `${highRiskGroup.length} High-Value Account(s) Trigger Credit Risk Guardrail`,
      observation: `${topOverdueCust?.name ?? 'Top overdue customer'} holds ${formatINRCompact(topOverdueCust?.overdueAr ?? 0)} overdue (${topOverdueCust?.maxOverdueDays ?? 0}d) at ${topOverdueCust?.creditUtilizationPct ?? 0}% credit utilization.`,
      comparison: `High-Value High-Risk accounts hold ${formatINRCompact(highRiskGroup.reduce((s, c) => s + c.overdueAr, 0))} total overdue alongside ${formatINRCompact(highRiskGroup.reduce((s, c) => s + c.openPipeline, 0))} open pipeline.`,
      impact: `New Zoho CRM deals for these accounts risk automatic credit freezes until older invoices clear.`,
      action: `Tie Phase-II / expansion proposals to an immediate partial-settlement milestone.`,
      tone: highRiskGroup.length > 0 ? 'risk' : 'positive',
      sourceSystem: 'TallyPrime + Zoho CRM',
      drillTitle: `${topOverdueCust?.name ?? 'High-Risk'} Open Invoices`,
      drillSubtitle: 'TallyPrime overdue debtor ledger',
      drillRows: snapshot.invoices
        .filter((i) => highRiskGroup.some((h) => h.customerId === i.customerId))
        .map(invoiceToTxRow),
      customerId: topOverdueCust?.customerId,
    },
    {
      id: 'ca-finding-pareto',
      title: `Top ${snapshot.revenueAnalytics.vitalFewCount} Accounts Concentrate ${formatPercent(snapshot.revenueAnalytics.vitalFewSharePct)} of Billing`,
      observation: `${snapshot.revenueAnalytics.vitalFewCount} of ${customers.length} active customers generate ${formatPercent(snapshot.revenueAnalytics.vitalFewSharePct)} of invoiced revenue.`,
      comparison: `Strategic anchor ${topStrategic?.shortName ?? 'account'} maintains ${formatPercent(topStrategic?.collectionRatioPct ?? 100)} collection realization.`,
      impact: `High concentration amplifies both upside from Strategic expansions and downside from single-account churn or delay.`,
      action: `Accelerate onboarding of High-Growth mid-market accounts to diversify revenue concentration.`,
      tone: snapshot.revenueAnalytics.vitalFewSharePct > 70 ? 'warning' : 'neutral',
      sourceSystem: 'TallyPrime',
      drillTitle: 'Customer Concentration Ranking',
      drillSubtitle: `Top accounts by booked revenue (${snapshot.periodLabel})`,
      drillRows: [...customers]
        .sort((a, b) => b.bookedRevenue - a.bookedRevenue)
        .map((c) => ({
          id: c.customerId,
          date: c.firstInvoiceDate,
          party: c.name,
          reference: c.biSegment,
          categoryOrLedger: c.owner,
          status: `${formatPercent(c.grossMarginPct)} GM`,
          amount: c.bookedRevenue,
          outstanding: c.outstandingAr,
          overdueDays: c.maxOverdueDays,
          source: 'TallyPrime',
          customerId: c.customerId,
        })),
    },
    {
      id: 'ca-finding-cohort',
      title: 'FY24-25 Legacy Cohort Sustains Q4 Expansion Billing',
      observation: `The FY24-25 cohort (${cohorts[0]?.acquiredCustomers ?? 0} accounts) recorded ${formatINRCompact(cohorts[0]?.quarters[4]?.revenue ?? 0)} in Q4 FY26, while FY25-26 new accounts added ${formatINRCompact(cohorts[1]?.quarters[4]?.revenue ?? 0)}.`,
      comparison: `Repeat & AMC base accounts for ${formatPercent(snapshot.revenueAnalytics.repeatSharePct)} of total monthly revenue.`,
      impact: `Retention of FY24-25 enterprise buyers stabilizes cash inflows even when new deal cycles lengthen.`,
      action: `Run quarterly executive business reviews on FY25-26 cohort buyers to convert first orders into AMC contracts.`,
      tone: 'positive',
      sourceSystem: 'TallyPrime',
      drillTitle: 'All Customer Invoices Across Cohorts',
      drillSubtitle: 'TallyPrime historical invoice ledger',
      drillRows: allCompanyInvoices.map(invoiceToTxRow),
    },
  ];

  return {
    customers,
    segmentSummary,
    paretoVitalFewCount: snapshot.revenueAnalytics.vitalFewCount,
    paretoVitalFewSharePct: snapshot.revenueAnalytics.vitalFewSharePct,
    retentionSeries: snapshot.revenueAnalytics.retentionAcquisitionSeries,
    cohorts,
    keyFindings,
  };
}

// ============================================================================
// Tab 4: Sales-to-Cash Analytics Engine (Strict Relational Joins Only)
// ============================================================================

export function computeSalesToCashData(
  snapshot: DashboardSnapshot,
  filters: GlobalFilterState
): SalesToCashData {
  const companyId = snapshot.company.id;
  const allCompanyDeals = ZOHO_DEALS.filter((d) => d.companyId === companyId);
  const allCompanyInvoices = INVOICES.filter((i) => i.companyId === companyId);
  const allCompanyReceipts = RECEIPTS.filter((r) => r.companyId === companyId);

  // Period-aware invoice list for AR / collection diagnostics, while explicit deal linkage checks company invoices
  const periodInvoices = snapshot.invoices;
  const receiptByInvoiceMap = new Map<string, ReceiptRecord[]>();
  allCompanyReceipts.forEach((rcpt) => {
    const arr = receiptByInvoiceMap.get(rcpt.invoiceId) ?? [];
    arr.push(rcpt);
    receiptByInvoiceMap.set(rcpt.invoiceId, arr);
  });

  const openDeals = allCompanyDeals.filter((d) => d.stage !== 'Closed Won' && d.stage !== 'Closed Lost');
  const closedWonDeals = allCompanyDeals.filter((d) => d.stage === 'Closed Won');
  const closedLostDeals = allCompanyDeals.filter((d) => d.stage === 'Closed Lost');

  // Strict explicit linkage: inv.linkedDealId === deal.dealId
  const matchedDeals: SalesToCashMatchedDeal[] = [];
  const wonDealsAwaitingInvoicing: ZohoDealRecord[] = [];
  const linkedInvoiceIds = new Set<string>();

  closedWonDeals.forEach((deal) => {
    const linkedInvoices = allCompanyInvoices.filter((inv) => inv.linkedDealId === deal.dealId);
    if (linkedInvoices.length === 0) {
      wonDealsAwaitingInvoicing.push(deal);
      return;
    }
    linkedInvoices.forEach((inv) => {
      linkedInvoiceIds.add(inv.invoiceId);
      const rcpts = receiptByInvoiceMap.get(inv.invoiceId) ?? [];
      const latestRcpt = [...rcpts].sort((a, b) => b.date.localeCompare(a.date))[0];
      const invDelay = deal.closedWonDate ? Math.max(0, daysBetween(deal.closedWonDate, inv.issueDate)) : null;
      const collDays = latestRcpt ? Math.max(0, daysBetween(inv.issueDate, latestRcpt.date)) : null;
      matchedDeals.push({
        dealId: deal.dealId,
        dealName: deal.dealName,
        customerId: deal.customerId,
        customerName: deal.customerName,
        owner: deal.owner,
        dealAmount: deal.amount,
        closedWonDate: deal.closedWonDate ?? deal.expectedCloseDate,
        linkedInvoiceId: inv.invoiceId,
        invoiceDate: inv.issueDate,
        invoiceTaxable: inv.taxableAmount,
        invoiceTotal: inv.totalAmount,
        collectedAmount: inv.paidAmount,
        outstandingAmount: inv.outstandingAmount,
        overdueDays: inv.overdueDays,
        invoicingDelayDays: invDelay,
        collectionDays: collDays,
      });
    });
  });

  // Unmatched Direct Tally Invoices (strictly no linkedDealId) within selected period
  const unmatchedDirectInvoices = periodInvoices.filter((inv) => !inv.linkedDealId);
  const linkedPeriodInvoices = periodInvoices.filter((inv) => Boolean(inv.linkedDealId));

  const wonInvoicedDealIds = new Set(matchedDeals.map((m) => m.dealId));
  const closedWonValue = closedWonDeals.reduce((s, d) => s + d.amount, 0);
  const wonAwaitingInvoiceValue = wonDealsAwaitingInvoicing.reduce((s, d) => s + d.amount, 0);
  const wonLinkedDealValue = closedWonDeals
    .filter((d) => wonInvoicedDealIds.has(d.dealId))
    .reduce((s, d) => s + d.amount, 0);

  const linkedInvoicedTotalInclGst = matchedDeals.reduce((s, m) => s + m.invoiceTotal, 0);
  const linkedCollectedAmount = matchedDeals.reduce((s, m) => s + m.collectedAmount, 0);
  const linkedOutstandingAmount = matchedDeals.reduce((s, m) => s + m.outstandingAmount, 0);

  const unmatchedInvoicedTaxable = unmatchedDirectInvoices.reduce((s, i) => s + i.taxableAmount, 0);
  const unmatchedInvoicedTotalInclGst = unmatchedDirectInvoices.reduce((s, i) => s + i.totalAmount, 0);
  const unmatchedCollectedAmount = unmatchedDirectInvoices.reduce((s, i) => s + i.paidAmount, 0);
  const unmatchedOutstandingAmount = unmatchedDirectInvoices.reduce((s, i) => s + i.outstandingAmount, 0);

  const totalPeriodBilled = periodInvoices.reduce((s, i) => s + i.totalAmount, 0) || 1;
  const totalPeriodCollected = periodInvoices.reduce((s, i) => s + i.paidAmount, 0);
  const overallInvoiceToPaymentPct = (totalPeriodCollected / totalPeriodBilled) * 100;

  const dealToInvoicePct =
    closedWonDeals.length > 0 ? (wonInvoicedDealIds.size / closedWonDeals.length) * 100 : 0;

  // Cycle durations
  const cycleDurations = closedWonDeals
    .filter((d) => d.createdDate && (d.closedWonDate || d.expectedCloseDate))
    .map((d) => Math.max(1, daysBetween(d.createdDate!, d.closedWonDate ?? d.expectedCloseDate)));
  const avgSalesCycleDays = cycleDurations.length
    ? Math.round(cycleDurations.reduce((s, v) => s + v, 0) / cycleDurations.length)
    : 0;

  const invoicingDelays = matchedDeals
    .map((m) => m.invoicingDelayDays)
    .filter((v): v is number => v !== null);
  const avgInvoicingDelayDays = invoicingDelays.length
    ? Math.round(invoicingDelays.reduce((s, v) => s + v, 0) / invoicingDelays.length)
    : 0;

  const collectionDurations = allCompanyReceipts
    .map((rcpt) => {
      const inv = allCompanyInvoices.find((i) => i.invoiceId === rcpt.invoiceId);
      return inv ? Math.max(1, daysBetween(inv.issueDate, rcpt.date)) : null;
    })
    .filter((v): v is number => v !== null);
  const avgCollectionDurationDays = collectionDurations.length
    ? Math.round(collectionDurations.reduce((s, v) => s + v, 0) / collectionDurations.length)
    : 0;

  // Sales-to-Cash Sankey (Strictly separates CRM Pipeline from Booked Tally Revenue)
  const openPipelineVal = openDeals.reduce((s, d) => s + d.amount, 0);
  const closedLostVal = closedLostDeals.reduce((s, d) => s + d.amount, 0);
  const totalTrackedOppVal = openPipelineVal + closedWonValue + closedLostVal;

  const sankeyNodes: SankeyNodeInput[] = [
    { id: 'crm-all', label: 'Zoho Opportunities', column: 0, value: totalTrackedOppVal, color: '#2563EB', subtitle: `${allCompanyDeals.length} deals` },
    { id: 'crm-open', label: 'Open CRM Pipeline', column: 1, value: openPipelineVal, color: '#0891B2', subtitle: 'Projected only' },
    { id: 'crm-lost', label: 'Closed Lost', column: 1, value: closedLostVal, color: '#94A3B8', subtitle: `${closedLostDeals.length} deal(s)` },
    { id: 'crm-won', label: 'Closed Won Deals', column: 1, value: closedWonValue, color: '#059669', subtitle: `${closedWonDeals.length} deals` },
    { id: 'won-unbilled', label: 'Won Awaiting Invoice', column: 2, value: wonAwaitingInvoiceValue, color: '#F59E0B', subtitle: `${wonDealsAwaitingInvoicing.length} unbilled` },
    { id: 'tally-linked', label: 'Linked Tally Invoices', column: 2, value: linkedInvoicedTotalInclGst, color: '#14243A', subtitle: `${matchedDeals.length} linked` },
    { id: 'tally-direct', label: 'Direct Tally (Unlinked)', column: 2, value: unmatchedInvoicedTotalInclGst, color: '#475569', subtitle: `${unmatchedDirectInvoices.length} direct` },
    { id: 'cash-collected', label: 'Collected Cash (Tally)', column: 3, value: linkedCollectedAmount + unmatchedCollectedAmount, color: '#059669', subtitle: formatPercent(overallInvoiceToPaymentPct) },
    { id: 'ar-outstanding', label: 'Outstanding AR (Tally)', column: 3, value: linkedOutstandingAmount + unmatchedOutstandingAmount, color: '#E05260', subtitle: 'Open / Overdue' },
  ];

  // Ensure visual widths respect source/target flow cleanly while preserving exact labels:
  // Note: Won Deals -> Linked Tally Invoices uses wonLinkedDealValue on the deal-side bridge if invoice differs from deal value (e.g. partial phase invoicing), so we size the Linked Tally node to max(linkedInvoicedTotalInclGst, linkedCollected+linkedOutstanding) and keep Cash + AR = Linked + Direct!
  const sankeyLinks: SankeyLinkInput[] = [
    { id: 's2c-1', source: 'crm-all', target: 'crm-open', value: openPipelineVal, color: '#0891B2' },
    { id: 's2c-2', source: 'crm-all', target: 'crm-lost', value: closedLostVal, color: '#94A3B8' },
    { id: 's2c-3', source: 'crm-all', target: 'crm-won', value: closedWonValue, color: '#059669' },
    { id: 's2c-4', source: 'crm-won', target: 'won-unbilled', value: wonAwaitingInvoiceValue, color: '#F59E0B' },
    { id: 's2c-5', source: 'crm-won', target: 'tally-linked', value: Math.min(wonLinkedDealValue, linkedInvoicedTotalInclGst) || wonLinkedDealValue, color: '#2563EB' },
    { id: 's2c-6', source: 'tally-linked', target: 'cash-collected', value: linkedCollectedAmount, color: '#059669' },
    { id: 's2c-7', source: 'tally-linked', target: 'ar-outstanding', value: linkedOutstandingAmount, color: '#E05260' },
    { id: 's2c-8', source: 'tally-direct', target: 'cash-collected', value: unmatchedCollectedAmount, color: '#059669' },
    { id: 's2c-9', source: 'tally-direct', target: 'ar-outstanding', value: unmatchedOutstandingAmount, color: '#E05260' },
  ];

  // Exception 2: Invoiced customers with delayed collections
  const invoicedDelayedCollections = periodInvoices
    .filter((i) => i.outstandingAmount > 0 && i.overdueDays > 0)
    .sort((a, b) => b.overdueDays - a.overdueDays)
    .map((inv) => ({
      invoiceId: inv.invoiceId,
      customerId: inv.customerId,
      customerName: inv.customerName,
      issueDate: inv.issueDate,
      dueDate: inv.dueDate,
      totalAmount: inv.totalAmount,
      paidAmount: inv.paidAmount,
      outstandingAmount: inv.outstandingAmount,
      overdueDays: inv.overdueDays,
      linkedDealId: inv.linkedDealId,
      receiptCount: (receiptByInvoiceMap.get(inv.invoiceId) ?? []).length,
    }));

  // Exception 3: Customers with BOTH Open Pipeline AND Overdue AR
  const pipelineWithOverdueExposure = snapshot.customerPerformance
    .filter((c) => c.openPipelineValue > 0 && c.overdueAr > 0)
    .map((c) => ({
      customerId: c.customerId,
      customerName: c.name,
      owner: c.owner,
      openPipelineValue: c.openPipelineValue,
      openDealCount: c.openDealCount,
      stalledDealCount: openDeals.filter((d) => d.customerId === c.customerId && d.stalled).length,
      overdueAr: c.overdueAr,
      maxOverdueDays: c.maxOverdueDays,
    }))
    .sort((a, b) => b.overdueAr - a.overdueAr);

  // Sales Owner Revenue vs Collection Matrix
  const owners = Array.from(new Set(allCompanyDeals.map((d) => d.owner)));
  const ownerS2CMatrix = owners.map((owner) => {
    const ownerWonDeals = closedWonDeals.filter((d) => d.owner === owner);
    const ownerOpenDeals = openDeals.filter((d) => d.owner === owner);
    const ownerMatched = matchedDeals.filter((m) => m.owner === owner);
    const ownerUnbilled = wonDealsAwaitingInvoicing.filter((d) => d.owner === owner);
    const ownerCustomers = snapshot.customers
      .filter((c) => c.zohoAccountOwner === owner)
      .map((c) => c.customerId);
    const ownerCustomerInvoices = periodInvoices.filter((i) => ownerCustomers.includes(i.customerId));
    const billedIncl = ownerCustomerInvoices.reduce((s, i) => s + i.totalAmount, 0);
    const collected = ownerCustomerInvoices.reduce((s, i) => s + i.paidAmount, 0);
    const overdueAr = ownerCustomerInvoices
      .filter((i) => i.overdueDays > 0)
      .reduce((s, i) => s + i.outstandingAmount, 0);
    const cycles = ownerWonDeals
      .filter((d) => d.createdDate && (d.closedWonDate || d.expectedCloseDate))
      .map((d) => Math.max(1, daysBetween(d.createdDate!, d.closedWonDate ?? d.expectedCloseDate)));

    return {
      owner,
      closedWonValue: ownerWonDeals.reduce((s, d) => s + d.amount, 0),
      linkedInvoicedTotal: ownerMatched.reduce((s, m) => s + m.invoiceTotal, 0),
      wonUnbilledValue: ownerUnbilled.reduce((s, d) => s + d.amount, 0),
      openPipelineValue: ownerOpenDeals.reduce((s, d) => s + d.amount, 0),
      linkedCollected: collected,
      collectionRatePct: billedIncl > 0 ? Number(((collected / billedIncl) * 100).toFixed(1)) : 100,
      linkedOverdueAr: overdueAr,
      avgCycleDays: cycles.length ? Math.round(cycles.reduce((s, v) => s + v, 0) / cycles.length) : 0,
    };
  });

  const keyFindings: BiKeyFinding[] = [
    {
      id: 's2c-finding-unbilled',
      title: `${wonDealsAwaitingInvoicing.length} Closed-Won Deal(s) Awaiting Tally Invoicing`,
      observation: `${formatINRCompact(wonAwaitingInvoiceValue)} across ${wonDealsAwaitingInvoicing.length} Closed-Won Zoho deal(s) (${wonDealsAwaitingInvoicing.map((d) => d.dealId).join(', ')}) have zero linked TallyPrime invoices.`,
      comparison: `Deal-to-invoice conversion stands at ${formatPercent(dealToInvoicePct)} (${wonInvoicedDealIds.size}/${closedWonDeals.length} won deals linked via explicit deal ID).`,
      impact: `Delays revenue recognition and pushes cash collection further out by ${avgInvoicingDelayDays} days on average.`,
      action: `Raise Tally sales voucher immediately for ${wonDealsAwaitingInvoicing[0]?.customerName ?? 'won deals'} to initiate the credit clock.`,
      tone: wonDealsAwaitingInvoicing.length > 0 ? 'warning' : 'positive',
      sourceSystem: 'TallyPrime + Zoho CRM',
      drillTitle: 'Closed-Won Deals Awaiting Invoicing',
      drillSubtitle: 'Zoho Closed Won deals with no matching TallyPrime linkedDealId',
      drillRows: wonDealsAwaitingInvoicing.map(dealToTxRow),
      customerId: wonDealsAwaitingInvoicing[0]?.customerId,
    },
    {
      id: 's2c-finding-unmatched',
      title: `${unmatchedDirectInvoices.length} Direct Tally Invoice(s) Without Zoho Deal Link`,
      observation: `${formatINRCompact(unmatchedInvoicedTaxable)} (${formatPercent((unmatchedInvoicedTotalInclGst / totalPeriodBilled) * 100)} of period billing) entered TallyPrime without a Zoho CRM deal reference.`,
      comparison: `Collected ${formatINRCompact(unmatchedCollectedAmount)} with ${formatINRCompact(unmatchedOutstandingAmount)} still open on direct orders.`,
      impact: `Direct repeat/AMC billing bypasses CRM pipeline visibility unless explicit deal IDs are logged at PO receipt.`,
      action: `Enforce mandatory Zoho Deal ID tagging on Tally vouchers for orders above ₹10 L.`,
      tone: 'neutral',
      sourceSystem: 'TallyPrime',
      drillTitle: 'Unmatched Direct Tally Invoices (No linkedDealId)',
      drillSubtitle: `Separated intentionally without customer-name guessing (${filters.financialYear})`,
      drillRows: unmatchedDirectInvoices.map(invoiceToTxRow),
    },
    {
      id: 's2c-finding-conflict',
      title: `${pipelineWithOverdueExposure.length} Accounts Hold Open Pipeline Alongside Overdue AR`,
      observation: `${pipelineWithOverdueExposure.length} customers carry ${formatINRCompact(pipelineWithOverdueExposure.reduce((s, p) => s + p.overdueAr, 0))} overdue AR while negotiating ${formatINRCompact(pipelineWithOverdueExposure.reduce((s, p) => s + p.openPipelineValue, 0))} in Zoho CRM.`,
      comparison: `${invoicedDelayedCollections.length} open invoices have slipped past due date (avg collection cycle ${avgCollectionDurationDays} days).`,
      impact: `Closing deals with delinquent payers increases bad-debt exposure and strains working capital.`,
      action: `Require Finance AR clearance before Sales signs commercial terms on overlapping accounts.`,
      tone: pipelineWithOverdueExposure.length > 0 ? 'risk' : 'positive',
      sourceSystem: 'TallyPrime + Zoho CRM',
      drillTitle: 'Delayed Invoices Blocking Pipeline',
      drillSubtitle: 'Overdue TallyPrime invoices on accounts with active deals',
      drillRows: invoicedDelayedCollections.map((inv) => ({
        id: inv.invoiceId,
        date: inv.dueDate,
        party: inv.customerName,
        reference: inv.linkedDealId ? `Linked ${inv.linkedDealId}` : 'Direct Order',
        categoryOrLedger: `${inv.receiptCount} receipt(s)`,
        status: `${inv.overdueDays}d overdue`,
        amount: inv.totalAmount,
        outstanding: inv.outstandingAmount,
        overdueDays: inv.overdueDays,
        source: 'TallyPrime',
        customerId: inv.customerId,
      })),
    },
    {
      id: 's2c-finding-cycle',
      title: `End-to-End Cash Cycle Averages ${avgSalesCycleDays + avgInvoicingDelayDays + avgCollectionDurationDays} Days`,
      observation: `Deals take ${avgSalesCycleDays}d to close, ${avgInvoicingDelayDays}d to invoice after close, and ${avgCollectionDurationDays}d to collect receipt.`,
      comparison: `Overall invoice-to-payment realization in ${snapshot.periodLabel} is ${formatPercent(overallInvoiceToPaymentPct)}.`,
      impact: `Shaving 10 days from post-close invoicing & collection unlocks immediate operating cash without external debt.`,
      action: `Automate milestone invoice triggers on Closed-Won handoff between Zoho CRM and TallyPrime.`,
      tone: avgInvoicingDelayDays > 25 ? 'warning' : 'positive',
      sourceSystem: 'TallyPrime + Zoho CRM',
      drillTitle: 'Matched Deal-to-Invoice-to-Cash Chain',
      drillSubtitle: 'Explicitly linked via invoice.linkedDealId === deal.dealId',
      drillRows: matchedDeals.map((m) => ({
        id: `${m.dealId} → ${m.linkedInvoiceId}`,
        date: m.invoiceDate,
        party: m.customerName,
        reference: `${m.dealName} (${m.invoicingDelayDays ?? 0}d lag)`,
        categoryOrLedger: m.owner,
        status: m.outstandingAmount === 0 ? 'Fully Collected' : `${formatINRCompact(m.outstandingAmount)} open`,
        amount: m.invoiceTotal,
        outstanding: m.outstandingAmount,
        overdueDays: m.overdueDays,
        source: 'TallyPrime',
        customerId: m.customerId,
      })),
    },
  ];

  return {
    sankeyNodes,
    sankeyLinks,
    summaryMetrics: {
      closedWonCount: closedWonDeals.length,
      closedWonValue,
      wonInvoicedCount: wonInvoicedDealIds.size,
      wonAwaitingInvoiceCount: wonDealsAwaitingInvoicing.length,
      wonAwaitingInvoiceValue,
      dealToInvoicePct: Number(dealToInvoicePct.toFixed(1)),
      linkedInvoiceCount: linkedPeriodInvoices.length,
      linkedInvoicedTotalInclGst,
      linkedCollectedAmount,
      linkedOutstandingAmount,
      unmatchedInvoiceCount: unmatchedDirectInvoices.length,
      unmatchedInvoicedTaxable,
      unmatchedInvoicedTotalInclGst,
      unmatchedCollectedAmount,
      unmatchedOutstandingAmount,
      overallInvoiceToPaymentPct: Number(overallInvoiceToPaymentPct.toFixed(1)),
      avgSalesCycleDays,
      avgInvoicingDelayDays,
      avgCollectionDurationDays,
      openPipelineValueSeparate: openPipelineVal,
    },
    matchedDeals,
    wonDealsAwaitingInvoicing,
    invoicedDelayedCollections,
    pipelineWithOverdueExposure,
    unmatchedDirectInvoices,
    ownerS2CMatrix,
    keyFindings,
  };
}

// ============================================================================
// Tab 5: Pattern Discovery Engine
// ============================================================================

export function computePatternDiscoveryData(
  snapshot: DashboardSnapshot,
  filters: GlobalFilterState
): PatternDiscoveryData {
  const companyId = snapshot.company.id;
  const fullFyMonths = MONTHLY_FINANCIALS.filter(
    (m) => m.companyId === companyId && m.financialYear === filters.financialYear
  ).sort((a, b) => a.monthIndex - b.monthIndex);

  // 1. Statistical Correlation Matrix (Full FY 12 months so Pearson r is statistically sound)
  const corrVariables = [
    { key: 'revenue', label: 'Revenue' },
    { key: 'cogs', label: 'COGS' },
    { key: 'opex', label: 'Opex' },
    { key: 'freight', label: 'Freight Cost' },
    { key: 'nmPct', label: 'Net Margin %' },
    { key: 'cash', label: 'Closing Cash' },
  ];
  const corrSeries: Record<string, number[]> = {
    revenue: fullFyMonths.map((m) => m.totalRevenue),
    cogs: fullFyMonths.map((m) => m.totalCogs),
    opex: fullFyMonths.map((m) => m.totalOperatingExpenses),
    freight: fullFyMonths.map((m) => m.expensesByLedger['LED-FREIGHT'] ?? 0),
    nmPct: fullFyMonths.map((m) => (m.totalRevenue ? (m.netProfit / m.totalRevenue) * 100 : 0)),
    cash: fullFyMonths.map((m) => m.cashClosing),
  };
  const corrCells: CorrelationCell[] = [];
  for (const rV of corrVariables) {
    for (const cV of corrVariables) {
      corrCells.push({
        rowKey: rV.key,
        colKey: cV.key,
        r: rV.key === cV.key ? 1 : pearsonCorrelation(corrSeries[rV.key], corrSeries[cV.key]),
      });
    }
  }
  const correlationMatrix: CorrelationMatrixData = {
    variables: corrVariables,
    cells: corrCells,
    sampleCount: fullFyMonths.length,
    scopeNote: `${filters.financialYear} (12 Monthly Vouchers) · Statistical association only; correlation does not imply causation.`,
  };

  // 2. Monthly Seasonality Heatmap (Index vs FY Mean = 100)
  const seasonGetters: { label: string; fn: (m: MonthlyFinancialRecord) => number }[] = [
    { label: 'Revenue', fn: (m) => m.totalRevenue },
    { label: 'Direct COGS', fn: (m) => m.totalCogs },
    { label: 'Operating Expenses', fn: (m) => m.totalOperatingExpenses },
    { label: 'Net Profit', fn: (m) => m.netProfit },
    { label: 'Cash Inflow', fn: (m) => m.cashInflow },
  ];

  const seasonalityHeatmap = {
    months: fullFyMonths.map((m) => ({ monthKey: m.monthKey, label: m.label })),
    rows: seasonGetters.map((sg) => {
      const vals = fullFyMonths.map(sg.fn);
      const mean = vals.reduce((s, v) => s + v, 0) / (vals.length || 1);
      const indices = vals.map((v) => (mean ? (v / mean) * 100 : 100));
      const minI = Math.min(...indices);
      const maxI = Math.max(...indices);
      const spanI = maxI - minI || 1;
      return {
        metricLabel: sg.label,
        cells: fullFyMonths.map((m, idx) => ({
          monthKey: m.monthKey,
          label: m.label,
          indexVsMean: Number(indices[idx].toFixed(0)),
          rawValue: vals[idx],
          intensity: Number(((indices[idx] - minI) / spanI).toFixed(2)),
        })),
      };
    }),
  };

  // 3. Expense Anomaly Scatter
  const expenseAnomalyScatter = snapshot.ledgerExpenses.map((l) => ({
    ledgerId: l.ledgerId,
    name: l.name,
    group: l.group,
    actual: l.actual,
    budget: l.budget,
    variancePct: l.variancePct,
    varianceAmount: l.varianceAmount,
    isAnomaly: l.isAnomaly || l.variancePct >= 10,
  }));

  // 4. Box Plots (Invoice Values, Overdue Delays, Receipt Realization Days)
  const allCompanyInvoices = INVOICES.filter((i) => i.companyId === companyId);
  const allCompanyReceipts = RECEIPTS.filter((r) => r.companyId === companyId);

  const invoiceBox = buildBoxPlot(
    'bp-invoices',
    'Invoice Taxable Value (₹)',
    'INR',
    allCompanyInvoices.map((i) => ({
      id: i.invoiceId,
      label: `${i.invoiceId} · ${shortCustomerName(i.customerName)}`,
      value: i.taxableAmount,
      customerId: i.customerId,
    }))
  );

  const delayItems = allCompanyInvoices
    .filter((i) => i.overdueDays > 0 || i.outstandingAmount > 0)
    .map((i) => ({
      id: i.invoiceId,
      label: `${i.invoiceId} · ${shortCustomerName(i.customerName)}`,
      value: i.overdueDays,
      customerId: i.customerId,
    }));
  const delayBox = buildBoxPlot('bp-delays', 'Open Invoice Overdue Days', 'Days', delayItems);

  const receiptDaysItems = allCompanyReceipts
    .map((r) => {
      const inv = allCompanyInvoices.find((i) => i.invoiceId === r.invoiceId);
      if (!inv) return null;
      return {
        id: r.receiptId,
        label: `${r.receiptId} (${inv.invoiceId})`,
        value: Math.max(0, daysBetween(inv.issueDate, r.date)),
        customerId: r.customerId,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
  const receiptDaysBox = buildBoxPlot('bp-receipts', 'Receipt Realization Time (Days)', 'Days', receiptDaysItems);

  // 5. Z-Score Outliers across Full FY Months
  const detectZOutliers = (
    metric: 'Revenue' | 'Operating Expenses' | 'Net Margin %',
    vals: number[],
    fmt: (v: number) => string
  ) => {
    const mean = vals.reduce((s, v) => s + v, 0) / (vals.length || 1);
    const sd = Math.sqrt(vals.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / (vals.length || 1)) || 1;
    const out: PatternDiscoveryData['zScoreOutliers'] = [];
    fullFyMonths.forEach((m, idx) => {
      const z = (vals[idx] - mean) / sd;
      if (Math.abs(z) >= 1.35) {
        out.push({
          id: `z-${metric}-${m.monthKey}`,
          monthLabel: m.label,
          metric,
          value: vals[idx],
          formattedValue: fmt(vals[idx]),
          meanFormatted: fmt(mean),
          zScore: Number(z.toFixed(2)),
          direction: z >= 0 ? 'High' : 'Low',
          explanation:
            metric === 'Operating Expenses' && z > 0
              ? 'Freight & cloud renewal spike drove Opex >1.35σ above FY mean.'
              : metric === 'Revenue' && z > 0
              ? 'Year-end seasonal dispatch surge lifted billing above upper band.'
              : metric === 'Net Margin %' && z < 0
              ? 'Simultaneous Opex spike and COGS drift compressed monthly margin.'
              : `Deviated ${Math.abs(z).toFixed(2)}σ from 12-month average.`,
        });
      }
    });
    return out;
  };

  const zScoreOutliers = [
    ...detectZOutliers('Revenue', fullFyMonths.map((m) => m.totalRevenue), (v) => formatINRCompact(v)),
    ...detectZOutliers('Operating Expenses', fullFyMonths.map((m) => m.totalOperatingExpenses), (v) => formatINRCompact(v)),
    ...detectZOutliers(
      'Net Margin %',
      fullFyMonths.map((m) => (m.totalRevenue ? (m.netProfit / m.totalRevenue) * 100 : 0)),
      (v) => formatPercent(v)
    ),
  ].sort((a, b) => Math.abs(b.zScore) - Math.abs(a.zScore));

  // Duplicate payment check
  const companyPayments = PAYMENTS.filter((p) => p.companyId === companyId);
  const duplicateCandidates: PatternDiscoveryData['duplicateCandidates'] = [];
  for (let i = 0; i < companyPayments.length; i++) {
    for (let j = i + 1; j < companyPayments.length; j++) {
      const a = companyPayments[i];
      const b = companyPayments[j];
      const gap = Math.abs(daysBetween(a.date, b.date));
      if (a.vendorId === b.vendorId && a.amount === b.amount && gap <= 3) {
        duplicateCandidates.push({
          vendorName: a.vendorName,
          amount: a.amount,
          paymentIds: [a.paymentId, b.paymentId],
          dates: [a.date, b.date],
          daysApart: gap,
        });
      }
    }
  }

  // 6. 3-Month Moving Average Trend
  const movingAverageSeries = fullFyMonths.map((m, idx) => {
    const window = fullFyMonths.slice(Math.max(0, idx - 2), idx + 1);
    const len = window.length;
    return {
      monthKey: m.monthKey,
      label: m.label,
      revenue: m.totalRevenue,
      revenueSma3: Math.round(window.reduce((s, w) => s + w.totalRevenue, 0) / len),
      expenses: m.totalOperatingExpenses,
      expensesSma3: Math.round(window.reduce((s, w) => s + w.totalOperatingExpenses, 0) / len),
      netProfit: m.netProfit,
      netProfitSma3: Math.round(window.reduce((s, w) => s + w.netProfit, 0) / len),
    };
  });

  // 7. Concentration (HHI) & Dept H1 vs H2 drift & Invoice Distribution Bins
  const paretoShares = snapshot.revenueAnalytics.customerPareto.map((c) => c.sharePct);
  const hhiScore = Math.round(paretoShares.reduce((s, sh) => s + sh * sh, 0));
  const hhiClassification =
    hhiScore > 2500
      ? 'Highly Concentrated (>2,500)'
      : hhiScore >= 1500
      ? 'Moderately Concentrated (1,500–2,500)'
      : 'Competitive (<1,500)';
  const top3SharePct = Number(paretoShares.slice(0, 3).reduce((s, v) => s + v, 0).toFixed(1));

  const h1Months = fullFyMonths.slice(0, 6);
  const h2Months = fullFyMonths.slice(6, 12);
  const h1VsH2DeptShift = DEPARTMENTS.map((dept) => {
    const h1 = h1Months.reduce((s, m) => s + (m.expensesByDepartment[dept.id] ?? 0), 0);
    const h2 = h2Months.reduce((s, m) => s + (m.expensesByDepartment[dept.id] ?? 0), 0);
    return {
      departmentName: dept.name,
      h1Spend: h1,
      h2Spend: h2,
      shiftPct: h1 > 0 ? Number((((h2 - h1) / h1) * 100).toFixed(1)) : 0,
    };
  }).sort((a, b) => b.shiftPct - a.shiftPct);

  const bins = [
    { label: '< ₹35 L', min: 0, max: 3_500_000 },
    { label: '₹35 L – ₹60 L', min: 3_500_000, max: 6_000_000 },
    { label: '₹60 L – ₹85 L', min: 6_000_000, max: 8_500_000 },
    { label: '₹85 L+', min: 8_500_000, max: Infinity },
  ];
  const invoiceDistributionBins = bins.map((b) => {
    const matched = allCompanyInvoices.filter((i) => i.taxableAmount >= b.min && i.taxableAmount < b.max);
    return {
      binLabel: b.label,
      count: matched.length,
      totalTaxable: matched.reduce((s, i) => s + i.taxableAmount, 0),
    };
  });

  const topOutlier = zScoreOutliers[0];
  const freightNmCorr =
    correlationMatrix.cells.find((c) => c.rowKey === 'freight' && c.colKey === 'nmPct')?.r ?? 0;

  const keyFindings: BiKeyFinding[] = [
    {
      id: 'pat-finding-zscore',
      title: `${zScoreOutliers.length} Statistical Outlier Month(s) Detected (|z| >= 1.35)`,
      observation: topOutlier
        ? `${topOutlier.monthLabel} ${topOutlier.metric} hit ${topOutlier.formattedValue} (z = ${topOutlier.zScore > 0 ? '+' : ''}${topOutlier.zScore}σ vs FY mean ${topOutlier.meanFormatted}).`
        : `No monthly voucher deviated beyond ±1.35σ across ${filters.financialYear}.`,
      comparison: `Freight & Net Margin show inverse correlation r = ${freightNmCorr} (association only, not causal proof).`,
      impact: `Q3 logistics & cloud clusters explain the temporary dip below the 3-month moving average trend.`,
      action: `Review Q3 freight bills and lock fixed-rate logistics SLAs before peak dispatch quarters.`,
      tone: zScoreOutliers.length > 0 ? 'warning' : 'positive',
      sourceSystem: 'TallyPrime',
      drillTitle: 'Monthly Statistical Trend & Outliers',
      drillSubtitle: `${filters.financialYear} monthly actuals vs 3M Moving Average`,
      drillRows: movingAverageSeries.map((m) => ({
        id: m.monthKey,
        date: m.monthKey,
        party: m.label,
        reference: `3M SMA Rev ${formatINRCompact(m.revenueSma3)}`,
        categoryOrLedger: `Opex ${formatINRCompact(m.expenses)}`,
        status: `PAT ${formatINRCompact(m.netProfit)}`,
        amount: m.revenue,
        source: 'TallyPrime',
      })),
    },
    {
      id: 'pat-finding-boxplot',
      title: `Invoice Spread Median ${formatINRCompact(invoiceBox.median)} · Delay IQR ${Math.round(delayBox.iqr)}d`,
      observation: `Middle 50% of invoices fall between ${formatINRCompact(invoiceBox.q1)} and ${formatINRCompact(invoiceBox.q3)}, while open overdue days span Q1 ${Math.round(delayBox.q1)}d to Q3 ${Math.round(delayBox.q3)}d (max ${Math.round(delayBox.max)}d).`,
      comparison: `${delayBox.outliers.length + invoiceBox.outliers.length} IQR statistical outlier record(s) flagged across invoices and payment delays.`,
      impact: `Skewed upper-tail delays lock up working capital even when median billing velocity stays healthy.`,
      action: `Target the upper-quartile overdue invoices (> ${Math.round(delayBox.q3)}d) first for maximum cash recovery.`,
      tone: delayBox.max > 45 ? 'risk' : 'neutral',
      sourceSystem: 'TallyPrime',
      drillTitle: 'Invoice & Delay Distribution Records',
      drillSubtitle: 'TallyPrime invoices sorted by overdue days',
      drillRows: [...allCompanyInvoices]
        .sort((a, b) => b.overdueDays - a.overdueDays)
        .map(invoiceToTxRow),
    },
    {
      id: 'pat-finding-dup-hhi',
      title: `Customer HHI ${hhiScore.toLocaleString('en-IN')} · ${duplicateCandidates.length} Duplicate Payment Candidate(s)`,
      observation: `Top 3 customers represent ${formatPercent(top3SharePct)} of revenue (HHI ${hhiScore}: ${hhiClassification}).${duplicateCandidates[0] ? ` Candidate duplicate: ${duplicateCandidates[0].vendorName} (${formatINRCompact(duplicateCandidates[0].amount)} paid ${duplicateCandidates[0].daysApart}d apart).` : ''}`,
      comparison: `${h1VsH2DeptShift[0]?.departmentName} grew fastest H1→H2 (${formatSignedPercent(h1VsH2DeptShift[0]?.shiftPct ?? 0)}).`,
      impact: `Duplicate vendor payouts create immediate recoverable cash leakage alongside concentration exposure.`,
      action: `Verify ${duplicateCandidates[0]?.paymentIds.join(' & ') ?? 'vendor vouchers'} in TallyPrime before next payment run.`,
      tone: duplicateCandidates.length > 0 ? 'risk' : 'neutral',
      sourceSystem: 'TallyPrime',
      drillTitle: 'Vendor Payment & Duplicate Candidates',
      drillSubtitle: 'TallyPrime supplier payment vouchers',
      drillRows: companyPayments.map((p) => ({
        id: p.paymentId,
        date: p.date,
        party: p.vendorName,
        reference: p.ledgerId,
        categoryOrLedger: p.gstItcEligible ? 'ITC Eligible' : 'ITC Blocked',
        status: duplicateCandidates.some((d) => d.paymentIds.includes(p.paymentId))
          ? 'Duplicate Candidate'
          : p.status,
        amount: p.amount,
        source: 'TallyPrime',
      })),
    },
  ];

  return {
    correlationMatrix,
    seasonalityHeatmap,
    expenseAnomalyScatter,
    boxPlots: {
      invoiceValues: invoiceBox,
      overdueDelays: delayBox,
      receiptDays: receiptDaysBox,
    },
    zScoreOutliers,
    duplicateCandidates,
    movingAverageSeries,
    concentrationMetrics: {
      hhiScore,
      hhiClassification,
      top3SharePct,
      h1VsH2DeptShift,
    },
    invoiceDistributionBins,
    keyFindings,
  };
}

// ============================================================================
// Tab 6: Self-Service Data Explorer Engine & Compatibility Rules
// ============================================================================

const SOURCE_DIMENSIONS: Record<ExplorerDataSource, ExplorerDimension[]> = {
  TallyPrime: ['Month', 'Financial Year', 'Customer', 'Vendor', 'Department', 'Ledger Category'],
  'Zoho CRM': ['Month', 'Customer', 'Sales Owner', 'Deal Stage'],
  Combined: ['Customer', 'Sales Owner', 'Month'],
};

const DIMENSION_MEASURES: Record<ExplorerDataSource, Record<string, ExplorerMeasure[]>> = {
  TallyPrime: {
    Month: ['Revenue', 'Expenses', 'Gross Profit', 'Net Profit', 'Collections', 'Payments'],
    'Financial Year': ['Revenue', 'Expenses', 'Gross Profit', 'Net Profit', 'Collections', 'Payments'],
    Customer: ['Revenue', 'Gross Profit', 'Outstanding Amount', 'Overdue Amount', 'Collections'],
    Vendor: ['Payments', 'Outstanding Amount', 'Overdue Amount'],
    Department: ['Expenses'],
    'Ledger Category': ['Expenses'],
  },
  'Zoho CRM': {
    Month: ['Pipeline Value', 'Deal Count'],
    Customer: ['Pipeline Value', 'Deal Count', 'Conversion Rate'],
    'Sales Owner': ['Pipeline Value', 'Deal Count', 'Conversion Rate'],
    'Deal Stage': ['Pipeline Value', 'Deal Count'],
  },
  Combined: {
    Customer: ['Revenue', 'Outstanding Amount', 'Overdue Amount', 'Pipeline Value', 'Deal Count', 'Conversion Rate'],
    'Sales Owner': ['Revenue', 'Overdue Amount', 'Pipeline Value', 'Deal Count', 'Conversion Rate'],
    Month: ['Revenue', 'Collections', 'Pipeline Value'],
  },
};

export function getValidExplorerDimensions(source: ExplorerDataSource): ExplorerDimension[] {
  return SOURCE_DIMENSIONS[source];
}

export function getValidExplorerMeasures(
  source: ExplorerDataSource,
  dimension: ExplorerDimension
): ExplorerMeasure[] {
  return DIMENSION_MEASURES[source][dimension] ?? [];
}

export function getValidExplorerAggregations(measure: ExplorerMeasure): ExplorerAggregation[] {
  if (measure === 'Conversion Rate') return ['Average'];
  if (measure === 'Deal Count') return ['Sum', 'Count', 'Average', 'Maximum', 'Minimum'];
  return ['Sum', 'Average', 'Minimum', 'Maximum', 'Count'];
}

export function getDefaultExplorerQuery(): ExplorerQueryConfig {
  return {
    source: 'TallyPrime',
    dimension: 'Customer',
    measure: 'Revenue',
    aggregation: 'Sum',
    chartType: 'Bar chart',
    sortDir: 'desc',
    limit: 10,
    searchFilter: '',
  };
}

export function sanitizeExplorerQuery(next: ExplorerQueryConfig): ExplorerQueryConfig {
  const validDims = getValidExplorerDimensions(next.source);
  const dimension = validDims.includes(next.dimension) ? next.dimension : validDims[0];
  const validMeasures = getValidExplorerMeasures(next.source, dimension);
  const measure = validMeasures.includes(next.measure) ? next.measure : validMeasures[0];
  const validAggs = getValidExplorerAggregations(measure);
  const aggregation = validAggs.includes(next.aggregation) ? next.aggregation : validAggs[0];
  return {
    ...next,
    dimension,
    measure,
    aggregation,
  };
}

function aggregateValues(vals: number[], agg: ExplorerAggregation): number {
  if (vals.length === 0) return 0;
  if (agg === 'Count') return vals.length;
  if (agg === 'Sum') return vals.reduce((s, v) => s + v, 0);
  if (agg === 'Average') return vals.reduce((s, v) => s + v, 0) / vals.length;
  if (agg === 'Minimum') return Math.min(...vals);
  return Math.max(...vals);
}

export function runExplorerQuery(
  rawConfig: ExplorerQueryConfig,
  snapshot: DashboardSnapshot,
  filters: GlobalFilterState
): ExplorerQueryResult {
  const config = sanitizeExplorerQuery(rawConfig);
  const companyId = snapshot.company.id;
  const periodMonths = getFilteredMonthlyRecords(filters);
  const allCompanyMonths = MONTHLY_FINANCIALS.filter((m) => m.companyId === companyId);
  const allCompanyInvoices = INVOICES.filter((i) => i.companyId === companyId);
  const allCompanyBills = VENDOR_BILLS.filter((b) => b.companyId === companyId);
  const allCompanyPayments = PAYMENTS.filter((p) => p.companyId === companyId);
  const allCompanyReceipts = RECEIPTS.filter((r) => r.companyId === companyId);
  const allCompanyDeals = ZOHO_DEALS.filter((d) => d.companyId === companyId);
  const catGmMap: Record<string, number> = {};
  snapshot.categoryContributions.forEach((c) => {
    catGmMap[c.categoryId] = c.grossMarginPct / 100;
  });

  interface GroupAccum {
    key: string;
    label: string;
    values: number[];
    secondaryValues: number[];
    secondaryLabel: string;
    sourceBadge: string;
    customerId?: string;
    drillRows: TransactionRow[];
  }

  const groupMap = new Map<string, GroupAccum>();
  const ensureGroup = (
    key: string,
    label: string,
    secondaryLabel: string,
    sourceBadge: string,
    customerId?: string
  ): GroupAccum => {
    const existing = groupMap.get(key);
    if (existing) return existing;
    const created: GroupAccum = {
      key,
      label,
      values: [],
      secondaryValues: [],
      secondaryLabel,
      sourceBadge,
      customerId,
      drillRows: [],
    };
    groupMap.set(key, created);
    return created;
  };

  if (config.source === 'TallyPrime') {
    if (config.dimension === 'Month' || config.dimension === 'Financial Year') {
      const sourceMonths = config.dimension === 'Financial Year' ? allCompanyMonths : periodMonths;
      sourceMonths.forEach((m) => {
        const key = config.dimension === 'Financial Year' ? m.financialYear : m.monthKey;
        const label = config.dimension === 'Financial Year' ? m.financialYear : m.label;
        const g = ensureGroup(key, label, 'Net Profit', 'TallyPrime');
        const val =
          config.measure === 'Revenue'
            ? m.totalRevenue
            : config.measure === 'Expenses'
            ? m.totalOperatingExpenses
            : config.measure === 'Gross Profit'
            ? m.grossProfit
            : config.measure === 'Net Profit'
            ? m.netProfit
            : config.measure === 'Collections'
            ? m.cashInflow
            : m.cashOutflow;
        g.values.push(val);
        g.secondaryValues.push(m.netProfit);
        g.drillRows.push({
          id: m.id,
          date: m.monthKey,
          party: m.label,
          reference: m.financialYear,
          categoryOrLedger: config.measure,
          status: `GM ${formatPercent((m.grossProfit / m.totalRevenue) * 100)}`,
          amount: val,
          source: 'TallyPrime',
        });
      });
    } else if (config.dimension === 'Customer') {
      snapshot.invoices.forEach((inv) => {
        const g = ensureGroup(inv.customerId, shortCustomerName(inv.customerName), 'Outstanding AR', 'TallyPrime', inv.customerId);
        const val =
          config.measure === 'Revenue'
            ? inv.taxableAmount
            : config.measure === 'Gross Profit'
            ? Math.round(inv.taxableAmount * (catGmMap[inv.categoryId] ?? 0.36))
            : config.measure === 'Outstanding Amount'
            ? inv.outstandingAmount
            : config.measure === 'Overdue Amount'
            ? inv.overdueDays > 0
              ? inv.outstandingAmount
              : 0
            : inv.paidAmount;
        g.values.push(val);
        g.secondaryValues.push(inv.outstandingAmount);
        g.drillRows.push(invoiceToTxRow(inv));
      });
    } else if (config.dimension === 'Vendor') {
      const vendors = VENDORS.filter((v) => v.companyId === companyId);
      vendors.forEach((v) => {
        const g = ensureGroup(v.vendorId, v.name, 'Overdue Payables', 'TallyPrime');
        if (config.measure === 'Payments') {
          const pays = allCompanyPayments.filter((p) => p.vendorId === v.vendorId);
          pays.forEach((p) => {
            g.values.push(p.amount);
            g.drillRows.push({
              id: p.paymentId,
              date: p.date,
              party: p.vendorName,
              reference: p.ledgerId,
              categoryOrLedger: v.category,
              status: p.status,
              amount: p.amount,
              source: 'TallyPrime',
            });
          });
        } else {
          const bills = allCompanyBills.filter((b) => b.vendorId === v.vendorId);
          bills.forEach((b) => {
            const val = config.measure === 'Overdue Amount' ? (b.overdueDays > 0 ? b.outstandingAmount : 0) : b.outstandingAmount;
            g.values.push(val);
            g.secondaryValues.push(b.overdueDays > 0 ? b.outstandingAmount : 0);
            g.drillRows.push({
              id: b.billId,
              date: b.dueDate,
              party: b.vendorName,
              reference: b.ledgerId,
              categoryOrLedger: v.category,
              status: b.status,
              amount: b.totalAmount,
              outstanding: b.outstandingAmount,
              overdueDays: b.overdueDays,
              source: 'TallyPrime',
            });
          });
        }
      });
    } else if (config.dimension === 'Department') {
      DEPARTMENTS.forEach((dept) => {
        const g = ensureGroup(dept.id, dept.name, 'Budget Target', 'TallyPrime');
        periodMonths.forEach((m) => {
          const val = m.expensesByDepartment[dept.id] ?? 0;
          g.values.push(val);
          g.secondaryValues.push(Math.round(val * 0.94));
          g.drillRows.push({
            id: `${dept.id}-${m.monthKey}`,
            date: m.monthKey,
            party: dept.name,
            reference: `Head: ${dept.head}`,
            categoryOrLedger: 'Cost Center Opex',
            status: 'Booked',
            amount: val,
            source: 'TallyPrime',
          });
        });
      });
    } else if (config.dimension === 'Ledger Category') {
      LEDGER_ACCOUNTS.filter((l) => l.group === 'Operating Expense' || l.group === 'Unallocated').forEach((led) => {
        const g = ensureGroup(led.id, led.name, 'Budget', 'TallyPrime');
        periodMonths.forEach((m) => {
          const val = m.expensesByLedger[led.id] ?? (led.id === 'LED-UNALLOC' ? m.unallocatedCorporateCost : 0);
          g.values.push(val);
          g.secondaryValues.push(Math.round(val * 0.95));
          g.drillRows.push({
            id: `${led.code}-${m.monthKey}`,
            date: m.monthKey,
            party: led.name,
            reference: `Code ${led.code}`,
            categoryOrLedger: led.tallyGroup,
            status: 'Posted',
            amount: val,
            source: 'TallyPrime',
          });
        });
      });
    }
  } else if (config.source === 'Zoho CRM') {
    if (config.dimension === 'Month') {
      allCompanyDeals.forEach((d) => {
        const mKey = d.expectedCloseDate.slice(0, 7);
        const g = ensureGroup(mKey, mKey, 'Weighted Value', 'Zoho CRM');
        g.values.push(config.measure === 'Deal Count' ? 1 : d.amount);
        g.secondaryValues.push(Math.round(d.amount * (d.probability / 100)));
        g.drillRows.push(dealToTxRow(d));
      });
    } else if (config.dimension === 'Customer') {
      snapshot.customers.forEach((c) => {
        const cDeals = allCompanyDeals.filter((d) => d.customerId === c.customerId);
        const g = ensureGroup(c.customerId, shortCustomerName(c.name), 'Weighted Pipeline', 'Zoho CRM', c.customerId);
        if (config.measure === 'Conversion Rate') {
          const closed = cDeals.filter((d) => d.stage === 'Closed Won' || d.stage === 'Closed Lost');
          const won = cDeals.filter((d) => d.stage === 'Closed Won');
          const rate = closed.length > 0 ? (won.length / closed.length) * 100 : 0;
          g.values.push(rate);
          g.secondaryValues.push(cDeals.reduce((s, d) => s + d.amount, 0));
          cDeals.forEach((d) => g.drillRows.push(dealToTxRow(d)));
        } else {
          cDeals
            .filter((d) => d.stage !== 'Closed Lost')
            .forEach((d) => {
              g.values.push(config.measure === 'Deal Count' ? 1 : d.amount);
              g.secondaryValues.push(Math.round(d.amount * (d.probability / 100)));
              g.drillRows.push(dealToTxRow(d));
            });
        }
      });
    } else if (config.dimension === 'Sales Owner') {
      const owners = Array.from(new Set(allCompanyDeals.map((d) => d.owner)));
      owners.forEach((owner) => {
        const oDeals = allCompanyDeals.filter((d) => d.owner === owner);
        const g = ensureGroup(owner, owner, 'Closed Won', 'Zoho CRM');
        if (config.measure === 'Conversion Rate') {
          const closed = oDeals.filter((d) => d.stage === 'Closed Won' || d.stage === 'Closed Lost');
          const won = oDeals.filter((d) => d.stage === 'Closed Won');
          g.values.push(closed.length > 0 ? (won.length / closed.length) * 100 : 0);
          g.secondaryValues.push(won.reduce((s, d) => s + d.amount, 0));
          oDeals.forEach((d) => g.drillRows.push(dealToTxRow(d)));
        } else {
          oDeals
            .filter((d) => d.stage !== 'Closed Lost')
            .forEach((d) => {
              g.values.push(config.measure === 'Deal Count' ? 1 : d.amount);
              g.secondaryValues.push(d.stage === 'Closed Won' ? d.amount : 0);
              g.drillRows.push(dealToTxRow(d));
            });
        }
      });
    } else if (config.dimension === 'Deal Stage') {
      (['Discovery', 'Qualification', 'Proposal', 'Negotiation', 'Closed Won', 'Closed Lost'] as const).forEach((st) => {
        const stDeals = allCompanyDeals.filter((d) => d.stage === st);
        const g = ensureGroup(st, st, 'Weighted Forecast', 'Zoho CRM');
        stDeals.forEach((d) => {
          g.values.push(config.measure === 'Deal Count' ? 1 : d.amount);
          g.secondaryValues.push(Math.round(d.amount * (d.probability / 100)));
          g.drillRows.push(dealToTxRow(d));
        });
      });
    }
  } else {
    // Combined (TallyPrime + Zoho CRM)
    if (config.dimension === 'Customer') {
      snapshot.customerPerformance.forEach((cp) => {
        const g = ensureGroup(cp.customerId, shortCustomerName(cp.name), 'Open Pipeline', 'Tally + Zoho', cp.customerId);
        const custDeals = allCompanyDeals.filter((d) => d.customerId === cp.customerId);
        const custInvs = snapshot.invoices.filter((i) => i.customerId === cp.customerId);
        if (config.measure === 'Conversion Rate') {
          const closed = custDeals.filter((d) => d.stage === 'Closed Won' || d.stage === 'Closed Lost');
          const won = custDeals.filter((d) => d.stage === 'Closed Won');
          g.values.push(closed.length > 0 ? (won.length / closed.length) * 100 : 0);
          g.secondaryValues.push(cp.bookedRevenueExclGst);
        } else if (config.measure === 'Pipeline Value' || config.measure === 'Deal Count') {
          custDeals
            .filter((d) => d.stage !== 'Closed Won' && d.stage !== 'Closed Lost')
            .forEach((d) => g.values.push(config.measure === 'Deal Count' ? 1 : d.amount));
          g.secondaryValues.push(cp.bookedRevenueExclGst);
        } else {
          custInvs.forEach((inv) => {
            const val =
              config.measure === 'Revenue'
                ? inv.taxableAmount
                : config.measure === 'Outstanding Amount'
                ? inv.outstandingAmount
                : inv.overdueDays > 0
                ? inv.outstandingAmount
                : 0;
            g.values.push(val);
          });
          g.secondaryValues.push(cp.openPipelineValue);
        }
        custInvs.forEach((inv) => g.drillRows.push(invoiceToTxRow(inv)));
        custDeals.forEach((d) => g.drillRows.push(dealToTxRow(d)));
      });
    } else if (config.dimension === 'Sales Owner') {
      const owners = Array.from(new Set(snapshot.customers.map((c) => c.zohoAccountOwner)));
      owners.forEach((owner) => {
        const g = ensureGroup(owner, owner, 'Open Pipeline', 'Tally + Zoho');
        const ownerCustIds = snapshot.customers.filter((c) => c.zohoAccountOwner === owner).map((c) => c.customerId);
        const ownerInvs = snapshot.invoices.filter((i) => ownerCustIds.includes(i.customerId));
        const ownerDeals = allCompanyDeals.filter((d) => d.owner === owner);

        if (config.measure === 'Conversion Rate') {
          const closed = ownerDeals.filter((d) => d.stage === 'Closed Won' || d.stage === 'Closed Lost');
          const won = ownerDeals.filter((d) => d.stage === 'Closed Won');
          g.values.push(closed.length > 0 ? (won.length / closed.length) * 100 : 0);
          g.secondaryValues.push(ownerInvs.reduce((s, i) => s + i.taxableAmount, 0));
        } else if (config.measure === 'Pipeline Value' || config.measure === 'Deal Count') {
          ownerDeals
            .filter((d) => d.stage !== 'Closed Won' && d.stage !== 'Closed Lost')
            .forEach((d) => g.values.push(config.measure === 'Deal Count' ? 1 : d.amount));
          g.secondaryValues.push(ownerInvs.reduce((s, i) => s + i.taxableAmount, 0));
        } else {
          ownerInvs.forEach((inv) => {
            const val =
              config.measure === 'Revenue'
                ? inv.taxableAmount
                : inv.overdueDays > 0
                ? inv.outstandingAmount
                : 0;
            g.values.push(val);
          });
          g.secondaryValues.push(
            ownerDeals
              .filter((d) => d.stage !== 'Closed Won' && d.stage !== 'Closed Lost')
              .reduce((s, d) => s + d.amount, 0)
          );
        }
        ownerInvs.forEach((inv) => g.drillRows.push(invoiceToTxRow(inv)));
        ownerDeals.forEach((d) => g.drillRows.push(dealToTxRow(d)));
      });
    } else {
      // Combined + Month
      periodMonths.forEach((m) => {
        const g = ensureGroup(m.monthKey, m.label, 'CRM Expected Closes', 'Tally + Zoho');
        const mDeals = allCompanyDeals.filter((d) => d.expectedCloseDate.slice(0, 7) === m.monthKey);
        const mRcpts = allCompanyReceipts.filter((r) => r.date.slice(0, 7) === m.monthKey);
        if (config.measure === 'Pipeline Value') {
          mDeals.forEach((d) => g.values.push(d.amount));
          g.secondaryValues.push(m.totalRevenue);
        } else if (config.measure === 'Collections') {
          mRcpts.forEach((r) => g.values.push(r.amount));
          if (mRcpts.length === 0) g.values.push(m.cashInflow);
          g.secondaryValues.push(mDeals.reduce((s, d) => s + d.amount, 0));
        } else {
          g.values.push(m.totalRevenue);
          g.secondaryValues.push(mDeals.reduce((s, d) => s + d.amount, 0));
        }
        allCompanyInvoices.filter((i) => i.monthKey === m.monthKey).forEach((i) => g.drillRows.push(invoiceToTxRow(i)));
        mDeals.forEach((d) => g.drillRows.push(dealToTxRow(d)));
      });
    }
  }

  const isPercentageMeasure = config.measure === 'Conversion Rate';
  const isCountMeasure = config.measure === 'Deal Count' || config.aggregation === 'Count';

  const searchLower = config.searchFilter.trim().toLowerCase();
  let rows: ExplorerResultRow[] = Array.from(groupMap.values())
    .filter((g) => g.values.length > 0 && (!searchLower || g.label.toLowerCase().includes(searchLower)))
    .map((g) => {
      const value = aggregateValues(g.values, config.aggregation);
      const secVal = g.secondaryValues.reduce((s, v) => s + v, 0);
      return {
        key: g.key,
        label: g.label,
        value: Number(value.toFixed(isPercentageMeasure ? 1 : 0)),
        secondaryValue: secVal,
        secondaryLabel: g.secondaryLabel,
        recordCount: g.values.length,
        sharePct: 0,
        sourceBadge: g.sourceBadge,
        customerId: g.customerId,
        drillRows: g.drillRows,
      };
    });

  rows.sort((a, b) => (config.sortDir === 'desc' ? b.value - a.value : a.value - b.value));
  rows = rows.slice(0, config.limit);

  const totalSum = rows.reduce((s, r) => s + r.value, 0);
  rows = rows.map((r) => ({
    ...r,
    sharePct: !isPercentageMeasure && totalSum > 0 ? Number(((r.value / totalSum) * 100).toFixed(1)) : 0,
  }));

  const summaryVal = isPercentageMeasure
    ? rows.length > 0
      ? rows.reduce((s, r) => s + r.value, 0) / rows.length
      : 0
    : totalSum;

  const formattedSummaryValue = isPercentageMeasure
    ? formatPercent(summaryVal)
    : isCountMeasure
    ? `${Math.round(summaryVal)} records`
    : formatINRCompact(summaryVal);

  const topRow = rows[0];
  const fmtRowVal = (v: number) =>
    isPercentageMeasure ? formatPercent(v) : isCountMeasure ? `${Math.round(v)}` : formatINRCompact(v);

  const summaryFindings =
    rows.length > 0
      ? [
          `${topRow.label} ranks #1 for ${config.aggregation} of ${config.measure} at ${fmtRowVal(topRow.value)}${!isPercentageMeasure && topRow.sharePct > 0 ? ` (${formatPercent(topRow.sharePct)} of displayed total)` : ''}.`,
          `Query spans ${rows.length} ${config.dimension.toLowerCase()} group(s) sourced from ${config.source} totaling ${formattedSummaryValue}.`,
          `Click any bar, point, cell, or row to inspect the underlying TallyPrime or Zoho CRM vouchers.`,
        ]
      : ['No matching records for the active search filter and data source combination.'];

  return {
    config,
    isPercentageMeasure,
    isCountMeasure,
    totalOrSummaryValue: summaryVal,
    formattedSummaryValue,
    rows,
    summaryFindings,
    validationNote: `${config.source} · ${config.dimension} × ${config.measure} (${config.aggregation}) — validated schema combination.`,
  };
}
