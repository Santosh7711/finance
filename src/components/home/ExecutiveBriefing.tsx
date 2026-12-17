import React, { useState } from 'react';
import {
  ArrowRight,
  Download,
  FileText,
  Printer,
  Sparkles,
} from 'lucide-react';
import { ExecutiveBriefingData, ExecutiveBriefItem, WorkspaceId } from '../../types/finsight';

interface ExecutiveBriefingProps {
  briefing: ExecutiveBriefingData;
  companyName: string;
  onAskAI: (prompt?: string) => void;
  onViewDetails: () => void;
  onNavigateWorkspace?: (workspace: WorkspaceId, tab?: string) => void;
}

type BriefSectionTab = 'summary' | 'all_pillars';

function downloadExecutiveBriefHtml(briefing: ExecutiveBriefingData, companyName: string) {
  const renderList = (title: string, items: ExecutiveBriefItem[]) =>
    `<section style="margin-bottom:18px;">
      <h2 style="font-size:13px;text-transform:uppercase;letter-spacing:0.06em;color:#2563EB;border-bottom:1px solid #E4E8EF;padding-bottom:6px;margin-bottom:10px;">${title}</h2>
      <ol style="padding-left:18px;margin:0;">
        ${items
          .map(
            (i) => `<li style="margin-bottom:10px;font-size:13px;">
              <strong>${i.title}</strong> — <span style="color:#059669;font-weight:600;">${i.impactLabel}</span><br/>
              <span style="color:#475569;font-size:12px;">${i.detail}</span>
              ${i.owner ? `<br/><span style="color:#64748B;font-size:11px;">Owner: ${i.owner} · Timeframe: ${i.timeframe || 'Q1'}</span>` : ''}
            </li>`
          )
          .join('')}
      </ol>
    </section>`;

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>NETLABS FinSight AI — Executive Decision Brief (${companyName})</title>
</head>
<body style="font-family:Inter,Arial,sans-serif;color:#14243A;max-width:860px;margin:32px auto;padding:0 20px;line-height:1.5;">
  <div style="border-bottom:2px solid #14243A;padding-bottom:12px;margin-bottom:18px;">
    <div style="font-size:11px;color:#64748B;text-transform:uppercase;letter-spacing:0.08em;">NETLABS FinSight AI · Executive Decision Brief (Simulated Dataset)</div>
    <h1 style="font-size:20px;margin:6px 0 4px;">${companyName} — ${briefing.periodLabel}</h1>
    <p style="font-size:14px;font-weight:600;color:#14243A;margin:6px 0 0;">${briefing.headline}</p>
  </div>
  ${renderList('Top 3 Business Findings', briefing.topFindings)}
  ${renderList('Top 3 Financial Risks', briefing.topRisks)}
  ${renderList('Top 3 Business Opportunities', briefing.topOpportunities)}
  ${renderList('Top 3 Recommended Management Actions', briefing.topActions)}
  <div style="margin-top:20px;padding:12px;background:#F5F7FA;border:1px solid #E4E8EF;border-radius:8px;font-size:11px;color:#64748B;">
    <strong>Data Scope &amp; Limitations:</strong> ${briefing.dataQualityLimitations}
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute(
    'download',
    `${companyName.toLowerCase().replace(/\s+/g, '_')}_executive_decision_brief.html`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const ExecutiveBriefing: React.FC<ExecutiveBriefingProps> = ({
  briefing,
  companyName,
  onAskAI,
  onViewDetails,
  onNavigateWorkspace,
}) => {
  const [viewMode, setViewMode] = useState<BriefSectionTab>('summary');

  return (
    <section
      aria-label="Executive Decision Brief"
      className="print-brief-card rounded-2xl bg-[#14243A] text-white border border-[#1E3350] shadow-sm overflow-hidden"
    >
      <div className="p-5 sm:p-7">
        {/* Top Metadata & Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
            <span className="font-semibold text-white">Executive Decision Brief</span>
            <span aria-hidden="true">·</span>
            <span>{briefing.periodLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-400">Simulated AI from TallyPrime &amp; Zoho CRM</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <div className="inline-flex rounded-lg bg-white/8 p-0.5 border border-white/12 text-[11px]">
              <button
                type="button"
                onClick={() => setViewMode('summary')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                  viewMode === 'summary' ? 'bg-white text-[#14243A]' : 'text-slate-300 hover:text-white'
                }`}
              >
                Summary Brief
              </button>
              <button
                type="button"
                onClick={() => setViewMode('all_pillars')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                  viewMode === 'all_pillars' ? 'bg-white text-[#14243A]' : 'text-slate-300 hover:text-white'
                }`}
              >
                Full 3-3-3-3 Matrix
              </button>
            </div>
            <button
              type="button"
              onClick={() => downloadExecutiveBriefHtml(briefing, companyName)}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white/8 hover:bg-white/15 border border-white/12 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Download formatted Executive Decision Brief"
            >
              <Download className="w-3.5 h-3.5 text-slate-300" />
              <span className="hidden sm:inline">Export Brief</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white/8 hover:bg-white/15 border border-white/12 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Print Executive Decision Brief"
            >
              <Printer className="w-3.5 h-3.5 text-slate-300" />
              <span className="hidden sm:inline">Print</span>
            </button>
            <button
              type="button"
              onClick={onViewDetails}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white/8 hover:bg-white/15 border border-white/12 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-slate-300" />
              <span>Details</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onAskAI(`Give me a deeper breakdown of ${briefing.periodLabel} performance and recommended actions.`)
              }
              className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Ask AI</span>
            </button>
          </div>
        </div>

        {/* Dynamic Headline */}
        <h1 className="text-lg sm:text-[21px] font-semibold leading-snug tracking-tight text-white max-w-5xl text-balance mb-5">
          {briefing.headline}
        </h1>

        {viewMode === 'summary' ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-0 md:divide-x md:divide-white/10 pt-5 border-t border-white/10">
            {briefing.topFindings.map((item, index) => {
              const toneColor =
                item.tone === 'positive'
                  ? 'text-[#34D399]'
                  : item.tone === 'warning'
                  ? 'text-[#FBBF24]'
                  : 'text-[#F87171]';
              return (
                <div
                  key={item.id}
                  className={`${index === 0 ? 'md:pr-6' : index === 1 ? 'md:px-6' : 'md:pl-6'} flex flex-col justify-between gap-2`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                      <span className="text-slate-400 font-mono-num">FINDING 0{item.rank}</span>
                      <span className={`font-mono-num ${toneColor}`}>{item.impactLabel}</span>
                    </div>
                    <h2 className="text-sm font-semibold text-white leading-snug">{item.title}</h2>
                    <p className="text-xs leading-relaxed text-slate-300">{item.detail}</p>
                  </div>
                  {item.targetWorkspace && onNavigateWorkspace && (
                    <button
                      type="button"
                      onClick={() => onNavigateWorkspace(item.targetWorkspace!, item.targetTab)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#60A5FA] hover:text-white transition-colors self-start cursor-pointer no-print"
                    >
                      <span>Investigate</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-5 border-t border-white/10">
            {[
              { title: 'Top 3 Business Findings', items: briefing.topFindings, accent: 'text-[#60A5FA]' },
              { title: 'Top 3 Financial Risks', items: briefing.topRisks, accent: 'text-[#F87171]' },
              { title: 'Top 3 Business Opportunities', items: briefing.topOpportunities, accent: 'text-[#34D399]' },
              { title: 'Top 3 Management Actions', items: briefing.topActions, accent: 'text-[#FBBF24]' },
            ].map((group) => (
              <div
                key={group.title}
                className="rounded-xl bg-[#0F1C2E] border border-white/10 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <h2 className={`text-xs font-semibold uppercase tracking-wider ${group.accent}`}>
                    {group.title}
                  </h2>
                  <span className="text-[11px] font-mono-num text-slate-400">Ranked 1–3</span>
                </div>
                <div className="divide-y divide-white/10">
                  {group.items.map((item) => (
                    <div key={item.id} className="py-2 first:pt-0 last:pb-0 space-y-1">
                      <div className="flex items-start justify-between gap-2 text-xs">
                        <span className="font-semibold text-white">
                          {item.rank}. {item.title}
                        </span>
                        <span className={`font-mono-num font-semibold shrink-0 ${group.accent}`}>
                          {item.impactLabel}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">{item.detail}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
                        <span>{item.owner ? `${item.owner} · ${item.timeframe}` : item.metricLabel}</span>
                        {item.targetWorkspace && onNavigateWorkspace && (
                          <button
                            type="button"
                            onClick={() => onNavigateWorkspace(item.targetWorkspace!, item.targetTab)}
                            className="text-[#60A5FA] hover:text-white font-semibold cursor-pointer no-print"
                          >
                            Open view →
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recommended Action Footer Strip */}
      <div className="bg-[#0F1C2E] px-5 sm:px-7 py-3.5 border-t border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3">
          <span className="text-xs font-semibold text-[#60A5FA] whitespace-nowrap shrink-0">
            Priority #1 Action
          </span>
          <span className="hidden sm:inline text-slate-500" aria-hidden="true">
            /
          </span>
          <p className="text-xs text-slate-200 font-medium">{briefing.recommendedAction.title}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs shrink-0">
          <span className="text-slate-400">
            Est. Impact:{' '}
            <strong className="text-[#34D399] font-semibold font-mono-num">
              {briefing.recommendedAction.estimatedImpact}
            </strong>
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="text-slate-300">Owner: {briefing.recommendedAction.owner}</span>
          <button
            type="button"
            onClick={onViewDetails}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#60A5FA] hover:text-white transition-colors ml-1 cursor-pointer no-print"
          >
            <span>Full 3-3-3-3 Brief</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
};
