import React, { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { DashboardSnapshot } from '../../types/finsight';
import { formatINRCompact, formatPercent } from '../../utils/formatters';

interface Customer360DrawerProps {
  customerId: string | null;
  snapshot: DashboardSnapshot;
  onClose: () => void;
  onAskAI: (prompt: string) => void;
}

export const Customer360Drawer: React.FC<Customer360DrawerProps> = ({
  customerId,
  snapshot,
  onClose,
  onAskAI,
}) => {
  const [tab, setTab] = useState<'financials' | 'collections' | 'crm'>('financials');

  useEffect(() => {
    setTab('financials');
  }, [customerId]);

  if (!customerId) return null;

  const customer = snapshot.customers.find((c) => c.customerId === customerId);
  const perf = snapshot.customerPerformance.find((p) => p.customerId === customerId);
  if (!customer || !perf) return null;

  const custInvoices = snapshot.invoices.filter((i) => i.customerId === customerId);
  const custReceipts = snapshot.receipts.filter((r) => r.customerId === customerId);
  const custDeals = snapshot.deals.filter((d) => d.customerId === customerId);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-[#14243A]/40" onClick={onClose} aria-hidden="true" />
      <aside
        aria-label={`Customer 360: ${customer.name}`}
        className="relative z-10 h-full w-full max-w-2xl bg-white border-l border-[#E4E8EF] shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#14243A] text-white flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
              <span className="font-mono-num">{customer.customerId}</span>
              <span aria-hidden="true">·</span>
              <span>{customer.segment}</span>
              <span aria-hidden="true">·</span>
              <span>{customer.city}</span>
              <span aria-hidden="true">·</span>
              <span>Shared Tally &amp; Zoho Profile</span>
            </div>
            <h2 className="text-base font-semibold text-white mt-0.5">{customer.name}</h2>
            <p className="text-[11px] text-slate-300 font-mono-num mt-0.5">
              GSTIN: {customer.gstin} · Terms: {customer.paymentTermsDays}d · Owner: {customer.zohoAccountOwner}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-200"
            aria-label="Close customer profile"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-[#F5F7FA] border-b border-[#E4E8EF]">
          <div>
            <span className="text-[11px] text-[#64748B]">Booked Rev (Excl. GST)</span>
            <p className="text-sm font-bold font-mono-num text-[#14243A]">
              {formatINRCompact(perf.bookedRevenueExclGst)}
            </p>
            <span className="text-[10px] text-[#64748B]">{perf.validInvoiceCount} Tally invoices</span>
          </div>
          <div>
            <span className="text-[11px] text-[#64748B]">Open AR Balance</span>
            <p className="text-sm font-bold font-mono-num text-[#14243A]">
              {formatINRCompact(perf.outstandingAr)}
            </p>
            <span className="text-[10px] text-[#64748B]">
              {formatPercent(perf.creditUtilizationPct, 0)} of {formatINRCompact(customer.creditLimit)} limit
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[#64748B]">Overdue (&gt;30d)</span>
            <p
              className={`text-sm font-bold font-mono-num ${
                perf.overdueAr > 0 ? 'text-[#E05260]' : 'text-[#059669]'
              }`}
            >
              {formatINRCompact(perf.overdueAr)}
            </p>
            <span className="text-[10px] text-[#64748B]">
              {perf.maxOverdueDays > 0 ? `Max ${perf.maxOverdueDays}d overdue` : 'Within terms'}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[#64748B]">Open Zoho Pipeline</span>
            <p className="text-sm font-bold font-mono-num text-[#2563EB]">
              {formatINRCompact(perf.openPipelineValue)}
            </p>
            <span className="text-[10px] text-[#64748B]">
              {perf.openDealCount} deals ({formatINRCompact(perf.weightedPipelineValue)} wtd)
            </span>
          </div>
        </div>

        {/* Sub-tabs */}
        <div
          role="tablist"
          aria-label="Customer 360 views"
          className="px-5 border-b border-[#E4E8EF] flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0"
        >
          {[
            { id: 'financials' as const, label: `Invoices (${custInvoices.length})` },
            { id: 'collections' as const, label: `Collection History (${custReceipts.length})` },
            { id: 'crm' as const, label: `Zoho Deals & Activity (${custDeals.length})` },
          ].map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`relative py-2.5 px-3 text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === t.id ? 'text-[#2563EB] font-semibold' : 'text-[#64748B] font-medium hover:text-[#14243A]'
              }`}
            >
              {t.label}
              {tab === t.id && (
                <span className="absolute bottom-0 left-2 right-2 h-[2px] bg-[#2563EB] rounded-t" />
              )}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'financials' && (
            <div className="space-y-2.5">
              <p className="text-xs text-[#64748B]">
                TallyPrime Ledger: <span className="font-medium text-[#14243A]">{customer.tallyLedgerName}</span>
              </p>
              {custInvoices.length === 0 ? (
                <p className="text-xs text-[#64748B] py-4">No invoices recorded for this financial year.</p>
              ) : (
                custInvoices.map((inv) => (
                  <div
                    key={inv.invoiceId}
                    className="p-3.5 rounded-xl border border-[#E4E8EF] flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <span className="font-mono-num font-semibold text-[#14243A] block">
                        {inv.invoiceId}
                      </span>
                      <span className="text-[11px] text-[#64748B]">
                        Issued {inv.issueDate} · Due {inv.dueDate} · Taxable {formatINRCompact(inv.taxableAmount)}
                      </span>
                    </div>
                    <div className="text-right font-mono-num">
                      <span className="font-bold text-[#14243A] block">
                        {formatINRCompact(inv.totalAmount)} incl. GST
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${
                          inv.overdueDays > 30
                            ? 'text-[#E05260]'
                            : inv.status === 'Paid'
                            ? 'text-[#059669]'
                            : 'text-[#64748B]'
                        }`}
                      >
                        {inv.outstandingAmount > 0
                          ? `Open ${formatINRCompact(inv.outstandingAmount)} (${inv.overdueDays}d)`
                          : 'Settled'}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'collections' && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold text-[#14243A]">TallyPrime Receipt Vouchers</h3>
              {custReceipts.length === 0 ? (
                <p className="text-xs text-[#64748B] py-4">No receipt vouchers logged in this cycle.</p>
              ) : (
                custReceipts.map((r) => (
                  <div
                    key={r.receiptId}
                    className="p-3.5 rounded-xl border border-[#E4E8EF] flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-mono-num font-semibold text-[#14243A] block">
                        {r.receiptId} · {r.mode}
                      </span>
                      <span className="text-[11px] text-[#64748B]">
                        Date: {r.date} · Against {r.invoiceId}
                      </span>
                    </div>
                    <span className="font-mono-num font-bold text-[#059669]">
                      +{formatINRCompact(r.amount)}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'crm' && (
            <div className="space-y-4">
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold text-[#14243A]">Zoho CRM Opportunities</h3>
                {custDeals.map((d) => (
                  <div
                    key={d.dealId}
                    className="p-3.5 rounded-xl border border-[#E4E8EF] space-y-1 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-semibold text-[#14243A] block">{d.dealName}</span>
                        <span className="text-[11px] text-[#64748B]">
                          {d.dealId} · {d.stage} ({d.probability}%) · Close {d.expectedCloseDate}
                        </span>
                      </div>
                      <span className="font-mono-num font-bold text-[#2563EB]">
                        {formatINRCompact(d.amount)}
                      </span>
                    </div>
                    {d.stalled && d.stallReason && (
                      <p className="text-[11px] text-[#D97706] pt-1 border-t border-[#E4E8EF]">
                        Stalled ({d.daysInStage}d): {d.stallReason}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold text-[#14243A]">Recent Zoho CRM Activity</h3>
                {customer.crmActivities.map((act) => (
                  <div
                    key={act.id}
                    className="p-3 rounded-xl bg-[#F5F7FA] border border-[#E4E8EF] text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                      <span className="font-semibold text-[#14243A]">{act.type}</span>
                      <span className="font-mono-num">
                        {act.date} · {act.owner}
                      </span>
                    </div>
                    <p className="text-xs text-[#14243A]">{act.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[#E4E8EF] bg-[#F5F7FA] flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              onClose();
              onAskAI(
                `Assess credit risk, overdue balance, and open Zoho deals for ${customer.name} (${customer.customerId}).`
              );
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Analyze Account in Ask FinSight</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg border border-[#E4E8EF] bg-white text-xs font-medium text-[#14243A]"
          >
            Close
          </button>
        </div>
      </aside>
    </div>
  );
};
