import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronRight,
  Maximize2,
  Minimize2,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AIMessage, DashboardSnapshot, WorkspaceId } from '../../types/finsight';
import { formatINRChartAxis, formatINRCompact } from '../../utils/formatters';

interface AskFinSightDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  snapshot: DashboardSnapshot;
  messages: AIMessage[];
  isThinking: boolean;
  suggestedQuestions: string[];
  onSendQuestion: (question: string) => void;
  onNavigateWorkspace?: (workspace: WorkspaceId, tab?: string) => void;
}

export const AskFinSightDrawer: React.FC<AskFinSightDrawerProps> = ({
  isOpen,
  onClose,
  snapshot,
  messages,
  isThinking,
  suggestedQuestions,
  onSendQuestion,
  onNavigateWorkspace,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen && !collapsed) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, collapsed, messages, isThinking]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isThinking) return;
    onSendQuestion(trimmed);
    setInput('');
  };

  if (collapsed) {
    return (
      <div className="fixed bottom-5 right-5 z-50">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#14243A] text-white shadow-xl border border-white/15 hover:bg-[#1E3350] transition-colors cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-[#60A5FA]" />
          <span className="text-xs font-semibold">Ask FinSight AI (Simulated)</span>
          <span className="text-[11px] text-slate-300 font-mono-num">
            {messages.length > 0 ? `${messages.length} msgs` : 'Expand'}
          </span>
        </button>
      </div>
    );
  }

  return (
    <div className="fixed top-14 bottom-0 right-0 z-[45] flex justify-end pointer-events-none w-full sm:w-auto">
      <aside
        aria-label="Ask FinSight AI Assistant"
        className={`pointer-events-auto h-full w-full ${
          expanded ? 'sm:w-[660px]' : 'sm:w-[460px]'
        } bg-white border-l border-[#E4E8EF] shadow-2xl flex flex-col transition-all duration-200`}
      >
        {/* Header */}
        <div className="px-4 py-3.5 bg-[#14243A] text-white flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#60A5FA] shrink-0" />
              <h2 className="text-sm font-semibold truncate">Ask FinSight AI</h2>
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5 truncate">
              Deterministic Simulated Analyst · {snapshot.company.shortName} ({snapshot.periodLabel})
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              className="h-7 px-2 rounded-md bg-white/10 hover:bg-white/20 flex items-center gap-1 text-[11px] text-slate-200 transition-colors cursor-pointer"
              title="Collapse to dock"
            >
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Collapse</span>
            </button>
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              className="w-7 h-7 rounded-md bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
              aria-label={expanded ? 'Narrow drawer' : 'Widen drawer'}
            >
              {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-md bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
              aria-label="Close AI drawer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Conversation Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#F5F7FA]">
          {messages.length === 0 ? (
            <div className="card-surface p-4 space-y-3.5">
              <div>
                <h3 className="text-xs font-semibold text-[#14243A] mb-1">
                  Structured Analytical Assistant (TallyPrime + Zoho CRM)
                </h3>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  Every reply follows a strict 5-part structure (Direct Numerical Answer, Supporting Evidence, Visual/Table, Business Impact, Recommended Action) computed strictly from {snapshot.company.name}&apos;s simulated books. No external LLM is connected.
                </p>
              </div>
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-[#14243A]">Analytical prompt library:</p>
                <div className="grid grid-cols-1 gap-1.5">
                  {suggestedQuestions.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onSendQuestion(q)}
                      className="text-left px-3 py-2 rounded-lg border border-[#E4E8EF] bg-[#F5F7FA] hover:bg-white hover:border-[#2563EB]/40 text-xs font-medium text-[#14243A] transition-colors cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg) =>
              msg.role === 'user' ? (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-tr-xs bg-[#14243A] text-white px-3.5 py-2.5 text-xs leading-relaxed shadow-xs">
                    {msg.content}
                  </div>
                </div>
              ) : (
                <div key={msg.id} className="card-surface p-4 space-y-3">
                  <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                    <span className="font-semibold text-[#2563EB]">
                      FinSight AI · Simulated Analytics
                    </span>
                    <span className="font-mono-num">{msg.timestamp}</span>
                  </div>

                  {msg.structuredSections ? (
                    <div className="space-y-2.5 text-xs">
                      <div className="p-3 rounded-lg bg-[#F5F7FA] border border-[#E4E8EF]">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#2563EB] block mb-0.5">
                          1. Direct Numerical Answer
                        </span>
                        <p className="text-[#14243A] font-medium leading-relaxed">
                          {msg.structuredSections.directAnswer}
                        </p>
                      </div>
                      <div className="px-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] block mb-0.5">
                          2. Supporting Evidence
                        </span>
                        <p className="text-[#64748B] leading-relaxed">
                          {msg.structuredSections.evidence}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-[#14243A] leading-relaxed">{msg.content}</p>
                  )}

                  {msg.unsupportedNotice && (
                    <div className="p-3 rounded-lg bg-[#F59E0B]/10 border border-[#F59E0B]/30 text-[11px] text-[#14243A] leading-relaxed">
                      {msg.unsupportedNotice}
                    </div>
                  )}

                  {msg.highlights && msg.highlights.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {msg.highlights.map((h) => (
                        <div
                          key={h.label}
                          className="rounded-lg bg-[#F5F7FA] border border-[#E4E8EF] px-2.5 py-2"
                        >
                          <span className="text-[10px] text-[#64748B] block truncate">{h.label}</span>
                          <span className="text-xs font-bold text-[#14243A] font-mono-num">
                            {h.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {msg.miniChart && msg.miniChart.data.length > 0 && (
                    <div className="p-3 rounded-xl bg-[#F5F7FA] border border-[#E4E8EF]">
                      <p className="text-[11px] font-semibold text-[#14243A] mb-2">
                        {msg.miniChart.title}
                      </p>
                      <div className="h-32 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          {msg.miniChart.type === 'bar' ? (
                            <BarChart data={msg.miniChart.data} margin={{ top: 4, right: 4, left: -12, bottom: 0 }}>
                              <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                              <YAxis
                                tickFormatter={(v) =>
                                  msg.miniChart?.isPercentage ? `${v}%` : formatINRChartAxis(v)
                                }
                                tick={{ fontSize: 10, fill: '#64748B' }}
                                axisLine={false}
                                tickLine={false}
                              />
                              <Tooltip
                                formatter={(v) =>
                                  msg.miniChart?.isPercentage
                                    ? `${Number(v ?? 0)}%`
                                    : formatINRCompact(Number(v ?? 0))
                                }
                              />
                              <Bar dataKey="value" fill="#2563EB" radius={[3, 3, 0, 0]} />
                              {msg.miniChart.data[0]?.secondary !== undefined && (
                                <Bar dataKey="secondary" fill="#059669" radius={[3, 3, 0, 0]} />
                              )}
                            </BarChart>
                          ) : (
                            <LineChart data={msg.miniChart.data} margin={{ top: 4, right: 4, left: -12, bottom: 0 }}>
                              <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                              <YAxis
                                tickFormatter={(v) =>
                                  msg.miniChart?.isPercentage ? `${v}%` : formatINRChartAxis(v)
                                }
                                tick={{ fontSize: 10, fill: '#64748B' }}
                                axisLine={false}
                                tickLine={false}
                              />
                              <Tooltip
                                formatter={(v) =>
                                  msg.miniChart?.isPercentage
                                    ? `${Number(v ?? 0)}%`
                                    : formatINRCompact(Number(v ?? 0))
                                }
                              />
                              <Line
                                type="monotone"
                                dataKey="value"
                                stroke="#2563EB"
                                strokeWidth={2}
                                dot={{ r: 2.5 }}
                              />
                            </LineChart>
                          )}
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                  {msg.tableRows && msg.tableHeaders && (
                    <div className="overflow-x-auto border border-[#E4E8EF] rounded-lg">
                      <table className="w-full text-left border-collapse text-[11px]">
                        <thead>
                          <tr className="bg-[#F5F7FA] border-b border-[#E4E8EF] text-[#64748B]">
                            <th className="py-1.5 px-2.5 font-semibold">{msg.tableHeaders[0]}</th>
                            <th className="py-1.5 px-2.5 font-semibold">{msg.tableHeaders[1]}</th>
                            <th className="py-1.5 px-2.5 font-semibold text-right">
                              {msg.tableHeaders[2]}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E4E8EF] bg-white">
                          {msg.tableRows.map((row, idx) => (
                            <tr key={idx}>
                              <td className="py-1.5 px-2.5 font-medium text-[#14243A]">{row.col1}</td>
                              <td className="py-1.5 px-2.5 text-[#64748B] font-mono-num">{row.col2}</td>
                              <td className="py-1.5 px-2.5 text-right font-semibold text-[#14243A] font-mono-num">
                                {row.col3}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {msg.structuredSections && (
                    <div className="space-y-2 text-xs pt-1 border-t border-[#E4E8EF]">
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#D97706] block">
                          Business Impact
                        </span>
                        <p className="text-[#64748B] leading-relaxed">
                          {msg.structuredSections.businessImpact}
                        </p>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#2563EB]/5 border border-[#2563EB]/20">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#2563EB] block">
                          Recommended Action
                        </span>
                        <p className="text-[#14243A] font-medium leading-relaxed">
                          {msg.structuredSections.recommendedAction}
                        </p>
                      </div>
                      {msg.structuredSections.dataQualityNote && (
                        <p className="text-[11px] text-[#64748B] italic">
                          Note: {msg.structuredSections.dataQualityNote}
                        </p>
                      )}
                    </div>
                  )}

                  {msg.actionLinks && msg.actionLinks.length > 0 && onNavigateWorkspace && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {msg.actionLinks.map((link) => (
                        <button
                          key={`${link.workspace}-${link.tab || ''}-${link.label}`}
                          type="button"
                          onClick={() => onNavigateWorkspace(link.workspace, link.tab)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#14243A] hover:bg-[#1E3350] text-white text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          <span>{link.label}</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      ))}
                    </div>
                  )}

                  {msg.sources && (
                    <div className="text-[10px] text-[#64748B] pt-1 border-t border-[#E4E8EF]">
                      Sources: {msg.sources.join(' · ')}
                    </div>
                  )}

                  {msg.followUpQuestions && msg.followUpQuestions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {msg.followUpQuestions.map((fq) => (
                        <button
                          key={fq}
                          type="button"
                          onClick={() => onSendQuestion(fq)}
                          className="px-2.5 py-1 rounded-lg border border-[#E4E8EF] bg-[#F5F7FA] hover:bg-white hover:border-[#2563EB]/40 text-[11px] text-[#2563EB] font-medium transition-colors cursor-pointer text-left"
                        >
                          {fq}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )
            )
          )}

          {isThinking && (
            <div className="card-surface p-3.5 text-xs text-[#64748B]">
              Computing structured diagnostic response from TallyPrime &amp; Zoho CRM records…
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Input Footer */}
        <form
          onSubmit={handleSubmit}
          className="p-3.5 bg-white border-t border-[#E4E8EF] flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about profit variance, AR recovery, YoY, risks..."
            className="flex-1 h-9 px-3 rounded-lg border border-[#E4E8EF] bg-[#F5F7FA] focus:bg-white text-xs text-[#14243A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
          <button
            type="submit"
            disabled={isThinking || !input.trim()}
            className="h-9 px-3.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send</span>
          </button>
        </form>
      </aside>
    </div>
  );
};
