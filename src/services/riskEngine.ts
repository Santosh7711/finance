import {
  DashboardSnapshot,
  DynamicInsight,
  PrescriptiveSupportingRecord,
  RiskActionItem,
} from '../types/finsight';
import { formatINRCompact, formatPercent, formatSignedBps, formatSignedPercent } from '../utils/formatters';

function priorityFromSeverity(sev: RiskActionItem['severity']): RiskActionItem['priority'] {
  if (sev === 'critical') return 'P1';
  if (sev === 'high') return 'P2';
  if (sev === 'medium') return 'P3';
  return 'P4';
}

export const riskEngine = {
  buildActionQueue(snapshot: DashboardSnapshot, insights: DynamicInsight[]): RiskActionItem[] {
    const queue: RiskActionItem[] = [];

    // 1. Overdue Collection Recovery (top delinquent accounts with invoice drill-down)
    const overdueInvs = snapshot.invoices
      .filter((i) => i.outstandingAmount > 0 && i.overdueDays > 30)
      .sort((a, b) => b.overdueDays - a.overdueDays);
    if (overdueInvs.length > 0) {
      const topDebtor = [...snapshot.customerPerformance]
        .filter((c) => c.overdueAr > 0)
        .sort((a, b) => b.overdueAr - a.overdueAr)[0];
      const estRecovery = Math.round(snapshot.overdueReceivables * 0.7);
      const sev: RiskActionItem['severity'] =
        snapshot.overdueReceivables > 7500000 ? 'critical' : 'high';
      queue.push({
        id: 'PRESC-AR-RECOVERY',
        priority: priorityFromSeverity(sev),
        category: 'Overdue Collection Recovery',
        severity: sev,
        title: `Recover >30d overdue receivables led by ${topDebtor?.name || 'delinquent accounts'}`,
        financialImpact: snapshot.overdueReceivables,
        impactLabel: `Est. ~${formatINRCompact(estRecovery)} cash recovery`,
        impactQualification: `Illustrative cash release (70% of ${formatINRCompact(snapshot.overdueReceivables)} overdue AR); depends on counterparty settlement.`,
        evidence: `${overdueInvs.length} overdue Tally invoice(s) totaling ${formatINRCompact(snapshot.overdueReceivables)} (${formatPercent((snapshot.overdueReceivables / (snapshot.totalReceivables || 1)) * 100)} of AR); ${topDebtor?.name} holds ${formatINRCompact(topDebtor?.overdueAr || 0)} (${topDebtor?.maxOverdueDays || 0}d max).`,
        responsibleTeam: 'Finance AR & Account Owners',
        timeframe: 'Immediate (7–14 days)',
        suggestedAction: `Issue formal statements of account on ${overdueInvs.slice(0, 2).map((i) => i.invoiceId).join(', ')} and enforce tranche settlement before releasing linked Zoho expansions.`,
        sourceSystem: 'TallyPrime + Zoho CRM',
        targetWorkspace: 'cashflow',
        targetTab: 'receivables',
        relatedCustomerId: topDebtor?.customerId,
        supportingRecords: overdueInvs.map((inv): PrescriptiveSupportingRecord => ({
          id: inv.invoiceId,
          date: inv.dueDate,
          party: inv.customerName,
          reference: inv.linkedDealId ? `Deal ${inv.linkedDealId}` : 'Direct Tally Order',
          categoryOrLedger: inv.categoryId,
          status: 'Overdue',
          amount: inv.totalAmount,
          outstanding: inv.outstandingAmount,
          overdueDays: inv.overdueDays,
          source: 'TallyPrime',
          customerId: inv.customerId,
        })),
        defaultStatus: 'New',
      });
    }

    // 2. Expense Optimization (Abnormal Ledger Spikes)
    const anomLedgers = snapshot.ledgerExpenses.filter((l) => l.isAnomaly || l.variancePct > 8);
    if (anomLedgers.length > 0) {
      const totalOverrun = anomLedgers.reduce((s, l) => s + Math.max(0, l.varianceAmount), 0);
      const estSavings = Math.round(totalOverrun * 0.45);
      const topAnom = anomLedgers[0];
      const relatedBills = snapshot.vendorBills
        .filter((b) => anomLedgers.some((l) => l.ledgerId === b.ledgerId))
        .slice(0, 6);
      queue.push({
        id: 'PRESC-EXP-OPT',
        priority: 'P2',
        category: 'Expense Optimization',
        severity: 'high',
        title: `Curb abnormal spend in ${anomLedgers.map((l) => l.name).join(' & ')}`,
        financialImpact: totalOverrun,
        impactLabel: `Est. ~${formatINRCompact(estSavings)}/period run-rate savings`,
        impactQualification: `Illustrative cost-control target (45% of ${formatINRCompact(totalOverrun)} above-budget spend); subject to freight/contract renegotiation.`,
        evidence: `${topAnom.code} (${topAnom.name}) spent ${formatINRCompact(topAnom.actual)} vs ${formatINRCompact(topAnom.budget)} budget (+${formatPercent(topAnom.variancePct)}). ${topAnom.anomalyNote || ''}`.trim(),
        responsibleTeam: 'Supply Chain & Finance IT',
        timeframe: 'Within 15–30 days',
        suggestedAction: `Consolidate split freight dispatches into scheduled full-truckloads and require pre-PO CFO/IT approval for unbudgeted software batches.`,
        sourceSystem: 'TallyPrime',
        targetWorkspace: 'finance',
        targetTab: 'expenses',
        supportingRecords: relatedBills.map((b): PrescriptiveSupportingRecord => ({
          id: b.billId,
          date: b.issueDate,
          party: b.vendorName,
          reference: b.ledgerId,
          categoryOrLedger: b.ledgerId,
          status: b.status,
          amount: b.totalAmount,
          outstanding: b.outstandingAmount,
          overdueDays: b.overdueDays,
          source: 'TallyPrime',
        })),
        defaultStatus: 'New',
      });
    }

    // 3. Department Budget Overruns
    const overDepts = snapshot.departmentExpenses
      .filter((d) => d.variancePct > 2)
      .sort((a, b) => b.variancePct - a.variancePct);
    if (overDepts.length > 0) {
      const worstDept = overDepts[0];
      const overrunAmt = worstDept.actual - worstDept.budget;
      queue.push({
        id: 'PRESC-BUDGET-OVERRUN',
        priority: worstDept.variancePct > 10 ? 'P2' : 'P3',
        category: 'Budget Overrun Control',
        severity: worstDept.variancePct > 10 ? 'high' : 'medium',
        title: `Enforce cost-center cap on ${worstDept.departmentName} (${formatSignedPercent(worstDept.variancePct)})`,
        financialImpact: overrunAmt,
        impactLabel: `Est. ~${formatINRCompact(Math.round(overrunAmt * 0.5))} Q1 containment`,
        impactQualification: `Illustrative containment of 50% of ${formatINRCompact(overrunAmt)} overrun (unallocated corporate overheads excluded).`,
        evidence: `${worstDept.departmentName} (Head: ${worstDept.head}, ${worstDept.headcount} staff) logged ${formatINRCompact(worstDept.actual)} against ${formatINRCompact(worstDept.budget)} budget.`,
        responsibleTeam: `${worstDept.head} & FP&A`,
        timeframe: 'Within 30 days',
        suggestedAction: `Institute monthly variance sign-off gates on ${worstDept.departmentName} discretionary allocations before Q1 commitments.`,
        sourceSystem: 'TallyPrime',
        targetWorkspace: 'finance',
        targetTab: 'departments',
        supportingRecords: snapshot.payments.slice(0, 5).map((p): PrescriptiveSupportingRecord => ({
          id: p.paymentId,
          date: p.date,
          party: p.vendorName,
          reference: p.ledgerId,
          categoryOrLedger: worstDept.departmentName,
          status: p.status,
          amount: p.amount,
          source: 'TallyPrime',
        })),
        defaultStatus: 'Under Review',
      });
    }

    // 4. Low-Margin Segment / Category Mix Rebalancing
    const worstMarginCat = [...snapshot.categoryContributions].sort(
      (a, b) => a.marginDeltaBps - b.marginDeltaBps
    )[0];
    const bestMarginCat = [...snapshot.categoryContributions].sort(
      (a, b) => b.grossMarginPct - a.grossMarginPct
    )[0];
    if (worstMarginCat && (worstMarginCat.marginDeltaBps < -50 || worstMarginCat.grossMarginPct < 40)) {
      const marginGapVal = Math.round(
        (Math.abs(worstMarginCat.marginDeltaBps || 120) / 10000) * worstMarginCat.revenue
      );
      queue.push({
        id: 'PRESC-LOW-MARGIN',
        priority: 'P2',
        category: 'Low-Margin Segment Turnaround',
        severity: 'high',
        title: `Re-price ${worstMarginCat.categoryName} (${formatPercent(worstMarginCat.grossMarginPct)} GM, ${formatSignedBps(worstMarginCat.marginDeltaBps)})`,
        financialImpact: marginGapVal,
        impactLabel: `Est. ~${formatINRCompact(Math.round(marginGapVal * 0.6))} GP uplift potential`,
        impactQualification: `Illustrative gross margin lift from repricing & shifting 5% mix toward ${bestMarginCat.categoryName} (${formatPercent(bestMarginCat.grossMarginPct)} GM).`,
        evidence: `${worstMarginCat.categoryName} generates ${formatINRCompact(worstMarginCat.revenue)} (${formatPercent(worstMarginCat.sharePct)} share) at ${formatPercent(worstMarginCat.grossMarginPct)} GM vs ${formatPercent(worstMarginCat.priorMarginPct)} target/prior.`,
        responsibleTeam: 'Commercial Pricing & Procurement',
        timeframe: 'Next 30–45 days',
        suggestedAction: `Apply raw-material indexation clauses to new ${worstMarginCat.categoryName} quotes and incentivize sales reps on ${bestMarginCat.categoryName} bundles.`,
        sourceSystem: 'TallyPrime + Zoho CRM',
        targetWorkspace: 'analytics',
        targetTab: 'profitability',
        supportingRecords: snapshot.invoices
          .filter((i) => i.categoryId === worstMarginCat.categoryId)
          .slice(0, 6)
          .map((inv): PrescriptiveSupportingRecord => ({
            id: inv.invoiceId,
            date: inv.issueDate,
            party: inv.customerName,
            reference: worstMarginCat.categoryName,
            categoryOrLedger: inv.categoryId,
            status: inv.status,
            amount: inv.taxableAmount,
            outstanding: inv.outstandingAmount,
            source: 'TallyPrime',
            customerId: inv.customerId,
          })),
        defaultStatus: 'New',
      });
    }

    // 5. Delayed Sales Opportunities
    const stalledDeals = snapshot.deals.filter((d) => d.stalled && d.stage !== 'Closed Won' && d.stage !== 'Closed Lost');
    if (stalledDeals.length > 0) {
      const weightedStalled = stalledDeals.reduce(
        (s, d) => s + Math.round(d.amount * (d.probability / 100)),
        0
      );
      queue.push({
        id: 'PRESC-STALLED-DEALS',
        priority: 'P2',
        category: 'Delayed Sales Opportunities',
        severity: 'high',
        title: `Unblock ${stalledDeals.length} stalled Zoho deal(s) totaling ${formatINRCompact(snapshot.stalledPipelineValue)}`,
        financialImpact: weightedStalled,
        impactLabel: `Est. ~${formatINRCompact(weightedStalled)} weighted bookings`,
        impactQualification: `Probability-weighted Zoho CRM pipeline potential; closing depends on customer SLA/credit approval.`,
        evidence: stalledDeals
          .map((d) => `${d.dealName} (${d.customerName}, ${d.daysInStage}d in ${d.stage})`)
          .join('; '),
        responsibleTeam: 'Enterprise Sales & Legal',
        timeframe: 'Within 15 days',
        suggestedAction: `Escalate SLA/commercial redlines with account executives and clear prerequisite AR milestones.`,
        sourceSystem: 'TallyPrime + Zoho CRM',
        targetWorkspace: 'revenue',
        targetTab: 'pipeline',
        relatedCustomerId: stalledDeals[0]?.customerId,
        supportingRecords: stalledDeals.map((d): PrescriptiveSupportingRecord => ({
          id: d.dealId,
          date: d.expectedCloseDate,
          party: d.customerName,
          reference: `${d.stage} (${d.probability}%)`,
          categoryOrLedger: d.owner,
          status: 'Stalled',
          amount: d.amount,
          overdueDays: d.daysInStage,
          source: 'Zoho CRM',
          customerId: d.customerId,
        })),
        defaultStatus: 'Action Assigned',
      });
    }

    // 6. Customer Concentration Mitigation
    const concInsight = insights.find((i) => i.detector === 'customer_concentration');
    if (concInsight) {
      queue.push({
        id: 'PRESC-CONCENTRATION',
        priority: 'P4',
        category: 'Customer Concentration',
        severity: 'low',
        title: concInsight.title,
        financialImpact: concInsight.financialImpact,
        impactLabel: concInsight.impactLabel,
        impactQualification: 'Portfolio dependency exposure; diversifying mid-market pipeline reduces single-account shock.',
        evidence: concInsight.whatHappened,
        responsibleTeam: 'Enterprise Sales Leadership',
        timeframe: '60–90 day pipeline cycle',
        suggestedAction: concInsight.recommendedAction,
        sourceSystem: 'TallyPrime + Zoho CRM',
        targetWorkspace: 'analytics',
        targetTab: 'customers',
        relatedCustomerId: concInsight.relatedCustomerId,
        supportingRecords: snapshot.customerPerformance.slice(0, 4).map((c): PrescriptiveSupportingRecord => ({
          id: c.customerId,
          date: snapshot.periodLabel,
          party: c.name,
          reference: c.segment,
          categoryOrLedger: c.owner,
          status: c.overdueAr > 0 ? 'Overdue AR' : 'Active',
          amount: c.bookedRevenueExclGst,
          outstanding: c.outstandingAr,
          source: 'TallyPrime',
          customerId: c.customerId,
        })),
        defaultStatus: 'New',
      });
    }

    // 7. Working Capital & Cash Conversion Improvement
    const cfa = snapshot.cashFlowAnalytics;
    if (cfa.avgCccDays > 20 || cfa.avgDsoDays > 30) {
      const targetDsoDrop = Math.max(5, cfa.avgDsoDays - 30);
      const revPerDay = (snapshot.kpis.find((k) => k.id === 'revenue')?.value || 0) / ((snapshot.monthCount || 12) * 30);
      const estWcRelease = Math.round(revPerDay * targetDsoDrop);
      queue.push({
        id: 'PRESC-WORKING-CAPITAL',
        priority: 'P3',
        category: 'Working Capital Optimization',
        severity: 'medium',
        title: `Reduce ${cfa.avgDsoDays}d DSO & ${cfa.avgCccDays}d Cash Conversion Cycle toward 30d target`,
        financialImpact: estWcRelease,
        impactLabel: `Est. ~${formatINRCompact(estWcRelease)} liquidity release`,
        impactQualification: `Illustrative working capital release if DSO improves by ${targetDsoDrop} days (not guaranteed cash inflow).`,
        evidence: `DSO stands at ${cfa.avgDsoDays}d vs DPO ${cfa.avgDpoDays}d (${cfa.avgCccDays}d net cash gap); collection efficiency averaged ${formatPercent(cfa.avgCollectionEfficiencyPct)}.`,
        responsibleTeam: 'Treasury & Order-to-Cash',
        timeframe: '30–60 days',
        suggestedAction: `Shift new enterprise quotes to automated NEFT/RTGS milestone billing and align vendor credit terms to 45d.`,
        sourceSystem: 'TallyPrime',
        targetWorkspace: 'cashflow',
        targetTab: 'dso',
        supportingRecords: snapshot.invoices.filter((i) => i.outstandingAmount > 0).slice(0, 5).map((inv): PrescriptiveSupportingRecord => ({
          id: inv.invoiceId,
          date: inv.dueDate,
          party: inv.customerName,
          reference: `${inv.overdueDays}d aging`,
          categoryOrLedger: inv.categoryId,
          status: inv.status,
          amount: inv.totalAmount,
          outstanding: inv.outstandingAmount,
          overdueDays: inv.overdueDays,
          source: 'TallyPrime',
          customerId: inv.customerId,
        })),
        defaultStatus: 'New',
      });
    }

    // 8. Upcoming Cash Shortfall Risk
    if (cfa.shortfallWeeksCount > 0 || snapshot.cashFlow.upcomingPaymentsTotal > snapshot.cashPosition.totalCash * 0.25) {
      const shortfallGap = Math.max(0, cfa.minCashThreshold - cfa.minProjectedCash);
      const sev: RiskActionItem['severity'] = cfa.shortfallWeeksCount > 0 ? 'high' : 'medium';
      queue.push({
        id: 'PRESC-CASH-SHORTFALL',
        priority: priorityFromSeverity(sev),
        category: 'Upcoming Cash Shortfall Buffer',
        severity: sev,
        title:
          cfa.shortfallWeeksCount > 0
            ? `Protect ${cfa.minProjectedWeekLabel} cash trough (${formatINRCompact(cfa.minProjectedCash)} vs ${formatINRCompact(cfa.minCashThreshold)} floor)`
            : `Align ${formatINRCompact(snapshot.cashFlow.upcomingPaymentsTotal)} near-term payables with AR inflows`,
        financialImpact: Math.max(shortfallGap, snapshot.cashFlow.upcomingPaymentsTotal),
        impactLabel:
          cfa.shortfallWeeksCount > 0
            ? `${formatINRCompact(shortfallGap)} buffer deficit`
            : `${formatINRCompact(snapshot.cashFlow.upcomingPaymentsTotal)} scheduled out`,
        impactQualification: `Projected weekly liquidity stress based on scheduled AP/GST dates vs baseline AR receipts.`,
        evidence: `12-week treasury projection shows ${cfa.shortfallWeeksCount} week(s) dipping below ${formatINRCompact(cfa.minCashThreshold)} minimum safety buffer (lowest point: ${formatINRCompact(cfa.minProjectedCash)}).`,
        responsibleTeam: 'Treasury & Accounts Payable',
        timeframe: 'Immediate (Next 2–3 weeks)',
        suggestedAction: `Defer non-critical vendor bills in Week 2–3 until >60d overdue customer receipts settle.`,
        sourceSystem: 'TallyPrime',
        targetWorkspace: 'cashflow',
        targetTab: 'payables',
        supportingRecords: snapshot.vendorBills.filter((b) => b.outstandingAmount > 0).slice(0, 6).map((b): PrescriptiveSupportingRecord => ({
          id: b.billId,
          date: b.dueDate,
          party: b.vendorName,
          reference: b.gstItcEligible ? 'ITC Eligible' : 'GSTR-2B Hold',
          categoryOrLedger: b.ledgerId,
          status: b.status,
          amount: b.totalAmount,
          outstanding: b.outstandingAmount,
          overdueDays: b.overdueDays,
          source: 'TallyPrime',
        })),
        defaultStatus: 'New',
      });
    }

    // 9. Potential Duplicate Payment Verification (NEVER classified as confirmed fraud)
    const dupInsight = insights.find((i) => i.detector === 'potential_duplicate');
    if (dupInsight) {
      const pairPayments = snapshot.payments.filter((p) => p.amount === dupInsight.financialImpact);
      queue.push({
        id: 'PRESC-DUP-VERIFY',
        priority: 'P3',
        category: 'Potential Duplicate Candidate',
        severity: 'medium',
        title: dupInsight.title,
        financialImpact: dupInsight.financialImpact,
        impactLabel: `${formatINRCompact(dupInsight.financialImpact)} to verify`,
        impactQualification: 'Candidate verification only — could represent a valid split batch; NOT classified as confirmed fraud.',
        evidence: dupInsight.whyItHappened,
        responsibleTeam: 'Finance & Accounts Payable Audit',
        timeframe: 'Within 7 days',
        suggestedAction: dupInsight.recommendedAction,
        sourceSystem: 'TallyPrime',
        targetWorkspace: 'analytics',
        targetTab: 'patterns',
        supportingRecords: pairPayments.map((p): PrescriptiveSupportingRecord => ({
          id: p.paymentId,
          date: p.date,
          party: p.vendorName,
          reference: 'Exact Amount Match Candidate',
          categoryOrLedger: p.ledgerId,
          status: p.status,
          amount: p.amount,
          source: 'TallyPrime',
        })),
        isCandidateOnly: true,
        defaultStatus: 'Under Review',
      });
    }

    // 10. GST ITC Compliance Hold Risk
    if (snapshot.gstSummary.blockedItcRisk > 0) {
      const flaggedVendors = snapshot.vendors.filter((v) => !v.gstCompliant);
      const flaggedBills = snapshot.vendorBills.filter((b) => !b.gstItcEligible);
      queue.push({
        id: 'PRESC-GST-ITC',
        priority: 'P3',
        category: 'GST Compliance & ITC Protection',
        severity: 'medium',
        title: `Protect ${formatINRCompact(snapshot.gstSummary.blockedItcRisk)} GST Input Credit across non-compliant vendors`,
        financialImpact: snapshot.gstSummary.blockedItcRisk,
        impactLabel: `Est. ~${formatINRCompact(snapshot.gstSummary.blockedItcRisk)} ITC protection`,
        impactQualification: 'Eligible upon vendor GSTR-1 reconciliation restoring GSTR-2B match.',
        evidence: `${flaggedVendors.map((v) => v.name).join(', ')} flagged non-compliant in TallyPrime GSTR-2B check across ${flaggedBills.length} bill(s).`,
        responsibleTeam: 'Tax & Statutory Compliance',
        timeframe: 'Before GSTR-3B filing cycle',
        suggestedAction: 'Hold balance vendor release until GSTR-1 return reflects eligible tax credit.',
        sourceSystem: 'TallyPrime',
        targetWorkspace: 'finance',
        targetTab: 'gst',
        supportingRecords: flaggedBills.map((b): PrescriptiveSupportingRecord => ({
          id: b.billId,
          date: b.dueDate,
          party: b.vendorName,
          reference: 'GSTR-2B Mismatch',
          categoryOrLedger: b.ledgerId,
          status: b.status,
          amount: b.totalAmount,
          outstanding: b.outstandingAmount,
          source: 'TallyPrime',
        })),
        defaultStatus: 'Action Assigned',
      });
    }

    const priorityRank: Record<RiskActionItem['priority'], number> = {
      P1: 0,
      P2: 1,
      P3: 2,
      P4: 3,
    };

    return queue.sort(
      (a, b) => priorityRank[a.priority] - priorityRank[b.priority] || b.financialImpact - a.financialImpact
    );
  },
};
