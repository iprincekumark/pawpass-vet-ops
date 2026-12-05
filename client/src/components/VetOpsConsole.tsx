import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  Lock,
  Mic,
  MicOff,
  Send,
  ShieldAlert,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import type { ClinicSnapshot, Pet, TranscriptItem } from '../types';
import type { LiveStatus } from '../hooks/useGeminiLive';

interface Props {
  snapshot: ClinicSnapshot;
  selectedPetCode: string;
  onSelectPet: (petCode: string) => void;
  onRefreshState: () => Promise<void>;
  liveStatus: LiveStatus;
  liveError: string | null;
  micLevel: number;
  transcripts: TranscriptItem[];
  onStartVoice: () => void;
  onStopVoice: () => void;
  onSendTextCommand: (text: string) => void;
}

export function VetOpsConsole({
  snapshot,
  selectedPetCode,
  onSelectPet,
  onRefreshState,
  liveStatus,
  liveError,
  micLevel,
  transcripts,
  onStartVoice,
  onStopVoice,
  onSendTextCommand,
}: Props) {
  const [commandInput, setCommandInput] = useState('');
  const [busyAction, setBusyAction] = useState(false);

  const selectedPet: Pet =
    snapshot.pets.find((p) => p.petCode === selectedPetCode) || snapshot.pets[0];
  const draft = snapshot.activeDraft;

  const isConnected =
    liveStatus === 'listening' || liveStatus === 'speaking' || liveStatus === 'interrupted';

  const handleManualCommit = async () => {
    if (!draft) return;
    setBusyAction(true);
    try {
      await fetch('/api/clinical/commit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          draftId: draft.draftId,
          confirmationToken: draft.confirmationToken,
          vetName: 'Dr. Kavya Rao (Verified Vet)',
        }),
      });
      await onRefreshState();
    } finally {
      setBusyAction(false);
    }
  };

  const handleManualCancel = async () => {
    if (!draft) return;
    setBusyAction(true);
    try {
      await fetch(`/api/clinical/cancel/${draft.draftId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Discarded by vet in UI' }),
      });
      await onRefreshState();
    } finally {
      setBusyAction(false);
    }
  };

  const handleSendCommand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commandInput.trim() || !isConnected) return;
    onSendTextCommand(commandInput.trim());
    setCommandInput('');
  };

  const levelBars = [0.25, 0.5, 0.75, 1.0, 0.7, 0.45, 0.3];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* LEFT: Patient Queue & Selected Pet Profile */}
      <div className="lg:col-span-3 space-y-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
            Clinic Queue (QR Scanned)
          </h2>
          <div className="space-y-2">
            {snapshot.pets.map((pet) => {
              const active = pet.petCode === selectedPet?.petCode;
              return (
                <button
                  key={pet.petCode}
                  onClick={() => onSelectPet(pet.petCode)}
                  className={`w-full text-left p-3 rounded-lg border transition ${
                    active
                      ? 'bg-sky-500/10 border-sky-500/50'
                      : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-white">
                      {pet.name}{' '}
                      <span className="text-xs font-mono text-sky-400">({pet.petCode})</span>
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                        pet.vaccineVerified
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                      }`}
                    >
                      {pet.vaccineVerified ? 'Verified' : 'Booster Due'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    {pet.breed} {pet.species} · {pet.ageMonths}m · {pet.weightKg} kg
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {selectedPet && (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
            <div>
              <p className="text-xs text-slate-400">Active Chart</p>
              <h3 className="text-base font-bold text-white">
                {selectedPet.name} ({selectedPet.petCode})
              </h3>
              <p className="text-xs text-slate-400">
                Owner: {selectedPet.ownerName} · {selectedPet.neighborhood}
              </p>
            </div>

            <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                <ShieldAlert className="w-3.5 h-3.5" />
                Documented Allergies
              </div>
              <p className="text-xs text-rose-200 mt-1">
                {selectedPet.allergies.length > 0
                  ? selectedPet.allergies.join(', ')
                  : 'No known drug allergies'}
              </p>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-400 mb-2">
                Committed Ledger ({selectedPet.medicalRecords.length})
              </p>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {selectedPet.medicalRecords.length === 0 ? (
                  <p className="text-xs text-slate-500 italic">No committed records yet.</p>
                ) : (
                  selectedPet.medicalRecords.map((rec) => (
                    <div
                      key={rec.recordId}
                      className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-xs"
                    >
                      <div className="flex items-center justify-between font-medium text-slate-200">
                        <span>{rec.vaccineOrProcedure}</span>
                        <span className="text-emerald-400">{rec.dosageMl} mL</span>
                      </div>
                      <p className="text-slate-400 mt-0.5">
                        Batch {rec.batchNumber} · Next due {rec.nextDueDate}
                      </p>
                      <p className="text-slate-500 mt-0.5">{rec.clinicalNotes}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* CENTER: Live Voice Ops & Strict Confirmation Gate */}
      <div className="lg:col-span-6 space-y-4">
        {/* Gemini Live Voice Console */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-sky-400" />
                <h2 className="text-base font-bold text-white">
                  Gemini Live Hands-Free Vet Agent
                </h2>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Bidirectional Vertex AI audio · Barge-in ready for noisy clinics
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`text-xs px-2.5 py-1 rounded-full font-medium border ${
                  liveStatus === 'interrupted'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                    : liveStatus === 'speaking'
                      ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/50'
                      : liveStatus === 'listening'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : liveStatus === 'connecting'
                          ? 'bg-sky-500/20 text-sky-300 border-sky-500/50'
                          : 'bg-slate-800 text-slate-400 border-slate-700'
                }`}
              >
                {liveStatus === 'interrupted'
                  ? '⚡ Barge-In Cut'
                  : liveStatus === 'speaking'
                    ? 'Agent Speaking (Interrupt Anytime)'
                    : liveStatus === 'listening'
                      ? 'Listening (AEC + Noise Filter)'
                      : liveStatus === 'connecting'
                        ? 'Connecting Vertex AI...'
                        : 'Mic Off'}
              </span>

              {!isConnected ? (
                <button
                  onClick={onStartVoice}
                  disabled={liveStatus === 'connecting'}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition disabled:opacity-50"
                >
                  <Mic className="w-4 h-4" />
                  Start Voice Visit
                </button>
              ) : (
                <button
                  onClick={onStopVoice}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-semibold text-sm transition"
                >
                  <MicOff className="w-4 h-4" />
                  End Voice
                </button>
              )}
            </div>
          </div>

          {liveError && (
            <div className="mb-3 p-3 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
              {liveError}
            </div>
          )}

          {/* Live Mic Waveform Bar */}
          <div className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5 mb-3">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Volume2 className="w-4 h-4 text-sky-400" />
              <span>Live PCM 16 kHz Input</span>
            </div>
            <div className="flex items-end gap-1 h-5">
              {levelBars.map((weight, idx) => {
                const heightPct = isConnected
                  ? Math.max(18, Math.min(100, Math.round(micLevel * weight * 130)))
                  : 15;
                return (
                  <div
                    key={idx}
                    style={{ height: `${heightPct}%` }}
                    className={`w-1.5 rounded-full transition-all duration-75 ${
                      liveStatus === 'interrupted'
                        ? 'bg-amber-400'
                        : isConnected
                          ? 'bg-sky-400'
                          : 'bg-slate-700'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Demo Voice Script Hints */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3 text-[11px]">
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2">
              <span className="font-semibold text-sky-400">1. Stage:</span>{' '}
              <span className="text-slate-300">
                "Stage FVRCP booster for PP-104, batch FX-204, 1.0 mL."
              </span>
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2">
              <span className="font-semibold text-amber-400">2. Barge-In:</span>{' '}
              <span className="text-slate-300">
                "Wait—change to 0.5 mL and add mild ear redness."
              </span>
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2">
              <span className="font-semibold text-emerald-400">3. Lock Gate:</span>{' '}
              <span className="text-slate-300">"Confirm commit."</span>
            </div>
          </div>

          {/* Live Transcript */}
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 h-40 overflow-y-auto space-y-2 text-xs">
            {transcripts.length === 0 ? (
              <p className="text-slate-500 text-center mt-12">
                Click <span className="text-sky-400 font-medium">Start Voice Visit</span> and speak
                to run the clinical confirmation workflow.
              </p>
            ) : (
              transcripts.map((t) => (
                <div key={t.id} className="flex gap-2">
                  <span className="text-[10px] text-slate-500 font-mono shrink-0 mt-0.5">
                    {t.timestamp}
                  </span>
                  <div>
                    <span
                      className={`font-semibold mr-1.5 ${
                        t.role === 'vet'
                          ? 'text-sky-400'
                          : t.role === 'agent'
                            ? 'text-indigo-300'
                            : 'text-amber-400'
                      }`}
                    >
                      {t.role === 'vet' ? 'Vet:' : t.role === 'agent' ? 'Gemini:' : 'System:'}
                    </span>
                    <span className="text-slate-200">{t.text}</span>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Optional Text Fallback Input when session is connected */}
          <form onSubmit={handleSendCommand} className="flex gap-2 mt-3">
            <input
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              disabled={!isConnected}
              placeholder={
                isConnected
                  ? 'Optional: type a command into the active Live session...'
                  : 'Start Voice Visit to enable live voice + text commands'
              }
              className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!isConnected || !commandInput.trim()}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs inline-flex items-center gap-1 disabled:opacity-40"
            >
              <Send className="w-3.5 h-3.5" />
              Send
            </button>
          </form>
        </div>

        {/* STRICT CONFIRMATION GATE CARD */}
        <div
          className={`rounded-xl border p-5 transition ${
            draft
              ? 'bg-amber-950/20 border-amber-500/50'
              : 'bg-slate-900 border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Lock className={`w-4 h-4 ${draft ? 'text-amber-400' : 'text-slate-500'}`} />
              <h2 className="text-sm font-bold text-white">
                Strict Confirmation Gate (Two-Phase Commit)
              </h2>
            </div>
            {draft ? (
              <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                DRAFT · AWAITING VET SIGN-OFF
              </span>
            ) : (
              <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-slate-800 text-slate-400">
                LEDGER LOCKED · NO OPEN DRAFT
              </span>
            )}
          </div>

          {!draft ? (
            <p className="text-xs text-slate-400">
              Voice tool calls can only stage a <code className="text-amber-300">DRAFT</code> here.
              The permanent medical ledger and Parent Pet Passport stay untouched until explicit
              clinician confirmation.
            </p>
          ) : (
            <div className="space-y-3">
              {draft.warnings.length > 0 && (
                <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/50 space-y-1">
                  {draft.warnings.map((w, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs text-rose-200">
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-950/80 border border-slate-800 rounded-lg p-3 text-xs">
                <div>
                  <span className="text-slate-400 block">Patient</span>
                  <span className="font-semibold text-white">
                    {draft.petName} ({draft.petCode})
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Procedure</span>
                  <span className="font-semibold text-white">{draft.vaccineOrProcedure}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Dosage / Batch</span>
                  <span className="font-semibold text-amber-300">
                    {draft.dosageMl} mL · {draft.batchNumber}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Next Due</span>
                  <span className="font-semibold text-white">{draft.nextDueDate}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/80 border border-slate-800 rounded-lg p-3 text-xs">
                <div>
                  <span className="text-slate-400">Clinical Notes: </span>
                  <span className="text-slate-200">{draft.clinicalNotes}</span>
                </div>
                <span className="font-mono text-[11px] text-sky-400">
                  Token: {draft.confirmationToken} · Barge-in edits: {draft.interruptionsCount}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-[11px] text-amber-300/90">
                  Say <strong>"Confirm commit"</strong> by voice, or click Approve & Lock:
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={handleManualCancel}
                    disabled={busyAction}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium"
                  >
                    <XCircle className="w-4 h-4" />
                    Discard Draft
                  </button>
                  <button
                    onClick={handleManualCommit}
                    disabled={busyAction}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Approve & Lock Record
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT: Immutable Audit Trail */}
      <div className="lg:col-span-3">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 h-full">
          <div className="flex items-center gap-2 mb-3">
            <FileCheck2 className="w-4 h-4 text-emerald-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Immutable Audit Trail
            </h2>
          </div>

          <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
            {snapshot.auditLogs.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
                Every lookup, staged draft, guardrail warning, barge-in edit, and commit is logged
                here.
              </p>
            ) : (
              snapshot.auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-xs"
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-semibold ${
                        log.action === 'RECORD_COMMITTED'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : log.action === 'SAFETY_WARNING_RAISED' ||
                              log.action === 'COMMIT_REJECTED'
                            ? 'bg-rose-500/20 text-rose-300'
                            : log.action === 'DRAFT_UPDATED_BARGE_IN'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-sky-500/20 text-sky-300'
                      }`}
                    >
                      {log.action}
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {new Date(log.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-slate-300 leading-relaxed">{log.details}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}