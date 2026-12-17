import React, { useState } from 'react';
import { CheckCircle2, Sparkles, X } from 'lucide-react';
import {
  AgingBucket,
  AttentionItem,
  DashboardSnapshot,
  KpiMetric,
  PipelineStageSummary,
} from '../../types/finsight';
import { formatINRCompact, formatPercent, formatSignedBps } from '../../utils/formatters';

export type DrawerPayload =
  | { kind: 'briefing' }
  | { kind: 'kpi'; kpi: KpiMetric }
  | { kind: 'health' }
  | { kind: 'aging'; bucket: AgingBucket }
  | { kind: 'pipeline'; stage: PipelineStageSummary }
  | { kind: 'category'; categoryId: string }
  | { kind: 'attention'; item: AttentionItem }
  | { kind: 'customer'; customerId: string };

interface DetailDrawerProps {
  payload: DrawerPayload | null;
  snapshot: DashboardSnapshot;
  onClose: () => void;
  onAskAI: (prompt: string) => void;
}

export const DetailDrawer: React.FC<DetailDrawerProps> = ({
  payload,
  snapshot,
  onClose,
  onAskAI,
}) => {
  const [actionTakenIds, setActionTakenIds] = useState<Record<string, boolean>>({});

  if (!payload) return null;

  const markAction = (key: string) => {
    setActionTakenIds((prev) => ({ ...prev, [key]: true }));
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#14243A]/40"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        aria-label="Supporting Details"
        className="relative z-10 h-full w-full max-w-xl bg-white border-l border-[#E4E8EF] shadow-2xl flex flex-col"
      >
        {/* Top Drawer Header */}
        <div className="px-5 py-4 border-b border-[#E4E8EF] flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] text-[#64748B]">
              {snapshot.company.shortName} · {snapshot.periodLabel}
            </span>
            <h2 className="text-base font-semibold text-[#14243A]">
              {payload.kind === 'briefing' && 'Executive Briefing & Action Plan'}
              {payload.kind === 'kpi' && `${payload.kpi.label} — Ledger Breakdown`}
              {payload.kind === 'health' && 'Financial Health Score Methodology'}
              {payload.kind === 'aging' && `Receivables Aging — ${payload.bucket.bucket}`}
              {payload.kind === 'pipeline' && `Zoho CRM Stage — ${payload.stage.stage}`}
              {payload.kind === 'category' && 'Business Category Performance'}
              {payload.kind === 'attention' && payload.item.typeLabel}
              {payload.kind === 'customer' && 'Customer 360 (TallyPrime + Zoho CRM)'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-[#E4E8EF] hover:bg-[#F5F7FA] flex items-center justify-center text-[#64748B] hover:text-[#14243A]"
            aria-label="Close details drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {payload.kind === 'briefing' && (
            <>
              <div className="rounded-xl bg-[#14243A] text-white p-4 space-y-2">
                <span className="text-[11px] text-slate-300">Executive Decision Brief · {snapshot.briefing.periodLabel}</span>
                <p className="text-sm font-semibold leading-snug">{snapshot.briefing.headline}</p>
                <p className="text-xs text-slate-300">{snapshot.briefing.subheadline}</p>
              </div>

              {[
                { label: 'Top 3 Business Findings', items: snapshot.briefing.topFindings, badgeColor: 'text-[#2563EB]' },
                { label: 'Top 3 Financial Risks', items: snapshot.briefing.topRisks, badgeColor: 'text-[#E05260]' },
                { label: 'Top 3 Business Opportunities', items: snapshot.briefing.topOpportunities, badgeColor: 'text-[#059669]' },
                { label: 'Top 3 Recommended Actions', items: snapshot.briefing.topActions, badgeColor: 'text-[#D97706]' },
              ].map((sec) => (
                <div key={sec.label} className="space-y-2">
                  <h3 className={`text-xs font-semibold uppercase tracking-wider ${sec.badgeColor}`}>
                    {sec.label}
                  </h3>
                  {sec.items.map((item) => (
                    <div key={item.id} className="p-3 rounded-xl border border-[#E4E8EF] bg-[#F5F7FA] space-y-1">
                      <div className="flex items-start justify-between gap-2 text-xs">
                        <p className="font-semibold text-[#14243A]">{item.rank}. {item.title}</p>
                        <span className={`font-mono-num font-semibold shrink-0 ${sec.badgeColor}`}>
                          {item.impactLabel}
                        </span>
                      </div>
                      <p className="text-xs text-[#64748B] leading-relaxed">{item.detail}</p>
                      {(item.owner || item.timeframe) && (
                        <p className="text-[11px] text-[#64748B] font-mono-num">
                          Owner: {item.owner || '—'} · Timeframe: {item.timeframe || 'Q1'}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ))}

              <div className="p-3.5 rounded-xl border border-[#E4E8EF] bg-white text-[11px] text-[#64748B] leading-relaxed">
                <strong className="text-[#14243A]">Data Scope &amp; Limitations: </strong>
                {snapshot.briefing.dataQualityLimitations}
              </div>
            </>
          )}

          {payload.kind === 'kpi' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl border border-[#E4E8EF] bg-[#F5F7FA]">
                  <span className="text-[11px] text-[#64748B]">Current Period</span>
                  <p className="text-xl font-bold text-[#14243A] font-mono-num mt-0.5">
                    {payload.kpi.formattedValue}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl border border-[#E4E8EF] bg-[#F5F7FA]">
                  <span className="text-[11px] text-[#64748B]">Variance</span>
                  <p className="text-sm font-semibold text-[#14243A] font-mono-num mt-1">
                    {payload.kpi.deltaLabel}
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[#14243A] mb-2">
                  Period Series ({payload.kpi.source})
                </h3>
                <div className="border border-[#E4E8EF] rounded-xl overflow-hidden">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F5F7FA] border-b border-[#E4E8EF] text-[#64748B]">
                        <th className="py-2 px-3 font-semibold">Period / Bucket</th>
                        <th className="py-2 px-3 font-semibold text-right">Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E8EF]">
                      {payload.kpi.sparkline.map((pt) => (
                        <tr key={pt.label}>
                          <td className="py-2 px-3 text-[#14243A] font-medium">{pt.label}</td>
                          <td className="py-2 px-3 text-right font-mono-num text-[#14243A] font-semibold">
                            {payload.kpi.isPercentage
                              ? formatPercent(pt.value)
                              : formatINRCompact(pt.value)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {payload.kind === 'health' && (
            <>
              <div className="p-4 rounded-xl bg-[#F5F7FA] border border-[#E4E8EF] space-y-2">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-semibold text-[#14243A]">Composite Health Score</span>
                  <span className="text-2xl font-bold font-mono-num text-[#14243A]">
                    {snapshot.healthScore.overallScore} / 100 ({snapshot.healthScore.rating})
                  </span>
                </div>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  {snapshot.healthScore.methodologyNote}
                </p>
              </div>

              <div className="space-y-3">
                {snapshot.healthScore.pillars.map((p) => (
                  <div key={p.id} className="p-3.5 rounded-xl border border-[#E4E8EF] space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#14243A]">
                        {p.name} ({p.weightPct}% weight)
                      </span>
                      <span className="font-mono-num font-bold text-[#14243A]">
                        {p.score}/100 (+{p.weightedContribution} pts)
                      </span>
                    </div>
                    <p className="text-xs text-[#2563EB] font-mono-num">{p.rawMetricLabel}</p>
                    <p className="text-[11px] text-[#64748B]">{p.benchmarkLabel}</p>
                    <p className="text-xs text-[#64748B] pt-1">{p.explanation}</p>
                  </div>
                ))}
              </div>
            </>
          )}

          {payload.kind === 'aging' && (
            <>
              <div className="p-4 rounded-xl bg-[#F5F7FA] border border-[#E4E8EF] flex items-center justify-between">
                <div>
                  <span className="text-xs text-[#64748B]">Bucket Balance</span>
                  <p className="text-xl font-bold text-[#14243A] font-mono-num">
                    {formatINRCompact(payload.bucket.amount)}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs text-[#64748B]">Share of Total AR</span>
                  <p className="text-base font-semibold text-[#14243A] font-mono-num">
                    {formatPercent(payload.bucket.sharePct)}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold text-[#14243A]">
                  Matching TallyPrime Invoices
                </h3>
                {snapshot.invoices
                  .filter((inv) => {
                    if (inv.outstandingAmount <= 0) return false;
                    if (payload.bucket.bucket === '0-30 Days') return inv.overdueDays <= 30;
                    if (payload.bucket.bucket === '31-60 Days')
                      return inv.overdueDays > 30 && inv.overdueDays <= 60;
                    if (payload.bucket.bucket === '61-90 Days')
                      return inv.overdueDays > 60 && inv.overdueDays <= 90;
                    return inv.overdueDays > 90;
                  })
                  .map((inv) => (
                    <div
                      key={inv.invoiceId}
                      className="p-3.5 rounded-xl border border-[#E4E8EF] flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#14243A]">{inv.customerName}</p>
                        <p className="text-[11px] text-[#64748B] font-mono-num">
                          {inv.invoiceId} · Shared ID: {inv.customerId} · Due {inv.dueDate}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-bold text-[#14243A] font-mono-num">
                          {formatINRCompact(inv.outstandingAmount)}
                        </p>
                        <p className="text-[11px] text-[#E05260] font-mono-num">
                          {inv.overdueDays > 0 ? `${inv.overdueDays}d overdue` : 'Current'}
                        </p>
                      </div>
                    </div>
                  ))}
              </div>
            </>
          )}

          {payload.kind === 'pipeline' && (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-[#F5F7FA] border border-[#E4E8EF]">
                  <span className="text-[11px] text-[#64748B]">Stage Value</span>
                  <p className="text-base font-bold font-mono-num text-[#14243A]">
                    {formatINRCompact(payload.stage.totalValue)}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#F5F7FA] border border-[#E4E8EF]">
                  <span className="text-[11px] text-[#64748B]">Weighted</span>
                  <p className="text-base font-bold font-mono-num text-[#2563EB]">
                    {formatINRCompact(payload.stage.weightedValue)}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#F5F7FA] border border-[#E4E8EF]">
                  <span className="text-[11px] text-[#64748B]">Avg Age</span>
                  <p className="text-base font-bold font-mono-num text-[#14243A]">
                    {payload.stage.avgDaysInStage} days
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold text-[#14243A]">
                  Zoho CRM Deals &amp; Tally Credit Cross-Check
                </h3>
                {snapshot.deals
                  .filter((d) => d.stage === payload.stage.stage)
                  .map((deal) => {
                    const custOverdue = snapshot.invoices
                      .filter((i) => i.customerId === deal.customerId && i.overdueDays > 30)
                      .reduce((s, i) => s + i.outstandingAmount, 0);

                    return (
                      <div key={deal.dealId} className="p-3.5 rounded-xl border border-[#E4E8EF] space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold text-[#14243A]">{deal.dealName}</p>
                            <p className="text-[11px] text-[#64748B]">
                              {deal.customerName} · {deal.customerId} · Owner: {deal.owner}
                            </p>
                          </div>
                          <span className="text-xs font-bold font-mono-num text-[#14243A]">
                            {formatINRCompact(deal.amount)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between text-[11px] text-[#64748B]">
                          <span>
                            Prob: {deal.probability}% · {deal.daysInStage}d in stage
                          </span>
                          {custOverdue > 0 && (
                            <span className="text-[#E05260] font-semibold font-mono-num">
                              Tally Overdue: {formatINRCompact(custOverdue)}
                            </span>
                          )}
                        </div>
                        {deal.stalled && deal.stallReason && (
                          <p className="text-[11px] text-[#D97706] pt-1 border-t border-[#E4E8EF]">
                            Stall note: {deal.stallReason}
                          </p>
                        )}
                      </div>
                    );
                  })}
              </div>
            </>
          )}

          {payload.kind === 'category' && (() => {
            const cat = snapshot.categoryContributions.find((c) => c.categoryId === payload.categoryId);
            if (!cat) return null;
            return (
              <>
                <div className="p-4 rounded-xl bg-[#F5F7FA] border border-[#E4E8EF] space-y-2">
                  <h3 className="text-sm font-semibold text-[#14243A]">{cat.categoryName}</h3>
                  <div className="grid grid-cols-3 gap-3 pt-1">
                    <div>
                      <span className="text-[11px] text-[#64748B]">Revenue</span>
                      <p className="text-base font-bold font-mono-num text-[#14243A]">
                        {formatINRCompact(cat.revenue)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-[#64748B]">Gross Margin</span>
                      <p className="text-base font-bold font-mono-num text-[#14243A]">
                        {formatPercent(cat.grossMarginPct)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-[#64748B]">Margin Drift</span>
                      <p
                        className={`text-base font-bold font-mono-num ${
                          cat.marginDeltaBps < 0 ? 'text-[#E05260]' : 'text-[#059669]'
                        }`}
                      >
                        {formatSignedBps(cat.marginDeltaBps)}
                      </p>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  Category revenue accounts for {formatPercent(cat.sharePct)} of total sales in {snapshot.periodLabel}, generating {formatINRCompact(cat.grossProfit)} in gross profit.
                </p>
              </>
            );
          })()}

          {payload.kind === 'attention' && (() => {
            const item = payload.item;
            const relatedInvoices = snapshot.invoices.filter((i) =>
              item.relatedInvoiceIds?.includes(i.invoiceId)
            );
            const relatedDeals = snapshot.deals.filter((d) =>
              item.relatedDealIds?.includes(d.dealId)
            );
            const done = !!actionTakenIds[item.id];

            return (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-[#64748B]">
                    <span>{item.sourceSystem}</span>
                    <span className="font-mono-num font-semibold text-[#14243A]">{item.impactLabel}</span>
                  </div>
                  <h3 className="text-base font-semibold text-[#14243A]">{item.title}</h3>
                  <p className="text-xs text-[#64748B] leading-relaxed">{item.detailsSummary}</p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {item.supportingMetrics.map((m) => (
                    <div key={m.label} className="p-3 rounded-xl bg-[#F5F7FA] border border-[#E4E8EF]">
                      <span className="text-[11px] text-[#64748B] block">{m.label}</span>
                      <span className="text-sm font-bold font-mono-num text-[#14243A]">{m.value}</span>
                    </div>
                  ))}
                </div>

                {relatedInvoices.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-[#14243A]">
                      Linked TallyPrime Invoices
                    </h4>
                    {relatedInvoices.map((inv) => (
                      <div
                        key={inv.invoiceId}
                        className="p-3 rounded-xl border border-[#E4E8EF] flex items-center justify-between text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[#14243A] font-mono-num">{inv.invoiceId}</p>
                          <p className="text-[11px] text-[#64748B]">
                            {inv.customerName} · Due {inv.dueDate}
                          </p>
                        </div>
                        <div className="text-right font-mono-num">
                          <p className="font-bold text-[#14243A]">{formatINRCompact(inv.outstandingAmount)}</p>
                          <p className="text-[11px] text-[#E05260]">{inv.overdueDays}d overdue</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {relatedDeals.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-[#14243A]">
                      Linked Zoho CRM Deals (Shared Customer ID)
                    </h4>
                    {relatedDeals.map((deal) => (
                      <div
                        key={deal.dealId}
                        className="p-3 rounded-xl border border-[#E4E8EF] flex items-center justify-between text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[#14243A]">{deal.dealName}</p>
                          <p className="text-[11px] text-[#64748B]">
                            {deal.dealId} · {deal.stage} ({deal.probability}%) · {deal.owner}
                          </p>
                        </div>
                        <span className="font-bold font-mono-num text-[#2563EB]">
                          {formatINRCompact(deal.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="p-4 rounded-xl border border-[#2563EB]/25 bg-[#2563EB]/5 space-y-2.5">
                  <p className="text-xs font-semibold text-[#2563EB]">Recommended Next Step</p>
                  <p className="text-xs text-[#14243A] leading-relaxed">{item.recommendedStep}</p>
                  <div className="pt-1 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#64748B]">Team: {item.responsibleTeam}</span>
                    <button
                      type="button"
                      onClick={() => markAction(item.id)}
                      disabled={done}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        done
                          ? 'bg-[#059669]/10 text-[#059669]'
                          : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{done ? 'Assigned to Team (Demo)' : 'Assign Follow-up'}</span>
                    </button>
                  </div>
                </div>
              </>
            );
          })()}

          {payload.kind === 'customer' && (() => {
            const cust = snapshot.customers.find((c) => c.customerId === payload.customerId);
            if (!cust) return null;
            const custInvoices = snapshot.invoices.filter((i) => i.customerId === cust.customerId);
            const custDeals = snapshot.deals.filter((d) => d.customerId === cust.customerId);
            return (
              <>
                <div className="p-4 rounded-xl bg-[#F5F7FA] border border-[#E4E8EF] space-y-1">
                  <p className="text-sm font-semibold text-[#14243A]">{cust.name}</p>
                  <p className="text-xs text-[#64748B]">
                    Shared ID: <span className="font-mono-num">{cust.customerId}</span> · {cust.segment} · {cust.city}
                  </p>
                  <p className="text-[11px] text-[#64748B] font-mono-num">
                    GSTIN: {cust.gstin} · Credit Limit: {formatINRCompact(cust.creditLimit)} · Terms: {cust.paymentTermsDays}d
                  </p>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-[#14243A]">TallyPrime Invoices ({custInvoices.length})</h4>
                  {custInvoices.length === 0 ? (
                    <p className="text-xs text-[#64748B]">No open invoices in this period.</p>
                  ) : (
                    custInvoices.map((inv) => (
                      <div key={inv.invoiceId} className="p-3 rounded-xl border border-[#E4E8EF] flex justify-between text-xs">
                        <div>
                          <p className="font-mono-num font-semibold text-[#14243A]">{inv.invoiceId}</p>
                          <p className="text-[11px] text-[#64748B]">Due {inv.dueDate} · {inv.status}</p>
                        </div>
                        <div className="text-right font-mono-num">
                          <p className="font-bold text-[#14243A]">{formatINRCompact(inv.outstandingAmount)}</p>
                          {inv.overdueDays > 0 && (
                            <p className="text-[11px] text-[#E05260]">{inv.overdueDays}d overdue</p>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-[#14243A]">Zoho CRM Deals ({custDeals.length})</h4>
                  {custDeals.length === 0 ? (
                    <p className="text-xs text-[#64748B]">No deals logged in Zoho CRM.</p>
                  ) : (
                    custDeals.map((d) => (
                      <div key={d.dealId} className="p-3 rounded-xl border border-[#E4E8EF] flex justify-between text-xs">
                        <div>
                          <p className="font-semibold text-[#14243A]">{d.dealName}</p>
                          <p className="text-[11px] text-[#64748B]">{d.stage} · {d.probability}% · {d.owner}</p>
                        </div>
                        <span className="font-bold font-mono-num text-[#2563EB]">{formatINRCompact(d.amount)}</span>
                      </div>
                    ))
                  )}
                </div>
              </>
            );
          })()}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[#E4E8EF] bg-[#F5F7FA] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              const prompt =
                payload.kind === 'attention'
                  ? `Analyze "${payload.item.title}" and outline financial recovery options.`
                  : payload.kind === 'kpi'
                  ? `Explain the trend and drivers behind ${payload.kpi.label}.`
                  : `Summarize key risks and opportunities for ${snapshot.company.shortName}.`;
              onClose();
              onAskAI(prompt);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Analyze in Ask FinSight</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg border border-[#E4E8EF] bg-white hover:bg-slate-50 text-xs font-medium text-[#14243A]"
          >
            Close
          </button>
        </div>
      </aside>
    </div>
  );
};
