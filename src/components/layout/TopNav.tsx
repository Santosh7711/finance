import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  ChevronDown,
  Compass,
  Database,
  Search,
  Sparkles,
  UserCheck,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';
import { AttentionItem, WorkspaceId } from '../../types/finsight';

interface TopNavProps {
  activeWorkspace: WorkspaceId;
  onSelectWorkspace: (ws: WorkspaceId) => void;
  onOpenSearch: () => void;
  onOpenAskAI: () => void;
  onOpenDataSources: () => void;
  onStartDemoTour: () => void;
  onResetDemo: () => void;
  demoTourActive?: boolean;
  notifications: AttentionItem[];
  onSelectNotification: (item: AttentionItem) => void;
  simulatedStateMode: 'normal' | 'empty' | 'error';
  onChangeSimulatedStateMode: (mode: 'normal' | 'empty' | 'error') => void;
}

const WORKSPACES: { id: WorkspaceId; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'finance', label: 'Finance' },
  { id: 'revenue', label: 'Revenue' },
  { id: 'cashflow', label: 'Cash Flow' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'intelligence', label: 'Intelligence' },
];

export const TopNav: React.FC<TopNavProps> = ({
  activeWorkspace,
  onSelectWorkspace,
  onOpenSearch,
  onOpenAskAI,
  onOpenDataSources,
  onStartDemoTour,
  onResetDemo,
  demoTourActive,
  notifications,
  onSelectNotification,
  simulatedStateMode,
  onChangeSimulatedStateMode,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (userRef.current && !userRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const criticalCount = notifications.filter((n) => n.severity === 'critical' || n.severity === 'high').length;

  return (
    <header className="sticky top-0 z-40 bg-[#14243A] text-white border-b border-white/10">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
        {/* Brand Zone */}
        <button
          type="button"
          onClick={() => onSelectWorkspace('home')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-md px-1 py-1 cursor-pointer"
          title="NETLABS FinSight AI — Intelligence for better business decisions"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="24" height="24" rx="6" fill="#2563EB" />
            <path
              d="M6.5 16.5V10.5M12 16.5V7.5M17.5 16.5V12.5"
              stroke="white"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          <span className="text-[15px] font-semibold tracking-tight text-white">
            NETLABS <span className="font-normal text-slate-300">FinSight AI</span>
          </span>
        </button>

        {/* Primary Workspaces */}
        <nav
          role="tablist"
          aria-label="Primary Workspaces"
          className="hidden lg:flex items-center gap-1 min-w-0 overflow-x-auto no-scrollbar h-full"
        >
          {WORKSPACES.map((ws) => {
            const isActive = activeWorkspace === ws.id;
            return (
              <button
                key={ws.id}
                role="tab"
                aria-selected={isActive}
                type="button"
                onClick={() => onSelectWorkspace(ws.id)}
                className={`relative h-full px-3 flex items-center text-[13.5px] font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
                  isActive ? 'text-white font-semibold' : 'text-slate-300 hover:text-white'
                }`}
              >
                {ws.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-2.5 right-2.5 h-[2px] bg-[#2563EB] rounded-t"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Global Search Trigger */}
          <button
            type="button"
            onClick={onOpenSearch}
            className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-white/8 hover:bg-white/14 border border-white/12 text-xs text-slate-200 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer"
            aria-label="Global search"
          >
            <Search className="w-3.5 h-3.5 text-slate-300" />
            <span className="hidden xl:inline">Search</span>
            <kbd className="hidden xl:inline-block font-mono-num text-[10px] text-slate-300 bg-white/10 px-1.5 py-0.5 rounded">
              ⌘K
            </kbd>
          </button>

          {/* Data Source Transparency */}
          <button
            type="button"
            onClick={onOpenDataSources}
            className="hidden sm:flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-white/8 hover:bg-white/14 border border-white/12 text-xs text-slate-200 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer"
            aria-label="Data Sources and Reconciliation"
            title="View simulated TallyPrime & Zoho CRM connection and ledger checks"
          >
            <Database className="w-3.5 h-3.5 text-[#60A5FA]" />
            <span className="hidden xl:inline">Sources</span>
          </button>

          {/* 8-Step Guided Management Demo */}
          <button
            type="button"
            onClick={onStartDemoTour}
            className={`hidden sm:flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
              demoTourActive
                ? 'bg-[#2563EB]/25 border-[#60A5FA]/60 text-white'
                : 'bg-white/8 hover:bg-white/14 border-white/12 text-slate-200'
            }`}
            aria-label="Guided Management Demo"
            title="Launch 8-step management walkthrough"
          >
            <Compass className="w-3.5 h-3.5 text-[#60A5FA]" />
            <span className="hidden xl:inline">Demo</span>
          </button>

          {/* Ask FinSight AI CTA */}
          <button
            type="button"
            onClick={onOpenAskAI}
            className="flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Ask FinSight AI</span>
            <span className="md:hidden">Ask AI</span>
          </button>

          {/* Notifications */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setUserMenuOpen(false);
              }}
              className="relative flex items-center justify-center w-8 h-8 rounded-lg bg-white/8 hover:bg-white/14 border border-white/10 text-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer"
              aria-label={`Notifications (${criticalCount} priority alerts)`}
            >
              <Bell className="w-4 h-4" />
              {criticalCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#E05260] text-[10px] font-semibold text-white flex items-center justify-center tabular-nums">
                  {criticalCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-[352px] bg-white text-[#14243A] rounded-xl border border-[#E4E8EF] shadow-lg overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-[#E4E8EF] flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#14243A]">
                    Executive Signals ({notifications.length})
                  </span>
                  <span className="text-[11px] text-[#64748B]">TallyPrime · Zoho CRM</span>
                </div>
                <div className="divide-y divide-[#E4E8EF] max-h-80 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-[#64748B]">
                      No active priority alerts for this filter.
                    </div>
                  ) : (
                    notifications.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          onSelectNotification(item);
                        }}
                        className="w-full text-left px-4 py-3 hover:bg-[#F5F7FA] transition-colors flex flex-col gap-1 cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-[11px] font-semibold ${
                              item.severity === 'critical'
                                ? 'text-[#E05260]'
                                : item.severity === 'high'
                                ? 'text-[#D97706]'
                                : 'text-[#059669]'
                            }`}
                          >
                            {item.typeLabel}
                          </span>
                          <span className="text-[11px] font-mono-num font-medium text-[#14243A]">
                            {item.impactLabel}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-[#14243A] line-clamp-2">
                          {item.title}
                        </p>
                        <span className="text-[11px] text-[#64748B]">{item.responsibleTeam}</span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* User Menu */}
          <div className="relative" ref={userRef}>
            <button
              type="button"
              onClick={() => {
                setUserMenuOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              className="flex items-center gap-2 h-8 pl-1.5 pr-2 rounded-lg bg-white/8 hover:bg-white/14 border border-white/10 text-xs transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer"
              aria-label="User menu"
            >
              <span className="w-5 h-5 rounded-md bg-[#0891B2] text-white text-[10px] font-semibold flex items-center justify-center">
                AR
              </span>
              <span className="hidden sm:inline text-slate-200 font-medium">Arjun Rao</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-300" />
            </button>

            {userMenuOpen && (
              <div className="absolute right-0 mt-2 w-[272px] bg-white text-[#14243A] rounded-xl border border-[#E4E8EF] shadow-lg overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-[#E4E8EF]">
                  <p className="text-xs font-semibold text-[#14243A]">Arjun Rao</p>
                  <p className="text-[11px] text-[#64748B]">Chief Financial Officer · Demo Workspace</p>
                </div>

                <div className="p-2 border-b border-[#E4E8EF] space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      onStartDemoTour();
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-[#14243A] hover:bg-[#F5F7FA] flex items-center gap-2 cursor-pointer font-medium"
                  >
                    <Compass className="w-3.5 h-3.5 text-[#0891B2]" />
                    <span>Start 8-Step Management Demo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      onOpenDataSources();
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-[#14243A] hover:bg-[#F5F7FA] flex items-center gap-2 cursor-pointer font-medium"
                  >
                    <Database className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>Data Sources &amp; Reconciliation</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      onResetDemo();
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-[#E05260] hover:bg-[#E05260]/8 flex items-center gap-2 cursor-pointer font-semibold"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Demo Session</span>
                  </button>
                </div>

                <div className="p-2">
                  <p className="px-2 py-1 text-[11px] font-medium text-[#64748B]">
                    UI State Preview Mode
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeSimulatedStateMode('normal');
                      setUserMenuOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between cursor-pointer ${
                      simulatedStateMode === 'normal'
                        ? 'bg-[#2563EB]/10 text-[#2563EB] font-semibold'
                        : 'text-[#14243A] hover:bg-[#F5F7FA]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <UserCheck className="w-3.5 h-3.5" /> Live Simulated Dataset
                    </span>
                    {simulatedStateMode === 'normal' && <span>Active</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeSimulatedStateMode('empty');
                      setUserMenuOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between cursor-pointer ${
                      simulatedStateMode === 'empty'
                        ? 'bg-[#F59E0B]/10 text-[#D97706] font-semibold'
                        : 'text-[#14243A] hover:bg-[#F5F7FA]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <RotateCcw className="w-3.5 h-3.5" /> Preview Empty State
                    </span>
                    {simulatedStateMode === 'empty' && <span>Active</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeSimulatedStateMode('error');
                      setUserMenuOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between cursor-pointer ${
                      simulatedStateMode === 'error'
                        ? 'bg-[#E05260]/10 text-[#E05260] font-semibold'
                        : 'text-[#14243A] hover:bg-[#F5F7FA]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <AlertTriangle className="w-3.5 h-3.5" /> Preview Error State
                    </span>
                    {simulatedStateMode === 'error' && <span>Active</span>}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile & Tablet Workspace Switcher */}
      <div
        role="tablist"
        aria-label="Workspace Switcher"
        className="lg:hidden border-t border-white/10 px-3 sm:px-6 py-1.5 flex items-center gap-1 overflow-x-auto no-scrollbar"
      >
        {WORKSPACES.map((ws) => {
          const isActive = activeWorkspace === ws.id;
          return (
            <button
              key={ws.id}
              role="tab"
              aria-selected={isActive}
              type="button"
              onClick={() => onSelectWorkspace(ws.id)}
              className={`px-3 py-1.5 rounded-lg text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#2563EB] text-white font-semibold'
                  : 'text-slate-300 font-medium hover:text-white hover:bg-white/10'
              }`}
            >
              {ws.label}
            </button>
          );
        })}
      </div>
    </header>
  );
};
