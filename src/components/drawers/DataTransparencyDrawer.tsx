import React, { useMemo } from 'react';
import { CheckCircle2, Database, RefreshCw, ShieldCheck, X, AlertCircle } from 'lucide-react';
import {
  getMockDatabaseCounts,
  validateSnapshotReconciliation,
} from '../../services/analyticsService';
import { DashboardSnapshot } from '../../types/finsight';

interface DataTransparencyDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  snapshot: DashboardSnapshot;
  lastSyncedLabel: string;
  isRefreshing: boolean;
  onRefresh: () => void;
}

export const DataTransparencyDrawer: React.FC<DataTransparencyDrawerProps> = ({
  isOpen,
  onClose,
  snapshot,
  lastSyncedLabel,
  isRefreshing,
  onRefresh,
}) => {
  const checks = useMemo(() => validateSnapshotReconciliation(snapshot), [snapshot]);
  const counts = useMemo(
    () => getMockDatabaseCounts(snapshot.company.id),
    [snapshot.company.id]
  );

  if (!isOpen) return null;

  const passedCount = checks.filter((c) => c.passed).length;
  const gstrVerifiedVendors = snapshot.vendors.filter((v) => v.gstCompliant).length;
  const mappedCustomersCount = snapshot.customers.filter(
    (c) => Boolean(c.tallyLedgerName) && Boolean(c.zohoAccountOwner)
  ).length;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#14243A]/40"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        aria-label="Data Sources and Financial Reconciliation"
        className="relative z-10 h-full w-full max-w-xl bg-white border-l border-[#E4E8EF] shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#14243A] text-white flex items-start justify-between gap-3 shrink-0">
          <div>
            <div className="flex items-center gap-2 text-[11px] text-slate-300">
              <Database className="w-3.5 h-3.5 text-[#0891B2]" />
              <span>Data Source Transparency &amp; Ledger Audit</span>
            </div>
            <h2 className="text-base font-semibold text-white mt-0.5">
              {snapshot.company.shortName} · Reconciliation Status
            </h2>
            <p className="text-[11px] text-slate-300 mt-0.5">
              Period: {snapshot.periodLabel} · Comparison: {snapshot.comparisonLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-200 cursor-pointer"
            aria-label="Close data transparency drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Simulated Source Connections */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[#14243A]">
                Simulated Source Connections (No Live ERP/CRM)
              </h3>
              <button
                type="button"
                onClick={onRefresh}
                disabled={isRefreshing}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>Refresh ({lastSyncedLabel})</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl border border-[#E4E8EF] bg-[#F5F7FA] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#14243A]">TallyPrime</span>
                  <span className="text-[11px] font-medium text-[#0891B2]">
                    Simulated connection
                  </span>
                </div>
                <p className="text-[11px] font-mono-num text-[#64748B]">
                  Company Code: {snapshot.company.tallyCompanyCode}
                </p>
                <p className="text-[11px] font-mono-num text-[#64748B]">
                  GSTIN: {snapshot.company.gstin}
                </p>
                <p className="text-[11px] text-[#64748B]">
                  Books P&amp;L, Balance Sheet, Invoices, Receipts, Vendor Bills &amp; Bank Ledgers locally.
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-[#E4E8EF] bg-[#F5F7FA] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#14243A]">Zoho CRM</span>
                  <span className="text-[11px] font-medium text-[#0891B2]">
                    Simulated connection
                  </span>
                </div>
                <p className="text-[11px] font-mono-num text-[#64748B]">
                  Org ID: {snapshot.company.zohoOrgId}
                </p>
                <p className="text-[11px] font-mono-num text-[#64748B]">
                  Refresh: {lastSyncedLabel} (Local Engine)
                </p>
                <p className="text-[11px] text-[#64748B]">
                  Tracks open pipeline, weighted stages, rep velocity &amp; stalled deal flags separately.
                </p>
              </div>
            </div>
          </div>

          {/* Mock Record Counts */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-[#14243A]">
              Mock Dataset Record Counts ({snapshot.company.shortName})
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { label: 'P&L Months (FY24-26)', value: counts.companyMonthlyRecords },
                { label: 'Sales Invoices', value: counts.companyInvoices },
                { label: 'Customer Receipts', value: counts.companyReceipts },
                { label: 'Vendor Bills', value: counts.companyVendorBills },
                { label: 'Vendor Payments', value: counts.companyPayments },
                { label: 'Zoho CRM Deals', value: counts.companyDeals },
                { label: 'Shared Customers', value: counts.companyCustomers },
                { label: 'Chart of Ledgers', value: counts.ledgerAccounts },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="p-3 rounded-xl border border-[#E4E8EF] bg-white"
                >
                  <span className="text-[11px] text-[#64748B] block truncate">{stat.label}</span>
                  <span className="text-base font-bold font-mono-num text-[#14243A]">
                    {stat.value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Customer Mapping Status */}
          <div className="p-4 rounded-xl border border-[#E4E8EF] bg-[#F5F7FA] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#14243A]">
                Customer &amp; Vendor Entity Mapping
              </span>
              <span className="font-mono-num font-semibold text-[#059669]">
                {mappedCustomersCount}/{snapshot.customers.length} 1:1 Mapped
              </span>
            </div>
            <p className="text-xs text-[#64748B] leading-relaxed">
              Every customer carries a shared canonical ID linking their TallyPrime Sundry Debtor ledger directly to Zoho CRM opportunities (0 unmapped accounts). {gstrVerifiedVendors}/{snapshot.vendors.length} vendors are GSTR-2B verified; non-compliant ITC risk is isolated in GST &amp; Tax.
            </p>
          </div>

          {/* Financial Validation Checks */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#059669]" />
                <h3 className="text-xs font-semibold text-[#14243A]">
                  Automated Financial Validation Checks
                </h3>
              </div>
              <span className="text-xs font-mono-num font-semibold text-[#059669]">
                {passedCount}/{checks.length} Passed
              </span>
            </div>

            <div className="divide-y divide-[#E4E8EF] border border-[#E4E8EF] rounded-xl overflow-hidden">
              {checks.map((chk) => (
                <div key={chk.id} className="p-3.5 bg-white flex items-start justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      {chk.passed ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5 text-[#E05260] shrink-0" />
                      )}
                      <span className="text-xs font-semibold text-[#14243A]">{chk.label}</span>
                    </div>
                    <p className="text-[11px] text-[#64748B] pl-5 leading-relaxed">
                      {chk.detail}
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-mono-num font-semibold shrink-0 ${
                      chk.passed ? 'text-[#059669]' : 'text-[#E05260]'
                    }`}
                  >
                    {chk.diffLabel}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#E4E8EF] bg-[#F5F7FA] flex items-center justify-between text-xs text-[#64748B]">
          <span>Prepared for FastAPI + SQL Server + Ollama integration</span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg border border-[#E4E8EF] bg-white hover:bg-slate-50 font-medium text-[#14243A] cursor-pointer"
          >
            Close
          </button>
        </div>
      </aside>
    </div>
  );
};
