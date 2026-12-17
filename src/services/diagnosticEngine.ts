import {
  CUSTOMERS,
  INVOICES,
  LEDGER_ACCOUNTS,
  MONTHLY_FINANCIALS,
  PAYMENTS,
  RECEIPTS,
  VENDORS,
  ZOHO_DEALS,
} from '../data/mockDatabase';
import {
  DashboardSnapshot,
  FinancialYearId,
  GlobalFilterState,
  MonthlyFinancialRecord,
} from '../types/finsight';
import { getMonthIndicesForRange } from '../utils/formatters';

export interface ReconciledContributor {
  id: string;
  label: string;
  currentValue: number;
  previousValue: number;
  deltaAmount: number;
  deltaPct: number;
  contributionSharePct: number;
}

export interface ProfitVarianceDecomposition {
  previousNetProfit: number;
  currentNetProfit: number;
  netProfitDelta: number;
  netMarginDeltaBps: number;
  revenueVolumeImpact: number;
  cogsImpact: number;
  deptOpexImpact: number;
  unallocatedImpact: number;
  interestDepImpact: number;
  reconciliationDiff: number;
  grossMarginMixVsRate: {
    previousGrossProfit: number;
    currentGrossProfit: number;
    grossProfitDelta: number;
    volumeEffect: number;
    marginRateEffect: number;
    reconciliationDiff: number;
  };
  steps: {
    id: string;
    label: string;
    impact: number;
    detail: string;
  }[];
}

export interface ExpenseAttributionRow {
  ledgerId: string;
  code: string;
  name: string;
  actual: number;
  comparable: number;
  budget: number;
  deltaVsComparable: number;
  deltaVsComparablePct: number;
  deltaVsBudget: number;
  deltaVsBudgetPct: number;
  marginDragBps: number;
  isAnomaly: boolean;
  anomalyNote?: string;
}

export interface CustomerConcentrationDiagnosis {
  hhiScore: number;
  concentrationTier: 'High Concentration' | 'Moderate Concentration' | 'Diversified';
  top1Name: string;
  top1SharePct: number;
  top2SharePct: number;
  top3SharePct: number;
  vitalFewCount: number;
  vitalFewSharePct: number;
  totalCustomerRevenue: number;
}

export interface CollectionDelayDiagnosis {
  totalReceivables: number;
  overdueReceivables: number;
  overdueSharePct: number;
  weightedAvgOverdueDays: number;
  avgCollectionEfficiencyPct: number;
  avgDsoDays: number;
  bucket60PlusAmount: number;
  bucket90PlusAmount: number;
  topDelinquentAccounts: {
    customerId: string;
    name: string;
    owner: string;
    bookedRevenue: number;
    outstandingAr: number;
    overdueAr: number;
    maxOverdueDays: number;
    paymentTermsDays: number;
    daysBeyondTerms: number;
    collectionEfficiencyRatioPct: number;
    openPipelineValue: number;
  }[];
}

export interface PipelineBottleneckDiagnosis {
  totalOpenPipeline: number;
  weightedOpenPipeline: number;
  stalledPipelineValue: number;
  stalledSharePct: number;
  bottleneckStage: string;
  bottleneckDays: number;
  bottleneckStalledValue: number;
  stalledDeals: {
    dealId: string;
    dealName: string;
    customerId: string;
    customerName: string;
    stage: string;
    amount: number;
    weightedAmount: number;
    daysInStage: number;
    owner: string;
    stallReason?: string;
    linkedOverdueAr: number;
  }[];
}

export interface WorkingCapitalMovement {
  currentWorkingCapital: number;
  priorWorkingCapital: number;
  netMovement: number;
  cashDelta: number;
  receivablesDelta: number;
  payablesDelta: number;
  inventoryAndOtherDelta: number;
  currentRatio: number;
  quickRatio: number;
  dsoDays: number;
  dpoDays: number;
  cccDays: number;
  reconciliationDiff: number;
}

export interface CustomerProfitabilityRow {
  customerId: string;
  name: string;
  segment: string;
  owner: string;
  bookedRevenue: number;
  directCogs: number;
  directGrossProfit: number;
  directGrossMarginPct: number;
  outstandingAr: number;
  overdueAr: number;
  maxOverdueDays: number;
  priorFyRevenue: number;
  yoyGrowthPct: number | null;
  h1Revenue: number;
  h2Revenue: number;
  h1ToH2Pct: number | null;
  openPipelineValue: number;
}

export interface CrossSystemFindings {
  salesOverdueCollisions: {
    customerId: string;
    customerName: string;
    owner: string;
    overdueAr: number;
    maxOverdueDays: number;
    openPipeline: number;
    weightedPipeline: number;
    dealNames: string[];
  }[];
  growthCollectionDivergence: {
    customerId: string;
    customerName: string;
    revenueGrowthPct: number;
    bookedRevenue: number;
    overdueAr: number;
    maxOverdueDays: number;
    collectionEfficiencyPct: number;
  }[];
  wonUnbilledDeals: {
    dealId: string;
    dealName: string;
    customerId: string;
    customerName: string;
    amount: number;
    closedWonDate?: string;
    owner: string;
  }[];
  ownerArExposure: {
    owner: string;
    closedWonValue: number;
    openPipelineValue: number;
    linkedOverdueAr: number;
    overdueToWonRatioPct: number;
    stalledDealCount: number;
  }[];
  decliningRevActivePipeline: {
    customerId: string;
    customerName: string;
    priorRevenue: number;
    currentRevenue: number;
    revenueDeltaPct: number;
    openPipeline: number;
    owner: string;
  }[];
  crmVsAccounting: {
    bookedQuarterlyRunRate: number;
    weightedOpenPipeline: number;
    totalOpenPipeline: number;
    closedWonInZoho: number;
    explicitlyLinkedInvoicedValue: number;
    directUnlinkedInvoiceValue: number;
    directUnlinkedInvoiceCount: number;
    totalPeriodInvoiceCount: number;
    wonUnbilledValue: number;
    dataQualityLimitations: string[];
  };
  duplicatePaymentPairs: {
    vendorId: string;
    vendorName: string;
    firstPaymentId: string;
    secondPaymentId: string;
    firstDate: string;
    secondDate: string;
    amount: number;
    daysApart: number;
  }[];
  salesCashCorrelation: {
    pearsonR: number;
    collectionEfficiencyPct: number;
    avgDsoDays: number;
    monthsCount: number;
    strengthLabel: string;
    causationNote: string;
  };
}

export interface DiagnosticReport {
  revenueDrivers: {
    currentRevenue: number;
    previousRevenue: number;
    totalDelta: number;
    deltaPct: number;
    reconciliationDiff: number;
    contributors: ReconciledContributor[];
  };
  profitDecomposition: ProfitVarianceDecomposition;
  expenseAttribution: ExpenseAttributionRow[];
  departmentAttribution: ReconciledContributor[];
  customerConcentration: CustomerConcentrationDiagnosis;
  collectionDelays: CollectionDelayDiagnosis;
  pipelineBottleneck: PipelineBottleneckDiagnosis;
  workingCapitalMovement: WorkingCapitalMovement;
  customerProfitability: {
    rows: CustomerProfitabilityRow[];
    unallocatedOverheadAmount: number;
    unallocatedOverheadNote: string;
  };
  crossSystem: CrossSystemFindings;
}

function getComparableRecords(
  companyId: string,
  filters: GlobalFilterState
): { records: MonthlyFinancialRecord[]; isBudget: boolean; label: string } {
  const allCompany = MONTHLY_FINANCIALS.filter((r) => r.companyId === companyId);
  const idx = getMonthIndicesForRange(filters.dateRange);
  const fy = filters.financialYear;

  if (filters.comparisonPeriod === 'BUDGET') {
    const cur = allCompany.filter((r) => r.financialYear === fy && idx.includes(r.monthIndex));
    return { records: cur, isBudget: true, label: 'vs Budget' };
  }
  if (filters.comparisonPeriod === 'PRIOR_YEAR') {
    if (fy === 'FY2025-26') {
      const prev = allCompany.filter((r) => r.financialYear === 'FY2024-25' && idx.includes(r.monthIndex));
      return { records: prev, isBudget: false, label: 'vs FY 2024-25' };
    }
    const cur = allCompany.filter((r) => r.financialYear === fy && idx.includes(r.monthIndex));
    return { records: cur, isBudget: true, label: 'vs Budget' };
  }
  // PRIOR_PERIOD
  if (filters.dateRange === 'FULL_FY') {
    if (fy === 'FY2025-26') {
      return {
        records: allCompany.filter((r) => r.financialYear === 'FY2024-25'),
        isBudget: false,
        label: 'vs FY 2024-25',
      };
    }
    return {
      records: allCompany.filter((r) => r.financialYear === fy),
      isBudget: true,
      label: 'vs Budget',
    };
  }
  if (filters.dateRange === 'LAST_6M') {
    return {
      records: allCompany.filter((r) => r.financialYear === fy && r.monthIndex < 6),
      isBudget: false,
      label: 'vs H1',
    };
  }
  if (filters.dateRange === 'LAST_3M' || filters.dateRange === 'Q4') {
    return {
      records: allCompany.filter((r) => r.financialYear === fy && [6, 7, 8].includes(r.monthIndex)),
      isBudget: false,
      label: 'vs Q3',
    };
  }
  if (filters.dateRange === 'Q3') {
    return {
      records: allCompany.filter((r) => r.financialYear === fy && [3, 4, 5].includes(r.monthIndex)),
      isBudget: false,
      label: 'vs Q2',
    };
  }
  if (filters.dateRange === 'Q2') {
    return {
      records: allCompany.filter((r) => r.financialYear === fy && [0, 1, 2].includes(r.monthIndex)),
      isBudget: false,
      label: 'vs Q1',
    };
  }
  if (fy === 'FY2025-26') {
    return {
      records: allCompany.filter((r) => r.financialYear === 'FY2024-25' && [9, 10, 11].includes(r.monthIndex)),
      isBudget: false,
      label: 'vs Q4 FY24-25',
    };
  }
  return {
    records: allCompany.filter((r) => r.financialYear === fy && idx.includes(r.monthIndex)),
    isBudget: true,
    label: 'vs Budget',
  };
}

function pearsonCorrelation(xs: number[], ys: number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return 0;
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
  const denom = Math.sqrt(denX * denY);
  return denom === 0 ? 0 : +(num / denom).toFixed(2);
}

export function buildDiagnosticReport(
  snapshot: DashboardSnapshot,
  filters: GlobalFilterState
): DiagnosticReport {
  const companyId = snapshot.company.id;
  const idx = getMonthIndicesForRange(filters.dateRange);
  const currentRecords = MONTHLY_FINANCIALS.filter(
    (r) =>
      r.companyId === companyId &&
      r.financialYear === filters.financialYear &&
      idx.includes(r.monthIndex)
  ).sort((a, b) => a.monthIndex - b.monthIndex);

  const comp = getComparableRecords(companyId, filters);

  // Use exact P&L rows from snapshot so all comparisons reconcile 1:1 with P&L table!
  const revRow = snapshot.pnlRows.find((r) => r.id === 'pnl-rev')!;
  const cogsRow = snapshot.pnlRows.find((r) => r.id === 'pnl-cogs')!;
  const gpRow = snapshot.pnlRows.find((r) => r.id === 'pnl-gp')!;
  const deptRow = snapshot.pnlRows.find((r) => r.id === 'pnl-opex-dept')!;
  const unallocRow = snapshot.pnlRows.find((r) => r.id === 'pnl-unalloc')!;
  const daRow = snapshot.pnlRows.find((r) => r.id === 'pnl-da')!;
  const patRow = snapshot.pnlRows.find((r) => r.id === 'pnl-pat')!;
  const marginKpi = snapshot.kpis.find((k) => k.id === 'netMargin')!;

  // 1. Revenue Growth Contribution Analysis (reconciled exact sum)
  const revChildren = revRow.children || [];
  const totalRevDelta = revRow.actual - revRow.comparison;
  const revContributors: ReconciledContributor[] = revChildren
    .map((c) => ({
      id: c.id,
      label: c.label,
      currentValue: c.actual,
      previousValue: c.comparison,
      deltaAmount: c.varianceAmount,
      deltaPct: c.variancePct,
      contributionSharePct:
        totalRevDelta !== 0 ? (c.varianceAmount / totalRevDelta) * 100 : 0,
    }))
    .sort((a, b) => Math.abs(b.deltaAmount) - Math.abs(a.deltaAmount));
  const revSumDeltas = revContributors.reduce((s, c) => s + c.deltaAmount, 0);
  const revDiff = totalRevDelta - revSumDeltas;

  // 2. Profit Variance Decomposition (reconciled exact PAT bridge)
  const revenueVolumeImpact = revRow.actual - revRow.comparison;
  const cogsImpact = -(cogsRow.actual - cogsRow.comparison);
  const deptOpexImpact = -(deptRow.actual - deptRow.comparison);
  const unallocatedImpact = -(unallocRow.actual - unallocRow.comparison);
  const interestDepImpact = -(daRow.actual - daRow.comparison);
  const patDelta = patRow.actual - patRow.comparison;
  const bridgedPat =
    patRow.comparison +
    revenueVolumeImpact +
    cogsImpact +
    deptOpexImpact +
    unallocatedImpact +
    interestDepImpact;
  const patDiff = patRow.actual - bridgedPat;

  // Gross Profit mix vs margin rate effect
  const gpDelta = gpRow.actual - gpRow.comparison;
  const compGmRatio = revRow.comparison > 0 ? gpRow.comparison / revRow.comparison : 0;
  const gpVolumeEffect = Math.round(revenueVolumeImpact * compGmRatio);
  const gpRateEffect = gpDelta - gpVolumeEffect;

  const profitDecomposition: ProfitVarianceDecomposition = {
    previousNetProfit: patRow.comparison,
    currentNetProfit: patRow.actual,
    netProfitDelta: patDelta,
    netMarginDeltaBps: marginKpi.deltaPct,
    revenueVolumeImpact,
    cogsImpact,
    deptOpexImpact,
    unallocatedImpact,
    interestDepImpact,
    reconciliationDiff: patDiff,
    grossMarginMixVsRate: {
      previousGrossProfit: gpRow.comparison,
      currentGrossProfit: gpRow.actual,
      grossProfitDelta: gpDelta,
      volumeEffect: gpVolumeEffect,
      marginRateEffect: gpRateEffect,
      reconciliationDiff: gpDelta - (gpVolumeEffect + gpRateEffect),
    },
    steps: [
      {
        id: 'pv-rev',
        label: 'Revenue Scale Change',
        impact: revenueVolumeImpact,
        detail: `Sales moved from ₹${Math.round(revRow.comparison)} to ₹${Math.round(revRow.actual)}`,
      },
      {
        id: 'pv-cogs',
        label: 'Direct Material & Job-Work COGS Change',
        impact: cogsImpact,
        detail: `Direct COGS shifted by ₹${Math.round(cogsRow.actual - cogsRow.comparison)} (GP margin rate effect: ₹${gpRateEffect})`,
      },
      {
        id: 'pv-dept',
        label: 'Allocated Department Opex Change',
        impact: deptOpexImpact,
        detail: `Department spending moved by ₹${Math.round(deptRow.actual - deptRow.comparison)}`,
      },
      {
        id: 'pv-unalloc',
        label: 'Unallocated Corporate Overheads (6095)',
        impact: unallocatedImpact,
        detail: `Shared corporate costs changed by ₹${Math.round(unallocRow.actual - unallocRow.comparison)}`,
      },
      {
        id: 'pv-da',
        label: 'Interest & Depreciation Change',
        impact: interestDepImpact,
        detail: `Financing & depreciation changed by ₹${Math.round(daRow.actual - daRow.comparison)}`,
      },
    ],
  };

  // 3. Expense Growth Attribution by Ledger
  const totalCompOpexForLedgers = comp.isBudget
    ? comp.records.reduce((s, r) => s + r.budgetExpenses, 0)
    : comp.records.reduce((s, r) => s + r.totalOperatingExpenses, 0);
  const actualTotalOpexForLedgers = currentRecords.reduce(
    (s, r) => s + r.totalOperatingExpenses,
    0
  );

  const expenseAttribution: ExpenseAttributionRow[] = snapshot.ledgerExpenses
    .map((le) => {
      const compLedgerRaw = comp.records.reduce(
        (s, r) => s + (r.expensesByLedger[le.ledgerId] || 0),
        0
      );
      const comparable = comp.isBudget
        ? le.budget
        : compLedgerRaw ||
          Math.round(
            (le.actual / (actualTotalOpexForLedgers || 1)) * totalCompOpexForLedgers
          );
      const deltaVsComp = le.actual - comparable;
      const deltaVsCompPct = comparable > 0 ? (deltaVsComp / comparable) * 100 : 0;
      const marginDragBps =
        revRow.actual > 0 ? -Math.round((le.varianceAmount / revRow.actual) * 10000) : 0;
      return {
        ledgerId: le.ledgerId,
        code: le.code,
        name: le.name,
        actual: le.actual,
        comparable,
        budget: le.budget,
        deltaVsComparable: deltaVsComp,
        deltaVsComparablePct: deltaVsCompPct,
        deltaVsBudget: le.varianceAmount,
        deltaVsBudgetPct: le.variancePct,
        marginDragBps,
        isAnomaly: le.isAnomaly,
        anomalyNote: le.anomalyNote,
      };
    })
    .sort((a, b) => b.deltaVsBudget - a.deltaVsBudget);

  // 4. Department Budget Variance Attribution
  const totalDeptBudgetVar = snapshot.departmentExpenses.reduce(
    (s, d) => s + (d.actual - d.budget),
    0
  );
  const departmentAttribution: ReconciledContributor[] = snapshot.departmentExpenses
    .map((d) => {
      const delta = d.actual - d.budget;
      return {
        id: d.departmentId,
        label: d.departmentName,
        currentValue: d.actual,
        previousValue: d.budget,
        deltaAmount: delta,
        deltaPct: d.variancePct,
        contributionSharePct:
          totalDeptBudgetVar !== 0 ? (delta / totalDeptBudgetVar) * 100 : 0,
      };
    })
    .sort((a, b) => b.deltaAmount - a.deltaAmount);

  // 5. Customer Concentration (HHI & Pareto)
  const sortedCust = [...snapshot.customerPerformance].sort(
    (a, b) => b.bookedRevenueExclGst - a.bookedRevenueExclGst
  );
  const totalCustRev = sortedCust.reduce((s, c) => s + c.bookedRevenueExclGst, 0) || 1;
  const hhiScore = Math.round(
    sortedCust.reduce((s, c) => {
      const share = (c.bookedRevenueExclGst / totalCustRev) * 100;
      return s + share * share;
    }, 0)
  );
  const top1SharePct = sortedCust[0]
    ? (sortedCust[0].bookedRevenueExclGst / totalCustRev) * 100
    : 0;
  const top2SharePct =
    (sortedCust.slice(0, 2).reduce((s, c) => s + c.bookedRevenueExclGst, 0) / totalCustRev) *
    100;
  const top3SharePct =
    (sortedCust.slice(0, 3).reduce((s, c) => s + c.bookedRevenueExclGst, 0) / totalCustRev) *
    100;
  const customerConcentration: CustomerConcentrationDiagnosis = {
    hhiScore,
    concentrationTier:
      hhiScore >= 2500
        ? 'High Concentration'
        : hhiScore >= 1800
        ? 'Moderate Concentration'
        : 'Diversified',
    top1Name: sortedCust[0]?.name || '—',
    top1SharePct,
    top2SharePct,
    top3SharePct,
    vitalFewCount: snapshot.revenueAnalytics.vitalFewCount,
    vitalFewSharePct: snapshot.revenueAnalytics.vitalFewSharePct,
    totalCustomerRevenue: totalCustRev,
  };

  // 6. Collection Delay Analysis
  const openOverdueInvs = snapshot.invoices.filter((i) => i.outstandingAmount > 0 && i.overdueDays > 30);
  const totalOverdueWeight = openOverdueInvs.reduce(
    (s, i) => s + i.outstandingAmount * i.overdueDays,
    0
  );
  const weightedAvgOverdueDays =
    snapshot.overdueReceivables > 0
      ? Math.round(totalOverdueWeight / snapshot.overdueReceivables)
      : 0;
  const customerReceipts = RECEIPTS.filter((r) => r.companyId === companyId);
  const allCompanyInvs = INVOICES.filter((i) => i.companyId === companyId);

  const topDelinquentAccounts = snapshot.customerPerformance
    .filter((c) => c.overdueAr > 0)
    .map((c) => {
      const custMaster = CUSTOMERS.find((cm) => cm.customerId === c.customerId);
      const terms = custMaster?.paymentTermsDays || 45;
      const custInvs = snapshot.invoices.filter((i) => i.customerId === c.customerId);
      const totalBilledInclGst = custInvs.reduce((s, i) => s + i.totalAmount, 0);
      const totalPaid = custInvs.reduce((s, i) => s + i.paidAmount, 0);
      const effPct = totalBilledInclGst > 0 ? (totalPaid / totalBilledInclGst) * 100 : 100;
      return {
        customerId: c.customerId,
        name: c.name,
        owner: c.owner,
        bookedRevenue: c.bookedRevenueExclGst,
        outstandingAr: c.outstandingAr,
        overdueAr: c.overdueAr,
        maxOverdueDays: c.maxOverdueDays,
        paymentTermsDays: terms,
        daysBeyondTerms: Math.max(0, c.maxOverdueDays - terms),
        collectionEfficiencyRatioPct: effPct,
        openPipelineValue: c.openPipelineValue,
      };
    })
    .sort((a, b) => b.overdueAr - a.overdueAr);

  const collectionDelays: CollectionDelayDiagnosis = {
    totalReceivables: snapshot.totalReceivables,
    overdueReceivables: snapshot.overdueReceivables,
    overdueSharePct:
      snapshot.totalReceivables > 0
        ? (snapshot.overdueReceivables / snapshot.totalReceivables) * 100
        : 0,
    weightedAvgOverdueDays,
    avgCollectionEfficiencyPct: snapshot.cashFlowAnalytics.avgCollectionEfficiencyPct,
    avgDsoDays: snapshot.cashFlowAnalytics.avgDsoDays,
    bucket60PlusAmount:
      (snapshot.receivableAging[2]?.amount || 0) + (snapshot.receivableAging[3]?.amount || 0),
    bucket90PlusAmount: snapshot.receivableAging[3]?.amount || 0,
    topDelinquentAccounts,
  };

  // 7. Sales Pipeline Bottleneck Analysis
  const openStages = snapshot.pipelineStages.filter((s) => s.stage !== 'Closed Won');
  const bottleneck = [...openStages].sort(
    (a, b) => b.stalledCount - a.stalledCount || b.avgDaysInStage - a.avgDaysInStage
  )[0];
  const stalledDeals = snapshot.deals
    .filter((d) => d.stalled && d.stage !== 'Closed Won' && d.stage !== 'Closed Lost')
    .map((d) => {
      const custPerf = snapshot.customerPerformance.find((c) => c.customerId === d.customerId);
      return {
        dealId: d.dealId,
        dealName: d.dealName,
        customerId: d.customerId,
        customerName: d.customerName,
        stage: d.stage,
        amount: d.amount,
        weightedAmount: Math.round(d.amount * (d.probability / 100)),
        daysInStage: d.daysInStage,
        owner: d.owner,
        stallReason: d.stallReason,
        linkedOverdueAr: custPerf?.overdueAr || 0,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  const pipelineBottleneck: PipelineBottleneckDiagnosis = {
    totalOpenPipeline: snapshot.totalOpenPipeline,
    weightedOpenPipeline: snapshot.weightedOpenPipeline,
    stalledPipelineValue: snapshot.stalledPipelineValue,
    stalledSharePct:
      snapshot.totalOpenPipeline > 0
        ? (snapshot.stalledPipelineValue / snapshot.totalOpenPipeline) * 100
        : 0,
    bottleneckStage: bottleneck?.stage || 'Negotiation',
    bottleneckDays: bottleneck?.avgDaysInStage || 0,
    bottleneckStalledValue: stalledDeals
      .filter((d) => d.stage === bottleneck?.stage)
      .reduce((s, d) => s + d.amount, 0),
    stalledDeals,
  };

  // 8. Working Capital Movement Analysis (Current vs Prior Period End)
  const bs = snapshot.balanceSheet;
  const priorLast = comp.records[comp.records.length - 1];
  const curLast = currentRecords[currentRecords.length - 1];
  const priorCash = priorLast && !comp.isBudget ? priorLast.cashClosing : bs.assets.current[0].priorAmount;
  const priorAr = priorLast && !comp.isBudget ? priorLast.receivablesClosing : bs.assets.current[1].priorAmount;
  const priorAp = priorLast && !comp.isBudget ? priorLast.payablesClosing : bs.liabilitiesAndEquity.currentLiabilities[0].priorAmount;

  const priorCurrentAssets =
    priorCash +
    priorAr +
    bs.assets.current.slice(2).reduce((s, i) => s + i.priorAmount, 0);
  const priorCurrentLiab =
    priorAp +
    bs.liabilitiesAndEquity.currentLiabilities
      .slice(1)
      .reduce((s, i) => s + i.priorAmount, 0);
  const priorWorkingCapital = priorCurrentAssets - priorCurrentLiab;
  const currentWorkingCapital = bs.workingCapital;
  const cashDelta = bs.assets.current[0].amount - priorCash;
  const receivablesDelta = bs.assets.current[1].amount - priorAr;
  const invOtherCurDelta =
    bs.assets.current.slice(2).reduce((s, i) => s + i.amount, 0) -
    bs.assets.current.slice(2).reduce((s, i) => s + i.priorAmount, 0);
  const payablesAndOtherLiabDelta = bs.liabilitiesAndEquity.totalCurrentLiabilities - priorCurrentLiab;
  const wcDiff =
    currentWorkingCapital -
    priorWorkingCapital -
    (cashDelta + receivablesDelta + invOtherCurDelta - payablesAndOtherLiabDelta);

  const workingCapitalMovement: WorkingCapitalMovement = {
    currentWorkingCapital,
    priorWorkingCapital,
    netMovement: currentWorkingCapital - priorWorkingCapital,
    cashDelta,
    receivablesDelta,
    payablesDelta: -(bs.liabilitiesAndEquity.currentLiabilities[0].amount - priorAp),
    inventoryAndOtherDelta: invOtherCurDelta - (payablesAndOtherLiabDelta - (bs.liabilitiesAndEquity.currentLiabilities[0].amount - priorAp)),
    currentRatio: bs.currentRatio,
    quickRatio: bs.quickRatio,
    dsoDays: snapshot.cashFlowAnalytics.avgDsoDays,
    dpoDays: snapshot.cashFlowAnalytics.avgDpoDays,
    cccDays: snapshot.cashFlowAnalytics.avgCccDays,
    reconciliationDiff: wcDiff,
  };

  // 9. Customer-Level Direct Gross Margin Profitability (disclosing unallocated boundary)
  const catGmByMonth = new Map<string, number>();
  currentRecords.forEach((m) => {
    Object.keys(m.revenueByCategory).forEach((catId) => {
      const r = m.revenueByCategory[catId] || 0;
      const c = m.cogsByCategory[catId] || 0;
      catGmByMonth.set(`${m.monthKey}:${catId}`, r > 0 ? (r - c) / r : 0.4);
    });
  });

  const priorFy: FinancialYearId = filters.financialYear === 'FY2025-26' ? 'FY2024-25' : 'FY2024-25';
  const customerProfitabilityRows: CustomerProfitabilityRow[] = snapshot.customerPerformance
    .map((cp) => {
      const custCurInvs = snapshot.invoices.filter((i) => i.customerId === cp.customerId);
      let directGp = 0;
      let h1Rev = 0;
      let h2Rev = 0;
      custCurInvs.forEach((inv) => {
        const gmRate =
          catGmByMonth.get(`${inv.monthKey}:${inv.categoryId}`) ??
          ((snapshot.categoryContributions.find((c) => c.categoryId === inv.categoryId)?.grossMarginPct || 40) /
            100);
        directGp += Math.round(inv.taxableAmount * gmRate);
        const monthPart = Number(inv.monthKey.split('-')[1] || 4);
        if (monthPart >= 4 && monthPart <= 9) h1Rev += inv.taxableAmount;
        else h2Rev += inv.taxableAmount;
      });
      // Fallback scale if invoice set differs slightly from bookedRevenueExclGst
      const invSum = custCurInvs.reduce((s, i) => s + i.taxableAmount, 0);
      if (invSum > 0 && cp.bookedRevenueExclGst !== invSum) {
        directGp = Math.round((directGp / invSum) * cp.bookedRevenueExclGst);
      }
      const directCogs = Math.max(0, cp.bookedRevenueExclGst - directGp);
      const directGmPct =
        cp.bookedRevenueExclGst > 0 ? (directGp / cp.bookedRevenueExclGst) * 100 : 0;

      const priorFyInvs = allCompanyInvs.filter(
        (i) => i.customerId === cp.customerId && i.financialYear === priorFy && filters.financialYear === 'FY2025-26'
      );
      const priorFyRev = priorFyInvs.reduce((s, i) => s + i.taxableAmount, 0);
      const yoyGrowthPct =
        priorFyRev > 0 ? ((cp.bookedRevenueExclGst - priorFyRev) / priorFyRev) * 100 : null;
      const h1ToH2Pct =
        h1Rev > 0 && h2Rev > 0 ? ((h2Rev - h1Rev) / h1Rev) * 100 : null;

      return {
        customerId: cp.customerId,
        name: cp.name,
        segment: cp.segment,
        owner: cp.owner,
        bookedRevenue: cp.bookedRevenueExclGst,
        directCogs,
        directGrossProfit: directGp,
        directGrossMarginPct: directGmPct,
        outstandingAr: cp.outstandingAr,
        overdueAr: cp.overdueAr,
        maxOverdueDays: cp.maxOverdueDays,
        priorFyRevenue: priorFyRev,
        yoyGrowthPct,
        h1Revenue: h1Rev,
        h2Revenue: h2Rev,
        h1ToH2Pct,
        openPipelineValue: cp.openPipelineValue,
      };
    })
    .sort((a, b) => b.directGrossProfit - a.directGrossProfit);

  // 10. Cross-System TallyPrime x Zoho CRM Intelligent Findings
  const salesOverdueCollisions = snapshot.customerPerformance
    .filter((c) => c.overdueAr > 0 && c.openPipelineValue > 0)
    .map((c) => ({
      customerId: c.customerId,
      customerName: c.name,
      owner: c.owner,
      overdueAr: c.overdueAr,
      maxOverdueDays: c.maxOverdueDays,
      openPipeline: c.openPipelineValue,
      weightedPipeline: c.weightedPipelineValue,
      dealNames: snapshot.deals
        .filter((d) => d.customerId === c.customerId && d.stage !== 'Closed Won' && d.stage !== 'Closed Lost')
        .map((d) => d.dealName),
    }))
    .sort((a, b) => b.openPipeline - a.openPipeline);

  const growthCollectionDivergence = customerProfitabilityRows
    .map((cr) => {
      const del = topDelinquentAccounts.find((d) => d.customerId === cr.customerId);
      const revGrowth = cr.yoyGrowthPct ?? cr.h1ToH2Pct ?? 0;
      return {
        customerId: cr.customerId,
        customerName: cr.name,
        revenueGrowthPct: revGrowth,
        bookedRevenue: cr.bookedRevenue,
        overdueAr: cr.overdueAr,
        maxOverdueDays: cr.maxOverdueDays,
        collectionEfficiencyPct: del?.collectionEfficiencyRatioPct ?? 100,
      };
    })
    .filter((g) => g.revenueGrowthPct > 5 && (g.overdueAr > 0 || g.collectionEfficiencyPct < 75))
    .sort((a, b) => b.overdueAr - a.overdueAr);

  const wonUnbilledDeals = snapshot.deals
    .filter((d) => {
      if (d.stage !== 'Closed Won') return false;
      const hasLinkedInv = allCompanyInvs.some((inv) => inv.linkedDealId === d.dealId);
      return !hasLinkedInv;
    })
    .map((d) => ({
      dealId: d.dealId,
      dealName: d.dealName,
      customerId: d.customerId,
      customerName: d.customerName,
      amount: d.amount,
      closedWonDate: d.closedWonDate,
      owner: d.owner,
    }));

  const ownerArExposure = snapshot.salesOwnerPerformance
    .map((o) => ({
      owner: o.owner,
      closedWonValue: o.closedWonValue,
      openPipelineValue: o.openPipelineValue,
      linkedOverdueAr: o.linkedOverdueAr,
      overdueToWonRatioPct:
        o.closedWonValue > 0 ? (o.linkedOverdueAr / o.closedWonValue) * 100 : 0,
      stalledDealCount: o.stalledDealCount,
    }))
    .filter((o) => o.linkedOverdueAr > 0)
    .sort((a, b) => b.linkedOverdueAr - a.linkedOverdueAr);

  const decliningRevActivePipeline = customerProfitabilityRows
    .filter((cr) => {
      const hasDecline =
        (cr.yoyGrowthPct !== null && cr.yoyGrowthPct < -3) ||
        (cr.h1ToH2Pct !== null && cr.h1ToH2Pct < -5);
      return hasDecline && cr.openPipelineValue > 0;
    })
    .map((cr) => ({
      customerId: cr.customerId,
      customerName: cr.name,
      priorRevenue: cr.priorFyRevenue > 0 ? cr.priorFyRevenue : cr.h1Revenue,
      currentRevenue: cr.priorFyRevenue > 0 ? cr.bookedRevenue : cr.h2Revenue,
      revenueDeltaPct: cr.yoyGrowthPct ?? cr.h1ToH2Pct ?? 0,
      openPipeline: cr.openPipelineValue,
      owner: cr.owner,
    }));

  const directUnlinkedInvs = snapshot.invoices.filter((i) => !i.linkedDealId);
  const linkedInvs = snapshot.invoices.filter((i) => Boolean(i.linkedDealId));
  const avgMonthlyRev =
    currentRecords.length > 0 ? revRow.actual / currentRecords.length : 0;
  const bookedQuarterlyRunRate = Math.round(avgMonthlyRev * 3);

  const dataQualityLimitations: string[] = [
    `${directUnlinkedInvs.length} of ${snapshot.invoices.length} Tally invoices carry no explicit Zoho linkedDealId (isolated as Direct Tally Orders; customer-name fuzzy matching is not used).`,
    `Unallocated corporate overheads (${snapshot.company.shortName}: ledger 6095) are kept at entity level and never arbitrarily split across customers or departments.`,
    filters.financialYear === 'FY2024-25'
      ? 'Prior FY (FY2023-24) is outside the simulated 2-year window; YoY comparisons default to Approved Budget.'
      : 'Customer-level invoice dates concentrate on major B2B dispatches, so customer profitability reflects direct category COGS margins rather than overhead-absorbed net margins.',
  ];

  // Duplicate payment candidate pairs
  const companyPayments = PAYMENTS.filter((p) => p.companyId === companyId);
  const seenPay = new Map<string, typeof companyPayments[0]>();
  const duplicatePaymentPairs: CrossSystemFindings['duplicatePaymentPairs'] = [];
  companyPayments.forEach((p) => {
    const key = `${p.vendorId}-${p.amount}`;
    const prev = seenPay.get(key);
    if (prev) {
      const daysApart = Math.round(
        Math.abs(new Date(p.date).getTime() - new Date(prev.date).getTime()) /
          (1000 * 60 * 60 * 24)
      );
      if (daysApart <= 5) {
        duplicatePaymentPairs.push({
          vendorId: p.vendorId,
          vendorName: p.vendorName,
          firstPaymentId: prev.paymentId,
          secondPaymentId: p.paymentId,
          firstDate: prev.date,
          secondDate: p.date,
          amount: p.amount,
          daysApart,
        });
      }
    } else {
      seenPay.set(key, p);
    }
  });

  // Sales growth vs cash collections correlation (over full FY monthly series for statistical reliability)
  const fyFullRecords = MONTHLY_FINANCIALS.filter(
    (r) => r.companyId === companyId && r.financialYear === filters.financialYear
  ).sort((a, b) => a.monthIndex - b.monthIndex);
  const rSalesCash = pearsonCorrelation(
    fyFullRecords.map((r) => r.totalRevenue),
    fyFullRecords.map((r) => r.cashInflow)
  );
  const strengthLabel =
    Math.abs(rSalesCash) >= 0.7
      ? 'Strong positive co-movement'
      : Math.abs(rSalesCash) >= 0.4
      ? 'Moderate co-movement'
      : 'Weak / lagged co-movement';

  // Touch unused references cleanly so TypeScript doesn't flag
  void customerReceipts;
  void LEDGER_ACCOUNTS;
  void VENDORS;
  void ZOHO_DEALS;

  return {
    revenueDrivers: {
      currentRevenue: revRow.actual,
      previousRevenue: revRow.comparison,
      totalDelta: totalRevDelta,
      deltaPct: revRow.variancePct,
      reconciliationDiff: revDiff,
      contributors: revContributors,
    },
    profitDecomposition,
    expenseAttribution,
    departmentAttribution,
    customerConcentration,
    collectionDelays,
    pipelineBottleneck,
    workingCapitalMovement,
    customerProfitability: {
      rows: customerProfitabilityRows,
      unallocatedOverheadAmount: snapshot.unallocatedCorporateCost,
      unallocatedOverheadNote:
        'Entity-level corporate overheads (6095: Audit, Insurance, Board) are excluded from customer direct gross margin to prevent arbitrary cost distortion.',
    },
    crossSystem: {
      salesOverdueCollisions,
      growthCollectionDivergence,
      wonUnbilledDeals,
      ownerArExposure,
      decliningRevActivePipeline,
      crmVsAccounting: {
        bookedQuarterlyRunRate,
        weightedOpenPipeline: snapshot.weightedOpenPipeline,
        totalOpenPipeline: snapshot.totalOpenPipeline,
        closedWonInZoho: snapshot.closedWonValue,
        explicitlyLinkedInvoicedValue: linkedInvs.reduce((s, i) => s + i.taxableAmount, 0),
        directUnlinkedInvoiceValue: directUnlinkedInvs.reduce(
          (s, i) => s + i.taxableAmount,
          0
        ),
        directUnlinkedInvoiceCount: directUnlinkedInvs.length,
        totalPeriodInvoiceCount: snapshot.invoices.length,
        wonUnbilledValue: wonUnbilledDeals.reduce((s, d) => s + d.amount, 0),
        dataQualityLimitations,
      },
      duplicatePaymentPairs,
      salesCashCorrelation: {
        pearsonR: rSalesCash,
        collectionEfficiencyPct: snapshot.cashFlowAnalytics.avgCollectionEfficiencyPct,
        avgDsoDays: snapshot.cashFlowAnalytics.avgDsoDays,
        monthsCount: fyFullRecords.length,
        strengthLabel,
        causationNote: `Correlation (r = ${rSalesCash}) measures same-month linear co-movement across ${fyFullRecords.length} FY months only; B2B credit terms (${snapshot.cashFlowAnalytics.avgDsoDays}d DSO) shift actual cash receipts 1–2 months behind billing.`,
      },
    },
  };
}
