export type WorkspaceId = 'home' | 'finance' | 'revenue' | 'cashflow' | 'analytics' | 'intelligence';

export type FinancialYearId = 'FY2025-26' | 'FY2024-25';

export type DateRangeId = 'FULL_FY' | 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'LAST_6M' | 'LAST_3M';

export type ComparisonPeriodId = 'PRIOR_YEAR' | 'PRIOR_PERIOD' | 'BUDGET';

export interface GlobalFilterState {
  companyId: string;
  financialYear: FinancialYearId;
  dateRange: DateRangeId;
  comparisonPeriod: ComparisonPeriodId;
}

export interface BankAccountSpec {
  id: string;
  bankName: string;
  accountType: string;
  maskedNumber: string;
  shareWeight: number;
  ifsc: string;
  balance: number;
}

export interface Company {
  id: string;
  name: string;
  shortName: string;
  industry: string;
  cin: string;
  gstin: string;
  headquarters: string;
  tallyCompanyCode: string;
  zohoOrgId: string;
  bankAccounts: BankAccountSpec[];
  categories: {
    id: string;
    name: string;
    grossMarginTargetPct: number;
  }[];
}

export interface Department {
  id: string;
  name: string;
  head: string;
  headcount: number;
}

export interface LedgerAccount {
  id: string;
  code: string;
  name: string;
  group: 'Revenue' | 'Direct Cost' | 'Operating Expense' | 'Unallocated' | 'Tax & Compliance' | 'Current Asset' | 'Current Liability';
  tallyGroup: string;
}

export interface Customer {
  customerId: string;
  companyId: string;
  name: string;
  segment: 'Enterprise' | 'Mid-Market' | 'Government';
  city: string;
  gstin: string;
  creditLimit: number;
  paymentTermsDays: number;
  zohoAccountOwner: string;
  tallyLedgerName: string;
  lastCrmTouchDate: string;
  crmActivities: {
    id: string;
    date: string;
    type: 'Call' | 'Meeting' | 'Proposal Sent' | 'Credit Escalation';
    summary: string;
    owner: string;
  }[];
}

export interface Vendor {
  vendorId: string;
  companyId: string;
  name: string;
  category: string;
  gstin: string;
  paymentTermsDays: number;
  gstCompliant: boolean;
}

export interface MonthlyFinancialRecord {
  id: string;
  companyId: string;
  financialYear: FinancialYearId;
  monthIndex: number;
  monthKey: string;
  label: string;
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  revenueByCategory: Record<string, number>;
  cogsByCategory: Record<string, number>;
  totalRevenue: number;
  totalCogs: number;
  grossProfit: number;
  expensesByDepartment: Record<string, number>;
  expensesByLedger: Record<string, number>;
  unallocatedCorporateCost: number;
  totalOperatingExpenses: number;
  ebitda: number;
  interestAndDepreciation: number;
  netProfit: number;
  budgetRevenue: number;
  budgetExpenses: number;
  budgetNetProfit: number;
  gstOutput: number;
  gstInputCredit: number;
  gstNetPayable: number;
  cashOpening: number;
  cashInflow: number;
  cashOutflow: number;
  cashClosing: number;
  receivablesClosing: number;
  payablesClosing: number;
}

export interface InvoiceRecord {
  invoiceId: string;
  companyId: string;
  customerId: string;
  customerName: string;
  categoryId: string;
  issueDate: string;
  dueDate: string;
  monthKey: string;
  financialYear: FinancialYearId;
  taxableAmount: number;
  gstAmount: number;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  overdueDays: number;
  status: 'Paid' | 'Partial' | 'Open' | 'Overdue';
  linkedDealId?: string;
}

export interface ReceiptRecord {
  receiptId: string;
  companyId: string;
  customerId: string;
  invoiceId: string;
  date: string;
  amount: number;
  mode: 'NEFT' | 'RTGS' | 'Cheque' | 'UPI Corporate';
}

export interface VendorBillRecord {
  billId: string;
  companyId: string;
  vendorId: string;
  vendorName: string;
  ledgerId: string;
  issueDate: string;
  dueDate: string;
  monthKey: string;
  financialYear: FinancialYearId;
  taxableAmount: number;
  gstAmount: number;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  overdueDays: number;
  gstItcEligible: boolean;
  status: 'Paid' | 'Scheduled' | 'Open' | 'Overdue';
}

export interface PaymentRecord {
  paymentId: string;
  companyId: string;
  vendorId: string;
  vendorName: string;
  ledgerId: string;
  date: string;
  monthKey: string;
  amount: number;
  gstItcEligible: boolean;
  status: 'Settled' | 'Scheduled' | 'Overdue';
}

export type DealStage = 'Discovery' | 'Qualification' | 'Proposal' | 'Negotiation' | 'Closed Won' | 'Closed Lost';

export interface ZohoDealRecord {
  dealId: string;
  companyId: string;
  customerId: string;
  customerName: string;
  dealName: string;
  categoryId: string;
  stage: DealStage;
  amount: number;
  probability: number;
  expectedCloseDate: string;
  lastActivityDate: string;
  daysInStage: number;
  owner: string;
  stalled: boolean;
  stallReason?: string;
  createdDate?: string;
  closedWonDate?: string;
}

export interface KpiMetric {
  id: 'revenue' | 'grossProfit' | 'netProfit' | 'netMargin' | 'cashBalance' | 'receivables' | 'pipeline';
  label: string;
  source: 'TallyPrime' | 'Zoho CRM' | 'Tally + Zoho';
  value: number;
  formattedValue: string;
  isPercentage?: boolean;
  comparisonValue: number;
  deltaPct: number;
  deltaLabel: string;
  sentiment: 'positive' | 'negative' | 'warning' | 'neutral';
  sparkline: { label: string; value: number }[];
  subtitle: string;
}

export interface HealthScorePillar {
  id: string;
  name: string;
  weightPct: number;
  score: number;
  weightedContribution: number;
  rawMetricLabel: string;
  benchmarkLabel: string;
  status: 'strong' | 'moderate' | 'watch';
  explanation: string;
}

export interface FinancialHealthScore {
  overallScore: number;
  rating: 'Strong' | 'Healthy' | 'Watch' | 'At Risk';
  deltaVsComparison: number;
  summary: string;
  methodologyNote: string;
  pillars: HealthScorePillar[];
}

export interface AttentionItem {
  id: string;
  type: 'collection_risk' | 'expense_anomaly' | 'sales_opportunity';
  typeLabel: string;
  severity: 'critical' | 'high' | 'opportunity';
  title: string;
  financialImpact: number;
  impactLabel: string;
  evidence: string;
  responsibleTeam: string;
  recommendedStep: string;
  sourceSystem: 'TallyPrime' | 'Zoho CRM' | 'TallyPrime + Zoho CRM';
  relatedCustomerId?: string;
  relatedInvoiceIds?: string[];
  relatedDealIds?: string[];
  detailsSummary: string;
  supportingMetrics: { label: string; value: string }[];
}

export interface ExecutiveBriefItem {
  id: string;
  rank: number;
  title: string;
  metricLabel: string;
  detail: string;
  impactLabel: string;
  owner?: string;
  timeframe?: string;
  targetWorkspace?: WorkspaceId;
  targetTab?: string;
  tone?: 'positive' | 'warning' | 'risk';
}

export interface ExecutiveBriefingData {
  headline: string;
  subheadline: string;
  periodLabel: string;
  comparisonLabel: string;
  topFindings: ExecutiveBriefItem[];
  topRisks: ExecutiveBriefItem[];
  topOpportunities: ExecutiveBriefItem[];
  topActions: ExecutiveBriefItem[];
  dataQualityLimitations: string;
  observations: {
    id: string;
    title: string;
    detail: string;
    tone: 'positive' | 'warning' | 'risk';
  }[];
  recommendedAction: {
    title: string;
    rationale: string;
    estimatedImpact: string;
    owner: string;
  };
}

export interface AgingBucket {
  bucket: '0-30 Days' | '31-60 Days' | '61-90 Days' | '90+ Days';
  amount: number;
  sharePct: number;
  invoiceCount: number;
  severity: 'normal' | 'watch' | 'high' | 'critical';
}

export interface PipelineStageSummary {
  stage: Exclude<DealStage, 'Closed Lost'>;
  dealCount: number;
  totalValue: number;
  weightedValue: number;
  stalledCount: number;
  avgDaysInStage: number;
  conversionToNextPct: number;
}

export interface CategoryContribution {
  categoryId: string;
  categoryName: string;
  revenue: number;
  sharePct: number;
  grossProfit: number;
  grossMarginPct: number;
  priorMarginPct: number;
  marginDeltaBps: number;
}

export interface PnLRow {
  id: string;
  label: string;
  source: 'TallyPrime' | 'Derived';
  level: 0 | 1 | 2;
  actual: number;
  comparison: number;
  varianceAmount: number;
  variancePct: number;
  isSubtotal?: boolean;
  isHighlight?: boolean;
  children?: PnLRow[];
}

export interface BalanceSheetItem {
  id: string;
  label: string;
  amount: number;
  priorAmount: number;
  note: string;
  children?: { id: string; label: string; amount: number; priorAmount: number }[];
}

export interface BalanceSheetSummary {
  assets: {
    nonCurrent: BalanceSheetItem[];
    current: BalanceSheetItem[];
    totalNonCurrent: number;
    totalCurrent: number;
    totalAssets: number;
  };
  liabilitiesAndEquity: {
    equity: BalanceSheetItem[];
    nonCurrentLiabilities: BalanceSheetItem[];
    currentLiabilities: BalanceSheetItem[];
    totalEquity: number;
    totalNonCurrentLiabilities: number;
    totalCurrentLiabilities: number;
    totalLiabilitiesAndEquity: number;
  };
  workingCapital: number;
  currentRatio: number;
  quickRatio: number;
  debtToEquity: number;
  reconciliationDiff: number;
}

export interface WaterfallStep {
  id: string;
  label: string;
  value: number;
  start: number;
  end: number;
  isTotal?: boolean;
  tone: 'positive' | 'negative' | 'neutral' | 'total';
}

export interface LedgerExpenseRow {
  ledgerId: string;
  code: string;
  name: string;
  group: string;
  actual: number;
  budget: number;
  varianceAmount: number;
  variancePct: number;
  shareOfOpexPct: number;
  isAnomaly: boolean;
  anomalyNote?: string;
}

export interface CustomerPerformanceRow {
  customerId: string;
  name: string;
  segment: Customer['segment'];
  city: string;
  owner: string;
  bookedRevenueExclGst: number;
  validInvoiceCount: number;
  outstandingAr: number;
  overdueAr: number;
  maxOverdueDays: number;
  openPipelineValue: number;
  weightedPipelineValue: number;
  openDealCount: number;
  creditUtilizationPct: number;
}

export interface SalesOwnerPerformanceRow {
  owner: string;
  closedWonValue: number;
  closedWonCount: number;
  openPipelineValue: number;
  weightedPipelineValue: number;
  openDealCount: number;
  stalledDealCount: number;
  winRatePct: number;
  avgCycleDays: number;
  linkedOverdueAr: number;
}

export interface CashFlowSummary {
  openingCash: number;
  customerCollections: number;
  otherInflows: number;
  totalInflows: number;
  supplierOutflows: number;
  payrollAndOpexOutflows: number;
  gstAndTaxOutflows: number;
  interestAndCapexOutflows: number;
  totalOutflows: number;
  netCashMovement: number;
  closingCash: number;
  reconciliationDiff: number;
  waterfall: WaterfallStep[];
  monthlyCashSeries: {
    monthKey: string;
    label: string;
    inflow: number;
    outflow: number;
    netFlow: number;
    closingCash: number;
  }[];
  payablesAging: AgingBucket[];
  totalPayables: number;
  overduePayables: number;
  upcomingPaymentsTotal: number;
}

export interface DashboardSnapshot {
  company: Company;
  periodLabel: string;
  comparisonLabel: string;
  monthCount: number;
  kpis: KpiMetric[];
  monthlySeries: {
    monthKey: string;
    label: string;
    revenue: number;
    cogs: number;
    opex: number;
    unallocatedCost: number;
    expenses: number;
    ebitda: number;
    netProfit: number;
    grossMarginPct: number;
    netMarginPct: number;
    budgetRevenue: number;
    budgetProfit: number;
    cashClosing: number;
  }[];
  briefing: ExecutiveBriefingData;
  healthScore: FinancialHealthScore;
  categoryContributions: CategoryContribution[];
  cashPosition: {
    totalCash: number;
    monthlyBurnOrSurplus: number;
    runwayMonths: number;
    bankAccounts: BankAccountSpec[];
  };
  receivableAging: AgingBucket[];
  totalReceivables: number;
  overdueReceivables: number;
  pipelineStages: PipelineStageSummary[];
  totalOpenPipeline: number;
  weightedOpenPipeline: number;
  stalledPipelineValue: number;
  closedWonValue: number;
  overallWinRatePct: number;
  attentionItems: AttentionItem[];
  invoices: InvoiceRecord[];
  receipts: ReceiptRecord[];
  vendorBills: VendorBillRecord[];
  deals: ZohoDealRecord[];
  customers: Customer[];
  vendors: Vendor[];
  payments: PaymentRecord[];
  departmentExpenses: {
    departmentId: string;
    departmentName: string;
    head: string;
    headcount: number;
    actual: number;
    budget: number;
    variancePct: number;
    sharePct: number;
  }[];
  unallocatedCorporateCost: number;
  unallocatedCorporateBudget: number;
  gstSummary: {
    output: number;
    inputCredit: number;
    blockedItcRisk: number;
    netPayable: number;
    monthlyGst: { label: string; output: number; itc: number; netPayable: number }[];
  };
  pnlRows: PnLRow[];
  profitWaterfall: WaterfallStep[];
  balanceSheet: BalanceSheetSummary;
  ledgerExpenses: LedgerExpenseRow[];
  customerPerformance: CustomerPerformanceRow[];
  salesOwnerPerformance: SalesOwnerPerformanceRow[];
  cashFlow: CashFlowSummary;
  revenueAnalytics: RevenueAnalyticsData;
  cashFlowAnalytics: CashFlowAnalyticsData;
}

export interface RevenueParetoPoint {
  customerId: string;
  name: string;
  shortName: string;
  segment: Customer['segment'];
  owner: string;
  bookedRevenue: number;
  sharePct: number;
  cumulativePct: number;
  isTop80: boolean;
  grossMarginPct: number;
  grossProfit: number;
  outstandingAr: number;
  overdueAr: number;
  maxOverdueDays: number;
  openPipeline: number;
  healthTier: 'star' | 'steady' | 'watch' | 'risk';
}

export interface MonthlyTargetBulletRow {
  monthKey: string;
  label: string;
  actual: number;
  target: number;
  priorYear: number;
  varianceAmount: number;
  variancePct: number;
  attainmentPct: number;
}

export interface OwnerMonthlyCell {
  monthKey: string;
  label: string;
  wonAndBooked: number;
  weightedPipeline: number;
  totalCommercialScore: number;
  dealCount: number;
  intensity: number; // 0..1
}

export interface OwnerMonthlyHeatmapRow {
  owner: string;
  totalCommercial: number;
  stalledCount: number;
  cells: OwnerMonthlyCell[];
}

export interface DealTimelineItem {
  dealId: string;
  customerId: string;
  customerName: string;
  dealName: string;
  categoryId: string;
  stage: DealStage;
  amount: number;
  weightedAmount: number;
  probability: number;
  expectedCloseDate: string;
  daysFromAnchor: number; // positive = upcoming, negative = slipped past anchor
  daysInStage: number;
  owner: string;
  stalled: boolean;
  stallReason?: string;
  timelineBucket: 'Delayed / Overdue' | 'Next 30 Days' | '31-60 Days' | '61-90 Days' | 'Closed Won';
}

export interface CategoryMixGroup {
  groupType: 'Product & Systems' | 'Service & Recurring AMC' | 'Consumables';
  revenue: number;
  sharePct: number;
  grossProfit: number;
  grossMarginPct: number;
  categoryCount: number;
}

export interface RetentionAcquisitionPoint {
  monthKey: string;
  label: string;
  repeatRevenue: number;
  newExpansionRevenue: number;
  totalRevenue: number;
  retentionRatePct: number;
  activeAccounts: number;
}

export interface RevenueAnalyticsData {
  decompositionWaterfall: WaterfallStep[];
  decompositionFinding: string;
  customerPareto: RevenueParetoPoint[];
  vitalFewCount: number;
  vitalFewSharePct: number;
  avgCustomerMarginPct: number;
  avgCustomerRevenue: number;
  monthlyTargets: MonthlyTargetBulletRow[];
  targetAttainmentPct: number;
  monthsOnTarget: number;
  ownerMonthlyHeatmap: OwnerMonthlyHeatmapRow[];
  heatmapMonths: { monthKey: string; label: string }[];
  dealTimeline: DealTimelineItem[];
  productServiceMix: CategoryMixGroup[];
  retentionAcquisitionSeries: RetentionAcquisitionPoint[];
  repeatSharePct: number;
  avgRetentionRatePct: number;
}

export interface WeeklyLiquidityPoint {
  weekId: string;
  label: string;
  dateRange: string;
  isProjected: boolean;
  inflow: number;
  outflow: number;
  netFlow: number;
  closingCash: number;
  minThreshold: number;
  isBelowThreshold: boolean;
  shortfallAmount: number;
  driverNote: string;
}

export interface CustomerAgingHeatmapRow {
  customerId: string;
  customerName: string;
  city: string;
  owner: string;
  bucket0to30: number;
  bucket31to60: number;
  bucket61to90: number;
  bucket90Plus: number;
  totalAr: number;
  overdueAr: number;
  maxOverdueDays: number;
}

export interface VendorCalendarSlot {
  slotId: string;
  dateLabel: string;
  dueDate: string;
  windowLabel: 'Overdue Backlog' | 'Week 1 (Apr 1-7)' | 'Week 2 (Apr 8-15)' | 'Week 3 (Statutory & Mid-Apr)' | 'Late Apr / May';
  items: {
    id: string;
    title: string;
    vendorOrAuthority: string;
    category: 'Vendor Bill' | 'Statutory GST';
    amount: number;
    overdueDays: number;
    gstItcEligible: boolean;
    status: 'Overdue' | 'Scheduled' | 'Open' | 'Statutory Due';
  }[];
  totalDue: number;
  hasItcHold: boolean;
}

export interface CollectionsVsObligationsPoint {
  periodLabel: string;
  dateWindow: string;
  isProjected: boolean;
  expectedCollections: number;
  paymentObligations: number;
  netGap: number;
}

export interface InflowOutflowAreaPoint {
  label: string;
  isProjected: boolean;
  customerReceipts: number;
  otherInflows: number;
  supplierOutflows: number;
  opexAndTaxOutflows: number;
  closingCash: number;
}

export interface CollectionEfficiencyPoint {
  monthKey: string;
  label: string;
  billedInclGst: number;
  collected: number;
  efficiencyPct: number;
  targetPct: number;
}

export interface DsoDpoPoint {
  monthKey: string;
  label: string;
  dsoDays: number;
  dpoDays: number;
  cashConversionDays: number;
}

export interface CollectionPriorityPoint {
  customerId: string;
  name: string;
  shortName: string;
  maxOverdueDays: number;
  overdueAr: number;
  outstandingAr: number;
  creditUtilizationPct: number;
  hasStalledDeal: boolean;
  quadrant: 'Immediate Escalate' | 'Structured Follow-Up' | 'Watch Early' | 'Healthy';
}

export interface CashFlowAnalyticsData {
  minCashThreshold: number;
  minProjectedCash: number;
  minProjectedWeekLabel: string;
  shortfallWeeksCount: number;
  weeklyLiquidityForecast: WeeklyLiquidityPoint[];
  receivableHeatmap: CustomerAgingHeatmapRow[];
  vendorPaymentCalendar: VendorCalendarSlot[];
  collectionsVsObligations: CollectionsVsObligationsPoint[];
  inflowOutflowAreaSeries: InflowOutflowAreaPoint[];
  collectionEfficiencySeries: CollectionEfficiencyPoint[];
  avgCollectionEfficiencyPct: number;
  dsoDpoSeries: DsoDpoPoint[];
  avgDsoDays: number;
  avgDpoDays: number;
  avgCccDays: number;
  dsoFormula: string;
  dpoFormula: string;
  collectionPriorityMatrix: CollectionPriorityPoint[];
}

export interface SearchResultItem {
  id: string;
  type: 'Customer' | 'Invoice' | 'Zoho Deal' | 'Vendor' | 'Ledger';
  title: string;
  subtitle: string;
  meta: string;
  amount?: number;
  customerId?: string;
}

// --- New Explainability, Insights, Forecast, Risk & AI Assistant Contracts ---

export type InsightCategory = 'performance' | 'opportunity' | 'risk';

export type SignalDetectorType =
  | 'revenue_trend'
  | 'margin_compression'
  | 'expense_spike'
  | 'budget_overrun'
  | 'customer_concentration'
  | 'overdue_receivables'
  | 'delayed_opportunities'
  | 'cash_shortfall_risk'
  | 'potential_duplicate'
  | 'sales_overdue_collision'
  | 'growth_collection_divergence'
  | 'won_unbilled_deals'
  | 'owner_ar_exposure'
  | 'declining_rev_active_pipeline'
  | 'crm_vs_accounting_gap';

export interface DynamicInsight {
  id: string;
  detector: SignalDetectorType;
  category: InsightCategory;
  severity: 'critical' | 'high' | 'medium' | 'positive';
  title: string;
  currentValueLabel: string;
  previousValueLabel: string;
  absoluteChangeLabel: string;
  pctChangeLabel: string;
  mainContributors: string[];
  whatHappened: string;
  whyItHappened: string;
  financialImpact: number;
  impactLabel: string;
  recommendedAction: string;
  supportingData: { label: string; value: string }[];
  sourceSystem: 'TallyPrime' | 'Zoho CRM' | 'TallyPrime + Zoho CRM';
  targetWorkspace: WorkspaceId;
  targetTab?: string;
  relatedCustomerId?: string;
  isCrossSystem?: boolean;
  dataQualityNote?: string;
}

export type ForecastModelName = 'SMA' | 'WMA' | 'Linear Trend' | 'Seasonal';

export interface ForecastModelComparison {
  model: ForecastModelName;
  available: boolean;
  unavailableReason?: string;
  revenueMae: number;
  revenueWapePct: number;
  revenueMapePct: number;
  expenseMae: number;
  expenseWapePct: number;
  expenseMapePct: number;
  isSelected: boolean;
  description: string;
}

export interface ForecastBacktestStep {
  monthLabel: string;
  actualRevenue: number;
  predictedRevenue: number;
  absError: number;
  absPctError: number;
}

export interface ForecastPoint {
  label: string;
  isForecast: boolean;
  actualRevenue?: number;
  actualExpenses?: number;
  actualCash?: number;
  baselineRevenue?: number;
  optimisticRevenue?: number;
  pessimisticRevenue?: number;
  revenueLowerBound?: number;
  revenueUpperBound?: number;
  baselineExpenses?: number;
  baselineCash?: number;
  optimisticCash?: number;
  pessimisticCash?: number;
  cashLowerBound?: number;
  cashUpperBound?: number;
}

export interface ForecastResult {
  enabled: boolean;
  disabledReason?: string;
  historyMonthsUsed: number;
  horizonMonths: number;
  selectedModel: ForecastModelName;
  methodology: string;
  modelComparisons: ForecastModelComparison[];
  backtestSteps: ForecastBacktestStep[];
  assumptions: {
    revenueGrowthRatePct: number;
    expenseInflationPct: number;
    collectionEfficiencyPct: number;
    overdueRecoveryPerMonth: number;
    payableSettlementRatioPct: number;
  };
  backtest: {
    holdoutMonths: number;
    revenueMae: number;
    revenueWapePct: number;
    revenueMapePct: number;
    expenseMae: number;
    expenseWapePct: number;
    expenseMapePct: number;
    intervalMultiplier: number;
    confidenceNote: string;
  };
  series: ForecastPoint[];
  totals: {
    baselineRevenue3M: number;
    optimisticRevenue3M: number;
    pessimisticRevenue3M: number;
    revenueLower3M: number;
    revenueUpper3M: number;
    baselineExpenses3M: number;
    projectedEndingCashBaseline: number;
    projectedEndingCashOptimistic: number;
    projectedEndingCashPessimistic: number;
    projectedEndingCashLower: number;
    projectedEndingCashUpper: number;
  };
}

export type RiskReviewStatus = 'New' | 'Under Review' | 'Action Assigned' | 'Resolved' | 'Dismissed';

export interface PrescriptiveSupportingRecord {
  id: string;
  date: string;
  party: string;
  reference: string;
  categoryOrLedger: string;
  status: string;
  amount: number;
  outstanding?: number;
  overdueDays?: number;
  source: 'TallyPrime' | 'Zoho CRM';
  customerId?: string;
}

export interface RiskActionItem {
  id: string;
  priority: 'P1' | 'P2' | 'P3' | 'P4';
  title: string;
  category: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  financialImpact: number;
  impactLabel: string;
  impactQualification: string;
  evidence: string;
  responsibleTeam: string;
  timeframe: string;
  suggestedAction: string;
  sourceSystem: 'TallyPrime' | 'Zoho CRM' | 'TallyPrime + Zoho CRM';
  targetWorkspace: WorkspaceId;
  targetTab?: string;
  relatedCustomerId?: string;
  supportingRecords: PrescriptiveSupportingRecord[];
  isCandidateOnly?: boolean;
  defaultStatus: RiskReviewStatus;
}

export interface ExplainableTopic {
  id: string;
  title: string;
  source: string;
  currentValue: string;
  whatChanged?: string;
  whatContributed?: string;
  whyItMatters?: string;
  nextInvestigation?: string;
  causationNote?: string;
  formula: string;
  calculationSteps: string[];
  comparisonLabel: string;
  comparisonValue: string;
  deltaSummary: string;
  contributingFactors: {
    factor: string;
    impact: string;
    direction: 'positive' | 'negative' | 'neutral';
  }[];
  supportingRecords: {
    label: string;
    detail: string;
    value: string;
  }[];
  followUpPrompt: string;
}

export interface AIMiniChart {
  title: string;
  type: 'bar' | 'line';
  data: { label: string; value: number; secondary?: number }[];
  isPercentage?: boolean;
}

export interface AIActionLink {
  label: string;
  workspace: WorkspaceId;
  tab?: string;
}

export interface AIStructuredSections {
  directAnswer: string;
  evidence: string;
  businessImpact: string;
  recommendedAction: string;
  dataQualityNote?: string;
}

export interface AIMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  structuredSections?: AIStructuredSections;
  highlights?: { label: string; value: string }[];
  miniChart?: AIMiniChart;
  tableRows?: { col1: string; col2: string; col3: string }[];
  tableHeaders?: [string, string, string];
  actionLinks?: AIActionLink[];
  sources?: string[];
  followUpQuestions?: string[];
  unsupportedNotice?: string;
  isSimulated: boolean;
}

export interface ServiceResponse<T> {
  data: T;
  meta: {
    provider: 'simulated-local' | 'fastapi-sqlserver';
    generatedAt: string;
    latencyMs: number;
  };
}

export interface IFinSightDataProvider {
  getCompanies(): Promise<ServiceResponse<Company[]>>;
  getDashboardSnapshot(filters: GlobalFilterState): Promise<ServiceResponse<DashboardSnapshot>>;
  searchEntities(companyId: string, query: string): Promise<ServiceResponse<SearchResultItem[]>>;
}

export interface IAIIntelligenceProvider {
  askQuestion(
    question: string,
    snapshot: DashboardSnapshot,
    filters: GlobalFilterState
  ): Promise<ServiceResponse<AIMessage>>;
  getSuggestedQuestions(snapshot: DashboardSnapshot): string[];
}
