import React, {useMemo, useRef, useState} from 'react';
import {
  FileCode2,
  FileSpreadsheet,
  ImageDown,
  Printer,
  Scale,
} from 'lucide-react';
import {CASE_STAGES} from '../data/seedCases';
import type {CaseStage, CourtType, LegalCase} from '../types/legal';
import {
  computeReportAnalytics,
  exportChartSvgToPng,
  exportLegalRegisterExcel,
  exportVisualHtmlReport,
} from '../utils/reportsExport';
import {getLocalTodayIso} from '../utils/storage';

interface ReportsExportStudioProps {
  cases: LegalCase[];
  handlers: string[];
  statusColors: Record<CaseStage, string>;
}

export const ReportsExportStudio: React.FC<ReportsExportStudioProps> = ({
  cases,
  handlers,
  statusColors,
}) => {
  const [courtFilter, setCourtFilter] = useState<CourtType | 'All'>('All');
  const [stageFilter, setStageFilter] = useState<CaseStage | 'All'>('All');
  const [handlerFilter, setHandlerFilter] = useState<string | 'All'>('All');

  const stageChartRef = useRef<SVGSVGElement | null>(null);
  const courtChartRef = useRef<SVGSVGElement | null>(null);
  const handlerChartRef = useRef<SVGSVGElement | null>(null);
  const vehicleChartRef = useRef<SVGSVGElement | null>(null);

  const filteredCases = useMemo(() => {
    return cases.filter((c) => {
      if (courtFilter !== 'All' && c.court !== courtFilter) return false;
      if (stageFilter !== 'All' && c.stage !== stageFilter) return false;
      if (handlerFilter !== 'All' && c.caseHandleBy !== handlerFilter) return false;
      return true;
    });
  }, [cases, courtFilter, stageFilter, handlerFilter]);

  const scopeLabel = useMemo(() => {
    const parts: string[] = [];
    if (courtFilter !== 'All') parts.push(`Court: ${courtFilter}`);
    if (stageFilter !== 'All') parts.push(`Stage: ${stageFilter}`);
    if (handlerFilter !== 'All') parts.push(`Handler: ${handlerFilter}`);
    return parts.length > 0 ? parts.join(' · ') : 'All Portfolio Cases';
  }, [courtFilter, stageFilter, handlerFilter]);

  const analytics = useMemo(
    () => computeReportAnalytics(filteredCases, statusColors),
    [filteredCases, statusColors]
  );

  const maxStageCount = Math.max(1, ...analytics.stageRows.map((s) => s.count));
  const maxHandlerCount = Math.max(1, ...analytics.handlerRows.map((h) => h.total));
  const maxVehicleCount = Math.max(1, ...analytics.vehicleRows.map((v) => v.count));

  const courtColors: Record<CourtType, string> = {
    DC: '#1E3A5F',
    MC: '#0284C7',
    'Small Claim Court': '#0F766E',
  };

  const todayStr = getLocalTodayIso();

  return (
    <div className="space-y-6">
      {/* Editorial Studio Header + Export Actions (Hidden on Print) */}
      <div className="print:hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-8 p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#1E3A5F] dark:text-sky-400">
              <Scale className="w-4 h-4" />
              <span>WG Legal Register · Executive Analytics &amp; Export Studio</span>
            </div>
            <h2 className="mt-2 text-xl font-semibold text-slate-900 dark:text-slate-100 text-balance">
              Excel Workbooks, Visual Chart Reports &amp; Printable Dossiers
            </h2>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 max-w-2xl leading-relaxed">
              Generate multi-sheet Excel reports with live portfolio totals, export individual high-resolution chart PNGs for presentations, or print an executive PDF summary.
            </p>
          </div>

          {/* Scope Filters */}
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Report Court Scope"
              value={courtFilter}
              onChange={(e) => setCourtFilter(e.target.value as CourtType | 'All')}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200"
            >
              <option value="All">All Courts</option>
              <option value="DC">DC</option>
              <option value="MC">MC</option>
              <option value="Small Claim Court">Small Claim Court</option>
            </select>

            <select
              aria-label="Report Stage Scope"
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value as CaseStage | 'All')}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200"
            >
              <option value="All">All Stages</option>
              {CASE_STAGES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              aria-label="Report Handler Scope"
              value={handlerFilter}
              onChange={(e) => setHandlerFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200"
            >
              <option value="All">All Handlers</option>
              {handlers.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
          </div>

          {/* Primary Export Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => exportLegalRegisterExcel(filteredCases, statusColors, scopeLabel)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-xs font-medium hover:bg-[#162d4a] transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Export Excel (.xlsx) with Totals
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              Print / Save PDF Report
            </button>

            <button
              type="button"
              onClick={() => exportVisualHtmlReport(filteredCases, statusColors, scopeLabel)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileCode2 className="w-4 h-4" />
              Download Chart Report (.html)
            </button>
          </div>
        </div>

        {/* Illustration Frame */}
        <div className="lg:col-span-4 relative min-h-[200px] bg-slate-100 dark:bg-slate-800">
          <img
            src="/src/assets/images/wg_legal_reports_vault_1796729510994.jpg"
            alt="WG Legal Register reports and legal archives"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Printable & On-Screen Executive Report Sheet */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-8 print:border-0 print:p-0">
        {/* Report Title Banner */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b-2 border-[#1E3A5F] dark:border-sky-500">
          <div>
            <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
              WG Legal Register · Official Portfolio Summary
            </div>
            <h3 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
              Litigation, Recovery &amp; Court Schedule Report
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Scope: {scopeLabel}
            </p>
          </div>
          <div className="text-right font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            <div>Report Date: {todayStr}</div>
            <div className="font-semibold text-slate-900 dark:text-slate-100">
              Total Cases: {analytics.total}
            </div>
          </div>
        </div>

        {/* Accurate Totals Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">Active Litigation</div>
            <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {analytics.activeCount}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
              {analytics.upcoming7Count} due in 7 days · {analytics.overdueCount} overdue
            </div>
          </div>

          <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">Settled Cases</div>
            <div className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {analytics.settledCount}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
              {analytics.settlementRate}% settlement rate
            </div>
          </div>

          <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">Writ &amp; Execution</div>
            <div className="mt-1 text-2xl font-bold text-red-700 dark:text-red-400 tabular-nums">
              {analytics.writCount}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
              Writ requested or active writ
            </div>
          </div>

          <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">Vehicles Seized / Handover</div>
            <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {analytics.seizedCount + analytics.handOverCount}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
              {analytics.seizedCount} seized · {analytics.handOverCount} hand over
            </div>
          </div>
        </div>

        {/* 4 Exportable SVG Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Chart 1: Case Stage Pipeline */}
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  01. Litigation Stage Breakdown
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Count &amp; percentage share across stages
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  exportChartSvgToPng(
                    stageChartRef.current,
                    `WG-Legal-Stage-Chart-${todayStr}.png`,
                    'Litigation Stage Breakdown'
                  )
                }
                className="print:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ImageDown className="w-3.5 h-3.5" />
                PNG
              </button>
            </div>
            <div className="overflow-x-auto">
              <svg
                ref={stageChartRef}
                viewBox={`0 0 520 ${analytics.stageRows.length * 28 + 10}`}
                className="w-full h-auto"
              >
                {analytics.stageRows.map((row, i) => {
                  const y = i * 28 + 6;
                  const barW = Math.round((row.count / maxStageCount) * 260);
                  return (
                    <g key={row.stage}>
                      <text
                        x="0"
                        y={y + 13}
                        fontSize="11"
                        fill="currentColor"
                        className="text-slate-700 dark:text-slate-300"
                      >
                        {row.stage}
                      </text>
                      <rect
                        x="130"
                        y={y}
                        width="260"
                        height="16"
                        rx="3"
                        fill="currentColor"
                        className="text-slate-100 dark:text-slate-800"
                      />
                      <rect
                        x="130"
                        y={y}
                        width={barW}
                        height="16"
                        rx="3"
                        fill={row.color}
                      />
                      <text
                        x="402"
                        y={y + 13}
                        fontSize="11"
                        fontWeight="600"
                        fontFamily="monospace"
                        fill="currentColor"
                        className="text-slate-900 dark:text-slate-100"
                      >
                        {row.count} ({row.pct}%)
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Chart 2: Court Jurisdiction & Mediation */}
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  02. Court Jurisdiction &amp; Service Progress
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  DC, MC, Small Claim Court &amp; Summons Completion
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  exportChartSvgToPng(
                    courtChartRef.current,
                    `WG-Legal-Court-Chart-${todayStr}.png`,
                    'Court Jurisdiction & Service'
                  )
                }
                className="print:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ImageDown className="w-3.5 h-3.5" />
                PNG
              </button>
            </div>
            <svg ref={courtChartRef} viewBox="0 0 520 210" className="w-full h-auto">
              {analytics.courtRows.map((c, i) => {
                const y = i * 36 + 8;
                const w = analytics.total > 0 ? Math.round((c.total / analytics.total) * 240) : 0;
                return (
                  <g key={c.court}>
                    <text
                      x="0"
                      y={y + 15}
                      fontSize="11"
                      fontWeight="600"
                      fill="currentColor"
                      className="text-slate-800 dark:text-slate-200"
                    >
                      {c.court}
                    </text>
                    <rect
                      x="140"
                      y={y}
                      width="240"
                      height="20"
                      rx="3"
                      fill="currentColor"
                      className="text-slate-100 dark:text-slate-800"
                    />
                    <rect x="140" y={y} width={w} height="20" rx="3" fill={courtColors[c.court]} />
                    <text
                      x="392"
                      y={y + 15}
                      fontSize="11"
                      fontWeight="600"
                      fontFamily="monospace"
                      fill="currentColor"
                      className="text-slate-900 dark:text-slate-100"
                    >
                      {c.total} ({c.pct}%)
                    </text>
                  </g>
                );
              })}

              {/* Service Completion Bars */}
              <line x1="0" y1="126" x2="520" y2="126" stroke="#E2E8F0" strokeWidth="1" />
              {[
                {label: 'GS Served', val: analytics.serviceSummary.gsServed, color: '#15803D'},
                {label: 'Fiscal Served', val: analytics.serviceSummary.fiscalServed, color: '#0284C7'},
                {label: 'Sticky Hand Over', val: analytics.serviceSummary.stickyServed, color: '#D97706'},
              ].map((s, idx) => {
                const y = 138 + idx * 24;
                const w = analytics.total > 0 ? Math.round((s.val / analytics.total) * 240) : 0;
                return (
                  <g key={s.label}>
                    <text
                      x="0"
                      y={y + 12}
                      fontSize="11"
                      fill="currentColor"
                      className="text-slate-600 dark:text-slate-400"
                    >
                      {s.label}
                    </text>
                    <rect
                      x="140"
                      y={y}
                      width="240"
                      height="14"
                      rx="3"
                      fill="currentColor"
                      className="text-slate-100 dark:text-slate-800"
                    />
                    <rect x="140" y={y} width={w} height="14" rx="3" fill={s.color} />
                    <text
                      x="392"
                      y={y + 12}
                      fontSize="11"
                      fontFamily="monospace"
                      fill="currentColor"
                      className="text-slate-800 dark:text-slate-200"
                    >
                      {s.val}/{analytics.total}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Chart 3: Counsel Workload */}
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  03. Case Handle Person Workload
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Active (Navy) vs Settled (Green) per counsel
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  exportChartSvgToPng(
                    handlerChartRef.current,
                    `WG-Legal-Handlers-Chart-${todayStr}.png`,
                    'Case Handle Person Workload'
                  )
                }
                className="print:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ImageDown className="w-3.5 h-3.5" />
                PNG
              </button>
            </div>
            {analytics.handlerRows.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                No cases match the selected report filters.
              </div>
            ) : (
              <svg
                ref={handlerChartRef}
                viewBox={`0 0 520 ${Math.max(1, analytics.handlerRows.length) * 32 + 16}`}
                className="w-full h-auto"
              >
                {analytics.handlerRows.map((h, i) => {
                  const y = i * 32 + 8;
                  const activeW = Math.round((h.active / maxHandlerCount) * 230);
                  const settledW = Math.round((h.settled / maxHandlerCount) * 230);
                  return (
                    <g key={h.handler}>
                      <text
                        x="0"
                        y={y + 14}
                        fontSize="11"
                        fill="currentColor"
                        className="text-slate-700 dark:text-slate-300"
                      >
                        {h.handler.slice(0, 22)}
                      </text>
                      <rect
                        x="165"
                        y={y}
                        width="230"
                        height="18"
                        rx="3"
                        fill="currentColor"
                        className="text-slate-100 dark:text-slate-800"
                      />
                      <rect x="165" y={y} width={activeW} height="18" rx="3" fill="#1E3A5F" />
                      <rect
                        x={165 + activeW}
                        y={y}
                        width={settledW}
                        height="18"
                        rx="3"
                        fill="#15803D"
                      />
                      <text
                        x="406"
                        y={y + 14}
                        fontSize="11"
                        fontWeight="600"
                        fontFamily="monospace"
                        fill="currentColor"
                        className="text-slate-900 dark:text-slate-100"
                      >
                        {h.total} ({h.active} act)
                      </text>
                    </g>
                  );
                })}
              </svg>
            )}
          </div>

          {/* Chart 4: Vehicle Handover & Seizure Distribution */}
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  04. Vehicle Recovery &amp; Seizure Summary
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Client possession, voluntary hand over &amp; seizures
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  exportChartSvgToPng(
                    vehicleChartRef.current,
                    `WG-Legal-Vehicle-Chart-${todayStr}.png`,
                    'Vehicle Recovery Summary'
                  )
                }
                className="print:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ImageDown className="w-3.5 h-3.5" />
                PNG
              </button>
            </div>
            <svg
              ref={vehicleChartRef}
              viewBox={`0 0 520 ${analytics.vehicleRows.length * 32 + 12}`}
              className="w-full h-auto"
            >
              {analytics.vehicleRows.map((v, i) => {
                const y = i * 32 + 6;
                const barW = Math.round((v.count / maxVehicleCount) * 240);
                const fill =
                  v.status === 'Seized'
                    ? '#DC2626'
                    : v.status === 'Voluntary Hand Over'
                      ? '#D97706'
                      : v.status === 'Released / Auctioned'
                        ? '#15803D'
                        : '#1E3A5F';
                return (
                  <g key={v.status}>
                    <text
                      x="0"
                      y={y + 14}
                      fontSize="11"
                      fill="currentColor"
                      className="text-slate-700 dark:text-slate-300"
                    >
                      {v.status}
                    </text>
                    <rect
                      x="165"
                      y={y}
                      width="240"
                      height="18"
                      rx="3"
                      fill="currentColor"
                      className="text-slate-100 dark:text-slate-800"
                    />
                    <rect x="165" y={y} width={barW} height="18" rx="3" fill={fill} />
                    <text
                      x="418"
                      y={y + 14}
                      fontSize="11"
                      fontWeight="600"
                      fontFamily="monospace"
                      fill="currentColor"
                      className="text-slate-900 dark:text-slate-100"
                    >
                      {v.count}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Printable Portfolio Totals & Register Table */}
        <div>
          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Detailed Register Appendix ({filteredCases.length} Cases)
          </h4>
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                  <th className="py-2.5 px-3">No</th>
                  <th className="py-2.5 px-3">Case No</th>
                  <th className="py-2.5 px-3">Contract</th>
                  <th className="py-2.5 px-3">Client Name</th>
                  <th className="py-2.5 px-3">Court</th>
                  <th className="py-2.5 px-3">Handle By</th>
                  <th className="py-2.5 px-3">Next Date</th>
                  <th className="py-2.5 px-3">Stage</th>
                  <th className="py-2.5 px-3">Vehicle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredCases.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2 px-3 font-mono tabular-nums">{c.no}</td>
                    <td className="py-2 px-3 font-mono font-semibold text-[#1E3A5F] dark:text-sky-400">
                      {c.caseNo}
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums">{c.contractNo}</td>
                    <td className="py-2 px-3">{c.clientName}</td>
                    <td className="py-2 px-3">{c.court}</td>
                    <td className="py-2 px-3">{c.caseHandleBy}</td>
                    <td className="py-2 px-3 font-mono tabular-nums">{c.nextDate || '—'}</td>
                    <td className="py-2 px-3">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-xs shrink-0"
                          style={{backgroundColor: statusColors[c.stage]}}
                        />
                        {c.stage}
                      </span>
                    </td>
                    <td className="py-2 px-3">
                      {c.vehicleStatus} {c.vehicleNo ? `(${c.vehicleNo})` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 font-semibold text-slate-900 dark:text-slate-100">
                  <td colSpan={4} className="py-2.5 px-3 font-mono tabular-nums">
                    TOTAL: {analytics.total} CASES
                  </td>
                  <td colSpan={2} className="py-2.5 px-3 font-mono tabular-nums">
                    Active: {analytics.activeCount} · Settled: {analytics.settledCount}
                  </td>
                  <td colSpan={3} className="py-2.5 px-3 font-mono tabular-nums">
                    Seized: {analytics.seizedCount} · Hand Over: {analytics.handOverCount}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
