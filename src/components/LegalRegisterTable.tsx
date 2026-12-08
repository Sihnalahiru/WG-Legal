import React, {useMemo, useState} from 'react';
import {
  Check,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Gavel,
  History,
  Plus,
  Search,
  UserPlus,
  X,
} from 'lucide-react';
import {CASE_STAGES} from '../data/seedCases';
import type {
  CaseStage,
  CourtType,
  LegalCase,
  VehicleTrackingStatus,
} from '../types/legal';
import {exportLegalRegisterExcel} from '../utils/reportsExport';
import {exportCasesToCSV, getLocalTodayIso} from '../utils/storage';

interface LegalRegisterTableProps {
  cases: LegalCase[];
  handlers: string[];
  statusColors: Record<CaseStage, string>;
  stageFilter: CaseStage | 'All';
  courtFilter: CourtType | 'All';
  handlerFilter: string | 'All';
  onStageFilterChange: (stage: CaseStage | 'All') => void;
  onCourtFilterChange: (court: CourtType | 'All') => void;
  onHandlerFilterChange: (handler: string | 'All') => void;
  onOpenNewCase: () => void;
  onEditCase: (legalCase: LegalCase) => void;
  onOpenTimeline: (caseId: string) => void;
  onOpenDocuments: (caseId: string) => void;
  onQuickHandlerChange: (caseId: string, newHandler: string, reason: string) => void;
  onQuickStageChange: (caseId: string, newStage: CaseStage) => void;
  onQuickVehicleChange: (caseId: string, newStatus: VehicleTrackingStatus) => void;
  onQuickNextDateChange: (caseId: string, newNextDate: string) => void;
}

const VEHICLE_OPTIONS: VehicleTrackingStatus[] = [
  'In Client Possession',
  'Voluntary Hand Over',
  'Seized',
  'Released / Auctioned',
  'Not Applicable',
];

export const LegalRegisterTable: React.FC<LegalRegisterTableProps> = ({
  cases,
  handlers,
  statusColors,
  stageFilter,
  courtFilter,
  handlerFilter,
  onStageFilterChange,
  onCourtFilterChange,
  onHandlerFilterChange,
  onOpenNewCase,
  onEditCase,
  onOpenTimeline,
  onOpenDocuments,
  onQuickHandlerChange,
  onQuickStageChange,
  onQuickVehicleChange,
  onQuickNextDateChange,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [mediationFilter, setMediationFilter] = useState<'All' | 'Yes' | 'No'>('All');
  const [reassigningCaseId, setReassigningCaseId] = useState<string | null>(null);
  const [customHandlerInput, setCustomHandlerInput] = useState('');
  const [selectedHandlerInput, setSelectedHandlerInput] = useState('');
  const [transferReason, setTransferReason] = useState('');

  const filteredCases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cases.filter((c) => {
      if (stageFilter !== 'All' && c.stage !== stageFilter) return false;
      if (courtFilter !== 'All' && c.court !== courtFilter) return false;
      if (handlerFilter !== 'All' && c.caseHandleBy !== handlerFilter) return false;
      if (mediationFilter !== 'All' && c.mediationBoard !== mediationFilter) return false;
      if (!q) return true;
      return (
        c.caseNo.toLowerCase().includes(q) ||
        c.contractNo.toLowerCase().includes(q) ||
        c.clientName.toLowerCase().includes(q) ||
        c.fileSendTo.toLowerCase().includes(q) ||
        c.caseHandleBy.toLowerCase().includes(q) ||
        c.vehicleNo.toLowerCase().includes(q) ||
        c.myRemark.toLowerCase().includes(q)
      );
    });
  }, [cases, searchQuery, stageFilter, courtFilter, handlerFilter, mediationFilter]);

  const handleExportCSV = () => {
    const csv = exportCasesToCSV(filteredCases);
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `legal-register-${getLocalTodayIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openQuickReassign = (c: LegalCase) => {
    setReassigningCaseId(c.id);
    setSelectedHandlerInput(c.caseHandleBy);
    setCustomHandlerInput('');
    setTransferReason('');
  };

  const commitQuickReassign = (caseId: string) => {
    const finalName = customHandlerInput.trim() || selectedHandlerInput.trim();
    if (!finalName) return;
    onQuickHandlerChange(
      caseId,
      finalName,
      transferReason.trim() || 'Quick reassignment from Legal Register'
    );
    setReassigningCaseId(null);
  };

  const getDateUrgencyClass = (nextDate: string, stage: CaseStage) => {
    if (!nextDate || stage === 'Settled' || stage === 'Closed') {
      return 'text-slate-600 dark:text-slate-400';
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const d = new Date(`${nextDate}T00:00:00`);
    const diff = Math.round((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diff < 0) return 'text-red-700 dark:text-red-400 font-semibold';
    if (diff <= 3) return 'text-amber-700 dark:text-amber-400 font-semibold';
    return 'text-slate-800 dark:text-slate-200';
  };

  return (
    <div className="space-y-4">
      {/* Filter & Actions Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Case No (DSC/1282/26), Contract, Client, Vehicle..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by Court"
              value={courtFilter}
              onChange={(e) => onCourtFilterChange(e.target.value as CourtType | 'All')}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200"
            >
              <option value="All">All Courts</option>
              <option value="DC">DC (District Court)</option>
              <option value="MC">MC (Magistrate Court)</option>
              <option value="Small Claim Court">Small Claim Court</option>
            </select>

            <select
              aria-label="Filter by Case Stage"
              value={stageFilter}
              onChange={(e) => onStageFilterChange(e.target.value as CaseStage | 'All')}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200"
            >
              <option value="All">All Stages</option>
              {CASE_STAGES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by Case Handle By"
              value={handlerFilter}
              onChange={(e) => onHandlerFilterChange(e.target.value)}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200"
            >
              <option value="All">All Handlers</option>
              {handlers.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by Mediation Board"
              value={mediationFilter}
              onChange={(e) => setMediationFilter(e.target.value as 'All' | 'Yes' | 'No')}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200"
            >
              <option value="All">Mediation: All</option>
              <option value="Yes">Mediation: Yes</option>
              <option value="No">Mediation: No</option>
            </select>

            {(stageFilter !== 'All' ||
              courtFilter !== 'All' ||
              handlerFilter !== 'All' ||
              mediationFilter !== 'All' ||
              searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  onStageFilterChange('All');
                  onCourtFilterChange('All');
                  onHandlerFilterChange('All');
                  setMediationFilter('All');
                  setSearchQuery('');
                }}
                className="px-2.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline cursor-pointer whitespace-nowrap"
              >
                Clear
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                exportLegalRegisterExcel(filteredCases, statusColors, 'Filtered Legal Register')
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#1E3A5F] text-white hover:bg-[#162d4a] cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Export Excel
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
          </div>
        </div>
      </div>

      {/* Spreadsheet-style Register Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {filteredCases.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No matching legal register entries found.
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Adjust your search filters or log a new legal case file.
            </p>
            <button
              type="button"
              onClick={onOpenNewCase}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-4 py-2 text-xs font-medium text-white hover:bg-[#162d4a] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Legal Case
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1260px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/60 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  <th className="py-3 px-3 w-12">No</th>
                  <th className="py-3 px-3">Contract &amp; Client</th>
                  <th className="py-3 px-3">File Send Date / To</th>
                  <th className="py-3 px-3">Case Handle By</th>
                  <th className="py-3 px-3">Case No &amp; Dates</th>
                  <th className="py-3 px-3">Court &amp; Mediation</th>
                  <th className="py-3 px-3">Next Date</th>
                  <th className="py-3 px-3">Case Stage</th>
                  <th className="py-3 px-3">Service &amp; Address</th>
                  <th className="py-3 px-3">Vehicle Tracking</th>
                  <th className="py-3 px-3">My Remark &amp; Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {filteredCases.map((c) => {
                  const stageColor = statusColors[c.stage] || '#475569';
                  const isReassigning = reassigningCaseId === c.id;
                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors align-top"
                    >
                      {/* No */}
                      <td className="py-3 px-3 font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {c.no}
                      </td>

                      {/* Contract No & Client Name */}
                      <td className="py-3 px-3">
                        <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                          {c.contractNo}
                        </div>
                        <div className="mt-0.5 font-medium text-slate-800 dark:text-slate-200">
                          {c.clientName}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          Legal: {c.legalDate || '—'}
                        </div>
                      </td>

                      {/* File Send Date & File Send To */}
                      <td className="py-3 px-3">
                        <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {c.fileSendDate || '—'}
                        </div>
                        <div className="mt-0.5 font-medium text-slate-800 dark:text-slate-200 max-w-[165px]">
                          {c.fileSendTo || 'Not sent'}
                        </div>
                      </td>

                      {/* Case Handle By (with 1-click easy update) */}
                      <td className="py-3 px-3 min-w-[200px]">
                        {isReassigning ? (
                          <div className="space-y-1.5 p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 shadow-sm">
                            <select
                              value={selectedHandlerInput}
                              onChange={(e) => {
                                setSelectedHandlerInput(e.target.value);
                                setCustomHandlerInput('');
                              }}
                              className="w-full px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                            >
                              {Array.from(new Set([c.caseHandleBy, ...handlers].filter(Boolean))).map((h) => (
                                <option key={h} value={h}>
                                  {h}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={customHandlerInput}
                              onChange={(e) => setCustomHandlerInput(e.target.value)}
                              placeholder="Or type new person name..."
                              className="w-full px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                            />
                            <input
                              type="text"
                              value={transferReason}
                              onChange={(e) => setTransferReason(e.target.value)}
                              placeholder="Transfer note (optional)"
                              className="w-full px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                            />
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => commitQuickReassign(c.id)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#1E3A5F] text-white text-[11px] font-medium cursor-pointer"
                              >
                                <Check className="w-3 h-3" /> Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setReassigningCaseId(null)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-[11px] cursor-pointer"
                              >
                                <X className="w-3 h-3" /> Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-slate-900 dark:text-slate-100">
                                {c.caseHandleBy}
                              </span>
                              <button
                                type="button"
                                onClick={() => openQuickReassign(c)}
                                title="Change Case Handle Person"
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                              >
                                <UserPlus className="w-3 h-3" />
                                Switch
                              </button>
                            </div>
                            {c.handlerHistory.length > 0 && (
                              <div className="mt-1 flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                                <History className="w-3 h-3 shrink-0" />
                                <span>{c.handlerHistory.length} transfer(s)</span>
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Case No & Case Date / First Call */}
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => onOpenTimeline(c.id)}
                          className="font-mono font-semibold text-[#1E3A5F] dark:text-sky-400 hover:underline cursor-pointer text-left"
                        >
                          {c.caseNo}
                        </button>
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          Case: {c.caseDate || '—'}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          1st Call: {c.firstCallDate || '—'}
                        </div>
                      </td>

                      {/* Court & Mediation Board */}
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {c.court}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 max-w-[140px] truncate">
                          {c.courtLocation || '—'}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                          Mediation: <span className="font-semibold">{c.mediationBoard}</span>
                        </div>
                      </td>

                      {/* Next Date (inline editable date input) */}
                      <td className="py-3 px-3 bg-amber-50/40 dark:bg-amber-950/10">
                        <input
                          type="date"
                          aria-label={`Next date for ${c.caseNo}`}
                          value={c.nextDate}
                          onChange={(e) => onQuickNextDateChange(c.id, e.target.value)}
                          className={`font-mono text-xs bg-transparent border border-transparent hover:border-slate-300 dark:hover:border-slate-700 focus:border-[#1E3A5F] rounded px-1.5 py-1 tabular-nums focus:outline-none ${getDateUrgencyClass(
                            c.nextDate,
                            c.stage
                          )}`}
                        />
                      </td>

                      {/* Case Stage (with custom color marker + 1-click stage update including Settled) */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{backgroundColor: stageColor}}
                          />
                          <select
                            aria-label={`Stage for ${c.caseNo}`}
                            value={c.stage}
                            onChange={(e) => onQuickStageChange(c.id, e.target.value as CaseStage)}
                            className="text-xs font-medium bg-transparent border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#1E3A5F] cursor-pointer"
                          >
                            {CASE_STAGES.map((stage) => (
                              <option key={stage} value={stage}>
                                {stage}
                              </option>
                            ))}
                          </select>
                        </div>
                        {c.stage === 'Settled' && c.settledDate && (
                          <div className="mt-1 text-[11px] text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                            Settled {c.settledDate}
                          </div>
                        )}
                      </td>

                      {/* Service Steps & Address Type */}
                      <td className="py-3 px-3">
                        <div className="text-[11px] text-slate-700 dark:text-slate-300 space-y-0.5">
                          <div>
                            GS: <span className="font-medium">{c.serviceSteps.gs.status}</span>
                          </div>
                          <div>
                            Fiscal: <span className="font-medium">{c.serviceSteps.fiscal.status}</span>
                          </div>
                          <div>
                            Sticky: <span className="font-medium">{c.serviceSteps.stickyHandOver.status}</span>
                          </div>
                          <div className="pt-0.5 text-slate-500 dark:text-slate-400">
                            Addr: {c.serviceSteps.addressType}
                          </div>
                        </div>
                      </td>

                      {/* Vehicle Status (1-click inline selector) */}
                      <td className="py-3 px-3">
                        <select
                          aria-label={`Vehicle status for ${c.caseNo}`}
                          value={c.vehicleStatus}
                          onChange={(e) =>
                            onQuickVehicleChange(c.id, e.target.value as VehicleTrackingStatus)
                          }
                          className="text-xs bg-transparent border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1 text-slate-800 dark:text-slate-200 cursor-pointer"
                        >
                          {VEHICLE_OPTIONS.map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                        {c.vehicleNo && (
                          <div className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {c.vehicleNo}
                          </div>
                        )}
                      </td>

                      {/* My Remark & Actions */}
                      <td className="py-3 px-3 min-w-[200px]">
                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 max-w-[220px]">
                          {c.myRemark || '—'}
                        </p>
                        <div className="mt-2 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenTimeline(c.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                          >
                            <Gavel className="w-3 h-3" />
                            Timeline
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenDocuments(c.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                          >
                            <FileText className="w-3 h-3" />
                            Docs ({c.documents.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditCase(c)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                          >
                            <Edit3 className="w-3 h-3" />
                            Edit
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
