import { useEffect, useState } from 'react';
import { CheckCircle2, Lock, MapPin, QrCode, ShieldCheck, Users } from 'lucide-react';
import type { MatchResponse, Pet } from '../types';

interface Props {
  pets: Pet[];
  selectedPetCode: string;
  onSelectPet: (petCode: string) => void;
}

export function ParentPassport({ pets, selectedPetCode, onSelectPet }: Props) {
  const [matchData, setMatchData] = useState<MatchResponse | null>(null);
  const [sentRequests, setSentRequests] = useState<Record<string, boolean>>({});

  const pet = pets.find((p) => p.petCode === selectedPetCode) || pets[0];

  useEffect(() => {
    if (!pet) return;
    let cancelled = false;
    fetch(`/api/matches/${pet.petCode}`)
      .then((r) => r.json())
      .then((data: MatchResponse) => {
        if (!cancelled) setMatchData(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pet?.petCode, pet?.vaccineVerified]);

  if (!pet) return null;

  return (
    <div className="space-y-5">
      {/* Pet Selector Strip */}
      <div className="flex flex-wrap gap-2">
        {pets.map((p) => (
          <button
            key={p.petCode}
            onClick={() => onSelectPet(p.petCode)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition ${
              p.petCode === pet.petCode
                ? 'bg-sky-500/15 border-sky-500 text-white'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            {p.name} ({p.petCode}) · {p.vaccineVerified ? 'Verified' : 'Pending Booster'}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Digital Pet Passport Card */}
        <div className="lg:col-span-5 bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800 rounded-2xl p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-sky-400 font-semibold">
                Universal Pet Digital ID
              </p>
              <h2 className="text-2xl font-bold text-white mt-1">{pet.name}</h2>
              <p className="text-xs text-slate-400">
                {pet.breed} {pet.species} · {pet.ageMonths} months · {pet.weightKg} kg
              </p>
            </div>

            <div className="p-3 rounded-xl bg-white text-slate-950 flex flex-col items-center">
              <QrCode className="w-12 h-12" />
              <span className="text-[10px] font-mono font-bold mt-1">{pet.petCode}</span>
            </div>
          </div>

          <div
            className={`p-3.5 rounded-xl border flex items-center gap-3 ${
              pet.vaccineVerified
                ? 'bg-emerald-500/15 border-emerald-500/40'
                : 'bg-amber-500/15 border-amber-500/40'
            }`}
          >
            {pet.vaccineVerified ? (
              <ShieldCheck className="w-6 h-6 text-emerald-400 shrink-0" />
            ) : (
              <Lock className="w-6 h-6 text-amber-400 shrink-0" />
            )}
            <div>
              <p
                className={`text-sm font-bold ${
                  pet.vaccineVerified ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {pet.vaccineVerified
                  ? 'VACCINE VERIFIED BY CLINIC'
                  : 'BOOSTER UPDATE REQUIRED'}
              </p>
              <p className="text-xs text-slate-300">
                {pet.vaccineVerified
                  ? 'Synced live from Vet Ops confirmation gate. Safe playdate discovery unlocked.'
                  : 'Complete a vet-confirmed commit in the Vet Clinic Ops tab to unlock nearby matches.'}
              </p>
            </div>
          </div>

          <div>
            <p className="text-xs text-slate-400 mb-2">Temperament & Care Profile</p>
            <div className="flex flex-wrap gap-1.5">
              {pet.temperament.map((tag) => (
                <span
                  key={tag}
                  className="text-xs px-2.5 py-1 rounded-full bg-slate-800 text-slate-200 border border-slate-700"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-400 mb-2">Verified Medical Passport</p>
            <div className="space-y-2">
              {pet.medicalRecords.map((rec) => (
                <div
                  key={rec.recordId}
                  className="p-3 rounded-lg bg-slate-900 border border-slate-800 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">{rec.vaccineOrProcedure}</span>
                    <span className="text-emerald-400 font-mono">{rec.dosageMl} mL</span>
                  </div>
                  <p className="text-slate-400 mt-1">
                    Batch: {rec.batchNumber} · Next Booster: {rec.nextDueDate}
                  </p>
                  <p className="text-slate-500 mt-0.5">
                    Signed by {rec.verifiedBy} · {rec.clinicalNotes}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Vaccine-Gated Nearby Matches */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-sky-400" />
              <div>
                <h3 className="text-base font-bold text-white">
                  Safe Nearby {pet.species} Parents (Within 3 km)
                </h3>
                <p className="text-xs text-slate-400">
                  Zone-only privacy · Strictly gated by clinic-verified vaccinations
                </p>
              </div>
            </div>
          </div>

          {matchData?.locked ? (
            <div className="p-8 rounded-xl bg-slate-950 border border-dashed border-amber-500/40 text-center space-y-2">
              <Lock className="w-8 h-8 text-amber-400 mx-auto" />
              <h4 className="text-sm font-bold text-amber-300">Playdate Discovery Locked</h4>
              <p className="text-xs text-slate-400 max-w-md mx-auto">{matchData.reason}</p>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">
                {matchData?.reason}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {matchData?.matches.map((m) => {
                  const requested = !!sentRequests[m.id];
                  return (
                    <div
                      key={m.id}
                      className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <h4 className="font-bold text-white text-sm">
                            {m.petName}{' '}
                            <span className="text-xs font-normal text-slate-400">
                              ({m.breed})
                            </span>
                          </h4>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            Vaccine Verified
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-sky-400" />
                          {m.distanceKm} km · {m.neighborhood}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          Parent: {m.ownerFirstName} · Age: {m.ageMonths}m
                        </p>
                        <div className="flex flex-wrap gap-1 mt-2">
                          {m.temperament.map((t) => (
                            <span
                              key={t}
                              className="text-[10px] px-2 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-800"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      </div>

                      <button
                        onClick={() =>
                          setSentRequests((prev) => ({ ...prev, [m.id]: true }))
                        }
                        disabled={requested}
                        className={`w-full py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition ${
                          requested
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                        }`}
                      >
                        {requested ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Intro Request Sent
                          </>
                        ) : (
                          'Send Slow-Intro Request'
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}