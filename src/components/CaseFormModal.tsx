import React, {useState} from 'react';
import {X} from 'lucide-react';
import {CASE_STAGES} from '../data/seedCases';
import type {
  AddressType,
  CaseStage,
  CourtType,
  LegalCase,
  MediationBoardOption,
  ServiceStepStatus,
  VehicleTrackingStatus,
} from '../types/legal';
import {getLocalTodayIso} from '../utils/storage';

interface CaseFormModalProps {
  initialCase: LegalCase | null;
  nextSerialNo: number;
  handlers: string[];
  fileSendRecipients: string[];
  onClose: () => void;
  onSave: (savedCase: LegalCase, isNew: boolean, handlerChangeReason?: string) => void;
}

const SERVICE_STATUSES: ServiceStepStatus[] = ['Not Started', 'Issued', 'Served', 'Returned Unserved'];
const VEHICLE_STATUSES: VehicleTrackingStatus[] = [
  'In Client Possession',
  'Voluntary Hand Over',
  'Seized',
  'Released / Auctioned',
  'Not Applicable',
];

export const CaseFormModal: React.FC<CaseFormModalProps> = ({
  initialCase,
  nextSerialNo,
  handlers,
  fileSendRecipients,
  onClose,
  onSave,
}) => {
  const isNew = !initialCase;
  const todayStr = getLocalTodayIso();

  const [no, setNo] = useState<number>(initialCase?.no ?? nextSerialNo);
  const [contractNo, setContractNo] = useState(initialCase?.contractNo ?? '');
  const [clientName, setClientName] = useState(initialCase?.clientName ?? '');
  const [legalDate, setLegalDate] = useState(initialCase?.legalDate ?? todayStr);
  const [caseDate, setCaseDate] = useState(initialCase?.caseDate ?? todayStr);
  const [fileSendDate, setFileSendDate] = useState(initialCase?.fileSendDate ?? todayStr);
  const [fileSendTo, setFileSendTo] = useState(initialCase?.fileSendTo ?? '');
  const [caseHandleBy, setCaseHandleBy] = useState(initialCase?.caseHandleBy ?? handlers[0] ?? '');
  const [handlerChangeReason, setHandlerChangeReason] = useState('');
  const [caseNo, setCaseNo] = useState(initialCase?.caseNo ?? '');
  const [court, setCourt] = useState<CourtType>(initialCase?.court ?? 'DC');
  const [courtLocation, setCourtLocation] = useState(initialCase?.courtLocation ?? '');
  const [mediationBoard, setMediationBoard] = useState<MediationBoardOption>(
    initialCase?.mediationBoard ?? 'No'
  );
  const [mediationNote, setMediationNote] = useState(initialCase?.mediationNote ?? '');
  const [firstCallDate, setFirstCallDate] = useState(initialCase?.firstCallDate ?? '');
  const [nextDate, setNextDate] = useState(initialCase?.nextDate ?? '');
  const [stage, setStage] = useState<CaseStage>(initialCase?.stage ?? 'Filing');
  const [settledDate, setSettledDate] = useState(initialCase?.settledDate ?? todayStr);
  const [settlementAmount, setSettlementAmount] = useState(initialCase?.settlementAmount ?? '');

  // Service Steps & Address
  const [addressType, setAddressType] = useState<AddressType>(
    initialCase?.serviceSteps.addressType ?? 'System Address'
  );
  const [systemAddress, setSystemAddress] = useState(
    initialCase?.serviceSteps.systemAddress ?? ''
  );
  const [alternateAddress, setAlternateAddress] = useState(
    initialCase?.serviceSteps.alternateAddress ?? ''
  );
  const [gsStatus, setGsStatus] = useState<ServiceStepStatus>(
    initialCase?.serviceSteps.gs.status ?? 'Not Started'
  );
  const [gsDate, setGsDate] = useState(initialCase?.serviceSteps.gs.date ?? '');
  const [gsNote, setGsNote] = useState(initialCase?.serviceSteps.gs.note ?? '');

  const [fiscalStatus, setFiscalStatus] = useState<ServiceStepStatus>(
    initialCase?.serviceSteps.fiscal.status ?? 'Not Started'
  );
  const [fiscalDate, setFiscalDate] = useState(initialCase?.serviceSteps.fiscal.date ?? '');
  const [fiscalNote, setFiscalNote] = useState(initialCase?.serviceSteps.fiscal.note ?? '');

  const [stickyStatus, setStickyStatus] = useState<ServiceStepStatus>(
    initialCase?.serviceSteps.stickyHandOver.status ?? 'Not Started'
  );
  const [stickyDate, setStickyDate] = useState(
    initialCase?.serviceSteps.stickyHandOver.date ?? ''
  );
  const [stickyNote, setStickyNote] = useState(
    initialCase?.serviceSteps.stickyHandOver.note ?? ''
  );

  // Vehicle Tracking
  const [vehicleStatus, setVehicleStatus] = useState<VehicleTrackingStatus>(
    initialCase?.vehicleStatus ?? 'In Client Possession'
  );
  const [vehicleNo, setVehicleNo] = useState(initialCase?.vehicleNo ?? '');
  const [vehicleActionDate, setVehicleActionDate] = useState(initialCase?.vehicleActionDate ?? '');
  const [vehicleNote, setVehicleNote] = useState(initialCase?.vehicleNote ?? '');

  const [myRemark, setMyRemark] = useState(initialCase?.myRemark ?? '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!caseNo.trim() || !clientName.trim()) return;

    const nowIso = new Date().toISOString();
    const id = initialCase?.id ?? `case-${Date.now()}`;

    const updatedCase: LegalCase = {
      id,
      no: Number(no) || nextSerialNo,
      contractNo: contractNo.trim(),
      clientName: clientName.trim(),
      legalDate,
      caseDate,
      fileSendDate,
      fileSendTo: fileSendTo.trim(),
      caseHandleBy: caseHandleBy.trim() || 'Unassigned',
      caseNo: caseNo.trim(),
      court,
      courtLocation: courtLocation.trim(),
      mediationBoard,
      mediationNote: mediationNote.trim(),
      firstCallDate,
      nextDate,
      stage,
      settledDate: stage === 'Settled' ? settledDate : undefined,
      settlementAmount: stage === 'Settled' ? settlementAmount.trim() : undefined,
      serviceSteps: {
        addressType,
        systemAddress: systemAddress.trim(),
        alternateAddress: alternateAddress.trim(),
        gs: {status: gsStatus, date: gsDate, note: gsNote.trim()},
        fiscal: {status: fiscalStatus, date: fiscalDate, note: fiscalNote.trim()},
        stickyHandOver: {status: stickyStatus, date: stickyDate, note: stickyNote.trim()},
      },
      vehicleStatus,
      vehicleNo: vehicleNo.trim(),
      vehicleActionDate,
      vehicleNote: vehicleNote.trim(),
      myRemark: myRemark.trim(),
      handlerHistory: initialCase?.handlerHistory ?? [],
      timelineEvents: initialCase?.timelineEvents ?? [
        {
          id: `tl-${Date.now()}`,
          date: caseDate || legalDate || todayStr,
          title: `Case Registered (${caseNo.trim()})`,
          category: 'filing',
          description: `Instituted at ${court}${courtLocation ? ` (${courtLocation})` : ''}. Handled by ${caseHandleBy.trim() || 'Unassigned'}.`,
          actor: caseHandleBy.trim() || 'Unassigned',
        },
      ],
      documents: initialCase?.documents ?? [],
      updatedAt: nowIso,
    };

    onSave(updatedCase, isNew, handlerChangeReason.trim() || undefined);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-6 backdrop-blur-xs">
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {isNew ? 'Register New Legal Case' : `Edit Case · ${initialCase.caseNo}`}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Complete court docket, service steps, vehicle status, and handler assignment
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Section 1: Case & Court Identification */}
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
              01. Case &amp; Court Details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Register No
                </label>
                <input
                  type="number"
                  value={no}
                  onChange={(e) => setNo(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Contract No
                </label>
                <input
                  type="text"
                  required
                  value={contractNo}
                  onChange={(e) => setContractNo(e.target.value)}
                  placeholder="CON-2026-1282"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Client Name
                </label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Full name of borrower / defendant"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Case Number
                </label>
                <input
                  type="text"
                  required
                  value={caseNo}
                  onChange={(e) => setCaseNo(e.target.value)}
                  placeholder="DSC/1282/26"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Court Type
                </label>
                <select
                  value={court}
                  onChange={(e) => setCourt(e.target.value as CourtType)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="DC">DC (District Court)</option>
                  <option value="MC">MC (Magistrate Court)</option>
                  <option value="Small Claim Court">Small Claim Court</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Court Location
                </label>
                <input
                  type="text"
                  value={courtLocation}
                  onChange={(e) => setCourtLocation(e.target.value)}
                  placeholder="e.g., Colombo DC"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Mediation Board
                </label>
                <select
                  value={mediationBoard}
                  onChange={(e) => setMediationBoard(e.target.value as MediationBoardOption)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="No">No</option>
                  <option value="Yes">Yes</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 2: Dates, Stage, File Send To & Case Handle By */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
              02. Dates, File Dispatch &amp; Handler Assignment
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Legal Date
                </label>
                <input
                  type="date"
                  value={legalDate}
                  onChange={(e) => setLegalDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Case Date
                </label>
                <input
                  type="date"
                  value={caseDate}
                  onChange={(e) => setCaseDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  First Call Date
                </label>
                <input
                  type="date"
                  value={firstCallDate}
                  onChange={(e) => setFirstCallDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Next Date
                </label>
                <input
                  type="date"
                  value={nextDate}
                  onChange={(e) => setNextDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50/40 dark:bg-amber-950/20 text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  File Send Date
                </label>
                <input
                  type="date"
                  value={fileSendDate}
                  onChange={(e) => setFileSendDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  File Send To (Type Any Name)
                </label>
                <input
                  type="text"
                  list="file-send-recipients-list"
                  value={fileSendTo}
                  onChange={(e) => setFileSendTo(e.target.value)}
                  placeholder="Type recipient username/name"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
                <datalist id="file-send-recipients-list">
                  {fileSendRecipients.map((r) => (
                    <option key={r} value={r} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Case Handle By (Type or Select)
                </label>
                <input
                  type="text"
                  list="case-handlers-list"
                  value={caseHandleBy}
                  onChange={(e) => setCaseHandleBy(e.target.value)}
                  placeholder="Lawyer or Officer name"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
                <datalist id="case-handlers-list">
                  {handlers.map((h) => (
                    <option key={h} value={h} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Current Case Stage
                </label>
                <select
                  value={stage}
                  onChange={(e) => setStage(e.target.value as CaseStage)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  {CASE_STAGES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {!isNew && initialCase?.caseHandleBy !== caseHandleBy && (
              <div className="mt-3">
                <label className="block text-xs font-medium text-amber-700 dark:text-amber-400 mb-1">
                  Reason for Case Handler Transfer ({initialCase?.caseHandleBy} → {caseHandleBy})
                </label>
                <input
                  type="text"
                  value={handlerChangeReason}
                  onChange={(e) => setHandlerChangeReason(e.target.value)}
                  placeholder="e.g., Reassigned to outstation panel counsel"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50/40 dark:bg-amber-950/20 text-slate-900 dark:text-slate-100"
                />
              </div>
            )}

            {stage === 'Settled' && (
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4 p-3 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900">
                <div>
                  <label className="block text-xs font-medium text-emerald-800 dark:text-emerald-300 mb-1">
                    Settlement Date
                  </label>
                  <input
                    type="date"
                    value={settledDate}
                    onChange={(e) => setSettledDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-emerald-800 dark:text-emerald-300 mb-1">
                    Settlement Amount / Terms
                  </label>
                  <input
                    type="text"
                    value={settlementAmount}
                    onChange={(e) => setSettlementAmount(e.target.value)}
                    placeholder="e.g., LKR 1,250,000 full settlement"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Section 3: Summons Service Steps (GS, Fiscal, Sticky Hand Over) & Address */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
              03. Service Steps (GS / Fiscal / Sticky Hand Over) &amp; Address
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Service Address Type
                </label>
                <select
                  value={addressType}
                  onChange={(e) => setAddressType(e.target.value as AddressType)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="System Address">System Address</option>
                  <option value="Different Address">Different Address (Wenama Address)</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  System Address
                </label>
                <input
                  type="text"
                  value={systemAddress}
                  onChange={(e) => setSystemAddress(e.target.value)}
                  placeholder="Registered system address"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              {addressType === 'Different Address' && (
                <div className="sm:col-span-3">
                  <label className="block text-xs font-medium text-amber-700 dark:text-amber-400 mb-1">
                    Different / Alternate Service Address
                  </label>
                  <input
                    type="text"
                    value={alternateAddress}
                    onChange={(e) => setAlternateAddress(e.target.value)}
                    placeholder="Enter separate / workplace / current address used for service"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50/30 dark:bg-amber-950/20 text-slate-900 dark:text-slate-100"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* GS */}
              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  GS (Grama Niladhari)
                </div>
                <select
                  value={gsStatus}
                  onChange={(e) => setGsStatus(e.target.value as ServiceStepStatus)}
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  {SERVICE_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <input
                  type="date"
                  value={gsDate}
                  onChange={(e) => setGsDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
                <input
                  type="text"
                  value={gsNote}
                  onChange={(e) => setGsNote(e.target.value)}
                  placeholder="GS note"
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              {/* Fiscal */}
              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Fiscal (Piscal)
                </div>
                <select
                  value={fiscalStatus}
                  onChange={(e) => setFiscalStatus(e.target.value as ServiceStepStatus)}
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  {SERVICE_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <input
                  type="date"
                  value={fiscalDate}
                  onChange={(e) => setFiscalDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
                <input
                  type="text"
                  value={fiscalNote}
                  onChange={(e) => setFiscalNote(e.target.value)}
                  placeholder="Fiscal note"
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              {/* Sticky Hand Over */}
              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Sticky Hand Over
                </div>
                <select
                  value={stickyStatus}
                  onChange={(e) => setStickyStatus(e.target.value as ServiceStepStatus)}
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  {SERVICE_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <input
                  type="date"
                  value={stickyDate}
                  onChange={(e) => setStickyDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
                <input
                  type="text"
                  value={stickyNote}
                  onChange={(e) => setStickyNote(e.target.value)}
                  placeholder="Substituted service note"
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Vehicle Hand Over / Seizure & Remarks */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
              04. Vehicle Hand Over / Seizure Status &amp; Remarks
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Vehicle Status
                </label>
                <select
                  value={vehicleStatus}
                  onChange={(e) => setVehicleStatus(e.target.value as VehicleTrackingStatus)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  {VEHICLE_STATUSES.map((v) => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Vehicle No
                </label>
                <input
                  type="text"
                  value={vehicleNo}
                  onChange={(e) => setVehicleNo(e.target.value)}
                  placeholder="WP CAE-4821"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Seize / Hand Over Date
                </label>
                <input
                  type="date"
                  value={vehicleActionDate}
                  onChange={(e) => setVehicleActionDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Yard / Vehicle Note
                </label>
                <input
                  type="text"
                  value={vehicleNote}
                  onChange={(e) => setVehicleNote(e.target.value)}
                  placeholder="Yard location or condition"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-4">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  My Remark &amp; Mediation Note
                </label>
                <textarea
                  rows={2}
                  value={myRemark}
                  onChange={(e) => setMyRemark(e.target.value)}
                  placeholder="Enter hearing notes, instructions for next date, or settlement remarks..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-medium rounded-lg bg-[#1E3A5F] text-white hover:bg-[#162d4a] transition-colors cursor-pointer"
            >
              {isNew ? 'Save Case to Register' : 'Update Case'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
