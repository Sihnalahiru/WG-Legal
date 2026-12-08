import React, {useMemo, useState} from 'react';
import {
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  FileText,
  History,
  MapPin,
  Plus,
  Scale,
  UserCheck,
} from 'lucide-react';
import type {CaseStage, LegalCase, TimelineEvent} from '../types/legal';
import {isStageCompletedOrder} from '../utils/storage';

interface CaseTimelineMapProps {
  cases: LegalCase[];
  selectedCaseId: string;
  statusColors: Record<CaseStage, string>;
  onSelectCaseId: (caseId: string) => void;
  onEditCase: (legalCase: LegalCase) => void;
  onOpenDocuments: (caseId: string) => void;
  onQuickStageChange: (caseId: string, newStage: CaseStage) => void;
  onAddTimelineEvent: (caseId: string, event: Omit<TimelineEvent, 'id'>) => void;
}

const LITIGATION_TRACK: Array<{stage: CaseStage; label: string; sub: string}> = [
  {stage: 'Filing', label: 'Filing', sub: 'Plaint & Proxy'},
  {stage: 'First Call', label: 'First Call', sub: 'Summons Check'},
  {stage: 'Pre-Trial', label: 'Pre-Trial', sub: 'Admissions & Issues'},
  {stage: 'Ex-Parte Trial', label: 'Ex-Parte / Trial', sub: 'Evidence & Hearing'},
  {stage: 'Judgement', label: 'Judgement', sub: 'Court Order'},
  {stage: 'Decree Nisi', label: 'Decree Nisi', sub: 'Nisi Service'},
  {stage: 'Writ Requested', label: 'Writ Req.', sub: 'Application Filed'},
  {stage: 'Writ Stage', label: 'Writ Stage', sub: 'Fiscal Execution'},
  {stage: 'Settled', label: 'Settled', sub: 'Closure / Recovery'},
];

export const CaseTimelineMap: React.FC<CaseTimelineMapProps> = ({
  cases,
  selectedCaseId,
  statusColors,
  onSelectCaseId,
  onEditCase,
  onOpenDocuments,
  onQuickStageChange,
  onAddTimelineEvent,
}) => {
  const activeCase = useMemo(
    () => cases.find((c) => c.id === selectedCaseId) || cases[0] || null,
    [cases, selectedCaseId]
  );

  const [newEventDate, setNewEventDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventDesc, setNewEventDesc] = useState('');

  if (!activeCase) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500">
        Add a case in the Legal Register to view its visual Timeline Map.
      </div>
    );
  }

  const currentOrder = isStageCompletedOrder(activeCase.stage);
  const currentStageColor = statusColors[activeCase.stage] || '#1E3A5F';

  const handleAddMinute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEventTitle.trim()) return;
    onAddTimelineEvent(activeCase.id, {
      date: newEventDate || new Date().toISOString().slice(0, 10),
      title: newEventTitle.trim(),
      category: 'remark',
      description: newEventDesc.trim() || 'Court proceeding minute logged',
      actor: activeCase.caseHandleBy,
    });
    setNewEventTitle('');
    setNewEventDesc('');
  };

  const sortedEvents = [...activeCase.timelineEvents].sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  return (
    <div className="space-y-6">
      {/* Case Selector Strip */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="timeline-case-select" className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Select Case File:
          </label>
          <select
            id="timeline-case-select"
            value={activeCase.id}
            onChange={(e) => onSelectCaseId(e.target.value)}
            className="px-3 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            {cases.map((c) => (
              <option key={c.id} value={c.id}>
                {c.caseNo} — {c.clientName} ({c.court})
              </option>
            ))}
          </select>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Contract: {activeCase.contractNo} · Legal Date: {activeCase.legalDate || '—'} · Case Date: {activeCase.caseDate || '—'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenDocuments(activeCase.id)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            Documents ({activeCase.documents.length})
          </button>
          <button
            type="button"
            onClick={() => onEditCase(activeCase)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#1E3A5F] text-white hover:bg-[#162d4a] cursor-pointer whitespace-nowrap"
          >
            Edit Case Details
          </button>
        </div>
      </div>

      {/* Visual Litigation Stage Metro Map */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch border-b border-slate-100 dark:border-slate-800">
          <div className="lg:col-span-9 p-6 flex flex-col justify-between gap-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <Scale className="w-5 h-5 text-[#1E3A5F] dark:text-sky-400 shrink-0" />
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 font-mono">
                    {activeCase.caseNo}
                  </h2>
                  <span className="text-slate-400">/</span>
                  <span className="text-base font-medium text-slate-800 dark:text-slate-200">
                    {activeCase.clientName}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  {activeCase.court} ({activeCase.courtLocation || 'Court Location Pending'}) · Mediation Board: {activeCase.mediationBoard} · First Call: {activeCase.firstCallDate || '—'} · Next Date: {activeCase.nextDate || '—'}
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <span
                  className="w-3 h-3 rounded-xs shrink-0"
                  style={{backgroundColor: currentStageColor}}
                />
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Current Stage: {activeCase.stage}
                </span>
              </div>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activeCase.myRemark || 'Click any stage node below to advance or mark this case Settled during court proceedings.'}
            </p>
          </div>
          <div className="lg:col-span-3 min-h-[130px] bg-slate-100 dark:bg-slate-800">
            <img
              src="/src/assets/images/wg_legal_timeline_emblem_1796729511690.jpg"
              alt="Case timeline dossier and gavel illustration"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        <div className="p-6">
          {/* Horizontal Metro Track */}
        <div className="overflow-x-auto pb-2">
          <div className="min-w-[820px] grid grid-cols-9 gap-2 relative">
            {LITIGATION_TRACK.map((node, index) => {
              const nodeOrder = isStageCompletedOrder(node.stage);
              const isCurrent =
                activeCase.stage === node.stage ||
                (activeCase.stage === 'Trial' && node.stage === 'Ex-Parte Trial');
              const isReached = currentOrder >= nodeOrder && activeCase.stage !== 'Closed';
              const nodeColor = isCurrent
                ? currentStageColor
                : isReached
                  ? '#1E3A5F'
                  : '#CBD5E1';

              return (
                <button
                  key={node.stage}
                  type="button"
                  onClick={() => onQuickStageChange(activeCase.id, node.stage)}
                  title={`Click to advance/set stage to ${node.stage}`}
                  className="flex flex-col items-center text-center group cursor-pointer focus:outline-none"
                >
                  <div className="w-full flex items-center justify-center relative mb-2.5">
                    {index > 0 && (
                      <div
                        className="absolute right-1/2 top-1/2 -translate-y-1/2 w-full h-0.5 -z-0"
                        style={{
                          backgroundColor: isReached ? '#1E3A5F' : '#E2E8F0',
                        }}
                      />
                    )}
                    <div
                      className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center text-xs font-mono font-semibold transition-transform group-hover:scale-110 ${
                        isCurrent ? 'ring-4 ring-slate-200 dark:ring-slate-700' : ''
                      }`}
                      style={{
                        backgroundColor: isReached || isCurrent ? nodeColor : '#F1F5F9',
                        color: isReached || isCurrent ? '#FFFFFF' : '#64748B',
                        border: isReached || isCurrent ? 'none' : '1px solid #CBD5E1',
                      }}
                    >
                      {isReached && !isCurrent ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        index + 1
                      )}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-medium ${
                      isCurrent
                        ? 'text-slate-950 dark:text-white font-semibold'
                        : isReached
                          ? 'text-slate-700 dark:text-slate-300'
                          : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {node.stage === 'Ex-Parte Trial' && activeCase.stage === 'Trial'
                      ? 'Trial'
                      : node.label}
                  </span>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                    {node.sub}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        <p className="mt-3 text-[11px] text-slate-400 dark:text-slate-500">
          Tip: Click any stage node above to update the case stage immediately (including marking Settled during the court process).
        </p>
        </div>
      </div>

      {/* Service Steps (GS, Fiscal, Sticky Hand Over) + Address + Vehicle Status */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Service Steps & Address */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#1E3A5F] dark:text-sky-400" />
              Summons Service Steps &amp; Address Verification
            </h3>
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Mode: {activeCase.serviceSteps.addressType}
            </span>
          </div>

          <div className="mb-4 p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
            <div>
              <span className="text-slate-500 dark:text-slate-400">System Address: </span>
              <span className="text-slate-900 dark:text-slate-100 font-medium">
                {activeCase.serviceSteps.systemAddress || 'Not specified'}
              </span>
            </div>
            {activeCase.serviceSteps.addressType === 'Different Address' && (
              <div>
                <span className="text-amber-700 dark:text-amber-400 font-medium">Different Address: </span>
                <span className="text-slate-900 dark:text-slate-100 font-medium">
                  {activeCase.serviceSteps.alternateAddress || 'Pending entry'}
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {title: 'GS (Grama Niladhari)', step: activeCase.serviceSteps.gs},
              {title: 'Fiscal (Piscal)', step: activeCase.serviceSteps.fiscal},
              {title: 'Sticky Hand Over', step: activeCase.serviceSteps.stickyHandOver},
            ].map((item) => {
              const isServed = item.step.status === 'Served';
              const isReturned = item.step.status === 'Returned Unserved';
              return (
                <div
                  key={item.title}
                  className="p-3 rounded-lg border border-slate-200 dark:border-slate-800"
                >
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {item.title}
                  </div>
                  <div
                    className={`mt-1 text-xs font-semibold ${
                      isServed
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : isReturned
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {item.step.status}
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {item.step.date || 'No date'}
                  </div>
                  {item.step.note && (
                    <p className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                      {item.step.note}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Vehicle & Handler Snapshot */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Car className="w-4 h-4 text-[#1E3A5F] dark:text-sky-400" />
              Vehicle Recovery Status
            </h3>
            <div className="mt-3 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {activeCase.vehicleStatus}
                </span>
                <span className="font-mono text-xs font-medium text-slate-600 dark:text-slate-300">
                  {activeCase.vehicleNo || 'No Reg'}
                </span>
              </div>
              {activeCase.vehicleActionDate && (
                <div className="mt-1 text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  Action Date: {activeCase.vehicleActionDate}
                </div>
              )}
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                {activeCase.vehicleNote || 'No yard/recovery remarks'}
              </p>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#1E3A5F] dark:text-sky-400" />
              Case Handle By &amp; File Send To
            </h3>
            <div className="mt-2.5 space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400">Current Handler</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {activeCase.caseHandleBy}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400">File Sent To</span>
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {activeCase.fileSendTo || '—'} ({activeCase.fileSendDate || '—'})
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Chronological Timeline Map & Handler History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Scale className="w-4 h-4 text-[#1E3A5F] dark:text-sky-400" />
              Chronological Case Timeline
            </h3>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {sortedEvents.length} events
            </span>
          </div>

          <div className="relative pl-6 space-y-5 before:content-[''] before:absolute before:left-2 before:top-2 before:bottom-2 before:w-px before:bg-slate-200 dark:before:bg-slate-700">
            {sortedEvents.map((ev) => (
              <div key={ev.id} className="relative">
                <span className="absolute -left-6 top-1 w-4 h-4 rounded-full border-2 border-[#1E3A5F] dark:border-sky-400 bg-white dark:bg-slate-900" />
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {ev.date}
                  </span>
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {ev.title}
                  </span>
                  {ev.actor && (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      · {ev.actor}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {ev.description}
                </p>
              </div>
            ))}
          </div>

          {/* Add Proceeding Minute / Timeline Event */}
          <form
            onSubmit={handleAddMinute}
            className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-2.5"
          >
            <input
              type="date"
              value={newEventDate}
              onChange={(e) => setNewEventDate(e.target.value)}
              className="sm:col-span-3 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
            />
            <input
              type="text"
              value={newEventTitle}
              onChange={(e) => setNewEventTitle(e.target.value)}
              placeholder="New court minute or milestone title..."
              className="sm:col-span-4 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <input
              type="text"
              value={newEventDesc}
              onChange={(e) => setNewEventDesc(e.target.value)}
              placeholder="Proceedings note..."
              className="sm:col-span-3 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <button
              type="submit"
              className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium rounded-lg bg-[#1E3A5F] text-white hover:bg-[#162d4a] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Log
            </button>
          </form>
        </div>

        {/* Handler Transfer Log */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-4">
            <History className="w-4 h-4 text-[#1E3A5F] dark:text-sky-400" />
            Case Handler Transfer Log
          </h3>
          {activeCase.handlerHistory.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No handler transfers recorded yet. Use &ldquo;Switch&rdquo; in the Register whenever the case handle person changes.
            </div>
          ) : (
            <div className="space-y-3">
              {activeCase.handlerHistory.map((h) => (
                <div
                  key={h.id}
                  className="p-3 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 text-xs"
                >
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> {h.changedAt}
                    </span>
                    <Clock className="w-3 h-3" />
                  </div>
                  <div className="mt-1.5 font-medium text-slate-900 dark:text-slate-100">
                    {h.fromPerson} → {h.toPerson}
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-400">{h.reason}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
