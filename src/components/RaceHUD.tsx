import React from 'react';
import { Camera, Pause, RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  CameraMode,
  InputDeviceMode,
  Pacenote,
  ShakedownSetup,
  SurfaceType,
  VehicleTelemetry,
} from '../game/types';
import { GeneratedStageData } from '../game/world/TrackSpline';

interface RaceHUDProps {
  telemetry: VehicleTelemetry;
  stageData: GeneratedStageData;
  cameraMode: CameraMode;
  countdownValue: number | null;
  isPaused: boolean;
  isShakedown: boolean;
  setup: ShakedownSetup;
  onChangeSetup: (s: ShakedownSetup) => void;
  onCycleCamera: () => void;
  onRecoverCar: () => void;
  onTogglePause: () => void;
  onRepairShakedown: () => void;
  activeInputDevice: Exclude<InputDeviceMode, 'auto'>;
}

const SURFACE_LABELS: Record<SurfaceType, string> = {
  dry_asphalt: 'Asfalto Seco',
  wet_asphalt: 'Asfalto Mojado',
  compact_dirt: 'Tierra Compacta',
  loose_gravel: 'Grava Suelta',
  deep_mud: 'Barro Profundo',
  snow: 'Nieve',
  ice: 'Hielo',
};

const CAMERA_LABELS: Record<CameraMode, string> = {
  chase: 'Persecución',
  aerial: 'Aérea',
  hood: 'Capó',
  bumper: 'Parachoques',
  cockpit: 'Cabina',
};

function formatTime(s: number): string {
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  const hundredths = Math.floor((s % 1) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

function PacenoteArrow({ note }: { note: Pacenote }) {
  const isLeft = note.direction === 'left';
  const isCrest = note.direction === 'crest';
  const color =
    note.severity <= 2
      ? '#EF4444'
      : note.severity <= 4
        ? '#F59E0B'
        : '#22C55E';

  if (isCrest) {
    return (
      <svg viewBox="0 0 48 48" className="w-11 h-11">
        <path
          d="M6 34 Q24 8 42 34"
          fill="none"
          stroke="#F59E0B"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path d="M24 12 L24 38" stroke="#F8FAFC" strokeWidth="3" strokeDasharray="4 4" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 48 48"
      className="w-11 h-11"
      style={{ transform: isLeft ? 'scaleX(-1)' : undefined }}
    >
      {note.isHairpin ? (
        <path
          d="M14 40 L14 16 C14 9 32 9 32 16 L32 34 M26 28 L32 35 L38 28"
          fill="none"
          stroke={color}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : note.severity <= 3 ? (
        <path
          d="M14 40 L14 22 Q14 12 32 12 M26 6 L34 12 L26 18"
          fill="none"
          stroke={color}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M18 40 L18 24 Q18 14 34 8 M26 6 L35 7 L31 15"
          fill="none"
          stroke={color}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

export const RaceHUD: React.FC<RaceHUDProps> = ({
  telemetry,
  stageData,
  cameraMode,
  countdownValue,
  isPaused,
  isShakedown,
  setup,
  onChangeSetup,
  onCycleCamera,
  onRecoverCar,
  onTogglePause,
  onRepairShakedown,
  activeInputDevice,
}) => {
  const [showShakedownPanel, setShowShakedownPanel] = React.useState(isShakedown);

  // Build SVG Minimap polyline path once per stage
  const minimapData = React.useMemo(() => {
    const { minX, maxX, minZ, maxZ, samples } = stageData;
    const spanX = Math.max(10, maxX - minX);
    const spanZ = Math.max(10, maxZ - minZ);
    const scale = 96 / Math.max(spanX, spanZ);
    const offsetX = (116 - spanX * scale) * 0.5;
    const offsetZ = (116 - spanZ * scale) * 0.5;

    const toSvg = (x: number, z: number) => ({
      sx: offsetX + (x - minX) * scale,
      sy: offsetZ + (z - minZ) * scale,
    });

    const pts: string[] = [];
    for (let i = 0; i < samples.length; i += 6) {
      const p = toSvg(samples[i].position.x, samples[i].position.z);
      pts.push(`${p.sx.toFixed(1)},${p.sy.toFixed(1)}`);
    }
    const endSample = samples[samples.length - 1];
    const endP = toSvg(endSample.position.x, endSample.position.z);

    return {
      polyline: pts.join(' '),
      endP,
      toSvg,
    };
  }, [stageData]);

  const carSvg = minimapData.toSvg(telemetry.carX, telemetry.carZ);
  const ghostSvg =
    telemetry.ghostX !== null && telemetry.ghostZ !== null
      ? minimapData.toSvg(telemetry.ghostX, telemetry.ghostZ)
      : null;

  // LED Shift Bar (12 segments)
  const rpmRatio = Math.min(1, telemetry.rpm / telemetry.maxRpm);
  const activeLeds = Math.round(rpmRatio * 12);

  const damageSeverity = (val: number) =>
    val > 0.65 ? 'text-red-400' : val > 0.25 ? 'text-amber-400' : 'text-emerald-400';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4 w-full max-w-full box-border overflow-hidden">
      {/* TOP BAR ROW */}
      <div className="flex items-start justify-between gap-2 sm:gap-4 w-full min-w-0">
        {/* Top-Left: Timer, Splits & Stage Progress */}
        <div className="pointer-events-auto rounded-xl border border-white/12 bg-[#0B0E14]/90 px-3.5 py-2.5 w-[205px] sm:w-[225px] shrink-0">
          <div className="flex items-baseline justify-between gap-4">
            <span className="font-display text-2xl font-bold tracking-tight text-white font-mono-tabular">
              {formatTime(telemetry.elapsedTimeS)}
            </span>
            <span className="text-xs text-slate-400">
              {stageData.spec.country} · S{telemetry.currentSector}
            </span>
          </div>

          {/* Progress Bar with Sector markers */}
          <div className="relative h-2 bg-slate-800 rounded-full mt-2 overflow-hidden">
            <div
              className="h-full bg-amber-500 transition-transform duration-75 origin-left"
              style={{ width: `${Math.round(telemetry.progress * 100)}%` }}
            />
            <div className="absolute top-0 bottom-0 left-1/3 w-0.5 bg-white/40" />
            <div className="absolute top-0 bottom-0 left-2/3 w-0.5 bg-white/40" />
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-300 mt-2 font-mono-tabular">
            <span>
              {(telemetry.distanceM / 1000).toFixed(2)} / {stageData.spec.lengthKm.toFixed(2)} km
            </span>
            <span className="text-amber-400">{SURFACE_LABELS[telemetry.currentSurface]}</span>
          </div>

          {/* Splits Row */}
          <div className="grid grid-cols-3 gap-1.5 mt-2 pt-2 border-t border-white/10 text-[11px] font-mono-tabular">
            {[0, 1, 2].map((idx) => {
              const split = telemetry.sectorSplits[idx];
              const delta = telemetry.sectorDeltas[idx];
              return (
                <div key={idx} className="text-center">
                  <div className="text-slate-500">S{idx + 1}</div>
                  <div className="text-slate-200">{split !== null ? formatTime(split) : '--:--.--'}</div>
                  {delta !== null && (
                    <div className={delta <= 0 ? 'text-emerald-400' : 'text-red-400'}>
                      {delta <= 0 ? '' : '+'}
                      {delta.toFixed(2)}s
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Top-Center: Dynamic Co-Driver Pacenotes */}
        <div className="flex flex-col items-center gap-2 min-w-0 flex-1 max-w-[380px]">
          {telemetry.activePacenote ? (
            <div className="rounded-xl border border-white/15 bg-[#0B0E14]/92 px-3.5 py-2 flex items-center gap-3 w-full shadow-xl">
              <div className="flex items-center justify-center rounded-lg bg-slate-900/90 border border-white/10 p-1.5">
                <PacenoteArrow note={telemetry.activePacenote} />
              </div>
              <div>
                <div className="font-display text-lg font-bold text-white leading-tight">
                  {telemetry.activePacenote.labelEs}
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-300 mt-0.5 font-mono-tabular">
                  <span>En {telemetry.pacenoteDistanceM} m</span>
                  {telemetry.activePacenote.dontCut && (
                    <span className="text-red-400 font-semibold">· NO CORTAR</span>
                  )}
                  {telemetry.activePacenote.surfaceWarning === 'ice' && (
                    <span className="text-sky-300 font-semibold">· HIELO</span>
                  )}
                  {telemetry.activePacenote.surfaceWarning === 'water' && (
                    <span className="text-cyan-400 font-semibold">· AGUA</span>
                  )}
                </div>
              </div>
              {telemetry.nextPacenote && (
                <div className="hidden md:flex flex-col items-end pl-3 border-l border-white/10 text-xs text-slate-400">
                  <span>Luego</span>
                  <span className="text-slate-200 font-medium whitespace-nowrap">
                    {telemetry.nextPacenote.labelEs}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-white/10 bg-[#0B0E14]/80 px-4 py-2 text-xs text-slate-300">
              {stageData.spec.stageName} · Recta Limpia
            </div>
          )}

          {telemetry.offTrack && (
            <div className="rounded-md bg-red-600/90 px-3 py-1 text-xs font-semibold text-white">
              Fuera de pista · Pulsa R para recuperar (+3.0s)
            </div>
          )}
        </div>

        {/* Top-Right: Minimap & Action Controls */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex items-center gap-1.5">
            {isShakedown && (
              <button
                onClick={() => setShowShakedownPanel((v) => !v)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 bg-[#0B0E14]/90 text-xs font-semibold text-amber-400 hover:bg-white/10 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Setup
              </button>
            )}
            <button
              onClick={onCycleCamera}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 bg-[#0B0E14]/90 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
              title="Cambiar cámara (C)"
            >
              <Camera className="w-3.5 h-3.5 text-amber-400" />
              {CAMERA_LABELS[cameraMode]}
            </button>
            <button
              onClick={onRecoverCar}
              className="p-2 rounded-lg border border-white/15 bg-[#0B0E14]/90 text-slate-200 hover:bg-white/10 cursor-pointer"
              title="Recuperar vehículo (R)"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              onClick={onTogglePause}
              className="p-2 rounded-lg border border-white/15 bg-[#0B0E14]/90 text-slate-200 hover:bg-white/10 cursor-pointer"
              title="Pausa (ESC)"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {/* Minimap */}
          <div className="hidden sm:block rounded-xl border border-white/12 bg-[#0B0E14]/88 p-2">
            <svg width="116" height="116" viewBox="0 0 116 116">
              <polyline
                points={minimapData.polyline}
                fill="none"
                stroke="#475569"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx={minimapData.endP.sx} cy={minimapData.endP.sy} r="4" fill="#EF4444" />
              {ghostSvg && <circle cx={ghostSvg.sx} cy={ghostSvg.sy} r="4" fill="#38BDF8" />}
              <circle cx={carSvg.sx} cy={carSvg.sy} r="5" fill="#F59E0B" stroke="#0F172A" strokeWidth="1.5" />
            </svg>
          </div>
        </div>
      </div>

      {/* CENTER COUNTDOWN OVERLAY */}
      {countdownValue !== null && (
        <div className="fixed inset-0 flex items-center justify-center pointer-events-none">
          <div className="rounded-2xl border border-amber-500/40 bg-[#0B0E14]/92 px-10 py-6 text-center shadow-2xl">
            <div className="text-xs text-slate-400 mb-1">{stageData.spec.eventName}</div>
            <div className="font-display text-6xl font-bold text-amber-400 font-mono-tabular">
              {countdownValue > 0 ? countdownValue : 'SALIDA'}
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM ROW: Shakedown Live Tuning (Left) + WRC Tachometer & Damage (Right) */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom-Left: Shakedown Panel OR FFB/Suspension live bar */}
        <div className="pointer-events-auto">
          {showShakedownPanel ? (
            <div className="rounded-xl border border-white/15 bg-[#0B0E14]/92 p-4 w-72 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-white text-sm">Setup Shakedown</span>
                <button
                  onClick={onRepairShakedown}
                  className="text-amber-400 hover:underline font-semibold cursor-pointer"
                >
                  Reparar Coche
                </button>
              </div>
              <div>
                <div className="flex justify-between text-slate-300">
                  <span>Dif. Central</span>
                  <span className="font-mono-tabular">{Math.round(setup.centerDiffLock * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={0.95}
                  step={0.05}
                  value={setup.centerDiffLock}
                  onChange={(e) => onChangeSetup({ ...setup, centerDiffLock: Number(e.target.value) })}
                  className="w-full accent-amber-500"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-300">
                  <span>Dif. Trasero</span>
                  <span className="font-mono-tabular">{Math.round(setup.rearDiffLock * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={0.95}
                  step={0.05}
                  value={setup.rearDiffLock}
                  onChange={(e) => onChangeSetup({ ...setup, rearDiffLock: Number(e.target.value) })}
                  className="w-full accent-amber-500"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-300">
                  <span>Rigidez Suspensión</span>
                  <span className="font-mono-tabular">{setup.suspensionStiffness.toFixed(2)}x</span>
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
            </div>
          ) : (
            activeInputDevice !== 'touch' && (
              <div className="hidden md:block rounded-xl border border-white/12 bg-[#0B0E14]/88 px-3.5 py-2.5 text-[11px] text-slate-300 space-y-1.5">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-slate-400">Suspensión</span>
                  <div className="flex items-center gap-1">
                    {telemetry.suspensionCompression.map((c, idx) => (
                      <div key={idx} className="w-2 h-5 bg-slate-800 rounded-sm overflow-hidden flex items-end">
                        <div
                          className="w-full bg-amber-400"
                          style={{ height: `${Math.round(c * 100)}%` }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
                {activeInputDevice === 'wheel' && (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-400">FFB</span>
                    <div className="w-20 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-cyan-400"
                        style={{ width: `${Math.round(Math.abs(telemetry.ffbTorque) * 100)}%` }}
                      />
                    </div>
                  </div>
                )}
                <div className="text-slate-400">
                  {telemetry.fps} FPS · {activeInputDevice.toUpperCase()}
                </div>
              </div>
            )
          )}
        </div>

        {/* Bottom-Right: Modern WRC Speedometer, LED Shift Bar, Gear & Damage */}
        {activeInputDevice !== 'touch' && (
          <div className="rounded-xl border border-white/15 bg-[#0B0E14]/92 px-4 py-3 w-[225px] sm:w-[245px] shrink-0 shadow-2xl">
            {/* LED Shift Strip */}
            <div className="grid grid-cols-12 gap-1 mb-2.5">
              {Array.from({ length: 12 }).map((_, i) => {
                const lit = i < activeLeds;
                const ledColor =
                  i < 6 ? 'bg-emerald-400' : i < 9 ? 'bg-amber-400' : 'bg-red-500';
                return (
                  <div
                    key={i}
                    className={`h-2 rounded-xs ${lit ? ledColor : 'bg-slate-800'}`}
                  />
                );
              })}
            </div>

            <div className="flex items-end justify-between gap-4">
              <div>
                <div className="font-display text-5xl font-bold text-white leading-none font-mono-tabular">
                  {telemetry.speedKmh}
                </div>
                <div className="text-[11px] text-slate-400 mt-1 font-mono-tabular">
                  KM/H · {telemetry.rpm} RPM
                </div>
              </div>

              <div className="flex flex-col items-end">
                <div className="w-12 h-12 rounded-lg border border-amber-500/40 bg-slate-900 flex items-center justify-center font-display text-3xl font-bold text-amber-400 font-mono-tabular">
                  {telemetry.gear === -1 ? 'R' : telemetry.gear === 0 ? 'N' : telemetry.gear}
                </div>
              </div>
            </div>

            {/* Throttle & Brake Bars + Compact Damage Readout */}
            <div className="grid grid-cols-2 gap-2 mt-3">
              <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-400"
                  style={{ width: `${Math.round(telemetry.throttle * 100)}%` }}
                />
              </div>
              <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-red-500"
                  style={{ width: `${Math.round(telemetry.brake * 100)}%` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] mt-2.5 pt-2 border-t border-white/10 font-mono-tabular">
              <span className={damageSeverity(telemetry.damage.engine)}>
                MOT {Math.round((1 - telemetry.damage.engine) * 100)}%
              </span>
              <span className={damageSeverity(telemetry.damage.tires)}>
                NEU {Math.round((1 - telemetry.damage.tires) * 100)}%
              </span>
              <span className={damageSeverity(telemetry.damage.aero)}>
                AER {Math.round((1 - telemetry.damage.aero) * 100)}%
              </span>
              <span className={damageSeverity(telemetry.damage.steering)}>
                DIR {Math.round((1 - telemetry.damage.steering) * 100)}%
              </span>
            </div>
          </div>
        )}
      </div>

      {/* PAUSE MODAL */}
      {isPaused && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-xl border border-white/15 bg-[#0F131A] p-6 text-center space-y-4">
            <h3 className="font-display text-2xl font-bold text-white">Tramo en Pausa</h3>
            <p className="text-xs text-slate-400">
              {stageData.spec.eventName} · {stageData.spec.stageName}
            </p>
            <div className="flex flex-col gap-2.5 pt-2">
              <button
                onClick={onTogglePause}
                className="w-full py-2.5 rounded-lg bg-amber-500 text-slate-950 font-semibold text-sm hover:bg-amber-400 cursor-pointer"
              >
                Reanudar Tramo
              </button>
              <button
                onClick={onRecoverCar}
                className="w-full py-2.5 rounded-lg bg-slate-800 text-white font-semibold text-sm hover:bg-slate-700 cursor-pointer"
              >
                Recuperar Coche a Pista
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
