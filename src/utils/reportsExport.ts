import * as XLSX from 'xlsx';
import {CASE_STAGES} from '../data/seedCases';
import type {CaseStage, CourtType, LegalCase, VehicleTrackingStatus} from '../types/legal';
import {getLocalTodayIso} from './storage';

export function computeReportAnalytics(cases: LegalCase[], statusColors: Record<CaseStage, string>) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const total = cases.length;
  const activeCases = cases.filter((c) => c.stage !== 'Settled' && c.stage !== 'Closed');
  const settledCases = cases.filter((c) => c.stage === 'Settled');
  const writCases = cases.filter((c) => c.stage === 'Writ Requested' || c.stage === 'Writ Stage');

  const overdueCases = activeCases.filter((c) => {
    if (!c.nextDate) return false;
    const d = new Date(`${c.nextDate}T00:00:00`);
    return !Number.isNaN(d.getTime()) && d.getTime() < today.getTime();
  });

  const upcoming7Days = activeCases.filter((c) => {
    if (!c.nextDate) return false;
    const d = new Date(`${c.nextDate}T00:00:00`);
    if (Number.isNaN(d.getTime())) return false;
    const diff = Math.round((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    return diff >= 0 && diff <= 7;
  });

  const stageRows = CASE_STAGES.map((stage) => {
    const count = cases.filter((c) => c.stage === stage).length;
    const pct = total > 0 ? Math.round((count / total) * 1000) / 10 : 0;
    return {stage, count, pct, color: statusColors[stage] || '#475569'};
  });

  const courts: CourtType[] = ['DC', 'MC', 'Small Claim Court'];
  const courtRows = courts.map((court) => {
    const matching = cases.filter((c) => c.court === court);
    const active = matching.filter((c) => c.stage !== 'Settled' && c.stage !== 'Closed').length;
    const settled = matching.filter((c) => c.stage === 'Settled').length;
    const pct = total > 0 ? Math.round((matching.length / total) * 1000) / 10 : 0;
    return {court, total: matching.length, active, settled, pct};
  });

  const handlerMap = new Map<string, {active: number; settled: number; total: number}>();
  for (const c of cases) {
    const key = c.caseHandleBy || 'Unassigned';
    const cur = handlerMap.get(key) || {active: 0, settled: 0, total: 0};
    cur.total += 1;
    if (c.stage === 'Settled') cur.settled += 1;
    else if (c.stage !== 'Closed') cur.active += 1;
    handlerMap.set(key, cur);
  }
  const handlerRows = Array.from(handlerMap.entries())
    .map(([handler, stats]) => ({handler, ...stats}))
    .sort((a, b) => b.total - a.total);

  const vehicleStatuses: VehicleTrackingStatus[] = [
    'In Client Possession',
    'Voluntary Hand Over',
    'Seized',
    'Released / Auctioned',
    'Not Applicable',
  ];
  const vehicleRows = vehicleStatuses.map((status) => ({
    status,
    count: cases.filter((c) => c.vehicleStatus === status).length,
  }));

  const serviceSummary = {
    gsServed: cases.filter((c) => c.serviceSteps.gs.status === 'Served').length,
    fiscalServed: cases.filter((c) => c.serviceSteps.fiscal.status === 'Served').length,
    stickyServed: cases.filter((c) => c.serviceSteps.stickyHandOver.status === 'Served').length,
    differentAddress: cases.filter((c) => c.serviceSteps.addressType === 'Different Address').length,
    mediationYes: cases.filter((c) => c.mediationBoard === 'Yes').length,
  };

  return {
    total,
    activeCount: activeCases.length,
    settledCount: settledCases.length,
    settlementRate: total > 0 ? Math.round((settledCases.length / total) * 1000) / 10 : 0,
    writCount: writCases.length,
    overdueCount: overdueCases.length,
    upcoming7Count: upcoming7Days.length,
    seizedCount: cases.filter((c) => c.vehicleStatus === 'Seized').length,
    handOverCount: cases.filter((c) => c.vehicleStatus === 'Voluntary Hand Over').length,
    stageRows,
    courtRows,
    handlerRows,
    vehicleRows,
    serviceSummary,
  };
}

function fitColumnWidths(rows: Array<Array<string | number>>) {
  if (rows.length === 0) return [];
  const colCount = Math.max(...rows.map((r) => r.length));
  const widths: Array<{wch: number}> = [];
  for (let c = 0; c < colCount; c++) {
    let maxLen = 10;
    for (const r of rows) {
      const val = r[c] !== undefined && r[c] !== null ? String(r[c]) : '';
      maxLen = Math.max(maxLen, Math.min(44, val.length + 3));
    }
    widths.push({wch: maxLen});
  }
  return widths;
}

export function exportLegalRegisterExcel(
  cases: LegalCase[],
  statusColors: Record<CaseStage, string>,
  scopeLabel: string
): void {
  const analytics = computeReportAnalytics(cases, statusColors);
  const wb = XLSX.utils.book_new();
  const todayStr = getLocalTodayIso();

  // Sheet 1: Executive Summary & Totals
  const summaryRows: Array<Array<string | number>> = [
    ['WG Legal Register — Executive Litigation & Recovery Report'],
    ['Generated Date', todayStr, 'Report Scope', scopeLabel],
    [],
    ['PORTFOLIO TOTALS', 'Count', 'Notes'],
    ['Total Cases in Scope', analytics.total, '100% of filtered docket'],
    ['Active Litigation Cases', analytics.activeCount, 'Excluding Settled & Closed'],
    ['Settled During Court Process', analytics.settledCount, `${analytics.settlementRate}% settlement rate`],
    ['Writ Requested / Writ Stage', analytics.writCount, 'Execution stage files'],
    ['Hearings Due (Next 7 Days)', analytics.upcoming7Count, `${analytics.overdueCount} overdue`],
    ['Vehicles Seized', analytics.seizedCount, 'Secured in yard'],
    ['Vehicles Voluntary Hand Over', analytics.handOverCount, 'Surrendered by client'],
    ['Mediation Board Referred (Yes)', analytics.serviceSummary.mediationYes, 'Mediation cases'],
    [],
    ['STAGE BREAKDOWN', 'Case Count', '% Share'],
    ...analytics.stageRows.map((s) => [s.stage, s.count, `${s.pct}%`]),
    ['TOTAL', analytics.total, '100%'],
    [],
    ['COURT JURISDICTION BREAKDOWN', 'Active', 'Settled', 'Total', '% Share'],
    ...analytics.courtRows.map((c) => [c.court, c.active, c.settled, c.total, `${c.pct}%`]),
    ['TOTAL', analytics.activeCount, analytics.settledCount, analytics.total, '100%'],
    [],
    ['CASE HANDLE PERSON WORKLOAD', 'Active', 'Settled', 'Total'],
    ...analytics.handlerRows.map((h) => [h.handler, h.active, h.settled, h.total]),
    ['TOTAL', analytics.activeCount, analytics.settledCount, analytics.total],
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = fitColumnWidths(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary & Totals');

  // Sheet 2: Full Legal Register
  const registerHeader: Array<string | number> = [
    'No',
    'Contract No',
    'Client Name',
    'Legal Date',
    'Case Date',
    'File Send Date',
    'File Send To',
    'Case Handle By',
    'Case No',
    'Court',
    'Court Location',
    'Mediation Board',
    'First Call Date',
    'Next Date',
    'Case Stage',
    'GS Step',
    'Fiscal Step',
    'Sticky Hand Over',
    'Address Type',
    'Active Service Address',
    'Vehicle Status',
    'Vehicle No',
    'Vehicle Action Date',
    'Settled Date',
    'Settlement Amount',
    'Documents Count',
    'My Remark',
  ];
  const registerBody: Array<Array<string | number>> = cases.map((c) => [
    c.no,
    c.contractNo,
    c.clientName,
    c.legalDate,
    c.caseDate,
    c.fileSendDate,
    c.fileSendTo,
    c.caseHandleBy,
    c.caseNo,
    c.court,
    c.courtLocation,
    c.mediationBoard,
    c.firstCallDate,
    c.nextDate,
    c.stage,
    c.serviceSteps.gs.status,
    c.serviceSteps.fiscal.status,
    c.serviceSteps.stickyHandOver.status,
    c.serviceSteps.addressType,
    c.serviceSteps.addressType === 'Different Address'
      ? c.serviceSteps.alternateAddress
      : c.serviceSteps.systemAddress,
    c.vehicleStatus,
    c.vehicleNo,
    c.vehicleActionDate,
    c.settledDate || '',
    c.settlementAmount || '',
    c.documents.length,
    c.myRemark,
  ]);
  const registerTotalRow: Array<string | number> = [
    'TOTAL',
    `${cases.length} Files`,
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    `Mediation Yes: ${analytics.serviceSummary.mediationYes}`,
    '',
    '',
    `Active: ${analytics.activeCount} / Settled: ${analytics.settledCount}`,
    `Served: ${analytics.serviceSummary.gsServed}`,
    `Served: ${analytics.serviceSummary.fiscalServed}`,
    `Served: ${analytics.serviceSummary.stickyServed}`,
    `Alt Addr: ${analytics.serviceSummary.differentAddress}`,
    '',
    `Seized: ${analytics.seizedCount} / HandOver: ${analytics.handOverCount}`,
    '',
    '',
    '',
    '',
    cases.reduce((acc, c) => acc + c.documents.length, 0),
    '',
  ];

  const registerSheetRows = [registerHeader, ...registerBody, [], registerTotalRow];
  const wsRegister = XLSX.utils.aoa_to_sheet(registerSheetRows);
  wsRegister['!cols'] = fitColumnWidths(registerSheetRows);
  XLSX.utils.book_append_sheet(wb, wsRegister, 'Legal Register');

  // Sheet 3: Vehicle & Service Matrix
  const vehicleHeader: Array<string | number> = [
    'Case No',
    'Client Name',
    'Court',
    'Stage',
    'Vehicle No',
    'Vehicle Status',
    'Vehicle Action Date',
    'Vehicle Note',
    'Address Type',
    'GS Status',
    'GS Date',
    'Fiscal Status',
    'Fiscal Date',
    'Sticky Status',
    'Sticky Date',
  ];
  const vehicleBody: Array<Array<string | number>> = cases.map((c) => [
    c.caseNo,
    c.clientName,
    c.court,
    c.stage,
    c.vehicleNo,
    c.vehicleStatus,
    c.vehicleActionDate,
    c.vehicleNote,
    c.serviceSteps.addressType,
    c.serviceSteps.gs.status,
    c.serviceSteps.gs.date,
    c.serviceSteps.fiscal.status,
    c.serviceSteps.fiscal.date,
    c.serviceSteps.stickyHandOver.status,
    c.serviceSteps.stickyHandOver.date,
  ]);
  const wsVehicle = XLSX.utils.aoa_to_sheet([vehicleHeader, ...vehicleBody]);
  wsVehicle['!cols'] = fitColumnWidths([vehicleHeader, ...vehicleBody]);
  XLSX.utils.book_append_sheet(wb, wsVehicle, 'Vehicle & Service');

  // Sheet 4: Handler Transfer Audit
  const transferHeader: Array<string | number> = [
    'Case No',
    'Client Name',
    'Changed Date',
    'From Person',
    'To Person',
    'Transfer Reason',
  ];
  const transferBody: Array<Array<string | number>> = [];
  for (const c of cases) {
    for (const h of c.handlerHistory) {
      transferBody.push([c.caseNo, c.clientName, h.changedAt, h.fromPerson, h.toPerson, h.reason]);
    }
  }
  const wsTransfers = XLSX.utils.aoa_to_sheet([
    transferHeader,
    ...(transferBody.length > 0 ? transferBody : [['No transfers recorded', '', '', '', '', '']]),
  ]);
  wsTransfers['!cols'] = fitColumnWidths([transferHeader, ...transferBody]);
  XLSX.utils.book_append_sheet(wb, wsTransfers, 'Handler Transfers');

  XLSX.writeFile(wb, `WG-Legal-Register-Report-${todayStr}.xlsx`);
}

export async function exportChartSvgToPng(
  svgElement: SVGSVGElement | null,
  fileName: string,
  chartTitle: string
): Promise<void> {
  if (!svgElement) return;
  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  const rect = svgElement.getBoundingClientRect();
  const width = Math.max(680, Math.round(rect.width) || 680);
  const height = Math.max(260, Math.round(rect.height) || 260);
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');

  // Inline explicit light-theme colors for standalone SVG serialization so Tailwind
  // currentColor classes do not default to solid black inside canvas export.
  clone.querySelectorAll('rect').forEach((el) => {
    if (el.getAttribute('fill') === 'currentColor') {
      el.setAttribute('fill', '#F1F5F9');
    }
  });
  clone.querySelectorAll('text').forEach((el) => {
    if (el.getAttribute('fill') === 'currentColor') {
      el.setAttribute('fill', '#1E293B');
    }
  });

  const serializer = new XMLSerializer();
  const svgStr = serializer.serializeToString(clone);
  const svgBlob = new Blob([svgStr], {type: 'image/svg+xml;charset=utf-8'});
  const url = URL.createObjectURL(svgBlob);

  await new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const headerHeight = 64;
      const padding = 24;
      const canvas = document.createElement('canvas');
      canvas.width = (width + padding * 2) * scale;
      canvas.height = (height + headerHeight + padding * 2) * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(scale, scale);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width + padding * 2, height + headerHeight + padding * 2);

        // Header bar
        ctx.fillStyle = '#1E3A5F';
        ctx.fillRect(0, 0, width + padding * 2, 48);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
        ctx.fillText(`WG Legal Register — ${chartTitle}`, padding, 29);
        ctx.fillStyle = '#CBD5E1';
        ctx.font = '11px monospace';
        ctx.fillText(getLocalTodayIso(), width + padding - 76, 29);

        ctx.drawImage(img, padding, headerHeight, width, height);

        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = fileName;
        a.click();
      }
      URL.revokeObjectURL(url);
      resolve();
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve();
    };
    img.src = url;
  });
}

function escHtml(text: string | number | undefined): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportVisualHtmlReport(
  cases: LegalCase[],
  statusColors: Record<CaseStage, string>,
  scopeLabel: string
): void {
  const analytics = computeReportAnalytics(cases, statusColors);
  const todayStr = getLocalTodayIso();
  const maxStage = Math.max(1, ...analytics.stageRows.map((s) => s.count));

  const stageSvgBars = analytics.stageRows
    .map((s, idx) => {
      const y = idx * 28 + 8;
      const barW = Math.round((s.count / maxStage) * 260);
      return `
        <text x="0" y="${y + 13}" font-size="11" fill="#334155" font-family="system-ui,sans-serif">${escHtml(s.stage)}</text>
        <rect x="125" y="${y}" width="260" height="16" rx="3" fill="#F1F5F9"/>
        <rect x="125" y="${y}" width="${barW}" height="16" rx="3" fill="${escHtml(s.color)}"/>
        <text x="395" y="${y + 13}" font-size="11" font-weight="600" fill="#0F172A" font-family="monospace">${s.count} (${s.pct}%)</text>
      `;
    })
    .join('');

  const courtBars = analytics.courtRows
    .map((c, idx) => {
      const y = idx * 36 + 10;
      const w = analytics.total > 0 ? Math.round((c.total / analytics.total) * 220) : 0;
      const fill = c.court === 'DC' ? '#1E3A5F' : c.court === 'MC' ? '#0284C7' : '#0F766E';
      return `
        <text x="0" y="${y + 15}" font-size="11" font-weight="600" fill="#1E293B" font-family="system-ui,sans-serif">${escHtml(c.court)}</text>
        <rect x="130" y="${y}" width="220" height="20" rx="3" fill="#F1F5F9"/>
        <rect x="130" y="${y}" width="${w}" height="20" rx="3" fill="${fill}"/>
        <text x="360" y="${y + 15}" font-size="11" fill="#0F172A" font-family="monospace">${c.total} (${c.pct}%)</text>
      `;
    })
    .join('');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>WG Legal Register — Executive Report (${todayStr})</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; background: #f8fafc; margin: 0; padding: 32px; }
    .sheet { max-width: 1120px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 32px; }
    .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #1E3A5F; padding-bottom: 16px; margin-bottom: 24px; }
    .title { font-size: 22px; font-weight: 700; color: #1E3A5F; margin: 0; }
    .sub { font-size: 12px; color: #64748b; margin-top: 4px; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin-bottom: 28px; }
    .kpi { border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; }
    .kpi-label { font-size: 11px; color: #64748b; }
    .kpi-val { font-size: 24px; font-weight: 700; margin-top: 4px; font-variant-numeric: tabular-nums; }
    .charts { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 28px; }
    .chart-box { border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; }
    .chart-title { font-size: 13px; font-weight: 600; margin: 0 0 12px 0; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th { text-align: left; background: #f1f5f9; padding: 8px; border-bottom: 1px solid #cbd5e1; }
    td { padding: 7px 8px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    .mono { font-family: ui-monospace, monospace; }
    @media print { body { background: #fff; padding: 0; } .sheet { border: none; padding: 12px; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <h1 class="title">WG Legal Register — Executive Litigation &amp; Recovery Report</h1>
        <div class="sub">Scope: ${escHtml(scopeLabel)} · Generated on ${todayStr}</div>
      </div>
      <div class="sub mono">${analytics.total} Total Cases</div>
    </div>

    <div class="kpis">
      <div class="kpi"><div class="kpi-label">Active Litigation</div><div class="kpi-val">${analytics.activeCount}</div></div>
      <div class="kpi"><div class="kpi-label">Settled Cases</div><div class="kpi-val">${analytics.settledCount} (${analytics.settlementRate}%)</div></div>
      <div class="kpi"><div class="kpi-label">Writ / Execution</div><div class="kpi-val">${analytics.writCount}</div></div>
      <div class="kpi"><div class="kpi-label">Vehicles Seized / Hand Over</div><div class="kpi-val">${analytics.seizedCount + analytics.handOverCount}</div></div>
    </div>

    <div class="charts">
      <div class="chart-box">
        <h2 class="chart-title">Case Distribution by Stage</h2>
        <svg width="465" height="${analytics.stageRows.length * 28 + 14}" viewBox="0 0 465 ${analytics.stageRows.length * 28 + 14}">${stageSvgBars}</svg>
      </div>
      <div class="chart-box">
        <h2 class="chart-title">Court Jurisdiction Breakdown</h2>
        <svg width="430" height="130" viewBox="0 0 430 130">${courtBars}</svg>
        <div class="sub" style="margin-top:12px;">
          GS Served: <strong>${analytics.serviceSummary.gsServed}</strong> · Fiscal Served: <strong>${analytics.serviceSummary.fiscalServed}</strong> · Sticky Hand Over: <strong>${analytics.serviceSummary.stickyServed}</strong>
        </div>
      </div>
    </div>

    <h2 class="chart-title">Case Register Schedule</h2>
    <table>
      <thead>
        <tr>
          <th>No</th><th>Contract</th><th>Client Name</th><th>Case No</th><th>Court</th><th>Handle By</th><th>Next Date</th><th>Stage</th><th>Vehicle</th>
        </tr>
      </thead>
      <tbody>
        ${cases
          .map(
            (c) => `<tr>
          <td class="mono">${c.no}</td>
          <td class="mono">${escHtml(c.contractNo)}</td>
          <td>${escHtml(c.clientName)}</td>
          <td class="mono">${escHtml(c.caseNo)}</td>
          <td>${escHtml(c.court)}</td>
          <td>${escHtml(c.caseHandleBy)}</td>
          <td class="mono">${escHtml(c.nextDate || '—')}</td>
          <td>${escHtml(c.stage)}</td>
          <td>${escHtml(c.vehicleStatus)}${c.vehicleNo ? ` (${escHtml(c.vehicleNo)})` : ''}</td>
        </tr>`
          )
          .join('')}
      </tbody>
    </table>
  </div>
</body>
</html>`;

  const blob = new Blob([html], {type: 'text/html;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `WG-Legal-Visual-Report-${todayStr}.html`;
  a.click();
  URL.revokeObjectURL(url);
}
