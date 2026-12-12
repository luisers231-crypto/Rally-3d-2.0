import * as THREE from 'three';
import { DamageState, VehicleSpec } from '../types';
import {
  createCarbonWeaveTexture,
  createCarLiveryTexture,
  createContactShadowTexture,
  createNumberPlateTexture,
} from './ProceduralTextures';

export interface CarModelRig {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  steeringWheel: THREE.Object3D;
  wheels: THREE.Group[]; // FL, FR, RL, RR
  frontKnuckles: THREE.Group[]; // FL, FR
  frontBumper: THREE.Object3D;
  hoodPanel: THREE.Object3D;
  headlightLeftMat: THREE.MeshStandardMaterial;
  headlightRightMat: THREE.MeshStandardMaterial;
  brakeLightMat: THREE.MeshStandardMaterial;
  paintMaterials: THREE.MeshPhysicalMaterial[];
  basePaintColors: THREE.Color[];
  exhaustFlash: THREE.Mesh;
  applyDamageVisuals: (damage: DamageState) => void;
  dispose: () => void;
}

export function buildProceduralRallyCar(
  spec: VehicleSpec,
  isGhost = false,
  isSoftwareGl = false,
): CarModelRig {
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  chassisGroup.position.y = 0.24;
  root.add(chassisGroup);

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const primaryColor = new THREE.Color(spec.livery.primary);
  const secondaryColor = new THREE.Color(spec.livery.secondary);
  const accentColor = new THREE.Color(spec.livery.accent);

  const liveryTex = isGhost
    ? null
    : track(createCarLiveryTexture(spec.livery.primary, spec.livery.secondary, spec.livery.accent));
  if (liveryTex) {
    liveryTex.repeat.set(0.32, 0.32);
    liveryTex.offset.set(0.15, 0.1);
  }
  const carbonTex = isGhost ? null : track(createCarbonWeaveTexture());

  const primaryMat = track(
    new THREE.MeshPhysicalMaterial({
      color: isGhost ? 0x38bdf8 : 0xffffff,
      map: liveryTex,
      metalness: isGhost ? 0.1 : 0.45,
      roughness: isGhost ? 0.2 : 0.2,
      clearcoat: isGhost ? 0 : 1.0,
      clearcoatRoughness: 0.08,
      transparent: isGhost,
      opacity: isGhost ? 0.34 : 1.0,
    }),
  );
  if (isGhost) primaryMat.color.setHex(0x38bdf8);

  const secondaryMat = track(
    new THREE.MeshPhysicalMaterial({
      color: isGhost ? 0x0ea5e9 : secondaryColor,
      metalness: 0.4,
      roughness: 0.26,
      clearcoat: isGhost ? 0 : 0.9,
      transparent: isGhost,
      opacity: isGhost ? 0.3 : 1.0,
    }),
  );

  const accentMat = track(
    new THREE.MeshPhysicalMaterial({
      color: isGhost ? 0x7dd3fc : accentColor,
      metalness: 0.32,
      roughness: 0.24,
      clearcoat: isGhost ? 0 : 0.95,
      transparent: isGhost,
      opacity: isGhost ? 0.3 : 1.0,
    }),
  );

  const carbonMat = track(
    new THREE.MeshStandardMaterial({
      color: isGhost ? 0x0284c7 : 0x20242c,
      map: carbonTex,
      metalness: 0.28,
      roughness: 0.46,
      transparent: isGhost,
      opacity: isGhost ? 0.28 : 1.0,
    }),
  );

  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: isGhost ? 0xbae6fd : 0x0a1424,
      metalness: 0.22,
      roughness: 0.03,
      envMapIntensity: 1.65,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      transparent: isGhost,
      opacity: isGhost ? 0.28 : 1.0,
    }),
  );

  const tireMat = track(
    new THREE.MeshStandardMaterial({
      color: isGhost ? 0x38bdf8 : 0x16181d,
      metalness: 0.04,
      roughness: 0.88,
      transparent: isGhost,
      opacity: isGhost ? 0.25 : 1.0,
    }),
  );

  const rimMat = track(
    new THREE.MeshStandardMaterial({
      color: isGhost ? 0x7dd3fc : new THREE.Color(spec.livery.wheelColor),
      metalness: 0.88,
      roughness: 0.2,
      transparent: isGhost,
      opacity: isGhost ? 0.35 : 1.0,
    }),
  );

  const discMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.9,
      roughness: 0.3,
    }),
  );

  const caliperMat = track(
    new THREE.MeshStandardMaterial({
      color: accentColor,
      metalness: 0.5,
      roughness: 0.3,
    }),
  );

  const headlightLeftMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: isGhost ? 0x38bdf8 : 0xf0f9ff,
      emissiveIntensity: isGhost ? 0.4 : 2.6,
      roughness: 0.08,
    }),
  );
  const headlightRightMat = headlightLeftMat.clone();
  track(headlightRightMat);

  const brakeLightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 0.9,
      roughness: 0.18,
    }),
  );

  // 1. Sculpted Aerodynamic Chassis Silhouette
  const isSuv = spec.bodyStyle === 'compact_suv';
  const isSedan = spec.bodyStyle === 'sedan_evo';
  const bodyLen = spec.wheelbaseM + 1.56;
  const halfLen = bodyLen * 0.5;
  const roofHeight = isSuv ? 1.12 : 1.01;
  const hoodHeight = isSuv ? 0.61 : 0.52;
  const bodyWidth = spec.trackWidthM - 0.16;

  const sideShape = new THREE.Shape();
  sideShape.moveTo(-halfLen + 0.04, 0.09);
  sideShape.quadraticCurveTo(-halfLen - 0.04, hoodHeight * 0.55, -halfLen + 0.1, hoodHeight * 0.86);
  sideShape.quadraticCurveTo(-halfLen + 0.62, hoodHeight * 0.98, -halfLen + 1.15, hoodHeight);
  sideShape.lineTo(-0.34, roofHeight);
  if (isSedan) {
    sideShape.quadraticCurveTo(0.25, roofHeight + 0.03, 0.72, roofHeight - 0.03);
    sideShape.lineTo(1.36, 0.62);
    sideShape.lineTo(halfLen - 0.04, 0.58);
  } else {
    sideShape.quadraticCurveTo(0.32, roofHeight + 0.03, 0.92, roofHeight - 0.05);
    sideShape.lineTo(halfLen - 0.14, 0.61);
    sideShape.lineTo(halfLen, 0.5);
  }
  sideShape.lineTo(halfLen - 0.06, 0.12);
  sideShape.lineTo(-halfLen + 0.04, 0.09);

  const bodyGeo = track(
    new THREE.ExtrudeGeometry(sideShape, {
      depth: bodyWidth,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.06,
      bevelSegments: 3,
      curveSegments: 10,
    }),
  );
  bodyGeo.translate(0, 0, -bodyWidth * 0.5);
  bodyGeo.rotateY(-Math.PI / 2);

  const mainBody = new THREE.Mesh(bodyGeo, primaryMat);
  mainBody.castShadow = !isGhost;
  mainBody.receiveShadow = !isGhost;
  chassisGroup.add(mainBody);

  // 2. Sculpted Hood Panel (deforms on frontal damage) + Racing Stripes, Pins & Evo Scoop / Vents
  const hoodPanel = new THREE.Group();
  hoodPanel.position.set(0, hoodHeight + 0.03, -halfLen + 0.64);
  const hoodSkinGeo = track(new THREE.BoxGeometry(bodyWidth * 0.78, 0.045, 1.02));
  const hoodSkin = new THREE.Mesh(hoodSkinGeo, carbonMat);
  hoodSkin.rotation.x = 0.07;
  hoodPanel.add(hoodSkin);

  // Twin racing stripes & accent pins on hood
  [-0.14, 0.14].forEach((sx) => {
    const stripe = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.11, 0.048, 0.98)),
      accentMat,
    );
    stripe.position.set(sx, 0.006, 0);
    stripe.rotation.x = 0.07;
    hoodPanel.add(stripe);
  });

  if (spec.id === 'kaze_evoxi') {
    const scoopGeo = track(new THREE.BoxGeometry(0.52, 0.11, 0.46));
    const scoop = new THREE.Mesh(scoopGeo, secondaryMat);
    scoop.position.set(0, 0.06, 0.08);
    hoodPanel.add(scoop);
  } else {
    // Twin Rally1 hood cooling louvres
    const ventGeo = track(new THREE.BoxGeometry(0.28, 0.03, 0.34));
    [-0.3, 0.3].forEach((vx) => {
      const vent = new THREE.Mesh(ventGeo, secondaryMat);
      vent.position.set(vx, 0.03, 0.05);
      hoodPanel.add(vent);
    });
  }
  chassisGroup.add(hoodPanel);

  // 3. Curved Widebody Wheel Arch Blisters + Side Aero Skirts
  const frontZ = -spec.wheelbaseM * 0.5;
  const rearZ = spec.wheelbaseM * 0.5;
  const archX = bodyWidth * 0.5 + 0.05;

  const archShape = new THREE.Shape();
  archShape.absarc(0, 0, 0.45, 0, Math.PI, false);
  archShape.absarc(0, 0, 0.36, Math.PI, 0, true);
  const archGeo = track(
    new THREE.ExtrudeGeometry(archShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
      curveSegments: 14,
    }),
  );
  archGeo.translate(0, 0, -0.08);
  archGeo.rotateY(Math.PI / 2);

  [
    [-archX, frontZ],
    [archX, frontZ],
    [-archX, rearZ],
    [archX, rearZ],
  ].forEach(([ax, az]) => {
    const blister = new THREE.Mesh(archGeo, secondaryMat);
    blister.position.set(ax, 0.02, az);
    blister.castShadow = !isGhost;
    chassisGroup.add(blister);
  });

  // Carbon side aero skirts
  const skirtGeo = track(new THREE.BoxGeometry(0.12, 0.08, spec.wheelbaseM - 0.85));
  [-1, 1].forEach((side) => {
    const skirt = new THREE.Mesh(skirtGeo, carbonMat);
    skirt.position.set(side * (archX + 0.01), 0.06, 0);
    chassisGroup.add(skirt);
  });

  // 4. Flush Exterior Racing Windows (Windshield, Rear Glass, Side Windows + B-Pillars), Mirrors & Roof Stripes
  const cowlZ = -halfLen + 1.15;
  const roofFrontZ = -0.34;
  const wsDz = roofFrontZ - cowlZ;
  const wsDy = roofHeight - hoodHeight;
  const wsLen = Math.hypot(wsDz, wsDy) + 0.06;
  const wsAngle = Math.atan2(wsDy, wsDz);

  // Windshield trim frame + glossy tinted glass proud of body bevel
  const wsFrame = new THREE.Mesh(
    track(new THREE.BoxGeometry(bodyWidth - 0.06, 0.035, wsLen + 0.05)),
    carbonMat,
  );
  wsFrame.position.set(0, (hoodHeight + roofHeight) * 0.5 + 0.045, (cowlZ + roofFrontZ) * 0.5 - 0.02);
  wsFrame.rotation.x = wsAngle;
  chassisGroup.add(wsFrame);

  const windshield = new THREE.Mesh(
    track(new THREE.BoxGeometry(bodyWidth - 0.14, 0.042, wsLen - 0.04)),
    glassMat,
  );
  windshield.position.set(0, (hoodHeight + roofHeight) * 0.5 + 0.054, (cowlZ + roofFrontZ) * 0.5 - 0.025);
  windshield.rotation.x = wsAngle;
  chassisGroup.add(windshield);

  // Sun-strip racing banner at top of windshield
  const bannerStrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(bodyWidth - 0.12, 0.048, 0.16)),
    accentMat,
  );
  bannerStrip.position.set(0, roofHeight - 0.03, roofFrontZ - 0.08);
  bannerStrip.rotation.x = wsAngle;
  chassisGroup.add(bannerStrip);

  // Twin windshield wipers
  [-0.26, 0.22].forEach((wx) => {
    const wiper = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.02, 0.025)), carbonMat);
    wiper.position.set(wx, hoodHeight + 0.08, cowlZ + 0.06);
    wiper.rotation.y = 0.22;
    chassisGroup.add(wiper);
  });

  // Rear Window flush with hatchback / sedan rear glass slope
  const roofRearZ = isSedan ? 0.72 : 0.92;
  const deckZ = isSedan ? 1.36 : halfLen - 0.14;
  const deckY = isSedan ? 0.62 : 0.61;
  const rwDz = deckZ - roofRearZ;
  const rwDy = roofHeight - 0.04 - deckY;
  const rwLen = Math.hypot(rwDz, rwDy) + 0.04;
  const rwAngle = -Math.atan2(rwDy, rwDz);

  const rearFrame = new THREE.Mesh(
    track(new THREE.BoxGeometry(bodyWidth - 0.08, 0.035, rwLen + 0.04)),
    carbonMat,
  );
  rearFrame.position.set(0, (roofHeight - 0.04 + deckY) * 0.5 + 0.048, (roofRearZ + deckZ) * 0.5 + 0.01);
  rearFrame.rotation.x = rwAngle;
  chassisGroup.add(rearFrame);

  const rearGlass = new THREE.Mesh(
    track(new THREE.BoxGeometry(bodyWidth - 0.16, 0.042, rwLen - 0.04)),
    glassMat,
  );
  rearGlass.position.set(0, (roofHeight - 0.04 + deckY) * 0.5 + 0.056, (roofRearZ + deckZ) * 0.5 + 0.015);
  rearGlass.rotation.x = rwAngle;
  chassisGroup.add(rearGlass);

  // Sculpted Left & Right Side Windows (proud of body sides so clearly visible!)
  const sideWinShape = new THREE.Shape();
  sideWinShape.moveTo(-0.78, 0.0);
  sideWinShape.lineTo(-0.34, roofHeight - hoodHeight - 0.1);
  sideWinShape.lineTo(0.76, roofHeight - hoodHeight - 0.13);
  sideWinShape.lineTo(1.12, 0.02);
  sideWinShape.closePath();

  const sideWinGeo = track(
    new THREE.ExtrudeGeometry(sideWinShape, {
      depth: 0.03,
      bevelEnabled: false,
    }),
  );
  sideWinGeo.translate(0, 0, -0.015);
  sideWinGeo.rotateY(-Math.PI / 2);

  const bPillarGeo = track(new THREE.BoxGeometry(0.045, roofHeight - hoodHeight - 0.06, 0.09));
  [-1, 1].forEach((side) => {
    const xPos = side * (bodyWidth * 0.5 + 0.058);
    const sideWin = new THREE.Mesh(sideWinGeo, glassMat);
    sideWin.position.set(xPos, hoodHeight + 0.04, 0.0);
    chassisGroup.add(sideWin);

    const bPillar = new THREE.Mesh(bPillarGeo, carbonMat);
    bPillar.position.set(xPos + side * 0.008, (hoodHeight + roofHeight) * 0.5, 0.16);
    chassisGroup.add(bPillar);
  });

  // Racing Roof Accent Panel + Twin Stripes + Roof Scoop & Antennas
  const roofTrim = new THREE.Mesh(
    track(new THREE.BoxGeometry(bodyWidth * 0.84, 0.04, 1.1)),
    secondaryMat,
  );
  roofTrim.position.set(0, roofHeight + 0.055, 0.24);
  chassisGroup.add(roofTrim);

  [-0.14, 0.14].forEach((sx) => {
    const rStripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.046, 1.12)), accentMat);
    rStripe.position.set(sx, roofHeight + 0.058, 0.24);
    chassisGroup.add(rStripe);
  });

  // Aerodynamic side mirrors
  const mirrorGeo = track(new THREE.BoxGeometry(0.18, 0.09, 0.14));
  const leftMirror = new THREE.Mesh(mirrorGeo, accentMat);
  leftMirror.position.set(-(bodyWidth * 0.5 + 0.15), 0.68, -0.68);
  chassisGroup.add(leftMirror);

  const rightMirror = new THREE.Mesh(mirrorGeo, accentMat);
  rightMirror.position.set(bodyWidth * 0.5 + 0.15, 0.68, -0.68);
  chassisGroup.add(rightMirror);

  // Roof scoop & rear twin whip antennas
  const roofScoop = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.09, 0.44)), carbonMat);
  roofScoop.position.set(0, roofHeight + 0.1, -0.05);
  chassisGroup.add(roofScoop);

  const antGeo = track(new THREE.CylinderGeometry(0.008, 0.01, 0.34, 6));
  [-0.22, 0.22].forEach((ax) => {
    const ant = new THREE.Mesh(antGeo, carbonMat);
    ant.position.set(ax, roofHeight + 0.18, 0.55);
    ant.rotation.x = -0.25;
    chassisGroup.add(ant);
  });

  // 5. Dual-Plane WRC Rear Wing + Swan-Neck Struts
  const wingGroup = new THREE.Group();
  wingGroup.position.set(0, isSedan ? 0.95 : roofHeight + 0.05, halfLen - 0.08);

  const wingMain = new THREE.Mesh(
    track(new THREE.BoxGeometry(bodyWidth + 0.22, 0.04, 0.34)),
    carbonMat,
  );
  wingMain.rotation.x = 0.16;
  wingMain.castShadow = !isGhost;
  wingGroup.add(wingMain);

  const wingUpper = new THREE.Mesh(
    track(new THREE.BoxGeometry(bodyWidth + 0.2, 0.03, 0.2)),
    accentMat,
  );
  wingUpper.position.set(0, 0.12, 0.08);
  wingUpper.rotation.x = 0.24;
  wingGroup.add(wingUpper);

  const endPlateGeo = track(new THREE.BoxGeometry(0.04, 0.3, 0.46));
  [-1, 1].forEach((s) => {
    const plate = new THREE.Mesh(endPlateGeo, primaryMat);
    plate.position.set(s * (bodyWidth * 0.5 + 0.11), 0.01, 0.02);
    wingGroup.add(plate);
  });
  chassisGroup.add(wingGroup);

  // 6. Front Aero Bumper, Splitter, Canards & Grille (Detachable on heavy crash)
  const frontBumper = new THREE.Group();
  frontBumper.position.set(0, 0.22, -halfLen - 0.02);

  const bumperCore = new THREE.Mesh(
    track(new THREE.BoxGeometry(bodyWidth + 0.1, 0.26, 0.18)),
    secondaryMat,
  );
  frontBumper.add(bumperCore);

  const splitter = new THREE.Mesh(
    track(new THREE.BoxGeometry(bodyWidth + 0.22, 0.04, 0.3)),
    carbonMat,
  );
  splitter.position.set(0, -0.14, -0.07);
  frontBumper.add(splitter);

  const grille = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.17, 0.08)), carbonMat);
  grille.position.set(0, 0.0, -0.08);
  frontBumper.add(grille);

  // Front dive-plane canards
  const canardGeo = track(new THREE.BoxGeometry(0.14, 0.03, 0.16));
  [-1, 1].forEach((side) => {
    const canard = new THREE.Mesh(canardGeo, accentMat);
    canard.position.set(side * (bodyWidth * 0.5 + 0.08), -0.05, -0.04);
    canard.rotation.z = side * 0.25;
    frontBumper.add(canard);
  });
  chassisGroup.add(frontBumper);

  // 7. Rear Diffuser + Twin Exhausts + LED Tail Lights
  const diffuserGroup = new THREE.Group();
  diffuserGroup.position.set(0, 0.12, halfLen + 0.02);
  const diffuser = new THREE.Mesh(
    track(new THREE.BoxGeometry(bodyWidth * 0.85, 0.14, 0.2)),
    carbonMat,
  );
  diffuserGroup.add(diffuser);

  const finGeo = track(new THREE.BoxGeometry(0.03, 0.14, 0.24));
  [-0.4, -0.15, 0.15, 0.4].forEach((fx) => {
    const fin = new THREE.Mesh(finGeo, accentMat);
    fin.position.set(fx, -0.01, 0.03);
    diffuserGroup.add(fin);
  });
  chassisGroup.add(diffuserGroup);

  // Headlight Signatures
  const hlWidth = spec.headlightStyle === 'split_blade' ? 0.36 : 0.3;
  const hlGeo = track(new THREE.BoxGeometry(hlWidth, 0.07, 0.08));
  const hlLeft = new THREE.Mesh(hlGeo, headlightLeftMat);
  hlLeft.position.set(-bodyWidth * 0.36, 0.42, -halfLen + 0.01);
  hlLeft.rotation.y = 0.16;
  chassisGroup.add(hlLeft);

  const hlRight = new THREE.Mesh(hlGeo, headlightRightMat);
  hlRight.position.set(bodyWidth * 0.36, 0.42, -halfLen + 0.01);
  hlRight.rotation.y = -0.16;
  chassisGroup.add(hlRight);

  if (spec.headlightStyle === 'claw_fangs') {
    const fangGeo = track(new THREE.BoxGeometry(0.026, 0.16, 0.06));
    [-1, 1].forEach((side) => {
      for (let f = -1; f <= 1; f++) {
        const fang = new THREE.Mesh(fangGeo, headlightLeftMat);
        fang.position.set(side * (bodyWidth * 0.36 + f * 0.06), 0.33, -halfLen - 0.01);
        chassisGroup.add(fang);
      }
    });
  }

  // Rear tail light bar + corners
  const tlGeo = track(new THREE.BoxGeometry(0.36, 0.075, 0.06));
  [-1, 1].forEach((side) => {
    const tl = new THREE.Mesh(tlGeo, brakeLightMat);
    tl.position.set(side * (bodyWidth * 0.35), 0.48, halfLen + 0.01);
    chassisGroup.add(tl);
  });

  // Door Number Plates
  if (!isGhost) {
    const plateTex = track(createNumberPlateTexture(spec.livery.numberPlate, spec.livery.accent));
    const plateMat = track(new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.35 }));
    const plateGeo = track(new THREE.PlaneGeometry(0.48, 0.25));
    [-1, 1].forEach((side) => {
      const p = new THREE.Mesh(plateGeo, plateMat);
      p.position.set(side * (bodyWidth * 0.5 + 0.095), 0.42, 0.08);
      p.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      chassisGroup.add(p);
    });
  }

  // 8. Cockpit Interior & Animated Steering Wheel
  const dash = new THREE.Mesh(
    track(new THREE.BoxGeometry(bodyWidth - 0.24, 0.18, 0.42)),
    carbonMat,
  );
  dash.position.set(0, 0.56, -0.52);
  chassisGroup.add(dash);

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(-0.34, 0.64, -0.26);
  steeringWheel.rotation.x = -0.32;
  const swRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.145, 0.022, 8, 22)), carbonMat);
  steeringWheel.add(swRim);
  const swTopMarker = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.04, 0.05)), accentMat);
  swTopMarker.position.set(0, 0.145, 0);
  steeringWheel.add(swTopMarker);
  chassisGroup.add(steeringWheel);

  const pillarGeo = track(new THREE.CylinderGeometry(0.022, 0.022, 0.68, 8));
  [-1, 1].forEach((s) => {
    const pillar = new THREE.Mesh(pillarGeo, secondaryMat);
    pillar.position.set(s * (bodyWidth * 0.42), 0.78, -0.58);
    pillar.rotation.x = -0.58;
    chassisGroup.add(pillar);
  });

  // 9. Exhaust & Backfire Flash
  const exhaustGeo = track(new THREE.CylinderGeometry(0.055, 0.06, 0.18, 12));
  exhaustGeo.rotateX(Math.PI / 2);
  const exhaust = new THREE.Mesh(exhaustGeo, discMat);
  exhaust.position.set(-0.36, 0.13, halfLen + 0.04);
  chassisGroup.add(exhaust);

  const flashMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
    }),
  );
  const exhaustFlash = new THREE.Mesh(track(new THREE.ConeGeometry(0.1, 0.44, 8)), flashMat);
  exhaustFlash.rotation.x = Math.PI / 2;
  exhaustFlash.position.set(-0.36, 0.13, halfLen + 0.25);
  chassisGroup.add(exhaustFlash);

  // 10. Four Rally Wheels with Multi-Spoke Rims, Brake Discs & Calipers
  const tireGeo = track(new THREE.CylinderGeometry(0.33, 0.33, 0.26, 24));
  tireGeo.rotateZ(Math.PI / 2);
  const rimBarrelGeo = track(new THREE.CylinderGeometry(0.22, 0.22, 0.27, 16));
  rimBarrelGeo.rotateZ(Math.PI / 2);
  const spokeGeo = track(new THREE.BoxGeometry(0.28, 0.4, 0.04));
  const discGeo = track(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 16));
  discGeo.rotateZ(Math.PI / 2);
  const caliperGeo = track(new THREE.BoxGeometry(0.06, 0.13, 0.09));

  const wheelPositions: [number, number, number][] = [
    [-spec.trackWidthM * 0.5, 0.33, frontZ],
    [spec.trackWidthM * 0.5, 0.33, frontZ],
    [-spec.trackWidthM * 0.5, 0.33, rearZ],
    [spec.trackWidthM * 0.5, 0.33, rearZ],
  ];

  const wheels: THREE.Group[] = [];
  const frontKnuckles: THREE.Group[] = [];

  wheelPositions.forEach(([wx, wy, wz], idx) => {
    const knuckle = new THREE.Group();
    knuckle.position.set(wx, wy, wz);
    root.add(knuckle);

    if (!isGhost) {
      const disc = new THREE.Mesh(discGeo, discMat);
      knuckle.add(disc);
      const caliper = new THREE.Mesh(caliperGeo, caliperMat);
      caliper.position.set(wx > 0 ? 0.02 : -0.02, 0.12, 0.1);
      knuckle.add(caliper);
    }

    const wheelGroup = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = !isGhost;
    wheelGroup.add(tire);

    const rimBarrel = new THREE.Mesh(rimBarrelGeo, rimMat);
    wheelGroup.add(rimBarrel);

    for (let s = 0; s < 5; s++) {
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.rotation.x = (s * Math.PI) / 5;
      wheelGroup.add(spoke);
    }

    knuckle.add(wheelGroup);
    wheels.push(wheelGroup);
    if (idx < 2) frontKnuckles.push(knuckle);
  });

  // 11. Grounded Contact Shadow
  if (!isGhost) {
    const shadowTex = track(createContactShadowTexture());
    const shadowMat = track(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.78,
      }),
    );
    const shadowPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(2.75, 5.0)), shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.025;
    root.add(shadowPlane);
  }

  const paintMaterials = [primaryMat, secondaryMat, accentMat];
  const basePaintColors = [
    new THREE.Color(0xffffff),
    secondaryColor.clone(),
    accentColor.clone(),
  ];
  const dirtColor = new THREE.Color('#6D4C2F');

  const applyDamageVisuals = (damage: DamageState) => {
    if (isGhost) return;

    const dirtFactor = damage.dirtAccumulation * 0.52;
    paintMaterials.forEach((mat, idx) => {
      mat.color.copy(basePaintColors[idx]).lerp(dirtColor, dirtFactor);
      mat.roughness = 0.22 + damage.dirtAccumulation * 0.58;
    });

    headlightLeftMat.emissiveIntensity = damage.headlightsBroken ? 0.05 : 2.6;
    headlightRightMat.emissiveIntensity = damage.aero > 0.18 ? 0.12 : 2.6;

    // Progressive structural body crumple & twist bit by bit
    mainBody.scale.set(1, 1 - damage.chassisBend * 0.03, 1 - damage.chassisBend * 0.055);
    mainBody.rotation.set(
      damage.chassisBend * 0.025,
      -damage.impactSide * damage.chassisBend * 0.045,
      damage.impactSide * damage.chassisBend * 0.085,
    );

    // Side mirrors snap off on side scrapes
    leftMirror.visible = !damage.leftMirrorDetached;
    rightMirror.visible = !damage.rightMirrorDetached;

    // Hood buckles up and twists progressively before detaching
    if (damage.hoodDetached) {
      hoodPanel.visible = false;
    } else {
      hoodPanel.visible = true;
      hoodPanel.rotation.x = -damage.engine * 0.34;
      hoodPanel.rotation.z = damage.impactSide * damage.chassisBend * 0.16;
      hoodPanel.position.y = hoodHeight + 0.03 + damage.engine * 0.065;
    }

    // Front splitter & bumper bend/sag bit by bit before breaking off
    splitter.visible = !damage.splitterDetached;
    if (damage.bumperDetached) {
      frontBumper.visible = false;
    } else {
      frontBumper.visible = true;
      frontBumper.rotation.z = (damage.impactSide || 1) * damage.aero * 0.22;
      frontBumper.rotation.x = damage.aero * 0.14;
      frontBumper.position.y = 0.22 - damage.aero * 0.1;
      frontBumper.position.z = -halfLen - 0.02 + damage.aero * 0.12;
    }

    // Rear diffuser & dual-plane WRC wing bend before detaching
    if (damage.diffuserDetached) {
      diffuserGroup.visible = false;
    } else {
      diffuserGroup.visible = true;
      diffuserGroup.rotation.x = damage.aero * 0.22;
      diffuserGroup.rotation.z = -damage.impactSide * damage.aero * 0.12;
    }

    if (damage.wingDetached) {
      wingGroup.visible = false;
    } else {
      wingGroup.visible = true;
      wingGroup.rotation.z = damage.impactSide * damage.aero * 0.18;
      wingGroup.rotation.x = -damage.aero * 0.12;
    }
  };

  return {
    root,
    chassisGroup,
    steeringWheel,
    wheels,
    frontKnuckles,
    frontBumper,
    hoodPanel,
    headlightLeftMat,
    headlightRightMat,
    brakeLightMat,
    paintMaterials,
    basePaintColors,
    exhaustFlash,
    applyDamageVisuals,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
