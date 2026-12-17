import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowUpRight, ChevronRight, TrendingUp, Wallet } from 'lucide-react';
import { AttentionItem } from '../../types/finsight';
import { SegmentedTabGroup } from '../workspaces/WorkspaceShared';

interface NeedsAttentionProps {
  items: AttentionItem[];
  demoResetKey?: number;
  onSelectItem: (item: AttentionItem) => void;
}

type FilterType = 'all' | AttentionItem['type'];

export const NeedsAttention: React.FC<NeedsAttentionProps> = ({
  items,
  demoResetKey,
  onSelectItem,
}) => {
  const [filter, setFilter] = useState<FilterType>('all');

  useEffect(() => {
    if (demoResetKey) {
      setFilter('all');
    }
  }, [demoResetKey]);

  const filtered = filter === 'all' ? items : items.filter((i) => i.type === filter);

  const counts = {
    all: items.length,
    collection_risk: items.filter((i) => i.type === 'collection_risk').length,
    expense_anomaly: items.filter((i) => i.type === 'expense_anomaly').length,
    sales_opportunity: items.filter((i) => i.type === 'sales_opportunity').length,
  };

  return (
    <section aria-label="Needs Your Attention" className="card-surface overflow-hidden">
      {/* Header + Segmented Filter */}
      <div className="px-5 py-4 border-b border-[#E4E8EF] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-[#14243A]">Needs Your Attention</h2>
          <p className="text-xs text-[#64748B]">
            Ranked collection risks, expense anomalies, and Zoho sales opportunities · Click any item for supporting ledger &amp; CRM evidence
          </p>
        </div>

        <div className="shrink-0 max-w-full">
          <SegmentedTabGroup
            ariaLabel="Filter attention items"
            surface="subtle"
            activeId={filter}
            onChange={(id) => setFilter(id as FilterType)}
            items={[
              { id: 'all', label: `All (${counts.all})` },
              { id: 'collection_risk', label: `Collections (${counts.collection_risk})` },
              { id: 'expense_anomaly', label: `Expenses (${counts.expense_anomaly})` },
              { id: 'sales_opportunity', label: `Opportunities (${counts.sales_opportunity})` },
            ]}
          />
        </div>
      </div>

      {/* Items List */}
      <div className="divide-y divide-[#E4E8EF]">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#64748B]">
            No items in this category for the current filter.
          </div>
        ) : (
          filtered.map((item, idx) => {
            const metaStyle =
              item.severity === 'critical'
                ? { labelColor: 'text-[#E05260]', Icon: Wallet }
                : item.severity === 'high'
                ? { labelColor: 'text-[#D97706]', Icon: AlertTriangle }
                : { labelColor: 'text-[#059669]', Icon: TrendingUp };

            const IconComp = metaStyle.Icon;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectItem(item)}
                className="w-full text-left px-5 py-4 hover:bg-[#F5F7FA]/80 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2563EB]"
              >
                <div className="space-y-1.5 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono-num text-[#64748B]">0{idx + 1}</span>
                    <span aria-hidden="true" className="text-[#CBD5E1]">
                      ·
                    </span>
                    <span className={`inline-flex items-center gap-1 font-semibold ${metaStyle.labelColor}`}>
                      <IconComp className="w-3.5 h-3.5" />
                      {item.typeLabel}
                    </span>
                    <span aria-hidden="true" className="text-[#CBD5E1]">
                      ·
                    </span>
                    <span className="text-[#64748B]">{item.sourceSystem}</span>
                    <span aria-hidden="true" className="text-[#CBD5E1]">
                      ·
                    </span>
                    <span className="text-[#64748B]">Team: {item.responsibleTeam}</span>
                  </div>

                  <h3 className="text-sm font-semibold text-[#14243A] group-hover:text-[#2563EB] transition-colors">
                    {item.title}
                  </h3>

                  <p className="text-xs text-[#64748B] leading-relaxed">
                    <strong className="font-medium text-[#14243A]">Evidence:</strong> {item.evidence}
                  </p>
                  <p className="text-xs text-[#14243A]">
                    <strong className="font-semibold text-[#2563EB]">Next step:</strong> {item.recommendedStep}
                  </p>
                </div>

                <div className="flex lg:flex-col items-center lg:items-end justify-between gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-[#E4E8EF]">
                  <div className="text-left lg:text-right">
                    <span className="text-[11px] text-[#64748B] block">Financial Impact</span>
                    <span
                      className={`text-base font-bold font-mono-num ${
                        item.severity === 'critical'
                          ? 'text-[#E05260]'
                          : item.severity === 'high'
                          ? 'text-[#D97706]'
                          : 'text-[#059669]'
                      }`}
                    >
                      {item.impactLabel}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] group-hover:translate-x-0.5 transition-transform">
                    <span>Supporting details</span>
                    {item.severity === 'opportunity' ? (
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
};
