import React from 'react';
import { Calculator, Info, Sparkles, X } from 'lucide-react';
import { enrichTopicExplanation } from '../../services/analyticsEngine';
import { ExplainableTopic } from '../../types/finsight';

interface ExplainDrawerProps {
  topic: ExplainableTopic | null;
  onClose: () => void;
  onAskAI: (prompt: string) => void;
}

export const ExplainDrawer: React.FC<ExplainDrawerProps> = ({
  topic,
  onClose,
  onAskAI,
}) => {
  if (!topic) return null;

  const enriched = enrichTopicExplanation(topic);

  return (
    <div className="fixed inset-0 z-50 flex justify-end pointer-events-none">
      <div
        className="fixed inset-0 bg-[#14243A]/20 pointer-events-auto"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        aria-label={`Explain ${enriched.title}`}
        className="relative z-10 h-full w-full max-w-lg bg-white border-l border-[#E4E8EF] shadow-2xl flex flex-col pointer-events-auto"
      >
        <div className="px-5 py-4 bg-[#14243A] text-white flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] text-[#60A5FA] font-semibold">
              <Calculator className="w-3.5 h-3.5" />
              <span>Explainability Breakdown · {enriched.source}</span>
            </div>
            <h2 className="text-base font-semibold text-white mt-0.5">{enriched.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-200 cursor-pointer"
            aria-label="Close explain drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Current vs Comparison */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-[#F5F7FA] border border-[#E4E8EF]">
              <span className="text-[11px] text-[#64748B]">Observed Value</span>
              <p className="text-lg font-bold font-mono-num text-[#14243A] mt-0.5">
                {enriched.currentValue}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F5F7FA] border border-[#E4E8EF]">
              <span className="text-[11px] text-[#64748B]">
                Comparison ({enriched.comparisonLabel})
              </span>
              <p className="text-sm font-semibold font-mono-num text-[#14243A] mt-1">
                {enriched.comparisonValue}
              </p>
              <span className="text-[11px] font-mono-num text-[#2563EB]">{enriched.deltaSummary}</span>
            </div>
          </div>

          {/* 4-Part Structured Analytical Explanation */}
          <div className="rounded-xl border border-[#E4E8EF] bg-[#F5F7FA] p-4 space-y-3 text-xs">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB] block">
              Structured Diagnostic Analysis
            </span>
            <div className="space-y-2.5">
              <div>
                <span className="font-semibold text-[#14243A] block">1. What changed?</span>
                <p className="text-[#64748B] leading-relaxed">{enriched.whatChanged}</p>
              </div>
              <div>
                <span className="font-semibold text-[#14243A] block">2. What contributed to the change?</span>
                <p className="text-[#64748B] leading-relaxed">{enriched.whatContributed}</p>
              </div>
              <div>
                <span className="font-semibold text-[#14243A] block">3. Why does it matter?</span>
                <p className="text-[#64748B] leading-relaxed">{enriched.whyItMatters}</p>
              </div>
              <div>
                <span className="font-semibold text-[#14243A] block">4. What should management do next?</span>
                <p className="text-[#14243A] leading-relaxed font-medium">{enriched.nextInvestigation}</p>
              </div>
            </div>
            {enriched.causationNote && (
              <div className="pt-2.5 border-t border-[#E4E8EF] flex items-start gap-2 text-[11px] text-[#64748B]">
                <Info className="w-3.5 h-3.5 text-[#0891B2] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#14243A]">Data &amp; Causation Boundary:</strong> {enriched.causationNote}
                </span>
              </div>
            )}
          </div>

          {/* Calculation & Formula */}
          <div className="p-4 rounded-xl border border-[#E4E8EF] space-y-2.5">
            <span className="text-xs font-semibold text-[#14243A] block">
              Calculation Formula
            </span>
            <p className="text-xs font-mono-num bg-[#F5F7FA] p-2.5 rounded-lg text-[#14243A] border border-[#E4E8EF]">
              {enriched.formula}
            </p>
            <ul className="space-y-1.5 pt-1">
              {enriched.calculationSteps.map((step, i) => (
                <li key={i} className="text-xs text-[#64748B] font-mono-num flex items-start gap-2">
                  <span className="text-[#2563EB] font-semibold">0{i + 1}.</span>
                  <span>{step}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Contributing Factors */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-[#14243A]">Contributing Factors</h3>
            <div className="divide-y divide-[#E4E8EF] border border-[#E4E8EF] rounded-xl overflow-hidden">
              {enriched.contributingFactors.map((cf) => (
                <div
                  key={cf.factor}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs bg-white"
                >
                  <span className="font-medium text-[#14243A]">{cf.factor}</span>
                  <span
                    className={`font-mono-num font-semibold shrink-0 ${
                      cf.direction === 'positive'
                        ? 'text-[#059669]'
                        : cf.direction === 'negative'
                        ? 'text-[#E05260]'
                        : 'text-[#64748B]'
                    }`}
                  >
                    {cf.impact}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Supporting Records */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-[#14243A]">Supporting Records</h3>
            <div className="divide-y divide-[#E4E8EF] border border-[#E4E8EF] rounded-xl overflow-hidden">
              {enriched.supportingRecords.map((rec, i) => (
                <div
                  key={i}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs bg-white"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[#14243A] truncate">{rec.label}</p>
                    <p className="text-[11px] text-[#64748B] truncate">{rec.detail}</p>
                  </div>
                  <span className="font-mono-num font-semibold text-[#14243A] shrink-0">
                    {rec.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-[#E4E8EF] bg-[#F5F7FA] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onAskAI(enriched.followUpPrompt);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Ask FinSight AI Follow-Up</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg border border-[#E4E8EF] bg-white text-xs font-medium text-[#14243A] cursor-pointer"
          >
            Close
          </button>
        </div>
      </aside>
    </div>
  );
};
