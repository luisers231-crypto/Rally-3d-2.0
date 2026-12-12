import React, { useCallback, useEffect, useRef, useState } from 'react';
import { STAGES } from './game/catalog/stages';
import { VEHICLES } from './game/catalog/vehicles';
import { RallyAudioEngine } from './game/audio/RallyAudioEngine';
import { RallyRenderer } from './game/graphics/RallyRenderer';
import { InputManager } from './game/input/InputManager';
import { VehiclePhysics } from './game/physics/VehiclePhysics';
import {
  CameraMode,
  ChampionshipStanding,
  ChampionshipState,
  GameMode,
  GraphicsQuality,
  InputSettings,
  ShakedownSetup,
  StageRecord,
  StageSpec,
  VehicleSpec,
  VehicleTelemetry,
} from './game/types';
import { GeneratedStageData, generateStageSpline } from './game/world/TrackSpline';
import { GarageOverlay } from './components/GarageOverlay';
import { OptionsModal } from './components/OptionsModal';
import { RaceHUD } from './components/RaceHUD';
import { StageResultModal } from './components/StageResultModal';
import { TouchOverlay } from './components/TouchOverlay';

const STORAGE_RECORDS_KEY = 'apex_rally_records_v1';
const STORAGE_CHAMPIONSHIP_KEY = 'apex_rally_championship_v1';

const DEFAULT_INPUT_SETTINGS: InputSettings = {
  mode: 'auto',
  detectedDevice: typeof window !== 'undefined' && 'ontouchstart' in window ? 'touch' : 'keyboard',
  touchLayout: 'buttons',
  wheelMaxAngleDeg: 540,
  ffbStrength: 0.75,
  rumbleEnabled: true,
  steeringSensitivity: 1.0,
  autoTransmission: true,
  keyBindings: {
    throttle: 'KeyW',
    brake: 'KeyS',
    steerLeft: 'KeyA',
    steerRight: 'KeyD',
    handbrake: 'Space',
    shiftUp: 'KeyE',
    shiftDown: 'KeyQ',
    camera: 'KeyC',
    resetCar: 'KeyR',
  },
};

function createInitialChampionship(vehicleId: string): ChampionshipState {
  const standings: ChampionshipStanding[] = [
    { driverName: 'Tú (Piloto)', teamCar: vehicleId, points: 0, isPlayer: true },
    { driverName: 'K. Rovanperä', teamCar: 'HANSEN i25 N-Spec', points: 0 },
    { driverName: 'T. Neuville', teamCar: 'VORTEX LYNX RS-Hybrid', points: 0 },
    { driverName: 'S. Ogier', teamCar: 'LUMIÈRE C4-R Evo', points: 0 },
    { driverName: 'O. Tänak', teamCar: 'KRONOS VECTRA RS2', points: 0 },
  ];
  return {
    active: true,
    vehicleId,
    currentRoundIndex: 0,
    completedRounds: [],
    stageTimes: {},
    standings,
  };
}

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);

  // App Flow State
  const [screen, setScreen] = useState<'garage' | 'racing'>('garage');
  const [gameMode, setGameMode] = useState<GameMode>('quick_stage');
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleSpec>(VEHICLES[0]);
  const [selectedStage, setSelectedStage] = useState<StageSpec>(STAGES[0]);
  const [setup, setSetup] = useState<ShakedownSetup>({ ...VEHICLES[0].defaultSetup });

  const [quality, setQuality] = useState<GraphicsQuality>('High');
  const [inputSettings, setInputSettings] = useState<InputSettings>(DEFAULT_INPUT_SETTINGS);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [speechEnabled, setSpeechEnabled] = useState(true);

  const [cameraMode, setCameraMode] = useState<CameraMode>('chase');
  const [countdownValue, setCountdownValue] = useState<number | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [telemetry, setTelemetry] = useState<VehicleTelemetry | null>(null);
  const [stageFinished, setStageFinished] = useState(false);
  const [isNewBest, setIsNewBest] = useState(false);

  // Persistent Records & Championship (localStorage for single-player progress)
  const [records, setRecords] = useState<Record<string, StageRecord>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_RECORDS_KEY);
      return raw ? (JSON.parse(raw) as Record<string, StageRecord>) : {};
    } catch {
      return {};
    }
  });

  const [championship, setChampionship] = useState<ChampionshipState>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_CHAMPIONSHIP_KEY);
      return raw ? (JSON.parse(raw) as ChampionshipState) : createInitialChampionship(VEHICLES[0].id);
    } catch {
      return createInitialChampionship(VEHICLES[0].id);
    }
  });

  // Mutable engine refs for zero-restart WebGL loop
  const rendererRef = useRef<RallyRenderer | null>(null);
  const inputManagerRef = useRef<InputManager | null>(null);
  const audioRef = useRef<RallyAudioEngine | null>(null);
  const physicsRef = useRef<VehiclePhysics | null>(null);
  const stageDataRef = useRef<GeneratedStageData | null>(null);

  const screenRef = useRef(screen);
  screenRef.current = screen;
  const pausedRef = useRef(isPaused);
  pausedRef.current = isPaused;
  const countdownRef = useRef<number | null>(countdownValue);
  countdownRef.current = countdownValue;
  const stageFinishedRef = useRef(stageFinished);
  stageFinishedRef.current = stageFinished;
  const gameModeRef = useRef(gameMode);
  gameModeRef.current = gameMode;
  const selectedVehicleRef = useRef(selectedVehicle);
  selectedVehicleRef.current = selectedVehicle;
  const selectedStageRef = useRef(selectedStage);
  selectedStageRef.current = selectedStage;
  const inputSettingsRef = useRef(inputSettings);
  inputSettingsRef.current = inputSettings;

  const finalizeStageResult = useCallback((finalTel: VehicleTelemetry) => {
    const st = selectedStageRef.current;
    const veh = selectedVehicleRef.current;
    const key = `${st.id}_${veh.id}`;
    const phys = physicsRef.current;

    setRecords((prev) => {
      const existing = prev[key];
      const beatBest = !existing || finalTel.elapsedTimeS < existing.bestTimeS;
      setIsNewBest(beatBest);

      if (!beatBest) return prev;
      const updatedRecord: StageRecord = {
        stageId: st.id,
        vehicleId: veh.id,
        bestTimeS: finalTel.elapsedTimeS,
        sectorTimes: [
          finalTel.sectorSplits[0] ?? finalTel.elapsedTimeS * 0.33,
          finalTel.sectorSplits[1] ?? finalTel.elapsedTimeS * 0.66,
          finalTel.elapsedTimeS,
        ],
        ghost: phys ? phys.ghostRecording.slice(0, 1800) : [],
      };
      const next = { ...prev, [key]: updatedRecord };
      try {
        localStorage.setItem(STORAGE_RECORDS_KEY, JSON.stringify(next));
      } catch {
        // ignore quota limits
      }
      return next;
    });

    if (gameModeRef.current === 'championship') {
      setChampionship((prev) => {
        if (prev.completedRounds.includes(st.roundNumber)) return prev;
        // Award WRC style points (25, 18, 15, 12, 10) based on pace vs par time
        const parTimeS = st.lengthKm * 46;
        const playerPos =
          finalTel.elapsedTimeS <= parTimeS
            ? 0
            : finalTel.elapsedTimeS <= parTimeS * 1.12
              ? 1
              : finalTel.elapsedTimeS <= parTimeS * 1.25
                ? 2
                : 3;
        const ptsTable = [25, 18, 15, 12, 10];
        const aiPts = ptsTable.filter((_, idx) => idx !== playerPos);
        let aiCursor = 0;

        const nextStandings = prev.standings
          .map((s) => {
            if (s.isPlayer) {
              return { ...s, teamCar: veh.name, points: s.points + ptsTable[playerPos] };
            }
            const earned = aiPts[aiCursor++] ?? 8;
            return { ...s, points: s.points + earned };
          })
          .sort((a, b) => b.points - a.points);

        const next: ChampionshipState = {
          ...prev,
          completedRounds: [...prev.completedRounds, st.roundNumber],
          stageTimes: { ...prev.stageTimes, [st.id]: finalTel.elapsedTimeS },
          currentRoundIndex: Math.min(STAGES.length - 1, prev.currentRoundIndex + 1),
          standings: nextStandings,
        };
        try {
          localStorage.setItem(STORAGE_CHAMPIONSHIP_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    }
  }, []);

  // Initialize WebGL Renderer, InputManager & AudioEngine once
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const renderer = new RallyRenderer(host, quality);
    rendererRef.current = renderer;

    const inputMgr = new InputManager(inputSettingsRef.current, (detected) => {
      setInputSettings((prev) => ({ ...prev, detectedDevice: detected }));
    });
    inputManagerRef.current = inputMgr;

    const audio = new RallyAudioEngine();
    audioRef.current = audio;

    renderer.enterGarageShowroom(selectedVehicleRef.current);

    let uiThrottle = 0;
    let fpsAccumulator = 0;
    let fpsFrames = 0;
    let currentFps = 60;

    renderer.startLoop((dt) => {
      fpsAccumulator += dt;
      fpsFrames++;
      if (fpsAccumulator >= 0.5) {
        currentFps = Math.round(fpsFrames / fpsAccumulator);
        fpsAccumulator = 0;
        fpsFrames = 0;
      }

      if (screenRef.current === 'garage') {
        const previewCtrl = inputMgr.poll('dry_asphalt', 0, false);
        renderer.updateGarageFrame(dt, -previewCtrl.steer * 0.45);
        audio.updateTelemetryAudio(1200, 8500, 0, 0, 'dry_asphalt', false, false);
        return;
      }

      const phys = physicsRef.current;
      if (!phys) return;

      if (pausedRef.current || stageFinishedRef.current) {
        audio.updateTelemetryAudio(1200, 8500, 0, 0, 'dry_asphalt', false, false);
        return;
      }

      const latestInput = inputMgr.poll(
        selectedStageRef.current.primarySurface,
        Math.hypot(phys.velocity.x, phys.velocity.z) * 3.6,
        phys.isAirborne,
      );

      if (latestInput.cameraPressed) {
        const nextCam = renderer.cycleCameraMode();
        setCameraMode(nextCam);
      }

      const tel = phys.step(dt, latestInput, countdownRef.current !== null, currentFps);
      const ghostPose = phys.sampleGhostAt(phys.elapsedTimeS);

      renderer.updateRaceFrame(
        dt,
        tel,
        phys.position,
        phys.yaw,
        phys.wheelSpinAngle,
        phys.steerAngleRad,
        ghostPose,
      );

      audio.updateTelemetryAudio(
        tel.rpm,
        tel.maxRpm,
        tel.throttle,
        tel.speedKmh,
        tel.currentSurface,
        tel.isAirborne,
        true,
      );

      uiThrottle += dt;
      if (uiThrottle >= 0.045 || phys.finished) {
        uiThrottle = 0;
        setTelemetry(tel);
      }

      if (phys.finished && !stageFinishedRef.current) {
        stageFinishedRef.current = true;
        setStageFinished(true);
        finalizeStageResult(tel);
      }
    });

    const onResize = () => {
      renderer.resize(host.clientWidth || window.innerWidth, host.clientHeight || window.innerHeight);
    };
    const resizeObs = new ResizeObserver(onResize);
    resizeObs.observe(host);

    const onGlobalKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && screenRef.current === 'racing' && !stageFinishedRef.current) {
        setIsPaused((p) => !p);
      }
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onGlobalKey);

    return () => {
      resizeObs.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onGlobalKey);
      inputMgr.dispose();
      renderer.dispose();
    };
  }, [finalizeStageResult]);

  // Countdown Timer Effect
  useEffect(() => {
    if (screen !== 'racing' || countdownValue === null) return;
    if (countdownValue === 0) {
      const t = window.setTimeout(() => setCountdownValue(null), 650);
      return () => clearTimeout(t);
    }
    const t = window.setTimeout(() => setCountdownValue((v) => (v !== null ? v - 1 : null)), 950);
    return () => clearTimeout(t);
  }, [screen, countdownValue]);

  const handleSelectVehicle = (v: VehicleSpec) => {
    setSelectedVehicle(v);
    setSetup({ ...v.defaultSetup });
    if (screen === 'garage') {
      rendererRef.current?.enterGarageShowroom(v);
    }
  };

  const handleChangeQuality = (q: GraphicsQuality) => {
    setQuality(q);
    rendererRef.current?.setQuality(q, stageDataRef.current ?? undefined);
  };

  const handleChangeInputSettings = (next: InputSettings) => {
    setInputSettings(next);
    inputManagerRef.current?.updateSettings(next);
    physicsRef.current?.setAutoTransmission(next.autoTransmission);
  };

  const handleToggleMuted = (m: boolean) => {
    setMuted(m);
    audioRef.current?.setMuted(m);
  };

  const handleToggleSpeech = (s: boolean) => {
    setSpeechEnabled(s);
    audioRef.current?.setSpeechEnabled(s);
  };

  const launchStage = (stageToRun: StageSpec, vehicleToRun: VehicleSpec, modeToRun: GameMode) => {
    audioRef.current?.init();
    audioRef.current?.resetPacenoteSpeech();

    const generated = generateStageSpline(stageToRun);
    stageDataRef.current = generated;

    const recordKey = `${stageToRun.id}_${vehicleToRun.id}`;
    const existingRecord = records[recordKey];
    const useGhost = modeToRun === 'time_trial' && Boolean(existingRecord?.ghost?.length);

    const phys = new VehiclePhysics(vehicleToRun, generated, setup, {
      onShift: () => audioRef.current?.playShiftBov(),
      onImpact: (intensity) => audioRef.current?.playImpact(intensity),
      onPacenote: (note) => audioRef.current?.announcePacenote(note),
    });
    phys.setAutoTransmission(inputSettings.autoTransmission);
    if (useGhost && existingRecord) {
      phys.setGhostPlayback(existingRecord.ghost, existingRecord.sectorTimes);
    }
    physicsRef.current = phys;

    rendererRef.current?.enterStageRace(generated, vehicleToRun, useGhost);
    rendererRef.current?.setCameraMode(cameraMode);

    setIsPaused(false);
    setStageFinished(false);
    setIsNewBest(false);
    setCountdownValue(modeToRun === 'shakedown' ? null : 3);
    setScreen('racing');
  };

  const handleStartFromGarage = () => {
    const stageToRun =
      gameMode === 'championship' ? STAGES[championship.currentRoundIndex] : selectedStage;
    if (gameMode === 'championship') {
      setSelectedStage(stageToRun);
    }
    launchStage(stageToRun, selectedVehicle, gameMode);
  };

  const handleExitToGarage = () => {
    audioRef.current?.resetPacenoteSpeech();
    setStageFinished(false);
    setIsPaused(false);
    setScreen('garage');
    rendererRef.current?.enterGarageShowroom(selectedVehicle);
  };

  const activeInputDevice =
    inputSettings.mode === 'auto' ? inputSettings.detectedDevice : inputSettings.mode;

  const currentBestTime = records[`${selectedStage.id}_${selectedVehicle.id}`]?.bestTimeS ?? null;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#090B0F]">
      {/* Dedicated WebGL Mount Container */}
      <div ref={canvasHostRef} className="absolute inset-0 w-full h-full" />

      {screen === 'garage' && (
        <GarageOverlay
          gameMode={gameMode}
          onChangeGameMode={(m) => {
            setGameMode(m);
            if (m === 'championship') {
              setSelectedStage(STAGES[championship.currentRoundIndex]);
            }
          }}
          selectedVehicle={selectedVehicle}
          onSelectVehicle={handleSelectVehicle}
          selectedStage={selectedStage}
          onSelectStage={setSelectedStage}
          setup={setup}
          onChangeSetup={(next) => setSetup(next)}
          championship={championship}
          records={records}
          onStartStage={handleStartFromGarage}
          onOpenOptions={() => setOptionsOpen(true)}
          onResetChampionship={() => {
            const fresh = createInitialChampionship(selectedVehicle.id);
            setChampionship(fresh);
            setSelectedStage(STAGES[0]);
            localStorage.setItem(STORAGE_CHAMPIONSHIP_KEY, JSON.stringify(fresh));
          }}
        />
      )}

      {screen === 'racing' && telemetry && stageDataRef.current && (
        <>
          <RaceHUD
            telemetry={telemetry}
            stageData={stageDataRef.current}
            cameraMode={cameraMode}
            countdownValue={countdownValue}
            isPaused={isPaused}
            isShakedown={gameMode === 'shakedown'}
            setup={setup}
            onChangeSetup={(next) => {
              setSetup(next);
              physicsRef.current?.setSetup(next);
            }}
            onCycleCamera={() => {
              if (!rendererRef.current) return;
              const next = rendererRef.current.cycleCameraMode();
              setCameraMode(next);
            }}
            onRecoverCar={() => {
              physicsRef.current?.recoverToTrack();
              setIsPaused(false);
            }}
            onTogglePause={() => setIsPaused((p) => !p)}
            onRepairShakedown={() => physicsRef.current?.repairAll()}
            activeInputDevice={activeInputDevice}
          />

          {activeInputDevice === 'touch' && inputManagerRef.current && !isPaused && !stageFinished && (
            <TouchOverlay
              layout={inputSettings.touchLayout}
              inputManager={inputManagerRef.current}
              autoTransmission={inputSettings.autoTransmission}
            />
          )}

          {stageFinished && (
            <StageResultModal
              telemetry={telemetry}
              stage={selectedStage}
              vehicle={selectedVehicle}
              gameMode={gameMode}
              bestTimeS={currentBestTime}
              isNewBest={isNewBest}
              standings={championship.standings}
              hasNextRound={championship.currentRoundIndex < STAGES.length - 1}
              onRetry={() => launchStage(selectedStage, selectedVehicle, gameMode)}
              onNextRound={() => {
                const nextStage = STAGES[championship.currentRoundIndex] ?? STAGES[0];
                setSelectedStage(nextStage);
                launchStage(nextStage, selectedVehicle, 'championship');
              }}
              onExitToGarage={handleExitToGarage}
            />
          )}
        </>
      )}

      {/* Pause Exit Button Enhancement */}
      {screen === 'racing' && isPaused && (
        <div className="fixed bottom-8 inset-x-0 z-50 flex justify-center pointer-events-none">
          <div className="pointer-events-auto flex gap-3">
            <button
              onClick={() => setOptionsOpen(true)}
              className="px-4 py-2 rounded-lg bg-[#0F131A] border border-white/15 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              Opciones
            </button>
            <button
              onClick={handleExitToGarage}
              className="px-4 py-2 rounded-lg bg-red-600/90 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
            >
              Abandonar Tramo
            </button>
          </div>
        </div>
      )}

      <OptionsModal
        isOpen={optionsOpen}
        onClose={() => setOptionsOpen(false)}
        quality={quality}
        onChangeQuality={handleChangeQuality}
        inputSettings={inputSettings}
        onChangeInputSettings={handleChangeInputSettings}
        muted={muted}
        onToggleMuted={handleToggleMuted}
        speechEnabled={speechEnabled}
        onToggleSpeech={handleToggleSpeech}
      />
    </div>
  );
}
