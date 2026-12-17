import {
  DashboardSnapshot,
  DynamicInsight,
  GlobalFilterState,
} from '../types/finsight';
import {
  formatINRCompact,
  formatPercent,
  formatSignedBps,
  formatSignedPercent,
} from '../utils/formatters';
import { buildDiagnosticReport } from './diagnosticEngine';

function signedInr(val: number): string {
  return `${val >= 0 ? '+' : '−'}${formatINRCompact(Math.abs(val))}`;
}

export const insightsEngine = {
  generateInsights(snapshot: DashboardSnapshot, filters: GlobalFilterState): DynamicInsight[] {
    const insights: DynamicInsight[] = [];
    const diag = buildDiagnosticReport(snapshot, filters);

    const revKpi = snapshot.kpis.find((k) => k.id === 'revenue')!;
    const npKpi = snapshot.kpis.find((k) => k.id === 'netProfit')!;
    const marginKpi = snapshot.kpis.find((k) => k.id === 'netMargin')!;

    // 1. Revenue Growth / Decline & Category Attribution (Reconciled)
    const revDrv = diag.revenueDrivers;
    const topRevContrib = revDrv.contributors[0];
    const secondRevContrib = revDrv.contributors[1];
    insights.push({
      id: 'ins-rev-trend',
      detector: 'revenue_trend',
      category: 'performance',
      severity: revDrv.totalDelta >= 0 ? 'positive' : 'high',
      title:
        revDrv.totalDelta >= 0
          ? `Revenue expanded ${formatSignedPercent(revDrv.deltaPct)} (${signedInr(revDrv.totalDelta)}) ${snapshot.comparisonLabel}`
          : `Revenue contracted ${formatSignedPercent(revDrv.deltaPct)} (${signedInr(revDrv.totalDelta)}) ${snapshot.comparisonLabel}`,
      currentValueLabel: formatINRCompact(revDrv.currentRevenue),
      previousValueLabel: `${formatINRCompact(revDrv.previousRevenue)} (${snapshot.comparisonLabel})`,
      absoluteChangeLabel: signedInr(revDrv.totalDelta),
      pctChangeLabel: formatSignedPercent(revDrv.deltaPct),
      mainContributors: revDrv.contributors
        .slice(0, 3)
        .map((c) => `${c.label}: ${signedInr(c.deltaAmount)} (${formatSignedPercent(c.deltaPct)})`),
      whatHappened: `TallyPrime taxable sales moved from ${formatINRCompact(revDrv.previousRevenue)} to ${formatINRCompact(revDrv.currentRevenue)} (${signedInr(revDrv.totalDelta)}, ${formatSignedPercent(revDrv.deltaPct)}) across ${snapshot.monthCount} months.`,
      whyItHappened: `${topRevContrib?.label} contributed ${signedInr(topRevContrib?.deltaAmount || 0)} (${formatPercent(Math.abs(topRevContrib?.contributionSharePct || 0))} of net delta)${secondRevContrib ? `, followed by ${secondRevContrib.label} (${signedInr(secondRevContrib.deltaAmount)})` : ''}. Category deltas reconcile to total revenue change (diff ₹${revDrv.reconciliationDiff}).`,
      financialImpact: Math.abs(revDrv.totalDelta),
      impactLabel: signedInr(revDrv.totalDelta),
      recommendedAction:
        revDrv.totalDelta >= 0
          ? `Prioritize high-margin ${[...snapshot.categoryContributions].sort((a, b) => b.grossMarginPct - a.grossMarginPct)[0]?.categoryName} renewals so top-line growth converts into net margin.`
          : `Accelerate late-stage Zoho CRM deals with clean credit accounts to restore quarterly run-rate.`,
      supportingData: [
        { label: 'Current Revenue', value: formatINRCompact(revDrv.currentRevenue) },
        { label: 'Prior Comparable', value: formatINRCompact(revDrv.previousRevenue) },
        { label: 'Lead Driver', value: `${topRevContrib?.label} (${signedInr(topRevContrib?.deltaAmount || 0)})` },
      ],
      sourceSystem: 'TallyPrime',
      targetWorkspace: 'revenue',
      targetTab: 'overview',
    });

    // 2. Profit Variance Decomposition & Margin Compression
    const pd = diag.profitDecomposition;
    const worstCatDrift = [...snapshot.categoryContributions].sort(
      (a, b) => a.marginDeltaBps - b.marginDeltaBps
    )[0];
    if (pd.netMarginDeltaBps < -30 || pd.netProfitDelta < 0 || worstCatDrift.marginDeltaBps < -80) {
      insights.push({
        id: 'ins-margin-comp',
        detector: 'margin_compression',
        category: 'risk',
        severity: pd.netMarginDeltaBps < -150 || pd.netProfitDelta < 0 ? 'critical' : 'high',
        title: `Net Profit shifted ${signedInr(pd.netProfitDelta)} (${formatSignedBps(pd.netMarginDeltaBps)} margin) despite ${formatSignedPercent(revKpi.deltaPct)} revenue`,
        currentValueLabel: `${npKpi.formattedValue} (${marginKpi.formattedValue})`,
        previousValueLabel: `${formatINRCompact(pd.previousNetProfit)} (${formatPercent(marginKpi.comparisonValue)})`,
        absoluteChangeLabel: signedInr(pd.netProfitDelta),
        pctChangeLabel: `${formatSignedPercent(npKpi.deltaPct)} / ${formatSignedBps(pd.netMarginDeltaBps)}`,
        mainContributors: [
          `Revenue Scale: ${signedInr(pd.revenueVolumeImpact)}`,
          `Direct COGS Shift: ${signedInr(pd.cogsImpact)} (GP rate effect ${signedInr(pd.grossMarginMixVsRate.marginRateEffect)})`,
          `Dept Opex Shift: ${signedInr(pd.deptOpexImpact)}`,
          `Unallocated (6095): ${signedInr(pd.unallocatedImpact)}`,
        ],
        whatHappened: `Net Profit moved from ${formatINRCompact(pd.previousNetProfit)} to ${formatINRCompact(pd.currentNetProfit)} (${signedInr(pd.netProfitDelta)}), compressing net margin by ${Math.abs(Math.round(pd.netMarginDeltaBps))} bps to ${marginKpi.formattedValue}.`,
        whyItHappened: `Reconciled PAT bridge (diff ₹${pd.reconciliationDiff}): Revenue growth added ${signedInr(pd.revenueVolumeImpact)}, offset by ${signedInr(pd.cogsImpact)} COGS pressure (led by ${worstCatDrift.categoryName} at ${formatSignedBps(worstCatDrift.marginDeltaBps)} GM drift), ${signedInr(pd.deptOpexImpact)} dept opex, and ${signedInr(pd.unallocatedImpact)} unallocated corporate costs.`,
        financialImpact: Math.abs(pd.netProfitDelta) || Math.round((Math.abs(pd.netMarginDeltaBps) / 10000) * revKpi.value),
        impactLabel: `${signedInr(pd.netProfitDelta)} PAT (${formatSignedBps(pd.netMarginDeltaBps)})`,
        recommendedAction: `Audit ${worstCatDrift.categoryName} supplier pricing and shift sales mix toward higher-margin AMC/SaaS contracts.`,
        supportingData: [
          { label: 'GP Rate Effect', value: signedInr(pd.grossMarginMixVsRate.marginRateEffect) },
          { label: 'COGS PAT Impact', value: signedInr(pd.cogsImpact) },
          { label: 'Dept Opex PAT Impact', value: signedInr(pd.deptOpexImpact) },
        ],
        sourceSystem: 'TallyPrime',
        targetWorkspace: 'analytics',
        targetTab: 'profitability',
        dataQualityNote: 'Unallocated corporate overheads (6095) are decomposed separately at entity level and never arbitrarily split across categories.',
      });
    }

    // 3. Expense Growth Attribution & Abnormal Spikes
    const anomalousLedgers = diag.expenseAttribution.filter((l) => l.isAnomaly || l.deltaVsBudgetPct > 8);
    if (anomalousLedgers.length > 0) {
      const topAnom = anomalousLedgers[0];
      const totalOverBudget = anomalousLedgers.reduce((s, l) => s + Math.max(0, l.deltaVsBudget), 0);
      insights.push({
        id: 'ins-exp-spike',
        detector: 'expense_spike',
        category: 'risk',
        severity: topAnom.deltaVsBudgetPct > 18 ? 'high' : 'medium',
        title: `${topAnom.code} ${topAnom.name} overspent budget by ${signedInr(topAnom.deltaVsBudget)} (+${formatPercent(topAnom.deltaVsBudgetPct)})`,
        currentValueLabel: formatINRCompact(topAnom.actual),
        previousValueLabel: `${formatINRCompact(topAnom.budget)} budget (${formatINRCompact(topAnom.comparable)} prior)`,
        absoluteChangeLabel: signedInr(topAnom.deltaVsBudget),
        pctChangeLabel: formatSignedPercent(topAnom.deltaVsBudgetPct),
        mainContributors: anomalousLedgers.map(
          (l) => `${l.code} ${l.name}: ${signedInr(l.deltaVsBudget)} vs budget (${l.marginDragBps} bps margin drag)`
        ),
        whatHappened: `${anomalousLedgers.length} indirect expense ledger(s) exceeded approved budgets by ${formatINRCompact(totalOverBudget)} combined, pulling down net margin by ${Math.abs(anomalousLedgers.reduce((s, l) => s + l.marginDragBps, 0))} bps.`,
        whyItHappened: topAnom.anomalyNote
          ? `${topAnom.anomalyNote}; actual spend reached ${formatINRCompact(topAnom.actual)} vs ${formatINRCompact(topAnom.budget)} budget (${signedInr(topAnom.deltaVsComparable)} vs prior comparable).`
          : `Actual ledger postings rose ${formatSignedPercent(topAnom.deltaVsComparablePct)} vs comparable period.`,
        financialImpact: totalOverBudget,
        impactLabel: `${signedInr(totalOverBudget)} over budget`,
        recommendedAction: `Enforce pre-PO sign-off for ${topAnom.name} and cap non-contractual expedite spend for the next 2 quarters.`,
        supportingData: anomalousLedgers.slice(0, 3).map((l) => ({
          label: `${l.code} · ${l.name}`,
          value: `${formatINRCompact(l.actual)} (${signedInr(l.deltaVsBudget)} var)`,
        })),
        sourceSystem: 'TallyPrime',
        targetWorkspace: 'finance',
        targetTab: 'expenses',
      });
    }

    // 4. Department Budget Variance Attribution
    const overDepts = diag.departmentAttribution.filter((d) => d.deltaPct > 2);
    if (overDepts.length > 0) {
      const worstDept = overDepts[0];
      insights.push({
        id: 'ins-budget-overrun',
        detector: 'budget_overrun',
        category: 'risk',
        severity: worstDept.deltaPct > 10 ? 'high' : 'medium',
        title: `${worstDept.label} led department overruns at ${signedInr(worstDept.deltaAmount)} (${formatSignedPercent(worstDept.deltaPct)})`,
        currentValueLabel: formatINRCompact(worstDept.currentValue),
        previousValueLabel: `${formatINRCompact(worstDept.previousValue)} approved budget`,
        absoluteChangeLabel: signedInr(worstDept.deltaAmount),
        pctChangeLabel: formatSignedPercent(worstDept.deltaPct),
        mainContributors: overDepts.map(
          (d) => `${d.label}: ${signedInr(d.deltaAmount)} (${formatSignedPercent(d.deltaPct)})`
        ),
        whatHappened: `${overDepts.length} cost center(s) exceeded budget, led by ${worstDept.label} spending ${formatINRCompact(worstDept.currentValue)} vs ${formatINRCompact(worstDept.previousValue)} approved.`,
        whyItHappened: `Department variance concentrates in ${worstDept.label}; unallocated corporate overheads (${formatINRCompact(snapshot.unallocatedCorporateCost)}) remain isolated in ledger 6095 so operational heads are assessed only on controllable costs.`,
        financialImpact: overDepts.reduce((s, d) => s + d.deltaAmount, 0),
        impactLabel: `${signedInr(overDepts.reduce((s, d) => s + d.deltaAmount, 0))} overrun`,
        recommendedAction: `Re-baseline ${worstDept.label} cost-center budget caps and require controller sign-off above monthly allocation.`,
        supportingData: overDepts.slice(0, 3).map((d) => ({
          label: d.label,
          value: `${formatINRCompact(d.currentValue)} (${formatSignedPercent(d.deltaPct)})`,
        })),
        sourceSystem: 'TallyPrime',
        targetWorkspace: 'finance',
        targetTab: 'departments',
      });
    }

    // 5. Customer Concentration & HHI Analysis
    const conc = diag.customerConcentration;
    const top2Custs = snapshot.customerPerformance.slice(0, 2);
    insights.push({
      id: 'ins-cust-conc',
      detector: 'customer_concentration',
      category: 'performance',
      severity: conc.hhiScore >= 2500 || conc.top2SharePct > 55 ? 'high' : 'medium',
      title: `Top 2 accounts hold ${formatPercent(conc.top2SharePct)} of billing (HHI ${conc.hhiScore} · ${conc.concentrationTier})`,
      currentValueLabel: `${formatPercent(conc.top2SharePct)} (HHI ${conc.hhiScore})`,
      previousValueLabel: 'Diversified target < 1,800 HHI / < 40% Top-2',
      absoluteChangeLabel: `+${Math.max(0, Math.round(conc.top2SharePct - 40))} pts above 40% norm`,
      pctChangeLabel: `${conc.vitalFewCount} of ${snapshot.customerPerformance.length} accts = ${formatPercent(conc.vitalFewSharePct)}`,
      mainContributors: top2Custs.map(
        (c) => `${c.name}: ${formatINRCompact(c.bookedRevenueExclGst)} (${formatPercent((c.bookedRevenueExclGst / conc.totalCustomerRevenue) * 100)})`
      ),
      whatHappened: `${conc.top1Name} (${formatPercent(conc.top1SharePct)}) and ${top2Custs[1]?.name} account for ${formatINRCompact(top2Custs.reduce((s, c) => s + c.bookedRevenueExclGst, 0))} of ${formatINRCompact(conc.totalCustomerRevenue)} customer invoicing.`,
      whyItHappened: `High-ticket enterprise orders create an HHI score of ${conc.hhiScore} (${conc.concentrationTier}), leaving quarterly revenue sensitive to billing delays at ${conc.vitalFewCount} vital-few accounts.`,
      financialImpact: top2Custs.reduce((s, c) => s + c.bookedRevenueExclGst, 0),
      impactLabel: `HHI ${conc.hhiScore} (${formatPercent(conc.top2SharePct)} Top-2)`,
      recommendedAction: 'Advance mid-market Qualification & Proposal deals in Zoho CRM to lower Top-2 dependency below 40%.',
      supportingData: top2Custs.map((c) => ({
        label: c.name,
        value: `${formatINRCompact(c.bookedRevenueExclGst)} · ${c.overdueAr > 0 ? `${formatINRCompact(c.overdueAr)} overdue` : 'Clean AR'}`,
      })),
      sourceSystem: 'TallyPrime + Zoho CRM',
      targetWorkspace: 'analytics',
      targetTab: 'customers',
      relatedCustomerId: top2Custs[0]?.customerId,
      isCrossSystem: true,
    });

    // 6. Collection Delay & Overdue AR Diagnosis
    const cd = diag.collectionDelays;
    if (cd.overdueReceivables > 0) {
      const topDebtor = cd.topDelinquentAccounts[0];
      insights.push({
        id: 'ins-overdue-ar',
        detector: 'overdue_receivables',
        category: 'risk',
        severity: cd.overdueSharePct > 45 || cd.bucket60PlusAmount > 5000000 ? 'critical' : 'high',
        title: `${formatINRCompact(cd.overdueReceivables)} (${formatPercent(cd.overdueSharePct)} of AR) overdue at ${cd.weightedAvgOverdueDays}d avg aging`,
        currentValueLabel: `${formatINRCompact(cd.overdueReceivables)} overdue`,
        previousValueLabel: `${formatINRCompact(cd.totalReceivables)} total AR · ${cd.avgDsoDays}d DSO`,
        absoluteChangeLabel: `${formatINRCompact(cd.bucket60PlusAmount)} in 60+d`,
        pctChangeLabel: `${formatPercent(cd.overdueSharePct)} overdue (${formatPercent(cd.avgCollectionEfficiencyPct)} eff.)`,
        mainContributors: cd.topDelinquentAccounts.slice(0, 3).map(
          (a) => `${a.name}: ${formatINRCompact(a.overdueAr)} (${a.maxOverdueDays}d vs ${a.paymentTermsDays}d terms)`
        ),
        whatHappened: `${formatINRCompact(cd.overdueReceivables)} sits >30 days overdue, with ${formatINRCompact(cd.bucket60PlusAmount)} aged beyond 60 days and average DSO stretching to ${cd.avgDsoDays} days.`,
        whyItHappened: `${topDebtor?.name} accounts for ${formatINRCompact(topDebtor?.overdueAr || 0)} (${topDebtor?.daysBeyondTerms || 0} days beyond ${topDebtor?.paymentTermsDays || 45}d contractual terms, ${formatPercent(topDebtor?.collectionEfficiencyRatioPct || 0)} billed realized).`,
        financialImpact: cd.overdueReceivables,
        impactLabel: `${formatINRCompact(cd.overdueReceivables)} locked`,
        recommendedAction: `Prioritize ${topDebtor?.name} and 60+d buckets via formal statement escalation before releasing new shipments.`,
        supportingData: [
          { label: '60+ Days Aged', value: formatINRCompact(cd.bucket60PlusAmount) },
          { label: 'Weighted Overdue Days', value: `${cd.weightedAvgOverdueDays} days` },
          { label: 'Collection Efficiency', value: formatPercent(cd.avgCollectionEfficiencyPct) },
        ],
        sourceSystem: 'TallyPrime',
        targetWorkspace: 'cashflow',
        targetTab: 'receivables',
        relatedCustomerId: topDebtor?.customerId,
      });
    }

    // 7. Sales Pipeline Bottleneck Analysis
    const pb = diag.pipelineBottleneck;
    if (pb.stalledPipelineValue > 0) {
      insights.push({
        id: 'ins-delayed-deals',
        detector: 'delayed_opportunities',
        category: 'opportunity',
        severity: pb.stalledSharePct > 35 ? 'high' : 'medium',
        title: `${formatINRCompact(pb.stalledPipelineValue)} (${formatPercent(pb.stalledSharePct)}) stalled at ${pb.bottleneckStage} (${pb.bottleneckDays}d avg)`,
        currentValueLabel: `${formatINRCompact(pb.stalledPipelineValue)} stalled`,
        previousValueLabel: `${formatINRCompact(pb.totalOpenPipeline)} open (${formatINRCompact(pb.weightedOpenPipeline)} wtd)`,
        absoluteChangeLabel: `${pb.stalledDeals.length} stalled deal(s)`,
        pctChangeLabel: `${formatPercent(pb.stalledSharePct)} of open pipeline`,
        mainContributors: pb.stalledDeals.slice(0, 3).map(
          (d) => `${d.dealName} (${d.customerName}): ${formatINRCompact(d.amount)} · ${d.daysInStage}d in ${d.stage}`
        ),
        whatHappened: `${pb.stalledDeals.length} active Zoho CRM opportunities worth ${formatINRCompact(pb.stalledPipelineValue)} face stage bottlenecks centered in ${pb.bottleneckStage} (${pb.bottleneckDays}d average stage age vs 30d target).`,
        whyItHappened: pb.stalledDeals.map((d) => `${d.customerName}: ${d.stallReason || 'Pending sign-off'}`).join(' | '),
        financialImpact: pb.stalledDeals.reduce((s, d) => s + d.weightedAmount, 0),
        impactLabel: `${formatINRCompact(pb.stalledPipelineValue)} stalled`,
        recommendedAction: `Schedule executive commercial/legal redline reviews on ${pb.stalledDeals[0]?.dealName} within 14 days.`,
        supportingData: pb.stalledDeals.slice(0, 3).map((d) => ({
          label: d.dealName,
          value: `${formatINRCompact(d.amount)} (${d.daysInStage}d)`,
        })),
        sourceSystem: 'Zoho CRM',
        targetWorkspace: 'revenue',
        targetTab: 'pipeline',
        relatedCustomerId: pb.stalledDeals[0]?.customerId,
      });
    }

    // 8. Working Capital Movement & Cash Shortfall Risk
    const wc = diag.workingCapitalMovement;
    const cfa = snapshot.cashFlowAnalytics;
    insights.push({
      id: 'ins-cash-risk',
      detector: 'cash_shortfall_risk',
      category: 'risk',
      severity: cfa.shortfallWeeksCount > 0 || wc.cccDays > 35 ? 'high' : 'medium',
      title:
        cfa.shortfallWeeksCount > 0
          ? `12W forecast flags ${cfa.shortfallWeeksCount} week(s) below ${formatINRCompact(cfa.minCashThreshold)} reserve (${formatINRCompact(cfa.minProjectedCash)} trough)`
          : `Working capital moved ${signedInr(wc.netMovement)} to ${formatINRCompact(wc.currentWorkingCapital)} (${wc.cccDays}d CCC)`,
      currentValueLabel: `${formatINRCompact(wc.currentWorkingCapital)} NWC (CR ${wc.currentRatio.toFixed(2)}x)`,
      previousValueLabel: `${formatINRCompact(wc.priorWorkingCapital)} prior NWC`,
      absoluteChangeLabel: signedInr(wc.netMovement),
      pctChangeLabel: `${wc.cccDays}d CCC (${wc.dsoDays}d DSO − ${wc.dpoDays}d DPO)`,
      mainContributors: [
        `Δ Cash: ${signedInr(wc.cashDelta)}`,
        `Δ Receivables: ${signedInr(wc.receivablesDelta)}`,
        `Δ Payables Impact: ${signedInr(wc.payablesDelta)}`,
      ],
      whatHappened: `Net working capital shifted ${signedInr(wc.netMovement)} to ${formatINRCompact(wc.currentWorkingCapital)}, while the 12-week cash model projects a ${cfa.minProjectedWeekLabel} trough of ${formatINRCompact(cfa.minProjectedCash)} vs ${formatINRCompact(cfa.minCashThreshold)} minimum safety buffer.`,
      whyItHappened: `Receivables tied up ${wc.dsoDays} days (vs ${wc.dpoDays} days payable cycle = ${wc.cccDays}d cash conversion gap), leaving ${cfa.shortfallWeeksCount} projected week(s) exposed to clustered vendor/GST disbursements.`,
      financialImpact: Math.max(snapshot.cashFlow.upcomingPaymentsTotal, Math.abs(wc.netMovement)),
      impactLabel: cfa.shortfallWeeksCount > 0 ? `${cfa.shortfallWeeksCount} shortfall wk(s)` : `${wc.cccDays}d CCC`,
      recommendedAction: 'Sequence non-urgent supplier payouts after >60d AR receipts to keep closing cash above safety buffer.',
      supportingData: [
        { label: 'Projected Trough', value: `${formatINRCompact(cfa.minProjectedCash)} (${cfa.minProjectedWeekLabel})` },
        { label: 'Safety Threshold', value: formatINRCompact(cfa.minCashThreshold) },
        { label: 'Working Capital Δ', value: signedInr(wc.netMovement) },
      ],
      sourceSystem: 'TallyPrime',
      targetWorkspace: 'cashflow',
      targetTab: 'overview',
    });

    // 9. Potential Duplicate Transactions Detector (Explicitly Candidate Only)
    if (diag.crossSystem.duplicatePaymentPairs.length > 0) {
      const pair = diag.crossSystem.duplicatePaymentPairs[0];
      insights.push({
        id: 'ins-dup-candidate',
        detector: 'potential_duplicate',
        category: 'risk',
        severity: 'medium',
        title: `Potential duplicate payment candidate: ${pair.vendorName} (${formatINRCompact(pair.amount)})`,
        currentValueLabel: `${formatINRCompact(pair.amount)} × 2 vouchers`,
        previousValueLabel: '1 expected vendor settlement',
        absoluteChangeLabel: `${formatINRCompact(pair.amount)} duplicate exposure`,
        pctChangeLabel: `${pair.daysApart}d apart`,
        mainContributors: [
          `${pair.firstPaymentId} (${pair.firstDate})`,
          `${pair.secondPaymentId} (${pair.secondDate})`,
        ],
        whatHappened: `Two settled TallyPrime vouchers (${pair.firstPaymentId} on ${pair.firstDate} and ${pair.secondPaymentId} on ${pair.secondDate}) match identically on vendor ${pair.vendorName} and ₹${pair.amount.toLocaleString('en-IN')}.`,
        whyItHappened: `Vouchers posted ${pair.daysApart} day(s) apart without distinct invoice reference differentiation — flagged strictly as a candidate for UTR verification, never classified as confirmed fraud.`,
        financialImpact: pair.amount,
        impactLabel: `${formatINRCompact(pair.amount)} to verify`,
        recommendedAction: 'Verify bank UTR numbers and vendor ledger balance in TallyPrime to confirm split batch vs duplicate posting.',
        supportingData: [
          { label: pair.firstPaymentId, value: `${pair.firstDate} · ${formatINRCompact(pair.amount)}` },
          { label: pair.secondPaymentId, value: `${pair.secondDate} · ${formatINRCompact(pair.amount)}` },
        ],
        sourceSystem: 'TallyPrime',
        targetWorkspace: 'analytics',
        targetTab: 'patterns',
      });
    }

    // --- CROSS-SYSTEM INTELLIGENT FINDINGS (TallyPrime × Zoho CRM) ---

    // 10. High-value sales opportunities tied to overdue customers
    const collisions = diag.crossSystem.salesOverdueCollisions;
    if (collisions.length > 0) {
      const totalPipe = collisions.reduce((s, c) => s + c.openPipeline, 0);
      const totalOverdue = collisions.reduce((s, c) => s + c.overdueAr, 0);
      const lead = collisions[0];
      insights.push({
        id: 'ins-cross-overdue-deal',
        detector: 'sales_overdue_collision',
        category: 'risk',
        severity: 'critical',
        isCrossSystem: true,
        title: `Cross-System: ${formatINRCompact(totalPipe)} open Zoho deals on ${collisions.length} overdue Tally account(s)`,
        currentValueLabel: `${formatINRCompact(totalPipe)} pipeline / ${formatINRCompact(totalOverdue)} overdue`,
        previousValueLabel: '0 overdue AR policy before expansion',
        absoluteChangeLabel: `${formatINRCompact(totalOverdue)} overdue holding ${formatINRCompact(totalPipe)}`,
        pctChangeLabel: `${formatPercent((totalPipe / (snapshot.totalOpenPipeline || 1)) * 100)} of open pipeline`,
        mainContributors: collisions.map(
          (c) => `${c.customerName}: ${formatINRCompact(c.openPipeline)} Zoho vs ${formatINRCompact(c.overdueAr)} Tally (${c.maxOverdueDays}d)`
        ),
        whatHappened: `Joining TallyPrime Sundry Debtors to Zoho CRM by shared Customer ID reveals ${collisions.length} account(s) holding ${formatINRCompact(totalOverdue)} in overdue invoices while negotiating ${formatINRCompact(totalPipe)} in new deals.`,
        whyItHappened: `${lead.customerName} carries ${formatINRCompact(lead.overdueAr)} overdue (${lead.maxOverdueDays}d max) concurrently with ${lead.dealNames.join(', ')} (${formatINRCompact(lead.openPipeline)}), creating a credit governance conflict.`,
        financialImpact: totalPipe + totalOverdue,
        impactLabel: `${formatINRCompact(totalPipe)} at credit hold`,
        recommendedAction: `Mandate minimum 60–70% overdue tranche clearance on ${lead.customerName} prior to commercial deal sign-off.`,
        supportingData: collisions.slice(0, 3).map((c) => ({
          label: c.customerName,
          value: `${formatINRCompact(c.overdueAr)} AR / ${formatINRCompact(c.openPipeline)} Deal`,
        })),
        sourceSystem: 'TallyPrime + Zoho CRM',
        targetWorkspace: 'analytics',
        targetTab: 'sales_to_cash',
        relatedCustomerId: lead.customerId,
      });
    }

    // 11. Customers with growing sales but declining collection efficiency
    const gDiv = diag.crossSystem.growthCollectionDivergence;
    if (gDiv.length > 0) {
      const lead = gDiv[0];
      insights.push({
        id: 'ins-cross-growth-coll',
        detector: 'growth_collection_divergence',
        category: 'risk',
        severity: 'high',
        isCrossSystem: true,
        title: `Cross-System: ${lead.customerName} grew ${formatSignedPercent(lead.revenueGrowthPct)} while collection rate fell to ${formatPercent(lead.collectionEfficiencyPct)}`,
        currentValueLabel: `${formatPercent(lead.collectionEfficiencyPct)} realized (${formatINRCompact(lead.overdueAr)} overdue)`,
        previousValueLabel: '92.0% benchmark realization',
        absoluteChangeLabel: `${formatINRCompact(lead.overdueAr)} uncollected`,
        pctChangeLabel: `${formatSignedPercent(lead.revenueGrowthPct)} sales growth vs ${formatPercent(lead.collectionEfficiencyPct - 92)} eff. gap`,
        mainContributors: gDiv.map(
          (g) => `${g.customerName}: ${formatSignedPercent(g.revenueGrowthPct)} rev growth · ${formatPercent(g.collectionEfficiencyPct)} collected`
        ),
        whatHappened: `${gDiv.length} fast-growing account(s) expanded sales volume while leaving ${formatINRCompact(gDiv.reduce((s, g) => s + g.overdueAr, 0))} unpaid past 30 days.`,
        whyItHappened: `${lead.customerName} increased billing by ${formatSignedPercent(lead.revenueGrowthPct)} (${formatINRCompact(lead.bookedRevenue)}), but only ${formatPercent(lead.collectionEfficiencyPct)} of billed value has been collected (${lead.maxOverdueDays}d max aging).`,
        financialImpact: gDiv.reduce((s, g) => s + g.overdueAr, 0),
        impactLabel: `${formatPercent(lead.collectionEfficiencyPct)} realized`,
        recommendedAction: `Tighten milestone billing splits (40% advance / 50% dispatch / 10% commissioning) for ${lead.customerName}.`,
        supportingData: gDiv.slice(0, 3).map((g) => ({
          label: g.customerName,
          value: `${formatSignedPercent(g.revenueGrowthPct)} rev · ${formatPercent(g.collectionEfficiencyPct)} cash`,
        })),
        sourceSystem: 'TallyPrime + Zoho CRM',
        targetWorkspace: 'analytics',
        targetTab: 'customers',
        relatedCustomerId: lead.customerId,
      });
    }

    // 12. Closed-Won CRM deals without mapped Tally accounting invoices
    const unbilled = diag.crossSystem.wonUnbilledDeals;
    if (unbilled.length > 0) {
      const totalUnbilled = unbilled.reduce((s, d) => s + d.amount, 0);
      insights.push({
        id: 'ins-cross-won-unbilled',
        detector: 'won_unbilled_deals',
        category: 'opportunity',
        severity: 'high',
        isCrossSystem: true,
        title: `Cross-System: ${unbilled.length} Closed-Won Zoho deal(s) (${formatINRCompact(totalUnbilled)}) lack Tally invoices`,
        currentValueLabel: `${formatINRCompact(totalUnbilled)} unbilled`,
        previousValueLabel: `${formatINRCompact(snapshot.closedWonValue)} total Closed Won`,
        absoluteChangeLabel: `${formatINRCompact(totalUnbilled)} billing gap`,
        pctChangeLabel: `${formatPercent((totalUnbilled / (snapshot.closedWonValue || 1)) * 100)} of Won deals`,
        mainContributors: unbilled.map(
          (u) => `${u.dealId} (${u.customerName}): ${formatINRCompact(u.amount)} won ${u.closedWonDate || ''}`
        ),
        whatHappened: `Strict relational matching (invoice.linkedDealId === deal.dealId) found ${unbilled.length} Closed-Won Zoho deal(s) worth ${formatINRCompact(totalUnbilled)} with zero mapped TallyPrime tax invoices.`,
        whyItHappened: `Either milestone dispatch/commissioning is pending in Tally billing, or invoice vouchers were entered without the Zoho Deal ID reference.`,
        financialImpact: totalUnbilled,
        impactLabel: `${formatINRCompact(totalUnbilled)} unbilled`,
        recommendedAction: `Verify dispatch readiness with Operations and issue Tally tax invoices tagged with ${unbilled.map((u) => u.dealId).join(', ')}.`,
        supportingData: unbilled.map((u) => ({
          label: `${u.dealId} · ${u.customerName}`,
          value: formatINRCompact(u.amount),
        })),
        sourceSystem: 'TallyPrime + Zoho CRM',
        targetWorkspace: 'analytics',
        targetTab: 'sales_to_cash',
        relatedCustomerId: unbilled[0]?.customerId,
        dataQualityNote: `Explicitly requires invoice.linkedDealId; ${diag.crossSystem.crmVsAccounting.directUnlinkedInvoiceCount} Direct Tally Orders also exist without Deal IDs.`,
      });
    }

    // 13. High-performing sales owners with overdue AR exposure
    const ownerAr = diag.crossSystem.ownerArExposure;
    if (ownerAr.length > 0) {
      const leadOwner = ownerAr[0];
      insights.push({
        id: 'ins-cross-owner-ar',
        detector: 'owner_ar_exposure',
        category: 'performance',
        severity: leadOwner.overdueToWonRatioPct > 40 ? 'high' : 'medium',
        isCrossSystem: true,
        title: `Cross-System: ${leadOwner.owner}'s accounts carry ${formatINRCompact(leadOwner.linkedOverdueAr)} overdue AR (${formatPercent(leadOwner.overdueToWonRatioPct)} of Won)`,
        currentValueLabel: `${formatINRCompact(leadOwner.linkedOverdueAr)} overdue AR`,
        previousValueLabel: `${formatINRCompact(leadOwner.closedWonValue)} Closed Won`,
        absoluteChangeLabel: `${formatINRCompact(leadOwner.openPipelineValue)} open pipe`,
        pctChangeLabel: `${formatPercent(leadOwner.overdueToWonRatioPct)} AR-to-Won ratio`,
        mainContributors: ownerAr.map(
          (o) => `${o.owner}: ${formatINRCompact(o.linkedOverdueAr)} overdue vs ${formatINRCompact(o.closedWonValue)} Won`
        ),
        whatHappened: `Joining Zoho account ownership to Tally debtor aging shows ${ownerAr.length} sales owner(s) managing accounts with ${formatINRCompact(ownerAr.reduce((s, o) => s + o.linkedOverdueAr, 0))} overdue receivables.`,
        whyItHappened: `${leadOwner.owner} holds ${formatINRCompact(leadOwner.closedWonValue)} in Closed-Won bookings and ${formatINRCompact(leadOwner.openPipelineValue)} open pipeline, but assigned accounts carry ${formatINRCompact(leadOwner.linkedOverdueAr)} overdue.`,
        financialImpact: leadOwner.linkedOverdueAr,
        impactLabel: `${formatINRCompact(leadOwner.linkedOverdueAr)} owner AR`,
        recommendedAction: `Tie ${leadOwner.owner}'s quarterly commission release on overdue accounts to invoice realization within 30 days.`,
        supportingData: ownerAr.map((o) => ({
          label: o.owner,
          value: `${formatINRCompact(o.linkedOverdueAr)} AR / ${formatINRCompact(o.closedWonValue)} Won`,
        })),
        sourceSystem: 'TallyPrime + Zoho CRM',
        targetWorkspace: 'revenue',
        targetTab: 'owners',
      });
    }

    // 14. Customers with declining historical revenue but active future opportunities
    const decPipe = diag.crossSystem.decliningRevActivePipeline;
    if (decPipe.length > 0) {
      const lead = decPipe[0];
      insights.push({
        id: 'ins-cross-dec-pipe',
        detector: 'declining_rev_active_pipeline',
        category: 'opportunity',
        severity: 'medium',
        isCrossSystem: true,
        title: `Cross-System: ${decPipe.length} declining-revenue account(s) hold ${formatINRCompact(decPipe.reduce((s, d) => s + d.openPipeline, 0))} recovery pipeline`,
        currentValueLabel: `${formatINRCompact(lead.currentRevenue)} rev (${formatSignedPercent(lead.revenueDeltaPct)})`,
        previousValueLabel: `${formatINRCompact(lead.priorRevenue)} prior rev`,
        absoluteChangeLabel: `${formatINRCompact(lead.openPipeline)} active pipeline`,
        pctChangeLabel: `${formatSignedPercent(lead.revenueDeltaPct)} rev shift`,
        mainContributors: decPipe.map(
          (d) => `${d.customerName}: ${formatSignedPercent(d.revenueDeltaPct)} billing vs ${formatINRCompact(d.openPipeline)} Zoho deal`
        ),
        whatHappened: `${lead.customerName} experienced a ${formatSignedPercent(lead.revenueDeltaPct)} billing drop (${formatINRCompact(lead.priorRevenue)} → ${formatINRCompact(lead.currentRevenue)}), yet holds ${formatINRCompact(lead.openPipeline)} in active Zoho CRM opportunities.`,
        whyItHappened: `Project capex cycles slowed historical repeat invoicing, while expansion upgrades are actively progressing in Zoho CRM.`,
        financialImpact: decPipe.reduce((s, d) => s + d.openPipeline, 0),
        impactLabel: `${formatINRCompact(decPipe.reduce((s, d) => s + d.openPipeline, 0))} recovery`,
        recommendedAction: `Conduct account win-back review with ${lead.owner} to convert active pipeline before fiscal close.`,
        supportingData: decPipe.map((d) => ({
          label: d.customerName,
          value: `${formatSignedPercent(d.revenueDeltaPct)} rev · ${formatINRCompact(d.openPipeline)} pipe`,
        })),
        sourceSystem: 'TallyPrime + Zoho CRM',
        targetWorkspace: 'analytics',
        targetTab: 'customers',
        relatedCustomerId: lead.customerId,
      });
    }

    // 15. CRM Expectations vs Tally Accounting Performance & Data Quality Gap
    const gap = diag.crossSystem.crmVsAccounting;
    const gapDiff = gap.weightedOpenPipeline - gap.bookedQuarterlyRunRate;
    insights.push({
      id: 'ins-cross-crm-gap',
      detector: 'crm_vs_accounting_gap',
      category: 'performance',
      severity: gapDiff < 0 ? 'medium' : 'positive',
      isCrossSystem: true,
      title: `CRM vs Accounting: ${formatINRCompact(gap.weightedOpenPipeline)} weighted pipeline vs ${formatINRCompact(gap.bookedQuarterlyRunRate)} qtr Tally run-rate`,
      currentValueLabel: `${formatINRCompact(gap.weightedOpenPipeline)} weighted Zoho`,
      previousValueLabel: `${formatINRCompact(gap.bookedQuarterlyRunRate)} qtr Tally baseline`,
      absoluteChangeLabel: `${signedInr(gapDiff)} coverage delta`,
      pctChangeLabel: `${(gap.weightedOpenPipeline / (gap.bookedQuarterlyRunRate || 1)).toFixed(2)}x coverage`,
      mainContributors: [
        `Linked Zoho-to-Tally Invoiced: ${formatINRCompact(gap.explicitlyLinkedInvoicedValue)}`,
        `Unmatched Direct Tally Orders: ${formatINRCompact(gap.directUnlinkedInvoiceValue)} (${gap.directUnlinkedInvoiceCount}/${gap.totalPeriodInvoiceCount} inv)`,
        `Closed-Won Awaiting Invoicing: ${formatINRCompact(gap.wonUnbilledValue)}`,
      ],
      whatHappened: `Probability-weighted Zoho CRM pipeline (${formatINRCompact(gap.weightedOpenPipeline)}) covers ${(gap.weightedOpenPipeline / (gap.bookedQuarterlyRunRate || 1)).toFixed(2)}x of historical quarterly Tally sales (${formatINRCompact(gap.bookedQuarterlyRunRate)}).`,
      whyItHappened: `${gap.directUnlinkedInvoiceCount} of ${gap.totalPeriodInvoiceCount} Tally invoices (${formatINRCompact(gap.directUnlinkedInvoiceValue)}) are Direct Tally Orders without a Zoho linkedDealId, explaining why CRM pipeline alone understates repeat spares/AMC billing.`,
      financialImpact: Math.abs(gapDiff),
      impactLabel: `${(gap.weightedOpenPipeline / (gap.bookedQuarterlyRunRate || 1)).toFixed(2)}x CRM cover`,
      recommendedAction: 'Enforce mandatory Zoho Deal ID tagging on Tally recurring/renewal invoices above ₹5 L to eliminate cross-system blind spots.',
      supportingData: [
        { label: 'Direct Orders (No Deal ID)', value: `${gap.directUnlinkedInvoiceCount} inv (${formatINRCompact(gap.directUnlinkedInvoiceValue)})` },
        { label: 'Explicitly Linked Inv', value: formatINRCompact(gap.explicitlyLinkedInvoicedValue) },
        { label: 'Unbilled Won Deals', value: formatINRCompact(gap.wonUnbilledValue) },
      ],
      sourceSystem: 'TallyPrime + Zoho CRM',
      targetWorkspace: 'analytics',
      targetTab: 'sales_to_cash',
      dataQualityNote: gap.dataQualityLimitations.join(' '),
    });

    return insights;
  },
};
