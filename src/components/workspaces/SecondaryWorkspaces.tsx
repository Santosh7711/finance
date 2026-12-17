import React from 'react';
import {
  DashboardSnapshot,
  ExplainableTopic,
  GlobalFilterState,
  WorkspaceId,
} from '../../types/finsight';
import { AnalyticsWorkspace } from './AnalyticsWorkspace';
import { CashFlowWorkspace } from './CashFlowWorkspace';
import { FinanceWorkspace } from './FinanceWorkspace';
import { IntelligenceWorkspace } from './IntelligenceWorkspace';
import { RevenueWorkspace } from './RevenueWorkspace';

interface SecondaryWorkspacesProps {
  workspace: Exclude<WorkspaceId, 'home'>;
  requestedTab?: string;
  demoResetKey?: number;
  snapshot: DashboardSnapshot;
  filters: GlobalFilterState;
  onChangeFilters: (next: GlobalFilterState) => void;
  onNavigateWorkspace: (ws: WorkspaceId, tab?: string) => void;
  onAskAI: (prompt: string) => void;
  onBackHome: () => void;
  onExplain: (topic: ExplainableTopic) => void;
}

export const SecondaryWorkspaces: React.FC<SecondaryWorkspacesProps> = ({
  workspace,
  requestedTab,
  demoResetKey,
  snapshot,
  filters,
  onChangeFilters,
  onNavigateWorkspace,
  onAskAI,
  onBackHome,
  onExplain,
}) => {
  if (workspace === 'finance') {
    return (
      <FinanceWorkspace
        snapshot={snapshot}
        requestedTab={requestedTab}
        onAskAI={onAskAI}
        onBackHome={onBackHome}
        onExplain={onExplain}
      />
    );
  }

  if (workspace === 'revenue') {
    return (
      <RevenueWorkspace
        snapshot={snapshot}
        requestedTab={requestedTab}
        onAskAI={onAskAI}
        onBackHome={onBackHome}
        onExplain={onExplain}
      />
    );
  }

  if (workspace === 'cashflow') {
    return (
      <CashFlowWorkspace
        snapshot={snapshot}
        requestedTab={requestedTab}
        onAskAI={onAskAI}
        onBackHome={onBackHome}
        onExplain={onExplain}
      />
    );
  }

  if (workspace === 'analytics') {
    return (
      <AnalyticsWorkspace
        snapshot={snapshot}
        filters={filters}
        requestedTab={requestedTab}
        demoResetKey={demoResetKey}
        onAskAI={onAskAI}
        onBackHome={onBackHome}
        onExplain={onExplain}
      />
    );
  }

  return (
    <IntelligenceWorkspace
      snapshot={snapshot}
      filters={filters}
      requestedTab={requestedTab}
      demoResetKey={demoResetKey}
      onChangeFilters={onChangeFilters}
      onNavigateWorkspace={onNavigateWorkspace}
      onAskAI={onAskAI}
      onBackHome={onBackHome}
      onExplain={onExplain}
    />
  );
};
