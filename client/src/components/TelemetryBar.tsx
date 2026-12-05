import { useEffect, useState } from 'react';
import { Clock, ShieldCheck, TrendingDown, Zap } from 'lucide-react';
import type { ClinicalDraft, MetricsSummary } from '../types';

interface Props {
  metrics: MetricsSummary;
  activeDraft: ClinicalDraft | null;
  sessionStartedAt: number | null;
  liveBargeInCount: number;
}

function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

export function TelemetryBar({
  metrics,
  activeDraft,
  sessionStartedAt,
  liveBargeInCount,
}: Props) {
  const [elapsedSec, setElapsedSec] = useState(0);

  const timerOrigin = activeDraft?.visitStartedAt || sessionStartedAt;

  useEffect(() => {
    if (!timerOrigin) {
      setElapsedSec(0);
      return;
    }
    const tick = () => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - timerOrigin) / 1000)));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [timerOrigin]);

  const totalInterruptions = metrics.totalInterruptionsHandled + liveBargeInCount;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
        <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
          <span>Active Visit Timer</span>
          <Clock className="w-4 h-4 text-sky-400" />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold text-white tabular-nums">
            {timerOrigin ? formatSeconds(elapsedSec) : formatSeconds(metrics.avgDurationSeconds)}
          </span>
          <span className="text-xs text-slate-400">
            vs {formatSeconds(metrics.manualBaselineSeconds)} manual
          </span>
        </div>
        <p className="text-[11px] text-sky-400 mt-1">
          {timerOrigin ? 'Encounter stopwatch running' : `Avg across ${metrics.completedVisits} visits`}
        </p>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
        <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
          <span>Clinic Time Reduction</span>
          <TrendingDown className="w-4 h-4 text-emerald-400" />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold text-emerald-400">{metrics.percentReduction}%</span>
          <span className="text-xs text-slate-400">
            (~{formatSeconds(metrics.avgTimeSavedSeconds)} saved/visit)
          </span>
        </div>
        <p className="text-[11px] text-slate-400 mt-1">
          Benchmark: 4m 30s booklet + EMR entry
        </p>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
        <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
          <span>Projected Daily Savings</span>
          <ShieldCheck className="w-4 h-4 text-indigo-400" />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold text-indigo-300">
            {metrics.projectedHoursSavedPer25Visits} hrs
          </span>
          <span className="text-xs text-slate-400">/ vet / day</span>
        </div>
        <p className="text-[11px] text-slate-400 mt-1">
          Based on 25 outpatient visits per day
        </p>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
        <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
          <span>Noisy-Clinic Barge-Ins</span>
          <Zap className="w-4 h-4 text-amber-400" />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold text-amber-300">{totalInterruptions}</span>
          <span className="text-xs text-slate-400">interruptions handled</span>
        </div>
        <p className="text-[11px] text-amber-400/90 mt-1">
          Zero-lag audio flush + live draft patch
        </p>
      </div>
    </div>
  );
}