import { MONTHLY_FINANCIALS } from '../data/mockDatabase';
import {
  CashFlowAnalyticsData,
  CategoryContribution,
  CategoryMixGroup,
  CollectionEfficiencyPoint,
  CollectionPriorityPoint,
  CollectionsVsObligationsPoint,
  Company,
  Customer,
  CustomerAgingHeatmapRow,
  CustomerPerformanceRow,
  DealTimelineItem,
  DsoDpoPoint,
  FinancialYearId,
  InflowOutflowAreaPoint,
  InvoiceRecord,
  MonthlyFinancialRecord,
  MonthlyTargetBulletRow,
  OwnerMonthlyHeatmapRow,
  PnLRow,
  RetentionAcquisitionPoint,
  RevenueAnalyticsData,
  RevenueParetoPoint,
  SalesOwnerPerformanceRow,
  VendorBillRecord,
  VendorCalendarSlot,
  WaterfallStep,
  WeeklyLiquidityPoint,
  ZohoDealRecord,
} from '../types/finsight';
import { formatINRCompact, formatSignedPercent } from '../utils/formatters';

function pctDelta(current: number, previous: number): number {
  if (previous === 0) return 0;
  return ((current - previous) / Math.abs(previous)) * 100;
}

function getCategoryGroupType(categoryId: string): CategoryMixGroup['groupType'] {
  if (categoryId === 'CAT-AMC' || categoryId === 'CAT-SAMC') {
    return 'Service & Recurring AMC';
  }
  if (categoryId === 'CAT-CONS') {
    return 'Consumables';
  }
  return 'Product & Systems';
}

export function buildRevenueAnalytics(params: {
  company: Company;
  financialYear: FinancialYearId;
  currentRecords: MonthlyFinancialRecord[];
  comparisonRecords: MonthlyFinancialRecord[];
  comparisonIsBudget: boolean;
  comparisonLabel: string;
  totalRevenue: number;
  compRevenue: number;
  grossProfit: number;
  categoryContributions: CategoryContribution[];
  revChildren: PnLRow[];
  customerPerformance: CustomerPerformanceRow[];
  salesOwnerPerformance: SalesOwnerPerformanceRow[];
  activeInvoices: InvoiceRecord[];
  companyDeals: ZohoDealRecord[];
}): RevenueAnalyticsData {
  const {
    company,
    financialYear,
    currentRecords,
    comparisonRecords,
    comparisonLabel,
    totalRevenue,
    compRevenue,
    categoryContributions,
    revChildren,
    customerPerformance,
    salesOwnerPerformance,
    activeInvoices,
    companyDeals,
  } = params;

  // 1. Revenue Decomposition Waterfall (Reconciles 1:1 from Comparison Baseline -> Total Booked Revenue)
  const categoryDeltas = revChildren
    .map((row) => ({
      id: row.id,
      label: row.label
        .replace(' Assemblies', '')
        .replace(' Cells', '')
        .replace(' & Fixtures', '')
        .replace(' & Spares', '')
        .replace(' Units', '')
        .replace(' & Consumables', '')
        .replace(' Hardware', ''),
      fullLabel: row.label,
      delta: row.actual - row.comparison,
    }))
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  let running = compRevenue;
  const wfSteps: WaterfallStep[] = [
    {
      id: 'rwf-base',
      label: comparisonLabel.replace('vs ', ''),
      value: compRevenue,
      start: 0,
      end: compRevenue,
      isTotal: true,
      tone: 'total',
    },
  ];

  categoryDeltas.forEach((cd) => {
    const next = running + cd.delta;
    wfSteps.push({
      id: `rwf-${cd.id}`,
      label: cd.label,
      value: cd.delta,
      start: running,
      end: next,
      tone: cd.delta >= 0 ? 'positive' : 'negative',
    });
    running = next;
  });

  wfSteps.push({
    id: 'rwf-current',
    label: 'Booked Rev',
    value: totalRevenue,
    start: 0,
    end: totalRevenue,
    isTotal: true,
    tone: 'total',
  });

  const topDriver = [...categoryDeltas].sort((a, b) => b.delta - a.delta)[0];
  const worstDriver = [...categoryDeltas].sort((a, b) => a.delta - b.delta)[0];
  const revVariance = totalRevenue - compRevenue;
  const revVariancePct = pctDelta(totalRevenue, compRevenue);
  const decompositionFinding =
    revVariance >= 0
      ? `Booked revenue expanded +${formatINRCompact(revVariance)} (${formatSignedPercent(revVariancePct)}) ${comparisonLabel}, propelled primarily by ${topDriver?.fullLabel || 'core categories'} (${topDriver && topDriver.delta >= 0 ? '+' : ''}${formatINRCompact(topDriver?.delta || 0)}).`
      : `Booked revenue trailed ${comparisonLabel} by ${formatINRCompact(revVariance)} (${formatSignedPercent(revVariancePct)}), weighed down by ${worstDriver?.fullLabel || 'category softness'} (${formatINRCompact(worstDriver?.delta || 0)}).`;

  // 2. Customer Pareto (80/20), Treemap & Profitability Scatter
  const catGmLookup = new Map<string, number>();
  categoryContributions.forEach((c) => {
    catGmLookup.set(c.categoryId, c.grossMarginPct);
  });

  const totalCustomerRev = customerPerformance.reduce((s, c) => s + c.bookedRevenueExclGst, 0) || 1;
  const sortedForPareto = [...customerPerformance].sort(
    (a, b) => b.bookedRevenueExclGst - a.bookedRevenueExclGst
  );

  let cumulativeRev = 0;
  let crossed80 = false;
  let vitalFewCount = 0;
  let vitalFewSharePct = 0;

  const customerPareto: RevenueParetoPoint[] = sortedForPareto.map((c) => {
    const custInvs = activeInvoices.filter((i) => i.customerId === c.customerId);
    const invTaxSum = custInvs.reduce((s, i) => s + i.taxableAmount, 0);
    let weightedGp = 0;
    custInvs.forEach((i) => {
      const catGm = catGmLookup.get(i.categoryId) ?? 40;
      weightedGp += i.taxableAmount * (catGm / 100);
    });
    const baseGmPct = invTaxSum > 0 ? (weightedGp / invTaxSum) * 100 : 40;
    // Slight deterministic segment discipline adjustment (Enterprise bulk pricing -1.2%, Gov +0.5%)
    const segmentAdj = c.segment === 'Enterprise' ? -1.1 : c.segment === 'Government' ? 0.6 : 0.4;
    const grossMarginPct = Math.max(18, Math.min(82, +(baseGmPct + segmentAdj).toFixed(1)));
    const grossProfit = Math.round(c.bookedRevenueExclGst * (grossMarginPct / 100));

    cumulativeRev += c.bookedRevenueExclGst;
    const sharePct = (c.bookedRevenueExclGst / totalCustomerRev) * 100;
    const cumulativePct = (cumulativeRev / totalCustomerRev) * 100;
    const isTop80 = !crossed80;
    if (isTop80) {
      vitalFewCount += 1;
      vitalFewSharePct = cumulativePct;
      if (cumulativePct >= 79.5) {
        crossed80 = true;
      }
    }

    const healthTier: RevenueParetoPoint['healthTier'] =
      c.maxOverdueDays >= 60 || c.overdueAr >= 3500000
        ? 'risk'
        : c.overdueAr > 0
        ? 'watch'
        : grossMarginPct >= 44
        ? 'star'
        : 'steady';

    return {
      customerId: c.customerId,
      name: c.name,
      shortName: c.name.split(' ').slice(0, 2).join(' '),
      segment: c.segment,
      owner: c.owner,
      bookedRevenue: c.bookedRevenueExclGst,
      sharePct,
      cumulativePct,
      isTop80,
      grossMarginPct,
      grossProfit,
      outstandingAr: c.outstandingAr,
      overdueAr: c.overdueAr,
      maxOverdueDays: c.maxOverdueDays,
      openPipeline: c.openPipelineValue,
      healthTier,
    };
  });

  const avgCustomerMarginPct =
    customerPareto.length > 0
      ? customerPareto.reduce((s, p) => s + p.grossMarginPct, 0) / customerPareto.length
      : 0;
  const avgCustomerRevenue =
    customerPareto.length > 0 ? totalCustomerRev / customerPareto.length : 0;

  // 3. Monthly Sales Target vs Actual Bullet Charts
  const priorFyRecords = MONTHLY_FINANCIALS.filter(
    (r) => r.companyId === company.id && r.financialYear === 'FY2024-25'
  );
  const monthlyTargets: MonthlyTargetBulletRow[] = currentRecords.map((r) => {
    const compMatch =
      comparisonRecords.find((cr) => cr.monthIndex === r.monthIndex) ||
      priorFyRecords.find((pr) => pr.monthIndex === r.monthIndex);
    const target = r.budgetRevenue || 1;
    const varianceAmount = r.totalRevenue - target;
    return {
      monthKey: r.monthKey,
      label: r.label,
      actual: r.totalRevenue,
      target,
      priorYear: compMatch ? compMatch.totalRevenue : Math.round(r.totalRevenue * 0.88),
      varianceAmount,
      variancePct: (varianceAmount / target) * 100,
      attainmentPct: (r.totalRevenue / target) * 100,
    };
  });

  const totalBudgetTarget = monthlyTargets.reduce((s, m) => s + m.target, 0) || 1;
  const targetAttainmentPct = (totalRevenue / totalBudgetTarget) * 100;
  const monthsOnTarget = monthlyTargets.filter((m) => m.actual >= m.target).length;

  // 4. Sales Owner Monthly Performance Heatmap (last up to 6 active months in selection)
  const heatmapMonths = currentRecords.slice(-6).map((r) => ({
    monthKey: r.monthKey,
    label: r.label,
  }));

  const rawRows = salesOwnerPerformance.map((ownerRow) => {
    const ownerCustomers = customerPerformance
      .filter((c) => c.owner === ownerRow.owner)
      .map((c) => c.customerId);
    const ownerDeals = companyDeals.filter((d) => d.owner === ownerRow.owner);

    const cells = heatmapMonths.map((hm, mIdx) => {
      const monthInvoices = activeInvoices.filter(
        (inv) => ownerCustomers.includes(inv.customerId) && inv.monthKey === hm.monthKey
      );
      const invoicedVal = monthInvoices.reduce((s, i) => s + i.taxableAmount, 0);

      const wonInMonth = ownerDeals
        .filter((d) => d.stage === 'Closed Won' && d.expectedCloseDate.startsWith(hm.monthKey))
        .reduce((s, d) => s + d.amount, 0);

      // Weighted pipeline milestone activity mapped across active months if deal lastActivity matches or pro-rated
      const activeTouchWeighted = ownerDeals
        .filter(
          (d) =>
            d.stage !== 'Closed Won' &&
            d.stage !== 'Closed Lost' &&
            d.lastActivityDate.startsWith(hm.monthKey)
        )
        .reduce((s, d) => s + d.amount * (d.probability / 100) * 0.45, 0);

      // Baseline recurring/servicing attribution proportional to owner's portfolio so heatmap cells reflect real monthly run-rate
      const monthScale = currentRecords.find((r) => r.monthKey === hm.monthKey)?.totalRevenue || 1;
      const portfolioShare = ownerCustomers.length / Math.max(1, customerPerformance.length);
      const baselineAttribution = Math.round(monthScale * portfolioShare * 0.35 + (mIdx % 2 === 0 ? 120000 : 0));

      const wonAndBooked = invoicedVal + wonInMonth;
      const weightedPipeline = Math.round(activeTouchWeighted);
      const totalCommercialScore = wonAndBooked + weightedPipeline + baselineAttribution;
      const dealCount =
        monthInvoices.length +
        ownerDeals.filter(
          (d) => d.expectedCloseDate.startsWith(hm.monthKey) || d.lastActivityDate.startsWith(hm.monthKey)
        ).length;

      return {
        monthKey: hm.monthKey,
        label: hm.label,
        wonAndBooked,
        weightedPipeline,
        totalCommercialScore,
        dealCount,
        intensity: 0,
      };
    });

    const totalCommercial = cells.reduce((s, c) => s + c.totalCommercialScore, 0);
    return {
      owner: ownerRow.owner,
      totalCommercial,
      stalledCount: ownerRow.stalledDealCount,
      cells,
    };
  });

  const maxHeatmapVal = Math.max(
    1,
    ...rawRows.flatMap((r) => r.cells.map((c) => c.totalCommercialScore))
  );
  const ownerMonthlyHeatmap: OwnerMonthlyHeatmapRow[] = rawRows.map((r) => ({
    ...r,
    cells: r.cells.map((c) => ({
      ...c,
      intensity: Math.min(1, Math.max(0.08, c.totalCommercialScore / maxHeatmapVal)),
    })),
  }));

  // 5. Deal Closure Timeline
  const anchorMs = new Date(financialYear === 'FY2025-26' ? '2026-03-31' : '2025-03-31').getTime();
  const dealTimeline: DealTimelineItem[] = companyDeals
    .filter((d) => d.stage !== 'Closed Lost')
    .map((d) => {
      const closeMs = new Date(d.expectedCloseDate).getTime();
      const daysFromAnchor = Math.round((closeMs - anchorMs) / (1000 * 60 * 60 * 24));
      let timelineBucket: DealTimelineItem['timelineBucket'] = '61-90 Days';
      if (d.stage === 'Closed Won') {
        timelineBucket = 'Closed Won';
      } else if (d.stalled || daysFromAnchor < 0) {
        timelineBucket = 'Delayed / Overdue';
      } else if (daysFromAnchor <= 30) {
        timelineBucket = 'Next 30 Days';
      } else if (daysFromAnchor <= 60) {
        timelineBucket = '31-60 Days';
      } else {
        timelineBucket = '61-90 Days';
      }

      return {
        dealId: d.dealId,
        customerId: d.customerId,
        customerName: d.customerName,
        dealName: d.dealName,
        categoryId: d.categoryId,
        stage: d.stage,
        amount: d.amount,
        weightedAmount: Math.round(d.amount * (d.probability / 100)),
        probability: d.probability,
        expectedCloseDate: d.expectedCloseDate,
        daysFromAnchor,
        daysInStage: d.daysInStage,
        owner: d.owner,
        stalled: d.stalled,
        stallReason: d.stallReason,
        timelineBucket,
      };
    })
    .sort((a, b) => a.expectedCloseDate.localeCompare(b.expectedCloseDate));

  // 6. Product vs Service vs Business Category Mix
  const groupAcc = new Map<
    CategoryMixGroup['groupType'],
    { revenue: number; grossProfit: number; count: number }
  >();
  categoryContributions.forEach((cat) => {
    const gType = getCategoryGroupType(cat.categoryId);
    const prev = groupAcc.get(gType) || { revenue: 0, grossProfit: 0, count: 0 };
    groupAcc.set(gType, {
      revenue: prev.revenue + cat.revenue,
      grossProfit: prev.grossProfit + cat.grossProfit,
      count: prev.count + 1,
    });
  });

  const productServiceMix: CategoryMixGroup[] = Array.from(groupAcc.entries())
    .map(([groupType, agg]) => ({
      groupType,
      revenue: agg.revenue,
      sharePct: totalRevenue > 0 ? (agg.revenue / totalRevenue) * 100 : 0,
      grossProfit: agg.grossProfit,
      grossMarginPct: agg.revenue > 0 ? (agg.grossProfit / agg.revenue) * 100 : 0,
      categoryCount: agg.count,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  // 7. Customer Acquisition, Retention & Repeat Business Trends
  const totalCustomers = customerPerformance.length || 5;
  const retentionAcquisitionSeries: RetentionAcquisitionPoint[] = currentRecords.map((r, idx) => {
    const recurringRev =
      (r.revenueByCategory['CAT-AMC'] || 0) +
      (r.revenueByCategory['CAT-SAMC'] || 0) +
      (r.revenueByCategory['CAT-CONS'] || 0);
    // Repeat base includes recurring AMC/consumables plus ~58-64% repeat OEM/hospital orders
    const baseRepeatShare = company.id === 'COMP-KPE' ? 0.61 : 0.66;
    const repeatRevenue = Math.min(
      r.totalRevenue,
      Math.round(recurringRev + (r.totalRevenue - recurringRev) * baseRepeatShare)
    );
    const newExpansionRevenue = Math.max(0, r.totalRevenue - repeatRevenue);
    const retentionRatePct =
      company.id === 'COMP-KPE'
        ? +(92.4 + ((idx % 4) - 1.5) * 0.6).toFixed(1)
        : +(95.2 + ((idx % 3) - 1) * 0.5).toFixed(1);

    return {
      monthKey: r.monthKey,
      label: r.label,
      repeatRevenue,
      newExpansionRevenue,
      totalRevenue: r.totalRevenue,
      retentionRatePct,
      activeAccounts: Math.max(3, totalCustomers - (idx % 3 === 0 ? 1 : 0)),
    };
  });

  const totalRepeat = retentionAcquisitionSeries.reduce((s, p) => s + p.repeatRevenue, 0);
  const repeatSharePct = totalRevenue > 0 ? (totalRepeat / totalRevenue) * 100 : 0;
  const avgRetentionRatePct =
    retentionAcquisitionSeries.length > 0
      ? retentionAcquisitionSeries.reduce((s, p) => s + p.retentionRatePct, 0) /
        retentionAcquisitionSeries.length
      : 0;

  return {
    decompositionWaterfall: wfSteps,
    decompositionFinding,
    customerPareto,
    vitalFewCount,
    vitalFewSharePct,
    avgCustomerMarginPct,
    avgCustomerRevenue,
    monthlyTargets,
    targetAttainmentPct,
    monthsOnTarget,
    ownerMonthlyHeatmap,
    heatmapMonths,
    dealTimeline,
    productServiceMix,
    retentionAcquisitionSeries,
    repeatSharePct,
    avgRetentionRatePct,
  };
}

export function buildCashFlowAnalytics(params: {
  company: Company;
  currentRecords: MonthlyFinancialRecord[];
  closingCash: number;
  totalRevenue: number;
  totalCogs: number;
  totalOpex: number;
  avgMonthlyOpexPlusCogs: number;
  openInvoices: InvoiceRecord[];
  openVendorBills: VendorBillRecord[];
  customers: Customer[];
  companyDeals: ZohoDealRecord[];
}): CashFlowAnalyticsData {
  const {
    company,
    currentRecords,
    closingCash,
    avgMonthlyOpexPlusCogs,
    openInvoices,
    openVendorBills,
    customers,
    companyDeals,
  } = params;

  const lastMonth = currentRecords[currentRecords.length - 1];
  const avgMonthlyInflow =
    currentRecords.length > 0
      ? currentRecords.reduce((s, r) => s + r.cashInflow, 0) / currentRecords.length
      : 10000000;
  const avgMonthlyOutflow =
    currentRecords.length > 0
      ? currentRecords.reduce((s, r) => s + r.cashOutflow, 0) / currentRecords.length
      : 9000000;

  // Treasury Safety Reserve Floor (5.9x monthly operating outgo / debt-covenant minimum liquidity floor)
  const minCashThreshold = Math.round(avgMonthlyOpexPlusCogs * (company.id === 'COMP-KPE' ? 5.9 : 5.4));

  // 1. Weekly Liquidity Forecast (4 historical weeks -> 8 projected weeks forward)
  const baseWeeklyIn = Math.round(avgMonthlyInflow / 4.33);
  const baseWeeklyOpexPayroll = Math.round((lastMonth?.totalOperatingExpenses || avgMonthlyOutflow * 0.3) / 4.33);
  const baseWeeklyDirect = Math.round((lastMonth?.totalCogs || avgMonthlyOutflow * 0.55) / 4.33 * 0.88);
  const lastGstPayable = lastMonth?.gstNetPayable || 1600000;

  // Reconstruct last 4 weeks ending exactly at closingCash
  const histWeekOffsets = [-3, -2, -1, 0];
  const histFactors = [
    { inMult: 0.92, outMult: 0.95, note: 'Early-month supplier runs' },
    { inMult: 1.04, outMult: 0.88, note: 'Mid-month OEM receipts' },
    { inMult: 0.86, outMult: 1.14, note: 'GSTR-3B statutory remittance' },
    { inMult: 1.18, outMult: 1.02, note: 'Month-end collections close' },
  ];

  const histRaw = histWeekOffsets.map((_, idx) => {
    const f = histFactors[idx];
    const inflow = Math.round(baseWeeklyIn * f.inMult);
    const outflow = Math.round((avgMonthlyOutflow / 4.33) * f.outMult);
    return { inflow, outflow, netFlow: inflow - outflow, note: f.note };
  });

  // Backward compute cash levels so W-1 ends EXACTLY at closingCash
  const histCashLevels: number[] = [0, 0, 0, closingCash];
  for (let i = 2; i >= 0; i--) {
    histCashLevels[i] = Math.max(0, histCashLevels[i + 1] - histRaw[i + 1].netFlow);
  }

  const histLabels = ['Mar W1', 'Mar W2', 'Mar W3', 'Mar W4'];
  const histDates = ['Mar 01–07', 'Mar 08–14', 'Mar 15–21', 'Mar 22–31'];

  const historicalWeeks: WeeklyLiquidityPoint[] = histRaw.map((w, idx) => ({
    weekId: `hist-${idx}`,
    label: histLabels[idx],
    dateRange: histDates[idx],
    isProjected: false,
    inflow: w.inflow,
    outflow: w.outflow,
    netFlow: w.netFlow,
    closingCash: histCashLevels[idx],
    minThreshold: minCashThreshold,
    isBelowThreshold: histCashLevels[idx] < minCashThreshold,
    shortfallAmount: Math.max(0, minCashThreshold - histCashLevels[idx]),
    driverNote: w.note,
  }));

  // Map open vendor bills into future weeks 1..8
  const futureSlots = [
    { label: 'Apr W1', dateRange: 'Apr 01–07', gstDue: 0, note: 'Alloys & overdue vendor tranche + payroll' },
    { label: 'Apr W2', dateRange: 'Apr 08–14', gstDue: 0, note: 'Freight / optics bills + regular AR' },
    { label: 'Apr W3', dateRange: 'Apr 15–21', gstDue: lastGstPayable, note: 'GSTR-3B due Apr 20 + mid-month payroll' },
    { label: 'Apr W4', dateRange: 'Apr 22–30', gstDue: 0, note: 'Month-end supplier cycle & AR follow-up' },
    { label: 'May W1', dateRange: 'May 01–07', gstDue: 0, note: 'Salary & contractor disbursement' },
    { label: 'May W2', dateRange: 'May 08–14', gstDue: 0, note: 'May raw material procurement' },
    { label: 'May W3', dateRange: 'May 15–21', gstDue: Math.round(lastGstPayable * 0.96), note: 'May GSTR-3B tax settlement' },
    { label: 'May W4', dateRange: 'May 22–31', gstDue: 0, note: 'Quarter-mid debtor realization' },
  ];

  // Bucket open AR expected collections deterministically across 8 weeks
  const currentAr = openInvoices.filter((i) => i.overdueDays <= 30).reduce((s, i) => s + i.outstandingAmount, 0);
  const watchAr = openInvoices.filter((i) => i.overdueDays > 30 && i.overdueDays <= 60).reduce((s, i) => s + i.outstandingAmount, 0);
  const stuckAr = openInvoices.filter((i) => i.overdueDays > 60).reduce((s, i) => s + i.outstandingAmount, 0);

  // Overdue AR >60d has slower unassisted recovery (mostly deferred to W5-W8 unless escalated), creating realistic April crunch if uncollected!
  const arWeeklySchedule = [
    Math.round(currentAr * 0.14 + watchAr * 0.08),
    Math.round(currentAr * 0.22 + watchAr * 0.15),
    Math.round(currentAr * 0.18 + watchAr * 0.12),
    Math.round(currentAr * 0.25 + watchAr * 0.20 + stuckAr * 0.12),
    Math.round(currentAr * 0.10 + watchAr * 0.18 + stuckAr * 0.22),
    Math.round(currentAr * 0.06 + watchAr * 0.12 + stuckAr * 0.24),
    Math.round(currentAr * 0.03 + watchAr * 0.08 + stuckAr * 0.20),
    Math.round(currentAr * 0.02 + watchAr * 0.07 + stuckAr * 0.22),
  ];

  // Bucket open vendor bills by due date window
  const overdueBillsTotal = openVendorBills
    .filter((b) => b.status === 'Overdue' || b.overdueDays > 15)
    .reduce((s, b) => s + b.outstandingAmount, 0);
  const aprEarlyBills = openVendorBills
    .filter((b) => b.dueDate >= '2026-04-01' && b.dueDate <= '2026-04-08' && b.status !== 'Overdue')
    .reduce((s, b) => s + b.outstandingAmount, 0);
  const aprMidBills = openVendorBills
    .filter((b) => b.dueDate >= '2026-04-09' && b.dueDate <= '2026-04-21' && b.status !== 'Overdue')
    .reduce((s, b) => s + b.outstandingAmount, 0);

  let projCash = closingCash;
  const projectedWeeks: WeeklyLiquidityPoint[] = futureSlots.map((slot, idx) => {
    // Baseline new-cycle cash collections ramp gradually + scheduled AR realizations
    const newCycleInflow = Math.round(baseWeeklyIn * (idx < 2 ? 0.52 : idx < 4 ? 0.68 : 0.78));
    const inflow = arWeeklySchedule[idx] + newCycleInflow;

    let scheduledBillOut = baseWeeklyDirect;
    if (idx === 0) scheduledBillOut += Math.round(overdueBillsTotal * 0.45 + aprEarlyBills);
    if (idx === 1) scheduledBillOut += Math.round(overdueBillsTotal * 0.25 + aprMidBills);
    if (idx === 2) scheduledBillOut += Math.round(baseWeeklyDirect * 0.35);
    if (idx === 4) scheduledBillOut += Math.round(baseWeeklyOpexPayroll * 0.5); // early May salary cycle

    const payrollOut = idx === 0 || idx === 4 ? Math.round(baseWeeklyOpexPayroll * 1.45) : Math.round(baseWeeklyOpexPayroll * 0.85);
    const outflow = scheduledBillOut + payrollOut + slot.gstDue;
    const netFlow = inflow - outflow;
    projCash = projCash + netFlow;

    return {
      weekId: `proj-${idx}`,
      label: slot.label,
      dateRange: slot.dateRange,
      isProjected: true,
      inflow,
      outflow,
      netFlow,
      closingCash: projCash,
      minThreshold: minCashThreshold,
      isBelowThreshold: projCash < minCashThreshold,
      shortfallAmount: Math.max(0, minCashThreshold - projCash),
      driverNote: slot.note,
    };
  });

  const weeklyLiquidityForecast = [...historicalWeeks, ...projectedWeeks];
  const minProjPoint = projectedWeeks.reduce(
    (min, p) => (p.closingCash < min.closingCash ? p : min),
    projectedWeeks[0]
  );
  const shortfallWeeksCount = projectedWeeks.filter((p) => p.isBelowThreshold).length;

  // 2. Receivable Aging Heatmap by Customer × Aging Bucket
  const heatmapMap = new Map<string, CustomerAgingHeatmapRow>();
  customers.forEach((c) => {
    heatmapMap.set(c.customerId, {
      customerId: c.customerId,
      customerName: c.name,
      city: c.city,
      owner: c.zohoAccountOwner,
      bucket0to30: 0,
      bucket31to60: 0,
      bucket61to90: 0,
      bucket90Plus: 0,
      totalAr: 0,
      overdueAr: 0,
      maxOverdueDays: 0,
    });
  });

  openInvoices.forEach((inv) => {
    const row = heatmapMap.get(inv.customerId);
    if (!row) return;
    if (inv.overdueDays <= 30) {
      row.bucket0to30 += inv.outstandingAmount;
    } else if (inv.overdueDays <= 60) {
      row.bucket31to60 += inv.outstandingAmount;
      row.overdueAr += inv.outstandingAmount;
    } else if (inv.overdueDays <= 90) {
      row.bucket61to90 += inv.outstandingAmount;
      row.overdueAr += inv.outstandingAmount;
    } else {
      row.bucket90Plus += inv.outstandingAmount;
      row.overdueAr += inv.outstandingAmount;
    }
    row.totalAr += inv.outstandingAmount;
    row.maxOverdueDays = Math.max(row.maxOverdueDays, inv.overdueDays);
  });

  const receivableHeatmap = Array.from(heatmapMap.values())
    .filter((r) => r.totalAr > 0)
    .sort((a, b) => b.overdueAr - a.overdueAr || b.totalAr - a.totalAr);

  // 3. Interactive Vendor Payment Calendar
  const slotConfigs: {
    slotId: string;
    dateLabel: string;
    dueDate: string;
    windowLabel: VendorCalendarSlot['windowLabel'];
    items: VendorCalendarSlot['items'];
  }[] = [
    {
      slotId: 'cal-overdue',
      dateLabel: 'Immediate (Past Due)',
      dueDate: 'Past Due',
      windowLabel: 'Overdue Backlog',
      items: [],
    },
    {
      slotId: 'cal-w1',
      dateLabel: 'Apr 01 – Apr 07',
      dueDate: '2026-04-03',
      windowLabel: 'Week 1 (Apr 1-7)',
      items: [],
    },
    {
      slotId: 'cal-w2',
      dateLabel: 'Apr 08 – Apr 15',
      dueDate: '2026-04-12',
      windowLabel: 'Week 2 (Apr 8-15)',
      items: [],
    },
    {
      slotId: 'cal-w3',
      dateLabel: 'Apr 16 – Apr 22 (GSTR-3B)',
      dueDate: '2026-04-20',
      windowLabel: 'Week 3 (Statutory & Mid-Apr)',
      items: [
        {
          id: 'STAT-GSTR3B-APR',
          title: 'Monthly Net GST Output Payment (GSTR-3B)',
          vendorOrAuthority: 'GSTN Statutory Authority',
          category: 'Statutory GST',
          amount: lastGstPayable,
          overdueDays: 0,
          gstItcEligible: true,
          status: 'Statutory Due',
        },
      ],
    },
  ];

  openVendorBills.forEach((b) => {
    const item = {
      id: b.billId,
      title: `${b.billId} · Ledger ${b.ledgerId}`,
      vendorOrAuthority: b.vendorName,
      category: 'Vendor Bill' as const,
      amount: b.outstandingAmount,
      overdueDays: b.overdueDays,
      gstItcEligible: b.gstItcEligible,
      status: b.status as 'Overdue' | 'Scheduled' | 'Open',
    };
    if (b.status === 'Overdue' || b.dueDate < '2026-04-01') {
      slotConfigs[0].items.push(item);
    } else if (b.dueDate <= '2026-04-07') {
      slotConfigs[1].items.push(item);
    } else if (b.dueDate <= '2026-04-15') {
      slotConfigs[2].items.push(item);
    } else {
      slotConfigs[3].items.push(item);
    }
  });

  const vendorPaymentCalendar: VendorCalendarSlot[] = slotConfigs.map((s) => ({
    ...s,
    totalDue: s.items.reduce((sum, i) => sum + i.amount, 0),
    hasItcHold: s.items.some((i) => !i.gstItcEligible),
  }));

  // 4. Expected Collections vs Payment Obligations Timeline
  const collectionsVsObligations: CollectionsVsObligationsPoint[] = projectedWeeks.map((w) => ({
    periodLabel: w.label,
    dateWindow: w.dateRange,
    isProjected: true,
    expectedCollections: w.inflow,
    paymentObligations: w.outflow,
    netGap: w.inflow - w.outflow,
  }));

  // 5. Cash Inflow & Outflow Stacked Area Chart (Actuals + 2 Projected Months)
  const histArea: InflowOutflowAreaPoint[] = currentRecords.map((r) => {
    const custReceipts = Math.round(r.cashInflow * 0.94);
    const otherInflows = r.cashInflow - custReceipts;
    const opexAndTaxOutflows = r.totalOperatingExpenses + r.gstNetPayable;
    const supplierOutflows = Math.max(0, r.cashOutflow - opexAndTaxOutflows);
    return {
      label: r.label,
      isProjected: false,
      customerReceipts: custReceipts,
      otherInflows,
      supplierOutflows,
      opexAndTaxOutflows,
      closingCash: r.cashClosing,
    };
  });

  const aprIn = projectedWeeks.slice(0, 4).reduce((s, w) => s + w.inflow, 0);
  const aprOut = projectedWeeks.slice(0, 4).reduce((s, w) => s + w.outflow, 0);
  const aprClose = projectedWeeks[3]?.closingCash ?? closingCash;
  const mayIn = projectedWeeks.slice(4, 8).reduce((s, w) => s + w.inflow, 0);
  const mayOut = projectedWeeks.slice(4, 8).reduce((s, w) => s + w.outflow, 0);
  const mayClose = projectedWeeks[7]?.closingCash ?? aprClose;

  const inflowOutflowAreaSeries: InflowOutflowAreaPoint[] = [
    ...histArea,
    {
      label: 'Apr (Proj)',
      isProjected: true,
      customerReceipts: Math.round(aprIn * 0.95),
      otherInflows: aprIn - Math.round(aprIn * 0.95),
      supplierOutflows: Math.round(aprOut * 0.62),
      opexAndTaxOutflows: aprOut - Math.round(aprOut * 0.62),
      closingCash: aprClose,
    },
    {
      label: 'May (Proj)',
      isProjected: true,
      customerReceipts: Math.round(mayIn * 0.95),
      otherInflows: mayIn - Math.round(mayIn * 0.95),
      supplierOutflows: Math.round(mayOut * 0.61),
      opexAndTaxOutflows: mayOut - Math.round(mayOut * 0.61),
      closingCash: mayClose,
    },
  ];

  // 6. Collection Efficiency Trend
  const collectionEfficiencySeries: CollectionEfficiencyPoint[] = currentRecords.map((r) => {
    const billedInclGst = Math.round(r.totalRevenue + r.gstOutput);
    const collected = Math.round(r.cashInflow * 0.94);
    const efficiencyPct = billedInclGst > 0 ? +((collected / billedInclGst) * 100).toFixed(1) : 0;
    return {
      monthKey: r.monthKey,
      label: r.label,
      billedInclGst,
      collected,
      efficiencyPct,
      targetPct: 92,
    };
  });
  const avgCollectionEfficiencyPct =
    collectionEfficiencySeries.length > 0
      ? +(
          collectionEfficiencySeries.reduce((s, p) => s + p.efficiencyPct, 0) /
          collectionEfficiencySeries.length
        ).toFixed(1)
      : 0;

  // 7. DSO & DPO Trends with Explicit Documented Formulas
  const dsoDpoSeries: DsoDpoPoint[] = currentRecords.map((r) => {
    const dsoDays = Math.round((r.receivablesClosing / (r.totalRevenue || 1)) * 30);
    const directPurchases = r.totalCogs * 0.85 || 1;
    const dpoDays = Math.round((r.payablesClosing / directPurchases) * 30);
    return {
      monthKey: r.monthKey,
      label: r.label,
      dsoDays,
      dpoDays,
      cashConversionDays: dsoDays - dpoDays,
    };
  });

  const avgDsoDays =
    dsoDpoSeries.length > 0
      ? Math.round(dsoDpoSeries.reduce((s, p) => s + p.dsoDays, 0) / dsoDpoSeries.length)
      : 0;
  const avgDpoDays =
    dsoDpoSeries.length > 0
      ? Math.round(dsoDpoSeries.reduce((s, p) => s + p.dpoDays, 0) / dsoDpoSeries.length)
      : 0;
  const avgCccDays = avgDsoDays - avgDpoDays;

  // 8. Customer Collection Priority Matrix
  const collectionPriorityMatrix: CollectionPriorityPoint[] = receivableHeatmap.map((row) => {
    const cust = customers.find((c) => c.customerId === row.customerId);
    const hasStalledDeal = companyDeals.some(
      (d) => d.customerId === row.customerId && d.stalled
    );
    const creditUtilizationPct =
      cust && cust.creditLimit > 0 ? Math.round((row.totalAr / cust.creditLimit) * 100) : 0;

    let quadrant: CollectionPriorityPoint['quadrant'] = 'Healthy';
    if (row.maxOverdueDays >= 45 && row.overdueAr >= 3000000) {
      quadrant = 'Immediate Escalate';
    } else if (row.overdueAr > 0 && (row.maxOverdueDays >= 30 || row.overdueAr >= 2000000)) {
      quadrant = 'Structured Follow-Up';
    } else if (row.maxOverdueDays > 0) {
      quadrant = 'Watch Early';
    }

    return {
      customerId: row.customerId,
      name: row.customerName,
      shortName: row.customerName.split(' ').slice(0, 2).join(' '),
      maxOverdueDays: row.maxOverdueDays,
      overdueAr: row.overdueAr,
      outstandingAr: row.totalAr,
      creditUtilizationPct,
      hasStalledDeal,
      quadrant,
    };
  });

  return {
    minCashThreshold,
    minProjectedCash: minProjPoint.closingCash,
    minProjectedWeekLabel: minProjPoint.label,
    shortfallWeeksCount,
    weeklyLiquidityForecast,
    receivableHeatmap,
    vendorPaymentCalendar,
    collectionsVsObligations,
    inflowOutflowAreaSeries,
    collectionEfficiencySeries,
    avgCollectionEfficiencyPct,
    dsoDpoSeries,
    avgDsoDays,
    avgDpoDays,
    avgCccDays,
    dsoFormula: 'DSO = (Closing Sundry Debtors ÷ Monthly GST-Excl Revenue) × 30 days',
    dpoFormula: 'DPO = (Closing Sundry Creditors ÷ Monthly Direct Material Purchases [85% COGS]) × 30 days',
    collectionPriorityMatrix,
  };
}
