import * as THREE from 'three';
import { Pacenote, StageCollider, StageSpec, SurfaceType } from '../types';

export interface TrackSample {
  distanceM: number;
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  normal: THREE.Vector3;
  curvature: number; // signed: + right turn, - left turn
  slope: number;
  bankAngle: number;
  surface: SurfaceType;
  isWaterFord: boolean;
  isCrest: boolean;
  isJump: boolean;
}

export interface GeneratedStageData {
  spec: StageSpec;
  curve: THREE.CatmullRomCurve3;
  samples: TrackSample[];
  totalLengthM: number;
  pacenotes: Pacenote[];
  colliders: StageCollider[];
  sectorDistances: [number, number, number];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  sampleAtDistance: (distanceM: number) => TrackSample;
  projectPoint: (x: number, z: number, hintDistanceM?: number) => {
    sample: TrackSample;
    lateralOffsetM: number;
    distanceM: number;
  };
  terrainHeightAt: (x: number, z: number, hintDistanceM?: number) => number;
}

export function isScandinavianStage(spec: StageSpec): boolean {
  return spec.id === 'sweden' || spec.id === 'finland';
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function generateStageSpline(spec: StageSpec): GeneratedStageData {
  const scandinavian = isScandinavianStage(spec);
  const rand = seededRandom(spec.seed * 7919 + 13);
  const targetLenM = spec.lengthKm * 1000;
  const controlCount = 56;
  const avgStep = targetLenM / controlCount;

  const controlPoints: THREE.Vector3[] = [];
  let cx = 0;
  let cy = 0;
  let cz = 0;
  let heading = 0; // 0 = -Z direction

  controlPoints.push(new THREE.Vector3(0, 0, 20));
  controlPoints.push(new THREE.Vector3(0, 0, -20));

  for (let i = 2; i < controlCount; i++) {
    const t = i / controlCount;
    const cornerRoll = rand();
    let deltaHeading = 0;

    if (i < 4) {
      deltaHeading = (rand() - 0.5) * 0.1;
    } else if (cornerRoll < 0.14 * spec.curvatureIntensity && i < controlCount - 3) {
      const dir = rand() > 0.5 ? 1 : -1;
      deltaHeading = dir * (1.02 + rand() * 0.52);
    } else if (cornerRoll < 0.45) {
      const dir = rand() > 0.5 ? 1 : -1;
      deltaHeading = dir * (0.4 + rand() * 0.45) * Math.min(1.22, spec.curvatureIntensity);
    } else {
      deltaHeading = (rand() - 0.5) * 0.34 * spec.curvatureIntensity;
    }

    heading = THREE.MathUtils.clamp(heading + deltaHeading, -1.22, 1.22);

    const step = avgStep * (0.85 + rand() * 0.3);
    cx += Math.sin(heading) * step;
    cz -= Math.cos(heading) * step;

    if (scandinavian) {
      // Dramatic mountain descent with sweeping Nordic terraces and downhill plunges
      const descentBase = -Math.pow(t, 1.05) * 142;
      const terraceWave = Math.sin(t * Math.PI * 5.0 + spec.seed) * 4.4;
      const crestDrop =
        rand() < spec.jumpFrequency * 0.34 ? 2.1 + rand() * 2.2 : (rand() - 0.5) * 1.8;
      cy = descentBase + terraceWave + crestDrop;
    } else {
      const macroHill = Math.sin(t * Math.PI * 3.5 + spec.seed) * 16;
      const crestBump =
        rand() < spec.jumpFrequency * 0.36
          ? (2.0 + rand() * 3.0) * (rand() > 0.25 ? 1 : -0.55)
          : (rand() - 0.5) * 2.6;
      cy = macroHill + crestBump;
    }

    if (spec.hasWaterSplash && (i === 18 || i === 38)) {
      cy -= 2.0;
    }

    controlPoints.push(new THREE.Vector3(cx, cy, cz));
  }

  const curve = new THREE.CatmullRomCurve3(controlPoints, false, 'catmullrom', 0.45);
  const rawLength = curve.getLength();
  const sampleStepM = 3.0;
  const sampleCount = Math.max(400, Math.floor(rawLength / sampleStepM));

  const samples: TrackSample[] = [];
  const up = new THREE.Vector3(0, 1, 0);

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i <= sampleCount; i++) {
    const u = i / sampleCount;
    const pos = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    const normal = new THREE.Vector3().crossVectors(right, tangent).normalize();

    if (pos.x < minX) minX = pos.x;
    if (pos.x > maxX) maxX = pos.x;
    if (pos.z < minZ) minZ = pos.z;
    if (pos.z > maxZ) maxZ = pos.z;

    samples.push({
      distanceM: u * rawLength,
      position: pos,
      tangent,
      right,
      normal,
      curvature: 0,
      slope: tangent.y,
      bankAngle: 0,
      surface: spec.primarySurface,
      isWaterFord: false,
      isCrest: false,
      isJump: false,
    });
  }

  for (let i = 1; i < samples.length - 1; i++) {
    const prev = samples[i - 1];
    const curr = samples[i];
    const next = samples[i + 1];

    const dTan = new THREE.Vector3().subVectors(next.tangent, prev.tangent);
    const signedCurv = dTan.dot(curr.right) / (sampleStepM * 2);
    curr.curvature = signedCurv;
    curr.bankAngle = THREE.MathUtils.clamp(-signedCurv * 2.2, -0.12, 0.12);

    const dSlope = (next.slope - prev.slope) / (sampleStepM * 2);
    if (dSlope < -0.012 && curr.slope > -0.04) {
      curr.isCrest = true;
      if (dSlope < -0.022 && spec.jumpFrequency > 0.35) {
        curr.isJump = true;
      }
    }

    const patchWave = Math.sin(curr.distanceM * 0.032 + spec.seed) * 0.5 + 0.5;
    if (patchWave > 1 - spec.secondaryPatchChance) {
      curr.surface = spec.secondarySurface;
    }

    const progress = curr.distanceM / rawLength;
    if (
      spec.hasWaterSplash &&
      ((progress > 0.31 && progress < 0.34) || (progress > 0.68 && progress < 0.71))
    ) {
      curr.isWaterFord = true;
      curr.surface = 'deep_mud';
    }
  }

  const pacenotes = buildPacenotes(samples, spec);
  const sectorDistances: [number, number, number] = [
    rawLength * 0.33,
    rawLength * 0.66,
    rawLength,
  ];

  const sampleAtDistance = (distanceM: number): TrackSample => {
    const clamped = THREE.MathUtils.clamp(distanceM, 0, rawLength);
    const ratio = clamped / rawLength;
    const idx = Math.min(samples.length - 1, Math.max(0, Math.round(ratio * (samples.length - 1))));
    return samples[idx];
  };

  const projectPoint = (x: number, z: number, hintDistanceM?: number) => {
    let startIdx = 0;
    let endIdx = samples.length - 1;

    if (hintDistanceM !== undefined) {
      const approxIdx = Math.round((hintDistanceM / rawLength) * (samples.length - 1));
      startIdx = Math.max(0, approxIdx - 50);
      endIdx = Math.min(samples.length - 1, approxIdx + 50);
    }

    let bestIdx = startIdx;
    let bestDistSq = Infinity;

    for (let i = startIdx; i <= endIdx; i++) {
      const s = samples[i];
      const dx = x - s.position.x;
      const dz = z - s.position.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }

    if (hintDistanceM !== undefined && bestDistSq > 1800) {
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        const dx = x - s.position.x;
        const dz = z - s.position.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
    }

    const prevIdx = Math.max(0, bestIdx - 1);
    const nextIdx = Math.min(samples.length - 1, bestIdx + 1);
    let segA = samples[bestIdx];
    let segB = samples[bestIdx];
    let segT = 0;

    // Choose whichever adjacent segment [prevIdx, bestIdx] or [bestIdx, nextIdx] contains (x, z)
    const trySegment = (a: TrackSample, b: TrackSample) => {
      const sx = b.position.x - a.position.x;
      const sz = b.position.z - a.position.z;
      const lenSq = sx * sx + sz * sz;
      if (lenSq < 0.0001) return { t: 0, distSq: Infinity };
      const t = THREE.MathUtils.clamp(
        ((x - a.position.x) * sx + (z - a.position.z) * sz) / lenSq,
        0,
        1,
      );
      const px = a.position.x + sx * t;
      const pz = a.position.z + sz * t;
      return { t, distSq: (x - px) * (x - px) + (z - pz) * (z - pz) };
    };

    const resNext = bestIdx < samples.length - 1 ? trySegment(samples[bestIdx], samples[nextIdx]) : { t: 0, distSq: Infinity };
    const resPrev = bestIdx > 0 ? trySegment(samples[prevIdx], samples[bestIdx]) : { t: 0, distSq: Infinity };

    if (resNext.distSq <= resPrev.distSq && bestIdx < samples.length - 1) {
      segA = samples[bestIdx];
      segB = samples[nextIdx];
      segT = resNext.t;
    } else if (bestIdx > 0) {
      segA = samples[prevIdx];
      segB = samples[bestIdx];
      segT = resPrev.t;
    }

    const interpPos = new THREE.Vector3().lerpVectors(segA.position, segB.position, segT);
    const interpTangent = new THREE.Vector3().lerpVectors(segA.tangent, segB.tangent, segT).normalize();
    const interpRight = new THREE.Vector3().lerpVectors(segA.right, segB.right, segT).normalize();
    const interpNormal = new THREE.Vector3().lerpVectors(segA.normal, segB.normal, segT).normalize();

    const interpSample: TrackSample = {
      distanceM: THREE.MathUtils.lerp(segA.distanceM, segB.distanceM, segT),
      position: interpPos,
      tangent: interpTangent,
      right: interpRight,
      normal: interpNormal,
      curvature: THREE.MathUtils.lerp(segA.curvature, segB.curvature, segT),
      slope: THREE.MathUtils.lerp(segA.slope, segB.slope, segT),
      bankAngle: THREE.MathUtils.lerp(segA.bankAngle, segB.bankAngle, segT),
      surface: segT < 0.5 ? segA.surface : segB.surface,
      isWaterFord: segA.isWaterFord || segB.isWaterFord,
      isCrest: segA.isCrest || segB.isCrest,
      isJump: segA.isJump || segB.isJump,
    };

    const relX = x - interpPos.x;
    const relZ = z - interpPos.z;
    const lateralOffsetM = relX * interpRight.x + relZ * interpRight.z;

    return {
      sample: interpSample,
      lateralOffsetM,
      distanceM: interpSample.distanceM,
    };
  };

  const terrainHeightAt = (x: number, z: number, hintDistanceM?: number): number => {
    const proj = projectPoint(x, z, hintDistanceM);
    const halfRoad = spec.roadWidthM * 0.5;
    const absLat = Math.abs(proj.lateralOffsetM);
    const roadSurfaceY =
      proj.sample.position.y +
      Math.sin(proj.sample.bankAngle) *
        THREE.MathUtils.clamp(proj.lateralOffsetM, -halfRoad, halfRoad) +
      0.06;

    // Flat drivable apron immediately beside the road so wheels never snag a vertical wall
    if (absLat <= halfRoad + 1.6) {
      return roadSurfaceY;
    }

    const shoulder = absLat - (halfRoad + 1.6);
    if (scandinavian) {
      // Steep carved mountain rock walls flanking both sides of the descent
      const wallRise =
        Math.pow(Math.min(1, shoulder / 14), 1.25) * 24 + Math.max(0, shoulder - 14) * 0.55;
      const cragStrata =
        (Math.sin(x * 0.13 + spec.seed) * Math.cos(z * 0.13) * 3.4 +
          Math.sin((x - z) * 0.27) * 1.7 +
          Math.cos((x + z) * 0.42) * 0.85) *
        Math.min(1, shoulder / 4.5);
      return roadSurfaceY + 0.12 + wallRise + cragStrata;
    }

    const noiseHill =
      (Math.sin(x * 0.03 + spec.seed) * Math.cos(z * 0.03) +
        Math.sin((x - z) * 0.06) * 0.45) *
      5.2;
    const snowBankRaise = spec.hasSnowBanks ? Math.min(1.1, shoulder * 0.25) : 0;
    const blend = Math.min(1, shoulder / 20);
    return roadSurfaceY - 0.04 + snowBankRaise + noiseHill * blend;
  };

  // Generate Deterministic Colliders (trees, roadside boulders, dense corner barriers, chevron signs, gantry posts)
  const colliders: StageCollider[] = [];
  const halfRoad = spec.roadWidthM * 0.5;

  // 1. Dense Roadside & Hillside Forests (perched on cliff ridges in Scandinavian mountain stages)
  const treeCount = 1760;
  for (let i = 0; i < treeCount; i++) {
    const sIdx = Math.floor(((i + 0.5) / treeCount) * (samples.length - 12)) + 6;
    const s = samples[sIdx];
    const side = i % 2 === 0 ? 1 : -1;
    const isOuterForest = i % 3 !== 0;
    const lat = scandinavian
      ? halfRoad + 10.5 + ((i * 59) % 44)
      : isOuterForest
        ? halfRoad + 14.0 + ((i * 59) % 48)
        : halfRoad + 4.2 + ((i * 73) % 18);
    const wx = s.position.x + s.right.x * side * lat;
    const wz = s.position.z + s.right.z * side * lat;
    const nearest = projectPoint(wx, wz);
    if (Math.abs(nearest.lateralOffsetM) < halfRoad + (scandinavian ? 8.5 : 3.6)) continue;
    const wy = terrainHeightAt(wx, wz, nearest.distanceM);
    const scale = 0.78 + ((i * 37) % 58) / 100;

    colliders.push({
      x: wx,
      y: wy,
      z: wz,
      radius: 0.65 * scale,
      scale,
      rotationY: ((i * 19) % 360) * (Math.PI / 180),
      variant: i,
      distanceM: s.distanceM,
      kind: 'tree',
    });
  }

  // 2. Roadside Rocks / Snowbanks (and extra cliff boulders on Scandinavian descents)
  const rockCount = scandinavian ? 340 : 220;
  for (let i = 0; i < rockCount; i++) {
    const sIdx = Math.floor(((i + 0.3) / rockCount) * (samples.length - 14)) + 8;
    const s = samples[sIdx];
    const side = i % 2 === 0 ? -1 : 1;
    const lat = scandinavian
      ? halfRoad + 2.5 + ((i * 19) % 11)
      : halfRoad + 2.4 + ((i * 17) % 9);
    const wx = s.position.x + s.right.x * side * lat;
    const wz = s.position.z + s.right.z * side * lat;
    const nearest = projectPoint(wx, wz);
    if (Math.abs(nearest.lateralOffsetM) < halfRoad + 2.2) continue;
    const wy = terrainHeightAt(wx, wz, nearest.distanceM);
    const scale = scandinavian
      ? 1.15 + ((i * 17) % 95) / 100
      : spec.hasSnowBanks
        ? 1.2
        : 0.72 + ((i * 13) % 60) / 100;

    colliders.push({
      x: wx,
      y: wy,
      z: wz,
      radius: 0.9 * scale,
      scale,
      rotationY: i * 0.7,
      variant: i,
      distanceM: s.distanceM,
      kind: 'rock',
    });
  }

  // 3. Continuous Barriers (Chunky Safety Block Barriers on Scandinavian descents, Guardrails elsewhere)
  for (let i = 8; i < samples.length - 10; i++) {
    const s = samples[i];
    const isCurve = Math.abs(s.curvature) > (scandinavian ? 0.011 : 0.02);
    const isDescentBlockRun = scandinavian && (i % 18 < 12);

    if (isCurve || isDescentBlockRun) {
      const outsideSide = s.curvature >= 0 ? -1 : 1;
      const sidesToPlace =
        scandinavian && Math.abs(s.curvature) <= 0.012 && i % 2 === 0
          ? [-1, 1]
          : scandinavian && Math.abs(s.curvature) > 0.015
            ? [outsideSide]
            : isCurve
              ? [outsideSide]
              : [i % 36 < 18 ? -1 : 1];

      for (const side of sidesToPlace) {
        const lat = halfRoad + (scandinavian ? 0.92 : 0.85);
        const wx = s.position.x + s.right.x * side * lat;
        const wz = s.position.z + s.right.z * side * lat;
        const wy = terrainHeightAt(wx, wz, s.distanceM);

        colliders.push({
          x: wx,
          y: wy,
          z: wz,
          radius: scandinavian ? 0.76 : 0.85,
          scale: 1,
          rotationY: Math.atan2(-s.tangent.x, -s.tangent.z),
          variant: i + (side > 0 ? 1 : 0),
          distanceM: s.distanceM,
          kind: 'barrier',
        });
      }
    }
  }

  // 4. Directional Chevron Arrow Signs at entry & apex of curves
  for (let i = 12; i < samples.length - 14; i += 8) {
    const s = samples[i];
    if (Math.abs(s.curvature) > 0.018) {
      const turnDir: 'left' | 'right' = s.curvature > 0 ? 'right' : 'left';
      const outsideSide = s.curvature > 0 ? -1 : 1;
      const lat = halfRoad + 2.05;
      const wx = s.position.x + s.right.x * outsideSide * lat;
      const wz = s.position.z + s.right.z * outsideSide * lat;
      const wy = terrainHeightAt(wx, wz, s.distanceM);

      colliders.push({
        x: wx,
        y: wy,
        z: wz,
        radius: 0.35,
        scale: 1,
        // Face oncoming driver (-tangent)
        rotationY: Math.atan2(-s.tangent.x, -s.tangent.z),
        variant: i,
        distanceM: s.distanceM,
        kind: 'sign',
        signDirection: turnDir,
      });
    }
  }

  // 4b. LUISERSTECH Official Sponsor Billboards along roadside
  const sponsorStep = scandinavian ? 9 : 14;
  for (let i = 7; i < samples.length - 10; i += sponsorStep) {
    const s = samples[i];
    const preferRight = Math.floor(i / sponsorStep) % 2 === 0;
    const outsideSide = s.curvature > 0 ? -1 : 1;
    // Place away from sharp-curve chevron signs so they never overlap
    const side = Math.abs(s.curvature) > 0.018 ? -outsideSide : preferRight ? 1 : -1;
    const lat = halfRoad + 2.25;
    const wx = s.position.x + s.right.x * side * lat;
    const wz = s.position.z + s.right.z * side * lat;
    const nearest = projectPoint(wx, wz);
    if (Math.abs(nearest.lateralOffsetM) < halfRoad + 1.85) continue;
    const wy = terrainHeightAt(wx, wz, nearest.distanceM);

    colliders.push({
      x: wx,
      y: wy,
      z: wz,
      radius: 0.55,
      scale: 1,
      rotationY: Math.atan2(-s.tangent.x, -s.tangent.z) + side * -0.18,
      variant: i,
      distanceM: s.distanceM,
      kind: 'sponsor',
    });
  }

  // 5. Start & Finish Gantry Posts
  [4, samples.length - 6].forEach((idx) => {
    const s = samples[idx];
    [-1, 1].forEach((side) => {
      const lat = halfRoad + 0.75;
      const wx = s.position.x + s.right.x * side * lat;
      const wz = s.position.z + s.right.z * side * lat;
      colliders.push({
        x: wx,
        y: s.position.y,
        z: wz,
        radius: 0.45,
        scale: 1,
        rotationY: 0,
        variant: idx,
        distanceM: s.distanceM,
        kind: 'gantry',
      });
    });
  });

  return {
    spec,
    curve,
    samples,
    totalLengthM: rawLength,
    pacenotes,
    colliders,
    sectorDistances,
    minX,
    maxX,
    minZ,
    maxZ,
    sampleAtDistance,
    projectPoint,
    terrainHeightAt,
  };
}

function buildPacenotes(samples: TrackSample[], spec: StageSpec): Pacenote[] {
  const notes: Pacenote[] = [];
  let idCounter = 1;
  let lastNoteDist = -40;

  for (let i = 8; i < samples.length - 8; i += 3) {
    const s = samples[i];
    if (s.distanceM - lastNoteDist < 55) continue;

    let maxAbsCurv = 0;
    let avgSignedCurv = 0;
    let hasJump = false;
    let hasCrest = false;
    let hasWater = false;
    let hasIce = false;

    for (let j = i; j < Math.min(samples.length - 1, i + 8); j++) {
      const sj = samples[j];
      const absC = Math.abs(sj.curvature);
      if (absC > maxAbsCurv) maxAbsCurv = absC;
      avgSignedCurv += sj.curvature;
      if (sj.isJump) hasJump = true;
      if (sj.isCrest) hasCrest = true;
      if (sj.isWaterFord) hasWater = true;
      if (sj.surface === 'ice') hasIce = true;
    }

    if (maxAbsCurv > 0.011 || hasJump || hasWater) {
      const isRight = avgSignedCurv >= 0;
      let severity: 1 | 2 | 3 | 4 | 5 | 6 = 6;
      if (maxAbsCurv > 0.055) severity = 1;
      else if (maxAbsCurv > 0.038) severity = 2;
      else if (maxAbsCurv > 0.026) severity = 3;
      else if (maxAbsCurv > 0.017) severity = 4;
      else if (maxAbsCurv > 0.011) severity = 5;

      const isHairpin = severity === 1 && maxAbsCurv > 0.068;
      const dontCut = severity <= 3 && spec.roadWidthM < 8.2 && i % 2 === 0;

      let direction: Pacenote['direction'] = isRight ? 'right' : 'left';
      if (maxAbsCurv <= 0.011 && (hasJump || hasCrest)) {
        direction = 'crest';
      }

      let labelEs = '';
      if (direction === 'crest') {
        labelEs = hasJump ? 'Rasante con Salto!' : 'Rasante a Fondo';
      } else {
        const dirWord = direction === 'left' ? 'Izquierda' : 'Derecha';
        labelEs = isHairpin ? `Horquilla ${dirWord}` : `${dirWord} ${severity}`;
        if (hasJump) labelEs += ' · Salto';
        else if (hasCrest) labelEs += ' · Rasante';
        if (dontCut) labelEs += ' · No Cortar';
      }

      if (hasWater) labelEs += ' · Vado de Agua';
      else if (hasIce) labelEs += ' · Hielo';

      const surfaceWarning: Pacenote['surfaceWarning'] = hasWater
        ? 'water'
        : hasIce
          ? 'ice'
          : spec.primarySurface === 'deep_mud'
            ? 'mud'
            : undefined;

      notes.push({
        id: idCounter++,
        distanceM: s.distanceM,
        direction,
        severity,
        isHairpin,
        hasCrest,
        hasJump,
        dontCut,
        surfaceWarning,
        labelEs,
      });

      lastNoteDist = s.distanceM;
    }
  }

  return notes;
}
