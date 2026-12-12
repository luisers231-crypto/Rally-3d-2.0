import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BiomeFoliage, GraphicsQuality } from '../types';
import { GeneratedStageData, isScandinavianStage } from './TrackSpline';
import {
  createBarkTexture,
  createBlockBarrierTexture,
  createChevronSignTexture,
  createFoliageTexture,
  createGantryBannerTexture,
  createGuardrailTexture,
  createHouseFacadeTexture,
  createLuiserstechSponsorTexture,
  createRoadTexture,
  createRockCliffTexture,
  createTerrainTexture,
} from '../graphics/ProceduralTextures';

export interface BuiltStageMeshes {
  group: THREE.Group;
  update?: (dt: number) => void;
  dispose: () => void;
}

const QUALITY_FOLIAGE_RATIO: Record<GraphicsQuality, number> = {
  Ultra: 1.0,
  High: 0.85,
  Medium: 0.6,
  Low: 0.38,
};

const QUALITY_GRASS_COUNT: Record<GraphicsQuality, number> = {
  Ultra: 12000,
  High: 9000,
  Medium: 5200,
  Low: 2200,
};

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = parts.map((p) => {
    const ni = p.index ? p.toNonIndexed() : p;
    if (ni !== p) p.dispose();
    if (!ni.getAttribute('uv')) {
      const count = ni.getAttribute('position').count;
      ni.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
    }
    return ni;
  });
  const merged = mergeGeometries(nonIndexed, false);
  nonIndexed.forEach((g) => g.dispose());
  return merged ?? new THREE.BoxGeometry(0.5, 0.5, 0.5);
}

function perturbGeometry(geo: THREE.BufferGeometry, ampXZ: number, ampY: number, seed: number) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = Math.sin(x * 2.9 + y * 2.1 + seed) * Math.cos(z * 3.3 - y * 1.7);
    pos.setXYZ(i, x + n * ampXZ, y + n * ampY, z - n * ampXZ * 0.8);
  }
  geo.computeVertexNormals();
}

function buildConiferArchetype(): {
  trunkGeo: THREE.BufferGeometry;
  crownGeo: THREE.BufferGeometry;
  trunkColor: number;
  crownPalette: number[];
} {
  const trunkParts: THREE.BufferGeometry[] = [];
  const mainTrunk = new THREE.CylinderGeometry(0.11, 0.36, 5.2, 7);
  mainTrunk.translate(0, 2.6, 0);
  trunkParts.push(mainTrunk);

  // Subtle lower root flares
  for (let r = 0; r < 3; r++) {
    const ang = (r * Math.PI * 2) / 3;
    const root = new THREE.CylinderGeometry(0.08, 0.16, 0.95, 5);
    root.rotateZ(0.55);
    root.rotateY(ang);
    root.translate(Math.cos(ang) * 0.2, 0.35, Math.sin(ang) * 0.2);
    trunkParts.push(root);
  }

  const crownParts: THREE.BufferGeometry[] = [];
  const tiers = [
    { y: 2.6, r: 2.35, h: 2.3 },
    { y: 4.0, r: 2.05, h: 2.2 },
    { y: 5.35, r: 1.68, h: 2.1 },
    { y: 6.6, r: 1.25, h: 1.9 },
    { y: 7.7, r: 0.82, h: 1.7 },
  ];
  tiers.forEach((t, idx) => {
    const cone = new THREE.ConeGeometry(t.r, t.h, 9, 2);
    cone.rotateY(idx * 0.55);
    cone.translate(0, t.y, 0);
    perturbGeometry(cone, 0.16, 0.1, idx * 1.7);
    crownParts.push(cone);
  });

  return {
    trunkGeo: mergeParts(trunkParts),
    crownGeo: mergeParts(crownParts),
    trunkColor: 0x4b3626,
    crownPalette: [0x1f4526, 0x28542e, 0x316236, 0x1b3b22],
  };
}

function buildEucalyptusArchetype(): {
  trunkGeo: THREE.BufferGeometry;
  crownGeo: THREE.BufferGeometry;
  trunkColor: number;
  crownPalette: number[];
} {
  const trunkParts: THREE.BufferGeometry[] = [];
  const mainTrunk = new THREE.CylinderGeometry(0.18, 0.32, 5.8, 7);
  mainTrunk.translate(0, 2.9, 0);
  trunkParts.push(mainTrunk);

  const branches = [
    { rx: 0.42, rz: 0.32, len: 3.4, x: 0.72, y: 6.1, z: 0.55 },
    { rx: -0.38, rz: -0.28, len: 3.2, x: -0.68, y: 6.0, z: -0.52 },
    { rx: 0.25, rz: -0.44, len: 3.0, x: -0.62, y: 6.2, z: 0.44 },
    { rx: -0.22, rz: 0.22, len: 3.5, x: 0.28, y: 6.8, z: -0.28 },
  ];
  branches.forEach((b) => {
    const br = new THREE.CylinderGeometry(0.07, 0.14, b.len, 6);
    br.rotateX(b.rx);
    br.rotateZ(b.rz);
    br.translate(b.x, b.y, b.z);
    trunkParts.push(br);
  });

  const crownParts: THREE.BufferGeometry[] = [];
  const canopies = [
    { x: 1.35, y: 7.5, z: 1.0, sx: 1.65, sy: 1.05, sz: 1.5 },
    { x: -1.3, y: 7.3, z: -0.95, sx: 1.55, sy: 1.0, sz: 1.5 },
    { x: -1.15, y: 7.6, z: 0.9, sx: 1.45, sy: 0.95, sz: 1.4 },
    { x: 0.45, y: 8.6, z: -0.45, sx: 1.85, sy: 1.15, sz: 1.75 },
    { x: 0.15, y: 7.1, z: 0.1, sx: 1.5, sy: 0.9, sz: 1.45 },
  ];
  canopies.forEach((c, idx) => {
    const blob = new THREE.DodecahedronGeometry(1.15, 1);
    blob.scale(c.sx, c.sy, c.sz);
    blob.translate(c.x, c.y, c.z);
    perturbGeometry(blob, 0.18, 0.12, idx * 2.3);
    crownParts.push(blob);
  });

  return {
    trunkGeo: mergeParts(trunkParts),
    crownGeo: mergeParts(crownParts),
    trunkColor: 0xc5bdb0, // Pale peeling eucalyptus bark
    crownPalette: [0x3d6d48, 0x4e7e57, 0x5c8c62, 0x45744e],
  };
}

function buildBiomeSpecialtyArchetype(biome: BiomeFoliage): {
  trunkGeo: THREE.BufferGeometry;
  crownGeo: THREE.BufferGeometry;
  trunkColor: number;
  crownPalette: number[];
} {
  switch (biome) {
    case 'savanna_acacia': {
      const trunk = new THREE.CylinderGeometry(0.16, 0.34, 4.4, 7);
      trunk.translate(0, 2.2, 0);
      const b1 = new THREE.CylinderGeometry(0.08, 0.15, 2.2, 5);
      b1.rotateZ(-0.55);
      b1.translate(0.7, 4.1, 0);
      const b2 = new THREE.CylinderGeometry(0.08, 0.15, 2.2, 5);
      b2.rotateZ(0.55);
      b2.translate(-0.7, 4.1, 0);
      const top1 = new THREE.CylinderGeometry(3.2, 1.5, 0.85, 10);
      top1.translate(0, 4.9, 0);
      const top2 = new THREE.CylinderGeometry(2.1, 1.0, 0.65, 9);
      top2.translate(1.1, 5.2, 0.5);
      return {
        trunkGeo: mergeParts([trunk, b1, b2]),
        crownGeo: mergeParts([top1, top2]),
        trunkColor: 0x4b382a,
        crownPalette: [0x586b2c, 0x6f7a32, 0x4b5c26],
      };
    }
    case 'mediterranean_cypress': {
      const trunk = new THREE.CylinderGeometry(0.14, 0.25, 2.5, 7);
      trunk.translate(0, 1.25, 0);
      const c1 = new THREE.ConeGeometry(1.12, 4.2, 9);
      c1.translate(0, 4.0, 0);
      const c2 = new THREE.ConeGeometry(0.92, 4.2, 9);
      c2.translate(0, 6.1, 0);
      perturbGeometry(c1, 0.08, 0.06, 1);
      perturbGeometry(c2, 0.08, 0.06, 2);
      return {
        trunkGeo: mergeParts([trunk]),
        crownGeo: mergeParts([c1, c2]),
        trunkColor: 0x4f3d2f,
        crownPalette: [0x2d4a2d, 0x3b5c34, 0x263f26],
      };
    }
    case 'nordic_birch': {
      const trunk = new THREE.CylinderGeometry(0.11, 0.22, 6.2, 7);
      trunk.translate(0, 3.1, 0);
      const c1 = new THREE.DodecahedronGeometry(1.65, 1);
      c1.scale(1.1, 1.25, 1.1);
      c1.translate(0, 5.2, 0);
      const c2 = new THREE.DodecahedronGeometry(1.25, 1);
      c2.translate(0.65, 6.4, 0.35);
      const c3 = new THREE.DodecahedronGeometry(1.15, 1);
      c3.translate(-0.6, 6.1, -0.35);
      return {
        trunkGeo: mergeParts([trunk]),
        crownGeo: mergeParts([c1, c2, c3]),
        trunkColor: 0xd9dee3,
        crownPalette: [0x4c6e37, 0x6a8a3e, 0x8ea340],
      };
    }
    case 'arid_cactus_scrub': {
      const trunk = new THREE.CylinderGeometry(0.22, 0.27, 3.6, 7);
      trunk.translate(0, 1.8, 0);
      const armL = new THREE.CylinderGeometry(0.14, 0.16, 1.6, 6);
      armL.rotateZ(0.45);
      armL.translate(-0.55, 2.2, 0);
      const armR = new THREE.CylinderGeometry(0.14, 0.16, 1.4, 6);
      armR.rotateZ(-0.45);
      armR.translate(0.55, 2.5, 0);
      const scrub = new THREE.DodecahedronGeometry(1.05, 0);
      scrub.scale(1.4, 0.6, 1.4);
      scrub.translate(0, 0.55, 0);
      return {
        trunkGeo: mergeParts([trunk, armL, armR]),
        crownGeo: mergeParts([scrub]),
        trunkColor: 0x4a7342,
        crownPalette: [0x6b7844, 0x85844c, 0x56643a],
      };
    }
    default:
      return buildConiferArchetype();
  }
}

function createShrubGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const offsets = [
    { x: 0, y: 0.42, z: 0, r: 0.65 },
    { x: 0.42, y: 0.32, z: 0.22, r: 0.48 },
    { x: -0.38, y: 0.34, z: -0.18, r: 0.5 },
    { x: 0.05, y: 0.3, z: -0.38, r: 0.44 },
  ];
  offsets.forEach((o, i) => {
    const g = new THREE.DodecahedronGeometry(o.r, 1);
    g.scale(1.15, 0.85, 1.15);
    g.translate(o.x, o.y, o.z);
    perturbGeometry(g, 0.08, 0.06, i * 3.1);
    parts.push(g);
  });
  return mergeParts(parts);
}

function createGrassTuftGeometry(): THREE.BufferGeometry {
  const verts: number[] = [];
  const colors: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  const bladeCount = 7;
  for (let b = 0; b < bladeCount; b++) {
    const ang = (b / bladeCount) * Math.PI * 2 + (b % 2) * 0.25;
    const bx = Math.cos(ang) * 0.14;
    const bz = Math.sin(ang) * 0.14;
    const leanX = Math.cos(ang) * (0.24 + (b % 3) * 0.08);
    const leanZ = Math.sin(ang) * (0.24 + (b % 3) * 0.08);
    const h = 0.55 + (b % 3) * 0.18;
    const w = 0.075;

    const px = -Math.sin(ang) * w;
    const pz = Math.cos(ang) * w;

    // 2 segments per blade so tips bend gracefully
    const x0L = bx - px;
    const z0L = bz - pz;
    const x0R = bx + px;
    const z0R = bz + pz;

    const x1L = bx + leanX * 0.38 - px * 0.55;
    const y1 = h * 0.55;
    const z1L = bz + leanZ * 0.38 - pz * 0.55;
    const x1R = bx + leanX * 0.38 + px * 0.55;
    const z1R = bz + leanZ * 0.38 + pz * 0.55;

    const xTip = bx + leanX;
    const yTip = h;
    const zTip = bz + leanZ;

    // Quad lower segment (2 tris) + tip triangle (1 tri)
    verts.push(
      x0L, 0, z0L, x0R, 0, z0R, x1L, y1, z1L,
      x0R, 0, z0R, x1R, y1, z1R, x1L, y1, z1L,
      x1L, y1, z1L, x1R, y1, z1R, xTip, yTip, zTip,
    );

    // Neutral root-to-tip shading so instanceColor cleanly controls green grass vs icy blue-white frost
    const rootCol = [0.46, 0.48, 0.5];
    const midCol = [0.78, 0.8, 0.82];
    const tipCol = [1.0, 1.0, 1.0];
    colors.push(
      ...rootCol, ...rootCol, ...midCol,
      ...rootCol, ...midCol, ...midCol,
      ...midCol, ...midCol, ...tipCol,
    );

    for (let k = 0; k < 9; k++) {
      normals.push(0, 1, 0);
    }
    uvs.push(
      0, 0, 1, 0, 0, 0.5,
      1, 0, 1, 0.5, 0, 0.5,
      0, 0.5, 1, 0.5, 0.5, 1,
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

function applyWindShader(
  mat: THREE.MeshStandardMaterial,
  windTimeUniform: { value: number },
  strength: number,
) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windTimeUniform;
    shader.vertexShader =
      `uniform float uWindTime;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 windInstPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
          vec3 windInstPos = vec3(0.0);
        #endif
        float windH = max(0.0, transformed.y);
        float gust1 = sin(uWindTime * 2.4 + windInstPos.x * 0.22 + windInstPos.z * 0.18);
        float gust2 = cos(uWindTime * 3.9 + windInstPos.x * 0.52 - windInstPos.z * 0.41);
        float bend = (gust1 * 0.72 + gust2 * 0.28) * ${strength.toFixed(3)} * windH * windH;
        transformed.x += bend;
        transformed.z += bend * 0.65;`,
      );
  };
  mat.customProgramCacheKey = () => `wind_sway_${strength}`;
}

function createSafetyBlockGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.39, 0);
  shape.lineTo(0.39, 0);
  shape.lineTo(0.36, 0.24);
  shape.lineTo(0.21, 0.92);
  shape.lineTo(-0.21, 0.92);
  shape.lineTo(-0.36, 0.24);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 2.95,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -1.475);

  // Remap UVs so the block texture wraps cleanly along length (Z) and height (Y)
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  if (pos && uv) {
    for (let i = 0; i < pos.count; i++) {
      const u = THREE.MathUtils.clamp((pos.getZ(i) + 1.52) / 3.04, 0, 1);
      const v = THREE.MathUtils.clamp(pos.getY(i) / 0.96, 0, 1);
      uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;
  }
  geo.computeVertexNormals();
  return geo;
}

function createRockCliffSlabGeometry(): THREE.BufferGeometry {
  const geo = new THREE.DodecahedronGeometry(1.0, 1);
  geo.scale(1.65, 3.6, 2.2);
  perturbGeometry(geo, 0.34, 0.42, 7.3);
  geo.translate(0, 1.8, 0);
  return geo;
}

export function buildStage3DEnvironment(
  stageData: GeneratedStageData,
  quality: GraphicsQuality,
  maxAnisotropy: number,
): BuiltStageMeshes {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const { spec, samples, colliders } = stageData;
  const halfWidth = spec.roadWidthM * 0.5;

  // 1. Road Ribbon BufferGeometry (CCW winding from above: normal = +Y UP)
  const roadVerts: number[] = [];
  const roadUvs: number[] = [];
  const roadColors: number[] = [];
  const roadIndices: number[] = [];

  const primaryCol = new THREE.Color('#FFFFFF');
  const iceCol = new THREE.Color('#B8E3FF');
  const mudCol = new THREE.Color('#634932');
  const waterCol = new THREE.Color('#4B778D');

  let minSampleY = Infinity;

  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    if (s.position.y < minSampleY) minSampleY = s.position.y;
    const bankY = Math.sin(s.bankAngle) * halfWidth;

    const lx = s.position.x - s.right.x * halfWidth;
    const ly = s.position.y - bankY + 0.06;
    const lz = s.position.z - s.right.z * halfWidth;

    const rx = s.position.x + s.right.x * halfWidth;
    const ry = s.position.y + bankY + 0.06;
    const rz = s.position.z + s.right.z * halfWidth;

    roadVerts.push(lx, ly, lz, rx, ry, rz);
    const vCoord = s.distanceM / 9;
    roadUvs.push(0, vCoord, 1, vCoord);

    let c = primaryCol;
    if (s.isWaterFord) c = waterCol;
    else if (s.surface === 'ice') c = iceCol;
    else if (s.surface === 'deep_mud' && spec.primarySurface !== 'deep_mud') c = mudCol;

    roadColors.push(c.r, c.g, c.b, c.r, c.g, c.b);

    if (i < samples.length - 1) {
      const a = i * 2;
      const b = i * 2 + 1;
      const cIdx = (i + 1) * 2;
      const d = (i + 1) * 2 + 1;
      roadIndices.push(a, b, cIdx, b, d, cIdx);
    }
  }

  const roadGeo = track(new THREE.BufferGeometry());
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadVerts, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setAttribute('color', new THREE.Float32BufferAttribute(roadColors, 3));
  roadGeo.setIndex(roadIndices);
  roadGeo.computeVertexNormals();

  const isSnowStage = spec.primarySurface === 'snow' || spec.primarySurface === 'ice';
  const isWinterPass = isSnowStage || spec.hasSnowBanks;
  const isScandinavian = isScandinavianStage(spec);

  const roadTex = track(createRoadTexture(spec.primarySurface, spec.roadColor, maxAnisotropy));
  const roadMat = track(
    new THREE.MeshStandardMaterial({
      map: roadTex,
      vertexColors: true,
      roughness: isSnowStage ? 0.32 : spec.primarySurface === 'wet_asphalt' ? 0.35 : 0.85,
      metalness: isSnowStage || spec.primarySurface === 'wet_asphalt' ? 0.12 : 0.02,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
  );

  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  roadMesh.frustumCulled = false;
  group.add(roadMesh);

  // 2. Separate Left & Right Terrain Shoulder Ribbons (granite rock cliff walls on Scandinavian descents)
  const groundTex = track(createTerrainTexture(spec.groundColor, maxAnisotropy, isWinterPass));
  const cliffWallTex = isScandinavian
    ? track(createRockCliffTexture(isSnowStage, maxAnisotropy))
    : null;
  const terrainMat = track(
    new THREE.MeshStandardMaterial({
      map: cliffWallTex ?? groundTex,
      roughness: isScandinavian ? 0.88 : isSnowStage ? 0.36 : isWinterPass ? 0.65 : 0.94,
      metalness: isScandinavian ? 0.06 : isSnowStage ? 0.14 : 0.0,
      side: THREE.DoubleSide,
    }),
  );

  const buildShoulderRibbon = (offsets: number[]) => {
    const verts: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const cols = offsets.length;

    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const bankY = Math.sin(s.bankAngle) * halfWidth;

      for (let j = 0; j < cols; j++) {
        const lat = offsets[j];
        const wx = s.position.x + s.right.x * lat;
        const wz = s.position.z + s.right.z * lat;

        let wy: number;
        if (Math.abs(lat) <= halfWidth + 0.1) {
          // Flush 3cm below exact banked road edge so zero gap and zero poke-through
          wy = s.position.y + (lat < 0 ? -bankY : bankY) + 0.03;
        } else if (Math.abs(lat) <= halfWidth + 1.65) {
          // Flat drivable apron matching road edge height
          wy = s.position.y + (lat < 0 ? -bankY : bankY) + 0.02;
        } else {
          wy = stageData.terrainHeightAt(wx, wz, s.distanceM);
          // Safety check against ALL road legs so a curving shoulder never covers another turn
          const nearest = stageData.projectPoint(wx, wz);
          if (Math.abs(nearest.lateralOffsetM) < halfWidth + 2.4) {
            wy = Math.min(wy, nearest.sample.position.y - 1.15);
          }
        }

        verts.push(wx, wy, wz);
        uvs.push(
          isScandinavian ? s.distanceM * 0.035 : wx * 0.025,
          isScandinavian ? (wy + Math.abs(lat) * 0.5) * 0.045 : wz * 0.025,
        );
      }
    }

    for (let r = 0; r < samples.length - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c;
        const b = r * cols + c + 1;
        const d = (r + 1) * cols + c;
        const e = (r + 1) * cols + c + 1;
        indices.push(a, b, d, b, e, d);
      }
    }

    const geo = track(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, terrainMat);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
  };

  if (isScandinavian) {
    buildShoulderRibbon([
      -68,
      -42,
      -24,
      -13,
      -halfWidth - 6.5,
      -halfWidth - 3.2,
      -halfWidth - 1.6,
      -halfWidth - 0.02,
    ]);
    buildShoulderRibbon([
      halfWidth + 0.02,
      halfWidth + 1.6,
      halfWidth + 3.2,
      halfWidth + 6.5,
      13,
      24,
      42,
      68,
    ]);
  } else {
    buildShoulderRibbon([-65, -36, -18, -8, -halfWidth - 1.6, -halfWidth - 0.02]);
    buildShoulderRibbon([halfWidth + 0.02, halfWidth + 1.6, 8, 18, 36, 65]);
  }

  // Solid Outer Horizon Terrain Floor (follows road descent elevation cleanly)
  const pad = 950;
  const spanX = stageData.maxX - stageData.minX + pad * 2;
  const spanZ = stageData.maxZ - stageData.minZ + pad * 2;
  const cx = (stageData.minX + stageData.maxX) * 0.5;
  const cz = (stageData.minZ + stageData.maxZ) * 0.5;
  const farFloorGeo = track(new THREE.PlaneGeometry(spanX, spanZ, 48, 48));
  farFloorGeo.rotateX(-Math.PI / 2);
  const farPos = farFloorGeo.attributes.position;
  for (let i = 0; i < farPos.count; i++) {
    const px = farPos.getX(i);
    const pz = farPos.getZ(i);
    const wx = px + cx;
    const wz = pz + cz;
    const nearest = stageData.projectPoint(wx, wz);
    const distToRoad = Math.abs(nearest.lateralOffsetM);
    const ridge =
      Math.max(0, (distToRoad - 52) * 0.085) *
      (0.5 + 0.5 * Math.sin(wx * 0.015) * Math.cos(wz * 0.015));
    const safeBase = isScandinavian
      ? nearest.sample.position.y - 5.5
      : Math.min(minSampleY - 12, nearest.sample.position.y - 4.5);
    farPos.setY(i, safeBase + ridge);
  }
  farFloorGeo.computeVertexNormals();

  const farFloorMat = track(
    new THREE.MeshStandardMaterial({
      map: groundTex,
      color: new THREE.Color(spec.groundColor).multiplyScalar(isSnowStage ? 0.94 : 0.88),
      roughness: isSnowStage ? 0.45 : 0.96,
      metalness: isSnowStage ? 0.1 : 0.0,
    }),
  );
  const farFloor = new THREE.Mesh(farFloorGeo, farFloorMat);
  farFloor.position.set(cx, 0, cz);
  group.add(farFloor);

  // 3. Collidable Trees, Rocks, Continuous Barriers, Chevron Signs & LUISERSTECH Sponsor Boards
  const treeColliders = colliders.filter((c) => c.kind === 'tree');
  const rockColliders = colliders.filter((c) => c.kind === 'rock');
  const barrierColliders = colliders.filter((c) => c.kind === 'barrier');
  const sponsorColliders = colliders.filter((c) => c.kind === 'sponsor');
  const leftSignColliders = colliders.filter((c) => c.kind === 'sign' && c.signDirection === 'left');
  const rightSignColliders = colliders.filter((c) => c.kind === 'sign' && c.signDirection === 'right');

  const ratio = QUALITY_FOLIAGE_RATIO[quality];
  const visibleTrees = treeColliders.slice(0, Math.floor(treeColliders.length * ratio));

  const dummy = new THREE.Object3D();
  const colorObj = new THREE.Color();
  const windTimeUniform = { value: 0 };

  const barkTex = track(createBarkTexture('#58402F'));
  const eucBarkTex = track(createBarkTexture('#C9C2B5'));
  const foliageTex = track(createFoliageTexture());

  const coniferArchetype = buildConiferArchetype();
  const eucalyptusArchetype = buildEucalyptusArchetype();
  const specialtyArchetype = buildBiomeSpecialtyArchetype(spec.foliage);
  track(coniferArchetype.trunkGeo);
  track(coniferArchetype.crownGeo);
  track(eucalyptusArchetype.trunkGeo);
  track(eucalyptusArchetype.crownGeo);
  track(specialtyArchetype.trunkGeo);
  track(specialtyArchetype.crownGeo);

  if (isWinterPass) {
    coniferArchetype.crownPalette = isSnowStage
      ? [0xdbeafe, 0xe2e8f0, 0x2f5443, 0xcbd5e1]
      : [0xcbe3f7, 0x264c34, 0x345e40, 0x94a3b8];
    if (spec.foliage === 'nordic_birch') {
      specialtyArchetype.crownPalette = isSnowStage
        ? [0xe2e8f0, 0xdbeafe, 0x94a3b8]
        : [0xcbd5e1, 0x64748b, 0x4c6e37];
    }
  }

  const coniferList: typeof visibleTrees = [];
  const eucalyptusList: typeof visibleTrees = [];
  const specialtyList: typeof visibleTrees = [];

  visibleTrees.forEach((c) => {
    const mod = c.variant % 10;
    if (isWinterPass) {
      if (spec.foliage === 'nordic_birch' && mod < 4) specialtyList.push(c);
      else coniferList.push(c);
    } else if (spec.foliage === 'eucalyptus_grove') {
      if (mod < 6) eucalyptusList.push(c);
      else coniferList.push(c);
    } else if (
      spec.foliage === 'mediterranean_cypress' ||
      spec.foliage === 'savanna_acacia' ||
      spec.foliage === 'nordic_birch' ||
      spec.foliage === 'arid_cactus_scrub'
    ) {
      if (mod < 4) specialtyList.push(c);
      else if (mod < 7) coniferList.push(c);
      else eucalyptusList.push(c);
    } else {
      if (mod < 6) coniferList.push(c);
      else eucalyptusList.push(c);
    }
  });

  const renderTreeBatch = (
    list: typeof visibleTrees,
    arch: ReturnType<typeof buildConiferArchetype>,
    usePaleBark: boolean,
  ) => {
    if (list.length === 0) return;
    const tMat = track(
      new THREE.MeshStandardMaterial({
        color: arch.trunkColor,
        map: usePaleBark ? eucBarkTex : barkTex,
        roughness: 0.92,
      }),
    );
    const cMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: foliageTex,
        roughness: 0.84,
      }),
    );
    applyWindShader(cMat, windTimeUniform, 0.012);

    const tMesh = new THREE.InstancedMesh(arch.trunkGeo, tMat, list.length);
    const cMesh = new THREE.InstancedMesh(arch.crownGeo, cMat, list.length);
    tMesh.castShadow = quality === 'Ultra' || quality === 'High';
    cMesh.castShadow = quality === 'Ultra' || quality === 'High';

    list.forEach((c, i) => {
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(0, c.rotationY, 0);
      dummy.scale.set(c.scale, c.scale * (0.95 + (c.variant % 5) * 0.04), c.scale);
      dummy.updateMatrix();
      tMesh.setMatrixAt(i, dummy.matrix);
      cMesh.setMatrixAt(i, dummy.matrix);

      colorObj.setHex(arch.crownPalette[c.variant % arch.crownPalette.length]);
      cMesh.setColorAt(i, colorObj);
    });
    tMesh.instanceMatrix.needsUpdate = true;
    cMesh.instanceMatrix.needsUpdate = true;
    if (cMesh.instanceColor) cMesh.instanceColor.needsUpdate = true;
    tMesh.computeBoundingSphere();
    cMesh.computeBoundingSphere();
    group.add(tMesh);
    group.add(cMesh);
  };

  renderTreeBatch(coniferList, coniferArchetype, false);
  renderTreeBatch(eucalyptusList, eucalyptusArchetype, true);
  renderTreeBatch(
    specialtyList,
    specialtyArchetype,
    spec.foliage === 'nordic_birch',
  );

  // 3b. Dense Wind-Animated Grass, Pasture & Wild Shrub Cover across the Terrain
  const shrubGeo = track(createShrubGeometry());
  const shrubMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: foliageTex,
      roughness: 0.88,
    }),
  );
  applyWindShader(shrubMat, windTimeUniform, 0.065);

  const shrubCount = Math.floor(1100 * ratio);
  const shrubPalette = isSnowStage
    ? [0xdbeafe, 0xeef6ff, 0xbae6fd, 0x94a3b8]
    : spec.hasSnowBanks
      ? [0xdbeafe, 0x4b6352, 0x94a3b8]
      : spec.foliage === 'savanna_acacia' || spec.foliage === 'arid_cactus_scrub'
        ? [0x586b2c, 0x737c36, 0x4b5c26]
        : [0x2b5a27, 0x3a7030, 0x4b8238, 0x234c21];

  const shrubPositions: { x: number; y: number; z: number; rot: number; scale: number; col: number }[] = [];
  for (let i = 0; i < shrubCount; i++) {
    const sIdx = Math.floor(((i + 0.3) / shrubCount) * (samples.length - 10)) + 5;
    const s = samples[sIdx];
    const side = i % 2 === 0 ? 1 : -1;
    const lat = halfWidth + 2.4 + ((i * 37) % 44);
    const wx = s.position.x + s.right.x * side * lat + s.tangent.x * ((i % 5) - 2) * 0.8;
    const wz = s.position.z + s.right.z * side * lat + s.tangent.z * ((i % 5) - 2) * 0.8;
    const nearest = stageData.projectPoint(wx, wz);
    if (Math.abs(nearest.lateralOffsetM) < halfWidth + 2.1) continue;
    const wy = stageData.terrainHeightAt(wx, wz, nearest.distanceM);
    shrubPositions.push({
      x: wx,
      y: wy - 0.08,
      z: wz,
      rot: ((i * 47) % 360) * (Math.PI / 180),
      scale: 0.65 + ((i * 19) % 75) / 100,
      col: shrubPalette[i % shrubPalette.length],
    });
  }

  if (shrubPositions.length > 0) {
    const shrubs = new THREE.InstancedMesh(shrubGeo, shrubMat, shrubPositions.length);
    shrubPositions.forEach((sh, i) => {
      dummy.position.set(sh.x, sh.y, sh.z);
      dummy.rotation.set(0, sh.rot, 0);
      dummy.scale.set(sh.scale, sh.scale, sh.scale);
      dummy.updateMatrix();
      shrubs.setMatrixAt(i, dummy.matrix);
      colorObj.setHex(sh.col);
      shrubs.setColorAt(i, colorObj);
    });
    shrubs.instanceMatrix.needsUpdate = true;
    if (shrubs.instanceColor) shrubs.instanceColor.needsUpdate = true;
    shrubs.computeBoundingSphere();
    group.add(shrubs);
  }

  // Dense Wind-Swaying Grass & Pasture Tufts (or Frozen Ice/Snow Drifts on Snow/Ice Countries)
  const targetGrassCount = isSnowStage ? Math.floor(QUALITY_GRASS_COUNT[quality] * 0.45) : QUALITY_GRASS_COUNT[quality];
  const grassGeo = track(createGrassTuftGeometry());
  const grassMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: isSnowStage ? 0.24 : 0.82,
      metalness: isSnowStage ? 0.16 : 0.0,
      side: THREE.DoubleSide,
    }),
  );
  applyWindShader(grassMat, windTimeUniform, isSnowStage ? 0.05 : 0.24);

  const grassPalette = isSnowStage
    ? [0xdbeafe, 0xeef6ff, 0xbae6fd, 0xf8fafc]
    : spec.hasSnowBanks
      ? [0xcbe3f7, 0x94a3b8, 0x5d7660]
      : spec.foliage === 'savanna_acacia' || spec.foliage === 'arid_cactus_scrub'
        ? [0x8b943a, 0xa89b44, 0x6f7a32]
        : [0x4c8c33, 0x63a43b, 0x3b7829, 0x76b347];

  const grassSpots: { x: number; y: number; z: number; rot: number; sx: number; sy: number; col: number }[] = [];
  for (let i = 0; i < targetGrassCount; i++) {
    const sIdx = Math.floor(((i + 0.5) / targetGrassCount) * (samples.length - 8)) + 4;
    const s = samples[sIdx];
    const side = i % 2 === 0 ? -1 : 1;
    const nearVerge = i % 3 === 0;
    const lat = nearVerge
      ? halfWidth + 0.75 + ((i * 13) % 9)
      : halfWidth + 2.2 + ((i * 41) % 48);
    const jitter = ((i * 17) % 100) / 100 - 0.5;
    const wx = s.position.x + s.right.x * side * lat + s.tangent.x * jitter * 3.0;
    const wz = s.position.z + s.right.z * side * lat + s.tangent.z * jitter * 3.0;
    const nearest = stageData.projectPoint(wx, wz);
    if (Math.abs(nearest.lateralOffsetM) < halfWidth + 0.6) continue;
    const wy = stageData.terrainHeightAt(wx, wz, nearest.distanceM);
    grassSpots.push({
      x: wx,
      y: wy - 0.04,
      z: wz,
      rot: ((i * 83) % 360) * (Math.PI / 180),
      sx: 0.9 + ((i * 29) % 85) / 100,
      sy: (isSnowStage ? 0.45 : 0.75) + ((i * 31) % 75) / 100,
      col: grassPalette[i % grassPalette.length],
    });
  }

  if (grassSpots.length > 0) {
    const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, grassSpots.length);
    grassSpots.forEach((g, i) => {
      dummy.position.set(g.x, g.y, g.z);
      dummy.rotation.set(0, g.rot, 0);
      dummy.scale.set(g.sx, g.sy, g.sx);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(i, dummy.matrix);
      colorObj.setHex(g.col);
      grassMesh.setColorAt(i, colorObj);
    });
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    grassMesh.computeBoundingSphere();
    group.add(grassMesh);
  }

  // Rocks / Glacial Ice Formations / Granite Cliff Outcrops
  if (rockColliders.length > 0) {
    const rockGeo = track(new THREE.DodecahedronGeometry(1.0, 0));
    const rockMat = track(
      new THREE.MeshStandardMaterial({
        color: isScandinavian ? 0xffffff : isWinterPass ? 0xd8ecff : 0x6e685f,
        map: cliffWallTex ?? undefined,
        roughness: isScandinavian ? 0.86 : isWinterPass ? 0.24 : 0.92,
        metalness: isScandinavian ? 0.06 : isWinterPass ? 0.18 : 0.0,
      }),
    );
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockColliders.length);
    rocks.castShadow = quality === 'Ultra' || quality === 'High';
    const rockPalette = isSnowStage
      ? [0x94a3b8, 0xcbd5e1, 0x64748b]
      : [0x64748b, 0x475569, 0x78716c];
    rockColliders.forEach((c, i) => {
      dummy.position.set(c.x, c.y + 0.08 * c.scale, c.z);
      dummy.rotation.set(c.variant * 0.4, c.rotationY, 0);
      dummy.scale.set(
        c.scale * 1.15,
        isScandinavian
          ? c.scale * 1.05
          : spec.hasSnowBanks
            ? c.scale * 0.45
            : c.scale * 0.72,
        c.scale * 1.25,
      );
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
      if (isScandinavian) {
        colorObj.setHex(rockPalette[c.variant % rockPalette.length]);
        rocks.setColorAt(i, colorObj);
      }
    });
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    rocks.computeBoundingSphere();
    group.add(rocks);
  }

  // Towering 3D Granite Cliff Wall Buttresses lining Scandinavian Mountain Descents
  if (isScandinavian) {
    const cliffSlabGeo = track(createRockCliffSlabGeometry());
    const cliffSlabMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: cliffWallTex,
        roughness: 0.9,
        metalness: 0.05,
      }),
    );
    const cliffCount = Math.floor(380 * ratio);
    const cliffSpots: { x: number; y: number; z: number; rotY: number; sx: number; sy: number; sz: number; col: number }[] = [];
    const cliffPalette = isSnowStage
      ? [0x64748b, 0x7c8ea3, 0x94a3b8, 0x475569]
      : [0x57606a, 0x475569, 0x6b7280, 0x3f4752];
    for (let i = 0; i < cliffCount; i++) {
      const sIdx = Math.floor(((i + 0.4) / cliffCount) * (samples.length - 10)) + 5;
      const s = samples[sIdx];
      const side = i % 2 === 0 ? -1 : 1;
      const lat = halfWidth + 4.4 + ((i * 23) % 13);
      const wx = s.position.x + s.right.x * side * lat;
      const wz = s.position.z + s.right.z * side * lat;
      const nearest = stageData.projectPoint(wx, wz);
      if (Math.abs(nearest.lateralOffsetM) < halfWidth + 3.8) continue;
      const wy = stageData.terrainHeightAt(wx, wz, nearest.distanceM);
      cliffSpots.push({
        x: wx,
        y: wy - 2.2,
        z: wz,
        rotY: Math.atan2(-s.tangent.x, -s.tangent.z) + ((i % 5) - 2) * 0.22,
        sx: 1.1 + ((i * 19) % 85) / 100,
        sy: 1.4 + ((i * 31) % 140) / 100,
        sz: 1.3 + ((i * 13) % 90) / 100,
        col: cliffPalette[i % cliffPalette.length],
      });
    }
    if (cliffSpots.length > 0) {
      const cliffMesh = new THREE.InstancedMesh(cliffSlabGeo, cliffSlabMat, cliffSpots.length);
      cliffMesh.castShadow = quality === 'Ultra' || quality === 'High';
      cliffMesh.receiveShadow = true;
      cliffSpots.forEach((cl, i) => {
        dummy.position.set(cl.x, cl.y, cl.z);
        dummy.rotation.set(0, cl.rotY, 0);
        dummy.scale.set(cl.sx, cl.sy, cl.sz);
        dummy.updateMatrix();
        cliffMesh.setMatrixAt(i, dummy.matrix);
        colorObj.setHex(cl.col);
        cliffMesh.setColorAt(i, colorObj);
      });
      cliffMesh.instanceMatrix.needsUpdate = true;
      if (cliffMesh.instanceColor) cliffMesh.instanceColor.needsUpdate = true;
      cliffMesh.computeBoundingSphere();
      group.add(cliffMesh);
    }
  }

  // Continuous Barriers: Beveled Concrete Safety Blocks (Scandinavia) or FIA Guardrails (Other Stages)
  if (barrierColliders.length > 0) {
    if (isScandinavian) {
      const blockGeo = track(createSafetyBlockGeometry());
      const stdBlockTex = track(createBlockBarrierTexture(isSnowStage, false, maxAnisotropy));
      const spBlockTex = track(createBlockBarrierTexture(isSnowStage, true, maxAnisotropy));
      const stdBlockMat = track(
        new THREE.MeshStandardMaterial({
          map: stdBlockTex,
          roughness: isSnowStage ? 0.68 : 0.82,
          metalness: 0.05,
        }),
      );
      const spBlockMat = track(
        new THREE.MeshStandardMaterial({
          map: spBlockTex,
          roughness: 0.72,
          metalness: 0.08,
        }),
      );

      const stdBlocksData = barrierColliders.filter((_, idx) => idx % 3 !== 0);
      const spBlocksData = barrierColliders.filter((_, idx) => idx % 3 === 0);

      if (stdBlocksData.length > 0) {
        const stdBlocks = new THREE.InstancedMesh(blockGeo, stdBlockMat, stdBlocksData.length);
        stdBlocks.castShadow = quality === 'Ultra' || quality === 'High';
        stdBlocks.receiveShadow = true;
        stdBlocksData.forEach((c, i) => {
          dummy.position.set(c.x, c.y, c.z);
          dummy.rotation.set(0, c.rotationY, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          stdBlocks.setMatrixAt(i, dummy.matrix);
        });
        stdBlocks.instanceMatrix.needsUpdate = true;
        stdBlocks.computeBoundingSphere();
        group.add(stdBlocks);
      }

      if (spBlocksData.length > 0) {
        const spBlocks = new THREE.InstancedMesh(blockGeo, spBlockMat, spBlocksData.length);
        spBlocks.castShadow = quality === 'Ultra' || quality === 'High';
        spBlocks.receiveShadow = true;
        spBlocksData.forEach((c, i) => {
          dummy.position.set(c.x, c.y, c.z);
          dummy.rotation.set(0, c.rotationY, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          spBlocks.setMatrixAt(i, dummy.matrix);
        });
        spBlocks.instanceMatrix.needsUpdate = true;
        spBlocks.computeBoundingSphere();
        group.add(spBlocks);
      }
    } else {
      const railTex = track(createGuardrailTexture());
      const railGeo = track(new THREE.BoxGeometry(0.24, 0.52, 3.35));
      const railMat = track(
        new THREE.MeshStandardMaterial({
          map: railTex,
          roughness: 0.42,
          metalness: 0.25,
        }),
      );
      const postGeo = track(new THREE.BoxGeometry(0.14, 0.86, 0.14));
      const postMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.4 }));

      const rails = new THREE.InstancedMesh(railGeo, railMat, barrierColliders.length);
      const posts = new THREE.InstancedMesh(postGeo, postMat, barrierColliders.length);
      rails.castShadow = quality === 'Ultra' || quality === 'High';

      barrierColliders.forEach((c, i) => {
        dummy.position.set(c.x, c.y + 0.54, c.z);
        dummy.rotation.set(0, c.rotationY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        rails.setMatrixAt(i, dummy.matrix);

        dummy.position.set(c.x, c.y + 0.42, c.z);
        dummy.updateMatrix();
        posts.setMatrixAt(i, dummy.matrix);
      });
      rails.instanceMatrix.needsUpdate = true;
      posts.instanceMatrix.needsUpdate = true;
      rails.computeBoundingSphere();
      posts.computeBoundingSphere();
      group.add(rails);
      group.add(posts);
    }
  }

  // LUISERSTECH Official Trackside Sponsor Billboards (Twin Steel Posts + Frame + High-Contrast Panel)
  if (sponsorColliders.length > 0) {
    const darkSponsorTex = track(createLuiserstechSponsorTexture('dark', maxAnisotropy));
    const lightSponsorTex = track(createLuiserstechSponsorTexture('light', maxAnisotropy));

    const boardGeo = track(new THREE.BoxGeometry(3.8, 1.55, 0.12));
    const legGeo = track(new THREE.CylinderGeometry(0.065, 0.075, 2.55, 8));
    const frameGeo = track(new THREE.BoxGeometry(3.92, 0.1, 0.18));
    const steelMat = track(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.36 }),
    );

    const buildSponsorMat = (tex: THREE.CanvasTexture) =>
      track(
        new THREE.MeshStandardMaterial({
          map: tex,
          emissive: 0xffffff,
          emissiveMap: tex,
          emissiveIntensity: 0.16,
          roughness: 0.38,
        }),
      );

    const darkMat = buildSponsorMat(darkSponsorTex);
    const lightMat = buildSponsorMat(lightSponsorTex);

    const sponsorLegL = new THREE.InstancedMesh(legGeo, steelMat, sponsorColliders.length);
    const sponsorLegR = new THREE.InstancedMesh(legGeo, steelMat, sponsorColliders.length);
    const sponsorCap = new THREE.InstancedMesh(frameGeo, steelMat, sponsorColliders.length);

    const darkList = sponsorColliders.filter((_, idx) => idx % 2 === 0);
    const lightList = sponsorColliders.filter((_, idx) => idx % 2 !== 0);

    sponsorColliders.forEach((c, i) => {
      const cosR = Math.cos(c.rotationY);
      const sinR = Math.sin(c.rotationY);
      const halfSpan = 1.45;
      dummy.rotation.set(0, c.rotationY, 0);
      dummy.scale.set(1, 1, 1);

      dummy.position.set(c.x - cosR * halfSpan, c.y + 1.25, c.z + sinR * halfSpan);
      dummy.updateMatrix();
      sponsorLegL.setMatrixAt(i, dummy.matrix);

      dummy.position.set(c.x + cosR * halfSpan, c.y + 1.25, c.z - sinR * halfSpan);
      dummy.updateMatrix();
      sponsorLegR.setMatrixAt(i, dummy.matrix);

      dummy.position.set(c.x, c.y + 2.58, c.z);
      dummy.updateMatrix();
      sponsorCap.setMatrixAt(i, dummy.matrix);
    });
    sponsorLegL.instanceMatrix.needsUpdate = true;
    sponsorLegR.instanceMatrix.needsUpdate = true;
    sponsorCap.instanceMatrix.needsUpdate = true;
    sponsorLegL.computeBoundingSphere();
    sponsorLegR.computeBoundingSphere();
    sponsorCap.computeBoundingSphere();
    group.add(sponsorLegL);
    group.add(sponsorLegR);
    group.add(sponsorCap);

    const addBoardBatch = (list: typeof sponsorColliders, mat: THREE.MeshStandardMaterial) => {
      if (list.length === 0) return;
      const boards = new THREE.InstancedMesh(boardGeo, mat, list.length);
      boards.castShadow = quality === 'Ultra' || quality === 'High';
      list.forEach((c, i) => {
        dummy.position.set(c.x, c.y + 1.78, c.z);
        dummy.rotation.set(0, c.rotationY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        boards.setMatrixAt(i, dummy.matrix);
      });
      boards.instanceMatrix.needsUpdate = true;
      boards.computeBoundingSphere();
      group.add(boards);
    };

    addBoardBatch(darkList, darkMat);
    addBoardBatch(lightList, lightMat);
  }

  // Directional Chevron Arrow Signposts (Left & Right curve markers)
  const buildChevronSignInstances = (
    signs: typeof leftSignColliders,
    direction: 'left' | 'right',
  ) => {
    if (signs.length === 0) return;
    const signTex = track(createChevronSignTexture(direction));
    const boardGeo = track(new THREE.BoxGeometry(1.55, 0.78, 0.08));
    const boardMat = track(
      new THREE.MeshStandardMaterial({
        map: signTex,
        roughness: 0.35,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.18,
      }),
    );
    const postGeo = track(new THREE.CylinderGeometry(0.06, 0.06, 1.85, 8));
    const postMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.4 }));

    const boards = new THREE.InstancedMesh(boardGeo, boardMat, signs.length);
    const posts = new THREE.InstancedMesh(postGeo, postMat, signs.length);
    boards.castShadow = quality === 'Ultra' || quality === 'High';

    signs.forEach((c, i) => {
      dummy.position.set(c.x, c.y + 1.45, c.z);
      dummy.rotation.set(0, c.rotationY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      boards.setMatrixAt(i, dummy.matrix);

      dummy.position.set(c.x, c.y + 0.9, c.z);
      dummy.updateMatrix();
      posts.setMatrixAt(i, dummy.matrix);
    });
    boards.instanceMatrix.needsUpdate = true;
    posts.instanceMatrix.needsUpdate = true;
    boards.computeBoundingSphere();
    posts.computeBoundingSphere();
    group.add(boards);
    group.add(posts);
  };

  buildChevronSignInstances(leftSignColliders, 'left');
  buildChevronSignInstances(rightSignColliders, 'right');

  // 4. Start (SALIDA) & Finish (META) WRC Gantry Arches with Bold Identification Text + Road Checkered Line
  const buildGantry = (
    sampleIdx: number,
    title: string,
    subtitle: string,
    bgHex: string,
    accentHex: string,
  ) => {
    const s = samples[sampleIdx];
    const arch = new THREE.Group();
    arch.position.copy(s.position);
    arch.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);

    const pillarMat = track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 }));
    const bannerTex = track(createGantryBannerTexture(title, subtitle, bgHex, accentHex));
    const bannerMat = track(
      new THREE.MeshStandardMaterial({
        map: bannerTex,
        emissive: 0xffffff,
        emissiveMap: bannerTex,
        emissiveIntensity: 0.35,
        roughness: 0.32,
      }),
    );

    const gantrySponsorTex = track(createLuiserstechSponsorTexture('dark', maxAnisotropy));
    const gantrySponsorMat = track(
      new THREE.MeshStandardMaterial({
        map: gantrySponsorTex,
        emissive: 0xffffff,
        emissiveMap: gantrySponsorTex,
        emissiveIntensity: 0.25,
        roughness: 0.3,
      }),
    );
    const crownGeo = track(new THREE.BoxGeometry(spec.roadWidthM + 1.4, 0.92, 0.36));

    const postGeo = track(new THREE.BoxGeometry(0.46, 5.9, 0.46));
    [-1, 1].forEach((side) => {
      const post = new THREE.Mesh(postGeo, pillarMat);
      post.position.set(side * (halfWidth + 0.75), 2.95, 0);
      arch.add(post);
    });

    const barGeo = track(new THREE.BoxGeometry(spec.roadWidthM + 2.0, 1.35, 0.42));
    const bar = new THREE.Mesh(barGeo, [
      pillarMat,
      pillarMat,
      pillarMat,
      pillarMat,
      bannerMat,
      bannerMat,
    ]);
    bar.position.set(0, 4.75, 0);
    arch.add(bar);

    const crown = new THREE.Mesh(crownGeo, [
      pillarMat,
      pillarMat,
      pillarMat,
      pillarMat,
      gantrySponsorMat,
      gantrySponsorMat,
    ]);
    crown.position.set(0, 5.95, 0);
    arch.add(crown);

    // Checkered road threshold line under gantry
    const stripGeo = track(new THREE.PlaneGeometry(spec.roadWidthM - 0.2, 0.9));
    const stripMat = track(
      new THREE.MeshStandardMaterial({
        map: bannerTex,
        roughness: 0.7,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      }),
    );
    const strip = new THREE.Mesh(stripGeo, stripMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.y = 0.075;
    arch.add(strip);

    group.add(arch);
  };

  buildGantry(4, 'SALIDA', `STAGE START · ${spec.country.toUpperCase()}`, '#111827', '#F59E0B');
  buildGantry(samples.length - 6, 'META', `FINISH LINE · ${spec.stageName.toUpperCase()}`, '#991B1B', '#F8FAFC');

  // 5. Countryside Houses / Alpine Chalets & Barns along the scenic terrain
  const houseCount = Math.max(12, Math.floor(34 * ratio));
  const houseSpots: { x: number; y: number; z: number; rotY: number; scale: number }[] = [];
  for (let i = 0; i < houseCount; i++) {
    const sIdx = Math.floor(((i + 0.5) / houseCount) * (samples.length - 24)) + 12;
    const s = samples[sIdx];
    const side = i % 2 === 0 ? 1 : -1;
    const lat = halfWidth + 13.5 + ((i * 19) % 18);
    const wx = s.position.x + s.right.x * side * lat;
    const wz = s.position.z + s.right.z * side * lat;
    const nearest = stageData.projectPoint(wx, wz);
    if (Math.abs(nearest.lateralOffsetM) < halfWidth + 9.5) continue;
    const wy = stageData.terrainHeightAt(wx, wz, nearest.distanceM);
    houseSpots.push({
      x: wx,
      y: wy,
      z: wz,
      rotY: Math.atan2(-s.right.x * side, -s.right.z * side) + ((i % 3) - 1) * 0.25,
      scale: 0.88 + ((i * 23) % 35) / 100,
    });
  }

  if (houseSpots.length > 0) {
    const wallTex = track(createHouseFacadeTexture());
    const wallGeo = track(new THREE.BoxGeometry(5.6, 3.4, 4.6));
    wallGeo.translate(0, 1.7, 0);
    const wallMat = track(new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.82 }));

    const roofGeo = track(new THREE.ConeGeometry(4.35, 2.35, 4));
    roofGeo.rotateY(Math.PI / 4);
    roofGeo.translate(0, 4.55, 0);
    const roofColor = spec.hasSnowBanks ? 0xdbeafe : spec.foliage === 'mediterranean_cypress' ? 0xb45309 : 0x7c2d12;
    const roofMat = track(new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.78 }));

    const chimneyGeo = track(new THREE.BoxGeometry(0.55, 1.4, 0.55));
    chimneyGeo.translate(1.4, 4.85, 0.7);
    const chimneyMat = track(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 }));

    const walls = new THREE.InstancedMesh(wallGeo, wallMat, houseSpots.length);
    const roofs = new THREE.InstancedMesh(roofGeo, roofMat, houseSpots.length);
    const chimneys = new THREE.InstancedMesh(chimneyGeo, chimneyMat, houseSpots.length);
    walls.castShadow = quality === 'Ultra' || quality === 'High';
    roofs.castShadow = quality === 'Ultra' || quality === 'High';

    houseSpots.forEach((h, i) => {
      dummy.position.set(h.x, h.y - 0.15, h.z);
      dummy.rotation.set(0, h.rotY, 0);
      dummy.scale.set(h.scale, h.scale, h.scale);
      dummy.updateMatrix();
      walls.setMatrixAt(i, dummy.matrix);
      roofs.setMatrixAt(i, dummy.matrix);
      chimneys.setMatrixAt(i, dummy.matrix);
    });
    walls.instanceMatrix.needsUpdate = true;
    roofs.instanceMatrix.needsUpdate = true;
    chimneys.instanceMatrix.needsUpdate = true;
    walls.computeBoundingSphere();
    roofs.computeBoundingSphere();
    group.add(walls);
    group.add(roofs);
    group.add(chimneys);
  }

  // 6. Grazing Animals on Meadows + Soaring Birds Overhead
  const animalCount = Math.max(16, Math.floor(64 * ratio));
  const animalSpots: { x: number; y: number; z: number; rotY: number; scale: number; phase: number }[] = [];
  for (let i = 0; i < animalCount; i++) {
    const herdIdx = Math.floor(i / 3);
    const sIdx = Math.floor(((herdIdx + 0.4) / Math.ceil(animalCount / 3)) * (samples.length - 20)) + 10;
    const s = samples[Math.min(samples.length - 1, sIdx)];
    const side = herdIdx % 2 === 0 ? -1 : 1;
    const lat = halfWidth + 7.2 + ((herdIdx * 13) % 14) + (i % 3) * 1.9;
    const alongJitter = ((i % 3) - 1) * 2.4;
    const wx = s.position.x + s.right.x * side * lat + s.tangent.x * alongJitter;
    const wz = s.position.z + s.right.z * side * lat + s.tangent.z * alongJitter;
    const nearest = stageData.projectPoint(wx, wz);
    if (Math.abs(nearest.lateralOffsetM) < halfWidth + 5.0) continue;
    const wy = stageData.terrainHeightAt(wx, wz, nearest.distanceM);
    animalSpots.push({
      x: wx,
      y: wy,
      z: wz,
      rotY: ((i * 57) % 360) * (Math.PI / 180),
      scale: spec.foliage === 'savanna_acacia' ? 1.1 : 0.85 + ((i * 11) % 25) / 100,
      phase: i * 1.3,
    });
  }

  let animalHeads: THREE.InstancedMesh | null = null;
  if (animalSpots.length > 0) {
    const isSavanna = spec.foliage === 'savanna_acacia' || spec.foliage === 'arid_cactus_scrub';
    const isNordic = spec.hasSnowBanks || spec.foliage === 'nordic_birch';
    const animalPalette = isSavanna
      ? [0xd97706, 0x92400e, 0xfef3c7]
      : isNordic
        ? [0x785a40, 0xa88f76, 0xe2e8f0]
        : [0xf8fafc, 0x7c4a2d, 0x1e293b];

    const bodyGeo = track(new THREE.BoxGeometry(0.54, 0.56, 1.15));
    bodyGeo.translate(0, 0.72, 0);
    const legGeo = track(new THREE.BoxGeometry(0.46, 0.48, 0.92));
    legGeo.translate(0, 0.24, 0);
    const headGeo = track(new THREE.BoxGeometry(0.32, 0.32, 0.42));
    headGeo.translate(0, 0, 0.22);

    const animalBodyMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 }));
    const animalLegMat = track(new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.92 }));

    const bodies = new THREE.InstancedMesh(bodyGeo, animalBodyMat, animalSpots.length);
    const legs = new THREE.InstancedMesh(legGeo, animalLegMat, animalSpots.length);
    animalHeads = new THREE.InstancedMesh(headGeo, animalBodyMat, animalSpots.length);

    animalSpots.forEach((a, i) => {
      dummy.position.set(a.x, a.y, a.z);
      dummy.rotation.set(0, a.rotY, 0);
      dummy.scale.set(a.scale, a.scale, a.scale);
      dummy.updateMatrix();
      bodies.setMatrixAt(i, dummy.matrix);
      legs.setMatrixAt(i, dummy.matrix);

      colorObj.setHex(animalPalette[i % animalPalette.length]);
      bodies.setColorAt(i, colorObj);
      animalHeads!.setColorAt(i, colorObj);
    });
    bodies.instanceMatrix.needsUpdate = true;
    legs.instanceMatrix.needsUpdate = true;
    if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
    if (animalHeads.instanceColor) animalHeads.instanceColor.needsUpdate = true;
    bodies.computeBoundingSphere();
    legs.computeBoundingSphere();
    group.add(bodies);
    group.add(legs);
    group.add(animalHeads);
  }

  // Soaring Birds circling in the sky
  const birdCount = quality === 'Low' ? 16 : 36;
  const birdSpots: { cx: number; cy: number; cz: number; radius: number; speed: number; phase: number }[] = [];
  for (let i = 0; i < birdCount; i++) {
    const sIdx = Math.floor(((i + 0.5) / birdCount) * (samples.length - 10)) + 5;
    const s = samples[sIdx];
    birdSpots.push({
      cx: s.position.x + ((i % 2 === 0 ? 1 : -1) * (10 + (i % 15))),
      cy: s.position.y + 24 + (i % 18),
      cz: s.position.z,
      radius: 14 + (i % 16),
      speed: 0.25 + (i % 5) * 0.06,
      phase: i * 0.9,
    });
  }
  const wingGeo = track(new THREE.ConeGeometry(0.45, 1.35, 3));
  wingGeo.rotateZ(Math.PI / 2);
  wingGeo.scale(1.8, 0.14, 0.55);
  const birdMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 }));
  const birds = new THREE.InstancedMesh(wingGeo, birdMat, birdSpots.length);
  group.add(birds);

  let animTime = 0;
  const update = (dt: number) => {
    animTime += dt;
    windTimeUniform.value = animTime;
    if (animalHeads && animalSpots.length > 0) {
      for (let i = 0; i < animalSpots.length; i++) {
        const a = animalSpots[i];
        const grazePitch = 0.25 + Math.sin(animTime * 2.1 + a.phase) * 0.22;
        const headX = a.x + Math.sin(a.rotY) * 0.52 * a.scale;
        const headZ = a.z + Math.cos(a.rotY) * 0.52 * a.scale;
        dummy.position.set(headX, a.y + 0.9 * a.scale, headZ);
        dummy.rotation.set(grazePitch, a.rotY, 0);
        dummy.scale.set(a.scale, a.scale, a.scale);
        dummy.updateMatrix();
        animalHeads.setMatrixAt(i, dummy.matrix);
      }
      animalHeads.instanceMatrix.needsUpdate = true;
    }

    for (let i = 0; i < birdSpots.length; i++) {
      const b = birdSpots[i];
      const ang = b.phase + animTime * b.speed;
      const bx = b.cx + Math.cos(ang) * b.radius;
      const bz = b.cz + Math.sin(ang) * b.radius;
      const by = b.cy + Math.sin(animTime * 1.4 + b.phase) * 1.6;
      dummy.position.set(bx, by, bz);
      dummy.rotation.set(0.08, -ang, Math.sin(animTime * 4.5 + b.phase) * 0.22);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      birds.setMatrixAt(i, dummy.matrix);
    }
    birds.instanceMatrix.needsUpdate = true;
  };
  update(0);

  return {
    group,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
