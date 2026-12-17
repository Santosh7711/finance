import React, { useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';

interface AskFinSightBarProps {
  companyName: string;
  suggestedQuestions: string[];
  onAskQuestion: (question: string) => void;
}

export const AskFinSightBar: React.FC<AskFinSightBarProps> = ({
  companyName,
  suggestedQuestions,
  onAskQuestion,
}) => {
  const [input, setInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    onAskQuestion(trimmed);
    setInput('');
  };

  return (
    <section aria-label="Ask FinSight AI" className="card-surface p-5 sm:p-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#64748B] mb-1">
            <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>Ask FinSight AI</span>
            <span aria-hidden="true">·</span>
            <span>Simulated NLP over {companyName}</span>
          </div>
          <h2 className="text-[15px] font-semibold text-[#14243A]">
            Interrogate TallyPrime ledgers and Zoho CRM deals in plain English
          </h2>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask e.g. Why did net margin compress despite revenue growth?"
          className="flex-1 h-10 px-3.5 rounded-xl border border-[#E4E8EF] bg-[#F5F7FA] focus:bg-white text-sm text-[#14243A] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-transparent transition-colors"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Analyze with AI</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </form>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-xs text-[#64748B] mr-1">Suggested:</span>
        {suggestedQuestions.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => onAskQuestion(q)}
            className="text-left px-3 py-1.5 rounded-lg border border-[#E4E8EF] bg-white hover:bg-[#F5F7FA] hover:border-[#2563EB]/40 text-xs text-[#14243A] transition-colors cursor-pointer"
          >
            {q}
          </button>
        ))}
      </div>
    </section>
  );
};
