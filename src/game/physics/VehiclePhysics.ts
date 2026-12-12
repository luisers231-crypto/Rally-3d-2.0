import * as THREE from 'three';
import {
  DamageState,
  GhostSample,
  InputControlsState,
  Pacenote,
  ShakedownSetup,
  SurfaceType,
  VehicleSpec,
  VehicleTelemetry,
} from '../types';
import { GeneratedStageData } from '../world/TrackSpline';

interface SurfaceProps {
  lateralGrip: number;
  longGrip: number;
  rollingDrag: number;
  bumpiness: number;
}

const SURFACE_PHYSICS: Record<SurfaceType, SurfaceProps> = {
  dry_asphalt: { lateralGrip: 1.24, longGrip: 1.26, rollingDrag: 0.014, bumpiness: 0.14 },
  wet_asphalt: { lateralGrip: 0.95, longGrip: 0.98, rollingDrag: 0.018, bumpiness: 0.16 },
  compact_dirt: { lateralGrip: 0.92, longGrip: 0.96, rollingDrag: 0.025, bumpiness: 0.45 },
  loose_gravel: { lateralGrip: 0.84, longGrip: 0.88, rollingDrag: 0.032, bumpiness: 0.58 },
  deep_mud: { lateralGrip: 0.66, longGrip: 0.72, rollingDrag: 0.054, bumpiness: 0.72 },
  snow: { lateralGrip: 0.7, longGrip: 0.76, rollingDrag: 0.038, bumpiness: 0.4 },
  ice: { lateralGrip: 0.44, longGrip: 0.5, rollingDrag: 0.01, bumpiness: 0.1 },
};

export class VehiclePhysics {
  private vehicle: VehicleSpec;
  private stage: GeneratedStageData;
  private setup: ShakedownSetup;
  private autoTransmission = true;

  public position = new THREE.Vector3();
  public velocity = new THREE.Vector3();
  public yaw = 0; // 0 = -Z forward
  public yawRate = 0;
  public pitchDeg = 0;
  public rollDeg = 0;
  public verticalVel = 0;
  public isAirborne = false;
  public suspensionCompression: [number, number, number, number] = [0.4, 0.4, 0.4, 0.4];

  public gear = 1; // -1 = R, 0 = N, 1..6
  public rpm = 1400;
  public steerAngleRad = 0;
  public wheelSpinAngle = 0;

  public distanceM = 0;
  public elapsedTimeS = 0;
  public sectorSplits: [number | null, number | null, number | null] = [null, null, null];
  public currentSector: 1 | 2 | 3 = 1;
  public finished = false;

  public damage: DamageState = {
    engine: 0,
    tires: 0,
    aero: 0,
    steering: 0,
    chassisBend: 0,
    impactSide: 0,
    wheelDamage: [0, 0, 0, 0],
    headlightsBroken: false,
    splitterDetached: false,
    leftMirrorDetached: false,
    rightMirrorDetached: false,
    bumperDetached: false,
    diffuserDetached: false,
    hoodDetached: false,
    wingDetached: false,
    dirtAccumulation: 0,
  };

  public ghostRecording: GhostSample[] = [];
  private ghostPlayback: GhostSample[] = [];
  private ghostTimer = 0;
  private prevBestSectors: [number, number, number] | null = null;
  private sectorDeltas: [number | null, number | null, number | null] = [null, null, null];
  private impactCooldownS = 0;

  private onShiftCallback?: () => void;
  private onImpactCallback?: (intensity: number) => void;
  private onPacenoteCallback?: (note: Pacenote) => void;
  private lastTriggeredNoteId = -1;

  constructor(
    vehicle: VehicleSpec,
    stage: GeneratedStageData,
    setup?: ShakedownSetup,
    callbacks?: {
      onShift?: () => void;
      onImpact?: (intensity: number) => void;
      onPacenote?: (note: Pacenote) => void;
    },
  ) {
    this.vehicle = vehicle;
    this.stage = stage;
    this.setup = setup ?? { ...vehicle.defaultSetup };
    this.onShiftCallback = callbacks?.onShift;
    this.onImpactCallback = callbacks?.onImpact;
    this.onPacenoteCallback = callbacks?.onPacenote;
    this.resetToStart();
  }

  public setAutoTransmission(auto: boolean) {
    this.autoTransmission = auto;
  }

  public setSetup(setup: ShakedownSetup) {
    this.setup = { ...setup };
  }

  public setGhostPlayback(ghost: GhostSample[], bestSectors?: [number, number, number]) {
    this.ghostPlayback = ghost;
    this.prevBestSectors = bestSectors ?? null;
  }

  public resetToStart() {
    const startSample = this.stage.sampleAtDistance(6);
    this.position.copy(startSample.position);
    this.position.y = this.stage.terrainHeightAt(startSample.position.x, startSample.position.z, 6);
    this.velocity.set(0, 0, 0);
    this.yaw = Math.atan2(-startSample.tangent.x, -startSample.tangent.z);
    this.yawRate = 0;
    this.pitchDeg = THREE.MathUtils.radToDeg(Math.atan(startSample.slope));
    this.rollDeg = 0;
    this.verticalVel = 0;
    this.isAirborne = false;
    this.gear = 1;
    this.rpm = 1600;
    this.steerAngleRad = 0;
    this.distanceM = 6;
    this.elapsedTimeS = 0;
    this.sectorSplits = [null, null, null];
    this.sectorDeltas = [null, null, null];
    this.currentSector = 1;
    this.finished = false;
    this.ghostRecording = [];
    this.ghostTimer = 0;
    this.impactCooldownS = 0;
    this.lastTriggeredNoteId = -1;
    this.damage = {
      engine: 0,
      tires: 0,
      aero: 0,
      steering: 0,
      chassisBend: 0,
      impactSide: 0,
      wheelDamage: [0, 0, 0, 0],
      headlightsBroken: false,
      splitterDetached: false,
      leftMirrorDetached: false,
      rightMirrorDetached: false,
      bumperDetached: false,
      diffuserDetached: false,
      hoodDetached: false,
      wingDetached: false,
      dirtAccumulation: 0,
    };
  }

  public recoverToTrack() {
    const proj = this.stage.projectPoint(this.position.x, this.position.z, this.distanceM);
    this.position.copy(proj.sample.position);
    this.position.y = this.stage.terrainHeightAt(
      proj.sample.position.x,
      proj.sample.position.z,
      proj.distanceM,
    );
    this.velocity.set(0, 0, 0);
    this.verticalVel = 0;
    this.isAirborne = false;
    this.yaw = Math.atan2(-proj.sample.tangent.x, -proj.sample.tangent.z);
    this.yawRate = 0;
    this.elapsedTimeS += 3.0;
  }

  public repairAll() {
    this.damage = {
      engine: 0,
      tires: 0,
      aero: 0,
      steering: 0,
      chassisBend: 0,
      impactSide: 0,
      wheelDamage: [0, 0, 0, 0],
      headlightsBroken: false,
      splitterDetached: false,
      leftMirrorDetached: false,
      rightMirrorDetached: false,
      bumperDetached: false,
      diffuserDetached: false,
      hoodDetached: false,
      wingDetached: false,
      dirtAccumulation: 0,
    };
  }

  public step(dt: number, input: InputControlsState, countdownActive: boolean, fps: number): VehicleTelemetry {
    const clampedDt = Math.min(dt, 0.04);
    if (this.impactCooldownS > 0) this.impactCooldownS = Math.max(0, this.impactCooldownS - clampedDt);

    if (input.resetPressed && !countdownActive && !this.finished) {
      this.recoverToTrack();
    }

    if (!countdownActive && !this.finished) {
      if (input.shiftUpPressed && this.gear < 6) {
        this.gear = this.gear === -1 ? 1 : this.gear + 1;
        this.onShiftCallback?.();
      } else if (input.shiftDownPressed && this.gear > -1) {
        this.gear = this.gear === 1 ? -1 : this.gear - 1;
        this.onShiftCallback?.();
      }
    }

    const proj = this.stage.projectPoint(this.position.x, this.position.z, this.distanceM);
    this.distanceM = Math.max(this.distanceM, proj.distanceM);
    const halfRoad = this.stage.spec.roadWidthM * 0.5;
    const offTrack = Math.abs(proj.lateralOffsetM) > halfRoad;

    const currentSurface: SurfaceType = offTrack
      ? this.stage.spec.primarySurface === 'dry_asphalt'
        ? 'loose_gravel'
        : this.stage.spec.primarySurface
      : proj.sample.surface;

    const surfaceProps = SURFACE_PHYSICS[currentSurface];
    const stageGrip = this.stage.spec.gripFactor;

    // Car local forward (-Z at yaw=0) & right (+X at yaw=0)
    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    let vForward = this.velocity.x * fwdX + this.velocity.z * fwdZ;
    let vLateral = this.velocity.x * rightX + this.velocity.z * rightZ;
    const speedMs = Math.hypot(vForward, vLateral);
    const speedKmh = speedMs * 3.6;

    // CORRECTED STEERING SIGN:
    // input.steer: -1 = Left (A/ArrowLeft), +1 = Right (D/ArrowRight).
    // Turning Right requires yaw to DECREASE (negative yawRate) and front wheels to turn clockwise (negative rotation.y).
    const targetSteer =
      -input.steer * (0.54 / (1 + speedMs * 0.02)) +
      this.damage.steering * 0.09;
    this.steerAngleRad = THREE.MathUtils.damp(this.steerAngleRad, targetSteer, 13, clampedDt);

    if (countdownActive) {
      const targetRpm = 1400 + input.throttle * (this.vehicle.maxRpm - 1800);
      this.rpm = THREE.MathUtils.damp(this.rpm, targetRpm, 9, clampedDt);
    } else if (!this.finished) {
      this.elapsedTimeS += clampedDt;

      const altitudeFactor = Math.max(0.82, 1 - (this.stage.spec.altitudeMeters / 1000) * 0.05);
      const engineHealthFactor = 1 - this.damage.engine * 0.45;
      const tirePunctureFactor = this.damage.tires > 0.65 ? 0.72 : 1.0;

      // Automatic gearbox & intuitive W=Forward / S=Brake-Reverse
      if (this.autoTransmission) {
        if (input.brake > 0.15 && vForward <= 1.2 && this.gear !== -1) {
          this.gear = -1;
        } else if (input.throttle > 0.15 && this.gear === -1 && vForward >= -1.2) {
          this.gear = 1;
        } else if (this.gear >= 1) {
          if (this.rpm > this.vehicle.shiftRpm && this.gear < 6 && speedMs > 6) {
            this.gear++;
            this.onShiftCallback?.();
          } else if (this.rpm < 3300 && this.gear > 1) {
            this.gear--;
          }
        }
      }

      const gearRatio =
        this.gear === -1
          ? -3.35
          : this.gear === 0
            ? 0
            : this.vehicle.gearRatios[Math.min(5, this.gear - 1)];
      const wheelRadius = 0.33;
      const wheelAngularVel = vForward / wheelRadius;
      const coupledRpm = Math.abs(
        wheelAngularVel * gearRatio * this.vehicle.finalDrive * (60 / (2 * Math.PI)),
      );
      const reverseThrottle =
        this.gear === -1 ? Math.max(input.throttle, this.autoTransmission ? input.brake : 0) : input.throttle;
      const freeRev = 1400 + reverseThrottle * (this.vehicle.maxRpm - 1500);
      const targetRpm = Math.min(
        this.vehicle.maxRpm,
        Math.max(1350, coupledRpm * 0.85 + freeRev * 0.18),
      );
      this.rpm = THREE.MathUtils.damp(this.rpm, targetRpm, 11, clampedDt);

      const rpmNorm = this.rpm / this.vehicle.maxRpm;
      const torqueCurve = 0.74 + Math.sin(rpmNorm * Math.PI) * 0.34;
      const engineTorque =
        this.vehicle.torqueNm *
        torqueCurve *
        altitudeFactor *
        engineHealthFactor *
        (1 - input.clutch * 0.85);

      const driveEffort =
        this.gear === -1
          ? (this.autoTransmission ? input.brake : input.throttle)
          : input.throttle;

      const driveForce =
        this.gear === 0
          ? 0
          : (engineTorque *
              Math.abs(gearRatio) *
              this.vehicle.finalDrive *
              0.9 *
              driveEffort *
              (this.gear === -1 ? -0.75 : 1)) /
            wheelRadius;

      // Braking when moving forward (or braking with throttle while reversing in auto)
      const maxBrakeForce = this.vehicle.massKg * 15.0 * surfaceProps.longGrip * stageGrip;
      let brakeForce = 0;
      if (vForward > 0.25 && input.brake > 0.05) {
        brakeForce = -input.brake * maxBrakeForce;
      } else if (vForward < -0.25 && input.throttle > 0.05 && this.autoTransmission) {
        brakeForce = input.throttle * maxBrakeForce;
      } else if (vForward < -0.25 && input.brake > 0.05 && !this.autoTransmission && this.gear !== -1) {
        brakeForce = input.brake * maxBrakeForce * 0.75;
      }

      const handbrakeDrag = input.handbrake ? -Math.sign(vForward) * this.vehicle.massKg * 4.8 : 0;

      const aeroDrag =
        0.5 * 1.225 * (0.35 + this.damage.aero * 0.16) * 2.15 * vForward * Math.abs(vForward);
      const rollingRes = -Math.sign(vForward) * this.vehicle.massKg * 9.81 * surfaceProps.rollingDrag;
      const slopeGravity = -this.vehicle.massKg * 9.81 * proj.sample.slope * 0.82;

      const maxTractionForce =
        this.vehicle.massKg * 9.81 * surfaceProps.longGrip * stageGrip * tirePunctureFactor * 1.18;

      let longForce = 0;
      let latForce = 0;

      if (!this.isAirborne) {
        const clampedDrive = THREE.MathUtils.clamp(driveForce, -maxTractionForce, maxTractionForce);
        longForce = clampedDrive + brakeForce + handbrakeDrag - aeroDrag + rollingRes + slopeGravity;

        const aeroDownforceGrip = 1 + (speedMs * speedMs * 0.00018) * this.vehicle.aeroDownforce;
        const handbrakeRearSlip = input.handbrake ? 0.36 : 1.0;
        const diffCorneringBoost = 1 + (this.setup.centerDiffLock - 0.5) * 0.14;
        const effectiveLatGrip =
          surfaceProps.lateralGrip *
          stageGrip *
          aeroDownforceGrip *
          handbrakeRearSlip *
          diffCorneringBoost *
          tirePunctureFactor;

        const corneringStiffness = 11.8 * effectiveLatGrip;
        latForce = THREE.MathUtils.clamp(
          -vLateral * this.vehicle.massKg * corneringStiffness * 0.46,
          -this.vehicle.massKg * 15.5 * effectiveLatGrip,
          this.vehicle.massKg * 15.5 * effectiveLatGrip,
        );

        // Positive steerAngleRad = Left (+yawRate), Negative steerAngleRad = Right (-yawRate)
        const steerSign = vForward >= -0.35 ? 1 : -1;
        const speedSteerFactor = Math.min(1, speedMs / 5.0);
        const handbrakeYawBoost = input.handbrake ? 1.58 : 1.0;
        const rearDiffOversteer = 1 + (this.setup.rearDiffLock - 0.6) * 0.32;
        const desiredYawRate =
          this.steerAngleRad *
          steerSign *
          speedSteerFactor *
          3.4 *
          effectiveLatGrip *
          handbrakeYawBoost *
          rearDiffOversteer;

        this.yawRate = THREE.MathUtils.damp(this.yawRate, desiredYawRate, 10.0, clampedDt);
      } else {
        longForce = -aeroDrag * 0.5;
        this.yawRate = THREE.MathUtils.damp(this.yawRate, 0, 1.5, clampedDt);
      }

      const longAccel = longForce / this.vehicle.massKg;
      const latAccel = latForce / this.vehicle.massKg;

      vForward += longAccel * clampedDt;
      vLateral += latAccel * clampedDt;

      if (Math.abs(vForward) < 0.08 && driveEffort < 0.05 && input.brake < 0.05) {
        vForward = 0;
      }
      if (Math.abs(vLateral) < 0.05) {
        vLateral = 0;
      }

      this.yaw += this.yawRate * clampedDt;
      const nFwdX = -Math.sin(this.yaw);
      const nFwdZ = -Math.cos(this.yaw);
      const nRightX = Math.cos(this.yaw);
      const nRightZ = -Math.sin(this.yaw);

      this.velocity.x = nFwdX * vForward + nRightX * vLateral;
      this.velocity.z = nFwdZ * vForward + nRightZ * vLateral;

      this.position.x += this.velocity.x * clampedDt;
      this.position.z += this.velocity.z * clampedDt;

      // Rigid Collision Detection & Damage against Trees, Rocks, Barriers, and Gantry Posts
      const hadCollision = this.resolveObjectCollisions(nFwdX, nFwdZ, nRightX, nRightZ);

      // Ground & Jump Physics: sample all 4 wheel corners + center so no corner ever sinks into a slope!
      const halfTrack = this.vehicle.trackWidthM * 0.5;
      const halfBase = this.vehicle.wheelbaseM * 0.5;
      const flY = this.stage.terrainHeightAt(
        this.position.x + nFwdX * halfBase - nRightX * halfTrack,
        this.position.z + nFwdZ * halfBase - nRightZ * halfTrack,
        this.distanceM,
      );
      const frY = this.stage.terrainHeightAt(
        this.position.x + nFwdX * halfBase + nRightX * halfTrack,
        this.position.z + nFwdZ * halfBase + nRightZ * halfTrack,
        this.distanceM,
      );
      const rlY = this.stage.terrainHeightAt(
        this.position.x - nFwdX * halfBase - nRightX * halfTrack,
        this.position.z - nFwdZ * halfBase - nRightZ * halfTrack,
        this.distanceM,
      );
      const rrY = this.stage.terrainHeightAt(
        this.position.x - nFwdX * halfBase + nRightX * halfTrack,
        this.position.z - nFwdZ * halfBase + nRightZ * halfTrack,
        this.distanceM,
      );
      const centerY = this.stage.terrainHeightAt(this.position.x, this.position.z, this.distanceM);
      const avgWheelsY = (flY + frY + rlY + rrY) * 0.25;
      const maxCornerY = Math.max(flY, frY, rlY, rrY);
      const groundY = Math.max(centerY, avgWheelsY, maxCornerY - 0.08);

      this.verticalVel -= 9.81 * clampedDt;
      this.position.y += this.verticalVel * clampedDt;

      if (hadCollision) {
        // Never bounce or launch vertically on crash: stay planted right at impact spot
        this.position.y = groundY;
        this.verticalVel = 0;
        this.isAirborne = false;
      } else if (this.position.y <= groundY + 0.05) {
        if (this.isAirborne && this.verticalVel < -4.2) {
          const impactSeverity = Math.min(1, Math.abs(this.verticalVel) / 16);
          this.onImpactCallback?.(impactSeverity);
          if (impactSeverity > 0.55) {
            this.damage.tires = Math.min(1, this.damage.tires + impactSeverity * 0.16);
          }
        }
        this.position.y = groundY;
        const canLaunchCrest = (proj.sample.isJump || proj.sample.isCrest) && vForward > 10;
        const terrainSlopeVel = canLaunchCrest ? vForward * proj.sample.slope : 0;
        this.verticalVel = Math.max(0, terrainSlopeVel);
        this.isAirborne = false;
      } else if (this.position.y > groundY + 0.35) {
        this.isAirborne = true;
      }

      // Soft outer corridor guardrails/walls beyond dense treeline (inelastic, no bounce)
      const maxCorridor = halfRoad + 14.0;
      if (Math.abs(proj.lateralOffsetM) > maxCorridor) {
        const pushDir = -Math.sign(proj.lateralOffsetM);
        const excess = Math.abs(proj.lateralOffsetM) - maxCorridor;
        this.position.x += proj.sample.right.x * pushDir * excess * 0.95;
        this.position.z += proj.sample.right.z * pushDir * excess * 0.95;
        this.velocity.multiplyScalar(0.35);
      }

      if (speedMs > 5 && !this.isAirborne) {
        const dirtRate =
          currentSurface === 'deep_mud'
            ? 0.038
            : currentSurface === 'loose_gravel' || currentSurface === 'compact_dirt'
              ? 0.016
              : 0.002;
        this.damage.dirtAccumulation = Math.min(1, this.damage.dirtAccumulation + dirtRate * clampedDt);
      }

      // Pitch & Roll computed directly from 4-wheel terrain contact plane + dynamic weight transfer
      const frontAvg = (flY + frY) * 0.5;
      const rearAvg = (rlY + rrY) * 0.5;
      const leftAvg = (flY + rlY) * 0.5;
      const rightAvg = (frY + rrY) * 0.5;
      // +rotation.x lifts car nose (-Z) up on uphill slopes (frontAvg > rearAvg)
      const wheelPlanePitchDeg = THREE.MathUtils.radToDeg(
        Math.atan2(frontAvg - rearAvg, this.vehicle.wheelbaseM),
      );
      // +rotation.z lifts right side (+X) up when rightAvg > leftAvg
      const wheelPlaneRollDeg = THREE.MathUtils.radToDeg(
        Math.atan2(rightAvg - leftAvg, this.vehicle.trackWidthM),
      );

      const targetPitch = THREE.MathUtils.clamp(wheelPlanePitchDeg + longAccel * 0.35, -26, 26);
      const targetRoll = THREE.MathUtils.clamp(wheelPlaneRollDeg + latAccel * 0.45, -22, 22);
      this.pitchDeg = THREE.MathUtils.damp(this.pitchDeg, targetPitch, 18 / this.setup.suspensionStiffness, clampedDt);
      this.rollDeg = THREE.MathUtils.damp(this.rollDeg, targetRoll, 18 / this.setup.suspensionStiffness, clampedDt);

      const bumpOsc =
        !this.isAirborne && speedMs > 4
          ? Math.sin(this.distanceM * 1.9) * surfaceProps.bumpiness * 0.12 * (1 / this.setup.suspensionStiffness)
          : 0;
      const baseComp = this.isAirborne ? 0.05 : 0.42;
      const pitchComp = (this.pitchDeg - wheelPlanePitchDeg) * 0.02;
      const rollComp = (this.rollDeg - wheelPlaneRollDeg) * 0.025;

      this.suspensionCompression = [
        THREE.MathUtils.clamp(baseComp + pitchComp - rollComp + bumpOsc, 0, 1),
        THREE.MathUtils.clamp(baseComp + pitchComp + rollComp - bumpOsc, 0, 1),
        THREE.MathUtils.clamp(baseComp - pitchComp - rollComp - bumpOsc, 0, 1),
        THREE.MathUtils.clamp(baseComp - pitchComp + rollComp + bumpOsc, 0, 1),
      ];

      this.wheelSpinAngle += (vForward / wheelRadius) * clampedDt;

      this.ghostTimer += clampedDt;
      if (this.ghostTimer >= 0.1) {
        this.ghostTimer = 0;
        this.ghostRecording.push({
          t: this.elapsedTimeS,
          x: this.position.x,
          y: this.position.y,
          z: this.position.z,
          yaw: this.yaw,
          pitch: this.pitchDeg,
          roll: this.rollDeg,
        });
      }

      const [s1Dist, s2Dist, s3Dist] = this.stage.sectorDistances;
      if (this.sectorSplits[0] === null && this.distanceM >= s1Dist) {
        this.sectorSplits[0] = this.elapsedTimeS;
        this.currentSector = 2;
        if (this.prevBestSectors) {
          this.sectorDeltas[0] = this.elapsedTimeS - this.prevBestSectors[0];
        }
      }
      if (this.sectorSplits[1] === null && this.distanceM >= s2Dist) {
        this.sectorSplits[1] = this.elapsedTimeS;
        this.currentSector = 3;
        if (this.prevBestSectors) {
          this.sectorDeltas[1] = this.elapsedTimeS - this.prevBestSectors[1];
        }
      }
      if (this.sectorSplits[2] === null && this.distanceM >= s3Dist - 18) {
        this.sectorSplits[2] = this.elapsedTimeS;
        if (this.prevBestSectors) {
          this.sectorDeltas[2] = this.elapsedTimeS - this.prevBestSectors[2];
        }
        this.finished = true;
      }
    }

    const lookaheadM = 48 + speedKmh * 0.72;
    let activeNote: Pacenote | null = null;
    let nextNote: Pacenote | null = null;
    let noteDistM = 0;

    for (let i = 0; i < this.stage.pacenotes.length; i++) {
      const note = this.stage.pacenotes[i];
      const delta = note.distanceM - this.distanceM;
      if (delta >= -12 && delta <= lookaheadM) {
        activeNote = note;
        noteDistM = Math.max(0, delta);
        nextNote = this.stage.pacenotes[i + 1] ?? null;
        if (!countdownActive && !this.finished && note.id !== this.lastTriggeredNoteId) {
          this.lastTriggeredNoteId = note.id;
          this.onPacenoteCallback?.(note);
        }
        break;
      }
    }

    const ghostPos = this.sampleGhostAt(this.elapsedTimeS);

    const ffbTorque = THREE.MathUtils.clamp(
      (vLateral * 0.08 + proj.sample.curvature * speedMs * 0.65) * surfaceProps.lateralGrip,
      -1,
      1,
    );

    return {
      speedKmh: Math.round(speedKmh),
      rpm: Math.round(this.rpm),
      maxRpm: this.vehicle.maxRpm,
      shiftRpm: this.vehicle.shiftRpm,
      gear: this.gear,
      throttle: input.throttle,
      brake: input.brake,
      handbrake: input.handbrake ? 1 : 0,
      steerAngleDeg: Math.round(THREE.MathUtils.radToDeg(this.steerAngleRad) * 9),
      ffbTorque,
      pitchDeg: this.pitchDeg,
      rollDeg: this.rollDeg,
      suspensionCompression: this.suspensionCompression,
      currentSurface,
      isAirborne: this.isAirborne,
      progress: THREE.MathUtils.clamp(this.distanceM / this.stage.totalLengthM, 0, 1),
      distanceM: this.distanceM,
      totalLengthM: this.stage.totalLengthM,
      elapsedTimeS: this.elapsedTimeS,
      currentSector: this.currentSector,
      sectorSplits: [...this.sectorSplits],
      sectorDeltas: [...this.sectorDeltas],
      damage: { ...this.damage },
      activePacenote: activeNote,
      nextPacenote: nextNote,
      pacenoteDistanceM: Math.round(noteDistM),
      offTrack,
      carX: this.position.x,
      carZ: this.position.z,
      carYaw: this.yaw,
      ghostX: ghostPos?.x ?? null,
      ghostZ: ghostPos?.z ?? null,
      fps,
    };
  }

  private resolveObjectCollisions(fwdX: number, fwdZ: number, rightX: number, rightZ: number): boolean {
    const carRadius = 1.05;
    const colliders = this.stage.colliders;
    let collided = false;

    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (Math.abs(c.distanceM - this.distanceM) > 48) continue;

      const dx = this.position.x - c.x;
      const dz = this.position.z - c.z;
      const minDist = carRadius + c.radius;
      const distSq = dx * dx + dz * dz;

      if (distSq < minDist * minDist && distSq > 0.0001) {
        collided = true;
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = minDist - dist;

        // Separate cleanly without springing outward
        this.position.x += nx * overlap;
        this.position.z += nz * overlap;

        // Relative velocity along collision normal
        const vn = this.velocity.x * nx + this.velocity.z * nz;
        if (vn < 0) {
          const impactSpeed = -vn;
          // Inelastic crash: car stays right against the obstacle without bouncing away
          const restitution = c.kind === 'barrier' ? 0.02 : 0.0;
          this.velocity.x -= (1 + restitution) * vn * nx;
          this.velocity.z -= (1 + restitution) * vn * nz;
          this.velocity.multiplyScalar(c.kind === 'barrier' ? 0.52 : 0.14);

          const hitSide = -(nx * rightX + nz * rightZ); // -1 left hit, +1 right hit
          const hitFront = -(nx * fwdX + nz * fwdZ); // +1 front hit, -1 rear hit
          this.yawRate = THREE.MathUtils.clamp(
            this.yawRate * 0.4 + hitSide * Math.min(8, impactSpeed) * 0.06,
            -1.8,
            1.8,
          );

          if (impactSpeed > 2.6 && this.impactCooldownS <= 0) {
            this.impactCooldownS = 0.28;
            // Progressive damage per crash so parts deform & break off bit by bit
            const stepSeverity = THREE.MathUtils.clamp((impactSpeed - 2.2) / 30, 0.06, 0.36);
            this.onImpactCallback?.(Math.min(1, stepSeverity * 2.2));

            const frontBias = Math.max(0.3, hitFront);
            const rearBias = Math.max(0.25, -hitFront);

            this.damage.aero = Math.min(1, this.damage.aero + stepSeverity * (0.45 + 0.35 * frontBias));
            this.damage.engine = Math.min(1, this.damage.engine + stepSeverity * 0.45 * frontBias);
            this.damage.tires = Math.min(1, this.damage.tires + stepSeverity * 0.32);
            this.damage.steering = Math.min(
              1,
              this.damage.steering + stepSeverity * 0.35 * Math.sign(hitSide || 1),
            );
            this.damage.chassisBend = Math.min(1, this.damage.chassisBend + stepSeverity * 0.42);
            this.damage.impactSide = THREE.MathUtils.clamp(
              this.damage.impactSide * 0.65 + hitSide * 0.55,
              -1,
              1,
            );

            // Corner wheel damage (0: FL, 1: FR, 2: RL, 3: RR)
            const cornerIdx = hitFront >= 0 ? (hitSide <= 0 ? 0 : 1) : hitSide <= 0 ? 2 : 3;
            this.damage.wheelDamage[cornerIdx] = Math.min(
              1,
              this.damage.wheelDamage[cornerIdx] + stepSeverity * 0.65,
            );

            // Progressive thresholds for part loss
            if (hitSide < -0.2 && this.damage.aero > 0.16) this.damage.leftMirrorDetached = true;
            if (hitSide > 0.2 && this.damage.aero > 0.16) this.damage.rightMirrorDetached = true;
            if (this.damage.aero > 0.26) this.damage.headlightsBroken = true;
            if (this.damage.aero > 0.35) this.damage.splitterDetached = true;
            if (this.damage.aero > 0.54) this.damage.bumperDetached = true;
            if (this.damage.aero > 0.66 || (rearBias > 0.5 && this.damage.aero > 0.44)) {
              this.damage.diffuserDetached = true;
            }
            if (this.damage.engine > 0.72 || this.damage.aero > 0.78) {
              this.damage.hoodDetached = true;
            }
            if (this.damage.aero > 0.84) {
              this.damage.wingDetached = true;
            }
          }
        }
      }
    }

    return collided;
  }

  public sampleGhostAt(timeS: number): GhostSample | null {
    if (this.ghostPlayback.length < 2) return null;
    for (let i = 0; i < this.ghostPlayback.length - 1; i++) {
      const a = this.ghostPlayback[i];
      const b = this.ghostPlayback[i + 1];
      if (timeS >= a.t && timeS <= b.t) {
        const alpha = (timeS - a.t) / Math.max(0.001, b.t - a.t);
        return {
          t: timeS,
          x: THREE.MathUtils.lerp(a.x, b.x, alpha),
          y: THREE.MathUtils.lerp(a.y, b.y, alpha),
          z: THREE.MathUtils.lerp(a.z, b.z, alpha),
          yaw: a.yaw + (b.yaw - a.yaw) * alpha,
          pitch: THREE.MathUtils.lerp(a.pitch, b.pitch, alpha),
          roll: THREE.MathUtils.lerp(a.roll, b.roll, alpha),
        };
      }
    }
    return null;
  }
}
