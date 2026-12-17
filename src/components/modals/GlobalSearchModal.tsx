import React, { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { SearchResultItem } from '../../types/finsight';
import { formatINRCompact } from '../../utils/formatters';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  companyName: string;
  onSearch: (query: string) => SearchResultItem[];
  onSelectResult: (item: SearchResultItem) => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  companyName,
  onSearch,
  onSelectResult,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResultItem[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    setResults(onSearch(query || 'a'));
  }, [isOpen, query, onSearch]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4">
      <div
        className="fixed inset-0 bg-[#14243A]/45"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Global search"
        className="relative z-10 w-full max-w-xl bg-white rounded-2xl border border-[#E4E8EF] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[#E4E8EF]">
          <Search className="w-4 h-4 text-[#64748B] shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${companyName} customers, Tally invoices, Zoho deals, ledgers...`}
            className="flex-1 text-sm text-[#14243A] placeholder:text-[#64748B] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-md hover:bg-[#F5F7FA] flex items-center justify-center text-[#64748B]"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-[#E4E8EF]">
          {results.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#64748B]">
              No matching TallyPrime or Zoho CRM records found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            results.map((item) => (
              <button
                key={`${item.type}-${item.id}`}
                type="button"
                onClick={() => {
                  onSelectResult(item);
                  onClose();
                }}
                className="w-full text-left px-4 py-3 hover:bg-[#F5F7FA] transition-colors flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] text-[#64748B]">
                    <span className="font-semibold text-[#2563EB]">{item.type}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{item.meta}</span>
                  </div>
                  <p className="text-xs font-semibold text-[#14243A] truncate mt-0.5">{item.title}</p>
                  <p className="text-[11px] text-[#64748B] truncate">{item.subtitle}</p>
                </div>
                {item.amount !== undefined && (
                  <span className="text-xs font-bold font-mono-num text-[#14243A] shrink-0">
                    {formatINRCompact(item.amount)}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
