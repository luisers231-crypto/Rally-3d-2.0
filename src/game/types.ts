export type GraphicsQuality = 'Ultra' | 'High' | 'Medium' | 'Low';

export type InputDeviceMode = 'auto' | 'keyboard' | 'gamepad' | 'wheel' | 'touch';

export type TouchLayoutMode = 'buttons' | 'wheel' | 'gyro';

export type GameMode = 'quick_stage' | 'championship' | 'time_trial' | 'shakedown';

export type CameraMode = 'chase' | 'aerial' | 'hood' | 'bumper' | 'cockpit';

export type SurfaceType =
  | 'dry_asphalt'
  | 'wet_asphalt'
  | 'compact_dirt'
  | 'loose_gravel'
  | 'deep_mud'
  | 'snow'
  | 'ice';

export type BiomeFoliage =
  | 'alpine_pine'
  | 'nordic_birch'
  | 'savanna_acacia'
  | 'mediterranean_cypress'
  | 'eucalyptus_grove'
  | 'dense_bamboo_cedar'
  | 'rainforest_fern'
  | 'arid_cactus_scrub';

export type WeatherCondition = 'clear' | 'overcast' | 'rain' | 'snowfall' | 'fog' | 'golden_hour';

export interface KeyBindings {
  throttle: string;
  brake: string;
  steerLeft: string;
  steerRight: string;
  handbrake: string;
  shiftUp: string;
  shiftDown: string;
  camera: string;
  resetCar: string;
}

export interface InputSettings {
  mode: InputDeviceMode;
  detectedDevice: Exclude<InputDeviceMode, 'auto'>;
  touchLayout: TouchLayoutMode;
  wheelMaxAngleDeg: number;
  ffbStrength: number;
  rumbleEnabled: boolean;
  steeringSensitivity: number;
  autoTransmission: boolean;
  keyBindings: KeyBindings;
}

export interface ShakedownSetup {
  frontDiffLock: number; // 0..1
  centerDiffLock: number; // 0..1
  rearDiffLock: number; // 0..1
  suspensionStiffness: number; // 0.6..1.4
  rideHeightOffset: number; // -0.06..0.08 meters
  brakeBias: number; // 0.45..0.75 front
}

export interface VehicleLivery {
  primary: string;
  secondary: string;
  accent: string;
  wheelColor: string;
  numberPlate: string;
}

export type VehicleBodyStyle = 'hatch_aero' | 'compact_suv' | 'sedan_evo';

export type HeadlightStyle = 'sharp_led' | 'hex_rally' | 'split_blade' | 'claw_fangs';

export interface VehicleSpec {
  id: string;
  name: string;
  category: 'Rally1 Hybrid' | 'Rally2 Spec' | 'Rally Concept';
  chassisCode: string;
  inspirationLabel: string;
  bodyStyle: VehicleBodyStyle;
  headlightStyle: HeadlightStyle;
  massKg: number;
  horsepower: number;
  torqueNm: number;
  maxRpm: number;
  shiftRpm: number;
  gearRatios: number[];
  finalDrive: number;
  aeroDownforce: number;
  wheelbaseM: number;
  trackWidthM: number;
  suspensionTravelM: number;
  defaultSetup: ShakedownSetup;
  livery: VehicleLivery;
  stats: {
    acceleration: number;
    topSpeed: number;
    handling: number;
    durability: number;
  };
  description: string;
}

export interface StageSpec {
  id: string;
  roundNumber: number;
  country: string;
  eventName: string;
  stageName: string;
  flagCode: string;
  primarySurface: SurfaceType;
  secondarySurface: SurfaceType;
  secondaryPatchChance: number;
  weather: WeatherCondition;
  foliage: BiomeFoliage;
  lengthKm: number;
  altitudeMeters: number;
  roadWidthM: number;
  gripFactor: number;
  bumpAmplitude: number;
  curvatureIntensity: number;
  jumpFrequency: number;
  hasWaterSplash: boolean;
  hasSnowBanks: boolean;
  skyColor: string;
  fogColor: string;
  fogDensity: number;
  sunColor: string;
  sunIntensity: number;
  groundColor: string;
  roadColor: string;
  description: string;
  seed: number;
}

export interface Pacenote {
  id: number;
  distanceM: number;
  direction: 'left' | 'right' | 'straight' | 'crest';
  severity: 1 | 2 | 3 | 4 | 5 | 6; // 1 = Hairpin/Acute, 6 = Flat out
  isHairpin?: boolean;
  hasCrest?: boolean;
  hasJump?: boolean;
  dontCut?: boolean;
  surfaceWarning?: 'ice' | 'water' | 'mud' | 'rocks';
  labelEs: string;
}

export interface StageCollider {
  x: number;
  y: number;
  z: number;
  radius: number;
  scale: number;
  rotationY: number;
  variant: number;
  distanceM: number;
  kind: 'tree' | 'rock' | 'barrier' | 'gantry' | 'sign' | 'sponsor';
  signDirection?: 'left' | 'right';
}

export interface DamageState {
  engine: number; // 0 (healthy) .. 1 (destroyed)
  tires: number; // 0..1 (puncture threshold > 0.65)
  aero: number; // 0..1 (bumper loose/lost, wing damaged)
  steering: number; // 0..1 (alignment pull)
  chassisBend: number; // 0..1 progressive structural frame twist & crumple
  impactSide: number; // -1 (left) .. +1 (right)
  wheelDamage: [number, number, number, number]; // FL, FR, RL, RR camber/toe bend
  headlightsBroken: boolean;
  splitterDetached: boolean;
  leftMirrorDetached: boolean;
  rightMirrorDetached: boolean;
  bumperDetached: boolean;
  diffuserDetached: boolean;
  hoodDetached: boolean;
  wingDetached: boolean;
  dirtAccumulation: number; // 0..1
}

export interface VehicleTelemetry {
  speedKmh: number;
  rpm: number;
  maxRpm: number;
  shiftRpm: number;
  gear: number; // -1 = R, 0 = N, 1..6
  throttle: number;
  brake: number;
  handbrake: number;
  steerAngleDeg: number;
  ffbTorque: number; // -1..1 simulated Force Feedback
  pitchDeg: number;
  rollDeg: number;
  suspensionCompression: [number, number, number, number]; // FL, FR, RL, RR
  currentSurface: SurfaceType;
  isAirborne: boolean;
  progress: number; // 0..1
  distanceM: number;
  totalLengthM: number;
  elapsedTimeS: number;
  currentSector: 1 | 2 | 3;
  sectorSplits: [number | null, number | null, number | null];
  sectorDeltas: [number | null, number | null, number | null];
  damage: DamageState;
  activePacenote: Pacenote | null;
  nextPacenote: Pacenote | null;
  pacenoteDistanceM: number;
  offTrack: boolean;
  carX: number;
  carZ: number;
  carYaw: number;
  ghostX: number | null;
  ghostZ: number | null;
  fps: number;
}

export interface GhostSample {
  t: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
}

export interface StageRecord {
  stageId: string;
  vehicleId: string;
  bestTimeS: number;
  sectorTimes: [number, number, number];
  ghost: GhostSample[];
}

export interface ChampionshipStanding {
  driverName: string;
  teamCar: string;
  points: number;
  isPlayer?: boolean;
}

export interface ChampionshipState {
  active: boolean;
  vehicleId: string;
  currentRoundIndex: number;
  completedRounds: number[];
  stageTimes: Record<string, number>;
  standings: ChampionshipStanding[];
}

export interface InputControlsState {
  throttle: number; // 0..1
  brake: number; // 0..1
  clutch: number; // 0..1
  steer: number; // -1..1 (left negative, right positive)
  handbrake: boolean;
  shiftUpPressed: boolean;
  shiftDownPressed: boolean;
  cameraPressed: boolean;
  resetPressed: boolean;
}
