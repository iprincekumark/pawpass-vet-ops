export type Species = 'Cat' | 'Dog' | 'Bird';

export interface MedicalRecord {
  recordId: string;
  vaccineOrProcedure: string;
  batchNumber: string;
  dosageMl: number;
  clinicalNotes: string;
  nextDueDate: string;
  verifiedBy: string;
  committedAt: string;
}

export interface Pet {
  petCode: string;
  name: string;
  species: Species;
  breed: string;
  ageMonths: number;
  weightKg: number;
  ownerName: string;
  neighborhood: string;
  allergies: string[];
  temperament: string[];
  vaccineVerified: boolean;
  medicalRecords: MedicalRecord[];
}

export type DraftStatus = 'DRAFT' | 'COMMITTED' | 'CANCELLED';

export interface ClinicalDraft {
  draftId: string;
  petCode: string;
  petName: string;
  vaccineOrProcedure: string;
  batchNumber: string;
  dosageMl: number;
  clinicalNotes: string;
  nextDueDate: string;
  status: DraftStatus;
  warnings: string[];
  confirmationToken: string;
  interruptionsCount: number;
  visitStartedAt: number;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: 'GEMINI_AGENT' | 'VET_CLINICIAN' | 'SAFETY_GUARDRAIL';
  action:
    | 'PET_LOOKUP'
    | 'DRAFT_STAGED'
    | 'SAFETY_WARNING_RAISED'
    | 'DRAFT_UPDATED_BARGE_IN'
    | 'COMMIT_REJECTED'
    | 'RECORD_COMMITTED'
    | 'DRAFT_CANCELLED';
  petCode: string;
  draftId?: string;
  details: string;
}

export interface VisitMetric {
  id: string;
  petCode: string;
  petName: string;
  durationSeconds: number;
  manualBaselineSeconds: number;
  timeSavedSeconds: number;
  interruptionsHandled: number;
  warningsCaught: number;
  completedAt: string;
}

export interface MetricsSummary {
  manualBaselineSeconds: number;
  completedVisits: number;
  avgDurationSeconds: number;
  avgTimeSavedSeconds: number;
  percentReduction: number;
  projectedHoursSavedPer25Visits: number;
  totalInterruptionsHandled: number;
  recentVisits: VisitMetric[];
}

export interface ClinicSnapshot {
  pets: Pet[];
  activeDraft: ClinicalDraft | null;
  drafts: ClinicalDraft[];
  auditLogs: AuditLogEntry[];
  metrics: MetricsSummary;
}

export interface NearbyMatch {
  id: string;
  petName: string;
  species: Species;
  breed: string;
  ageMonths: number;
  distanceKm: number;
  neighborhood: string;
  temperament: string[];
  vaccineVerified: boolean;
  ownerFirstName: string;
}

export interface MatchResponse {
  petCode: string;
  locked: boolean;
  reason: string;
  matches: NearbyMatch[];
}

export interface TranscriptItem {
  id: string;
  role: 'vet' | 'agent' | 'system';
  text: string;
  timestamp: string;
}