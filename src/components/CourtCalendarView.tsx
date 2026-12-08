import React, {useMemo, useState} from 'react';
import {ChevronLeft, ChevronRight, Gavel} from 'lucide-react';
import type {CaseStage, LegalCase} from '../types/legal';
import {getLocalTodayIso} from '../utils/storage';

interface CourtCalendarViewProps {
  cases: LegalCase[];
  statusColors: Record<CaseStage, string>;
  onOpenTimeline: (caseId: string) => void;
  onQuickNextDateChange: (caseId: string, newNextDate: string) => void;
  onQuickStageChange: (caseId: string, newStage: CaseStage) => void;
}

interface CalendarEvent {
  date: string;
  kind: 'Next Date' | 'First Call' | 'Legal Date' | 'Case Date';
  legalCase: LegalCase;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const CourtCalendarView: React.FC<CourtCalendarViewProps> = ({
  cases,
  statusColors,
  onOpenTimeline,
  onQuickNextDateChange,
  onQuickStageChange,
}) => {
  const [viewDate, setViewDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDayStr, setSelectedDayStr] = useState(() => getLocalTodayIso());

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    const pushEvent = (date: string, kind: CalendarEvent['kind'], legalCase: LegalCase) => {
      if (!date) return;
      const list = map.get(date) || [];
      list.push({date, kind, legalCase});
      map.set(date, list);
    };

    for (const c of cases) {
      if (c.nextDate) pushEvent(c.nextDate, 'Next Date', c);
      if (c.firstCallDate && c.firstCallDate !== c.nextDate) {
        pushEvent(c.firstCallDate, 'First Call', c);
      }
      if (c.legalDate) pushEvent(c.legalDate, 'Legal Date', c);
      if (c.caseDate && c.caseDate !== c.legalDate) pushEvent(c.caseDate, 'Case Date', c);
    }
    return map;
  }, [cases]);

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{day: number | null; dateStr: string}> = [];

    for (let i = 0; i < firstDayOfMonth; i++) {
      cells.push({day: null, dateStr: `empty-start-${i}`});
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const m = String(month + 1).padStart(2, '0');
      const d = String(day).padStart(2, '0');
      cells.push({day, dateStr: `${year}-${m}-${d}`});
    }
    while (cells.length % 7 !== 0) {
      cells.push({day: null, dateStr: `empty-end-${cells.length}`});
    }
    return cells;
  }, [year, month]);

  const monthLabel = viewDate.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const selectedEvents = eventsByDate.get(selectedDayStr) || [];

  const goToPrevMonth = () => setViewDate(new Date(year, month - 1, 1));
  const goToNextMonth = () => setViewDate(new Date(year, month + 1, 1));
  const goToToday = () => {
    const now = new Date();
    setViewDate(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDayStr(getLocalTodayIso(now));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Monthly Grid */}
      <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {monthLabel}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Next Dates, First Calls, Legal Dates &amp; Case Dates
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={goToPrevMonth}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goToToday}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={goToNextMonth}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 border-t border-l border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          {WEEKDAYS.map((wd) => (
            <div
              key={wd}
              className="py-2 text-center text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 border-r border-b border-slate-200 dark:border-slate-800"
            >
              {wd}
            </div>
          ))}

          {calendarCells.map((cell) => {
            if (!cell.day) {
              return (
                <div
                  key={cell.dateStr}
                  className="min-h-[84px] sm:min-h-[96px] bg-slate-50/40 dark:bg-slate-950/30 border-r border-b border-slate-200 dark:border-slate-800"
                />
              );
            }

            const dayEvents = eventsByDate.get(cell.dateStr) || [];
            const isSelected = selectedDayStr === cell.dateStr;
            const todayIso = getLocalTodayIso();
            const isToday = todayIso === cell.dateStr;

            return (
              <button
                key={cell.dateStr}
                type="button"
                onClick={() => setSelectedDayStr(cell.dateStr)}
                className={`min-h-[84px] sm:min-h-[96px] p-1.5 text-left align-top flex flex-col border-r border-b border-slate-200 dark:border-slate-800 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-sky-50/80 dark:bg-sky-950/30 ring-1 ring-inset ring-[#1E3A5F] dark:ring-sky-500'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span
                    className={`font-mono text-xs tabular-nums px-1.5 py-0.5 rounded ${
                      isToday
                        ? 'bg-[#1E3A5F] text-white font-semibold'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {cell.day}
                  </span>
                  {dayEvents.length > 0 && (
                    <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                      {dayEvents.length}
                    </span>
                  )}
                </div>

                <div className="mt-1 space-y-1 w-full overflow-hidden">
                  {dayEvents.slice(0, 2).map((ev, idx) => (
                    <div
                      key={`${ev.legalCase.id}-${ev.kind}-${idx}`}
                      className="flex items-center gap-1 text-[10px] leading-tight truncate text-slate-800 dark:text-slate-200"
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-xs shrink-0"
                        style={{
                          backgroundColor:
                            ev.kind === 'Next Date'
                              ? statusColors[ev.legalCase.stage] || '#1E3A5F'
                              : '#64748B',
                        }}
                      />
                      <span className="truncate font-mono">{ev.legalCase.caseNo}</span>
                    </div>
                  ))}
                  {dayEvents.length > 2 && (
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      +{dayEvents.length - 2} more
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Agenda Drawer */}
      <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col">
        <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
            Selected Date Agenda
          </div>
          <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
            {selectedDayStr}
          </h3>
        </div>

        <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
          {selectedEvents.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
              No court hearings, legal dates, or calling dates on {selectedDayStr}.
            </div>
          ) : (
            selectedEvents.map((ev, idx) => (
              <div
                key={`${ev.legalCase.id}-${ev.kind}-${idx}`}
                className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-[#1E3A5F] dark:text-sky-400">
                    {ev.legalCase.caseNo}
                  </span>
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    {ev.kind}
                  </span>
                </div>

                <div>
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {ev.legalCase.clientName}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {ev.legalCase.court} · {ev.legalCase.courtLocation || 'Court'} · Handle By: {ev.legalCase.caseHandleBy}
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{backgroundColor: statusColors[ev.legalCase.stage]}}
                  />
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {ev.legalCase.stage}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-500 dark:text-slate-400">
                    Vehicle: {ev.legalCase.vehicleStatus}
                  </span>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <label className="text-[11px] text-slate-500">Next Date:</label>
                    <input
                      type="date"
                      value={ev.legalCase.nextDate}
                      onChange={(e) => onQuickNextDateChange(ev.legalCase.id, e.target.value)}
                      className="text-[11px] font-mono border border-slate-200 dark:border-slate-700 rounded px-1.5 py-0.5 bg-white dark:bg-slate-950"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    {ev.legalCase.stage !== 'Settled' && (
                      <button
                        type="button"
                        onClick={() => onQuickStageChange(ev.legalCase.id, 'Settled')}
                        className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        Mark Settled
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenTimeline(ev.legalCase.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1E3A5F] dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      <Gavel className="w-3 h-3" />
                      Timeline
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
