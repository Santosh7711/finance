import React from 'react';
import { Building2, Calendar, GitCompare, RefreshCw, RotateCcw } from 'lucide-react';
import {
  Company,
  ComparisonPeriodId,
  DateRangeId,
  FinancialYearId,
  GlobalFilterState,
} from '../../types/finsight';

interface FilterBarProps {
  companies: Company[];
  filters: GlobalFilterState;
  onChangeFilters: (next: GlobalFilterState) => void;
  onRefresh: () => void;
  onReset: () => void;
  hasActiveChanges?: boolean;
  isRefreshing: boolean;
  lastSyncedLabel: string;
}

const FY_OPTIONS: { id: FinancialYearId; label: string }[] = [
  { id: 'FY2025-26', label: 'FY 2025-26 (Apr 25 – Mar 26)' },
  { id: 'FY2024-25', label: 'FY 2024-25 (Apr 24 – Mar 25)' },
];

const RANGE_OPTIONS: { id: DateRangeId; label: string }[] = [
  { id: 'FULL_FY', label: 'Full Financial Year (12M)' },
  { id: 'Q1', label: 'Q1 (Apr – Jun)' },
  { id: 'Q2', label: 'Q2 (Jul – Sep)' },
  { id: 'Q3', label: 'Q3 (Oct – Dec)' },
  { id: 'Q4', label: 'Q4 (Jan – Mar)' },
  { id: 'LAST_6M', label: 'H2 / Last 6 Months' },
  { id: 'LAST_3M', label: 'Last 3 Months' },
];

const COMP_OPTIONS: { id: ComparisonPeriodId; label: string }[] = [
  { id: 'PRIOR_YEAR', label: 'vs Prior Year (YoY)' },
  { id: 'PRIOR_PERIOD', label: 'vs Prior Period' },
  { id: 'BUDGET', label: 'vs Approved Budget' },
];

export const FilterBar: React.FC<FilterBarProps> = ({
  companies,
  filters,
  onChangeFilters,
  onRefresh,
  onReset,
  hasActiveChanges = false,
  isRefreshing,
  lastSyncedLabel,
}) => {
  return (
    <div className="sticky top-14 z-30 bg-white border-b border-[#E4E8EF]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: Global Analytical Filters */}
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {/* Company Selector */}
          <label className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-[#E4E8EF] bg-[#F5F7FA] hover:border-[#CBD5E1] transition-colors min-w-0 max-w-full">
            <Building2 className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
            <span className="sr-only">Company</span>
            <select
              value={filters.companyId}
              onChange={(e) => onChangeFilters({ ...filters, companyId: e.target.value })}
              className="bg-transparent text-xs font-semibold text-[#14243A] focus:outline-none cursor-pointer pr-1 min-w-0 max-w-[210px] sm:max-w-[260px] lg:max-w-none truncate"
            >
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          {/* Financial Year */}
          <label className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-[#E4E8EF] bg-white hover:border-[#CBD5E1] transition-colors min-w-0 max-w-full">
            <Calendar className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
            <span className="sr-only">Financial Year</span>
            <select
              value={filters.financialYear}
              onChange={(e) =>
                onChangeFilters({ ...filters, financialYear: e.target.value as FinancialYearId })
              }
              className="bg-transparent text-xs font-medium text-[#14243A] focus:outline-none cursor-pointer pr-1 min-w-0 truncate"
            >
              {FY_OPTIONS.map((fy) => (
                <option key={fy.id} value={fy.id}>
                  {fy.label}
                </option>
              ))}
            </select>
          </label>

          {/* Date Range */}
          <label className="flex items-center h-8 px-2.5 rounded-lg border border-[#E4E8EF] bg-white hover:border-[#CBD5E1] transition-colors min-w-0 max-w-full">
            <span className="sr-only">Date Range</span>
            <select
              value={filters.dateRange}
              onChange={(e) =>
                onChangeFilters({ ...filters, dateRange: e.target.value as DateRangeId })
              }
              className="bg-transparent text-xs font-medium text-[#14243A] focus:outline-none cursor-pointer pr-1 min-w-0 truncate"
            >
              {RANGE_OPTIONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>

          {/* Comparison Period */}
          <label className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-[#E4E8EF] bg-white hover:border-[#CBD5E1] transition-colors min-w-0 max-w-full">
            <GitCompare className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
            <span className="sr-only">Comparison Period</span>
            <select
              value={filters.comparisonPeriod}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  comparisonPeriod: e.target.value as ComparisonPeriodId,
                })
              }
              className="bg-transparent text-xs font-medium text-[#14243A] focus:outline-none cursor-pointer pr-1 min-w-0 truncate"
            >
              {COMP_OPTIONS.map((cp) => (
                <option key={cp.id} value={cp.id}>
                  {cp.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Right: Data Status, Reset & Refresh */}
        <div className="flex items-center gap-2 text-xs text-[#64748B] shrink-0">
          <div className="hidden xl:flex items-center gap-1.5 whitespace-nowrap mr-1">
            <span>Demo Dataset</span>
            <span aria-hidden="true">·</span>
            <span>Simulated TallyPrime &amp; Zoho CRM</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">{lastSyncedLabel}</span>
          </div>
          <button
            type="button"
            onClick={onReset}
            disabled={isRefreshing}
            title="Reset all filters, tabs, AI chat, and demo baseline"
            className={`flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
              hasActiveChanges
                ? 'border-[#2563EB]/35 bg-[#2563EB]/6 text-[#2563EB] hover:bg-[#2563EB]/12'
                : 'border-[#E4E8EF] bg-white hover:bg-[#F5F7FA] text-[#14243A]'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#E4E8EF] bg-white hover:bg-[#F5F7FA] text-xs font-medium text-[#14243A] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#64748B] ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Syncing…' : 'Refresh'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
