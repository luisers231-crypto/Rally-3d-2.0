import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Play,
  Settings,
  Car,
  Globe2,
  Sliders,
  Trophy,
} from 'lucide-react';
import { STAGES } from '../game/catalog/stages';
import { VEHICLES } from '../game/catalog/vehicles';
import {
  ChampionshipState,
  GameMode,
  ShakedownSetup,
  StageRecord,
  StageSpec,
  SurfaceType,
  VehicleSpec,
} from '../game/types';

interface GarageOverlayProps {
  gameMode: GameMode;
  onChangeGameMode: (m: GameMode) => void;
  selectedVehicle: VehicleSpec;
  onSelectVehicle: (v: VehicleSpec) => void;
  selectedStage: StageSpec;
  onSelectStage: (s: StageSpec) => void;
  setup: ShakedownSetup;
  onChangeSetup: (s: ShakedownSetup) => void;
  championship: ChampionshipState;
  records: Record<string, StageRecord>;
  onStartStage: () => void;
  onOpenOptions: () => void;
  onResetChampionship: () => void;
}

const SURFACE_NAME_ES: Record<SurfaceType, string> = {
  dry_asphalt: 'Asfalto Seco',
  wet_asphalt: 'Asfalto Mojado',
  compact_dirt: 'Tierra Compacta',
  loose_gravel: 'Grava Suelta',
  deep_mud: 'Barro Profundo',
  snow: 'Nieve',
  ice: 'Hielo',
};

function formatTime(s: number): string {
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  const hundredths = Math.floor((s % 1) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export const GarageOverlay: React.FC<GarageOverlayProps> = ({
  gameMode,
  onChangeGameMode,
  selectedVehicle,
  onSelectVehicle,
  selectedStage,
  onSelectStage,
  setup,
  onChangeSetup,
  championship,
  records,
  onStartStage,
  onOpenOptions,
  onResetChampionship,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [dockTab, setDockTab] = useState<'vehicles' | 'stages' | 'setup'>('vehicles');

  const modeTabs: { id: GameMode; label: string }[] = [
    { id: 'quick_stage', label: 'Etapa Rápida' },
    { id: 'championship', label: 'Campeonato' },
    { id: 'time_trial', label: 'Contrarreloj' },
    { id: 'shakedown', label: 'Shakedown' },
  ];

  const currentRecord = records[`${selectedStage.id}_${selectedVehicle.id}`];

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* TOP BAR CONTRACT: 3 ZONES */}
      <header className="pointer-events-auto flex items-center justify-between gap-8 px-6 py-4 bg-[#090B0F]/88 border-b border-white/10">
        {/* Zone 1: Single Brand Wordmark */}
        <div className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0">
          APEX RALLY
        </div>

        {/* Zone 2: Mode Navigation Links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          {modeTabs.map((m) => (
            <button
              key={m.id}
              onClick={() => onChangeGameMode(m.id)}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer ${
                gameMode === m.id
                  ? 'text-amber-400 border-b-2 border-amber-400 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {m.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={onOpenOptions}
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-800 border border-white/15 rounded-lg hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-amber-400" />
            Opciones
          </button>
        </div>
      </header>

      {/* Mobile mode switcher row */}
      <div className="pointer-events-auto md:hidden flex items-center justify-center gap-2 px-4 py-2 bg-[#090B0F]/85 border-b border-white/10 overflow-x-auto">
        {modeTabs.map((m) => (
          <button
            key={m.id}
            onClick={() => onChangeGameMode(m.id)}
            className={`px-3 py-1 rounded text-xs font-medium whitespace-nowrap shrink-0 ${
              gameMode === m.id ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-300'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* TOP-LEFT COMPACT VEHICLE & STAGE SUMMARY (Zero-Pill Unboxed Metadata) */}
      <div className="pointer-events-none px-6 pt-4 flex items-start justify-between">
        <div className="max-w-md space-y-1">
          <div className="text-xs text-amber-400 font-semibold">
            {selectedVehicle.category} · {selectedVehicle.chassisCode}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
            {selectedVehicle.name}
          </h1>
          <div className="text-xs text-slate-300">
            {selectedVehicle.horsepower} CV · {selectedVehicle.massKg} kg · Tracción AWD
          </div>
          <p className="text-xs text-slate-400 pt-1 leading-relaxed">
            {selectedVehicle.description}
          </p>
        </div>

        {/* Right Top Compact Stage Preview Text */}
        <div className="hidden sm:block text-right max-w-xs space-y-1">
          <div className="text-xs text-slate-400">
            Fecha {selectedStage.roundNumber} de 20 · {selectedStage.country}
          </div>
          <div className="font-display text-xl font-bold text-white">
            {selectedStage.eventName}
          </div>
          <div className="text-xs text-slate-300">
            {selectedStage.stageName} · {SURFACE_NAME_ES[selectedStage.primarySurface]} ·{' '}
            {selectedStage.lengthKm.toFixed(2)} km
          </div>
          {currentRecord && (
            <div className="text-xs text-emerald-400 font-mono-tabular">
              Mejor Tiempo: {formatTime(currentRecord.bestTimeS)}
            </div>
          )}
        </div>
      </div>

      {/* SPACER FOR UNOBSTRUCTED 3D CENTER */}
      <div className="flex-1" />

      {/* COLLAPSIBLE BOTTOM CONTROL DOCK */}
      <div className="pointer-events-auto flex flex-col items-center px-4 pb-4">
        <button
          onClick={() => setDockCollapsed((c) => !c)}
          className="flex items-center gap-1.5 px-4 py-1.5 rounded-t-lg border border-b-0 border-white/15 bg-[#0D1118]/94 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          {dockCollapsed ? 'Mostrar Garaje y Tramos' : 'Ocultar Panel (Vista 3D)'}
        </button>

        {!dockCollapsed && (
          <div className="w-full max-w-[1040px] rounded-xl border border-white/15 bg-[#0D1118]/94 shadow-2xl overflow-hidden">
            {/* Dock Toolbar + Primary Launch CTA */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-white/10 bg-[#090C11]">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setDockTab('vehicles')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    dockTab === 'vehicles'
                      ? 'bg-white/12 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Car className="w-3.5 h-3.5 text-amber-400" />
                  Vehículos (6)
                </button>
                <button
                  onClick={() => setDockTab('stages')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    dockTab === 'stages'
                      ? 'bg-white/12 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Globe2 className="w-3.5 h-3.5 text-amber-400" />
                  Calendario Mundial (20)
                </button>
                <button
                  onClick={() => setDockTab('setup')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    dockTab === 'setup'
                      ? 'bg-white/12 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5 text-amber-400" />
                  Setup AWD
                </button>
              </div>

              <div className="flex items-center gap-3">
                {gameMode === 'championship' && (
                  <div className="flex items-center gap-2 text-xs text-slate-300">
                    <Trophy className="w-3.5 h-3.5 text-amber-400" />
                    <span>
                      Ronda {championship.currentRoundIndex + 1}/20 ·{' '}
                      {championship.standings.find((s) => s.isPlayer)?.points ?? 0} pts
                    </span>
                    <button
                      onClick={onResetChampionship}
                      className="text-slate-400 hover:text-white underline cursor-pointer"
                    >
                      Reiniciar
                    </button>
                  </div>
                )}

                <button
                  onClick={onStartStage}
                  className="flex items-center gap-2 px-5 py-2 rounded-lg bg-amber-500 text-slate-950 font-display font-bold text-sm hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {gameMode === 'championship'
                    ? `Correr Ronda ${championship.currentRoundIndex + 1}`
                    : gameMode === 'time_trial'
                      ? 'Iniciar Contrarreloj'
                      : gameMode === 'shakedown'
                        ? 'Abrir Shakedown'
                        : 'Iniciar Tramo'}
                </button>
              </div>
            </div>

            {/* Dock Content Body */}
            <div className="p-4">
              {dockTab === 'vehicles' && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {VEHICLES.map((v) => {
                    const active = v.id === selectedVehicle.id;
                    return (
                      <button
                        key={v.id}
                        onClick={() => onSelectVehicle(v)}
                        className={`text-left rounded-lg border p-3 transition-colors cursor-pointer ${
                          active
                            ? 'border-amber-500 bg-amber-500/12'
                            : 'border-white/10 bg-[#141923] hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span
                            className="w-5 h-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: v.livery.primary }}
                          />
                          <span className="text-[10px] text-slate-400 font-mono-tabular">
                            #{v.livery.numberPlate}
                          </span>
                        </div>
                        <div className="font-display text-xs font-bold text-white truncate">
                          {v.name}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {v.horsepower} CV · {v.category.split(' ')[0]}
                        </div>
                        <div className="mt-2 h-1 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-amber-400"
                            style={{ width: `${v.stats.handling}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {dockTab === 'stages' && (
                <div className="flex gap-2.5 overflow-x-auto pb-1 rally-scroll">
                  {STAGES.map((st) => {
                    const active = st.id === selectedStage.id;
                    const completed =
                      gameMode === 'championship' &&
                      championship.completedRounds.includes(st.roundNumber);
                    return (
                      <button
                        key={st.id}
                        onClick={() => onSelectStage(st)}
                        className={`shrink-0 w-48 text-left rounded-lg border p-3 transition-colors cursor-pointer ${
                          active
                            ? 'border-amber-500 bg-amber-500/12'
                            : 'border-white/10 bg-[#141923] hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono-tabular">
                          <span>R{String(st.roundNumber).padStart(2, '0')} · {st.flagCode}</span>
                          {completed && <span className="text-emerald-400 font-semibold">OK</span>}
                        </div>
                        <div className="font-display text-sm font-bold text-white mt-0.5 truncate">
                          {st.country}
                        </div>
                        <div className="text-[11px] text-slate-300 truncate">{st.stageName}</div>
                        <div className="text-[10px] text-slate-400 mt-1.5">
                          {SURFACE_NAME_ES[st.primarySurface]} · {st.lengthKm.toFixed(1)} km
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {dockTab === 'setup' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div className="space-y-2 rounded-lg border border-white/10 bg-[#141923] p-3">
                    <div className="flex justify-between text-slate-300">
                      <span>Bloqueo Dif. Delantero</span>
                      <span className="font-mono-tabular text-amber-400">
                        {Math.round(setup.frontDiffLock * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.15}
                      max={0.95}
                      step={0.05}
                      value={setup.frontDiffLock}
                      onChange={(e) =>
                        onChangeSetup({ ...setup, frontDiffLock: Number(e.target.value) })
                      }
                      className="w-full accent-amber-500"
                    />
                    <div className="flex justify-between text-slate-300 pt-1">
                      <span>Bloqueo Dif. Central</span>
                      <span className="font-mono-tabular text-amber-400">
                        {Math.round(setup.centerDiffLock * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.15}
                      max={0.95}
                      step={0.05}
                      value={setup.centerDiffLock}
                      onChange={(e) =>
                        onChangeSetup({ ...setup, centerDiffLock: Number(e.target.value) })
                      }
                      className="w-full accent-amber-500"
                    />
                  </div>

                  <div className="space-y-2 rounded-lg border border-white/10 bg-[#141923] p-3">
                    <div className="flex justify-between text-slate-300">
                      <span>Bloqueo Dif. Trasero</span>
                      <span className="font-mono-tabular text-amber-400">
                        {Math.round(setup.rearDiffLock * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.15}
                      max={0.95}
                      step={0.05}
                      value={setup.rearDiffLock}
                      onChange={(e) =>
                        onChangeSetup({ ...setup, rearDiffLock: Number(e.target.value) })
                      }
                      className="w-full accent-amber-500"
                    />
                    <div className="flex justify-between text-slate-300 pt-1">
                      <span>Rigidez Suspensión</span>
                      <span className="font-mono-tabular text-amber-400">
                        {setup.suspensionStiffness.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.65}
                      max={1.35}
                      step={0.05}
                      value={setup.suspensionStiffness}
                      onChange={(e) =>
                        onChangeSetup({ ...setup, suspensionStiffness: Number(e.target.value) })
                      }
                      className="w-full accent-amber-500"
                    />
                  </div>

                  <div className="space-y-2 rounded-lg border border-white/10 bg-[#141923] p-3">
                    <div className="flex justify-between text-slate-300">
                      <span>Reparto de Frenada</span>
                      <span className="font-mono-tabular text-amber-400">
                        {Math.round(setup.brakeBias * 100)}% Del.
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.45}
                      max={0.75}
                      step={0.01}
                      value={setup.brakeBias}
                      onChange={(e) =>
                        onChangeSetup({ ...setup, brakeBias: Number(e.target.value) })
                      }
                      className="w-full accent-amber-500"
                    />
                    <div className="text-[11px] text-slate-400 pt-2">
                      Configuración lista para {selectedStage.country} ({SURFACE_NAME_ES[selectedStage.primarySurface]}).
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
