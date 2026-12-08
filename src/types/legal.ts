export type CourtType = 'DC' | 'MC' | 'Small Claim Court';

export type MediationBoardOption = 'Yes' | 'No';

export type CaseStage =
  | 'Filing'
  | 'First Call'
  | 'Pre-Trial'
  | 'Ex-Parte Trial'
  | 'Trial'
  | 'Judgement'
  | 'Decree Nisi'
  | 'Writ Requested'
  | 'Writ Stage'
  | 'Settled'
  | 'Closed';

export type ServiceStepStatus = 'Not Started' | 'Issued' | 'Served' | 'Returned Unserved';

export type AddressType = 'System Address' | 'Different Address';

export type VehicleTrackingStatus =
  | 'In Client Possession'
  | 'Voluntary Hand Over'
  | 'Seized'
  | 'Released / Auctioned'
  | 'Not Applicable';

export interface ServiceStepDetail {
  status: ServiceStepStatus;
  date: string;
  note: string;
}

export interface ServiceSteps {
  gs: ServiceStepDetail;
  fiscal: ServiceStepDetail;
  stickyHandOver: ServiceStepDetail;
  addressType: AddressType;
  systemAddress: string;
  alternateAddress: string;
}

export interface HandlerChangeEntry {
  id: string;
  fromPerson: string;
  toPerson: string;
  changedAt: string;
  reason: string;
}

export interface TimelineEvent {
  id: string;
  date: string;
  title: string;
  category: 'filing' | 'service' | 'stage' | 'handler' | 'vehicle' | 'settlement' | 'document' | 'remark';
  description: string;
  actor?: string;
}

export interface CaseDocument {
  id: string;
  name: string;
  category: string;
  fileType: string;
  sizeBytes: number;
  uploadedAt: string;
  uploadedBy: string;
  githubPath?: string;
  syncedToGitHub?: boolean;
  note?: string;
}

export interface LegalCase {
  id: string;
  no: number;
  contractNo: string;
  clientName: string;
  legalDate: string;
  caseDate: string;
  fileSendDate: string;
  fileSendTo: string;
  caseHandleBy: string;
  caseNo: string;
  court: CourtType;
  courtLocation: string;
  mediationBoard: MediationBoardOption;
  mediationNote?: string;
  firstCallDate: string;
  nextDate: string;
  stage: CaseStage;
  serviceSteps: ServiceSteps;
  vehicleStatus: VehicleTrackingStatus;
  vehicleNo: string;
  vehicleActionDate: string;
  vehicleNote: string;
  settledDate?: string;
  settlementAmount?: string;
  myRemark: string;
  handlerHistory: HandlerChangeEntry[];
  timelineEvents: TimelineEvent[];
  documents: CaseDocument[];
  updatedAt: string;
}

export interface LegalAlert {
  id: string;
  caseId: string;
  caseNo: string;
  type: 'hearing_upcoming' | 'hearing_overdue' | 'status_change' | 'handler_transfer' | 'vehicle_update';
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
}

export interface GitHubSyncConfig {
  owner: string;
  repo: string;
  branch: string;
  path: string;
  lastSyncedAt?: string;
  lastCommitSha?: string;
  lastContentSha?: string;
  lastChecksum?: string;
}

export interface RegisterState {
  cases: LegalCase[];
  handlers: string[];
  fileSendRecipients: string[];
  statusColors: Record<CaseStage, string>;
  alerts: LegalAlert[];
  reminderLeadDays: number;
  browserNotificationsEnabled: boolean;
  githubConfig: GitHubSyncConfig;
  version: number;
  updatedAt: string;
}
