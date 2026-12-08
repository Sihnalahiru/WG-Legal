import React, {useMemo, useState} from 'react';
import {
  ArrowRight,
  CalendarClock,
  Car,
  FileSpreadsheet,
  Gavel,
  Landmark,
  Scale,
  Users,
} from 'lucide-react';
import {CASE_STAGES} from '../data/seedCases';
import type {CaseStage, CourtType, LegalCase, VehicleTrackingStatus} from '../types/legal';

interface DashboardAnalyticsProps {
  cases: LegalCase[];
  statusColors: Record<CaseStage, string>;
  onSelectCaseTimeline: (caseId: string) => void;
  onFilterRegisterByStage: (stage: CaseStage | 'All') => void;
  onFilterRegisterByCourt: (court: CourtType | 'All') => void;
  onFilterRegisterByHandler: (handler: string | 'All') => void;
  onOpenReports: () => void;
}

export const DashboardAnalytics: React.FC<DashboardAnalyticsProps> = ({
  cases,
  statusColors,
  onSelectCaseTimeline,
  onFilterRegisterByStage,
  onFilterRegisterByCourt,
  onFilterRegisterByHandler,
  onOpenReports,
}) => {
  const [hoveredStage, setHoveredStage] = useState<CaseStage | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const metrics = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const activeCases = cases.filter((c) => c.stage !== 'Settled' && c.stage !== 'Closed');
    const settledCases = cases.filter((c) => c.stage === 'Settled');
    const writCases = cases.filter((c) => c.stage === 'Writ Requested' || c.stage === 'Writ Stage');

    const upcoming7Days = activeCases.filter((c) => {
      if (!c.nextDate) return false;
      const d = new Date(`${c.nextDate}T00:00:00`);
      if (Number.isNaN(d.getTime())) return false;
      const diff = Math.round((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      return diff >= 0 && diff <= 7;
    });

    const overdueCases = activeCases.filter((c) => {
      if (!c.nextDate) return false;
      const d = new Date(`${c.nextDate}T00:00:00`);
      return !Number.isNaN(d.getTime()) && d.getTime() < today.getTime();
    });

    const stageCounts = CASE_STAGES.map((stage) => ({
      stage,
      count: cases.filter((c) => c.stage === stage).length,
      color: statusColors[stage] || '#475569',
    }));

    const courts: CourtType[] = ['DC', 'MC', 'Small Claim Court'];
    const courtCounts = courts.map((court) => ({
      court,
      count: cases.filter((c) => c.court === court).length,
    }));

    const mediationYes = cases.filter((c) => c.mediationBoard === 'Yes').length;
    const mediationNo = cases.filter((c) => c.mediationBoard === 'No').length;

    const handlerMap = new Map<string, {total: number; active: number; upcoming: number}>();
    for (const c of cases) {
      const name = c.caseHandleBy || 'Unassigned';
      const entry = handlerMap.get(name) || {total: 0, active: 0, upcoming: 0};
      entry.total += 1;
      if (c.stage !== 'Settled' && c.stage !== 'Closed') {
        entry.active += 1;
        if (c.nextDate) {
          const d = new Date(`${c.nextDate}T00:00:00`);
          if (!Number.isNaN(d.getTime())) {
            const diff = Math.round((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
            if (diff >= 0 && diff <= 7) entry.upcoming += 1;
          }
        }
      }
      handlerMap.set(name, entry);
    }
    const handlerStats = Array.from(handlerMap.entries())
      .map(([name, stat]) => ({name, ...stat}))
      .sort((a, b) => b.active - a.active);

    const vehicleStatuses: VehicleTrackingStatus[] = [
      'In Client Possession',
      'Voluntary Hand Over',
      'Seized',
      'Released / Auctioned',
    ];
    const vehicleCounts = vehicleStatuses.map((status) => ({
      status,
      count: cases.filter((c) => c.vehicleStatus === status).length,
    }));

    const gsServed = cases.filter((c) => c.serviceSteps.gs.status === 'Served').length;
    const fiscalServed = cases.filter((c) => c.serviceSteps.fiscal.status === 'Served').length;
    const stickyServed = cases.filter((c) => c.serviceSteps.stickyHandOver.status === 'Served').length;

    const priorityHearings = [...activeCases]
      .filter((c) => Boolean(c.nextDate))
      .sort((a, b) => a.nextDate.localeCompare(b.nextDate))
      .slice(0, 6);

    return {
      total: cases.length,
      activeCount: activeCases.length,
      settledCount: settledCases.length,
      writCount: writCases.length,
      upcoming7Count: upcoming7Days.length,
      overdueCount: overdueCases.length,
      stageCounts,
      courtCounts,
      mediationYes,
      mediationNo,
      handlerStats,
      vehicleCounts,
      gsServed,
      fiscalServed,
      stickyServed,
      priorityHearings,
    };
  }, [cases, statusColors]);

  const maxStageCount = Math.max(1, ...metrics.stageCounts.map((s) => s.count));
  const totalForDonut = Math.max(1, metrics.total);
  const courtColors: Record<CourtType, string> = {
    DC: '#1E3A5F',
    MC: '#0284C7',
    'Small Claim Court': '#0F766E',
  };

  // Compute SVG donut arc segments
  const donutSegments = useMemo(() => {
    let cumulative = 0;
    const radius = 44;
    const circumference = 2 * Math.PI * radius;
    return metrics.courtCounts.map((item) => {
      const fraction = item.count / totalForDonut;
      const dash = fraction * circumference;
      const gap = circumference - dash;
      const offset = -cumulative * circumference;
      cumulative += fraction;
      return {
        ...item,
        dash,
        gap,
        offset,
        color: courtColors[item.court],
      };
    });
  }, [metrics.courtCounts, totalForDonut]);

  return (
    <div className="space-y-6">
      {/* Chambers Overview Editorial Split Banner */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#1E3A5F] dark:text-sky-400">
              <Landmark className="w-4 h-4" />
              <span>WG Legal Register · Chambers Litigation Intelligence</span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              Court Docket, Counsel &amp; Vehicle Recovery Overview
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
              Track District, Magistrate, and Small Claim Court cases from First Call through Pre-Trial, Ex-Parte, Decree Nisi, Writ Execution, and Settlement.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onOpenReports}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs font-medium hover:bg-[#162d4a] transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Export Excel &amp; Chart Reports
            </button>
            <button
              type="button"
              onClick={() => onFilterRegisterByStage('All')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Gavel className="w-3.5 h-3.5" />
              Open Full Register
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[190px] bg-slate-900">
          {!heroImgFailed ? (
            <img
              src="/src/assets/images/wg_legal_chambers_hero_1796729508982.jpg"
              alt="WG Legal Register scales of justice and legal ledgers"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-slate-200 bg-gradient-to-br from-[#1E3A5F] to-slate-900">
              <Scale className="w-10 h-10 text-amber-400 mb-2" />
              <span className="text-sm font-semibold">WG Legal Register</span>
            </div>
          )}
        </div>
      </section>

      {/* Top 4-column KPI strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Active Litigation</span>
            <Scale className="w-4 h-4 text-[#1E3A5F] dark:text-sky-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
              {metrics.activeCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              of {metrics.total} total files
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {metrics.settledCount} settled during court process
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Hearings (Next 7 Days)</span>
            <CalendarClock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
              {metrics.upcoming7Count}
            </span>
            {metrics.overdueCount > 0 && (
              <span className="text-xs font-medium text-red-600 dark:text-red-400 tabular-nums">
                · {metrics.overdueCount} overdue
              </span>
            )}
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Automated reminders active
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Writ & Execution</span>
            <Gavel className="w-4 h-4 text-red-600 dark:text-red-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
              {metrics.writCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">cases</span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Writ requested or execution stage
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Vehicles Recovered / Seized</span>
            <Car className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
              {cases.filter((c) => c.vehicleStatus === 'Seized' || c.vehicleStatus === 'Voluntary Hand Over').length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              · {cases.filter((c) => c.vehicleStatus === 'Seized').length} seized
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {cases.filter((c) => c.vehicleStatus === 'Voluntary Hand Over').length} voluntary hand over
          </p>
        </div>
      </section>

      {/* Main Analytics Row: Stage Bar Chart + Court Donut */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Real-time Active Case Counts by Stage */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Real-Time Case Distribution by Stage
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Click any stage bar to filter the Legal Register directly
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              Total: {metrics.total}
            </span>
          </div>

          <div className="space-y-2.5">
            {metrics.stageCounts.map((item) => {
              const widthPct = item.count === 0 ? 0 : Math.max(6, Math.round((item.count / maxStageCount) * 100));
              const isHovered = hoveredStage === item.stage;
              return (
                <button
                  key={item.stage}
                  type="button"
                  onClick={() => onFilterRegisterByStage(item.stage)}
                  onMouseEnter={() => setHoveredStage(item.stage)}
                  onMouseLeave={() => setHoveredStage(null)}
                  className="w-full text-left group grid grid-cols-12 items-center gap-3 py-1 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800/50 px-1.5 transition-colors cursor-pointer"
                >
                  <div className="col-span-4 sm:col-span-3 flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{backgroundColor: item.color}}
                    />
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate group-hover:text-slate-950 dark:group-hover:text-white">
                      {item.stage}
                    </span>
                  </div>
                  <div className="col-span-6 sm:col-span-7 h-5 bg-slate-100 dark:bg-slate-800 rounded-sm overflow-hidden flex items-center">
                    <div
                      className="h-full rounded-sm transition-all duration-300"
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor: item.color,
                        opacity: isHovered ? 0.85 : 1,
                      }}
                    />
                  </div>
                  <div className="col-span-2 text-right font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                    {item.count}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Court Distribution & Mediation Board Split */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Court Jurisdiction & Mediation Split
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              DC, MC & Small Claim Court allocation
            </p>
          </div>

          <div className="my-5 flex flex-col sm:flex-row items-center gap-6">
            <div className="relative w-32 h-32 shrink-0">
              <svg viewBox="0 0 112 112" className="w-full h-full -rotate-90">
                <circle
                  cx="56"
                  cy="56"
                  r="44"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="14"
                  className="text-slate-100 dark:text-slate-800"
                />
                {donutSegments.map((seg) =>
                  seg.count > 0 ? (
                    <circle
                      key={seg.court}
                      cx="56"
                      cy="56"
                      r="44"
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="14"
                      strokeDasharray={`${seg.dash} ${seg.gap}`}
                      strokeDashoffset={seg.offset}
                      className="transition-all duration-300 cursor-pointer hover:opacity-80"
                      onClick={() => onFilterRegisterByCourt(seg.court)}
                    />
                  ) : null
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {metrics.total}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Cases</span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2.5">
              {metrics.courtCounts.map((c) => (
                <button
                  key={c.court}
                  type="button"
                  onClick={() => onFilterRegisterByCourt(c.court)}
                  className="w-full flex items-center justify-between text-left py-1.5 px-2 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{backgroundColor: courtColors[c.court]}}
                    />
                    {c.court}
                  </span>
                  <span className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {c.count}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-slate-500 dark:text-slate-400">Mediation Board: Yes</span>
              <p className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {metrics.mediationYes}
              </p>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Direct Filing (No)</span>
              <p className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {metrics.mediationNo}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Row: Handler Workload + Service/Vehicle Progress + Priority Hearings */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Lawyer / Handler Workload */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Counsel & Officer Workload
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Active cases per Case Handle Person
              </p>
            </div>
            <Users className="w-4 h-4 text-slate-400" />
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {metrics.handlerStats.map((h) => (
              <button
                key={h.name}
                type="button"
                onClick={() => onFilterRegisterByHandler(h.name)}
                className="w-full py-2.5 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 px-2 -mx-2 rounded-md transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                    {h.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {h.active} active · {h.total} total · {h.upcoming} due soon
                  </p>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>
            ))}
          </div>

          {/* Service & Vehicle Summary */}
          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3">
              Summons Service & Vehicle Status
            </h3>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <span className="text-slate-500 dark:text-slate-400">GS Served</span>
                <p className="mt-1 font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {metrics.gsServed}/{metrics.total}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <span className="text-slate-500 dark:text-slate-400">Fiscal Served</span>
                <p className="mt-1 font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {metrics.fiscalServed}/{metrics.total}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <span className="text-slate-500 dark:text-slate-400">Sticky Hand Over</span>
                <p className="mt-1 font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {metrics.stickyServed}/{metrics.total}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Priority Upcoming Court Dates */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Upcoming Court Calling Schedule
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Next dates ordered chronologically — click to view Timeline Map
              </p>
            </div>
          </div>

          {metrics.priorityHearings.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No active upcoming court dates scheduled.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-3">Next Date</th>
                    <th className="py-2 pr-3">Case No</th>
                    <th className="py-2 pr-3">Client / Court</th>
                    <th className="py-2 pr-3">Handle By</th>
                    <th className="py-2 text-right">Stage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {metrics.priorityHearings.map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => onSelectCaseTimeline(c.id)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 pr-3 font-mono text-xs font-medium text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                        {c.nextDate}
                      </td>
                      <td className="py-3 pr-3 font-mono text-xs font-semibold text-[#1E3A5F] dark:text-sky-400 whitespace-nowrap">
                        {c.caseNo}
                      </td>
                      <td className="py-3 pr-3">
                        <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                          {c.clientName}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {c.court} · {c.courtLocation}
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {c.caseHandleBy}
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800 dark:text-slate-200">
                          <span
                            className="w-2 h-2 rounded-xs shrink-0"
                            style={{backgroundColor: statusColors[c.stage]}}
                          />
                          {c.stage}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
