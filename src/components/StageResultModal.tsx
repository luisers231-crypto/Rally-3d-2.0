import React from 'react';
import { Trophy, RotateCcw, ArrowRight, Home } from 'lucide-react';
import { ChampionshipStanding, GameMode, StageSpec, VehicleSpec, VehicleTelemetry } from '../game/types';

interface StageResultModalProps {
  telemetry: VehicleTelemetry;
  stage: StageSpec;
  vehicle: VehicleSpec;
  gameMode: GameMode;
  bestTimeS: number | null;
  isNewBest: boolean;
  standings: ChampionshipStanding[];
  hasNextRound: boolean;
  onRetry: () => void;
  onNextRound: () => void;
  onExitToGarage: () => void;
}

function formatTime(s: number): string {
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  const hundredths = Math.floor((s % 1) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export const StageResultModal: React.FC<StageResultModalProps> = ({
  telemetry,
  stage,
  vehicle,
  gameMode,
  bestTimeS,
  isNewBest,
  standings,
  hasNextRound,
  onRetry,
  onNextRound,
  onExitToGarage,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-xl rounded-xl border border-white/15 bg-[#0F131A] p-6 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <div className="text-xs text-amber-400 font-semibold">
              Meta Alcanzada · {stage.eventName}
            </div>
            <h2 className="font-display text-2xl font-bold text-white mt-0.5">
              {stage.stageName}
            </h2>
            <div className="text-xs text-slate-400 mt-1">
              {vehicle.name} · {stage.country}
            </div>
          </div>
          <div className="text-right">
            <div className="font-display text-3xl font-bold text-white font-mono-tabular">
              {formatTime(telemetry.elapsedTimeS)}
            </div>
            {isNewBest ? (
              <div className="text-xs text-emerald-400 font-semibold mt-0.5">
                Nuevo Récord Personal (Fantasma guardado)
              </div>
            ) : bestTimeS !== null ? (
              <div className="text-xs text-slate-400 mt-0.5 font-mono-tabular">
                Mejor registro: {formatTime(bestTimeS)}
              </div>
            ) : null}
          </div>
        </div>

        {/* Sector Splits */}
        <div className="grid grid-cols-3 gap-3">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="rounded-lg border border-white/10 bg-[#151A23] p-3 text-center">
              <div className="text-xs text-slate-400">Sector {idx + 1}</div>
              <div className="font-mono-tabular text-base font-bold text-white mt-1">
                {telemetry.sectorSplits[idx] !== null
                  ? formatTime(telemetry.sectorSplits[idx]!)
                  : '--:--.--'}
              </div>
            </div>
          ))}
        </div>

        {/* Championship Standings */}
        {gameMode === 'championship' && standings.length > 0 && (
          <div className="rounded-lg border border-white/10 bg-[#151A23] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white mb-2.5">
              <Trophy className="w-4 h-4 text-amber-400" />
              Clasificación del Campeonato Mundial
            </div>
            <div className="space-y-1.5 text-xs">
              {standings.slice(0, 5).map((st, idx) => (
                <div
                  key={st.driverName}
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded ${
                    st.isPlayer ? 'bg-amber-500/20 text-amber-300 font-semibold' : 'text-slate-300'
                  }`}
                >
                  <span>
                    {idx + 1}. {st.driverName} · {st.teamCar}
                  </span>
                  <span className="font-mono-tabular">{st.points} pts</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          <button
            onClick={onExitToGarage}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-white/15 bg-slate-800 text-xs font-semibold text-white hover:bg-slate-700 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Parque de Asistencia
          </button>
          <button
            onClick={onRetry}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-white/15 bg-slate-800 text-xs font-semibold text-white hover:bg-slate-700 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Repetir Tramo
          </button>
          {gameMode === 'championship' && hasNextRound && (
            <button
              onClick={onNextRound}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold hover:bg-amber-400 cursor-pointer"
            >
              Siguiente País
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
