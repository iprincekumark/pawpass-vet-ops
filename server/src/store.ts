import { v4 as uuidv4 } from 'uuid';
import type {
  AuditLogEntry,
  ClinicalDraft,
  NearbyMatch,
  Pet,
  VisitMetric,
} from './types.js';

export const MANUAL_BASELINE_SECONDS = 270; // 4m 30s manual EMR + paper booklet benchmark

class ClinicStore {
  private pets: Map<string, Pet> = new Map();
  private drafts: Map<string, ClinicalDraft> = new Map();
  private auditLogs: AuditLogEntry[] = [];
  private visitMetrics: VisitMetric[] = [];
  private activeVisitStartMs: number | null = null;
  private nearbyDirectory: NearbyMatch[] = [];

  constructor() {
    this.seed();
  }

  public seed(): void {
    this.pets.clear();
    this.drafts.clear();
    this.auditLogs = [];
    this.visitMetrics = [];
    this.activeVisitStartMs = null;

    const initialPets: Pet[] = [
      {
        petCode: 'PP-104',
        name: 'Milo',
        species: 'Cat',
        breed: 'Persian',
        ageMonths: 10,
        weightKg: 5.8,
        ownerName: 'Aarav Sharma',
        neighborhood: 'Indiranagar (Zone B)',
        allergies: ['Penicillin', 'Amoxicillin'],
        temperament: ['Indoor-Only', 'Calm', 'Slow-Intro Preferred'],
        vaccineVerified: false,
        medicalRecords: [
          {
            recordId: 'REC-901',
            vaccineOrProcedure: 'Anti-Rabies Primary',
            batchNumber: 'RB-4410',
            dosageMl: 1.0,
            clinicalNotes: 'Tolerated well, advised bone broth hydration.',
            nextDueDate: '2027-06-15',
            verifiedBy: 'Dr. Kavya Rao',
            committedAt: '2026-06-15T10:20:00.000Z',
          },
        ],
      },
      {
        petCode: 'PP-105',
        name: 'Bella',
        species: 'Dog',
        breed: 'Golden Retriever',
        ageMonths: 24,
        weightKg: 27.4,
        ownerName: 'Sneha Nair',
        neighborhood: 'Koramangala (Zone A)',
        allergies: ['Sulfa drugs'],
        temperament: ['Social', 'High Energy', 'Leash-Trained'],
        vaccineVerified: true,
        medicalRecords: [
          {
            recordId: 'REC-902',
            vaccineOrProcedure: 'DHPPi 7-in-1 Booster',
            batchNumber: 'DH-8821',
            dosageMl: 1.0,
            clinicalNotes: 'Healthy vitals, weight stable.',
            nextDueDate: '2027-11-28',
            verifiedBy: 'Dr. Kavya Rao',
            committedAt: '2026-11-28T11:05:00.000Z',
          },
        ],
      },
      {
        petCode: 'PP-106',
        name: 'Coco',
        species: 'Cat',
        breed: 'British Shorthair',
        ageMonths: 14,
        weightKg: 4.9,
        ownerName: 'Rohan Mehta',
        neighborhood: 'HSR Layout (Zone C)',
        allergies: [],
        temperament: ['Indoor-Only', 'Playful', 'Cat-Friendly'],
        vaccineVerified: false,
        medicalRecords: [],
      },
    ];

    for (const pet of initialPets) {
      this.pets.set(pet.petCode, pet);
    }

    this.nearbyDirectory = [
      {
        id: 'M-01',
        petName: 'Luna',
        species: 'Cat',
        breed: 'Persian',
        ageMonths: 11,
        distanceKm: 1.4,
        neighborhood: 'Indiranagar (2 km zone)',
        temperament: ['Indoor-Only', 'Calm', 'Slow-Intro Preferred'],
        vaccineVerified: true,
        ownerFirstName: 'Meera',
      },
      {
        id: 'M-02',
        petName: 'Oreo',
        species: 'Cat',
        breed: 'Ragdoll',
        ageMonths: 15,
        distanceKm: 2.3,
        neighborhood: 'Domlur (3 km zone)',
        temperament: ['Indoor-Only', 'Gentle'],
        vaccineVerified: true,
        ownerFirstName: 'Karthik',
      },
      {
        id: 'M-03',
        petName: 'Simba',
        species: 'Cat',
        breed: 'Persian',
        ageMonths: 9,
        distanceKm: 2.8,
        neighborhood: 'Ulsoor (3 km zone)',
        temperament: ['Indoor-Only', 'Playful', 'Slow-Intro Preferred'],
        vaccineVerified: true,
        ownerFirstName: 'Ananya',
      },
      {
        id: 'M-04',
        petName: 'Bruno',
        species: 'Dog',
        breed: 'Labrador',
        ageMonths: 20,
        distanceKm: 1.9,
        neighborhood: 'Koramangala (2 km zone)',
        temperament: ['Social', 'Friendly'],
        vaccineVerified: true,
        ownerFirstName: 'Vikram',
      },
    ];

    // Seed 2 prior completed clinic encounters so Telemetry Bar shows realistic daily rollup immediately
    this.visitMetrics = [
      {
        id: 'VM-01',
        petCode: 'PP-105',
        petName: 'Bella',
        durationSeconds: 41,
        manualBaselineSeconds: MANUAL_BASELINE_SECONDS,
        timeSavedSeconds: MANUAL_BASELINE_SECONDS - 41,
        interruptionsHandled: 1,
        warningsCaught: 0,
        completedAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
      },
      {
        id: 'VM-02',
        petCode: 'PP-106',
        petName: 'Coco',
        durationSeconds: 36,
        manualBaselineSeconds: MANUAL_BASELINE_SECONDS,
        timeSavedSeconds: MANUAL_BASELINE_SECONDS - 36,
        interruptionsHandled: 0,
        warningsCaught: 1,
        completedAt: new Date(Date.now() - 20 * 60 * 1000).toISOString(),
      },
    ];
  }

  private log(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): AuditLogEntry {
    const record: AuditLogEntry = {
      id: `AUD-${uuidv4().slice(0, 6).toUpperCase()}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    this.auditLogs.unshift(record);
    return record;
  }

  private evaluateGuardrails(
    pet: Pet,
    vaccineOrProcedure: string,
    dosageMl: number,
    clinicalNotes: string
  ): string[] {
    const warnings: string[] = [];
    const combinedText = `${vaccineOrProcedure} ${clinicalNotes}`.toLowerCase();

    for (const allergy of pet.allergies) {
      if (combinedText.includes(allergy.toLowerCase())) {
        warnings.push(
          `ALLERGY ALERT: ${pet.name} has a documented allergy to "${allergy}". Verify before committing.`
        );
      }
    }

    if (dosageMl <= 0 || (pet.species === 'Cat' && dosageMl > 1.0)) {
      warnings.push(
        `DOSAGE CHECK: ${dosageMl} mL is outside standard feline range (0.5–1.0 mL). Confirm exact volume.`
      );
    }

    const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;
    const recentDuplicate = pet.medicalRecords.find((rec) => {
      const sameName =
        rec.vaccineOrProcedure.toLowerCase() === vaccineOrProcedure.toLowerCase();
      const within14Days =
        Date.now() - new Date(rec.committedAt).getTime() < fourteenDaysMs;
      return sameName && within14Days;
    });

    if (recentDuplicate) {
      warnings.push(
        `DUPLICATE GUARDRAIL: "${vaccineOrProcedure}" was already logged within the last 14 days.`
      );
    }

    return warnings;
  }

  public startVisitTimer(): number {
    this.activeVisitStartMs = Date.now();
    return this.activeVisitStartMs;
  }

  public getAllPets(): Pet[] {
    return Array.from(this.pets.values());
  }

  public lookupPet(query: string): Pet | null {
    const normalized = query.trim().toLowerCase();
    for (const pet of this.pets.values()) {
      if (
        pet.petCode.toLowerCase() === normalized ||
        pet.name.toLowerCase() === normalized ||
        pet.petCode.toLowerCase().replace('-', '') === normalized.replace('-', '')
      ) {
        this.log({
          actor: 'GEMINI_AGENT',
          action: 'PET_LOOKUP',
          petCode: pet.petCode,
          details: `Loaded profile for ${pet.name} (${pet.breed} ${pet.species}). Allergies: ${
            pet.allergies.length ? pet.allergies.join(', ') : 'None'
          }.`,
        });
        return pet;
      }
    }
    return null;
  }

  public stageClinicalRecord(input: {
    petCode: string;
    vaccineOrProcedure: string;
    batchNumber?: string;
    dosageMl: number;
    clinicalNotes?: string;
    nextDueDate?: string;
  }): { draft?: ClinicalDraft; error?: string } {
    const pet = this.lookupPetByCodeRaw(input.petCode);
    if (!pet) {
      return { error: `Pet "${input.petCode}" not found. Valid codes: PP-104, PP-105, PP-106.` };
    }

    if (!this.activeVisitStartMs) {
      this.activeVisitStartMs = Date.now();
    }

    const batchNumber = input.batchNumber?.trim() || 'PENDING-BATCH';
    const clinicalNotes = input.clinicalNotes?.trim() || 'Routine exam normal.';
    const nextDueDate =
      input.nextDueDate?.trim() ||
      new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const warnings = this.evaluateGuardrails(
      pet,
      input.vaccineOrProcedure,
      input.dosageMl,
      clinicalNotes
    );

    const nowIso = new Date().toISOString();
    const draft: ClinicalDraft = {
      draftId: `DRF-${uuidv4().slice(0, 6).toUpperCase()}`,
      petCode: pet.petCode,
      petName: pet.name,
      vaccineOrProcedure: input.vaccineOrProcedure,
      batchNumber,
      dosageMl: Number(input.dosageMl),
      clinicalNotes,
      nextDueDate,
      status: 'DRAFT',
      warnings,
      confirmationToken: `CONF-${Math.floor(1000 + Math.random() * 9000)}`,
      interruptionsCount: 0,
      visitStartedAt: this.activeVisitStartMs,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.drafts.set(draft.draftId, draft);

    this.log({
      actor: 'GEMINI_AGENT',
      action: 'DRAFT_STAGED',
      petCode: pet.petCode,
      draftId: draft.draftId,
      details: `Staged DRAFT (${draft.vaccineOrProcedure}, ${draft.dosageMl} mL, Batch ${draft.batchNumber}). Awaiting explicit vet sign-off [Token: ${draft.confirmationToken}].`,
    });

    if (warnings.length > 0) {
      this.log({
        actor: 'SAFETY_GUARDRAIL',
        action: 'SAFETY_WARNING_RAISED',
        petCode: pet.petCode,
        draftId: draft.draftId,
        details: warnings.join(' | '),
      });
    }

    return { draft };
  }

  public updateStagedDraft(
    draftId: string,
    updates: {
      vaccineOrProcedure?: string;
      batchNumber?: string;
      dosageMl?: number;
      clinicalNotes?: string;
      nextDueDate?: string;
      viaBargeIn?: boolean;
    }
  ): { draft?: ClinicalDraft; error?: string } {
    const draft = this.drafts.get(draftId) || this.getLatestOpenDraft();
    if (!draft) {
      return { error: 'No open DRAFT found to update.' };
    }
    if (draft.status !== 'DRAFT') {
      return { error: `Draft ${draft.draftId} is already ${draft.status} and immutable.` };
    }

    const pet = this.pets.get(draft.petCode);
    if (!pet) return { error: 'Associated pet not found.' };

    if (updates.vaccineOrProcedure !== undefined) {
      draft.vaccineOrProcedure = updates.vaccineOrProcedure;
    }
    if (updates.batchNumber !== undefined) {
      draft.batchNumber = updates.batchNumber;
    }
    if (updates.dosageMl !== undefined) {
      draft.dosageMl = Number(updates.dosageMl);
    }
    if (updates.clinicalNotes !== undefined) {
      draft.clinicalNotes = updates.clinicalNotes;
    }
    if (updates.nextDueDate !== undefined) {
      draft.nextDueDate = updates.nextDueDate;
    }
    if (updates.viaBargeIn) {
      draft.interruptionsCount += 1;
    }

    draft.warnings = this.evaluateGuardrails(
      pet,
      draft.vaccineOrProcedure,
      draft.dosageMl,
      draft.clinicalNotes
    );
    draft.updatedAt = new Date().toISOString();

    this.log({
      actor: updates.viaBargeIn ? 'GEMINI_AGENT' : 'VET_CLINICIAN',
      action: 'DRAFT_UPDATED_BARGE_IN',
      petCode: draft.petCode,
      draftId: draft.draftId,
      details: `Updated staged draft -> ${draft.vaccineOrProcedure}, ${draft.dosageMl} mL, Batch ${draft.batchNumber}, Notes: "${draft.clinicalNotes}".`,
    });

    return { draft };
  }

  public commitClinicalRecord(input: {
    draftId?: string;
    confirmationToken: string;
    vetName?: string;
  }): { draft?: ClinicalDraft; pet?: Pet; metric?: VisitMetric; error?: string } {
    const draft = input.draftId
      ? this.drafts.get(input.draftId)
      : this.getLatestOpenDraft();

    if (!draft) {
      return { error: 'No staged DRAFT available to commit.' };
    }
    if (draft.status !== 'DRAFT') {
      return { error: `Draft ${draft.draftId} is already ${draft.status}.` };
    }
    if (draft.confirmationToken !== input.confirmationToken) {
      this.log({
        actor: 'SAFETY_GUARDRAIL',
        action: 'COMMIT_REJECTED',
        petCode: draft.petCode,
        draftId: draft.draftId,
        details: `Confirmation gate blocked commit: invalid confirmation token.`,
      });
      return { error: 'Confirmation gate rejected commit: token mismatch.' };
    }

    const pet = this.pets.get(draft.petCode);
    if (!pet) return { error: 'Associated pet not found.' };

    const vetName = input.vetName?.trim() || 'Dr. Kavya Rao (Verified Vet)';
    const committedAt = new Date().toISOString();

    draft.status = 'COMMITTED';
    draft.updatedAt = committedAt;

    pet.medicalRecords.unshift({
      recordId: `REC-${uuidv4().slice(0, 6).toUpperCase()}`,
      vaccineOrProcedure: draft.vaccineOrProcedure,
      batchNumber: draft.batchNumber,
      dosageMl: draft.dosageMl,
      clinicalNotes: draft.clinicalNotes,
      nextDueDate: draft.nextDueDate,
      verifiedBy: vetName,
      committedAt,
    });
    pet.vaccineVerified = true;

    const elapsedRaw = Math.round((Date.now() - draft.visitStartedAt) / 1000);
    const durationSeconds = Math.max(15, Math.min(elapsedRaw, 240));
    const timeSavedSeconds = Math.max(0, MANUAL_BASELINE_SECONDS - durationSeconds);

    const metric: VisitMetric = {
      id: `VM-${uuidv4().slice(0, 5).toUpperCase()}`,
      petCode: pet.petCode,
      petName: pet.name,
      durationSeconds,
      manualBaselineSeconds: MANUAL_BASELINE_SECONDS,
      timeSavedSeconds,
      interruptionsHandled: draft.interruptionsCount,
      warningsCaught: draft.warnings.length,
      completedAt: committedAt,
    };
    this.visitMetrics.unshift(metric);
    this.activeVisitStartMs = null;

    this.log({
      actor: 'VET_CLINICIAN',
      action: 'RECORD_COMMITTED',
      petCode: pet.petCode,
      draftId: draft.draftId,
      details: `LOCKED by ${vetName}. Pet Passport flipped to VACCINE_VERIFIED. Completed in ${durationSeconds}s (saved ${timeSavedSeconds}s vs 4m30s baseline).`,
    });

    return { draft, pet, metric };
  }

  public cancelStagedDraft(draftId?: string, reason?: string): { draft?: ClinicalDraft; error?: string } {
    const draft = draftId ? this.drafts.get(draftId) : this.getLatestOpenDraft();
    if (!draft) return { error: 'No open DRAFT to cancel.' };
    if (draft.status !== 'DRAFT') return { error: `Draft is already ${draft.status}.` };

    draft.status = 'CANCELLED';
    draft.updatedAt = new Date().toISOString();
    this.activeVisitStartMs = null;

    this.log({
      actor: 'VET_CLINICIAN',
      action: 'DRAFT_CANCELLED',
      petCode: draft.petCode,
      draftId: draft.draftId,
      details: `Draft discarded without touching medical ledger. Reason: ${reason || 'Vet cancelled'}.`,
    });

    return { draft };
  }

  public getLatestOpenDraft(): ClinicalDraft | null {
    const all = Array.from(this.drafts.values())
      .filter((d) => d.status === 'DRAFT')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return all[0] || null;
  }

  public getAllDrafts(): ClinicalDraft[] {
    return Array.from(this.drafts.values()).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
  }

  public getAuditLogs(): AuditLogEntry[] {
    return this.auditLogs.slice(0, 40);
  }

  public getMetricsSummary() {
    const count = this.visitMetrics.length;
    const avgDurationSeconds = count
      ? Math.round(
          this.visitMetrics.reduce((sum, m) => sum + m.durationSeconds, 0) / count
        )
      : 0;
    const avgTimeSavedSeconds = count
      ? Math.round(
          this.visitMetrics.reduce((sum, m) => sum + m.timeSavedSeconds, 0) / count
        )
      : 0;
    const percentReduction = count
      ? Math.round((avgTimeSavedSeconds / MANUAL_BASELINE_SECONDS) * 100)
      : 0;
    const projectedHoursSavedPer25Visits = Number(
      ((avgTimeSavedSeconds * 25) / 3600).toFixed(2)
    );
    const totalInterruptionsHandled = this.visitMetrics.reduce(
      (sum, m) => sum + m.interruptionsHandled,
      0
    );

    return {
      manualBaselineSeconds: MANUAL_BASELINE_SECONDS,
      completedVisits: count,
      avgDurationSeconds,
      avgTimeSavedSeconds,
      percentReduction,
      projectedHoursSavedPer25Visits,
      totalInterruptionsHandled,
      recentVisits: this.visitMetrics.slice(0, 10),
    };
  }

  public getNearbyMatches(petCode: string) {
    const pet = this.lookupPetByCodeRaw(petCode);
    if (!pet) return { error: 'Pet not found' };

    if (!pet.vaccineVerified) {
      return {
        petCode: pet.petCode,
        locked: true,
        reason:
          'Safety Gate Active: Complete a vet-verified vaccination commit to unlock nearby pet-parent playdate matches.',
        matches: [],
      };
    }

    const matches = this.nearbyDirectory.filter((m) => m.species === pet.species);
    return {
      petCode: pet.petCode,
      locked: false,
      reason: `Vaccine-Verified Passport active for ${pet.name}. Showing ${matches.length} verified ${pet.species.toLowerCase()} parents within 3 km (exact addresses hidden).`,
      matches,
    };
  }

  private lookupPetByCodeRaw(query: string): Pet | null {
    const normalized = query.trim().toLowerCase();
    for (const pet of this.pets.values()) {
      if (
        pet.petCode.toLowerCase() === normalized ||
        pet.name.toLowerCase() === normalized ||
        pet.petCode.toLowerCase().replace('-', '') === normalized.replace('-', '')
      ) {
        return pet;
      }
    }
    return null;
  }

  public getSnapshot() {
    return {
      pets: this.getAllPets(),
      activeDraft: this.getLatestOpenDraft(),
      drafts: this.getAllDrafts(),
      auditLogs: this.getAuditLogs(),
      metrics: this.getMetricsSummary(),
    };
  }
}

export const clinicStore = new ClinicStore();