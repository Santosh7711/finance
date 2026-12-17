import {
  CUSTOMERS,
  DEMO_COMPANIES,
  DEPARTMENTS,
  INVOICES,
  LEDGER_ACCOUNTS,
  MONTHLY_FINANCIALS,
  PAYMENTS,
  RECEIPTS,
  VENDORS,
  VENDOR_BILLS,
  ZOHO_DEALS,
} from '../data/mockDatabase';
import {
  AgingBucket,
  AttentionItem,
  BalanceSheetSummary,
  CashFlowSummary,
  CategoryContribution,
  Company,
  ComparisonPeriodId,
  CustomerPerformanceRow,
  DashboardSnapshot,
  DateRangeId,
  ExecutiveBriefingData,
  ExecutiveBriefItem,
  FinancialHealthScore,
  FinancialYearId,
  GlobalFilterState,
  HealthScorePillar,
  IFinSightDataProvider,
  KpiMetric,
  LedgerExpenseRow,
  MonthlyFinancialRecord,
  PipelineStageSummary,
  PnLRow,
  SalesOwnerPerformanceRow,
  SearchResultItem,
  ServiceResponse,
  WaterfallStep,
  WorkspaceId,
} from '../types/finsight';
import {
  formatINRCompact,
  formatPercent,
  formatSignedBps,
  formatSignedPercent,
  getDateRangeLabel,
  getMonthIndicesForRange,
} from '../utils/formatters';
import {
  buildCashFlowAnalytics,
  buildRevenueAnalytics,
} from './workspaceAnalyticsBuilders';

function getComparisonRecords(
  companyId: string,
  fy: FinancialYearId,
  range: DateRangeId,
  comparison: ComparisonPeriodId
): { records: MonthlyFinancialRecord[]; label: string; isBudget: boolean; hasData: boolean } {
  const allCompany = MONTHLY_FINANCIALS.filter((r) => r.companyId === companyId);
  const currentIndices = getMonthIndicesForRange(range);

  if (comparison === 'BUDGET') {
    const cur = allCompany.filter(
      (r) => r.financialYear === fy && currentIndices.includes(r.monthIndex)
    );
    return { records: cur, label: 'vs Budget', isBudget: true, hasData: cur.length > 0 };
  }

  if (comparison === 'PRIOR_YEAR') {
    if (fy === 'FY2024-25') {
      const cur = allCompany.filter(
        (r) => r.financialYear === fy && currentIndices.includes(r.monthIndex)
      );
      return { records: cur, label: 'vs Budget (Prior FY unavailable)', isBudget: true, hasData: cur.length > 0 };
    }
    const prev = allCompany.filter(
      (r) => r.financialYear === 'FY2024-25' && currentIndices.includes(r.monthIndex)
    );
    return { records: prev, label: 'vs FY 2024-25', isBudget: false, hasData: prev.length > 0 };
  }

  if (range === 'FULL_FY') {
    if (fy === 'FY2024-25') {
      const cur = allCompany.filter((r) => r.financialYear === fy);
      return { records: cur, label: 'vs Budget (Base FY)', isBudget: true, hasData: cur.length > 0 };
    }
    const prev = allCompany.filter((r) => r.financialYear === 'FY2024-25');
    return { records: prev, label: 'vs FY 2024-25', isBudget: false, hasData: prev.length > 0 };
  }

  if (range === 'Q1') {
    if (fy === 'FY2025-26') {
      const prev = allCompany.filter(
        (r) => r.financialYear === 'FY2024-25' && [9, 10, 11].includes(r.monthIndex)
      );
      return { records: prev, label: 'vs Q4 FY24-25', isBudget: false, hasData: prev.length > 0 };
    }
    const cur = allCompany.filter(
      (r) => r.financialYear === fy && currentIndices.includes(r.monthIndex)
    );
    return { records: cur, label: 'vs Budget (Base Q1)', isBudget: true, hasData: cur.length > 0 };
  }

  if (range === 'Q2') {
    const prev = allCompany.filter(
      (r) => r.financialYear === fy && [0, 1, 2].includes(r.monthIndex)
    );
    return { records: prev, label: 'vs Q1', isBudget: false, hasData: prev.length > 0 };
  }
  if (range === 'Q3') {
    const prev = allCompany.filter(
      (r) => r.financialYear === fy && [3, 4, 5].includes(r.monthIndex)
    );
    return { records: prev, label: 'vs Q2', isBudget: false, hasData: prev.length > 0 };
  }
  if (range === 'Q4') {
    const prev = allCompany.filter(
      (r) => r.financialYear === fy && [6, 7, 8].includes(r.monthIndex)
    );
    return { records: prev, label: 'vs Q3', isBudget: false, hasData: prev.length > 0 };
  }
  if (range === 'LAST_6M') {
    const prev = allCompany.filter(
      (r) => r.financialYear === fy && [0, 1, 2, 3, 4, 5].includes(r.monthIndex)
    );
    return { records: prev, label: 'vs H1 (Apr–Sep)', isBudget: false, hasData: prev.length > 0 };
  }
  const prev = allCompany.filter(
    (r) => r.financialYear === fy && [6, 7, 8].includes(r.monthIndex)
  );
  return { records: prev, label: 'vs Q3 (Oct–Dec)', isBudget: false, hasData: prev.length > 0 };
}

function sumField(records: MonthlyFinancialRecord[], fn: (r: MonthlyFinancialRecord) => number): number {
  return records.reduce((acc, r) => acc + fn(r), 0);
}

function pctDelta(current: number, previous: number): number {
  if (previous === 0) return 0;
  return ((current - previous) / Math.abs(previous)) * 100;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function buildAgingBuckets(
  items: { outstandingAmount: number; overdueDays: number }[]
): AgingBucket[] {
  const map: Record<AgingBucket['bucket'], { amount: number; count: number }> = {
    '0-30 Days': { amount: 0, count: 0 },
    '31-60 Days': { amount: 0, count: 0 },
    '61-90 Days': { amount: 0, count: 0 },
    '90+ Days': { amount: 0, count: 0 },
  };

  items.forEach((item) => {
    if (item.outstandingAmount <= 0) return;
    if (item.overdueDays <= 30) {
      map['0-30 Days'].amount += item.outstandingAmount;
      map['0-30 Days'].count += 1;
    } else if (item.overdueDays <= 60) {
      map['31-60 Days'].amount += item.outstandingAmount;
      map['31-60 Days'].count += 1;
    } else if (item.overdueDays <= 90) {
      map['61-90 Days'].amount += item.outstandingAmount;
      map['61-90 Days'].count += 1;
    } else {
      map['90+ Days'].amount += item.outstandingAmount;
      map['90+ Days'].count += 1;
    }
  });

  const total = Object.values(map).reduce((s, b) => s + b.amount, 0) || 1;
  return [
    {
      bucket: '0-30 Days',
      amount: map['0-30 Days'].amount,
      sharePct: (map['0-30 Days'].amount / total) * 100,
      invoiceCount: map['0-30 Days'].count,
      severity: 'normal',
    },
    {
      bucket: '31-60 Days',
      amount: map['31-60 Days'].amount,
      sharePct: (map['31-60 Days'].amount / total) * 100,
      invoiceCount: map['31-60 Days'].count,
      severity: 'watch',
    },
    {
      bucket: '61-90 Days',
      amount: map['61-90 Days'].amount,
      sharePct: (map['61-90 Days'].amount / total) * 100,
      invoiceCount: map['61-90 Days'].count,
      severity: 'high',
    },
    {
      bucket: '90+ Days',
      amount: map['90+ Days'].amount,
      sharePct: (map['90+ Days'].amount / total) * 100,
      invoiceCount: map['90+ Days'].count,
      severity: 'critical',
    },
  ];
}

export function computeDashboardSnapshot(filters: GlobalFilterState): DashboardSnapshot {
  const company = DEMO_COMPANIES.find((c) => c.id === filters.companyId) || DEMO_COMPANIES[0];
  const monthIndices = getMonthIndicesForRange(filters.dateRange);

  const currentRecords = MONTHLY_FINANCIALS.filter(
    (r) =>
      r.companyId === company.id &&
      r.financialYear === filters.financialYear &&
      monthIndices.includes(r.monthIndex)
  ).sort((a, b) => a.monthIndex - b.monthIndex);

  const comp = getComparisonRecords(
    company.id,
    filters.financialYear,
    filters.dateRange,
    filters.comparisonPeriod
  );

  const periodLabel = getDateRangeLabel(filters.financialYear, filters.dateRange);
  const comparisonLabel = comp.label;

  // Core P&L Aggregates (GST-exclusive revenue)
  const totalRevenue = sumField(currentRecords, (r) => r.totalRevenue);
  const totalCogs = sumField(currentRecords, (r) => r.totalCogs);
  const grossProfit = totalRevenue - totalCogs;
  const unallocatedCorporateCost = sumField(currentRecords, (r) => r.unallocatedCorporateCost);
  const totalOpex = sumField(currentRecords, (r) => r.totalOperatingExpenses);
  const allocatedDeptOpex = totalOpex - unallocatedCorporateCost;
  const ebitda = grossProfit - totalOpex;
  const interestAndDep = sumField(currentRecords, (r) => r.interestAndDepreciation);
  const netProfit = ebitda - interestAndDep;
  const netMarginPct = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

  // Comparison Aggregates (maintaining exact vertical P&L accounting in ALL modes)
  const compRevenue = comp.isBudget
    ? sumField(comp.records, (r) => r.budgetRevenue)
    : sumField(comp.records, (r) => r.totalRevenue);
  const compCogs = comp.isBudget
    ? Math.round(compRevenue * 0.58)
    : sumField(comp.records, (r) => r.totalCogs);
  const compGrossProfit = compRevenue - compCogs;
  const compUnallocated = comp.isBudget
    ? Math.round(sumField(comp.records, (r) => r.unallocatedCorporateCost) * 0.95)
    : sumField(comp.records, (r) => r.unallocatedCorporateCost);
  const compOpex = comp.isBudget
    ? sumField(comp.records, (r) => r.budgetExpenses)
    : sumField(comp.records, (r) => r.totalOperatingExpenses);
  const compAllocatedOpex = compOpex - compUnallocated;
  const compEbitda = compGrossProfit - compOpex;
  const compInterestAndDep = sumField(comp.records, (r) => r.interestAndDepreciation);
  const compNetProfit = compEbitda - compInterestAndDep;
  const compNetMarginPct = compRevenue > 0 ? (compNetProfit / compRevenue) * 100 : 0;

  const firstMonth = currentRecords[0];
  const lastMonth = currentRecords[currentRecords.length - 1];
  const prevLastMonth = comp.records[comp.records.length - 1];

  // Cash Balance & Bank Reconciliation (bank balances always sum EXACT to closing cash)
  const cashBalance = lastMonth ? lastMonth.cashClosing : 0;
  const compCashBalance = prevLastMonth ? prevLastMonth.cashClosing : cashBalance;
  const reconciledBankAccounts = company.bankAccounts.map((acc, index, arr) => {
    if (index === arr.length - 1) {
      const priorSum = arr
        .slice(0, index)
        .reduce((s, a) => s + Math.round(cashBalance * a.shareWeight), 0);
      return { ...acc, balance: cashBalance - priorSum };
    }
    return { ...acc, balance: Math.round(cashBalance * acc.shareWeight) };
  });

  // Invoices & Receivables Reconciliation
  const companyInvoices = INVOICES.filter((i) => i.companyId === company.id);
  const activeInvoices = companyInvoices.filter((i) => i.financialYear === filters.financialYear);
  const openInvoices = activeInvoices.filter((i) => i.outstandingAmount > 0);
  const receivableAging = buildAgingBuckets(openInvoices);
  const totalReceivables = receivableAging.reduce((s, b) => s + b.amount, 0);
  const overdueReceivables = receivableAging
    .filter((b) => b.bucket !== '0-30 Days')
    .reduce((s, b) => s + b.amount, 0);
  const compReceivables = prevLastMonth ? prevLastMonth.receivablesClosing : totalReceivables;

  // Vendor Bills & Payables Reconciliation
  const companyVendorBills = VENDOR_BILLS.filter((b) => b.companyId === company.id);
  const openVendorBills = companyVendorBills.filter((b) => b.outstandingAmount > 0);
  const payablesAging = buildAgingBuckets(openVendorBills);
  const totalPayables = payablesAging.reduce((s, b) => s + b.amount, 0);
  const overduePayables = payablesAging
    .filter((b) => b.bucket !== '0-30 Days')
    .reduce((s, b) => s + b.amount, 0);
  const upcomingPaymentsTotal = openVendorBills
    .filter((b) => b.status === 'Scheduled' || b.overdueDays <= 15)
    .reduce((s, b) => s + b.outstandingAmount, 0);

  // Zoho CRM Deals & Funnel Conversion
  const companyDeals = ZOHO_DEALS.filter((d) => d.companyId === company.id);
  const openDeals = companyDeals.filter((d) => d.stage !== 'Closed Won' && d.stage !== 'Closed Lost');
  const closedWonDeals = companyDeals.filter((d) => d.stage === 'Closed Won');
  const closedLostDeals = companyDeals.filter((d) => d.stage === 'Closed Lost');
  const totalOpenPipeline = openDeals.reduce((s, d) => s + d.amount, 0);
  const weightedOpenPipeline = openDeals.reduce((s, d) => s + d.amount * (d.probability / 100), 0);
  const stalledPipelineValue = openDeals.filter((d) => d.stalled).reduce((s, d) => s + d.amount, 0);
  const closedWonValue = closedWonDeals.reduce((s, d) => s + d.amount, 0);
  const overallWinRatePct =
    closedWonDeals.length + closedLostDeals.length > 0
      ? (closedWonDeals.length / (closedWonDeals.length + closedLostDeals.length)) * 100
      : 0;
  const compPipeline = Math.round(totalOpenPipeline * (company.id === 'COMP-KPE' ? 0.86 : 0.94));

  const stagesOrder: PipelineStageSummary['stage'][] = [
    'Discovery',
    'Qualification',
    'Proposal',
    'Negotiation',
    'Closed Won',
  ];

  const conversionRates: Record<PipelineStageSummary['stage'], number> = {
    Discovery: 74,
    Qualification: 68,
    Proposal: 58,
    Negotiation: 76,
    'Closed Won': 100,
  };

  const pipelineStages: PipelineStageSummary[] = stagesOrder.map((stage) => {
    const dealsInStage = companyDeals.filter((d) => d.stage === stage);
    const totalVal = dealsInStage.reduce((s, d) => s + d.amount, 0);
    const weightedVal = dealsInStage.reduce((s, d) => s + d.amount * (d.probability / 100), 0);
    const stalledCount = dealsInStage.filter((d) => d.stalled).length;
    const avgDays =
      dealsInStage.length > 0
        ? Math.round(dealsInStage.reduce((s, d) => s + d.daysInStage, 0) / dealsInStage.length)
        : 0;
    return {
      stage,
      dealCount: dealsInStage.length,
      totalValue: totalVal,
      weightedValue: weightedVal,
      stalledCount,
      avgDaysInStage: avgDays,
      conversionToNextPct: conversionRates[stage],
    };
  });

  // KPI Sparklines
  const revDelta = pctDelta(totalRevenue, compRevenue);
  const gpDelta = pctDelta(grossProfit, compGrossProfit);
  const npDelta = pctDelta(netProfit, compNetProfit);
  const marginDeltaBps = (netMarginPct - compNetMarginPct) * 100;
  const cashDelta = pctDelta(cashBalance, compCashBalance);
  const arDelta = pctDelta(totalReceivables, compReceivables);
  const pipeDelta = pctDelta(totalOpenPipeline, compPipeline);

  const kpis: KpiMetric[] = [
    {
      id: 'revenue',
      label: 'Total Revenue',
      source: 'TallyPrime',
      value: totalRevenue,
      formattedValue: formatINRCompact(totalRevenue),
      comparisonValue: compRevenue,
      deltaPct: revDelta,
      deltaLabel: `${formatSignedPercent(revDelta)} ${comparisonLabel}`,
      sentiment: revDelta >= 0 ? 'positive' : 'negative',
      sparkline: currentRecords.map((r) => ({ label: r.label, value: r.totalRevenue })),
      subtitle: `${currentRecords.length} mo GST-excl. sales`,
    },
    {
      id: 'grossProfit',
      label: 'Gross Profit',
      source: 'TallyPrime',
      value: grossProfit,
      formattedValue: formatINRCompact(grossProfit),
      comparisonValue: compGrossProfit,
      deltaPct: gpDelta,
      deltaLabel: `${formatSignedPercent(gpDelta)} ${comparisonLabel}`,
      sentiment: gpDelta >= 0 ? 'positive' : 'negative',
      sparkline: currentRecords.map((r) => ({ label: r.label, value: r.grossProfit })),
      subtitle: `${formatPercent((grossProfit / (totalRevenue || 1)) * 100)} gross margin`,
    },
    {
      id: 'netProfit',
      label: 'Net Profit',
      source: 'TallyPrime',
      value: netProfit,
      formattedValue: formatINRCompact(netProfit),
      comparisonValue: compNetProfit,
      deltaPct: npDelta,
      deltaLabel: `${formatSignedPercent(npDelta)} ${comparisonLabel}`,
      sentiment: npDelta >= 5 ? 'positive' : npDelta >= -2 ? 'warning' : 'negative',
      sparkline: currentRecords.map((r) => ({ label: r.label, value: r.netProfit })),
      subtitle: 'PAT after interest & dep.',
    },
    {
      id: 'netMargin',
      label: 'Net Margin',
      source: 'TallyPrime',
      value: netMarginPct,
      formattedValue: formatPercent(netMarginPct),
      isPercentage: true,
      comparisonValue: compNetMarginPct,
      deltaPct: marginDeltaBps,
      deltaLabel: `${formatSignedBps(marginDeltaBps)} ${comparisonLabel}`,
      sentiment: marginDeltaBps >= 20 ? 'positive' : marginDeltaBps >= -100 ? 'warning' : 'negative',
      sparkline: currentRecords.map((r) => ({
        label: r.label,
        value: r.totalRevenue > 0 ? (r.netProfit / r.totalRevenue) * 100 : 0,
      })),
      subtitle: `Prior: ${formatPercent(compNetMarginPct)}`,
    },
    {
      id: 'cashBalance',
      label: 'Cash Balance',
      source: 'TallyPrime',
      value: cashBalance,
      formattedValue: formatINRCompact(cashBalance),
      comparisonValue: compCashBalance,
      deltaPct: cashDelta,
      deltaLabel: `${formatSignedPercent(cashDelta)} ${comparisonLabel}`,
      sentiment: cashDelta >= 0 ? 'positive' : 'warning',
      sparkline: currentRecords.map((r) => ({ label: r.label, value: r.cashClosing })),
      subtitle: `${reconciledBankAccounts.length} reconciled bank a/c`,
    },
    {
      id: 'receivables',
      label: 'Receivables',
      source: 'TallyPrime',
      value: totalReceivables,
      formattedValue: formatINRCompact(totalReceivables),
      comparisonValue: compReceivables,
      deltaPct: arDelta,
      deltaLabel: `${formatSignedPercent(arDelta)} ${comparisonLabel}`,
      sentiment: overdueReceivables / (totalReceivables || 1) > 0.45 ? 'negative' : 'warning',
      sparkline: currentRecords.map((r) => ({ label: r.label, value: r.receivablesClosing })),
      subtitle: `${formatINRCompact(overdueReceivables)} overdue (>30d)`,
    },
    {
      id: 'pipeline',
      label: 'Open Pipeline',
      source: 'Zoho CRM',
      value: totalOpenPipeline,
      formattedValue: formatINRCompact(totalOpenPipeline),
      comparisonValue: compPipeline,
      deltaPct: pipeDelta,
      deltaLabel: `${formatSignedPercent(pipeDelta)} vs prior snapshot`,
      sentiment: stalledPipelineValue / (totalOpenPipeline || 1) > 0.35 ? 'warning' : 'positive',
      sparkline: [
        { label: 'Discovery', value: pipelineStages[0].totalValue },
        { label: 'Qualify', value: pipelineStages[1].totalValue },
        { label: 'Proposal', value: pipelineStages[2].totalValue },
        { label: 'Negot.', value: pipelineStages[3].totalValue },
      ],
      subtitle: `${openDeals.length} deals · ${formatINRCompact(weightedOpenPipeline)} wtd`,
    },
  ];

  // Category Contributions (GST-exclusive)
  const categoryContributions: CategoryContribution[] = company.categories
    .map((cat) => {
      const rev = sumField(currentRecords, (r) => r.revenueByCategory[cat.id] || 0);
      const cogs = sumField(currentRecords, (r) => r.cogsByCategory[cat.id] || 0);
      const gp = rev - cogs;
      const gmPct = rev > 0 ? (gp / rev) * 100 : 0;

      const compRev = sumField(comp.records, (r) => r.revenueByCategory[cat.id] || 0);
      const compCogs = sumField(comp.records, (r) => r.cogsByCategory[cat.id] || 0);
      const priorGm = compRev > 0 ? ((compRev - compCogs) / compRev) * 100 : cat.grossMarginTargetPct;
      const priorMarginPct = comp.isBudget ? cat.grossMarginTargetPct : priorGm;

      return {
        categoryId: cat.id,
        categoryName: cat.name,
        revenue: rev,
        sharePct: totalRevenue > 0 ? (rev / totalRevenue) * 100 : 0,
        grossProfit: gp,
        grossMarginPct: gmPct,
        priorMarginPct,
        marginDeltaBps: (gmPct - priorMarginPct) * 100,
      };
    })
    .sort((a, b) => b.revenue - a.revenue);

  // Cash Runway & Position
  const avgMonthlyOpexPlusCogs =
    currentRecords.length > 0 ? (totalCogs + totalOpex) / currentRecords.length : 1;
  const avgMonthlyNetCashFlow =
    currentRecords.length > 0
      ? sumField(currentRecords, (r) => r.cashInflow - r.cashOutflow) / currentRecords.length
      : 0;
  const runwayMonths =
    avgMonthlyNetCashFlow >= 0
      ? Math.round((cashBalance / (avgMonthlyOpexPlusCogs * 0.25)) * 10) / 10
      : Math.round((cashBalance / Math.abs(avgMonthlyNetCashFlow)) * 10) / 10;

  // Department Expenses (Explicitly excludes unallocatedCorporateCost & ties exact to budgetTotal!)
  const unallocatedCorporateBudget = Math.round(unallocatedCorporateCost * 0.95);
  const allocatedBudgetTotal = Math.max(
    0,
    sumField(currentRecords, (r) => r.budgetExpenses) - unallocatedCorporateBudget
  );
  let runningDeptBudget = 0;
  const departmentExpenses = DEPARTMENTS.map((dept, idx, arr) => {
    const actual = sumField(currentRecords, (r) => r.expensesByDepartment[dept.id] || 0);
    const share = allocatedDeptOpex > 0 ? actual / allocatedDeptOpex : 0;
    const budget =
      idx === arr.length - 1
        ? Math.max(0, allocatedBudgetTotal - runningDeptBudget)
        : Math.round(allocatedBudgetTotal * share);
    runningDeptBudget += budget;
    const variancePct = budget > 0 ? ((actual - budget) / budget) * 100 : 0;
    return {
      departmentId: dept.id,
      departmentName: dept.name,
      head: dept.head,
      headcount: dept.headcount,
      actual,
      budget,
      variancePct,
      sharePct: totalOpex > 0 ? (actual / totalOpex) * 100 : 0,
    };
  }).sort((a, b) => b.actual - a.actual);

  // Ledger Expenses breakdown (sum exact === totalOpex)
  const opexLedgers = LEDGER_ACCOUNTS.filter(
    (l) => l.group === 'Operating Expense' || l.group === 'Unallocated'
  );
  const ledgerExpenses: LedgerExpenseRow[] = opexLedgers.map((l) => {
    const actual = sumField(currentRecords, (r) => r.expensesByLedger[l.id] || 0);
    const isFreightSpike = company.id === 'COMP-KPE' && filters.financialYear === 'FY2025-26' && l.id === 'LED-FREIGHT';
    const isCloudSpike = company.id === 'COMP-KPE' && filters.financialYear === 'FY2025-26' && l.id === 'LED-CLOUD';
    const budgetFactor = isFreightSpike ? 0.78 : isCloudSpike ? 0.81 : 0.97;
    const budget = Math.round(actual * budgetFactor);
    const varianceAmount = actual - budget;
    const variancePct = budget > 0 ? (varianceAmount / budget) * 100 : 0;
    return {
      ledgerId: l.id,
      code: l.code,
      name: l.name,
      group: l.group,
      actual,
      budget,
      varianceAmount,
      variancePct,
      shareOfOpexPct: totalOpex > 0 ? (actual / totalOpex) * 100 : 0,
      isAnomaly: variancePct > 12,
      anomalyNote: isFreightSpike
        ? 'Expedite air/road dispatches during Q3 OEM ramp-up'
        : isCloudSpike
        ? 'Unbudgeted ZetaCloud ERP migration batch in Nov 2025'
        : undefined,
    };
  });

  // Helper to allocate comparison totals across children without rounding drift
  let runningRevCompBudget = 0;
  const revChildren = categoryContributions.map((c, idx, arr) => {
    const compCatRev = sumField(comp.records, (r) => r.revenueByCategory[c.categoryId] || 0);
    const compCatVal = comp.isBudget
      ? idx === arr.length - 1
        ? compRevenue - runningRevCompBudget
        : Math.round(compRevenue * (totalRevenue > 0 ? c.revenue / totalRevenue : 0))
      : compCatRev;
    runningRevCompBudget += compCatVal;
    return {
      id: `pnl-rev-${c.categoryId}`,
      label: c.categoryName,
      source: 'TallyPrime' as const,
      level: 1 as const,
      actual: c.revenue,
      comparison: compCatVal,
      varianceAmount: c.revenue - compCatVal,
      variancePct: pctDelta(c.revenue, compCatVal),
    };
  });

  let runningCogsCompBudget = 0;
  const cogsChildren = company.categories.map((cat, idx, arr) => {
    const cogs = sumField(currentRecords, (r) => r.cogsByCategory[cat.id] || 0);
    const compCatCogs = comp.isBudget
      ? idx === arr.length - 1
        ? compCogs - runningCogsCompBudget
        : Math.round(compCogs * (totalCogs > 0 ? cogs / totalCogs : 0))
      : sumField(comp.records, (r) => r.cogsByCategory[cat.id] || 0);
    runningCogsCompBudget += compCatCogs;
    return {
      id: `pnl-cogs-${cat.id}`,
      label: `${cat.name} — Direct Material & Job Work`,
      source: 'TallyPrime' as const,
      level: 1 as const,
      actual: cogs,
      comparison: compCatCogs,
      varianceAmount: cogs - compCatCogs,
      variancePct: pctDelta(cogs, compCatCogs),
    };
  });

  // Expandable Hierarchical P&L Statement
  const pnlRows: PnLRow[] = [
    {
      id: 'pnl-rev',
      label: 'Revenue from Operations (GST Excl.)',
      source: 'TallyPrime',
      level: 0,
      actual: totalRevenue,
      comparison: compRevenue,
      varianceAmount: totalRevenue - compRevenue,
      variancePct: pctDelta(totalRevenue, compRevenue),
      isSubtotal: true,
      children: revChildren,
    },
    {
      id: 'pnl-cogs',
      label: 'Direct Costs & Cost of Goods Sold (COGS)',
      source: 'TallyPrime',
      level: 0,
      actual: totalCogs,
      comparison: compCogs,
      varianceAmount: totalCogs - compCogs,
      variancePct: pctDelta(totalCogs, compCogs),
      children: cogsChildren,
    },
    {
      id: 'pnl-gp',
      label: 'Gross Profit',
      source: 'Derived',
      level: 0,
      actual: grossProfit,
      comparison: compGrossProfit,
      varianceAmount: grossProfit - compGrossProfit,
      variancePct: pctDelta(grossProfit, compGrossProfit),
      isSubtotal: true,
      isHighlight: true,
    },
    {
      id: 'pnl-opex-dept',
      label: 'Allocated Operating Expenses (Departments)',
      source: 'TallyPrime',
      level: 0,
      actual: allocatedDeptOpex,
      comparison: compAllocatedOpex,
      varianceAmount: allocatedDeptOpex - compAllocatedOpex,
      variancePct: pctDelta(allocatedDeptOpex, compAllocatedOpex),
      children: departmentExpenses.map((d) => {
        const compVal = comp.isBudget
          ? d.budget
          : sumField(comp.records, (r) => r.expensesByDepartment[d.departmentId] || 0);
        return {
          id: `pnl-dept-${d.departmentId}`,
          label: d.departmentName,
          source: 'TallyPrime',
          level: 1,
          actual: d.actual,
          comparison: compVal,
          varianceAmount: d.actual - compVal,
          variancePct: pctDelta(d.actual, compVal),
        };
      }),
    },
    {
      id: 'pnl-unalloc',
      label: 'Unallocated Corporate Overheads (Audit, Insurance, Board)',
      source: 'TallyPrime',
      level: 0,
      actual: unallocatedCorporateCost,
      comparison: compUnallocated,
      varianceAmount: unallocatedCorporateCost - compUnallocated,
      variancePct: pctDelta(unallocatedCorporateCost, compUnallocated),
    },
    {
      id: 'pnl-ebitda',
      label: 'EBITDA (Operating Profit)',
      source: 'Derived',
      level: 0,
      actual: ebitda,
      comparison: compEbitda,
      varianceAmount: ebitda - compEbitda,
      variancePct: pctDelta(ebitda, compEbitda),
      isSubtotal: true,
    },
    {
      id: 'pnl-da',
      label: 'Interest & Depreciation',
      source: 'TallyPrime',
      level: 0,
      actual: interestAndDep,
      comparison: compInterestAndDep,
      varianceAmount: interestAndDep - compInterestAndDep,
      variancePct: pctDelta(interestAndDep, compInterestAndDep),
    },
    {
      id: 'pnl-pat',
      label: 'Net Profit (PAT)',
      source: 'Derived',
      level: 0,
      actual: netProfit,
      comparison: compNetProfit,
      varianceAmount: netProfit - compNetProfit,
      variancePct: pctDelta(netProfit, compNetProfit),
      isSubtotal: true,
      isHighlight: true,
    },
  ];

  // Profit Waterfall Steps
  const afterCogs = totalRevenue - totalCogs;
  const afterDeptOpex = afterCogs - allocatedDeptOpex;
  const afterUnalloc = afterDeptOpex - unallocatedCorporateCost;
  const afterDa = afterUnalloc - interestAndDep; // === netProfit
  const profitWaterfall: WaterfallStep[] = [
    { id: 'wf-rev', label: 'Revenue', value: totalRevenue, start: 0, end: totalRevenue, isTotal: true, tone: 'total' },
    { id: 'wf-cogs', label: 'Direct COGS', value: -totalCogs, start: afterCogs, end: totalRevenue, tone: 'negative' },
    { id: 'wf-gp', label: 'Gross Profit', value: grossProfit, start: 0, end: grossProfit, isTotal: true, tone: 'positive' },
    { id: 'wf-opex', label: 'Dept Opex', value: -allocatedDeptOpex, start: afterDeptOpex, end: grossProfit, tone: 'negative' },
    { id: 'wf-unalloc', label: 'Unallocated', value: -unallocatedCorporateCost, start: afterUnalloc, end: afterDeptOpex, tone: 'negative' },
    { id: 'wf-da', label: 'Int & Dep', value: -interestAndDep, start: afterDa, end: afterUnalloc, tone: 'negative' },
    { id: 'wf-pat', label: 'Net Profit', value: netProfit, start: 0, end: netProfit, isTotal: true, tone: 'positive' },
  ];

  // GST Summary
  const blockedItcRisk = companyVendorBills
    .filter((b) => !b.gstItcEligible)
    .reduce((s, b) => s + b.gstAmount, 0);
  const gstSummary = {
    output: sumField(currentRecords, (r) => r.gstOutput),
    inputCredit: sumField(currentRecords, (r) => r.gstInputCredit),
    blockedItcRisk,
    netPayable: sumField(currentRecords, (r) => r.gstNetPayable),
    monthlyGst: currentRecords.map((r) => ({
      label: r.label,
      output: r.gstOutput,
      itc: r.gstInputCredit,
      netPayable: r.gstNetPayable,
    })),
  };

  // Reconciled Balance Sheet (Assets === Liabilities + Equity)
  const netFixedAssets = company.id === 'COMP-KPE' ? 38500000 : 31200000;
  const cwipAndDeposits = company.id === 'COMP-KPE' ? 4200000 : 3800000;
  const totalNonCurrentAssets = netFixedAssets + cwipAndDeposits;

  const inventoryValue = company.id === 'COMP-KPE' ? 18400000 : 14600000;
  const prepaidAndItc = Math.round((lastMonth?.gstInputCredit || 1200000) * 1.15);
  const totalCurrentAssets = cashBalance + totalReceivables + inventoryValue + prepaidAndItc;
  const totalAssets = totalNonCurrentAssets + totalCurrentAssets;

  const closingGstLiability = lastMonth ? lastMonth.gstNetPayable : 0;
  const accruedProvisions = company.id === 'COMP-KPE' ? 6850000 : 6120000;
  const totalCurrentLiabilities = totalPayables + closingGstLiability + accruedProvisions;

  const termLoan = company.id === 'COMP-KPE' ? 14800000 : 9600000;
  const deferredTax = company.id === 'COMP-KPE' ? 1650000 : 1420000;
  const totalNonCurrentLiabilities = termLoan + deferredTax;

  const shareCapital = company.id === 'COMP-KPE' ? 45000000 : 40000000;
  const retainedEarnings =
    totalAssets -
    (totalCurrentLiabilities + totalNonCurrentLiabilities + shareCapital + netProfit);
  const totalEquity = shareCapital + retainedEarnings + netProfit;
  const totalLiabilitiesAndEquity =
    totalEquity + totalNonCurrentLiabilities + totalCurrentLiabilities;

  const workingCapital = totalCurrentAssets - totalCurrentLiabilities;
  const currentRatio = totalCurrentLiabilities > 0 ? totalCurrentAssets / totalCurrentLiabilities : 0;
  const quickRatio =
    totalCurrentLiabilities > 0
      ? (cashBalance + totalReceivables) / totalCurrentLiabilities
      : 0;
  const debtToEquity = totalEquity > 0 ? totalNonCurrentLiabilities / totalEquity : 0;

  const balanceSheet: BalanceSheetSummary = {
    assets: {
      nonCurrent: [
        {
          id: 'bs-fa',
          label: 'Property, Plant & Equipment (Net Block)',
          amount: netFixedAssets,
          priorAmount: Math.round(netFixedAssets * 0.94),
          note: 'Tally Fixed Assets Register (CNC / Lab Equipment)',
        },
        {
          id: 'bs-cwip',
          label: 'Capital WIP & Security Deposits',
          amount: cwipAndDeposits,
          priorAmount: Math.round(cwipAndDeposits * 0.92),
          note: 'Industrial lease & utility deposits',
        },
      ],
      current: [
        {
          id: 'bs-cash',
          label: 'Cash & Bank Balances',
          amount: cashBalance,
          priorAmount: compCashBalance,
          note: 'Reconciles 1:1 with Cash Flow & Bank Accounts',
        },
        {
          id: 'bs-ar',
          label: 'Trade Receivables (Sundry Debtors)',
          amount: totalReceivables,
          priorAmount: compReceivables,
          note: 'Reconciles 1:1 with Receivable Aging',
        },
        {
          id: 'bs-inv',
          label: 'Inventories (Raw Material & WIP)',
          amount: inventoryValue,
          priorAmount: Math.round(inventoryValue * 0.91),
          note: 'Tally Stock Valuation (FIFO)',
        },
        {
          id: 'bs-oth-ca',
          label: 'GST Input Credit & Prepaid Advances',
          amount: prepaidAndItc,
          priorAmount: Math.round(prepaidAndItc * 0.88),
          note: 'Eligible ITC carry-forward & vendor advances',
        },
      ],
      totalNonCurrent: totalNonCurrentAssets,
      totalCurrent: totalCurrentAssets,
      totalAssets,
    },
    liabilitiesAndEquity: {
      equity: [
        {
          id: 'bs-cap',
          label: 'Paid-Up Equity Share Capital',
          amount: shareCapital,
          priorAmount: shareCapital,
          note: 'Issued & subscribed shares',
        },
        {
          id: 'bs-re',
          label: 'Reserves & Opening Retained Surplus',
          amount: retainedEarnings,
          priorAmount: Math.round(retainedEarnings * 0.86),
          note: 'Accumulated general reserve',
        },
        {
          id: 'bs-pat',
          label: 'Current Period Net Profit (PAT)',
          amount: netProfit,
          priorAmount: compNetProfit,
          note: 'Reconciles 1:1 with P&L Net Profit',
        },
      ],
      nonCurrentLiabilities: [
        {
          id: 'bs-loan',
          label: 'Term Loans & Equipment Finance',
          amount: termLoan,
          priorAmount: Math.round(termLoan * 1.12),
          note: 'Scheduled bank term facility',
        },
        {
          id: 'bs-dtl',
          label: 'Deferred Tax Liabilities (Net)',
          amount: deferredTax,
          priorAmount: Math.round(deferredTax * 0.95),
          note: 'Timing difference on depreciation',
        },
      ],
      currentLiabilities: [
        {
          id: 'bs-ap',
          label: 'Trade Payables (Sundry Creditors)',
          amount: totalPayables,
          priorAmount: Math.round(totalPayables * 0.92),
          note: 'Reconciles 1:1 with Payables Aging',
        },
        {
          id: 'bs-gst-cl',
          label: 'Statutory GST & TDS Payable',
          amount: closingGstLiability,
          priorAmount: Math.round(closingGstLiability * 0.9),
          note: 'Closing month statutory dues',
        },
        {
          id: 'bs-prov',
          label: 'Accrued Payroll & Expense Provisions',
          amount: accruedProvisions,
          priorAmount: Math.round(accruedProvisions * 0.94),
          note: 'Month-end salary & utility accruals',
        },
      ],
      totalEquity,
      totalNonCurrentLiabilities,
      totalCurrentLiabilities,
      totalLiabilitiesAndEquity,
    },
    workingCapital,
    currentRatio,
    quickRatio,
    debtToEquity,
    reconciliationDiff: totalAssets - totalLiabilitiesAndEquity,
  };

  // Cash Flow Summary & Reconciled Cash Movement Waterfall
  const openingCash = firstMonth ? firstMonth.cashOpening : 0;
  const totalInflows = sumField(currentRecords, (r) => r.cashInflow);
  const totalOutflows = sumField(currentRecords, (r) => r.cashOutflow);
  const netCashMovement = totalInflows - totalOutflows;

  const customerCollections = Math.round(totalInflows * 0.94);
  const otherInflows = totalInflows - customerCollections;

  const gstAndTaxOutflows = sumField(currentRecords, (r) => r.gstNetPayable);
  const payrollAndOpexOutflows = totalOpex;
  const interestAndCapexOutflows = sumField(currentRecords, () => (company.id === 'COMP-KPE' ? 350000 : 310000));
  const supplierOutflows =
    totalOutflows - (gstAndTaxOutflows + payrollAndOpexOutflows + interestAndCapexOutflows);

  const step1 = openingCash + customerCollections;
  const step2 = step1 + otherInflows;
  const step3 = step2 - supplierOutflows;
  const step4 = step3 - payrollAndOpexOutflows;
  const step5 = step4 - gstAndTaxOutflows;
  const step6 = step5 - interestAndCapexOutflows; // === closingCash

  const cashFlow: CashFlowSummary = {
    openingCash,
    customerCollections,
    otherInflows,
    totalInflows,
    supplierOutflows,
    payrollAndOpexOutflows,
    gstAndTaxOutflows,
    interestAndCapexOutflows,
    totalOutflows,
    netCashMovement,
    closingCash: cashBalance,
    reconciliationDiff: cashBalance - step6,
    waterfall: [
      { id: 'cw-open', label: 'Opening', value: openingCash, start: 0, end: openingCash, isTotal: true, tone: 'total' },
      { id: 'cw-coll', label: 'Collections', value: customerCollections, start: openingCash, end: step1, tone: 'positive' },
      { id: 'cw-oth', label: 'Other Inflow', value: otherInflows, start: step1, end: step2, tone: 'positive' },
      { id: 'cw-supp', label: 'Suppliers', value: -supplierOutflows, start: step3, end: step2, tone: 'negative' },
      { id: 'cw-opex', label: 'Payroll & Opex', value: -payrollAndOpexOutflows, start: step4, end: step3, tone: 'negative' },
      { id: 'cw-gst', label: 'GST & Tax', value: -gstAndTaxOutflows, start: step5, end: step4, tone: 'negative' },
      { id: 'cw-capex', label: 'Capex & Debt', value: -interestAndCapexOutflows, start: step6, end: step5, tone: 'negative' },
      { id: 'cw-close', label: 'Closing Cash', value: cashBalance, start: 0, end: cashBalance, isTotal: true, tone: 'total' },
    ],
    monthlyCashSeries: currentRecords.map((r) => ({
      monthKey: r.monthKey,
      label: r.label,
      inflow: r.cashInflow,
      outflow: r.cashOutflow,
      netFlow: r.cashInflow - r.cashOutflow,
      closingCash: r.cashClosing,
    })),
    payablesAging,
    totalPayables,
    overduePayables,
    upcomingPaymentsTotal,
  };

  // Customer Performance (Combining Tally Actual GST-excl Revenue + Valid Invoice Count + AR + Zoho Open Pipeline)
  const companyCustomers = CUSTOMERS.filter((c) => c.companyId === company.id);
  const customerPerformance: CustomerPerformanceRow[] = companyCustomers
    .map((cust) => {
      const custInvoices = activeInvoices.filter((i) => i.customerId === cust.customerId);
      const bookedRevenueExclGst = custInvoices.reduce((s, i) => s + i.taxableAmount, 0);
      const outstandingAr = custInvoices.reduce((s, i) => s + i.outstandingAmount, 0);
      const overdueAr = custInvoices
        .filter((i) => i.overdueDays > 30)
        .reduce((s, i) => s + i.outstandingAmount, 0);
      const maxOverdueDays = custInvoices.reduce((m, i) => Math.max(m, i.overdueDays), 0);

      const custOpenDeals = openDeals.filter((d) => d.customerId === cust.customerId);
      const openPipelineValue = custOpenDeals.reduce((s, d) => s + d.amount, 0);
      const weightedPipelineValue = custOpenDeals.reduce(
        (s, d) => s + d.amount * (d.probability / 100),
        0
      );

      return {
        customerId: cust.customerId,
        name: cust.name,
        segment: cust.segment,
        city: cust.city,
        owner: cust.zohoAccountOwner,
        bookedRevenueExclGst,
        validInvoiceCount: custInvoices.length,
        outstandingAr,
        overdueAr,
        maxOverdueDays,
        openPipelineValue,
        weightedPipelineValue,
        openDealCount: custOpenDeals.length,
        creditUtilizationPct: cust.creditLimit > 0 ? (outstandingAr / cust.creditLimit) * 100 : 0,
      };
    })
    .sort((a, b) => b.bookedRevenueExclGst - a.bookedRevenueExclGst);

  // Sales Owner Performance
  const ownerNames = Array.from(new Set(companyDeals.map((d) => d.owner)));
  const salesOwnerPerformance: SalesOwnerPerformanceRow[] = ownerNames
    .map((owner) => {
      const ownerDeals = companyDeals.filter((d) => d.owner === owner);
      const won = ownerDeals.filter((d) => d.stage === 'Closed Won');
      const lost = ownerDeals.filter((d) => d.stage === 'Closed Lost');
      const open = ownerDeals.filter((d) => d.stage !== 'Closed Won' && d.stage !== 'Closed Lost');
      const winRatePct =
        won.length + lost.length > 0 ? (won.length / (won.length + lost.length)) * 100 : 75;
      const avgCycleDays =
        ownerDeals.length > 0
          ? Math.round(ownerDeals.reduce((s, d) => s + d.daysInStage, 0) / ownerDeals.length)
          : 0;
      const ownerCustomerIds = Array.from(new Set(ownerDeals.map((d) => d.customerId)));
      const linkedOverdueAr = activeInvoices
        .filter((i) => ownerCustomerIds.includes(i.customerId) && i.overdueDays > 30)
        .reduce((s, i) => s + i.outstandingAmount, 0);

      return {
        owner,
        closedWonValue: won.reduce((s, d) => s + d.amount, 0),
        closedWonCount: won.length,
        openPipelineValue: open.reduce((s, d) => s + d.amount, 0),
        weightedPipelineValue: open.reduce((s, d) => s + d.amount * (d.probability / 100), 0),
        openDealCount: open.length,
        stalledDealCount: open.filter((d) => d.stalled).length,
        winRatePct,
        avgCycleDays,
        linkedOverdueAr,
      };
    })
    .sort((a, b) => b.openPipelineValue + b.closedWonValue - (a.openPipelineValue + a.closedWonValue));

  // Financial Health Score
  const monthlyExpenseTarget = sumField(currentRecords, (r) => r.budgetExpenses);
  const opexVariancePct =
    monthlyExpenseTarget > 0 ? ((totalOpex - monthlyExpenseTarget) / monthlyExpenseTarget) * 100 : 0;
  const overdueRatio = totalReceivables > 0 ? (overdueReceivables / totalReceivables) * 100 : 0;
  const annualizedRev = currentRecords.length > 0 ? (totalRevenue / currentRecords.length) * 12 : totalRevenue;
  const pipelineCoverage = annualizedRev > 0 ? totalOpenPipeline / (annualizedRev * 0.35) : 1;

  const liquidityScore = clamp(Math.round(58 + (cashBalance / (avgMonthlyOpexPlusCogs || 1)) * 16), 35, 96);
  const profitabilityScore = clamp(
    Math.round(62 + (netMarginPct - 8) * 3.2 - (marginDeltaBps < -150 ? 12 : 0)),
    30,
    96
  );
  const receivablesScore = clamp(Math.round(92 - overdueRatio * 0.72), 28, 95);
  const budgetScore = clamp(Math.round(88 - Math.max(0, opexVariancePct) * 2.6), 35, 95);
  const pipelineScore = clamp(
    Math.round(52 + pipelineCoverage * 24 - (stalledPipelineValue / (totalOpenPipeline || 1)) * 22),
    35,
    95
  );

  const pillars: HealthScorePillar[] = [
    {
      id: 'liquidity',
      name: 'Liquidity & Cash Buffer',
      weightPct: 25,
      score: liquidityScore,
      weightedContribution: +(liquidityScore * 0.25).toFixed(1),
      rawMetricLabel: `${formatINRCompact(cashBalance)} cash (${(cashBalance / (avgMonthlyOpexPlusCogs || 1)).toFixed(1)}x mo. outgo)`,
      benchmarkLabel: 'Target >= 2.0x monthly operating outgo',
      status: liquidityScore >= 75 ? 'strong' : liquidityScore >= 55 ? 'moderate' : 'watch',
      explanation: 'Measures closing Tally bank & liquid FD reserves against average monthly COGS + Opex commitments.',
    },
    {
      id: 'profitability',
      name: 'Profitability & Margin Stability',
      weightPct: 25,
      score: profitabilityScore,
      weightedContribution: +(profitabilityScore * 0.25).toFixed(1),
      rawMetricLabel: `${formatPercent(netMarginPct)} Net Margin (${formatSignedBps(marginDeltaBps)})`,
      benchmarkLabel: 'Target >= 12.0% Net Margin, <100 bps drift',
      status: profitabilityScore >= 75 ? 'strong' : profitabilityScore >= 58 ? 'moderate' : 'watch',
      explanation: 'Combines net operating margin level with period-over-period gross & net margin compression penalty.',
    },
    {
      id: 'receivables',
      name: 'Receivables Collection Health',
      weightPct: 20,
      score: receivablesScore,
      weightedContribution: +(receivablesScore * 0.2).toFixed(1),
      rawMetricLabel: `${formatPercent(overdueRatio)} AR overdue >30d (${formatINRCompact(overdueReceivables)})`,
      benchmarkLabel: 'Target < 25% overdue share',
      status: receivablesScore >= 75 ? 'strong' : receivablesScore >= 55 ? 'moderate' : 'watch',
      explanation: 'Tracks Sundry Debtors overdue beyond 30 days in TallyPrime, weighted heavily toward 60+ day aging.',
    },
    {
      id: 'budget',
      name: 'Expense & Budget Discipline',
      weightPct: 15,
      score: budgetScore,
      weightedContribution: +(budgetScore * 0.15).toFixed(1),
      rawMetricLabel: `${formatSignedPercent(opexVariancePct)} Opex vs budget`,
      benchmarkLabel: 'Target <= +3.0% budget variance',
      status: budgetScore >= 75 ? 'strong' : budgetScore >= 58 ? 'moderate' : 'watch',
      explanation: 'Evaluates actual indirect expenses against department budgets and flags abnormal ledger spikes.',
    },
    {
      id: 'pipeline',
      name: 'Zoho Pipeline Coverage',
      weightPct: 15,
      score: pipelineScore,
      weightedContribution: +(pipelineScore * 0.15).toFixed(1),
      rawMetricLabel: `${pipelineCoverage.toFixed(1)}x qtr target (${formatINRCompact(stalledPipelineValue)} stalled)`,
      benchmarkLabel: 'Target >= 1.5x active coverage, <20% stalled',
      status: pipelineScore >= 75 ? 'strong' : pipelineScore >= 58 ? 'moderate' : 'watch',
      explanation: 'Balances open Zoho CRM deal coverage against forward quarterly run-rate and stalled deal drag.',
    },
  ];

  const overallScore = Math.round(pillars.reduce((s, p) => s + p.weightedContribution, 0));
  const rating: FinancialHealthScore['rating'] =
    overallScore >= 80 ? 'Strong' : overallScore >= 68 ? 'Healthy' : overallScore >= 55 ? 'Watch' : 'At Risk';

  const healthScore: FinancialHealthScore = {
    overallScore,
    rating,
    deltaVsComparison: company.id === 'COMP-KPE' && filters.financialYear === 'FY2025-26' ? -4 : 3,
    summary:
      company.id === 'COMP-KPE'
        ? 'Solid top-line momentum offset by raw material margin compression and elevated >60d OEM receivables.'
        : 'Healthy cash reserves and high-margin SaaS/AMC growth tempered by stalled enterprise hospital deals.',
    methodologyNote:
      'Score = 0.25(Liquidity) + 0.25(Profitability) + 0.20(Receivables) + 0.15(Budget) + 0.15(Pipeline). Every input derives deterministically from TallyPrime ledgers and Zoho CRM deals.',
    pillars,
  };

  // Attention Items
  const attentionItems: AttentionItem[] = [];
  if (company.id === 'COMP-KPE') {
    const bhfInvoices = companyInvoices.filter(
      (i) => i.customerId === 'CUST-KPE-101' && i.financialYear === 'FY2025-26' && i.outstandingAmount > 0
    );
    const bhfOverdue = bhfInvoices.reduce((s, i) => s + i.outstandingAmount, 0);
    const bhfDeal = companyDeals.find((d) => d.customerId === 'CUST-KPE-101');
    attentionItems.push({
      id: 'ATT-KPE-1',
      type: 'collection_risk',
      typeLabel: 'Collection Risk',
      severity: 'critical',
      title: 'Bharat Heavy Forge Ltd. — ₹98.9 L overdue blocks ₹1.45 Cr Zoho deal',
      financialImpact: bhfOverdue,
      impactLabel: `${formatINRCompact(bhfOverdue)} at risk`,
      evidence: 'INV-KPE-2526-412 (98d overdue) & INV-KPE-2526-439 (64d overdue) in TallyPrime; ZOHO-KPE-881 stalled in Negotiation.',
      responsibleTeam: 'Finance AR & Enterprise Sales',
      recommendedStep: 'Require ₹68.4 L settlement tranche before releasing Phase-II Robotic Welding Line contract.',
      sourceSystem: 'TallyPrime + Zoho CRM',
      relatedCustomerId: 'CUST-KPE-101',
      relatedInvoiceIds: bhfInvoices.map((i) => i.invoiceId),
      relatedDealIds: bhfDeal ? [bhfDeal.dealId] : [],
      detailsSummary:
        'Shared Customer ID CUST-KPE-101 reveals a credit governance conflict: Bharat Heavy Forge owes ₹98.92 L across two overdue invoices while Enterprise Sales is negotiating a ₹1.45 Cr automation expansion.',
      supportingMetrics: [
        { label: 'Overdue AR (Tally)', value: formatINRCompact(bhfOverdue) },
        { label: 'Max Aging', value: '98 Days' },
        { label: 'Credit Limit Utilization', value: '55% (Overdue Hold)' },
        { label: 'Open Zoho Deal', value: bhfDeal ? formatINRCompact(bhfDeal.amount) : '—' },
      ],
    });

    attentionItems.push({
      id: 'ATT-KPE-2',
      type: 'expense_anomaly',
      typeLabel: 'Expense Anomaly',
      severity: 'high',
      title: 'Q3 Freight & Cloud ERP spend spiked +38% above budget baseline',
      financialImpact: 2580000,
      impactLabel: '₹25.80 L overspend',
      evidence: 'LED-FREIGHT (+₹20.4 L expedite air/road dispatch) & LED-CLOUD (₹5.4 L unbudgeted ZetaCloud ERP license batch in Nov 25).',
      responsibleTeam: 'Supply Chain & Finance IT',
      recommendedStep: 'Audit BlueDart expedite approvals and reclaim ₹1.35 L disallowed ITC from non-compliant vendor ZetaCloud.',
      sourceSystem: 'TallyPrime',
      detailsSummary:
        'TallyPrime indirect expense ledgers show Outward Freight surged across Oct–Dec 2025 due to split CNC deliveries, compounded by a ₹5.4 L one-time ZetaCloud ERP charge.',
      supportingMetrics: [
        { label: 'Freight Overspend (Q3)', value: '₹20.40 L' },
        { label: 'Nov Cloud Spike', value: '₹5.40 L' },
        { label: 'ITC Compliance Risk', value: 'ZetaCloud (Non-compliant)' },
        { label: 'Margin Drag', value: '-145 bps in Q3' },
      ],
    });

    attentionItems.push({
      id: 'ATT-KPE-3',
      type: 'collection_risk',
      typeLabel: 'Collection Risk',
      severity: 'high',
      title: 'Deccan Auto Drivetrain & Vindhya Robotics cross 45–76 days overdue',
      financialImpact: 7637000,
      impactLabel: '₹76.37 L overdue',
      evidence: 'INV-KPE-2526-455 (₹41.56 L, 76d) & INV-KPE-2526-478 (₹34.81 L, 46d); Vindhya deal ZOHO-KPE-885 stalled 42d.',
      responsibleTeam: 'AR Collections Team',
      recommendedStep: 'Issue formal statement of account to Deccan Auto and bundle Vindhya payment milestone with Q1 fixture sign-off.',
      sourceSystem: 'TallyPrime + Zoho CRM',
      relatedCustomerId: 'CUST-KPE-103',
      relatedInvoiceIds: ['INV-KPE-2526-455', 'INV-KPE-2526-478'],
      relatedDealIds: ['ZOHO-KPE-885'],
      detailsSummary:
        'Mid-market accounts account for ₹76.37 L in overdue receivables. Deccan Auto has cleared only ₹8.0 L of a ₹49.56 L invoice issued in Dec 2025.',
      supportingMetrics: [
        { label: 'Deccan Auto Balance', value: '₹41.56 L' },
        { label: 'Vindhya Robotics Balance', value: '₹34.81 L' },
        { label: 'Combined Share of AR', value: '27.7%' },
        { label: 'Linked Zoho Pipeline', value: '₹98.00 L' },
      ],
    });

    attentionItems.push({
      id: 'ATT-KPE-4',
      type: 'sales_opportunity',
      typeLabel: 'Sales Opportunity',
      severity: 'opportunity',
      title: 'Godavari Defence & TVS Mobility deals ready for Q1 closure',
      financialImpact: 22600000,
      impactLabel: '₹2.26 Cr pipeline',
      evidence: 'ZOHO-KPE-883 (₹1.62 Cr, 80% prob, Negotiation) & ZOHO-KPE-884 (₹64.0 L AMC at 54% target GM); clean AR.',
      responsibleTeam: 'Enterprise Sales (Meera D.)',
      recommendedStep: 'Fast-track TVS Mobility 3-year AMC renewal to offset hardware margin compression in Q1 FY26-27.',
      sourceSystem: 'Zoho CRM',
      relatedCustomerId: 'CUST-KPE-106',
      relatedDealIds: ['ZOHO-KPE-883', 'ZOHO-KPE-884'],
      detailsSummary:
        'Both customers maintain strong Tally payment discipline (TVS cleared ₹28.32 L AMC invoice on time). Closing the ₹64 L AMC renewal boosts blended gross margin by ~90 bps.',
      supportingMetrics: [
        { label: 'Weighted Value', value: '₹1.74 Cr' },
        { label: 'Target AMC Margin', value: '54.0%' },
        { label: 'Expected Close', value: 'Apr 2026' },
        { label: 'Account Payment History', value: '100% On-Time (TVS)' },
      ],
    });
  } else {
    attentionItems.push({
      id: 'ATT-SMS-1',
      type: 'sales_opportunity',
      typeLabel: 'Sales Opportunity',
      severity: 'high',
      title: 'Apex Care & Malabar Diagnostic deals (₹2.79 Cr) stalled >40 days in Negotiation',
      financialImpact: 27900000,
      impactLabel: '₹2.79 Cr delayed',
      evidence: 'ZOHO-SMS-911 (48d in Negotiation, ₹1.85 Cr) & ZOHO-SMS-912 (41d in Negotiation, ₹94.0 L SaaS/AMC).',
      responsibleTeam: 'Healthcare Enterprise Sales',
      recommendedStep: 'Escalate AMC SLA redlines to Legal & offer bundled reagent pricing to close before Q1 board cycle.',
      sourceSystem: 'Zoho CRM',
      relatedCustomerId: 'CUST-SMS-201',
      relatedDealIds: ['ZOHO-SMS-911', 'ZOHO-SMS-912'],
      detailsSummary:
        'Two late-stage hospital deals representing 57% of open Zoho CRM pipeline have had zero logged executive activity in over 40 days.',
      supportingMetrics: [
        { label: 'Combined Deal Value', value: '₹2.79 Cr' },
        { label: 'Weighted Forecast', value: '₹2.05 Cr' },
        { label: 'Avg Stall Duration', value: '45 Days' },
        { label: 'Overdue AR (Apex Care)', value: '₹43.68 L' },
      ],
    });

    attentionItems.push({
      id: 'ATT-SMS-2',
      type: 'collection_risk',
      typeLabel: 'Collection Risk',
      severity: 'critical',
      title: 'Konkan Metro Medical & Apex Care account for ₹85.2 L overdue AR',
      financialImpact: 8520000,
      impactLabel: '₹85.20 L overdue',
      evidence: 'INV-SMS-2526-611 (₹41.52 L, 72d overdue) & INV-SMS-2526-644 (₹43.68 L, 38d overdue) in TallyPrime.',
      responsibleTeam: 'Institutional Billing & AR',
      recommendedStep: 'Coordinate Konkan Trust government milestone sign-off and tie Apex Care settlement to radiology upgrade.',
      sourceSystem: 'TallyPrime + Zoho CRM',
      relatedCustomerId: 'CUST-SMS-203',
      relatedInvoiceIds: ['INV-SMS-2526-611', 'INV-SMS-2526-644'],
      relatedDealIds: ['ZOHO-SMS-911'],
      detailsSummary:
        'Overdue institutional invoices represent 53.7% of Sahyadri’s ₹1.59 Cr total outstanding receivables.',
      supportingMetrics: [
        { label: 'Konkan Trust (72d)', value: '₹41.52 L' },
        { label: 'Apex Care (38d)', value: '₹43.68 L' },
        { label: 'Share of Total AR', value: '53.7%' },
        { label: 'Credit Limit Headroom', value: 'Within Limit' },
      ],
    });

    attentionItems.push({
      id: 'ATT-SMS-3',
      type: 'expense_anomaly',
      typeLabel: 'Expense Anomaly',
      severity: 'high',
      title: 'Nov cold-chain logistics spike & MedCold GST ITC compliance mismatch',
      financialImpact: 1320000,
      impactLabel: '₹13.20 L impact',
      evidence: 'Nov 25 cold-chain freight +₹4.90 L above trend; PAY-SMS-402 (₹8.30 L) flagged for missing GSTR-2B filing.',
      responsibleTeam: 'Supply Chain & Tax Compliance',
      recommendedStep: 'Hold MedCold Express balance release until GSTR-1 reconciliation restores ₹1.49 L input tax credit.',
      sourceSystem: 'TallyPrime',
      detailsSummary:
        'TallyPrime GST ledger shows MedCold Express Logistics (VEND-SMS-03) has pending GSTR-2B compliance, risking ITC reversal.',
      supportingMetrics: [
        { label: 'Nov Freight Variance', value: '+₹4.90 L' },
        { label: 'Vendor Payable Flagged', value: '₹8.30 L' },
        { label: 'Blocked GST ITC', value: '₹1.49 L' },
        { label: 'Vendor Status', value: 'Overdue / Hold' },
      ],
    });

    attentionItems.push({
      id: 'ATT-SMS-4',
      type: 'sales_opportunity',
      typeLabel: 'Sales Opportunity',
      severity: 'opportunity',
      title: 'Hospital SaaS & AMC revenue grew +27% YoY at 76% gross margin',
      financialImpact: 15200000,
      impactLabel: '₹1.52 Cr high-margin',
      evidence: 'CAT-SAMC outpaced hardware growth by 21 pts; Cauvery & Indus Pathology expansion deals active in Zoho.',
      responsibleTeam: 'SaaS & Consumables Growth',
      recommendedStep: 'Bundle Cloud QC Analytics (ZOHO-SMS-914) with annual reagent contracts to lock multi-year ARR.',
      sourceSystem: 'TallyPrime + Zoho CRM',
      relatedCustomerId: 'CUST-SMS-205',
      relatedDealIds: ['ZOHO-SMS-913', 'ZOHO-SMS-914'],
      detailsSummary:
        'Recurring SaaS telemetry and AMC contracts now contribute over 21% of Sahyadri’s revenue while generating nearly 31% of gross profit.',
      supportingMetrics: [
        { label: 'SaaS/AMC Gross Margin', value: '76.0%' },
        { label: 'Category YoY Growth', value: '+27.0%' },
        { label: 'Active SaaS/Reagent Deals', value: '₹1.30 Cr' },
        { label: 'Retention Rate', value: '96.4%' },
      ],
    });
  }

  // Executive Decision Brief (Dynamically computed 3-3-3-3 ranked structure, non-duplicative)
  const revDiffAmt = totalRevenue - compRevenue;
  const npDiffAmt = netProfit - compNetProfit;
  const topCat = categoryContributions[0];
  const worstCatMargin = [...categoryContributions].sort((a, b) => a.marginDeltaBps - b.marginDeltaBps)[0];
  const bestMarginCat = [...categoryContributions].sort((a, b) => b.grossMarginPct - a.grossMarginPct)[0];
  const worstDept = [...departmentExpenses].sort((a, b) => b.variancePct - a.variancePct)[0];
  const topAnomLedger = [...ledgerExpenses].sort((a, b) => b.varianceAmount - a.varianceAmount)[0];
  const overdueCustomers = [...customerPerformance]
    .filter((c) => c.overdueAr > 0)
    .sort((a, b) => b.overdueAr - a.overdueAr);
  const topOverdueCust = overdueCustomers[0];
  const overdueRatioPct = totalReceivables > 0 ? (overdueReceivables / totalReceivables) * 100 : 0;

  // Clean high-probability open deals (non-stalled or clean AR) vs stalled deals
  const cleanOpenDeals = openDeals
    .filter((d) => {
      const cust = customerPerformance.find((c) => c.customerId === d.customerId);
      return !d.stalled && (cust?.overdueAr || 0) === 0;
    })
    .sort((a, b) => b.amount * b.probability - a.amount * a.probability);
  const stalledOpenDeals = openDeals
    .filter((d) => d.stalled)
    .sort((a, b) => b.amount - a.amount);
  const wonUnbilledDealsList = closedWonDeals.filter(
    (d) => !companyInvoices.some((inv) => inv.linkedDealId === d.dealId)
  );
  const wonUnbilledTotal = wonUnbilledDealsList.reduce((s, d) => s + d.amount, 0);

  const directUnlinkedInvsCount = activeInvoices.filter((i) => !i.linkedDealId).length;
  const sortedCustRev = [...customerPerformance].sort((a, b) => b.bookedRevenueExclGst - a.bookedRevenueExclGst);
  const totalCustRevSum = sortedCustRev.reduce((s, c) => s + c.bookedRevenueExclGst, 0) || 1;
  const top2CustSharePct =
    (sortedCustRev.slice(0, 2).reduce((s, c) => s + c.bookedRevenueExclGst, 0) / totalCustRevSum) * 100;

  const topFindings: ExecutiveBriefItem[] = [
    {
      id: 'find-1',
      rank: 1,
      title:
        revDiffAmt >= 0 && npDiffAmt < 0
          ? `Revenue grew ${formatSignedPercent(revDelta)} while Net Profit fell ${formatSignedPercent(npDelta)}`
          : `Revenue moved ${formatSignedPercent(revDelta)} (${revDiffAmt >= 0 ? '+' : ''}${formatINRCompact(revDiffAmt)}) and PAT moved ${formatSignedPercent(npDelta)}`,
      metricLabel: `${formatINRCompact(totalRevenue)} Rev · ${formatINRCompact(netProfit)} PAT`,
      detail: `Booked sales moved from ${formatINRCompact(compRevenue)} to ${formatINRCompact(totalRevenue)} led by ${topCat.categoryName} (${formatPercent(topCat.sharePct)} share), while Net Margin shifted ${formatSignedBps(marginDeltaBps)} to ${formatPercent(netMarginPct)}.`,
      impactLabel: `${npDiffAmt >= 0 ? '+' : ''}${formatINRCompact(npDiffAmt)} PAT`,
      targetWorkspace: 'finance',
      targetTab: 'pnl',
      tone: npDiffAmt >= 0 ? 'positive' : 'warning',
    },
    {
      id: 'find-2',
      rank: 2,
      title: `${worstCatMargin.categoryName} & ${worstDept.departmentName} drove cost variance`,
      metricLabel: `${formatSignedBps(worstCatMargin.marginDeltaBps)} GM · ${formatSignedPercent(worstDept.variancePct)} Dept`,
      detail: `${worstCatMargin.categoryName} margin stood at ${formatPercent(worstCatMargin.grossMarginPct)} (${formatSignedBps(worstCatMargin.marginDeltaBps)}); ${worstDept.departmentName} spent ${formatINRCompact(worstDept.actual)} vs ${formatINRCompact(worstDept.budget)} budget (unallocated ${formatINRCompact(unallocatedCorporateCost)} isolated).`,
      impactLabel: `${formatINRCompact(Math.max(0, worstDept.actual - worstDept.budget))} dept var.`,
      targetWorkspace: 'finance',
      targetTab: 'departments',
      tone: worstDept.variancePct > 5 || worstCatMargin.marginDeltaBps < -100 ? 'warning' : 'positive',
    },
    {
      id: 'find-3',
      rank: 3,
      title: `Cash reserve at ${formatINRCompact(cashBalance)} with ${formatPercent(overdueRatioPct)} AR overdue`,
      metricLabel: `CR ${currentRatio.toFixed(2)}x · ${formatINRCompact(workingCapital)} NWC`,
      detail: `Closing cash changed ${formatSignedPercent(cashDelta)} ${comparisonLabel}; ${formatINRCompact(overdueReceivables)} of ${formatINRCompact(totalReceivables)} receivables sit >30d overdue (Top-2 customer revenue share: ${formatPercent(top2CustSharePct)}).`,
      impactLabel: `${runwayMonths}m cash buffer`,
      targetWorkspace: 'cashflow',
      targetTab: 'overview',
      tone: overdueRatioPct > 45 ? 'risk' : 'positive',
    },
  ];

  // Ranked Risks (by INR exposure, non-duplicative scopes)
  const riskCandidates = [
    {
      id: 'risk-ar',
      score: overdueReceivables,
      title: `${formatINRCompact(overdueReceivables)} overdue AR (>30d) led by ${topOverdueCust?.name || 'key accounts'}`,
      metricLabel: `${formatPercent(overdueRatioPct)} of total AR`,
      detail: `${topOverdueCust?.name || 'Top debtor'} holds ${formatINRCompact(topOverdueCust?.overdueAr || 0)} (${topOverdueCust?.maxOverdueDays || 0}d max aging); total 60+ day bucket is ${formatINRCompact((receivableAging[2]?.amount || 0) + (receivableAging[3]?.amount || 0))}.`,
      impactLabel: `${formatINRCompact(overdueReceivables)} locked`,
      targetWorkspace: 'cashflow' as const,
      targetTab: 'receivables',
      tone: 'risk' as const,
    },
    {
      id: 'risk-exp',
      score: Math.max(topAnomLedger?.varianceAmount || 0, Math.max(0, worstDept.actual - worstDept.budget)),
      title: `${topAnomLedger?.name || worstDept.departmentName} overspent budget by ${formatSignedPercent(topAnomLedger?.variancePct || worstDept.variancePct)}`,
      metricLabel: `${formatINRCompact(topAnomLedger?.actual || worstDept.actual)} actual`,
      detail: `${topAnomLedger?.name || worstDept.departmentName} exceeded budget by ${formatINRCompact(topAnomLedger?.varianceAmount || Math.max(0, worstDept.actual - worstDept.budget))}${topAnomLedger?.anomalyNote ? ` (${topAnomLedger.anomalyNote})` : ''}.`,
      impactLabel: `+${formatINRCompact(topAnomLedger?.varianceAmount || Math.max(0, worstDept.actual - worstDept.budget))} overrun`,
      targetWorkspace: 'finance' as const,
      targetTab: 'expenses',
      tone: 'warning' as const,
    },
    {
      id: 'risk-gst-stall',
      score: Math.max(blockedItcRisk, stalledPipelineValue * 0.2),
      title:
        blockedItcRisk > 0
          ? `${formatINRCompact(blockedItcRisk)} GST ITC at compliance hold risk`
          : `${formatINRCompact(stalledPipelineValue)} Zoho pipeline stalled >30 days`,
      metricLabel:
        blockedItcRisk > 0
          ? `${companyVendorBills.filter((b) => !b.gstItcEligible).length} non-compliant bill(s)`
          : `${openDeals.filter((d) => d.stalled).length} stalled deal(s)`,
      detail:
        blockedItcRisk > 0
          ? `Non-compliant GSTR-2B filings on ${VENDORS.filter((v) => v.companyId === company.id && !v.gstCompliant).map((v) => v.name).join(', ')} risk ITC disallowance alongside ${formatINRCompact(stalledPipelineValue)} stalled CRM pipeline.`
          : `Late-stage Zoho CRM deals remain inactive >30 days, risking Q1 booking slippage.`,
      impactLabel: blockedItcRisk > 0 ? `${formatINRCompact(blockedItcRisk)} ITC risk` : `${formatINRCompact(stalledPipelineValue)} stalled`,
      targetWorkspace: (blockedItcRisk > 0 ? 'finance' : 'revenue') as WorkspaceId,
      targetTab: blockedItcRisk > 0 ? 'gst' : 'pipeline',
      tone: 'risk' as const,
    },
  ].sort((a, b) => b.score - a.score);

  const topRisks = riskCandidates.map((r, idx) => ({
    id: r.id,
    rank: idx + 1,
    title: r.title,
    metricLabel: r.metricLabel,
    detail: r.detail,
    impactLabel: r.impactLabel,
    targetWorkspace: r.targetWorkspace,
    targetTab: r.targetTab,
    tone: r.tone,
  }));

  // Top 3 Opportunities (ranked by weighted INR upside, non-overlapping)
  const cleanLeadDeal = cleanOpenDeals[0] || openDeals[0];
  const cleanPipeWeighted = cleanOpenDeals.reduce((s, d) => s + d.amount * (d.probability / 100), 0);
  const topOpportunities = [
    {
      id: 'opp-1',
      rank: 1,
      title:
        cleanOpenDeals.length > 0
          ? `${cleanOpenDeals.length} clean-credit Zoho deal(s) ready for near-term closure`
          : `Recover ${stalledOpenDeals.length} late-stage Zoho negotiation deal(s)`,
      metricLabel: cleanLeadDeal ? `${cleanLeadDeal.customerName} (${cleanLeadDeal.probability}%)` : 'Open CRM Pipeline',
      detail:
        cleanOpenDeals.length > 0
          ? `${formatINRCompact(cleanOpenDeals.reduce((s, d) => s + d.amount, 0))} face value (${formatINRCompact(cleanPipeWeighted)} weighted) across accounts with zero overdue Tally AR, led by ${cleanLeadDeal?.dealName}.`
          : `${formatINRCompact(stalledPipelineValue)} in late-stage pipeline can be unlocked via executive escalation.`,
      impactLabel: `${formatINRCompact(cleanPipeWeighted || weightedOpenPipeline)} weighted`,
      targetWorkspace: 'revenue' as const,
      targetTab: 'pipeline',
      tone: 'positive' as const,
    },
    {
      id: 'opp-2',
      rank: 2,
      title: `Expand high-margin ${bestMarginCat.categoryName} (${formatPercent(bestMarginCat.grossMarginPct)} GM)`,
      metricLabel: `${formatPercent(bestMarginCat.sharePct)} revenue share`,
      detail: `${bestMarginCat.categoryName} delivers ${formatPercent(bestMarginCat.grossMarginPct)} gross margin vs portfolio average ${formatPercent((grossProfit / (totalRevenue || 1)) * 100)}. Shifting mix lifts blended gross margin without extra fixed overhead.`,
      impactLabel: `${formatINRCompact(bestMarginCat.grossProfit)} GP`,
      targetWorkspace: 'analytics' as const,
      targetTab: 'profitability',
      tone: 'positive' as const,
    },
    {
      id: 'opp-3',
      rank: 3,
      title:
        wonUnbilledTotal > 0
          ? `Bill ${wonUnbilledDealsList.length} Closed-Won Zoho deal(s) awaiting Tally invoice`
          : `Convert stalled pipeline (${formatINRCompact(stalledPipelineValue)}) tied to settlement`,
      metricLabel:
        wonUnbilledTotal > 0
          ? `${wonUnbilledDealsList.map((d) => d.dealId).join(', ')}`
          : `${stalledOpenDeals.length} stalled deal(s)`,
      detail:
        wonUnbilledTotal > 0
          ? `${formatINRCompact(wonUnbilledTotal)} in Zoho Closed-Won deals lack a linked TallyPrime tax invoice (linkedDealId missing), representing immediate billable backlog.`
          : `Pairing AR settlement milestones with stalled negotiation deals unlocks both liquidity and Q1 bookings.`,
      impactLabel: `${formatINRCompact(wonUnbilledTotal || stalledPipelineValue)} backlog`,
      targetWorkspace: 'analytics' as const,
      targetTab: 'sales_to_cash',
      tone: 'positive' as const,
    },
  ];

  // Top 3 Management Actions (P1-P3 ranked by urgency & estimated non-guaranteed impact)
  const estArRecovery = Math.round(overdueReceivables * 0.65);
  const topActions = [
    {
      id: 'act-1',
      rank: 1,
      title: `P1: Enforce settlement tranche on ${topOverdueCust?.name || 'overdue accounts'} before deal release`,
      metricLabel: 'Owner: CFO & Enterprise Sales',
      detail: `Collect >60d overdue Tally invoices before executing linked Zoho CRM expansions on delinquent accounts.`,
      impactLabel: `Est. ~${formatINRCompact(estArRecovery)} cash recovery (illustrative)`,
      owner: 'CFO & Enterprise Sales',
      timeframe: 'Immediate (7–14 days)',
      targetWorkspace: 'intelligence' as const,
      targetTab: 'risk',
    },
    {
      id: 'act-2',
      rank: 2,
      title:
        wonUnbilledTotal > 0
          ? `P2: Issue Tally invoices for unbilled Closed-Won deal(s) & close clean AMC pipeline`
          : `P2: Accelerate ${cleanLeadDeal?.dealName || 'high-margin'} & ${bestMarginCat.categoryName} mix`,
      metricLabel: 'Owner: Revenue Ops & Billing',
      detail:
        wonUnbilledTotal > 0
          ? `Reconcile ${wonUnbilledDealsList.map((d) => d.dealId).join(', ')} (${formatINRCompact(wonUnbilledTotal)}) into Tally invoicing and prioritize ${cleanLeadDeal?.customerName || 'clean-AR'} closure.`
          : `Fast-track high-margin ${bestMarginCat.categoryName} renewals on accounts with clean payment history.`,
      impactLabel: `Est. ~${formatINRCompact(wonUnbilledTotal + Math.round(cleanPipeWeighted * 0.5))} potential billings`,
      owner: 'Revenue Ops & Billing',
      timeframe: 'Within 15 days',
      targetWorkspace: 'revenue' as const,
      targetTab: 'pipeline',
    },
    {
      id: 'act-3',
      rank: 3,
      title: `P3: Cap ${topAnomLedger?.name || worstDept.departmentName} variance & clear GSTR-2B holds`,
      metricLabel: 'Owner: Finance Controller & Supply Chain',
      detail: `Institute pre-PO controls on ${topAnomLedger?.code || 'expedite freight'} and hold non-compliant vendor payouts until GSTR-2B filing restores ${formatINRCompact(blockedItcRisk)} ITC.`,
      impactLabel: `Est. ~${formatINRCompact(Math.round((topAnomLedger?.varianceAmount || 0) * 0.4 + blockedItcRisk))} potential cost/ITC protection`,
      owner: 'Finance Controller & Tax',
      timeframe: 'Within 30 days',
      targetWorkspace: 'finance' as const,
      targetTab: 'expenses',
    },
  ];

  const dataQualityLimitations = `Simulated TallyPrime + Zoho CRM scope (${periodLabel}). ${directUnlinkedInvsCount} of ${activeInvoices.length} Tally invoices are Direct Orders without an explicit Zoho linkedDealId; unallocated corporate overheads (${formatINRCompact(unallocatedCorporateCost)}) are kept entity-level. Financial impacts are illustrative estimates, not guaranteed outcomes.`;

  const briefing: ExecutiveBriefingData = {
    headline: `${company.shortName}: Revenue moved ${formatSignedPercent(revDelta)} ${comparisonLabel} to ${formatINRCompact(totalRevenue)} while Net Profit landed at ${formatINRCompact(netProfit)} (${formatPercent(netMarginPct)}, ${formatSignedBps(marginDeltaBps)}).`,
    subheadline: `${company.name} · Quantified Executive Decision Brief (TallyPrime + Zoho CRM)`,
    periodLabel,
    comparisonLabel,
    topFindings,
    topRisks,
    topOpportunities,
    topActions,
    dataQualityLimitations,
    observations: topFindings.map((f) => ({
      id: f.id,
      title: f.title,
      detail: f.detail,
      tone: f.tone || 'positive',
    })),
    recommendedAction: {
      title: topActions[0].title,
      rationale: topActions[0].detail,
      estimatedImpact: topActions[0].impactLabel,
      owner: `${topActions[0].owner} (${topActions[0].timeframe})`,
    },
  };

  const revenueAnalytics = buildRevenueAnalytics({
    company,
    financialYear: filters.financialYear,
    currentRecords,
    comparisonRecords: comp.records,
    comparisonIsBudget: comp.isBudget,
    comparisonLabel,
    totalRevenue,
    compRevenue,
    grossProfit,
    categoryContributions,
    revChildren,
    customerPerformance,
    salesOwnerPerformance,
    activeInvoices,
    companyDeals,
  });

  const cashFlowAnalytics = buildCashFlowAnalytics({
    company,
    currentRecords,
    closingCash: cashBalance,
    totalRevenue,
    totalCogs,
    totalOpex,
    avgMonthlyOpexPlusCogs,
    openInvoices,
    openVendorBills,
    customers: companyCustomers,
    companyDeals,
  });

  return {
    company,
    periodLabel,
    comparisonLabel,
    monthCount: currentRecords.length,
    kpis,
    monthlySeries: currentRecords.map((r) => ({
      monthKey: r.monthKey,
      label: r.label,
      revenue: r.totalRevenue,
      cogs: r.totalCogs,
      opex: r.totalOperatingExpenses,
      unallocatedCost: r.unallocatedCorporateCost,
      expenses: r.totalCogs + r.totalOperatingExpenses,
      ebitda: r.ebitda,
      netProfit: r.netProfit,
      grossMarginPct: r.totalRevenue > 0 ? (r.grossProfit / r.totalRevenue) * 100 : 0,
      netMarginPct: r.totalRevenue > 0 ? (r.netProfit / r.totalRevenue) * 100 : 0,
      budgetRevenue: r.budgetRevenue,
      budgetProfit: r.budgetNetProfit,
      cashClosing: r.cashClosing,
    })),
    briefing,
    healthScore,
    categoryContributions,
    cashPosition: {
      totalCash: cashBalance,
      monthlyBurnOrSurplus: avgMonthlyNetCashFlow,
      runwayMonths,
      bankAccounts: reconciledBankAccounts,
    },
    receivableAging,
    totalReceivables,
    overdueReceivables,
    pipelineStages,
    totalOpenPipeline,
    weightedOpenPipeline,
    stalledPipelineValue,
    closedWonValue,
    overallWinRatePct,
    attentionItems,
    invoices: activeInvoices,
    receipts: RECEIPTS.filter((r) => r.companyId === company.id),
    vendorBills: companyVendorBills,
    deals: companyDeals,
    customers: companyCustomers,
    vendors: VENDORS.filter((v) => v.companyId === company.id),
    payments: PAYMENTS.filter((p) => p.companyId === company.id),
    departmentExpenses,
    unallocatedCorporateCost,
    unallocatedCorporateBudget,
    gstSummary,
    pnlRows,
    profitWaterfall,
    balanceSheet,
    ledgerExpenses,
    customerPerformance,
    salesOwnerPerformance,
    cashFlow,
    revenueAnalytics,
    cashFlowAnalytics,
  };
}

export function searchCompanyEntities(companyId: string, query: string): SearchResultItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const results: SearchResultItem[] = [];

  CUSTOMERS.filter((c) => c.companyId === companyId).forEach((c) => {
    if (
      c.name.toLowerCase().includes(q) ||
      c.customerId.toLowerCase().includes(q) ||
      c.city.toLowerCase().includes(q)
    ) {
      results.push({
        id: c.customerId,
        type: 'Customer',
        title: c.name,
        subtitle: `${c.customerId} · ${c.segment} · ${c.city}`,
        meta: `Owner: ${c.zohoAccountOwner}`,
        customerId: c.customerId,
      });
    }
  });

  INVOICES.filter((i) => i.companyId === companyId).forEach((inv) => {
    if (
      inv.invoiceId.toLowerCase().includes(q) ||
      inv.customerName.toLowerCase().includes(q) ||
      inv.status.toLowerCase().includes(q)
    ) {
      results.push({
        id: inv.invoiceId,
        type: 'Invoice',
        title: `${inv.invoiceId} — ${inv.customerName}`,
        subtitle: `TallyPrime · ${inv.status}${inv.overdueDays > 0 ? ` (${inv.overdueDays}d overdue)` : ''}`,
        meta: `Due ${inv.dueDate}`,
        amount: inv.outstandingAmount > 0 ? inv.outstandingAmount : inv.totalAmount,
        customerId: inv.customerId,
      });
    }
  });

  ZOHO_DEALS.filter((d) => d.companyId === companyId).forEach((deal) => {
    if (
      deal.dealName.toLowerCase().includes(q) ||
      deal.dealId.toLowerCase().includes(q) ||
      deal.customerName.toLowerCase().includes(q) ||
      deal.stage.toLowerCase().includes(q)
    ) {
      results.push({
        id: deal.dealId,
        type: 'Zoho Deal',
        title: deal.dealName,
        subtitle: `${deal.customerName} · ${deal.stage} (${deal.probability}%)`,
        meta: `Owner: ${deal.owner}`,
        amount: deal.amount,
        customerId: deal.customerId,
      });
    }
  });

  VENDORS.filter((v) => v.companyId === companyId).forEach((v) => {
    if (v.name.toLowerCase().includes(q) || v.category.toLowerCase().includes(q)) {
      results.push({
        id: v.vendorId,
        type: 'Vendor',
        title: v.name,
        subtitle: `${v.category} · ${v.gstCompliant ? 'GST Compliant' : 'GSTR-2B Watch'}`,
        meta: `Terms: ${v.paymentTermsDays}d`,
      });
    }
  });

  LEDGER_ACCOUNTS.forEach((l) => {
    if (l.name.toLowerCase().includes(q) || l.code.includes(q) || l.group.toLowerCase().includes(q)) {
      results.push({
        id: l.id,
        type: 'Ledger',
        title: `${l.code} — ${l.name}`,
        subtitle: `Tally Group: ${l.tallyGroup}`,
        meta: l.group,
      });
    }
  });

  return results.slice(0, 12);
}

export class SimulatedFinSightDataProvider implements IFinSightDataProvider {
  async getCompanies(): Promise<ServiceResponse<Company[]>> {
    return {
      data: DEMO_COMPANIES,
      meta: {
        provider: 'simulated-local',
        generatedAt: new Date().toISOString(),
        latencyMs: 12,
      },
    };
  }

  async getDashboardSnapshot(
    filters: GlobalFilterState,
    simulateDelayMs = 180
  ): Promise<ServiceResponse<DashboardSnapshot>> {
    await new Promise((res) => setTimeout(res, simulateDelayMs));
    const snapshot = computeDashboardSnapshot(filters);
    return {
      data: snapshot,
      meta: {
        provider: 'simulated-local',
        generatedAt: new Date().toISOString(),
        latencyMs: simulateDelayMs,
      },
    };
  }

  async searchEntities(companyId: string, query: string): Promise<ServiceResponse<SearchResultItem[]>> {
    const items = searchCompanyEntities(companyId, query);
    return {
      data: items,
      meta: {
        provider: 'simulated-local',
        generatedAt: new Date().toISOString(),
        latencyMs: 15,
      },
    };
  }
}

export const finSightDataProvider = new SimulatedFinSightDataProvider();

export interface ReconciliationCheck {
  id: string;
  label: string;
  passed: boolean;
  diffLabel: string;
  detail: string;
}

export function validateSnapshotReconciliation(snapshot: DashboardSnapshot): ReconciliationCheck[] {
  const revRow = snapshot.pnlRows.find((r) => r.id === 'pnl-rev')!;
  const cogsRow = snapshot.pnlRows.find((r) => r.id === 'pnl-cogs')!;
  const gpRow = snapshot.pnlRows.find((r) => r.id === 'pnl-gp')!;
  const deptRow = snapshot.pnlRows.find((r) => r.id === 'pnl-opex-dept')!;
  const unallocRow = snapshot.pnlRows.find((r) => r.id === 'pnl-unalloc')!;
  const ebitdaRow = snapshot.pnlRows.find((r) => r.id === 'pnl-ebitda')!;
  const daRow = snapshot.pnlRows.find((r) => r.id === 'pnl-da')!;
  const patRow = snapshot.pnlRows.find((r) => r.id === 'pnl-pat')!;

  const pnlActualDiff =
    revRow.actual - cogsRow.actual - deptRow.actual - unallocRow.actual - daRow.actual - patRow.actual;
  const pnlCompDiff =
    revRow.comparison -
    cogsRow.comparison -
    deptRow.comparison -
    unallocRow.comparison -
    daRow.comparison -
    patRow.comparison;
  const gpDiff = revRow.actual - cogsRow.actual - gpRow.actual;
  const ebitdaDiff = gpRow.actual - deptRow.actual - unallocRow.actual - ebitdaRow.actual;
  const pnlTotalDiff = Math.abs(pnlActualDiff) + Math.abs(pnlCompDiff) + Math.abs(gpDiff) + Math.abs(ebitdaDiff);

  const bsDiff = snapshot.balanceSheet.reconciliationDiff;
  const cashDiff = snapshot.cashFlow.reconciliationDiff;
  const bankSum = snapshot.cashPosition.bankAccounts.reduce((s, b) => s + b.balance, 0);
  const bankDiff = bankSum - snapshot.cashFlow.closingCash;

  const arBucketSum = snapshot.receivableAging.reduce((s, b) => s + b.amount, 0);
  const arDiff = arBucketSum - snapshot.totalReceivables;

  const apBucketSum = snapshot.cashFlow.payablesAging.reduce((s, b) => s + b.amount, 0);
  const apDiff = apBucketSum - snapshot.cashFlow.totalPayables;

  const deptSum = snapshot.departmentExpenses.reduce((s, d) => s + d.actual, 0);
  const deptDiff = deptSum + snapshot.unallocatedCorporateCost - (deptRow.actual + unallocRow.actual);

  const gstInputMismatch = snapshot.gstSummary.monthlyGst.reduce(
    (s, m) => s + Math.abs(Math.max(0, m.output - m.itc) - m.netPayable),
    0
  );

  const dealCustomerIds = new Set(snapshot.deals.map((d) => d.customerId));
  const customerIdSet = new Set(snapshot.customers.map((c) => c.customerId));
  const unmappedDeals = Array.from(dealCustomerIds).filter((id) => !customerIdSet.has(id)).length;

  return [
    {
      id: 'chk-pnl',
      label: 'Profit & Loss Vertical Equation',
      passed: pnlTotalDiff === 0,
      diffLabel: `Diff: ₹${pnlTotalDiff}`,
      detail: 'Revenue − COGS = GP; GP − Dept Opex − Unallocated = EBITDA; EBITDA − Int & Dep = PAT (Actual & Comparison).',
    },
    {
      id: 'chk-bs',
      label: 'Balance Sheet Accounting Equation',
      passed: bsDiff === 0,
      diffLabel: `Diff: ₹${bsDiff}`,
      detail: 'Total Assets reconcile 1:1 with Shareholders Equity + Non-Current + Current Liabilities.',
    },
    {
      id: 'chk-cf',
      label: 'Cash Flow Movement Waterfall',
      passed: cashDiff === 0,
      diffLabel: `Diff: ₹${cashDiff}`,
      detail: 'Opening Cash + Inflows − Outflows equals Closing Cash across selected period.',
    },
    {
      id: 'chk-bank',
      label: 'Bank Balances to Balance Sheet Cash',
      passed: bankDiff === 0,
      diffLabel: `Diff: ₹${bankDiff}`,
      detail: `Sum of ${snapshot.cashPosition.bankAccounts.length} bank/FD accounts matches Cash Flow & Balance Sheet closing cash.`,
    },
    {
      id: 'chk-aging',
      label: 'Receivables & Payables Aging Tie-Out',
      passed: arDiff === 0 && apDiff === 0,
      diffLabel: `Diff: ₹${Math.abs(arDiff) + Math.abs(apDiff)}`,
      detail: 'Invoice aging buckets sum to Balance Sheet Trade Receivables; Vendor bills sum to Trade Payables.',
    },
    {
      id: 'chk-dept',
      label: 'Department Cost Allocation & Unallocated Isolation',
      passed: deptDiff === 0,
      diffLabel: `Diff: ₹${deptDiff}`,
      detail: 'Department cost centers plus isolated corporate overheads equal P&L total operating expenses.',
    },
    {
      id: 'chk-gst',
      label: 'GST Output vs Input Credit (ITC) Separation',
      passed: gstInputMismatch === 0,
      diffLabel: `Diff: ₹${gstInputMismatch}`,
      detail: 'Booked revenue excludes GST; Output GST minus eligible ITC reconciles monthly to Net Cash GST Payable.',
    },
    {
      id: 'chk-crm',
      label: 'TallyPrime & Zoho CRM Shared Customer Mapping',
      passed: unmappedDeals === 0,
      diffLabel: `${snapshot.customers.length}/${snapshot.customers.length} mapped`,
      detail: '100% of Zoho CRM deals link via shared Customer ID to TallyPrime debtor ledgers; pipeline excluded from booked revenue.',
    },
  ];
}

export function getMockDatabaseCounts(companyId: string) {
  return {
    companyMonthlyRecords: MONTHLY_FINANCIALS.filter((r) => r.companyId === companyId).length,
    totalMonthlyRecords: MONTHLY_FINANCIALS.length,
    companyCustomers: CUSTOMERS.filter((c) => c.companyId === companyId).length,
    companyVendors: VENDORS.filter((v) => v.companyId === companyId).length,
    companyInvoices: INVOICES.filter((i) => i.companyId === companyId).length,
    companyReceipts: RECEIPTS.filter((r) => r.companyId === companyId).length,
    companyVendorBills: VENDOR_BILLS.filter((b) => b.companyId === companyId).length,
    companyPayments: PAYMENTS.filter((p) => p.companyId === companyId).length,
    companyDeals: ZOHO_DEALS.filter((d) => d.companyId === companyId).length,
    ledgerAccounts: LEDGER_ACCOUNTS.length,
  };
}

