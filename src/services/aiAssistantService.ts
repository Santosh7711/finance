import { MONTHLY_FINANCIALS } from '../data/mockDatabase';
import {
  AIActionLink,
  AIMessage,
  AIStructuredSections,
  DashboardSnapshot,
  GlobalFilterState,
  IAIIntelligenceProvider,
  ServiceResponse,
} from '../types/finsight';
import {
  formatINRCompact,
  formatPercent,
  formatSignedBps,
  formatSignedPercent,
  getMonthIndicesForRange,
} from '../utils/formatters';
import { buildDiagnosticReport } from './diagnosticEngine';
import { forecastEngine } from './forecastEngine';
import { insightsEngine } from './insightsEngine';
import { riskEngine } from './riskEngine';

const UNSUPPORTED_TOPICS = [
  'weather',
  'stock price',
  'share price',
  'nifty',
  'sensex',
  'cricket',
  'bitcoin',
  'crypto',
  'competitor',
  'salary of',
  'ceo salary',
  'politics',
  'recipe',
  'news',
  'translate',
];

function signedInr(val: number): string {
  return `${val >= 0 ? '+' : '−'}${formatINRCompact(Math.abs(val))}`;
}

function buildStructuredResponse(
  sections: AIStructuredSections,
  extra: Omit<AIMessage, 'id' | 'role' | 'timestamp' | 'content' | 'structuredSections'>
): Omit<AIMessage, 'id' | 'role' | 'timestamp'> {
  return {
    content: sections.directAnswer,
    structuredSections: sections,
    ...extra,
  };
}

function buildSimulatedAnswer(
  question: string,
  snapshot: DashboardSnapshot,
  filters: GlobalFilterState
): Omit<AIMessage, 'id' | 'role' | 'timestamp'> {
  const q = question.toLowerCase().trim();
  const revKpi = snapshot.kpis.find((k) => k.id === 'revenue')!;
  const gpKpi = snapshot.kpis.find((k) => k.id === 'grossProfit')!;
  const npKpi = snapshot.kpis.find((k) => k.id === 'netProfit')!;
  const marginKpi = snapshot.kpis.find((k) => k.id === 'netMargin')!;
  const cashKpi = snapshot.kpis.find((k) => k.id === 'cashBalance')!;
  const arKpi = snapshot.kpis.find((k) => k.id === 'receivables')!;
  const pipeKpi = snapshot.kpis.find((k) => k.id === 'pipeline')!;

  const diag = buildDiagnosticReport(snapshot, filters);
  const insights = insightsEngine.generateInsights(snapshot, filters);
  const forecast = forecastEngine.generateForecast(snapshot, filters);
  const risks = riskEngine.buildActionQueue(snapshot, insights);

  // 0. Unsupported question guard — never fabricate figures
  if (UNSUPPORTED_TOPICS.some((kw) => q.includes(kw))) {
    return {
      content: `I cannot answer "${question}" because that topic is outside the connected TallyPrime and Zoho CRM simulation dataset.`,
      unsupportedNotice:
        `Simulated AI Scope Limitation: This deterministic engine only analyzes ${snapshot.company.name} records across TallyPrime ledgers, invoices, vendor bills, and Zoho CRM deals for FY 2024-25 and FY 2025-26. No external web or live LLM API is connected.`,
      sources: ['Deterministic Scope Guard'],
      followUpQuestions: [
        'Compare current financial performance against the previous year.',
        'What are the three biggest financial risks this quarter?',
        'Why did net profit decline even though revenue grew?',
      ],
      isSimulated: true,
    };
  }

  // 1. Specific Customer Lookup
  const matchedCustomer = snapshot.customerPerformance.find(
    (c) =>
      q.includes(c.customerId.toLowerCase()) ||
      q.includes(c.name.toLowerCase()) ||
      (c.name.toLowerCase().split(' ')[0].length >= 4 &&
        q.includes(c.name.toLowerCase().split(' ')[0]))
  );
  if (
    matchedCustomer &&
    (q.includes('about') ||
      q.includes('status') ||
      q.includes('assess') ||
      q.includes('detail') ||
      q.includes(matchedCustomer.customerId.toLowerCase()) ||
      q.includes(matchedCustomer.name.toLowerCase().split(' ')[0])) &&
    !q.includes('which customers')
  ) {
    const custInvs = snapshot.invoices.filter((i) => i.customerId === matchedCustomer.customerId);
    const custDeals = snapshot.deals.filter((d) => d.customerId === matchedCustomer.customerId);
    const custProf = diag.customerProfitability.rows.find(
      (r) => r.customerId === matchedCustomer.customerId
    );
    return buildStructuredResponse(
      {
        directAnswer: `${matchedCustomer.name} (${matchedCustomer.customerId}) booked ${formatINRCompact(matchedCustomer.bookedRevenueExclGst)} in Tally revenue (${formatPercent(custProf?.directGrossMarginPct || 0)} direct GM), holds ${formatINRCompact(matchedCustomer.overdueAr)} overdue >30d (${matchedCustomer.maxOverdueDays}d max), and carries ${formatINRCompact(matchedCustomer.openPipelineValue)} in Zoho deals.`,
        evidence: `${matchedCustomer.validInvoiceCount} valid Tally invoice(s) total ${formatINRCompact(matchedCustomer.outstandingAr)} open AR (${matchedCustomer.creditUtilizationPct}% credit limit used); direct gross profit is ${formatINRCompact(custProf?.directGrossProfit || 0)} excluding unallocated corporate overheads.`,
        businessImpact:
          matchedCustomer.overdueAr > 0 && matchedCustomer.openPipelineValue > 0
            ? `Credit conflict: ${formatINRCompact(matchedCustomer.overdueAr)} overdue AR blocks safe release of ${formatINRCompact(matchedCustomer.openPipelineValue)} in Zoho expansion.`
            : `${formatINRCompact(custProf?.directGrossProfit || 0)} direct gross profit contribution with ${matchedCustomer.openPipelineValue > 0 ? formatINRCompact(matchedCustomer.openPipelineValue) + ' open expansion' : 'no open deals'}.`,
        recommendedAction:
          matchedCustomer.overdueAr > 0
            ? `Collect >60d overdue tranche (${formatINRCompact(matchedCustomer.overdueAr)}) before executing open Zoho deal commitments (Owner: ${matchedCustomer.owner}).`
            : `Accelerate Zoho proposal closure with ${matchedCustomer.owner} given clean Tally payment discipline.`,
      },
      {
        highlights: [
          { label: 'Booked Revenue', value: formatINRCompact(matchedCustomer.bookedRevenueExclGst) },
          { label: 'Direct GM %', value: formatPercent(custProf?.directGrossMarginPct || 0) },
          { label: 'Overdue AR', value: formatINRCompact(matchedCustomer.overdueAr) },
        ],
        tableHeaders: ['Record', 'Status / Stage', 'Amount'],
        tableRows: [
          ...custInvs.slice(0, 3).map((i) => ({
            col1: `${i.invoiceId} (Tally)`,
            col2: i.overdueDays > 0 ? `${i.overdueDays}d overdue` : i.status,
            col3: formatINRCompact(i.outstandingAmount > 0 ? i.outstandingAmount : i.taxableAmount),
          })),
          ...custDeals.slice(0, 2).map((d) => ({
            col1: `${d.dealName} (Zoho)`,
            col2: `${d.stage} · ${d.probability}%`,
            col3: formatINRCompact(d.amount),
          })),
        ],
        actionLinks: [
          { label: 'Open Customer Analytics', workspace: 'analytics', tab: 'customers' },
          { label: 'Open Receivables Aging', workspace: 'cashflow', tab: 'receivables' },
        ],
        sources: ['TallyPrime · Customer Ledger', 'Zoho CRM · Account Deals'],
        followUpQuestions: [
          'Which high-value deals are tied to customers with collection risk?',
          'How much cash could potentially be recovered from overdue invoices?',
        ],
        isSimulated: true,
      }
    );
  }

  // 2. Relationship between sales growth and cash collections (Correlation + DSO + Efficiency)
  if (
    (q.includes('relationship') || q.includes('correlation') || q.includes('versus') || q.includes('vs')) &&
    (q.includes('sales') || q.includes('revenue')) &&
    (q.includes('cash') || q.includes('collection'))
  ) {
    const corr = diag.crossSystem.salesCashCorrelation;
    const eff = snapshot.cashFlowAnalytics.collectionEfficiencySeries;
    return buildStructuredResponse(
      {
        directAnswer: `Across ${corr.monthsCount} months of ${filters.financialYear}, monthly revenue and cash inflows show a Pearson correlation of r = ${corr.pearsonR} (${corr.strengthLabel}), with ${formatPercent(corr.collectionEfficiencyPct)} average billing-to-cash collection efficiency and a ${corr.avgDsoDays}-day DSO lag.`,
        evidence: `${snapshot.company.shortName} billed ${revKpi.formattedValue} (GST excl.) and collected ${formatINRCompact(snapshot.cashFlow.customerCollections)} from debtors, leaving ${formatINRCompact(snapshot.overdueReceivables)} overdue >30d (${formatINRCompact(diag.collectionDelays.bucket60PlusAmount)} aged >60d).`,
        businessImpact: `Because average DSO is ${corr.avgDsoDays} days, revenue surges take 1–2 billing cycles to turn into bank cash—causing cash inflows to lag rapid sales growth.`,
        recommendedAction: `Tie sales incentives on new orders to milestone collection realization to lift collection efficiency from ${formatPercent(corr.collectionEfficiencyPct)} toward the 92.0% benchmark.`,
        dataQualityNote: corr.causationNote,
      },
      {
        highlights: [
          { label: 'Pearson r (Rev vs Cash)', value: `r = ${corr.pearsonR}` },
          { label: 'Collection Efficiency', value: formatPercent(corr.collectionEfficiencyPct) },
          { label: 'Avg DSO Lag', value: `${corr.avgDsoDays} days` },
        ],
        miniChart: {
          title: 'Monthly Collection Efficiency (%) vs 92% Target',
          type: 'line',
          isPercentage: true,
          data: eff.slice(-6).map((m) => ({
            label: m.label,
            value: +m.efficiencyPct.toFixed(1),
          })),
        },
        tableHeaders: ['Month', 'Billed (Incl. GST)', 'Collected (Eff. %)'],
        tableRows: eff.slice(-4).map((m) => ({
          col1: m.label,
          col2: formatINRCompact(m.billedInclGst),
          col3: `${formatINRCompact(m.collected)} (${formatPercent(m.efficiencyPct)})`,
        })),
        actionLinks: [
          { label: 'Inspect Pattern Discovery', workspace: 'analytics', tab: 'patterns' },
          { label: 'Open Collection Efficiency', workspace: 'cashflow', tab: 'collections' },
        ],
        sources: ['TallyPrime · Monthly Sales & Cash Receipts', 'FinSight Statistical Engine'],
        followUpQuestions: [
          'How much cash could potentially be recovered from overdue invoices?',
          'Which customers contribute most to revenue but have poor payment behaviour?',
        ],
        isSimulated: true,
      }
    );
  }

  // 3. Compare current financial performance against the previous year (YoY)
  if (
    q.includes('previous year') ||
    q.includes('prior year') ||
    q.includes('year over year') ||
    q.includes('yoy') ||
    (q.includes('compare') && q.includes('year'))
  ) {
    const idx = getMonthIndicesForRange(filters.dateRange);
    const curRecs = MONTHLY_FINANCIALS.filter(
      (r) => r.companyId === snapshot.company.id && r.financialYear === 'FY2025-26' && idx.includes(r.monthIndex)
    );
    const prevRecs = MONTHLY_FINANCIALS.filter(
      (r) => r.companyId === snapshot.company.id && r.financialYear === 'FY2024-25' && idx.includes(r.monthIndex)
    );

    const curRev = curRecs.reduce((s, r) => s + r.totalRevenue, 0);
    const prevRev = prevRecs.reduce((s, r) => s + r.totalRevenue, 0);
    const curGp = curRecs.reduce((s, r) => s + r.grossProfit, 0);
    const prevGp = prevRecs.reduce((s, r) => s + r.grossProfit, 0);
    const curOpex = curRecs.reduce((s, r) => s + r.totalOperatingExpenses, 0);
    const prevOpex = prevRecs.reduce((s, r) => s + r.totalOperatingExpenses, 0);
    const curPat = curRecs.reduce((s, r) => s + r.netProfit, 0);
    const prevPat = prevRecs.reduce((s, r) => s + r.netProfit, 0);
    const curCash = curRecs[curRecs.length - 1]?.cashClosing || 0;
    const prevCash = prevRecs[prevRecs.length - 1]?.cashClosing || 0;

    const revPct = prevRev > 0 ? ((curRev - prevRev) / prevRev) * 100 : 0;
    const patPct = prevPat > 0 ? ((curPat - prevPat) / prevPat) * 100 : 0;
    const curMargin = curRev > 0 ? (curPat / curRev) * 100 : 0;
    const prevMargin = prevRev > 0 ? (prevPat / prevRev) * 100 : 0;
    const marginBps = (curMargin - prevMargin) * 100;

    return buildStructuredResponse(
      {
        directAnswer: `Comparing FY 2025-26 against FY 2024-25 (matched ${curRecs.length}-month window): revenue moved ${formatSignedPercent(revPct)} from ${formatINRCompact(prevRev)} to ${formatINRCompact(curRev)} (${signedInr(curRev - prevRev)}), while Net Profit shifted ${formatSignedPercent(patPct)} from ${formatINRCompact(prevPat)} to ${formatINRCompact(curPat)} (${formatSignedBps(marginBps)} margin).`,
        evidence: `Gross Profit moved ${signedInr(curGp - prevGp)} (${formatINRCompact(prevGp)} → ${formatINRCompact(curGp)}), Operating Expenses moved ${signedInr(curOpex - prevOpex)} (${formatINRCompact(prevOpex)} → ${formatINRCompact(curOpex)}), and closing cash shifted ${signedInr(curCash - prevCash)} to ${formatINRCompact(curCash)}.`,
        businessImpact:
          curPat < prevPat
            ? `Operating leverage weakened YoY: COGS and operating expense expansion outpaced revenue growth, trimming Net Margin from ${formatPercent(prevMargin)} to ${formatPercent(curMargin)}.`
            : `Stronger YoY profitability lifted Net Margin from ${formatPercent(prevMargin)} to ${formatPercent(curMargin)} alongside higher liquidity reserves.`,
        recommendedAction:
          filters.financialYear === 'FY2024-25'
            ? 'Switch the top FY selector to FY 2025-26 with Comparison = Prior Year to explore interactive YoY variances across every tab.'
            : `Focus Q1 execution on margin recovery (${diag.expenseAttribution[0]?.name}) and converting ${formatINRCompact(snapshot.overdueReceivables)} overdue AR.`,
      },
      {
        highlights: [
          { label: 'YoY Revenue Δ', value: `${formatSignedPercent(revPct)} (${signedInr(curRev - prevRev)})` },
          { label: 'YoY Net Profit Δ', value: `${formatSignedPercent(patPct)} (${signedInr(curPat - prevPat)})` },
          { label: 'YoY Margin Shift', value: formatSignedBps(marginBps) },
        ],
        miniChart: {
          title: 'FY 2024-25 vs FY 2025-26 Key Totals',
          type: 'bar',
          data: [
            { label: 'Revenue', value: curRev, secondary: prevRev },
            { label: 'Gross Profit', value: curGp, secondary: prevGp },
            { label: 'Opex', value: curOpex, secondary: prevOpex },
            { label: 'Net Profit', value: curPat, secondary: prevPat },
          ],
        },
        tableHeaders: ['P&L / Cash Metric', 'FY 2024-25 → FY 2025-26', 'YoY Change'],
        tableRows: [
          { col1: 'Revenue (Excl. GST)', col2: `${formatINRCompact(prevRev)} → ${formatINRCompact(curRev)}`, col3: `${signedInr(curRev - prevRev)} (${formatSignedPercent(revPct)})` },
          { col1: 'Gross Profit', col2: `${formatINRCompact(prevGp)} → ${formatINRCompact(curGp)}`, col3: signedInr(curGp - prevGp) },
          { col1: 'Total Opex', col2: `${formatINRCompact(prevOpex)} → ${formatINRCompact(curOpex)}`, col3: signedInr(curOpex - prevOpex) },
          { col1: 'Net Profit (PAT)', col2: `${formatINRCompact(prevPat)} → ${formatINRCompact(curPat)}`, col3: `${signedInr(curPat - prevPat)} (${formatSignedBps(marginBps)})` },
          { col1: 'Closing Cash', col2: `${formatINRCompact(prevCash)} → ${formatINRCompact(curCash)}`, col3: signedInr(curCash - prevCash) },
        ],
        actionLinks: [
          { label: 'Open Finance P&L', workspace: 'finance', tab: 'pnl' },
          { label: 'Open Business Performance', workspace: 'analytics', tab: 'performance' },
        ],
        sources: ['TallyPrime · FY 2024-25 & FY 2025-26 Monthly P&L'],
        followUpQuestions: [
          'Why did net profit decline even though revenue grew?',
          'Which expense categories reduced margin the most?',
        ],
        isSimulated: true,
      }
    );
  }

  // 4. Which customers contribute most to revenue but have poor payment behaviour?
  if (
    q.includes('poor payment') ||
    (q.includes('revenue') && (q.includes('payment') || q.includes('behaviour') || q.includes('behavior')))
  ) {
    const flagged = diag.collectionDelays.topDelinquentAccounts
      .map((a) => {
        const revShare = (a.bookedRevenue / (diag.customerConcentration.totalCustomerRevenue || 1)) * 100;
        return { ...a, revShare };
      })
      .sort((a, b) => b.bookedRevenue * (b.maxOverdueDays / 30) - a.bookedRevenue * (a.maxOverdueDays / 30));

    const lead = flagged[0];
    return buildStructuredResponse(
      {
        directAnswer: `${lead?.name || 'Key accounts'} leads the high-revenue / poor-payment cohort: ${formatINRCompact(lead?.bookedRevenue || 0)} booked revenue (${formatPercent(lead?.revShare || 0)} share) paired with ${formatINRCompact(lead?.overdueAr || 0)} overdue (${lead?.maxOverdueDays || 0}d max aging vs ${lead?.paymentTermsDays || 45}d terms, only ${formatPercent(lead?.collectionEfficiencyRatioPct || 0)} billed realized).`,
        evidence: `${flagged.length} customer(s) combining significant billing with >30d overdue invoices hold ${formatINRCompact(flagged.reduce((s, f) => s + f.overdueAr, 0))} total overdue AR against ${formatINRCompact(flagged.reduce((s, f) => s + f.bookedRevenue, 0))} revenue.`,
        businessImpact: `High billing concentration in slow-paying debtors depresses portfolio collection efficiency to ${formatPercent(diag.collectionDelays.avgCollectionEfficiencyPct)} and stretches DSO to ${diag.collectionDelays.avgDsoDays} days.`,
        recommendedAction: `Place credit hold on ${lead?.name} Zoho renewals (${formatINRCompact(lead?.openPipelineValue || 0)} open pipeline) until ${lead?.daysBeyondTerms || 0}d-past-terms backlog clears.`,
      },
      {
        highlights: [
          { label: 'Lead Account Rev', value: formatINRCompact(lead?.bookedRevenue || 0) },
          { label: 'Lead Overdue AR', value: formatINRCompact(lead?.overdueAr || 0) },
          { label: 'Cash Realized %', value: formatPercent(lead?.collectionEfficiencyRatioPct || 0) },
        ],
        miniChart: {
          title: 'Booked Revenue vs Overdue AR (Delinquent Accounts)',
          type: 'bar',
          data: flagged.map((f) => ({
            label: f.name.split(' ').slice(0, 2).join(' '),
            value: f.bookedRevenue,
            secondary: f.overdueAr,
          })),
        },
        tableHeaders: ['Customer', 'Booked Rev (Share)', 'Overdue AR (Aging / Realized)'],
        tableRows: flagged.map((f) => ({
          col1: f.name,
          col2: `${formatINRCompact(f.bookedRevenue)} (${formatPercent(f.revShare)})`,
          col3: `${formatINRCompact(f.overdueAr)} (${f.maxOverdueDays}d · ${formatPercent(f.collectionEfficiencyRatioPct)})`,
        })),
        actionLinks: [
          { label: 'Open Customer Analytics', workspace: 'analytics', tab: 'customers' },
          { label: 'Open Collection Priority', workspace: 'cashflow', tab: 'receivables' },
        ],
        sources: ['TallyPrime · Customer Sales & Sundry Debtors', 'Zoho CRM'],
        followUpQuestions: [
          'How much cash could potentially be recovered from overdue invoices?',
          'Which customers should management prioritize immediately?',
        ],
        isSimulated: true,
      }
    );
  }

  // 5. How much cash could potentially be recovered from overdue invoices?
  if (
    (q.includes('recover') || q.includes('recovery') || q.includes('how much cash')) &&
    (q.includes('overdue') || q.includes('invoice') || q.includes('ar') || q.includes('receivable'))
  ) {
    const b31 = snapshot.receivableAging[1]?.amount || 0;
    const b61 = snapshot.receivableAging[2]?.amount || 0;
    const b90 = snapshot.receivableAging[3]?.amount || 0;
    const totalOverdue = b31 + b61 + b90;

    // Illustrative tier recovery rates (explicitly non-guaranteed!)
    const baseRec = Math.round(b31 * 0.85 + b61 * 0.70 + b90 * 0.50);
    const stretchRec = Math.round(b31 * 0.95 + b61 * 0.85 + b90 * 0.70);
    const conservativeRec = Math.round(b31 * 0.70 + b61 * 0.50 + b90 * 0.30);

    return buildStructuredResponse(
      {
        directAnswer: `Out of ${formatINRCompact(totalOverdue)} in overdue invoices (>30 days), an illustrative aging-weighted recovery model estimates ~${formatINRCompact(baseRec)} in baseline cash recovery (range: ${formatINRCompact(conservativeRec)} conservative to ${formatINRCompact(stretchRec)} stretch; not guaranteed).`,
        evidence: `Aging breakdown: ${formatINRCompact(b31)} in 31–60d (85% est.), ${formatINRCompact(b61)} in 61–90d (70% est.), and ${formatINRCompact(b90)} in 90+d (50% est.) across ${snapshot.invoices.filter((i) => i.outstandingAmount > 0 && i.overdueDays > 30).length} overdue Tally invoices.`,
        businessImpact: `Realizing ~${formatINRCompact(baseRec)} lifts closing bank cash from ${cashKpi.formattedValue} to ~${formatINRCompact(snapshot.cashPosition.totalCash + baseRec)} without adding debt or inflating P&L revenue.`,
        recommendedAction: `Target ${diag.collectionDelays.topDelinquentAccounts[0]?.name} (${formatINRCompact(diag.collectionDelays.topDelinquentAccounts[0]?.overdueAr || 0)}) and 90+d accounts first with executive escalations within 7 days.`,
        dataQualityNote: 'Recovery estimates apply illustrative tier probability weights (85%/70%/50%) and depend strictly on debtor solvency and dispute resolution.',
      },
      {
        highlights: [
          { label: 'Total Overdue AR (>30d)', value: formatINRCompact(totalOverdue) },
          { label: 'Est. Baseline Recovery', value: `~${formatINRCompact(baseRec)}` },
          { label: 'Illustrative Range', value: `${formatINRCompact(conservativeRec)}–${formatINRCompact(stretchRec)}` },
        ],
        miniChart: {
          title: 'Overdue AR by Bucket vs Est. Baseline Recovery',
          type: 'bar',
          data: [
            { label: '31–60d', value: b31, secondary: Math.round(b31 * 0.85) },
            { label: '61–90d', value: b61, secondary: Math.round(b61 * 0.70) },
            { label: '90+d', value: b90, secondary: Math.round(b90 * 0.50) },
          ],
        },
        tableHeaders: ['Aging Bucket', 'Overdue Balance', 'Est. Baseline Recovery (Weight)'],
        tableRows: [
          { col1: '31–60 Days', col2: formatINRCompact(b31), col3: `~${formatINRCompact(Math.round(b31 * 0.85))} (85%)` },
          { col1: '61–90 Days', col2: formatINRCompact(b61), col3: `~${formatINRCompact(Math.round(b61 * 0.70))} (70%)` },
          { col1: '90+ Days', col2: formatINRCompact(b90), col3: `~${formatINRCompact(Math.round(b90 * 0.50))} (50%)` },
        ],
        actionLinks: [
          { label: 'Open Receivables Aging', workspace: 'cashflow', tab: 'receivables' },
          { label: 'Open Scenario Lab', workspace: 'intelligence', tab: 'scenario' },
        ],
        sources: ['TallyPrime · Sundry Debtors Aging Schedule'],
        followUpQuestions: [
          'Which customers should management prioritize immediately?',
          'What is our projected 3-month cash position?',
        ],
        isSimulated: true,
      }
    );
  }

  // 6. Which customers should management prioritize immediately?
  if (q.includes('customer') && (q.includes('priorit') || q.includes('immediat') || q.includes('focus'))) {
    const scored = snapshot.customerPerformance
      .map((c) => {
        const urgencyScore =
          c.overdueAr * (1 + c.maxOverdueDays / 60) + (c.overdueAr > 0 ? c.openPipelineValue * 0.25 : 0);
        return { ...c, urgencyScore };
      })
      .filter((c) => c.overdueAr > 0 || c.openPipelineValue > 0)
      .sort((a, b) => b.urgencyScore - a.urgencyScore);

    const top1 = scored[0];
    return buildStructuredResponse(
      {
        directAnswer: `Immediate priority #1 is ${top1?.name || 'top delinquent account'} (${formatINRCompact(top1?.overdueAr || 0)} overdue at ${top1?.maxOverdueDays || 0}d max, holding ${formatINRCompact(top1?.openPipelineValue || 0)} open Zoho pipeline), followed by ${scored[1]?.name || 'secondary overdue accounts'}.`,
        evidence: `Top 3 priority accounts account for ${formatINRCompact(scored.slice(0, 3).reduce((s, c) => s + c.overdueAr, 0))} in overdue Tally AR and ${formatINRCompact(scored.slice(0, 3).reduce((s, c) => s + c.openPipelineValue, 0))} in active Zoho deals.`,
        businessImpact: `Resolving top-3 debtor escalations unlocks over ${formatPercent((scored.slice(0, 3).reduce((s, c) => s + c.overdueAr, 0) / (snapshot.overdueReceivables || 1)) * 100)} of overdue receivables and removes credit holds on late-stage pipeline.`,
        recommendedAction: `Assign CFO + ${top1?.owner} joint outreach on ${top1?.name} within 7 days; fast-track clean-credit closures separately.`,
      },
      {
        highlights: [
          { label: 'Priority #1 Customer', value: top1?.name.split(' ').slice(0, 2).join(' ') || '—' },
          { label: 'Top-3 Overdue AR', value: formatINRCompact(scored.slice(0, 3).reduce((s, c) => s + c.overdueAr, 0)) },
          { label: 'Linked Zoho Deals', value: formatINRCompact(scored.slice(0, 3).reduce((s, c) => s + c.openPipelineValue, 0)) },
        ],
        tableHeaders: ['Priority Customer', 'Overdue AR (Max Days)', 'Open Pipeline / Owner'],
        tableRows: scored.slice(0, 4).map((c, i) => ({
          col1: `#${i + 1} ${c.name}`,
          col2: c.overdueAr > 0 ? `${formatINRCompact(c.overdueAr)} (${c.maxOverdueDays}d)` : 'Clean AR (0d)',
          col3: `${formatINRCompact(c.openPipelineValue)} · ${c.owner.split(' ')[0]}`,
        })),
        actionLinks: [
          { label: 'Open Collection Matrix', workspace: 'cashflow', tab: 'collections' },
          { label: 'Open Customer Analytics', workspace: 'analytics', tab: 'customers' },
        ],
        sources: ['TallyPrime · Debtors Aging', 'Zoho CRM · Account Pipeline'],
        followUpQuestions: [
          'How much cash could potentially be recovered from overdue invoices?',
          'Which high-value deals are tied to customers with collection risk?',
        ],
        isSimulated: true,
      }
    );
  }

  // 7. What are the three biggest financial risks this quarter?
  if (
    (q.includes('three') || q.includes('3') || q.includes('top') || q.includes('biggest')) &&
    q.includes('risk')
  ) {
    const top3 = risks.slice(0, 3);
    const briefRisks = snapshot.briefing.topRisks;
    return buildStructuredResponse(
      {
        directAnswer: `The top 3 ranked risks for ${snapshot.company.shortName} (${snapshot.periodLabel}) are: (1) ${top3[0]?.title}, (2) ${top3[1]?.title}, and (3) ${top3[2]?.title}.`,
        evidence: `Combined exposure across the top 3 items totals ${formatINRCompact(top3.reduce((s, r) => s + r.financialImpact, 0))}: ${briefRisks.map((r) => `${r.title} (${r.impactLabel})`).join(' | ')}.`,
        businessImpact: `Unmitigated overdue AR and expense overruns strain weekly cash safety reserves (${snapshot.cashFlowAnalytics.shortfallWeeksCount} projected shortfall week(s)) and erode operating margin.`,
        recommendedAction: `Execute P1–P2 actions immediately: ${top3[0]?.suggestedAction} (Owner: ${top3[0]?.responsibleTeam}, ${top3[0]?.timeframe}).`,
      },
      {
        highlights: [
          { label: 'Risk #1 (P1)', value: top3[0]?.impactLabel || '—' },
          { label: 'Risk #2 (P2)', value: top3[1]?.impactLabel || '—' },
          { label: 'Risk #3 (P2/P3)', value: top3[2]?.impactLabel || '—' },
        ],
        tableHeaders: ['Priority & Risk', 'Owner & Timeframe', 'Exposure / Est. Impact'],
        tableRows: top3.map((r) => ({
          col1: `${r.priority}: ${r.title}`,
          col2: `${r.responsibleTeam} (${r.timeframe})`,
          col3: r.impactLabel,
        })),
        actionLinks: [
          { label: 'Open Risk & Actions Queue', workspace: 'intelligence', tab: 'risk' },
          { label: 'Open AI Signals Feed', workspace: 'intelligence', tab: 'insights' },
        ],
        sources: ['FinSight Prescriptive Risk Engine (TallyPrime + Zoho CRM)'],
        followUpQuestions: [
          'How much cash could potentially be recovered from overdue invoices?',
          'Which departments had the highest budget overruns?',
        ],
        isSimulated: true,
      }
    );
  }

  // 8. Which expense categories reduced margin the most?
  if (
    (q.includes('expense') || q.includes('cost') || q.includes('margin')) &&
    (q.includes('reduced margin') || q.includes('margin the most') || q.includes('expense categories'))
  ) {
    const expAttr = diag.expenseAttribution;
    const worstCat = [...snapshot.categoryContributions].sort(
      (a, b) => a.marginDeltaBps - b.marginDeltaBps
    )[0];
    const totalBpsDrag = expAttr.reduce((s, l) => s + Math.min(0, l.marginDragBps), 0);

    return buildStructuredResponse(
      {
        directAnswer: `Margin was compressed primarily by ${worstCat.categoryName} direct COGS drift (${formatSignedBps(worstCat.marginDeltaBps)}, ${signedInr(diag.profitDecomposition.grossMarginMixVsRate.marginRateEffect)} GP rate effect) and indirect ledger overruns led by ${expAttr[0].code} ${expAttr[0].name} (${expAttr[0].marginDragBps} bps margin drag, ${signedInr(expAttr[0].deltaVsBudget)} over budget).`,
        evidence: `Indirect expense ledgers above budget combined for ${totalBpsDrag} bps margin drag; ${expAttr[0].name} spent ${formatINRCompact(expAttr[0].actual)} vs ${formatINRCompact(expAttr[0].budget)} budget (${formatSignedPercent(expAttr[0].deltaVsBudgetPct)})${expAttr[1] ? `, followed by ${expAttr[1].name} (${expAttr[1].marginDragBps} bps)` : ''}.`,
        businessImpact: `Direct COGS and anomalous indirect spend offset top-line volume scale, reducing Net Margin to ${marginKpi.formattedValue} (${formatSignedBps(marginKpi.deltaPct)} ${snapshot.comparisonLabel}).`,
        recommendedAction: `Curb ${expAttr[0].name} expedite charges and add raw-material indexation to ${worstCat.categoryName} quotes.`,
      },
      {
        highlights: [
          { label: 'Worst COGS Category', value: `${worstCat.categoryName.split(' ')[0]} (${formatSignedBps(worstCat.marginDeltaBps)})` },
          { label: 'Top Opex Drag', value: `${expAttr[0].code} (${expAttr[0].marginDragBps} bps)` },
          { label: 'Net Margin Impact', value: formatSignedBps(marginKpi.deltaPct) },
        ],
        miniChart: {
          title: 'Indirect Expense Ledgers: Actual vs Budget',
          type: 'bar',
          data: expAttr.slice(0, 5).map((l) => ({
            label: l.code,
            value: l.actual,
            secondary: l.budget,
          })),
        },
        tableHeaders: ['Cost / Ledger Category', 'Actual vs Budget', 'Margin Drag'],
        tableRows: expAttr.slice(0, 5).map((l) => ({
          col1: `${l.code} · ${l.name}`,
          col2: `${formatINRCompact(l.actual)} vs ${formatINRCompact(l.budget)}`,
          col3: `${l.marginDragBps} bps (${signedInr(l.deltaVsBudget)})`,
        })),
        actionLinks: [
          { label: 'Open Expense Drivers', workspace: 'finance', tab: 'expenses' },
          { label: 'Open Profitability Drivers', workspace: 'analytics', tab: 'profitability' },
        ],
        sources: ['TallyPrime · Direct COGS & Indirect Expense Ledgers'],
        followUpQuestions: [
          'Why did net profit decline even though revenue grew?',
          'Which departments had the highest budget overruns?',
        ],
        isSimulated: true,
      }
    );
  }

  // 9. Potential Duplicate Payment Candidate Verification
  if (q.includes('duplicate') || q.includes('utr')) {
    const dupIns = insights.find((i) => i.detector === 'potential_duplicate');
    if (!dupIns) {
      return buildStructuredResponse(
        {
          directAnswer: `Zero duplicate payment candidates were detected across ${snapshot.payments.length} TallyPrime payment vouchers in ${snapshot.periodLabel}.`,
          evidence: `All settled vendor payment vouchers differ by vendor ID, exact INR amount, or >5-day posting window.`,
          businessImpact: `No duplicate disbursement leakage identified in the selected ledger scope.`,
          recommendedAction: `Continue automated UTR verification on consecutive vendor batches.`,
        },
        {
          highlights: [
            { label: 'Vouchers Checked', value: `${snapshot.payments.length}` },
            { label: 'Candidate Pairs', value: '0' },
          ],
          actionLinks: [{ label: 'Open Pattern Discovery', workspace: 'analytics', tab: 'patterns' }],
          sources: ['TallyPrime · Payment Vouchers'],
          followUpQuestions: ['Which departments had the highest budget overruns?'],
          isSimulated: true,
        }
      );
    }
    return buildStructuredResponse(
      {
        directAnswer: `1 potential duplicate payment candidate flagged: ${dupIns.supportingData.map((d) => d.label).join(' & ')} (${dupIns.impactLabel}) for identical vendor and exact INR amount.`,
        evidence: `${dupIns.whatHappened} ${dupIns.whyItHappened}`,
        businessImpact: `If confirmed as a double posting rather than a split batch, ${dupIns.impactLabel} is recoverable from vendor ledger adjustment.`,
        recommendedAction: dupIns.recommendedAction,
        dataQualityNote: 'Flagged strictly as a verification candidate — never classified as confirmed fraud without bank UTR confirmation.',
      },
      {
        highlights: [
          { label: 'Amount to Verify', value: dupIns.impactLabel },
          { label: 'Classification', value: 'Candidate Only' },
          { label: 'Source', value: 'TallyPrime' },
        ],
        tableHeaders: ['Voucher', 'Details', 'Amount'],
        tableRows: dupIns.supportingData.map((d) => ({
          col1: d.label,
          col2: 'Matching vendor & exact INR batch',
          col3: d.value,
        })),
        actionLinks: [
          { label: 'Open Pattern Discovery', workspace: 'analytics', tab: 'patterns' },
          { label: 'Open Risk & Actions', workspace: 'intelligence', tab: 'risk' },
        ],
        sources: ['TallyPrime · Payment Vouchers & Bank UTR Audit'],
        followUpQuestions: [
          'What are the three biggest financial risks this quarter?',
          'Which departments had the highest budget overruns?',
        ],
        isSimulated: true,
      }
    );
  }

  // 10. GST & Tax / ITC Compliance
  if (q.includes('gst') || q.includes('itc') || q.includes('gstr')) {
    const nonCompliant = snapshot.vendors.filter((v) => !v.gstCompliant);
    return buildStructuredResponse(
      {
        directAnswer: `Net cash GST payable stands at ${formatINRCompact(snapshot.gstSummary.netPayable)} (${formatINRCompact(snapshot.gstSummary.output)} Output GST minus ${formatINRCompact(snapshot.gstSummary.inputCredit)} eligible ITC), with ${formatINRCompact(snapshot.gstSummary.blockedItcRisk)} ITC at compliance hold risk across ${nonCompliant.length} vendor(s).`,
        evidence: `Booked revenue excludes GST; non-compliant GSTR-2B filings on ${nonCompliant.map((v) => v.name).join(', ')} risk ITC disallowance.`,
        businessImpact: `Resolving GSTR-2B mismatches restores up to ${formatINRCompact(snapshot.gstSummary.blockedItcRisk)} in tax credit, lowering net cash tax outflow.`,
        recommendedAction: `Hold balance vendor payouts until supplier GSTR-1 reconciliation restores GSTR-2B eligibility.`,
      },
      {
        highlights: [
          { label: 'Output GST', value: formatINRCompact(snapshot.gstSummary.output) },
          { label: 'Eligible ITC', value: formatINRCompact(snapshot.gstSummary.inputCredit) },
          { label: 'Blocked ITC Risk', value: formatINRCompact(snapshot.gstSummary.blockedItcRisk) },
        ],
        tableHeaders: ['Vendor', 'Category', 'GSTR-2B Status'],
        tableRows: snapshot.vendors.slice(0, 5).map((v) => ({
          col1: v.name,
          col2: v.category,
          col3: v.gstCompliant ? 'GSTR-2B Verified' : 'ITC Hold Risk',
        })),
        actionLinks: [{ label: 'Open GST & Tax Tab', workspace: 'finance', tab: 'gst' }],
        sources: ['TallyPrime · Statutory GST Registers & GSTR-2B'],
        followUpQuestions: [
          'What are the three biggest financial risks this quarter?',
          'Compare current financial performance against the previous year.',
        ],
        isSimulated: true,
      }
    );
  }

  // 11. Finance P&L, Balance Sheet & Working Capital Ratios
  if (
    q.includes('working capital') ||
    q.includes('liquidity') ||
    q.includes('balance sheet') ||
    q.includes('current ratio') ||
    q.includes('quick ratio') ||
    q.includes('p&l')
  ) {
    const bs = snapshot.balanceSheet;
    const wc = diag.workingCapitalMovement;
    return buildStructuredResponse(
      {
        directAnswer: `Net working capital stands at ${formatINRCompact(bs.workingCapital)} (${signedInr(wc.netMovement)} movement), supporting a ${bs.currentRatio.toFixed(2)}x Current Ratio and ${bs.quickRatio.toFixed(2)}x Quick Ratio (Schedule III Assets === Liabilities + Equity, diff ₹${bs.reconciliationDiff}).`,
        evidence: `Cash moved ${signedInr(wc.cashDelta)}, Trade Receivables shifted ${signedInr(wc.receivablesDelta)}, DSO sits at ${wc.dsoDays}d vs DPO ${wc.dpoDays}d (${wc.cccDays}d Cash Conversion Cycle).`,
        businessImpact: `Working capital absorption in ${wc.dsoDays}d receivables offsets operational EBITDA generation (${formatINRCompact(snapshot.pnlRows.find((r) => r.id === 'pnl-ebitda')?.actual || 0)}).`,
        recommendedAction: `Accelerate >60d AR collections to compress DSO toward 30 days and keep cash reserves comfortably above treasury buffer.`,
      },
      {
        highlights: [
          { label: 'Net Working Capital', value: formatINRCompact(bs.workingCapital) },
          { label: 'Current / Quick', value: `${bs.currentRatio.toFixed(2)}x / ${bs.quickRatio.toFixed(2)}x` },
          { label: 'Cash Conversion', value: `${wc.cccDays} days` },
        ],
        tableHeaders: ['Balance Sheet / WC Item', 'Current Value', 'Change / Benchmark'],
        tableRows: [
          { col1: 'Net Working Capital', col2: formatINRCompact(bs.workingCapital), col3: signedInr(wc.netMovement) },
          { col1: 'Current Ratio / Quick Ratio', col2: `${bs.currentRatio.toFixed(2)}x`, col3: `Quick ${bs.quickRatio.toFixed(2)}x` },
          { col1: 'DSO / DPO / CCC', col2: `${wc.dsoDays}d / ${wc.dpoDays}d`, col3: `${wc.cccDays}d cycle` },
        ],
        actionLinks: [
          { label: 'Open Balance Sheet', workspace: 'finance', tab: 'balance_sheet' },
          { label: 'Open DSO & Working Capital', workspace: 'cashflow', tab: 'dso' },
        ],
        sources: ['TallyPrime · Schedule III Balance Sheet & Cash Book'],
        followUpQuestions: [
          'What is the relationship between sales growth and cash collections?',
          'How much cash could potentially be recovered from overdue invoices?',
        ],
        isSimulated: true,
      }
    );
  }

  // 12. Cash Flow Waterfall, Payables & Projected Cash Position
  if (
    q.includes('projected cash') ||
    q.includes('forecast') ||
    q.includes('cash position') ||
    q.includes('runway') ||
    q.includes('waterfall') ||
    q.includes('vendor payment') ||
    q.includes('payable')
  ) {
    if (!forecast.enabled) {
      return buildStructuredResponse(
        {
          directAnswer: `Closing cash is ${cashKpi.formattedValue} (${snapshot.cashPosition.runwayMonths}m buffer), while 3-month forecasting is disabled for ${snapshot.periodLabel} because ≥4 historical months are required (${forecast.historyMonthsUsed} selected).`,
          evidence: `Operating inflows totaled ${formatINRCompact(snapshot.cashFlow.totalInflows)} vs outflows ${formatINRCompact(snapshot.cashFlow.totalOutflows)}; upcoming payables total ${formatINRCompact(snapshot.cashFlow.upcomingPaymentsTotal)}.`,
          businessImpact: `Short windows (<4 months) cannot produce valid rolling backtests.`,
          recommendedAction: `Switch Date Range to Full FY or Last 6 Months to run the 4-model forecast comparison and MAE/WAPE backtest.`,
        },
        {
          highlights: [
            { label: 'Closing Cash', value: cashKpi.formattedValue },
            { label: 'Upcoming Payables', value: formatINRCompact(snapshot.cashFlow.upcomingPaymentsTotal) },
            { label: 'Forecast Status', value: 'Requires >= 4M' },
          ],
          actionLinks: [
            { label: 'Open 12W Cash Runway', workspace: 'cashflow', tab: 'overview' },
            { label: 'Open Forecasting Tab', workspace: 'intelligence', tab: 'forecasting' },
          ],
          sources: ['TallyPrime · Cash Book', 'FinSight Forecast Engine'],
          followUpQuestions: ['How much cash could potentially be recovered from overdue invoices?'],
          isSimulated: true,
        }
      );
    }

    const fPoints = forecast.series.filter((p) => p.isForecast);
    return buildStructuredResponse(
      {
        directAnswer: `Starting from ${cashKpi.formattedValue} closing cash, the auto-selected ${forecast.selectedModel} model (${forecast.backtest.revenueWapePct}% backtest WAPE) projects 3-month baseline ending cash of ${formatINRCompact(forecast.totals.projectedEndingCashBaseline)} (MAE error range: ${formatINRCompact(forecast.totals.projectedEndingCashLower)} to ${formatINRCompact(forecast.totals.projectedEndingCashUpper)}).`,
        evidence: `Model assumes ${forecast.assumptions.collectionEfficiencyPct}% AR collection efficiency, +${formatINRCompact(forecast.assumptions.overdueRecoveryPerMonth)}/mo overdue recovery, and ${forecast.assumptions.payableSettlementRatioPct}% payable cadence against ${formatINRCompact(forecast.totals.baselineRevenue3M)} projected 3M sales.`,
        businessImpact: `Downside scenario (${formatINRCompact(forecast.totals.projectedEndingCashPessimistic)}) vs Optimistic (${formatINRCompact(forecast.totals.projectedEndingCashOptimistic)}) shows a ${formatINRCompact(forecast.totals.projectedEndingCashOptimistic - forecast.totals.projectedEndingCashPessimistic)} liquidity swing driven by debtor collection speed.`,
        recommendedAction: `Maintain ${formatINRCompact(snapshot.cashFlowAnalytics.minCashThreshold)} reserve buffer during ${snapshot.cashFlowAnalytics.minProjectedWeekLabel} and prioritize >60d overdue receipts.`,
      },
      {
        highlights: [
          { label: 'Selected Model', value: `${forecast.selectedModel} (${forecast.backtest.revenueWapePct}% WAPE)` },
          { label: '3M Baseline Cash', value: formatINRCompact(forecast.totals.projectedEndingCashBaseline) },
          { label: 'Error Range (80%)', value: `${formatINRCompact(forecast.totals.projectedEndingCashLower)}–${formatINRCompact(forecast.totals.projectedEndingCashUpper)}` },
        ],
        miniChart: {
          title: 'Projected 3-Month Cash Trajectory (Baseline)',
          type: 'line',
          data: forecast.series.slice(-6).map((p) => ({
            label: p.label,
            value: p.baselineCash ?? p.actualCash ?? 0,
          })),
        },
        tableHeaders: ['Forecast Month', 'Baseline Rev (Range)', 'Baseline Cash'],
        tableRows: fPoints.map((p) => ({
          col1: p.label,
          col2: `${formatINRCompact(p.baselineRevenue || 0)} (±${formatINRCompact((p.revenueUpperBound || 0) - (p.baselineRevenue || 0))})`,
          col3: formatINRCompact(p.baselineCash || 0),
        })),
        actionLinks: [
          { label: 'Open Forecasting Model Lab', workspace: 'intelligence', tab: 'forecasting' },
          { label: 'Open Cash Flow Runway', workspace: 'cashflow', tab: 'overview' },
        ],
        sources: ['TallyPrime · Bank & Cash Ledgers', `FinSight Forecast Engine (${forecast.selectedModel})`],
        followUpQuestions: [
          'What is the relationship between sales growth and cash collections?',
          'How much cash could potentially be recovered from overdue invoices?',
        ],
        isSimulated: true,
      }
    );
  }

  // 13. High-value deals tied to customers with collection risk
  if (
    (q.includes('opportunit') || q.includes('deal') || q.includes('zoho') || q.includes('pipeline')) &&
    (q.includes('collection') || q.includes('overdue') || q.includes('risk') || q.includes('credit'))
  ) {
    const collisions = diag.crossSystem.salesOverdueCollisions;
    const totalLinkedPipe = collisions.reduce((s, c) => s + c.openPipeline, 0);
    const totalLinkedOverdue = collisions.reduce((s, c) => s + c.overdueAr, 0);

    return buildStructuredResponse(
      {
        directAnswer: `${collisions.length} account(s) hold ${formatINRCompact(totalLinkedPipe)} in active Zoho CRM deals (${formatPercent((totalLinkedPipe / (snapshot.totalOpenPipeline || 1)) * 100)} of open pipeline) while carrying ${formatINRCompact(totalLinkedOverdue)} in overdue TallyPrime invoices.`,
        evidence: collisions.map((c) => `${c.customerName}: ${formatINRCompact(c.openPipeline)} Zoho (${c.dealNames.join(', ')}) vs ${formatINRCompact(c.overdueAr)} Tally (${c.maxOverdueDays}d)`).join(' | '),
        businessImpact: `Booking these deals without clearing >60d invoices compounds credit exposure and delays cash conversion.`,
        recommendedAction: `Mandate >=65% overdue settlement from ${collisions[0]?.customerName || 'delinquent accounts'} as a condition precedent to final PO sign-off.`,
      },
      {
        highlights: [
          { label: 'Flagged Accounts', value: `${collisions.length} shared IDs` },
          { label: 'Linked Overdue AR', value: formatINRCompact(totalLinkedOverdue) },
          { label: 'At-Risk Pipeline', value: formatINRCompact(totalLinkedPipe) },
        ],
        miniChart: {
          title: 'Open Zoho Pipeline vs Tally Overdue AR',
          type: 'bar',
          data: collisions.map((c) => ({
            label: c.customerName.split(' ').slice(0, 2).join(' '),
            value: c.openPipeline,
            secondary: c.overdueAr,
          })),
        },
        tableHeaders: ['Customer (Shared ID)', 'Tally Overdue', 'Zoho Pipeline'],
        tableRows: collisions.map((c) => ({
          col1: `${c.customerName} (${c.customerId})`,
          col2: `${formatINRCompact(c.overdueAr)} (${c.maxOverdueDays}d)`,
          col3: formatINRCompact(c.openPipeline),
        })),
        actionLinks: [
          { label: 'Open Sales-to-Cash Analytics', workspace: 'analytics', tab: 'sales_to_cash' },
          { label: 'Open Zoho Pipeline', workspace: 'revenue', tab: 'pipeline' },
        ],
        sources: ['TallyPrime · Sundry Debtors', 'Zoho CRM · Open Deals'],
        followUpQuestions: [
          'Which customers should management prioritize immediately?',
          'How much cash could potentially be recovered from overdue invoices?',
        ],
        isSimulated: true,
      }
    );
  }

  // 14. Departments Exceeding Budgets
  if (q.includes('department') || q.includes('budget') || q.includes('overrun') || q.includes('spike')) {
    const deptAttr = diag.departmentAttribution;
    const overDepts = deptAttr.filter((d) => d.deltaAmount > 0);
    const totalOverrun = overDepts.reduce((s, d) => s + d.deltaAmount, 0);

    return buildStructuredResponse(
      {
        directAnswer: `${overDepts.length} department(s) exceeded approved budget by ${formatINRCompact(totalOverrun)} combined, led by ${deptAttr[0].label} at ${signedInr(deptAttr[0].deltaAmount)} (${formatSignedPercent(deptAttr[0].deltaPct)}: ${formatINRCompact(deptAttr[0].currentValue)} actual vs ${formatINRCompact(deptAttr[0].previousValue)} budget).`,
        evidence: `${deptAttr.slice(0, 3).map((d) => `${d.label}: ${signedInr(d.deltaAmount)} (${formatSignedPercent(d.deltaPct)})`).join('; ')}. Unallocated corporate overheads (${formatINRCompact(snapshot.unallocatedCorporateCost)}) are isolated separately in ledger 6095.`,
        businessImpact: `Controllable cost-center overruns reduced operating EBITDA directly by ${formatINRCompact(totalOverrun)}.`,
        recommendedAction: `Cap non-budgeted expedite spend in ${deptAttr[0].label} and institute monthly controller sign-off gates.`,
      },
      {
        highlights: [
          { label: 'Top Overrun Dept', value: deptAttr[0].label.split(' ')[0] },
          { label: 'Top Variance', value: `${signedInr(deptAttr[0].deltaAmount)} (${formatSignedPercent(deptAttr[0].deltaPct)})` },
          { label: 'Unallocated (6095)', value: formatINRCompact(snapshot.unallocatedCorporateCost) },
        ],
        miniChart: {
          title: 'Department Actual vs Approved Budget',
          type: 'bar',
          data: deptAttr.map((d) => ({
            label: d.label.split(' ')[0],
            value: d.currentValue,
            secondary: d.previousValue,
          })),
        },
        tableHeaders: ['Department', 'Actual vs Budget', 'Variance'],
        tableRows: deptAttr.map((d) => ({
          col1: d.label,
          col2: `${formatINRCompact(d.currentValue)} / ${formatINRCompact(d.previousValue)}`,
          col3: `${signedInr(d.deltaAmount)} (${formatSignedPercent(d.deltaPct)})`,
        })),
        actionLinks: [
          { label: 'Open Departments Tab', workspace: 'finance', tab: 'departments' },
          { label: 'Open Business Performance', workspace: 'analytics', tab: 'performance' },
        ],
        sources: ['TallyPrime · Department Cost Centers (Excl. Unallocated 6095)'],
        followUpQuestions: [
          'Which expense categories reduced margin the most?',
          'Why did net profit decline even though revenue grew?',
        ],
        isSimulated: true,
      }
    );
  }

  // 15. Why did net profit decline / margin compression (Profit Variance Decomposition)
  if (q.includes('profit') || q.includes('margin') || q.includes('decline') || q.includes('compress') || q.includes('gross')) {
    const pd = diag.profitDecomposition;
    const worstCat = [...snapshot.categoryContributions].sort(
      (a, b) => a.marginDeltaBps - b.marginDeltaBps
    )[0];

    return buildStructuredResponse(
      {
        directAnswer: `Net Profit shifted ${signedInr(pd.netProfitDelta)} (${formatINRCompact(pd.previousNetProfit)} → ${formatINRCompact(pd.currentNetProfit)}, ${formatSignedBps(pd.netMarginDeltaBps)} margin) while revenue moved ${signedInr(pd.revenueVolumeImpact)} (${formatSignedPercent(revKpi.deltaPct)}) — caused by ${signedInr(pd.cogsImpact)} direct COGS expansion, ${signedInr(pd.deptOpexImpact)} dept opex change, and ${signedInr(pd.unallocatedImpact)} corporate overhead shift.`,
        evidence: `Reconciled PAT bridge (diff ₹${pd.reconciliationDiff}): Revenue Scale ${signedInr(pd.revenueVolumeImpact)} + Direct COGS ${signedInr(pd.cogsImpact)} + Dept Opex ${signedInr(pd.deptOpexImpact)} + Unallocated (6095) ${signedInr(pd.unallocatedImpact)} + Int & Dep ${signedInr(pd.interestDepImpact)} = ${signedInr(pd.netProfitDelta)}. ${worstCat.categoryName} recorded ${formatSignedBps(worstCat.marginDeltaBps)} GM drift.`,
        businessImpact: `Gross margin rate erosion (${signedInr(pd.grossMarginMixVsRate.marginRateEffect)}) outpaced revenue volume gains (${signedInr(pd.grossMarginMixVsRate.volumeEffect)}), compressing net margin from ${formatPercent(marginKpi.comparisonValue)} to ${marginKpi.formattedValue}.`,
        recommendedAction: `Re-index ${worstCat.categoryName} pricing, curb ${diag.expenseAttribution[0]?.name} overruns, and prioritize ${[...snapshot.categoryContributions].sort((a, b) => b.grossMarginPct - a.grossMarginPct)[0]?.categoryName} renewals.`,
      },
      {
        highlights: [
          { label: 'Net Profit Δ', value: signedInr(pd.netProfitDelta) },
          { label: 'COGS PAT Impact', value: signedInr(pd.cogsImpact) },
          { label: 'Margin Drift', value: formatSignedBps(pd.netMarginDeltaBps) },
        ],
        miniChart: {
          title: 'Monthly Net Margin (%) Trend',
          type: 'line',
          isPercentage: true,
          data: snapshot.monthlySeries.slice(-6).map((m) => ({
            label: m.label,
            value: +m.netMarginPct.toFixed(1),
          })),
        },
        tableHeaders: ['PAT Bridge Driver', 'Reconciled Impact', 'Detail'],
        tableRows: pd.steps.map((s) => ({
          col1: s.label,
          col2: s.detail.slice(0, 34),
          col3: signedInr(s.impact),
        })),
        actionLinks: [
          { label: 'Open Profitability Drivers', workspace: 'analytics', tab: 'profitability' },
          { label: 'Open P&L Waterfall', workspace: 'finance', tab: 'overview' },
        ],
        sources: ['TallyPrime · Reconciled P&L Variance Decomposition'],
        followUpQuestions: [
          'Which expense categories reduced margin the most?',
          'Which departments had the highest budget overruns?',
        ],
        isSimulated: true,
      }
    );
  }

  // 16. Highest Overdue Customers / Receivables
  if (q.includes('overdue') || q.includes('receivable') || q.includes('collect') || q.includes('debtor')) {
    const overdueList = diag.collectionDelays.topDelinquentAccounts;
    return buildStructuredResponse(
      {
        directAnswer: `${formatINRCompact(snapshot.overdueReceivables)} (${formatPercent(diag.collectionDelays.overdueSharePct)}) of ${arKpi.formattedValue} total receivables is overdue past 30 days (weighted avg ${diag.collectionDelays.weightedAvgOverdueDays}d), led by ${overdueList[0]?.name} at ${formatINRCompact(overdueList[0]?.overdueAr || 0)} (${overdueList[0]?.maxOverdueDays || 0}d).`,
        evidence: `${formatINRCompact(diag.collectionDelays.bucket60PlusAmount)} sits in 60+ day aging buckets across ${overdueList.length} accounts; average collection efficiency is ${formatPercent(diag.collectionDelays.avgCollectionEfficiencyPct)}.`,
        businessImpact: `Delinquent balances keep DSO at ${diag.collectionDelays.avgDsoDays} days and hold ${formatINRCompact(diag.crossSystem.salesOverdueCollisions.reduce((s, c) => s + c.openPipeline, 0))} of linked Zoho pipeline at credit risk.`,
        recommendedAction: `Prioritize 60+d accounts for formal statement escalation this week; estimated baseline cash recovery is ~${formatINRCompact(Math.round(snapshot.overdueReceivables * 0.7))}.`,
      },
      {
        highlights: [
          { label: 'Total Open AR', value: arKpi.formattedValue },
          { label: 'Overdue (>30d)', value: formatINRCompact(snapshot.overdueReceivables) },
          { label: '60+ Days Aged', value: formatINRCompact(diag.collectionDelays.bucket60PlusAmount) },
        ],
        miniChart: {
          title: 'Receivable Aging Breakdown',
          type: 'bar',
          data: snapshot.receivableAging.map((b) => ({
            label: b.bucket.replace(' Days', 'd'),
            value: b.amount,
          })),
        },
        tableHeaders: ['Customer', 'Max Aging (Terms)', 'Overdue AR'],
        tableRows: overdueList.map((c) => ({
          col1: c.name,
          col2: `${c.maxOverdueDays}d (terms ${c.paymentTermsDays}d)`,
          col3: formatINRCompact(c.overdueAr),
        })),
        actionLinks: [
          { label: 'Open Receivables Aging', workspace: 'cashflow', tab: 'receivables' },
        ],
        sources: ['TallyPrime · Sundry Debtors Aging'],
        followUpQuestions: [
          'How much cash could potentially be recovered from overdue invoices?',
          'Which high-value deals are tied to customers with collection risk?',
        ],
        isSimulated: true,
      }
    );
  }

  // 17. Pipeline / Conversion / Concentration
  if (q.includes('pipeline') || q.includes('stalled') || q.includes('conversion') || q.includes('concentration')) {
    const pb = diag.pipelineBottleneck;
    const conc = diag.customerConcentration;
    return buildStructuredResponse(
      {
        directAnswer: `Open Zoho CRM pipeline totals ${pipeKpi.formattedValue} (${formatINRCompact(snapshot.weightedOpenPipeline)} weighted, ${formatPercent(snapshot.overallWinRatePct)} win rate), with ${formatINRCompact(pb.stalledPipelineValue)} (${formatPercent(pb.stalledSharePct)}) bottlenecked in ${pb.bottleneckStage} (${pb.bottleneckDays}d avg).`,
        evidence: `Tally booked revenue (${revKpi.formattedValue}) remains strictly separate; top-2 customer concentration stands at ${formatPercent(conc.top2SharePct)} (HHI ${conc.hhiScore} · ${conc.concentrationTier}). ${diag.crossSystem.wonUnbilledDeals.length} Closed-Won deal(s) await Tally invoicing.`,
        businessImpact: `Unblocking stalled deals in ${pb.bottleneckStage} releases ${formatINRCompact(pb.stalledDeals.reduce((s, d) => s + d.weightedAmount, 0))} in weighted Q1 bookings.`,
        recommendedAction: `Resolve ${pb.stalledDeals[0]?.dealName || 'negotiation'} SLA redlines and diversify Qualification pipeline.`,
      },
      {
        highlights: [
          { label: 'Weighted Pipeline', value: formatINRCompact(snapshot.weightedOpenPipeline) },
          { label: 'Stalled Value', value: formatINRCompact(pb.stalledPipelineValue) },
          { label: 'Customer HHI', value: `${conc.hhiScore} (${formatPercent(conc.top2SharePct)} Top-2)` },
        ],
        miniChart: {
          title: 'Zoho CRM Stage Pipeline vs Weighted Value',
          type: 'bar',
          data: snapshot.pipelineStages.map((s) => ({
            label: s.stage.split(' ')[0],
            value: s.totalValue,
            secondary: s.weightedValue,
          })),
        },
        tableHeaders: ['Deal / Stage', 'Account & Days', 'Value'],
        tableRows: pb.stalledDeals.slice(0, 4).map((d) => ({
          col1: `${d.dealName} (${d.stage})`,
          col2: `${d.customerName} · ${d.daysInStage}d`,
          col3: formatINRCompact(d.amount),
        })),
        actionLinks: [
          { label: 'Open Revenue Intelligence', workspace: 'revenue', tab: 'pipeline' },
          { label: 'Open Sales-to-Cash', workspace: 'analytics', tab: 'sales_to_cash' },
        ],
        sources: ['Zoho CRM · Pipeline', 'TallyPrime · Customer Billing'],
        followUpQuestions: [
          'Which high-value deals are tied to customers with collection risk?',
          'Which customers should management prioritize immediately?',
        ],
        isSimulated: true,
      }
    );
  }

  // 18. Management Priorities
  if (q.includes('priorit') || q.includes('action') || q.includes('recommend') || q.includes('focus')) {
    const top3 = risks.slice(0, 3);
    return buildStructuredResponse(
      {
        directAnswer: `Top management priorities: (1) ${snapshot.briefing.topActions[0]?.title}, (2) ${snapshot.briefing.topActions[1]?.title}, and (3) ${snapshot.briefing.topActions[2]?.title}.`,
        evidence: `${risks.length} prescriptive actions queued across TallyPrime and Zoho CRM; Health Score stands at ${snapshot.healthScore.overallScore}/100 (${snapshot.healthScore.rating}).`,
        businessImpact: `Executing P1–P3 actions addresses ${formatINRCompact(top3.reduce((s, r) => s + r.financialImpact, 0))} in combined liquidity recovery, margin protection, and billable backlog.`,
        recommendedAction: `${top3[0]?.suggestedAction} (Target: ${top3[0]?.timeframe}).`,
      },
      {
        highlights: [
          { label: 'P1 Priority Impact', value: top3[0]?.impactLabel || '—' },
          { label: 'Health Score', value: `${snapshot.healthScore.overallScore}/100` },
          { label: 'Queued Actions', value: `${risks.length} items` },
        ],
        tableHeaders: ['Prescriptive Action', 'Owner / Timeframe', 'Estimated Impact'],
        tableRows: top3.map((r) => ({
          col1: `${r.priority}: ${r.title}`,
          col2: `${r.responsibleTeam} · ${r.timeframe}`,
          col3: r.impactLabel,
        })),
        actionLinks: [
          { label: 'Open Risk & Actions', workspace: 'intelligence', tab: 'risk' },
          { label: 'Back to Executive Brief', workspace: 'home' },
        ],
        sources: ['FinSight Prescriptive Engine (Tally + Zoho)'],
        followUpQuestions: [
          'What are the three biggest financial risks this quarter?',
          'How much cash could potentially be recovered from overdue invoices?',
        ],
        isSimulated: true,
      }
    );
  }

  // 19. General Business Performance / Unsupported Fallback
  const recognizedTerms = [
    'perform', 'business', 'how', 'summary', 'summarize', 'overview', 'revenue',
    'cash', 'gst', 'health', 'score', 'duplicate', 'balance', 'working', 'liquidity',
    'ratio', 'ebitda', 'tally', 'zoho', 'vendor', 'customer', 'account', 'kpi', 'risk', 'opportunit',
  ];
  if (!recognizedTerms.some((t) => q.includes(t)) && q.length > 3) {
    return {
      content: `I couldn't map "${question}" to a verified metric in the current TallyPrime and Zoho CRM dataset. Here are supported analytical queries for ${snapshot.company.shortName}:`,
      unsupportedNotice:
        'Supported domains: Profit Variance Decomposition, Margin & Expense Drivers, Dept Budget Overruns, AR Recovery, Sales-to-Cash Correlation, YoY Comparisons, and Prescriptive Risks.',
      sources: ['FinSight Simulated Analytical Guard'],
      followUpQuestions: [
        'Why did net profit decline even though revenue grew?',
        'What is the relationship between sales growth and cash collections?',
        'What are the three biggest financial risks this quarter?',
        'Compare current financial performance against the previous year.',
      ],
      isSimulated: true,
    };
  }

  const actionLinks: AIActionLink[] = [
    { label: 'Open Finance Overview', workspace: 'finance', tab: 'overview' },
    { label: 'Open Analytics Workspace', workspace: 'analytics', tab: 'performance' },
    { label: 'Open Intelligence Signals', workspace: 'intelligence', tab: 'insights' },
  ];

  return buildStructuredResponse(
    {
      directAnswer: `${snapshot.company.shortName} recorded ${revKpi.formattedValue} revenue (${revKpi.deltaLabel}), ${gpKpi.formattedValue} gross profit, and ${npKpi.formattedValue} Net Profit (${marginKpi.formattedValue} margin, ${formatSignedBps(marginKpi.deltaPct)}) in ${snapshot.periodLabel}, with ${cashKpi.formattedValue} closing cash and ${snapshot.healthScore.overallScore}/100 Health Score.`,
      evidence: `Top revenue contributor: ${snapshot.categoryContributions[0]?.categoryName} (${formatINRCompact(snapshot.categoryContributions[0]?.revenue || 0)}). Open Zoho CRM pipeline is ${pipeKpi.formattedValue}, while overdue AR stands at ${formatINRCompact(snapshot.overdueReceivables)}.`,
      businessImpact: `Top priority risk (${risks[0]?.priority}): ${risks[0]?.title} (${risks[0]?.impactLabel}).`,
      recommendedAction: `${snapshot.briefing.topActions[0]?.title} (${snapshot.briefing.topActions[0]?.timeframe}).`,
    },
    {
      highlights: [
        { label: 'Revenue (Excl. GST)', value: revKpi.formattedValue },
        { label: 'Net Profit (Margin)', value: `${npKpi.formattedValue} (${marginKpi.formattedValue})` },
        { label: 'Cash / Overdue AR', value: `${cashKpi.formattedValue} / ${formatINRCompact(snapshot.overdueReceivables)}` },
      ],
      miniChart: {
        title: 'Monthly Revenue vs Net Profit',
        type: 'bar',
        data: snapshot.monthlySeries.slice(-6).map((m) => ({
          label: m.label,
          value: m.revenue,
          secondary: m.netProfit,
        })),
      },
      tableHeaders: ['Top Quantified Signal', 'Source', 'Impact'],
      tableRows: insights.slice(0, 4).map((ins) => ({
        col1: ins.title,
        col2: ins.sourceSystem,
        col3: ins.impactLabel,
      })),
      actionLinks,
      sources: ['TallyPrime General Ledger', 'Zoho CRM Deals', 'FinSight Diagnostic Engine'],
      followUpQuestions: [
        'Why did net profit decline even though revenue grew?',
        'What is the relationship between sales growth and cash collections?',
        'What are the three biggest financial risks this quarter?',
      ],
      isSimulated: true,
    }
  );
}

export class SimulatedAIAssistantService implements IAIIntelligenceProvider {
  getSuggestedQuestions(snapshot: DashboardSnapshot): string[] {
    return [
      'Why did net profit decline even though revenue grew?',
      'Which customers contribute most to revenue but have poor payment behaviour?',
      'Which expense categories reduced margin the most?',
      'What is the relationship between sales growth and cash collections?',
      'Which departments had the highest budget overruns?',
      'Which high-value deals are tied to customers with collection risk?',
      'How much cash could potentially be recovered from overdue invoices?',
      'Which customers should management prioritize immediately?',
      'What are the three biggest financial risks this quarter?',
      `Compare current financial performance against the previous year for ${snapshot.company.shortName}.`,
    ];
  }

  async askQuestion(
    question: string,
    snapshot: DashboardSnapshot,
    filters: GlobalFilterState
  ): Promise<ServiceResponse<AIMessage>> {
    const start = Date.now();
    await new Promise((res) => setTimeout(res, 220));
    const built = buildSimulatedAnswer(question, snapshot, filters);
    return {
      data: {
        id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        ...built,
      },
      meta: {
        provider: 'simulated-local',
        generatedAt: new Date().toISOString(),
        latencyMs: Date.now() - start,
      },
    };
  }
}

export const aiAssistantService = new SimulatedAIAssistantService();
