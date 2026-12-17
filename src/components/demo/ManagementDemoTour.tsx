import React from 'react';
import { ArrowLeft, ArrowRight, Compass, RotateCcw, X } from 'lucide-react';
import { WorkspaceId } from '../../types/finsight';

export interface DemoStepConfig {
  stepNumber: number;
  title: string;
  workspace: WorkspaceId;
  tab?: string;
  locationLabel: string;
  narrative: string;
  requiresFullFyForForecast?: boolean;
  triggerAiPrompt?: string;
}

export const MANAGEMENT_DEMO_STEPS: DemoStepConfig[] = [
  {
    stepNumber: 1,
    title: 'Executive Business Health',
    workspace: 'home',
    locationLabel: 'Home · Executive Command Center',
    narrative:
      'Start with the AI Executive Briefing, 7 live TallyPrime + Zoho KPIs, and the weighted Financial Health Score across liquidity, margin, debtors, budget, and pipeline.',
  },
  {
    stepNumber: 2,
    title: 'Profitability Root Cause',
    workspace: 'finance',
    tab: 'overview',
    locationLabel: 'Finance · Margin & Profit Waterfall',
    narrative:
      'Trace GST-exclusive revenue down to Net PAT via the profit waterfall, keeping unallocated corporate overheads isolated from controllable department budgets.',
  },
  {
    stepNumber: 3,
    title: 'Revenue & Sales Pipeline',
    workspace: 'revenue',
    tab: 'pipeline',
    locationLabel: 'Revenue · Zoho CRM Sales Pipeline',
    narrative:
      'Review stage conversion and probability-weighted pipeline alongside stalled opportunities—strictly separated from booked TallyPrime tax-invoice revenue.',
  },
  {
    stepNumber: 4,
    title: 'Customer Collection Risk',
    workspace: 'cashflow',
    tab: 'receivables',
    locationLabel: 'Cash Flow · Receivables Aging & Priorities',
    narrative:
      'Inspect >60d overdue debtor buckets and click any priority invoice to open the Unified Customer 360 linking Tally receipts with stalled Zoho CRM deals.',
  },
  {
    stepNumber: 5,
    title: 'Cash Flow Forecast',
    workspace: 'intelligence',
    tab: 'forecasting',
    locationLabel: 'Intelligence · 3-Month Baseline Forecast',
    narrative:
      'Examine optimistic, baseline, and pessimistic 3-month revenue and cash trajectories backed by explicit collection assumptions and holdout backtest MAPE.',
    requiresFullFyForForecast: true,
  },
  {
    stepNumber: 6,
    title: 'What-If Simulation',
    workspace: 'intelligence',
    tab: 'scenario',
    locationLabel: 'Intelligence · Scenario Lab',
    narrative:
      'Test revenue growth, expense reduction, overdue AR recovery, and pipeline conversion sliders—distinguishing cash collections from P&L revenue.',
  },
  {
    stepNumber: 7,
    title: 'Ask FinSight AI',
    workspace: 'intelligence',
    tab: 'insights',
    locationLabel: 'Ask FinSight AI · Simulated Conversational Analyst',
    narrative:
      'Query computed ledger and CRM metrics in plain English with verifiable charts, tables, and transparent scope boundaries.',
    triggerAiPrompt: 'Why did net profit margin compress despite higher revenue?',
  },
  {
    stepNumber: 8,
    title: 'Recommended Management Actions',
    workspace: 'intelligence',
    tab: 'risk',
    locationLabel: 'Intelligence · Ranked Risk & Action Queue',
    narrative:
      'Prioritize management actions ranked by INR exposure, inspect potential duplicate payment candidates, and update local review statuses.',
  },
];

interface ManagementDemoTourProps {
  isOpen: boolean;
  currentStepIndex: number;
  onSelectStep: (index: number) => void;
  onClose: () => void;
  onResetDemo: () => void;
}

export const ManagementDemoTour: React.FC<ManagementDemoTourProps> = ({
  isOpen,
  currentStepIndex,
  onSelectStep,
  onClose,
  onResetDemo,
}) => {
  if (!isOpen) return null;

  const step = MANAGEMENT_DEMO_STEPS[currentStepIndex] || MANAGEMENT_DEMO_STEPS[0];
  const isFirst = currentStepIndex === 0;
  const isLast = currentStepIndex === MANAGEMENT_DEMO_STEPS.length - 1;

  return (
    <aside
      aria-label="Guided Management Demo"
      className="fixed bottom-4 left-4 z-[48] w-[calc(100vw-2rem)] sm:w-[410px] rounded-2xl bg-white border border-[#14243A]/20 shadow-2xl overflow-hidden"
    >
      {/* Top Bar */}
      <div className="px-4 py-3 bg-[#14243A] text-white flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Compass className="w-4 h-4 text-[#0891B2] shrink-0" />
          <div className="min-w-0">
            <span className="text-[11px] text-slate-300 block leading-none">
              Guided Management Demo · Step {step.stepNumber} of {MANAGEMENT_DEMO_STEPS.length}
            </span>
            <h3 className="text-xs font-semibold text-white truncate mt-1">
              {step.title}
            </h3>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-200 cursor-pointer shrink-0"
          aria-label="Exit management demo"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Step Indicator Strip */}
      <div className="px-4 pt-3 flex items-center gap-1.5">
        {MANAGEMENT_DEMO_STEPS.map((s, idx) => {
          const active = idx === currentStepIndex;
          const done = idx < currentStepIndex;
          return (
            <button
              key={s.stepNumber}
              type="button"
              onClick={() => onSelectStep(idx)}
              title={`Step ${s.stepNumber}: ${s.title}`}
              aria-label={`Jump to step ${s.stepNumber}: ${s.title}`}
              className={`h-1.5 flex-1 rounded-full transition-colors cursor-pointer ${
                active
                  ? 'bg-[#2563EB]'
                  : done
                  ? 'bg-[#059669]'
                  : 'bg-[#E4E8EF] hover:bg-slate-300'
              }`}
            />
          );
        })}
      </div>

      {/* Content */}
      <div className="p-4 space-y-2.5">
        <p className="text-[11px] font-medium text-[#2563EB]">{step.locationLabel}</p>
        <p className="text-xs text-[#14243A] leading-relaxed">{step.narrative}</p>
      </div>

      {/* Controls */}
      <div className="px-4 py-3 bg-[#F5F7FA] border-t border-[#E4E8EF] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onResetDemo}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] hover:text-[#14243A] cursor-pointer"
          title="Reset all filters and demo state"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Demo</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => onSelectStep(Math.max(0, currentStepIndex - 1))}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E4E8EF] bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-medium text-[#14243A] cursor-pointer disabled:cursor-not-allowed"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
          {isLast ? (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold cursor-pointer"
            >
              <span>Finish Tour</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                onSelectStep(Math.min(MANAGEMENT_DEMO_STEPS.length - 1, currentStepIndex + 1))
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
            >
              <span>Next Step</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
