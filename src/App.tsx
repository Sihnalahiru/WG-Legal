import {useEffect, useMemo, useState} from 'react';
import {
  Bell,
  CalendarDays,
  FilePlus2,
  FileSpreadsheet,
  Gavel,
  GitBranch,
  Landmark,
  Moon,
  Palette,
  ScrollText,
  Sun,
} from 'lucide-react';
import {AlertsDrawer} from './components/AlertsDrawer';
import {CaseFormModal} from './components/CaseFormModal';
import {CaseTimelineMap} from './components/CaseTimelineMap';
import {CourtCalendarView} from './components/CourtCalendarView';
import {DashboardAnalytics} from './components/DashboardAnalytics';
import {DocumentManagerModal} from './components/DocumentManagerModal';
import {GitHubSyncPanel} from './components/GitHubSyncPanel';
import {LegalRegisterTable} from './components/LegalRegisterTable';
import {OfflineIndicator} from './components/OfflineIndicator';
import {PWAInstallButton} from './components/PWAInstallButton';
import {ReportsExportStudio} from './components/ReportsExportStudio';
import {SettingsAndColorsModal} from './components/SettingsAndColorsModal';
import {INITIAL_REGISTER_STATE} from './data/seedCases';
import type {
  CaseDocument,
  CaseStage,
  CourtType,
  GitHubSyncConfig,
  LegalAlert,
  LegalCase,
  RegisterState,
  TimelineEvent,
  VehicleTrackingStatus,
} from './types/legal';
import {
  deleteDocumentBlob,
  generateUpcomingAlerts,
  loadLocalState,
  saveLocalState,
} from './utils/storage';

type ActiveTab = 'dashboard' | 'register' | 'timeline' | 'calendar' | 'reports' | 'github';

export default function App() {
  const [state, setState] = useState<RegisterState>(() => loadLocalState());
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('lexregister_theme') === 'dark';
    } catch {
      return false;
    }
  });

  // Register filters
  const [stageFilter, setStageFilter] = useState<CaseStage | 'All'>('All');
  const [courtFilter, setCourtFilter] = useState<CourtType | 'All'>('All');
  const [handlerFilter, setHandlerFilter] = useState<string | 'All'>('All');

  // Selection & Modals
  const [selectedTimelineCaseId, setSelectedTimelineCaseId] = useState<string>(
    () => state.cases[0]?.id || ''
  );
  const [editingCase, setEditingCase] = useState<LegalCase | null>(null);
  const [isCaseModalOpen, setIsCaseModalOpen] = useState(false);
  const [docModalCaseId, setDocModalCaseId] = useState<string | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAlertsOpen, setIsAlertsOpen] = useState(false);

  // Sync dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('lexregister_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  // Initial load from server local backup if browser localStorage was empty
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await fetch('/api/register');
        if (!res.ok) return;
        const json = (await res.json()) as {exists: boolean; data: RegisterState | null};
        if (mounted && json.exists && json.data && Array.isArray(json.data.cases)) {
          setState((prev) => {
            if (new Date(json.data!.updatedAt) > new Date(prev.updatedAt)) {
              return {
                ...INITIAL_REGISTER_STATE,
                ...json.data!,
                statusColors: {
                  ...INITIAL_REGISTER_STATE.statusColors,
                  ...(json.data!.statusColors || {}),
                },
              };
            }
            return prev;
          });
        }
      } catch {
        // offline mode: keep localStorage state
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Persist locally & to server backup whenever state changes
  useEffect(() => {
    saveLocalState(state);
    const timer = setTimeout(() => {
      fetch('/api/register', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'LexRegister',
        },
        body: JSON.stringify(state),
      }).catch(() => {
        // offline mode: local cache persists
      });
    }, 600);
    return () => clearTimeout(timer);
  }, [state]);

  // Automated hearing alerts check on load & when cases/leadDays change
  const runAlertScan = (currentState: RegisterState): LegalAlert[] => {
    const nextAlerts = generateUpcomingAlerts(
      currentState.cases,
      currentState.alerts,
      currentState.reminderLeadDays
    );
    if (
      currentState.browserNotificationsEnabled &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted' &&
      nextAlerts.length > currentState.alerts.length
    ) {
      const newest = nextAlerts[0];
      try {
        new Notification(newest.title, {body: newest.message, icon: '/pwa-192x192.png'});
      } catch {
        // ignore notification errors in restricted contexts
      }
    }
    return nextAlerts;
  };

  useEffect(() => {
    setState((prev) => {
      const scanned = generateUpcomingAlerts(prev.cases, prev.alerts, prev.reminderLeadDays);
      if (scanned.length === prev.alerts.length) return prev;
      return {...prev, alerts: scanned};
    });
  }, [state.cases.length, state.reminderLeadDays]);

  const unreadAlertsCount = useMemo(
    () => state.alerts.filter((a) => !a.read).length,
    [state.alerts]
  );

  const nextSerialNo = useMemo(() => {
    if (state.cases.length === 0) return 1;
    return Math.max(...state.cases.map((c) => c.no)) + 1;
  }, [state.cases]);

  const docModalCase = useMemo(
    () => state.cases.find((c) => c.id === docModalCaseId) || null,
    [state.cases, docModalCaseId]
  );

  const commitStateUpdate = (updater: (prev: RegisterState) => RegisterState) => {
    setState((prev) => {
      const next = updater(prev);
      return {
        ...next,
        version: prev.version + 1,
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const handleSaveCase = (
    savedCase: LegalCase,
    isNew: boolean,
    handlerChangeReason?: string
  ) => {
    commitStateUpdate((prev) => {
      const handlers = Array.from(
        new Set([savedCase.caseHandleBy, ...prev.handlers].filter(Boolean))
      );
      const fileSendRecipients = Array.from(
        new Set([savedCase.fileSendTo, ...prev.fileSendRecipients].filter(Boolean))
      );

      let finalCase = savedCase;
      const newAlerts: LegalAlert[] = [];

      if (!isNew) {
        const existing = prev.cases.find((c) => c.id === savedCase.id);
        if (existing) {
          const todayStr = new Date().toISOString().slice(0, 10);
          if (existing.caseHandleBy !== savedCase.caseHandleBy) {
            finalCase = {
              ...finalCase,
              handlerHistory: [
                {
                  id: `hh-${Date.now()}`,
                  fromPerson: existing.caseHandleBy,
                  toPerson: savedCase.caseHandleBy,
                  changedAt: todayStr,
                  reason: handlerChangeReason || 'Updated in case editor',
                },
                ...existing.handlerHistory,
              ],
              timelineEvents: [
                ...existing.timelineEvents,
                {
                  id: `tl-${Date.now()}-h`,
                  date: todayStr,
                  title: `Case Handler Changed`,
                  category: 'handler',
                  description: `Reassigned from ${existing.caseHandleBy} to ${savedCase.caseHandleBy}`,
                  actor: savedCase.caseHandleBy,
                },
              ],
            };
            newAlerts.push({
              id: `alert-${Date.now()}-h`,
              caseId: savedCase.id,
              caseNo: savedCase.caseNo,
              type: 'handler_transfer',
              title: `Handler Changed: ${savedCase.caseNo}`,
              message: `${existing.caseHandleBy} → ${savedCase.caseHandleBy}`,
              createdAt: new Date().toISOString(),
              read: false,
            });
          }

          if (existing.stage !== savedCase.stage) {
            finalCase = {
              ...finalCase,
              timelineEvents: [
                ...finalCase.timelineEvents,
                {
                  id: `tl-${Date.now()}-s`,
                  date: todayStr,
                  title: `Stage Updated to ${savedCase.stage}`,
                  category: savedCase.stage === 'Settled' ? 'settlement' : 'stage',
                  description:
                    savedCase.stage === 'Settled'
                      ? `Settled during court process (${savedCase.settlementAmount || 'Terms recorded'})`
                      : `Progressed from ${existing.stage} to ${savedCase.stage}`,
                  actor: savedCase.caseHandleBy,
                },
              ],
            };
            newAlerts.push({
              id: `alert-${Date.now()}-s`,
              caseId: savedCase.id,
              caseNo: savedCase.caseNo,
              type: 'status_change',
              title: `Stage Changed: ${savedCase.caseNo}`,
              message: `${existing.stage} → ${savedCase.stage}`,
              createdAt: new Date().toISOString(),
              read: false,
            });
          }

          if (existing.vehicleStatus !== savedCase.vehicleStatus) {
            finalCase = {
              ...finalCase,
              timelineEvents: [
                ...finalCase.timelineEvents,
                {
                  id: `tl-${Date.now()}-v`,
                  date: savedCase.vehicleActionDate || todayStr,
                  title: `Vehicle Status: ${savedCase.vehicleStatus}`,
                  category: 'vehicle',
                  description: `${savedCase.vehicleNo || 'Vehicle'} marked as ${savedCase.vehicleStatus}`,
                  actor: savedCase.caseHandleBy,
                },
              ],
            };
            newAlerts.push({
              id: `alert-${Date.now()}-v`,
              caseId: savedCase.id,
              caseNo: savedCase.caseNo,
              type: 'vehicle_update',
              title: `Vehicle Update: ${savedCase.caseNo}`,
              message: `${savedCase.vehicleNo || 'Vehicle'} status changed to ${savedCase.vehicleStatus}`,
              createdAt: new Date().toISOString(),
              read: false,
            });
          }
        }
      }

      const nextCases = isNew
        ? [finalCase, ...prev.cases]
        : prev.cases.map((c) => (c.id === finalCase.id ? finalCase : c));

      return {
        ...prev,
        cases: nextCases,
        handlers,
        fileSendRecipients,
        alerts: [...newAlerts, ...prev.alerts].slice(0, 80),
      };
    });

    setSelectedTimelineCaseId(savedCase.id);
    setIsCaseModalOpen(false);
    setEditingCase(null);
  };

  const handleQuickHandlerChange = (caseId: string, newHandler: string, reason: string) => {
    const todayStr = new Date().toISOString().slice(0, 10);
    commitStateUpdate((prev) => {
      const target = prev.cases.find((c) => c.id === caseId);
      if (!target || target.caseHandleBy === newHandler) return prev;
      const alert: LegalAlert = {
        id: `alert-${Date.now()}`,
        caseId,
        caseNo: target.caseNo,
        type: 'handler_transfer',
        title: `Case Reassigned: ${target.caseNo}`,
        message: `${target.caseHandleBy} → ${newHandler} (${reason})`,
        createdAt: new Date().toISOString(),
        read: false,
      };
      return {
        ...prev,
        handlers: Array.from(new Set([newHandler, ...prev.handlers])),
        alerts: [alert, ...prev.alerts].slice(0, 80),
        cases: prev.cases.map((c) =>
          c.id !== caseId
            ? c
            : {
                ...c,
                caseHandleBy: newHandler,
                updatedAt: new Date().toISOString(),
                handlerHistory: [
                  {
                    id: `hh-${Date.now()}`,
                    fromPerson: c.caseHandleBy,
                    toPerson: newHandler,
                    changedAt: todayStr,
                    reason,
                  },
                  ...c.handlerHistory,
                ],
                timelineEvents: [
                  ...c.timelineEvents,
                  {
                    id: `tl-${Date.now()}`,
                    date: todayStr,
                    title: `Handler Changed to ${newHandler}`,
                    category: 'handler',
                    description: `${c.caseHandleBy} → ${newHandler}. ${reason}`,
                    actor: newHandler,
                  },
                ],
              }
        ),
      };
    });
  };

  const handleQuickStageChange = (caseId: string, newStage: CaseStage) => {
    const todayStr = new Date().toISOString().slice(0, 10);
    commitStateUpdate((prev) => {
      const target = prev.cases.find((c) => c.id === caseId);
      if (!target || target.stage === newStage) return prev;
      const alert: LegalAlert = {
        id: `alert-${Date.now()}`,
        caseId,
        caseNo: target.caseNo,
        type: 'status_change',
        title: `Stage Updated: ${target.caseNo}`,
        message: `${target.stage} → ${newStage}`,
        createdAt: new Date().toISOString(),
        read: false,
      };
      return {
        ...prev,
        alerts: [alert, ...prev.alerts].slice(0, 80),
        cases: prev.cases.map((c) =>
          c.id !== caseId
            ? c
            : {
                ...c,
                stage: newStage,
                settledDate: newStage === 'Settled' ? todayStr : c.settledDate,
                updatedAt: new Date().toISOString(),
                timelineEvents: [
                  ...c.timelineEvents,
                  {
                    id: `tl-${Date.now()}`,
                    date: todayStr,
                    title: `Stage Updated to ${newStage}`,
                    category: newStage === 'Settled' ? 'settlement' : 'stage',
                    description:
                      newStage === 'Settled'
                        ? 'Case settled during court process'
                        : `Stage changed from ${c.stage} to ${newStage}`,
                    actor: c.caseHandleBy,
                  },
                ],
              }
        ),
      };
    });
  };

  const handleQuickVehicleChange = (caseId: string, newStatus: VehicleTrackingStatus) => {
    const todayStr = new Date().toISOString().slice(0, 10);
    commitStateUpdate((prev) => {
      const target = prev.cases.find((c) => c.id === caseId);
      if (!target || target.vehicleStatus === newStatus) return prev;
      const alert: LegalAlert = {
        id: `alert-${Date.now()}`,
        caseId,
        caseNo: target.caseNo,
        type: 'vehicle_update',
        title: `Vehicle Update: ${target.caseNo}`,
        message: `${target.vehicleNo || 'Vehicle'} status updated to ${newStatus}`,
        createdAt: new Date().toISOString(),
        read: false,
      };
      return {
        ...prev,
        alerts: [alert, ...prev.alerts].slice(0, 80),
        cases: prev.cases.map((c) =>
          c.id !== caseId
            ? c
            : {
                ...c,
                vehicleStatus: newStatus,
                vehicleActionDate: todayStr,
                updatedAt: new Date().toISOString(),
                timelineEvents: [
                  ...c.timelineEvents,
                  {
                    id: `tl-${Date.now()}`,
                    date: todayStr,
                    title: `Vehicle Status: ${newStatus}`,
                    category: 'vehicle',
                    description: `${c.vehicleNo || 'Vehicle'} marked as ${newStatus} during court process`,
                    actor: c.caseHandleBy,
                  },
                ],
              }
        ),
      };
    });
  };

  const handleQuickNextDateChange = (caseId: string, newNextDate: string) => {
    commitStateUpdate((prev) => ({
      ...prev,
      cases: prev.cases.map((c) =>
        c.id !== caseId
          ? c
          : {
              ...c,
              nextDate: newNextDate,
              updatedAt: new Date().toISOString(),
            }
      ),
    }));
  };

  const handleAddTimelineEvent = (caseId: string, event: Omit<TimelineEvent, 'id'>) => {
    commitStateUpdate((prev) => ({
      ...prev,
      cases: prev.cases.map((c) =>
        c.id !== caseId
          ? c
          : {
              ...c,
              updatedAt: new Date().toISOString(),
              timelineEvents: [
                ...c.timelineEvents,
                {...event, id: `tl-${Date.now()}`},
              ],
            }
      ),
    }));
  };

  const handleAddDocument = (caseId: string, doc: CaseDocument) => {
    const todayStr = new Date().toISOString().slice(0, 10);
    commitStateUpdate((prev) => ({
      ...prev,
      cases: prev.cases.map((c) =>
        c.id !== caseId
          ? c
          : {
              ...c,
              updatedAt: new Date().toISOString(),
              documents: [doc, ...c.documents],
              timelineEvents: [
                ...c.timelineEvents,
                {
                  id: `tl-${Date.now()}`,
                  date: todayStr,
                  title: `Document Attached: ${doc.category}`,
                  category: 'document',
                  description: `${doc.name} uploaded to case docket`,
                  actor: doc.uploadedBy,
                },
              ],
            }
      ),
    }));
  };

  const handleDeleteDocument = async (caseId: string, docId: string) => {
    await deleteDocumentBlob(docId).catch(() => {});
    commitStateUpdate((prev) => ({
      ...prev,
      cases: prev.cases.map((c) =>
        c.id !== caseId
          ? c
          : {
              ...c,
              updatedAt: new Date().toISOString(),
              documents: c.documents.filter((d) => d.id !== docId),
            }
      ),
    }));
  };

  const handleMarkDocumentsSynced = (uploadedDocs: Array<{id: string; githubPath: string}>) => {
    const map = new Map(uploadedDocs.map((d) => [d.id, d.githubPath]));
    commitStateUpdate((prev) => ({
      ...prev,
      cases: prev.cases.map((c) => ({
        ...c,
        documents: c.documents.map((d) =>
          map.has(d.id) ? {...d, syncedToGitHub: true, githubPath: map.get(d.id)} : d
        ),
      })),
    }));
  };

  const handleUpdateGitHubConfig = (partial: Partial<GitHubSyncConfig>) => {
    setState((prev) => ({
      ...prev,
      githubConfig: {...prev.githubConfig, ...partial},
    }));
  };

  const handleApplyPulledState = (pulled: Partial<RegisterState>) => {
    if (!Array.isArray(pulled.cases)) return;
    commitStateUpdate((prev) => ({
      ...prev,
      cases: pulled.cases!,
      handlers: pulled.handlers || prev.handlers,
      fileSendRecipients: pulled.fileSendRecipients || prev.fileSendRecipients,
      statusColors: pulled.statusColors || prev.statusColors,
      reminderLeadDays: pulled.reminderLeadDays || prev.reminderLeadDays,
    }));
  };

  const navItems: Array<{id: ActiveTab; label: string; icon: typeof Landmark}> = [
    {id: 'dashboard', label: 'Dashboard', icon: Landmark},
    {id: 'register', label: 'Register', icon: ScrollText},
    {id: 'timeline', label: 'Timeline', icon: Gavel},
    {id: 'calendar', label: 'Calendar', icon: CalendarDays},
    {id: 'reports', label: 'Reports', icon: FileSpreadsheet},
    {id: 'github', label: 'GitHub', icon: GitBranch},
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-20 md:pb-10">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="print:hidden sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="font-display text-lg font-bold tracking-tight text-[#1E3A5F] dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            WG Legal Register
          </button>

          {/* Zone 2: Concise single-line navigation links with legal icons */}
          <nav className="hidden md:flex items-center gap-5 text-sm font-medium">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-1.5 py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'border-[#1E3A5F] dark:border-sky-400 text-slate-950 dark:text-white font-semibold'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => {
                setEditingCase(null);
                setIsCaseModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-4 py-2 text-xs font-medium text-white hover:bg-[#162d4a] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              New Case
            </button>
          </div>
        </div>
      </header>

      {/* Workspace Toolbar */}
      <div className="print:hidden border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              WG Legal Register · Litigation &amp; Recovery Chambers
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{state.cases.length} cases</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="hidden sm:inline font-mono text-[11px] tabular-nums">
              {state.githubConfig.lastSyncedAt
                ? `GitHub Synced ${new Date(state.githubConfig.lastSyncedAt).toLocaleDateString()}`
                : 'Local PWA Vault Active'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <PWAInstallButton />

            <button
              type="button"
              onClick={() => setIsAlertsOpen(true)}
              className="relative inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Alerts</span>
              {unreadAlertsCount > 0 && (
                <span className="font-mono text-[11px] font-semibold text-red-600 dark:text-red-400 tabular-nums">
                  ({unreadAlertsCount})
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <Palette className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Status Colors &amp; Settings</span>
              <span className="sm:hidden">Colors</span>
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Toggle theme"
              title="Toggle Light / Dark Mode"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'dashboard' && (
          <DashboardAnalytics
            cases={state.cases}
            statusColors={state.statusColors}
            onSelectCaseTimeline={(caseId) => {
              setSelectedTimelineCaseId(caseId);
              setActiveTab('timeline');
            }}
            onFilterRegisterByStage={(stage) => {
              setStageFilter(stage);
              setActiveTab('register');
            }}
            onFilterRegisterByCourt={(court) => {
              setCourtFilter(court);
              setActiveTab('register');
            }}
            onFilterRegisterByHandler={(handler) => {
              setHandlerFilter(handler);
              setActiveTab('register');
            }}
            onOpenReports={() => setActiveTab('reports')}
          />
        )}

        {activeTab === 'register' && (
          <LegalRegisterTable
            cases={state.cases}
            handlers={state.handlers}
            statusColors={state.statusColors}
            stageFilter={stageFilter}
            courtFilter={courtFilter}
            handlerFilter={handlerFilter}
            onStageFilterChange={setStageFilter}
            onCourtFilterChange={setCourtFilter}
            onHandlerFilterChange={setHandlerFilter}
            onOpenNewCase={() => {
              setEditingCase(null);
              setIsCaseModalOpen(true);
            }}
            onEditCase={(legalCase) => {
              setEditingCase(legalCase);
              setIsCaseModalOpen(true);
            }}
            onOpenTimeline={(caseId) => {
              setSelectedTimelineCaseId(caseId);
              setActiveTab('timeline');
            }}
            onOpenDocuments={(caseId) => setDocModalCaseId(caseId)}
            onQuickHandlerChange={handleQuickHandlerChange}
            onQuickStageChange={handleQuickStageChange}
            onQuickVehicleChange={handleQuickVehicleChange}
            onQuickNextDateChange={handleQuickNextDateChange}
          />
        )}

        {activeTab === 'timeline' && (
          <CaseTimelineMap
            cases={state.cases}
            selectedCaseId={selectedTimelineCaseId}
            statusColors={state.statusColors}
            onSelectCaseId={setSelectedTimelineCaseId}
            onEditCase={(legalCase) => {
              setEditingCase(legalCase);
              setIsCaseModalOpen(true);
            }}
            onOpenDocuments={(caseId) => setDocModalCaseId(caseId)}
            onQuickStageChange={handleQuickStageChange}
            onAddTimelineEvent={handleAddTimelineEvent}
          />
        )}

        {activeTab === 'calendar' && (
          <CourtCalendarView
            cases={state.cases}
            statusColors={state.statusColors}
            onOpenTimeline={(caseId) => {
              setSelectedTimelineCaseId(caseId);
              setActiveTab('timeline');
            }}
            onQuickNextDateChange={handleQuickNextDateChange}
            onQuickStageChange={handleQuickStageChange}
          />
        )}

        {activeTab === 'reports' && (
          <ReportsExportStudio
            cases={state.cases}
            handlers={state.handlers}
            statusColors={state.statusColors}
          />
        )}

        {activeTab === 'github' && (
          <GitHubSyncPanel
            state={state}
            onUpdateConfig={handleUpdateGitHubConfig}
            onApplyPulledState={handleApplyPulledState}
            onMarkDocumentsSynced={handleMarkDocumentsSynced}
          />
        )}
      </main>

      {/* Mobile PWA Bottom Tab Bar (<= 15% mobile height) */}
      <nav
        aria-label="Mobile Navigation"
        className="print:hidden md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-6 items-center"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center h-full text-[10px] font-medium ${
                isActive
                  ? 'text-[#1E3A5F] dark:text-sky-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span className="truncate max-w-[54px]">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals & Drawers */}
      {isCaseModalOpen && (
        <CaseFormModal
          initialCase={editingCase}
          nextSerialNo={nextSerialNo}
          handlers={state.handlers}
          fileSendRecipients={state.fileSendRecipients}
          onClose={() => {
            setIsCaseModalOpen(false);
            setEditingCase(null);
          }}
          onSave={handleSaveCase}
        />
      )}

      {docModalCase && (
        <DocumentManagerModal
          legalCase={docModalCase}
          onClose={() => setDocModalCaseId(null)}
          onAddDocument={(caseId, doc) => handleAddDocument(caseId, doc)}
          onDeleteDocument={handleDeleteDocument}
        />
      )}

      {isSettingsOpen && (
        <SettingsAndColorsModal
          statusColors={state.statusColors}
          handlers={state.handlers}
          fileSendRecipients={state.fileSendRecipients}
          reminderLeadDays={state.reminderLeadDays}
          browserNotificationsEnabled={state.browserNotificationsEnabled}
          onUpdateStatusColors={(colors) =>
            commitStateUpdate((prev) => ({...prev, statusColors: colors}))
          }
          onUpdateHandlers={(handlers) =>
            commitStateUpdate((prev) => ({...prev, handlers}))
          }
          onUpdateRecipients={(fileSendRecipients) =>
            commitStateUpdate((prev) => ({...prev, fileSendRecipients}))
          }
          onUpdateReminders={(leadDays, enabled) =>
            commitStateUpdate((prev) => ({
              ...prev,
              reminderLeadDays: leadDays,
              browserNotificationsEnabled: enabled,
            }))
          }
          onClose={() => setIsSettingsOpen(false)}
        />
      )}

      {isAlertsOpen && (
        <AlertsDrawer
          alerts={state.alerts}
          onClose={() => setIsAlertsOpen(false)}
          onMarkAllRead={() =>
            setState((prev) => ({
              ...prev,
              alerts: prev.alerts.map((a) => ({...a, read: true})),
            }))
          }
          onRefreshReminders={() =>
            setState((prev) => ({...prev, alerts: runAlertScan(prev)}))
          }
          onSelectAlertCase={(alert) => {
            setState((prev) => ({
              ...prev,
              alerts: prev.alerts.map((a) => (a.id === alert.id ? {...a, read: true} : a)),
            }));
            setSelectedTimelineCaseId(alert.caseId);
            setIsAlertsOpen(false);
            setActiveTab('timeline');
          }}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
