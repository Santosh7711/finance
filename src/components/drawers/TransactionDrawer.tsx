import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Download, Search, X } from 'lucide-react';
import { exportToCsv } from '../../utils/csvExport';
import { formatINRCompact } from '../../utils/formatters';

export interface TransactionRow {
  id: string;
  date: string;
  party: string;
  reference: string;
  categoryOrLedger: string;
  status: string;
  amount: number;
  outstanding?: number;
  overdueDays?: number;
  source: 'TallyPrime' | 'Zoho CRM';
  customerId?: string;
}

interface TransactionDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  rows: TransactionRow[];
  onSelectCustomer?: (customerId: string) => void;
}

type TxSortField = 'date' | 'party' | 'status' | 'amount';

export const TransactionDrawer: React.FC<TransactionDrawerProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  rows,
  onSelectCustomer,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortField, setSortField] = useState<TxSortField>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  useEffect(() => {
    if (isOpen) {
      setSearch('');
      setStatusFilter('ALL');
      setSortField('date');
      setSortDir('desc');
    }
  }, [isOpen, title]);

  const statuses = useMemo(
    () => ['ALL', ...Array.from(new Set(rows.map((r) => r.status)))],
    [rows]
  );

  const toggleSort = (field: TxSortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'party' || field === 'status' ? 'asc' : 'desc');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matched = rows.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.party.toLowerCase().includes(q) ||
        r.reference.toLowerCase().includes(q) ||
        r.categoryOrLedger.toLowerCase().includes(q)
      );
    });
    const mult = sortDir === 'asc' ? 1 : -1;
    return [...matched].sort((a, b) => {
      if (sortField === 'amount') return (a.amount - b.amount) * mult;
      if (sortField === 'party') return a.party.localeCompare(b.party) * mult;
      if (sortField === 'status') return a.status.localeCompare(b.status) * mult;
      return a.date.localeCompare(b.date) * mult;
    });
  }, [rows, search, statusFilter, sortField, sortDir]);

  if (!isOpen) return null;

  const renderSortIcon = (field: TxSortField) => {
    if (sortField !== field) return <ArrowUpDown className="w-3 h-3 opacity-50" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-[#2563EB]" />
    ) : (
      <ArrowDown className="w-3 h-3 text-[#2563EB]" />
    );
  };

  const handleExport = () => {
    exportToCsv(
      `${title.toLowerCase().replace(/\s+/g, '_')}.csv`,
      ['Voucher/ID', 'Date', 'Party', 'Reference', 'Category/Ledger', 'Status', 'Amount (INR)', 'Outstanding (INR)', 'Source'],
      filtered.map((r) => [
        r.id,
        r.date,
        r.party,
        r.reference,
        r.categoryOrLedger,
        r.status,
        r.amount,
        r.outstanding ?? '',
        r.source,
      ])
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-[#14243A]/40" onClick={onClose} aria-hidden="true" />
      <aside
        aria-label={title}
        className="relative z-10 h-full w-full max-w-2xl bg-white border-l border-[#E4E8EF] shadow-2xl flex flex-col"
      >
        <div className="px-5 py-4 border-b border-[#E4E8EF] flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] text-[#64748B]">{subtitle}</span>
            <h2 className="text-base font-semibold text-[#14243A]">
              {title} ({filtered.length})
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#E4E8EF] hover:bg-[#F5F7FA] text-xs font-medium text-[#14243A] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#64748B]" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg border border-[#E4E8EF] hover:bg-[#F5F7FA] flex items-center justify-center text-[#64748B] cursor-pointer"
              aria-label="Close transaction drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search & Filter */}
        <div className="px-5 py-3 border-b border-[#E4E8EF] bg-[#F5F7FA] flex flex-wrap items-center gap-2.5">
          <div className="flex-1 min-w-[200px] relative">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search voucher ID, party, ledger..."
              className="w-full h-8 pl-8 pr-3 rounded-lg border border-[#E4E8EF] bg-white text-xs text-[#14243A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter transactions by status"
            className="h-8 px-2.5 rounded-lg border border-[#E4E8EF] bg-white text-xs font-medium text-[#14243A] focus:outline-none"
          >
            {statuses.map((st) => (
              <option key={st} value={st}>
                {st === 'ALL' ? 'All Statuses' : st}
              </option>
            ))}
          </select>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#64748B]">
              No matching transactions found.
            </div>
          ) : (
            <table className="w-full text-xs text-left border-collapse">
              <thead className="sticky top-0 bg-[#F5F7FA] border-b border-[#E4E8EF] text-[#64748B]">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">
                    <button
                      type="button"
                      onClick={() => toggleSort('date')}
                      className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer"
                    >
                      <span>Voucher / Date</span>
                      {renderSortIcon('date')}
                    </button>
                  </th>
                  <th className="py-2.5 px-4 font-semibold">
                    <button
                      type="button"
                      onClick={() => toggleSort('party')}
                      className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer"
                    >
                      <span>Party &amp; Ledger</span>
                      {renderSortIcon('party')}
                    </button>
                  </th>
                  <th className="py-2.5 px-4 font-semibold">
                    <button
                      type="button"
                      onClick={() => toggleSort('status')}
                      className="inline-flex items-center gap-1 hover:text-[#14243A] cursor-pointer"
                    >
                      <span>Status</span>
                      {renderSortIcon('status')}
                    </button>
                  </th>
                  <th className="py-2.5 px-4 font-semibold text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('amount')}
                      className="inline-flex items-center justify-end gap-1 hover:text-[#14243A] cursor-pointer ml-auto"
                    >
                      <span>Amount</span>
                      {renderSortIcon('amount')}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E8EF]">
                {filtered.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => {
                      if (row.customerId && onSelectCustomer) {
                        onSelectCustomer(row.customerId);
                      }
                    }}
                    className={`${
                      row.customerId && onSelectCustomer ? 'cursor-pointer hover:bg-[#F5F7FA]' : ''
                    }`}
                  >
                    <td className="py-2.5 px-4">
                      <span className="font-mono-num font-semibold text-[#14243A] block">
                        {row.id}
                      </span>
                      <span className="text-[11px] font-mono-num text-[#64748B]">
                        {row.date} · {row.source}
                      </span>
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="font-medium text-[#14243A] block">{row.party}</span>
                      <span className="text-[11px] text-[#64748B]">
                        {row.categoryOrLedger} · {row.reference}
                      </span>
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`font-medium ${
                          row.status === 'Overdue' || row.status === 'Stalled'
                            ? 'text-[#E05260] font-semibold'
                            : row.status === 'Paid' || row.status === 'Settled' || row.status === 'Closed Won'
                            ? 'text-[#059669]'
                            : 'text-[#64748B]'
                        }`}
                      >
                        {row.status}
                        {row.overdueDays && row.overdueDays > 0 ? ` (${row.overdueDays}d)` : ''}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-num">
                      <span className="font-bold text-[#14243A] block">
                        {formatINRCompact(row.amount)}
                      </span>
                      {row.outstanding !== undefined && row.outstanding > 0 && (
                        <span className="text-[11px] text-[#D97706]">
                          Due: {formatINRCompact(row.outstanding)}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </aside>
    </div>
  );
};
