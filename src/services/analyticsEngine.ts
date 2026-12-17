import {
  computeDashboardSnapshot,
  finSightDataProvider,
  searchCompanyEntities,
} from './analyticsService';
import {
  DashboardSnapshot,
  ExplainableTopic,
  GlobalFilterState,
  KpiMetric,
} from '../types/finsight';
import {
  formatINRCompact,
  formatPercent,
  formatSignedBps,
  formatSignedPercent,
} from '../utils/formatters';

export { computeDashboardSnapshot, finSightDataProvider, searchCompanyEntities };

export function enrichTopicExplanation(topic: ExplainableTopic): ExplainableTopic {
  if (topic.whatChanged && topic.whatContributed && topic.whyItMatters && topic.nextInvestigation) {
    return topic;
  }

  const topDrivers = topic.contributingFactors
    .slice(0, 3)
    .map((f) => `${f.factor} (${f.impact})`)
    .join('; ');

  const id = topic.id;
  let whyItMatters =
    'Tracking exact ledger-to-CRM variance prevents late detection of margin erosion, working capital lock-up, or pipeline slippage.';
  let nextInvestigation = `Review the supporting ${topic.source} records below and trigger a targeted drill-down on the largest negative contributor.`;
  let causationNote =
    'Ledger and CRM figures establish observed operational deltas and factor attribution; causal root-cause requires verifying underlying PO approvals, customer payment commitments, or vendor agreements.';

  if (id.includes('revenue') || id.includes('rev-')) {
    whyItMatters =
      'Top-line scale only translates into resilient cash flow if category mix protects gross margin and invoices convert on time.';
    nextInvestigation =
      'Compare category growth against direct COGS margin drift and verify whether top accounts hold overdue balances before booking renewals.';
    causationNote =
      'Category revenue sums reconcile exactly to TallyPrime sales ledgers (4001), while volume changes reflect both unit demand and contract timing—not isolated price elasticity.';
  } else if (id.includes('gp') || id.includes('netProfit') || id.includes('netMargin') || id.includes('sankey-profit') || id.includes('bi-performance')) {
    whyItMatters =
      'Profitability divergence between gross margin and net PAT reveals whether margin leakage stems from direct input costs (COGS) or controllable indirect operating expenses.';
    nextInvestigation =
      'Audit negative gross margin drift categories alongside anomalous indirect ledgers (Freight/Cloud) while keeping unallocated corporate costs (6095) isolated.';
    causationNote =
      'Unallocated corporate overheads (6095) are held strictly at entity level; customer or department views do not establish causal allocation of shared corporate expenses.';
  } else if (id.includes('cash') || id.includes('cf-')) {
    whyItMatters =
      'Positive P&L profit does not guarantee liquidity when receivables stretch past 60 days or GST/supplier outflows cluster in the same week.';
    nextInvestigation =
      'Sequence upcoming vendor disbursements behind >60-day customer collections and monitor trough weeks against the minimum treasury reserve threshold.';
    causationNote =
      'Projected weekly cash curves combine confirmed Tally balances with scheduled AR/AP due dates; actual timing depends on counterparty settlement behavior.';
  } else if (id.includes('ar') || id.includes('aging')) {
    whyItMatters =
      'Receivables aging beyond 60 days directly extend the Cash Conversion Cycle and lock liquidity that would otherwise fund operations.';
    nextInvestigation =
      'Cross-check >60-day delinquent debtors against open Zoho CRM deals and enforce tranche settlement before releasing new contracts.';
    causationNote =
      'Overdue aging tracks invoice due dates against the reporting anchor; dispute vs credit-hold causes require reviewing CRM escalation logs.';
  } else if (id.includes('pipeline') || id.includes('s2c')) {
    whyItMatters =
      'Unweighted open pipeline overstates near-term revenue visibility when late-stage deals stall or sit on credit-held accounts.';
    nextInvestigation =
      'Audit deals stalled >30 days in Negotiation, reconcile Closed-Won deals missing a Tally linkedDealId, and enforce AR clearance on at-risk accounts.';
    causationNote =
      'Zoho CRM deal probabilities are stage-based estimates, not guaranteed TallyPrime sales; direct Tally orders without linkedDealId are kept separate.';
  } else if (id.includes('correlation') || id.includes('boxplot')) {
    whyItMatters =
      'Statistical correlation and 1.5×IQR outlier bounds isolate genuine month-to-month anomalies from normal seasonal variance.';
    nextInvestigation =
      'Inspect outlier vouchers and lagged cash conversion metrics before attributing cause across revenue, expenses, and collections.';
    causationNote =
      'Pearson r measures linear co-movement only—correlation across monthly periods does not prove causation due to credit-term lags and seasonality.';
  }

  return {
    ...topic,
    whatChanged:
      topic.whatChanged ||
      `Observed ${topic.currentValue} vs ${topic.comparisonValue} (${topic.comparisonLabel}: ${topic.deltaSummary}).`,
    whatContributed:
      topic.whatContributed ||
      (topDrivers
        ? `Primary drivers: ${topDrivers}.`
        : topic.calculationSteps.slice(0, 2).join(' · ')),
    whyItMatters: topic.whyItMatters || whyItMatters,
    nextInvestigation: topic.nextInvestigation || nextInvestigation,
    causationNote: topic.causationNote || causationNote,
  };
}

const rawAnalyticsEngine = {
  getSnapshot(filters: GlobalFilterState): DashboardSnapshot {
    return computeDashboardSnapshot(filters);
  },

  explainKpi(kpi: KpiMetric, snapshot: DashboardSnapshot): ExplainableTopic {
    const revKpi = snapshot.kpis.find((k) => k.id === 'revenue')!;
    const gpKpi = snapshot.kpis.find((k) => k.id === 'grossProfit')!;
    const npKpi = snapshot.kpis.find((k) => k.id === 'netProfit')!;

    if (kpi.id === 'revenue') {
      return {
        id: 'explain-revenue',
        title: 'Total Revenue (GST Exclusive)',
        source: 'TallyPrime · Sales Accounts (4001)',
        currentValue: kpi.formattedValue,
        formula: 'Sum of Monthly Taxable Sales across all Business Categories (Excl. GST)',
        calculationSteps: snapshot.categoryContributions.map(
          (c) => `${c.categoryName}: ${formatINRCompact(c.revenue)} (${formatPercent(c.sharePct)} share)`
        ),
        comparisonLabel: snapshot.comparisonLabel,
        comparisonValue: formatINRCompact(kpi.comparisonValue),
        deltaSummary: kpi.deltaLabel,
        contributingFactors: snapshot.categoryContributions.slice(0, 3).map((c) => ({
          factor: c.categoryName,
          impact: `${formatINRCompact(c.revenue)} (${formatPercent(c.sharePct)})`,
          direction: c.marginDeltaBps >= 0 ? 'positive' : 'neutral',
        })),
        supportingRecords: snapshot.invoices.slice(0, 4).map((inv) => ({
          label: `${inv.invoiceId} · ${inv.customerName}`,
          detail: `Issued ${inv.issueDate} · ${inv.status}`,
          value: formatINRCompact(inv.taxableAmount),
        })),
        followUpPrompt: `Break down revenue drivers and category margins for ${snapshot.periodLabel}.`,
      };
    }

    if (kpi.id === 'grossProfit') {
      const cogs = revKpi.value - gpKpi.value;
      return {
        id: 'explain-gp',
        title: 'Gross Profit',
        source: 'TallyPrime · Sales minus Direct COGS',
        currentValue: kpi.formattedValue,
        formula: 'Gross Profit = Revenue (GST Excl.) − Direct Material & Job Work COGS',
        calculationSteps: [
          `Total Revenue (GST Excl.): ${revKpi.formattedValue}`,
          `Less Direct COGS (5001 & 5008): −${formatINRCompact(cogs)}`,
          `Equals Gross Profit: ${gpKpi.formattedValue} (${formatPercent((gpKpi.value / (revKpi.value || 1)) * 100)} GM)`,
        ],
        comparisonLabel: snapshot.comparisonLabel,
        comparisonValue: formatINRCompact(kpi.comparisonValue),
        deltaSummary: kpi.deltaLabel,
        contributingFactors: snapshot.categoryContributions.map((c) => ({
          factor: `${c.categoryName} Margin Drift`,
          impact: `${formatPercent(c.grossMarginPct)} (${formatSignedBps(c.marginDeltaBps)})`,
          direction: c.marginDeltaBps >= 0 ? 'positive' : 'negative',
        })),
        supportingRecords: snapshot.categoryContributions.map((c) => ({
          label: c.categoryName,
          detail: `Target vs Actual GM`,
          value: formatINRCompact(c.grossProfit),
        })),
        followUpPrompt: 'Why did gross margin shift across business categories?',
      };
    }

    if (kpi.id === 'netProfit' || kpi.id === 'netMargin') {
      const opex = snapshot.departmentExpenses.reduce((s, d) => s + d.actual, 0);
      const unalloc = snapshot.unallocatedCorporateCost;
      const ebitda = gpKpi.value - opex - unalloc;
      const da = ebitda - npKpi.value;
      return {
        id: `explain-${kpi.id}`,
        title: kpi.id === 'netMargin' ? 'Net Profit Margin (%)' : 'Net Profit (PAT)',
        source: 'TallyPrime · Full P&L Waterfall',
        currentValue: kpi.formattedValue,
        formula:
          kpi.id === 'netMargin'
            ? 'Net Margin = (Net Profit ÷ Revenue GST Excl.) × 100'
            : 'Net Profit = Gross Profit − Dept Opex − Unallocated Corporate − Interest & Dep.',
        calculationSteps: [
          `Gross Profit: ${gpKpi.formattedValue}`,
          `Less Allocated Dept Opex: −${formatINRCompact(opex)}`,
          `Less Unallocated Corporate Costs: −${formatINRCompact(unalloc)}`,
          `Less Interest & Depreciation: −${formatINRCompact(da)}`,
          `Net Profit (PAT): ${npKpi.formattedValue} (${formatPercent((npKpi.value / (revKpi.value || 1)) * 100)})`,
        ],
        comparisonLabel: snapshot.comparisonLabel,
        comparisonValue: kpi.isPercentage
          ? formatPercent(kpi.comparisonValue)
          : formatINRCompact(kpi.comparisonValue),
        deltaSummary: kpi.deltaLabel,
        contributingFactors: [
          ...snapshot.ledgerExpenses
            .filter((l) => l.isAnomaly)
            .map((l) => ({
              factor: `${l.name} Variance`,
              impact: `${formatSignedPercent(l.variancePct)} (${formatINRCompact(l.varianceAmount)})`,
              direction: 'negative' as const,
            })),
          {
            factor: 'Unallocated Corporate Overheads',
            impact: formatINRCompact(unalloc),
            direction: 'neutral',
          },
        ],
        supportingRecords: snapshot.ledgerExpenses.slice(0, 4).map((l) => ({
          label: `${l.code} · ${l.name}`,
          detail: `Budget ${formatINRCompact(l.budget)}`,
          value: formatINRCompact(l.actual),
        })),
        followUpPrompt: 'Why did net profit decline or compress this period?',
      };
    }

    if (kpi.id === 'cashBalance') {
      return {
        id: 'explain-cash',
        title: 'Closing Cash & Bank Balance',
        source: 'TallyPrime · Bank & Liquid Treasury Ledgers',
        currentValue: kpi.formattedValue,
        formula: 'Closing Cash = Opening Cash + Operating Inflows − Operating & Tax Outflows',
        calculationSteps: [
          `Opening Cash: ${formatINRCompact(snapshot.cashFlow.openingCash)}`,
          `Plus Cash Inflows: +${formatINRCompact(snapshot.cashFlow.totalInflows)}`,
          `Less Cash Outflows: −${formatINRCompact(snapshot.cashFlow.totalOutflows)}`,
          `Closing Cash (Diff ₹${snapshot.cashFlow.reconciliationDiff}): ${kpi.formattedValue}`,
        ],
        comparisonLabel: snapshot.comparisonLabel,
        comparisonValue: formatINRCompact(kpi.comparisonValue),
        deltaSummary: kpi.deltaLabel,
        contributingFactors: snapshot.cashPosition.bankAccounts.map((b) => ({
          factor: `${b.bankName} (${b.accountType})`,
          impact: formatINRCompact(b.balance),
          direction: 'positive',
        })),
        supportingRecords: snapshot.receipts.slice(0, 4).map((r) => ({
          label: `${r.receiptId} (${r.mode})`,
          detail: `Date ${r.date} · Ref ${r.invoiceId}`,
          value: `+${formatINRCompact(r.amount)}`,
        })),
        followUpPrompt: 'What is our projected 3-month cash position?',
      };
    }

    if (kpi.id === 'receivables') {
      return {
        id: 'explain-ar',
        title: 'Open Trade Receivables (Sundry Debtors)',
        source: 'TallyPrime · Sundry Debtors Aging',
        currentValue: kpi.formattedValue,
        formula: 'Total Receivables = Sum of Open Invoice Balances (GST Inclusive) across Aging Buckets',
        calculationSteps: snapshot.receivableAging.map(
          (b) => `${b.bucket}: ${formatINRCompact(b.amount)} (${b.invoiceCount} invoices)`
        ),
        comparisonLabel: snapshot.comparisonLabel,
        comparisonValue: formatINRCompact(kpi.comparisonValue),
        deltaSummary: kpi.deltaLabel,
        contributingFactors: snapshot.customerPerformance
          .filter((c) => c.overdueAr > 0)
          .slice(0, 3)
          .map((c) => ({
            factor: `${c.name} (${c.maxOverdueDays}d max)`,
            impact: `${formatINRCompact(c.overdueAr)} overdue`,
            direction: 'negative',
          })),
        supportingRecords: snapshot.invoices
          .filter((i) => i.outstandingAmount > 0)
          .slice(0, 4)
          .map((i) => ({
            label: `${i.invoiceId} · ${i.customerName}`,
            detail: `Due ${i.dueDate} (${i.overdueDays}d overdue)`,
            value: formatINRCompact(i.outstandingAmount),
          })),
        followUpPrompt: 'Which customers have the highest overdue amounts?',
      };
    }

    // pipeline
    return {
      id: 'explain-pipeline',
      title: 'Open Zoho CRM Sales Pipeline',
      source: 'Zoho CRM · Active Opportunities',
      currentValue: kpi.formattedValue,
      formula: 'Open Pipeline = Sum of Active Deals (Excluding Closed Won & Closed Lost)',
      calculationSteps: [
        ...snapshot.pipelineStages
          .filter((s) => s.stage !== 'Closed Won')
          .map((s) => `${s.stage} (${s.dealCount} deals): ${formatINRCompact(s.totalValue)}`),
        `Probability-Weighted Forecast: ${formatINRCompact(snapshot.weightedOpenPipeline)}`,
      ],
      comparisonLabel: 'vs prior snapshot',
      comparisonValue: formatINRCompact(kpi.comparisonValue),
      deltaSummary: kpi.deltaLabel,
      contributingFactors: [
        {
          factor: 'Stalled / Credit-Held Pipeline',
          impact: formatINRCompact(snapshot.stalledPipelineValue),
          direction: snapshot.stalledPipelineValue > 0 ? 'negative' : 'positive',
        },
        {
          factor: 'Weighted Conversion Forecast',
          impact: formatINRCompact(snapshot.weightedOpenPipeline),
          direction: 'positive',
        },
      ],
      supportingRecords: snapshot.deals
        .filter((d) => d.stage !== 'Closed Won' && d.stage !== 'Closed Lost')
        .slice(0, 4)
        .map((d) => ({
          label: `${d.dealId} · ${d.dealName}`,
          detail: `${d.customerName} · ${d.stage} (${d.probability}%)`,
          value: formatINRCompact(d.amount),
        })),
      followUpPrompt: 'Which sales opportunities have collection risks?',
    };
  },

  explainChart(chartId: string, snapshot: DashboardSnapshot): ExplainableTopic {
    if (chartId === 'trend') {
      const revKpi = snapshot.kpis.find((k) => k.id === 'revenue')!;
      const npKpi = snapshot.kpis.find((k) => k.id === 'netProfit')!;
      return {
        id: 'chart-trend',
        title: 'Revenue vs Expenses & Net Profit Trend',
        source: 'TallyPrime Monthly P&L Vouchers',
        currentValue: `${revKpi.formattedValue} Rev · ${npKpi.formattedValue} PAT`,
        formula: 'Monthly Net Profit = Monthly GST-Excl Revenue − (COGS + Dept Opex + Unallocated + D&A/Int)',
        calculationSteps: [
          `Period spans ${snapshot.monthCount} months (${snapshot.periodLabel})`,
          `Peak revenue month: ${[...snapshot.monthlySeries].sort((a, b) => b.revenue - a.revenue)[0]?.label}`,
          `Peak expense month: ${[...snapshot.monthlySeries].sort((a, b) => b.expenses - a.expenses)[0]?.label}`,
        ],
        comparisonLabel: snapshot.comparisonLabel,
        comparisonValue: formatINRCompact(revKpi.comparisonValue),
        deltaSummary: `${revKpi.deltaLabel} · Net PAT ${npKpi.deltaLabel}`,
        contributingFactors: [
          {
            factor: 'Top Revenue Category',
            impact: `${snapshot.categoryContributions[0].categoryName} (${formatINRCompact(snapshot.categoryContributions[0].revenue)})`,
            direction: 'positive',
          },
          {
            factor: 'Highest Expense Department',
            impact: `${snapshot.departmentExpenses[0].departmentName} (${formatSignedPercent(snapshot.departmentExpenses[0].variancePct)} vs budget)`,
            direction: snapshot.departmentExpenses[0].variancePct > 5 ? 'negative' : 'neutral',
          },
        ],
        supportingRecords: snapshot.monthlySeries.slice(-4).map((m) => ({
          label: m.label,
          detail: `Expenses ${formatINRCompact(m.expenses)}`,
          value: `${formatINRCompact(m.revenue)} Rev / ${formatINRCompact(m.netProfit)} PAT`,
        })),
        followUpPrompt: 'How is our business performing overall?',
      };
    }

    if (chartId === 'aging') {
      return this.explainKpi(snapshot.kpis.find((k) => k.id === 'receivables')!, snapshot);
    }

    if (chartId === 'pipeline') {
      return this.explainKpi(snapshot.kpis.find((k) => k.id === 'pipeline')!, snapshot);
    }

    if (chartId === 'category') {
      return this.explainKpi(snapshot.kpis.find((k) => k.id === 'grossProfit')!, snapshot);
    }

    if (chartId === 'rev-waterfall') {
      const revKpi = snapshot.kpis.find((k) => k.id === 'revenue')!;
      const ra = snapshot.revenueAnalytics;
      return {
        id: 'chart-rev-waterfall',
        title: 'Revenue Decomposition Bridge',
        source: 'TallyPrime · Sales Ledgers by Category',
        currentValue: revKpi.formattedValue,
        formula: `Current Revenue = Comparison Baseline (${formatINRCompact(revKpi.comparisonValue)}) + Σ(Category Revenue Deltas)`,
        calculationSteps: ra.decompositionWaterfall.map(
          (s) => `${s.label}: ${s.value >= 0 && !s.isTotal ? '+' : ''}${formatINRCompact(s.value)} (Running: ${formatINRCompact(s.end)})`
        ),
        comparisonLabel: snapshot.comparisonLabel,
        comparisonValue: formatINRCompact(revKpi.comparisonValue),
        deltaSummary: revKpi.deltaLabel,
        contributingFactors: snapshot.categoryContributions.map((c) => ({
          factor: c.categoryName,
          impact: `${formatINRCompact(c.revenue)} · ${formatPercent(c.grossMarginPct)} GM`,
          direction: c.marginDeltaBps >= 0 ? 'positive' : 'negative',
        })),
        supportingRecords: snapshot.invoices.slice(0, 4).map((inv) => ({
          label: `${inv.invoiceId} · ${inv.customerName}`,
          detail: `${inv.categoryId} · Issued ${inv.issueDate}`,
          value: formatINRCompact(inv.taxableAmount),
        })),
        followUpPrompt: `Explain what drove our ${snapshot.comparisonLabel} revenue variance by category.`,
      };
    }

    if (chartId === 'rev-pareto') {
      const ra = snapshot.revenueAnalytics;
      return {
        id: 'chart-rev-pareto',
        title: 'Customer Revenue Pareto (80/20) & Concentration',
        source: 'TallyPrime · Customer Taxable Invoices',
        currentValue: `${ra.vitalFewCount} accounts = ${formatPercent(ra.vitalFewSharePct)} rev`,
        formula: 'Cumulative Share % = Σ(Customer Revenue descending) ÷ Total Invoiced Customer Revenue',
        calculationSteps: ra.customerPareto.map(
          (c, i) => `#${i + 1} ${c.shortName}: ${formatINRCompact(c.bookedRevenue)} (${formatPercent(c.sharePct)} share · ${formatPercent(c.cumulativePct)} cum.)`
        ),
        comparisonLabel: '80% Concentration Rule',
        comparisonValue: `${ra.vitalFewCount} of ${ra.customerPareto.length} customers`,
        deltaSummary: `${formatPercent(ra.vitalFewSharePct)} concentrated`,
        contributingFactors: ra.customerPareto.slice(0, 3).map((c) => ({
          factor: c.name,
          impact: `${formatPercent(c.sharePct)} share · ${c.overdueAr > 0 ? `${formatINRCompact(c.overdueAr)} overdue` : 'Clean AR'}`,
          direction: c.overdueAr > 0 ? 'negative' : 'positive',
        })),
        supportingRecords: ra.customerPareto.slice(0, 4).map((c) => ({
          label: c.name,
          detail: `${c.segment} · ${c.owner}`,
          value: formatINRCompact(c.bookedRevenue),
        })),
        followUpPrompt: 'Analyze our customer revenue concentration and top-account credit risk.',
      };
    }

    if (chartId === 'rev-scatter') {
      const ra = snapshot.revenueAnalytics;
      return {
        id: 'chart-rev-scatter',
        title: 'Customer Revenue vs Margin & Receivables Risk',
        source: 'TallyPrime Debtors + Category GP Margins',
        currentValue: `${formatPercent(ra.avgCustomerMarginPct)} avg GM`,
        formula: 'Account Margin % = Σ(Invoice Taxable × Category GM%) ÷ Account Revenue (with segment terms adjustment)',
        calculationSteps: ra.customerPareto.map(
          (c) => `${c.shortName}: ${formatINRCompact(c.bookedRevenue)} rev · ${formatPercent(c.grossMarginPct)} GM · ${formatINRCompact(c.outstandingAr)} AR`
        ),
        comparisonLabel: 'Portfolio Avg',
        comparisonValue: `${formatINRCompact(ra.avgCustomerRevenue)} / acct`,
        deltaSummary: `${formatPercent(ra.avgCustomerMarginPct)} GM benchmark`,
        contributingFactors: ra.customerPareto.map((c) => ({
          factor: c.shortName,
          impact: `${formatPercent(c.grossMarginPct)} GM · ${c.maxOverdueDays}d max overdue`,
          direction: c.healthTier === 'risk' ? 'negative' : c.healthTier === 'star' ? 'positive' : 'neutral',
        })),
        supportingRecords: ra.customerPareto.slice(0, 4).map((c) => ({
          label: c.name,
          detail: `GP ${formatINRCompact(c.grossProfit)}`,
          value: `${formatPercent(c.grossMarginPct)} GM`,
        })),
        followUpPrompt: 'Which customers combine high revenue with margin pressure or overdue AR?',
      };
    }

    if (chartId === 'rev-bullet' || chartId === 'rev-retention') {
      const ra = snapshot.revenueAnalytics;
      const revKpi = snapshot.kpis.find((k) => k.id === 'revenue')!;
      return {
        id: `chart-${chartId}`,
        title: chartId === 'rev-bullet' ? 'Monthly Target Attainment Bullet Analysis' : 'Repeat vs New Expansion Revenue & Retention',
        source: 'TallyPrime Monthly Sales & Budget Masters',
        currentValue: `${formatPercent(ra.targetAttainmentPct)} target · ${formatPercent(ra.repeatSharePct)} repeat`,
        formula:
          chartId === 'rev-bullet'
            ? 'Attainment % = (Monthly Booked Revenue ÷ Approved Monthly Budget Target) × 100'
            : 'Total Revenue = Repeat Account & AMC Base + New / Expansion Bookings',
        calculationSteps: ra.monthlyTargets.slice(-5).map(
          (m) => `${m.label}: Actual ${formatINRCompact(m.actual)} vs Target ${formatINRCompact(m.target)} (${formatPercent(m.attainmentPct)})`
        ),
        comparisonLabel: snapshot.comparisonLabel,
        comparisonValue: formatINRCompact(revKpi.comparisonValue),
        deltaSummary: `${ra.monthsOnTarget}/${ra.monthlyTargets.length} months on target`,
        contributingFactors: ra.productServiceMix.map((g) => ({
          factor: g.groupType,
          impact: `${formatINRCompact(g.revenue)} (${formatPercent(g.grossMarginPct)} GM)`,
          direction: g.grossMarginPct >= 45 ? 'positive' : 'neutral',
        })),
        supportingRecords: ra.retentionAcquisitionSeries.slice(-4).map((r) => ({
          label: r.label,
          detail: `Retention ${formatPercent(r.retentionRatePct)}`,
          value: `${formatINRCompact(r.repeatRevenue)} repeat`,
        })),
        followUpPrompt: 'How consistent is our monthly target attainment and repeat business share?',
      };
    }

    if (chartId === 'cf-forecast') {
      const cfa = snapshot.cashFlowAnalytics;
      return {
        id: 'chart-cf-forecast',
        title: '12-Week Cash Runway & Minimum Safety Buffer',
        source: 'TallyPrime Cash + Scheduled AR/AP + GSTR-3B',
        currentValue: `${formatINRCompact(snapshot.cashFlow.closingCash)} spot · ${formatINRCompact(cfa.minProjectedCash)} trough`,
        formula: 'Projected Week Cash = Prior Week Cash + Scheduled AR Receipts + Baseline Inflow − (Vendor Bills + Payroll + GSTR-3B)',
        calculationSteps: [
          `Closing Spot Cash (Mar W4): ${formatINRCompact(snapshot.cashFlow.closingCash)}`,
          `Treasury Safety Reserve Floor (Opex + Covenant Buffer): ${formatINRCompact(cfa.minCashThreshold)}`,
          `Lowest Projected Point (${cfa.minProjectedWeekLabel}): ${formatINRCompact(cfa.minProjectedCash)}`,
          `Weeks Below Safety Threshold: ${cfa.shortfallWeeksCount} of 8 projected weeks`,
        ],
        comparisonLabel: 'Safety Threshold',
        comparisonValue: formatINRCompact(cfa.minCashThreshold),
        deltaSummary: cfa.shortfallWeeksCount > 0 ? `${cfa.shortfallWeeksCount} shortfall week(s)` : 'Buffer intact',
        contributingFactors: cfa.weeklyLiquidityForecast
          .filter((w) => w.isProjected)
          .slice(0, 4)
          .map((w) => ({
            factor: `${w.label} (${w.dateRange})`,
            impact: `${w.netFlow >= 0 ? '+' : ''}${formatINRCompact(w.netFlow)} net -> ${formatINRCompact(w.closingCash)}`,
            direction: w.isBelowThreshold ? 'negative' : w.netFlow >= 0 ? 'positive' : 'neutral',
          })),
        supportingRecords: cfa.vendorPaymentCalendar.slice(0, 4).map((slot) => ({
          label: slot.dateLabel,
          detail: `${slot.items.length} scheduled obligation(s)`,
          value: formatINRCompact(slot.totalDue),
        })),
        followUpPrompt: 'How can we prevent cash dipping below our minimum safety threshold next month?',
      };
    }

    if (chartId === 'cf-dso-dpo') {
      const cfa = snapshot.cashFlowAnalytics;
      return {
        id: 'chart-cf-dso-dpo',
        title: 'DSO, DPO & Cash Conversion Cycle Methodology',
        source: 'TallyPrime Debtors, Creditors & Monthly P&L',
        currentValue: `DSO ${cfa.avgDsoDays}d · DPO ${cfa.avgDpoDays}d · CCC ${cfa.avgCccDays}d`,
        formula: `${cfa.dsoFormula}  |  ${cfa.dpoFormula}`,
        calculationSteps: [
          `Avg Days Sales Outstanding (DSO): ${cfa.avgDsoDays} days`,
          `Avg Days Payable Outstanding (DPO): ${cfa.avgDpoDays} days`,
          `Cash Conversion Gap (DSO − DPO): ${cfa.avgCccDays} days funded by working capital`,
          ...cfa.dsoDpoSeries.slice(-3).map((d) => `${d.label}: DSO ${d.dsoDays}d / DPO ${d.dpoDays}d (CCC ${d.cashConversionDays}d)`),
        ],
        comparisonLabel: 'Target Working Capital Cycle',
        comparisonValue: '<= 30d DSO / <= 25d CCC',
        deltaSummary: `${cfa.avgCccDays > 25 ? 'Extended debtor drag' : 'Balanced cycle'}`,
        contributingFactors: [
          {
            factor: 'Customer Collection Efficiency',
            impact: `${formatPercent(cfa.avgCollectionEfficiencyPct)} collected vs 92% target`,
            direction: cfa.avgCollectionEfficiencyPct >= 90 ? 'positive' : 'negative',
          },
          {
            factor: 'Overdue AR >30 Days',
            impact: formatINRCompact(snapshot.overdueReceivables),
            direction: 'negative',
          },
        ],
        supportingRecords: cfa.dsoDpoSeries.slice(-4).map((d) => ({
          label: d.label,
          detail: `DPO ${d.dpoDays}d`,
          value: `DSO ${d.dsoDays}d`,
        })),
        followUpPrompt: 'Why is our DSO elevated and which debtors are extending our cash conversion cycle?',
      };
    }

    if (chartId === 'cf-efficiency' || chartId === 'cf-priority') {
      const cfa = snapshot.cashFlowAnalytics;
      return {
        id: `chart-${chartId}`,
        title: chartId === 'cf-efficiency' ? 'Monthly Collection Efficiency vs 92% Benchmark' : 'Customer Collection Priority Quadrant',
        source: 'TallyPrime Receipts & Sundry Debtors Aging',
        currentValue: `${formatPercent(cfa.avgCollectionEfficiencyPct)} avg collection`,
        formula: 'Collection Efficiency % = (Monthly Customer Cash Receipts ÷ Monthly GST-Inclusive Invoiced Billing) × 100',
        calculationSteps: cfa.collectionEfficiencySeries.slice(-5).map(
          (m) => `${m.label}: Collected ${formatINRCompact(m.collected)} / Billed ${formatINRCompact(m.billedInclGst)} = ${formatPercent(m.efficiencyPct)}`
        ),
        comparisonLabel: 'Treasury Target',
        comparisonValue: '92.0% monthly realization',
        deltaSummary: `${formatSignedPercent(cfa.avgCollectionEfficiencyPct - 92)} vs target`,
        contributingFactors: cfa.collectionPriorityMatrix.slice(0, 4).map((c) => ({
          factor: `${c.shortName} (${c.quadrant})`,
          impact: `${formatINRCompact(c.overdueAr)} overdue (${c.maxOverdueDays}d)`,
          direction: c.quadrant === 'Immediate Escalate' ? 'negative' : c.quadrant === 'Healthy' ? 'positive' : 'neutral',
        })),
        supportingRecords: cfa.collectionPriorityMatrix.slice(0, 4).map((c) => ({
          label: c.name,
          detail: `${c.creditUtilizationPct}% credit limit used`,
          value: formatINRCompact(c.outstandingAr),
        })),
        followUpPrompt: 'Prioritize our customer collection actions for maximum cash recovery this week.',
      };
    }

    if (chartId === 'bi-performance') {
      const revKpi = snapshot.kpis.find((k) => k.id === 'revenue')!;
      const npKpi = snapshot.kpis.find((k) => k.id === 'netProfit')!;
      return {
        id: 'chart-bi-performance',
        title: 'Multidimensional Budget & Margin Performance',
        source: 'TallyPrime · Monthly P&L & Approved Budget Masters',
        currentValue: `${revKpi.formattedValue} Rev · ${npKpi.formattedValue} PAT`,
        formula: 'PAT Variance = Revenue Volume Var + Direct COGS / Margin Var + Operating Expense Var',
        calculationSteps: [
          `Actual Revenue (${snapshot.periodLabel}): ${revKpi.formattedValue}`,
          `Actual Net Profit: ${npKpi.formattedValue} (${formatPercent((npKpi.value / (revKpi.value || 1)) * 100)} Net Margin)`,
          `Heatmap normalizes each KPI row independently across months (Min → Max) to reveal seasonal and operational peaks.`,
        ],
        comparisonLabel: snapshot.comparisonLabel,
        comparisonValue: formatINRCompact(npKpi.comparisonValue),
        deltaSummary: npKpi.deltaLabel,
        contributingFactors: snapshot.departmentExpenses.slice(0, 3).map((d) => ({
          factor: d.departmentName,
          impact: `${formatINRCompact(d.actual)} (${formatSignedPercent(d.variancePct)} vs budget)`,
          direction: d.variancePct > 5 ? 'negative' : 'positive',
        })),
        supportingRecords: snapshot.monthlySeries.slice(-4).map((m) => ({
          label: m.label,
          detail: `Budget Rev ${formatINRCompact(m.budgetRevenue)}`,
          value: `${formatINRCompact(m.revenue)} / ${formatINRCompact(m.netProfit)} PAT`,
        })),
        followUpPrompt: 'Which months and departments caused the largest budget variance?',
      };
    }

    if (chartId === 'bi-sankey-profit') {
      const revKpi = snapshot.kpis.find((k) => k.id === 'revenue')!;
      const gpKpi = snapshot.kpis.find((k) => k.id === 'grossProfit')!;
      const npKpi = snapshot.kpis.find((k) => k.id === 'netProfit')!;
      return {
        id: 'chart-bi-sankey-profit',
        title: 'Revenue-to-Net-Profit Cost Absorption Flow',
        source: 'TallyPrime · Full P&L Ledger Tree',
        currentValue: `${formatPercent((npKpi.value / (revKpi.value || 1)) * 100)} Net Margin`,
        formula: 'Revenue = Direct COGS + Dept Opex (5 Cost Centers) + Unallocated Corp. (6095) + Int & Dep + Net Profit',
        calculationSteps: [
          `Total Revenue (GST Excl.): ${revKpi.formattedValue}`,
          `Gross Profit after COGS: ${gpKpi.formattedValue}`,
          `Allocated Dept Opex: ${formatINRCompact(snapshot.departmentExpenses.reduce((s, d) => s + d.actual, 0))}`,
          `Unallocated Corporate (6095): ${formatINRCompact(snapshot.unallocatedCorporateCost)}`,
          `Net Profit (PAT): ${npKpi.formattedValue}`,
        ],
        comparisonLabel: 'Cost Allocation Boundary',
        comparisonValue: 'Direct Cost Centers Only',
        deltaSummary: 'Zero arbitrary overhead split onto customers/depts',
        contributingFactors: snapshot.ledgerExpenses.slice(0, 4).map((l) => ({
          factor: `${l.code} · ${l.name}`,
          impact: `${formatINRCompact(l.actual)} (${formatSignedPercent(l.variancePct)})`,
          direction: l.isAnomaly ? 'negative' : 'neutral',
        })),
        supportingRecords: snapshot.departmentExpenses.map((d) => ({
          label: d.departmentName,
          detail: `${d.headcount} staff · ${formatPercent(d.sharePct)} of Opex`,
          value: formatINRCompact(d.actual),
        })),
        followUpPrompt: 'Where is our highest margin leakage between gross profit and net profit?',
      };
    }

    if (chartId === 'bi-sankey-s2c') {
      return {
        id: 'chart-bi-s2c',
        title: 'Cross-System Sales-to-Cash Relational Join',
        source: 'Zoho CRM Deals × TallyPrime Invoices & Receipts',
        currentValue: `${formatINRCompact(snapshot.closedWonValue)} Closed Won`,
        formula: 'Linkage: invoice.linkedDealId === deal.dealId  |  receipt.invoiceId === invoice.invoiceId',
        calculationSteps: [
          `Open CRM Pipeline (${formatINRCompact(snapshot.totalOpenPipeline)}) is kept strictly separate from Tally booked revenue.`,
          `Closed-Won Zoho deals without a matching Tally linkedDealId are flagged as Won Awaiting Invoicing.`,
          `Tally invoices without a linkedDealId are isolated as Direct Tally Orders (no customer-name guessing).`,
        ],
        comparisonLabel: 'Open Pipeline (Projected)',
        comparisonValue: formatINRCompact(snapshot.totalOpenPipeline),
        deltaSummary: `${formatINRCompact(snapshot.overdueReceivables)} overdue AR`,
        contributingFactors: snapshot.customerPerformance.slice(0, 3).map((c) => ({
          factor: c.name,
          impact: `${formatINRCompact(c.bookedRevenueExclGst)} billed · ${formatINRCompact(c.overdueAr)} overdue`,
          direction: c.overdueAr > 0 ? 'negative' : 'positive',
        })),
        supportingRecords: snapshot.invoices.slice(0, 4).map((i) => ({
          label: `${i.invoiceId} · ${i.customerName}`,
          detail: i.linkedDealId ? `Linked Deal: ${i.linkedDealId}` : 'Direct Order (No Deal ID)',
          value: formatINRCompact(i.totalAmount),
        })),
        followUpPrompt: 'Which Closed-Won deals are still awaiting invoicing and which customers have overdue AR blocking deals?',
      };
    }

    if (chartId === 'bi-correlation' || chartId === 'bi-boxplot') {
      return {
        id: `chart-${chartId}`,
        title: chartId === 'bi-correlation' ? 'Pearson Correlation & Causation Guardrail' : 'Distribution Quartiles & 1.5×IQR Outliers',
        source: 'TallyPrime · Statistical Pattern Engine',
        currentValue: `${snapshot.invoices.length} invoices · ${snapshot.monthCount} period months`,
        formula:
          chartId === 'bi-correlation'
            ? 'Pearson r = Σ((x − x̄)(y − ȳ)) ÷ √(Σ(x − x̄)² · Σ(y − ȳ)²)'
            : 'IQR = Q3 − Q1  |  Outlier if value < Q1 − 1.5×IQR or > Q3 + 1.5×IQR',
        calculationSteps: [
          chartId === 'bi-correlation'
            ? 'Computed across 12 monthly FY observations to preserve statistical sample reliability.'
            : 'Invoices and overdue days are sorted ascending to derive Min, Q1 (25th), Median (50th), Q3 (75th), and Max.',
          'Association (Pearson r) identifies linear co-movement only; correlation does not prove causation.',
        ],
        comparisonLabel: 'Outlier Threshold',
        comparisonValue: chartId === 'bi-correlation' ? '|r| >= 0.70 strong' : '1.5×IQR / |z| >= 1.35',
        deltaSummary: 'Deterministic statistical audit',
        contributingFactors: snapshot.ledgerExpenses
          .filter((l) => l.isAnomaly)
          .map((l) => ({
            factor: l.name,
            impact: `${formatSignedPercent(l.variancePct)} budget spike`,
            direction: 'negative',
          })),
        supportingRecords: snapshot.invoices.slice(0, 4).map((i) => ({
          label: `${i.invoiceId} · ${i.customerName}`,
          detail: `${i.overdueDays}d overdue`,
          value: formatINRCompact(i.taxableAmount),
        })),
        followUpPrompt: 'Summarize statistical anomalies, Z-score spikes, and duplicate payment risks.',
      };
    }

    // health score
    return {
      id: 'chart-health',
      title: 'Financial Health Score',
      source: 'FinSight Composite Scoring Model (Tally + Zoho)',
      currentValue: `${snapshot.healthScore.overallScore} / 100 (${snapshot.healthScore.rating})`,
      formula: snapshot.healthScore.methodologyNote,
      calculationSteps: snapshot.healthScore.pillars.map(
        (p) => `${p.name} (${p.weightPct}%): ${p.score}/100 = +${p.weightedContribution} pts`
      ),
      comparisonLabel: 'vs baseline benchmark',
      comparisonValue: `${snapshot.healthScore.overallScore - snapshot.healthScore.deltaVsComparison} / 100`,
      deltaSummary: `${snapshot.healthScore.deltaVsComparison >= 0 ? '+' : ''}${snapshot.healthScore.deltaVsComparison} pts`,
      contributingFactors: snapshot.healthScore.pillars.map((p) => ({
        factor: p.name,
        impact: `${p.score}/100 (${p.rawMetricLabel})`,
        direction: p.status === 'strong' ? 'positive' : p.status === 'watch' ? 'negative' : 'neutral',
      })),
      supportingRecords: snapshot.healthScore.pillars.map((p) => ({
        label: p.name,
        detail: p.benchmarkLabel,
        value: `+${p.weightedContribution} pts`,
      })),
      followUpPrompt: 'What should management prioritize this month to lift our health score?',
    };
  },
};

export const analyticsEngine = {
  getSnapshot(filters: GlobalFilterState): DashboardSnapshot {
    return rawAnalyticsEngine.getSnapshot(filters);
  },
  explainKpi(kpi: KpiMetric, snapshot: DashboardSnapshot): ExplainableTopic {
    return enrichTopicExplanation(rawAnalyticsEngine.explainKpi(kpi, snapshot));
  },
  explainChart(chartId: string, snapshot: DashboardSnapshot): ExplainableTopic {
    return enrichTopicExplanation(rawAnalyticsEngine.explainChart(chartId, snapshot));
  },
};

