import type {CaseStage, LegalAlert, LegalCase, RegisterState} from '../types/legal';
import {INITIAL_REGISTER_STATE} from '../data/seedCases';

const LOCAL_STORAGE_KEY = 'lexregister_state_v1';
const IDB_NAME = 'lexregister_db';
const IDB_STORE_DOCS = 'documents';

export function getLocalTodayIso(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function loadLocalState(): RegisterState {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return INITIAL_REGISTER_STATE;
    const parsed = JSON.parse(raw) as Partial<RegisterState>;
    if (!parsed || !Array.isArray(parsed.cases)) return INITIAL_REGISTER_STATE;
    return {
      ...INITIAL_REGISTER_STATE,
      ...parsed,
      statusColors: {
        ...INITIAL_REGISTER_STATE.statusColors,
        ...(parsed.statusColors || {}),
      },
    };
  } catch {
    return INITIAL_REGISTER_STATE;
  }
}

export function saveLocalState(state: RegisterState): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors if localStorage is full
  }
}

function openDocDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(IDB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE_DOCS)) {
        db.createObjectStore(IDB_STORE_DOCS);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveDocumentBlob(docId: string, dataUrl: string): Promise<void> {
  const db = await openDocDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE_DOCS, 'readwrite');
    tx.objectStore(IDB_STORE_DOCS).put(dataUrl, docId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function getDocumentBlob(docId: string): Promise<string | null> {
  const db = await openDocDB();
  const result = await new Promise<string | null>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE_DOCS, 'readonly');
    const req = tx.objectStore(IDB_STORE_DOCS).get(docId);
    req.onsuccess = () => resolve((req.result as string | undefined) || null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return result;
}

export async function deleteDocumentBlob(docId: string): Promise<void> {
  const db = await openDocDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE_DOCS, 'readwrite');
    tx.objectStore(IDB_STORE_DOCS).delete(docId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export function generateUpcomingAlerts(
  cases: LegalCase[],
  existingAlerts: LegalAlert[],
  leadDays: number
): LegalAlert[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const existingKeys = new Set(existingAlerts.map((a) => `${a.caseId}:${a.type}:${a.message}`));
  const generated: LegalAlert[] = [];

  for (const c of cases) {
    if (c.stage === 'Settled' || c.stage === 'Closed' || !c.nextDate) continue;
    const nextD = new Date(`${c.nextDate}T00:00:00`);
    if (Number.isNaN(nextD.getTime())) continue;
    const diffDays = Math.round((nextD.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      const msg = `${c.caseNo} (${c.clientName}) Next Date ${c.nextDate} is overdue by ${Math.abs(diffDays)} day(s).`;
      const key = `${c.id}:hearing_overdue:${msg}`;
      if (!existingKeys.has(key)) {
        generated.push({
          id: `alert-${c.id}-overdue-${c.nextDate}`,
          caseId: c.id,
          caseNo: c.caseNo,
          type: 'hearing_overdue',
          title: `Overdue Date: ${c.caseNo}`,
          message: msg,
          createdAt: new Date().toISOString(),
          read: false,
        });
      }
    } else if (diffDays <= leadDays) {
      const whenLabel = diffDays === 0 ? 'Today' : diffDays === 1 ? 'Tomorrow' : `in ${diffDays} days`;
      const msg = `${c.caseNo} (${c.clientName}) ${c.stage} hearing is ${whenLabel} (${c.nextDate}) at ${c.courtLocation || c.court}.`;
      const key = `${c.id}:hearing_upcoming:${msg}`;
      if (!existingKeys.has(key)) {
        generated.push({
          id: `alert-${c.id}-upcoming-${c.nextDate}`,
          caseId: c.id,
          caseNo: c.caseNo,
          type: 'hearing_upcoming',
          title: `Upcoming Hearing ${whenLabel}: ${c.caseNo}`,
          message: msg,
          createdAt: new Date().toISOString(),
          read: false,
        });
      }
    }
  }

  return [...generated, ...existingAlerts].slice(0, 80);
}

export function exportCasesToCSV(cases: LegalCase[]): string {
  const headers = [
    'No',
    'Contract No',
    'Client Name',
    'Legal Date',
    'Case Date',
    'File Send Date',
    'File Send To',
    'Case Handle By',
    'Case No',
    'First Call Date',
    'Next Date',
    'Mediation Board',
    'Court',
    'Court Location',
    'Stage',
    'GS Step',
    'Fiscal Step',
    'Sticky Hand Over',
    'Address Type',
    'Vehicle Status',
    'Vehicle No',
    'My Remark',
  ];

  const escapeCsv = (val: string | number | undefined) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = cases.map((c) => [
    c.no,
    c.contractNo,
    c.clientName,
    c.legalDate,
    c.caseDate,
    c.fileSendDate,
    c.fileSendTo,
    c.caseHandleBy,
    c.caseNo,
    c.firstCallDate,
    c.nextDate,
    c.mediationBoard,
    c.court,
    c.courtLocation,
    c.stage,
    c.serviceSteps.gs.status,
    c.serviceSteps.fiscal.status,
    c.serviceSteps.stickyHandOver.status,
    c.serviceSteps.addressType,
    c.vehicleStatus,
    c.vehicleNo,
    c.myRemark,
  ]);

  return [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join('\n');
}

export function getContrastTextColor(hexColor: string): string {
  const clean = hexColor.replace('#', '');
  if (clean.length !== 6) return '#FFFFFF';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#0F172A' : '#FFFFFF';
}

export function isStageCompletedOrder(stage: CaseStage): number {
  const order: Record<CaseStage, number> = {
    Filing: 1,
    'First Call': 2,
    'Pre-Trial': 3,
    'Ex-Parte Trial': 4,
    Trial: 4,
    Judgement: 5,
    'Decree Nisi': 6,
    'Writ Requested': 7,
    'Writ Stage': 8,
    Settled: 9,
    Closed: 10,
  };
  return order[stage] || 1;
}
