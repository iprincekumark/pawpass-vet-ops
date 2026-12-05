import { useCallback, useEffect, useState } from 'react';
import { PawPrint, RotateCcw, Stethoscope, UserCheck } from 'lucide-react';
import { ParentPassport } from './components/ParentPassport';
import { TelemetryBar } from './components/TelemetryBar';
import { VetOpsConsole } from './components/VetOpsConsole';
import { useGeminiLive } from './hooks/useGeminiLive';
import type { ClinicSnapshot } from './types';

export default function App() {
  const [activeTab, setActiveTab] = useState<'vet' | 'parent'>('vet');
  const [snapshot, setSnapshot] = useState<ClinicSnapshot | null>(null);
  const [selectedPetCode, setSelectedPetCode] = useState<string>('PP-104');

  const fetchState = useCallback(async () => {
    const res = await fetch('/api/state');
    const data: ClinicSnapshot = await res.json();
    setSnapshot(data);
  }, []);

  useEffect(() => {
    void fetchState();
  }, [fetchState]);

  const handleStateSync = useCallback((nextSnapshot: ClinicSnapshot) => {
    setSnapshot(nextSnapshot);
    if (nextSnapshot.activeDraft?.petCode) {
      setSelectedPetCode(nextSnapshot.activeDraft.petCode);
    }
  }, []);

  const live = useGeminiLive(handleStateSync);

  const handleResetDemo = async () => {
    live.stopSession();
    const res = await fetch('/api/demo/reset', { method: 'POST' });
    const data = await res.json();
    if (data.snapshot) setSnapshot(data.snapshot);
    setSelectedPetCode('PP-104');
  };

  if (!snapshot) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-300 text-sm">
        Loading PawPass Vet Ops Console...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Bar */}
      <header className="border-b border-slate-800 bg-slate-900/70 backdrop-blur sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/40 flex items-center justify-center">
              <PawPrint className="w-5 h-5 text-sky-400" />
            </div>
            <div>
              <h1 className="text-base font-bold text-white leading-tight">
                PawPass Vet Ops
              </h1>
              <p className="text-[11px] text-slate-400">
                Vertex AI Gemini Live · Confirmation-Gated Clinical Workflow
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-slate-950 p-1 rounded-xl border border-slate-800">
            <button
              onClick={() => setActiveTab('vet')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeTab === 'vet'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Stethoscope className="w-3.5 h-3.5" />
              Vet Clinic Ops
            </button>
            <button
              onClick={() => setActiveTab('parent')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeTab === 'parent'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              Parent Pet Passport
            </button>
          </div>

          <button
            onClick={handleResetDemo}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-5">
        <TelemetryBar
          metrics={snapshot.metrics}
          activeDraft={snapshot.activeDraft}
          sessionStartedAt={live.sessionStartedAt}
          liveBargeInCount={live.bargeInCount}
        />

        {activeTab === 'vet' ? (
          <VetOpsConsole
            snapshot={snapshot}
            selectedPetCode={selectedPetCode}
            onSelectPet={setSelectedPetCode}
            onRefreshState={fetchState}
            liveStatus={live.status}
            liveError={live.error}
            micLevel={live.micLevel}
            transcripts={live.transcripts}
            onStartVoice={live.startSession}
            onStopVoice={live.stopSession}
            onSendTextCommand={live.sendTextCommand}
          />
        ) : (
          <ParentPassport
            pets={snapshot.pets}
            selectedPetCode={selectedPetCode}
            onSelectPet={setSelectedPetCode}
          />
        )}
      </main>
    </div>
  );
}