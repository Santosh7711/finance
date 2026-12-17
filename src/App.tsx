import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  MANAGEMENT_DEMO_STEPS,
  ManagementDemoTour,
} from './components/demo/ManagementDemoTour';
import { AskFinSightDrawer } from './components/drawers/AskFinSightDrawer';
import { DataTransparencyDrawer } from './components/drawers/DataTransparencyDrawer';
import { DetailDrawer, DrawerPayload } from './components/drawers/DetailDrawer';
import { ExplainDrawer } from './components/drawers/ExplainDrawer';
import { AskFinSightBar } from './components/home/AskFinSightBar';
import { BusinessPerformance } from './components/home/BusinessPerformance';
import { ExecutiveBriefing } from './components/home/ExecutiveBriefing';
import { FinancialSnapshot } from './components/home/FinancialSnapshot';
import { NeedsAttention } from './components/home/NeedsAttention';
import { FilterBar } from './components/layout/FilterBar';
import { TopNav } from './components/layout/TopNav';
import { GlobalSearchModal } from './components/modals/GlobalSearchModal';
import {
  DashboardLoadingSkeleton,
  EmptyStateView,
  ErrorStateView,
} from './components/common/StateViews';
import { SecondaryWorkspaces } from './components/workspaces/SecondaryWorkspaces';
import { DEMO_COMPANIES } from './data/mockDatabase';
import { aiIntelligenceProvider } from './services/aiService';
import { analyticsEngine } from './services/analyticsEngine';
import {
  computeDashboardSnapshot,
  finSightDataProvider,
  searchCompanyEntities,
} from './services/analyticsService';
import {
  AIMessage,
  DashboardSnapshot,
  ExplainableTopic,
  GlobalFilterState,
  SearchResultItem,
  WorkspaceId,
} from './types/finsight';

const DEFAULT_FILTERS: GlobalFilterState = {
  companyId: 'COMP-KPE',
  financialYear: 'FY2025-26',
  dateRange: 'FULL_FY',
  comparisonPeriod: 'PRIOR_YEAR',
};

const RISK_STORAGE_KEY = 'finsight_risk_statuses_v1';

export default function App() {
  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceId>('home');
  const [requestedTab, setRequestedTab] = useState<string | undefined>(undefined);
  const [demoResetKey, setDemoResetKey] = useState(0);
  const [filters, setFilters] = useState<GlobalFilterState>(DEFAULT_FILTERS);
  const [snapshot, setSnapshot] = useState<DashboardSnapshot>(() =>
    computeDashboardSnapshot(DEFAULT_FILTERS)
  );
  const [isLoading, setIsLoading] = useState(false);
  const [simulatedStateMode, setSimulatedStateMode] = useState<'normal' | 'empty' | 'error'>('normal');
  const [lastSyncedLabel, setLastSyncedLabel] = useState(() =>
    new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
  );

  // Overlays, Drawers & Demo Tour
  const [drawerPayload, setDrawerPayload] = useState<DrawerPayload | null>(null);
  const [explainTopic, setExplainTopic] = useState<ExplainableTopic | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [dataDrawerOpen, setDataDrawerOpen] = useState(false);
  const [demoTourOpen, setDemoTourOpen] = useState(false);
  const [demoStepIndex, setDemoStepIndex] = useState(0);
  const [aiMessages, setAiMessages] = useState<AIMessage[]>([]);
  const [aiThinking, setAiThinking] = useState(false);

  const loadSnapshot = useCallback(async (nextFilters: GlobalFilterState, delayMs = 180) => {
    setIsLoading(true);
    try {
      const res = await finSightDataProvider.getDashboardSnapshot(nextFilters, delayMs);
      setSnapshot(res.data);
      setLastSyncedLabel(
        new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleFilterChange = (nextFilters: GlobalFilterState) => {
    setFilters(nextFilters);
    if (simulatedStateMode !== 'normal') {
      setSimulatedStateMode('normal');
    }
    loadSnapshot(nextFilters, 160);
  };

  const handleRefresh = () => {
    loadSnapshot(filters, 320);
  };

  // Global Cmd+K / Ctrl+K shortcut for search + Esc closes overlays
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((open) => !open);
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setDrawerPayload(null);
        setExplainTopic(null);
        setDataDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const suggestedQuestions = useMemo(
    () => aiIntelligenceProvider.getSuggestedQuestions(snapshot),
    [snapshot]
  );

  const handleAskAI = async (question?: string) => {
    setAiDrawerOpen(true);
    if (!question) return;

    const userMsg: AIMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      content: question,
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      isSimulated: true,
    };

    setAiMessages((prev) => [...prev, userMsg]);
    setAiThinking(true);
    try {
      const res = await aiIntelligenceProvider.askQuestion(question, snapshot, filters);
      setAiMessages((prev) => [...prev, res.data]);
    } finally {
      setAiThinking(false);
    }
  };

  const handleSelectWorkspace = (ws: WorkspaceId, tab?: string) => {
    setActiveWorkspace(ws);
    setRequestedTab(tab);
  };

  const handleSelectDemoStep = (index: number) => {
    const step = MANAGEMENT_DEMO_STEPS[index];
    if (!step) return;

    setDemoTourOpen(true);
    setDemoStepIndex(index);
    setDrawerPayload(null);
    setExplainTopic(null);
    setDataDrawerOpen(false);

    if (simulatedStateMode !== 'normal') {
      setSimulatedStateMode('normal');
    }

    if (
      step.requiresFullFyForForecast &&
      filters.dateRange !== 'FULL_FY' &&
      filters.dateRange !== 'LAST_6M'
    ) {
      const next = { ...filters, dateRange: 'FULL_FY' as const };
      setFilters(next);
      loadSnapshot(next, 120);
    }

    handleSelectWorkspace(step.workspace, step.tab);

    if (step.triggerAiPrompt) {
      const alreadyAsked = aiMessages.some((m) => m.content === step.triggerAiPrompt);
      if (alreadyAsked) {
        setAiDrawerOpen(true);
      } else {
        handleAskAI(step.triggerAiPrompt);
      }
    } else {
      setAiDrawerOpen(false);
    }
  };

  const handleResetDemo = () => {
    try {
      localStorage.removeItem(RISK_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setSimulatedStateMode('normal');
    setActiveWorkspace('home');
    setRequestedTab(undefined);
    setDrawerPayload(null);
    setExplainTopic(null);
    setSearchOpen(false);
    setAiDrawerOpen(false);
    setDataDrawerOpen(false);
    setDemoTourOpen(false);
    setDemoStepIndex(0);
    setAiMessages([]);
    setFilters(DEFAULT_FILTERS);
    setDemoResetKey((k) => k + 1);
    loadSnapshot(DEFAULT_FILTERS, 180);
  };

  const handleSearch = useCallback(
    (query: string) => searchCompanyEntities(filters.companyId, query),
    [filters.companyId]
  );

  const handleSelectSearchResult = (item: SearchResultItem) => {
    if (item.customerId) {
      setDrawerPayload({ kind: 'customer', customerId: item.customerId });
      return;
    }
    if (item.type === 'Vendor') {
      handleSelectWorkspace('cashflow', 'payables');
      return;
    }
    handleSelectWorkspace('finance', 'overview');
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#14243A] flex flex-col">
      <TopNav
        activeWorkspace={activeWorkspace}
        onSelectWorkspace={(ws) => handleSelectWorkspace(ws)}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenAskAI={() => handleAskAI()}
        onOpenDataSources={() => setDataDrawerOpen(true)}
        onStartDemoTour={() => handleSelectDemoStep(0)}
        onResetDemo={handleResetDemo}
        demoTourActive={demoTourOpen}
        notifications={snapshot.attentionItems}
        onSelectNotification={(item) => setDrawerPayload({ kind: 'attention', item })}
        simulatedStateMode={simulatedStateMode}
        onChangeSimulatedStateMode={setSimulatedStateMode}
      />

      <FilterBar
        companies={DEMO_COMPANIES}
        filters={filters}
        onChangeFilters={handleFilterChange}
        onRefresh={handleRefresh}
        onReset={handleResetDemo}
        hasActiveChanges={
          activeWorkspace !== 'home' ||
          simulatedStateMode !== 'normal' ||
          aiMessages.length > 0 ||
          filters.companyId !== DEFAULT_FILTERS.companyId ||
          filters.financialYear !== DEFAULT_FILTERS.financialYear ||
          filters.dateRange !== DEFAULT_FILTERS.dateRange ||
          filters.comparisonPeriod !== DEFAULT_FILTERS.comparisonPeriod
        }
        isRefreshing={isLoading}
        lastSyncedLabel={lastSyncedLabel}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 sm:py-6">
        {isLoading ? (
          <DashboardLoadingSkeleton />
        ) : simulatedStateMode === 'error' ? (
          <ErrorStateView
            onRetry={() => {
              setSimulatedStateMode('normal');
              handleRefresh();
            }}
          />
        ) : simulatedStateMode === 'empty' ? (
          <EmptyStateView
            onAction={() => {
              setSimulatedStateMode('normal');
              handleFilterChange(DEFAULT_FILTERS);
            }}
          />
        ) : activeWorkspace === 'home' ? (
          <div className="space-y-6">
            {/* Section 1 — Executive Briefing */}
            <ExecutiveBriefing
              briefing={snapshot.briefing}
              companyName={snapshot.company.shortName}
              onAskAI={(prompt) => handleAskAI(prompt)}
              onViewDetails={() => setDrawerPayload({ kind: 'briefing' })}
              onNavigateWorkspace={(ws, tab) => handleSelectWorkspace(ws, tab)}
            />

            {/* Section 2 — Financial Snapshot (7 KPIs) */}
            <FinancialSnapshot
              kpis={snapshot.kpis}
              onSelectKpi={(kpi) => setDrawerPayload({ kind: 'kpi', kpi })}
              onExplainKpi={(kpi) =>
                setExplainTopic(analyticsEngine.explainKpi(kpi, snapshot))
              }
            />

            {/* Section 3 — Business Performance (12-column asymmetric bento) */}
            <BusinessPerformance
              snapshot={snapshot}
              onInspectHealthMethodology={() => setDrawerPayload({ kind: 'health' })}
              onInspectAgingBucket={(bucket) => setDrawerPayload({ kind: 'aging', bucket })}
              onInspectPipelineStage={(stage) => setDrawerPayload({ kind: 'pipeline', stage })}
              onInspectCategory={(categoryId) => setDrawerPayload({ kind: 'category', categoryId })}
              onExplainChart={(chartId) =>
                setExplainTopic(analyticsEngine.explainChart(chartId, snapshot))
              }
            />

            {/* Section 4 — Needs Your Attention */}
            <NeedsAttention
              items={snapshot.attentionItems}
              demoResetKey={demoResetKey}
              onSelectItem={(item) => setDrawerPayload({ kind: 'attention', item })}
            />

            {/* Section 5 — Ask FinSight */}
            <AskFinSightBar
              companyName={snapshot.company.shortName}
              suggestedQuestions={suggestedQuestions}
              onAskQuestion={(q) => handleAskAI(q)}
            />
          </div>
        ) : (
          <SecondaryWorkspaces
            workspace={activeWorkspace}
            requestedTab={requestedTab}
            demoResetKey={demoResetKey}
            snapshot={snapshot}
            filters={filters}
            onChangeFilters={handleFilterChange}
            onNavigateWorkspace={(ws, tab) => handleSelectWorkspace(ws, tab)}
            onAskAI={(prompt) => handleAskAI(prompt)}
            onBackHome={() => handleSelectWorkspace('home')}
            onExplain={setExplainTopic}
          />
        )}
      </main>

      <footer className="border-t border-[#E4E8EF] bg-white">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
          <span>
            NETLABS FinSight AI · Intelligence for better business decisions.
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setDataDrawerOpen(true)}
              className="text-[#2563EB] hover:underline cursor-pointer"
            >
              TallyPrime &amp; Zoho CRM Data Sources (Simulated)
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => handleSelectDemoStep(0)}
              className="text-[#2563EB] hover:underline cursor-pointer"
            >
              8-Step Management Demo
            </button>
          </div>
        </div>
      </footer>

      {/* Contextual Drawers, Modals & Management Demo Tour */}
      <DetailDrawer
        payload={drawerPayload}
        snapshot={snapshot}
        onClose={() => setDrawerPayload(null)}
        onAskAI={(prompt) => handleAskAI(prompt)}
      />

      <ExplainDrawer
        topic={explainTopic}
        onClose={() => setExplainTopic(null)}
        onAskAI={(prompt) => handleAskAI(prompt)}
      />

      <AskFinSightDrawer
        isOpen={aiDrawerOpen}
        onClose={() => setAiDrawerOpen(false)}
        snapshot={snapshot}
        messages={aiMessages}
        isThinking={aiThinking}
        suggestedQuestions={suggestedQuestions}
        onSendQuestion={(q) => handleAskAI(q)}
        onNavigateWorkspace={(ws, tab) => handleSelectWorkspace(ws, tab)}
      />

      <DataTransparencyDrawer
        isOpen={dataDrawerOpen}
        onClose={() => setDataDrawerOpen(false)}
        snapshot={snapshot}
        lastSyncedLabel={lastSyncedLabel}
        isRefreshing={isLoading}
        onRefresh={handleRefresh}
      />

      <GlobalSearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        companyName={snapshot.company.shortName}
        onSearch={handleSearch}
        onSelectResult={handleSelectSearchResult}
      />

      <ManagementDemoTour
        isOpen={demoTourOpen}
        currentStepIndex={demoStepIndex}
        onSelectStep={handleSelectDemoStep}
        onClose={() => setDemoTourOpen(false)}
        onResetDemo={handleResetDemo}
      />
    </div>
  );
}
