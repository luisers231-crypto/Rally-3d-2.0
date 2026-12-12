import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  CameraMode,
  GraphicsQuality,
  StageSpec,
  SurfaceType,
  VehicleSpec,
  VehicleTelemetry,
} from '../types';
import { CarModelRig, buildProceduralRallyCar } from './ProceduralCarBuilder';
import { createGarageFloorTexture, createParticleSpriteTexture } from './ProceduralTextures';
import { SkyDome } from './SkyDome';
import { BuiltStageMeshes, buildStage3DEnvironment } from '../world/TrackGenerator';
import { GeneratedStageData } from '../world/TrackSpline';

interface ParticleItem {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  life: number;
  maxLife: number;
}

const QUALITY_PARTICLE_COUNT: Record<GraphicsQuality, number> = {
  Ultra: 320,
  High: 220,
  Medium: 120,
  Low: 50,
};

const QUALITY_SHADOW_SIZE: Record<GraphicsQuality, number> = {
  Ultra: 2048,
  High: 1024,
  Medium: 512,
  Low: 512,
};

export class RallyRenderer {
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;

  private skyDome: SkyDome;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  private quality: GraphicsQuality = 'High';
  private cameraMode: CameraMode = 'chase';
  private isGarageMode = true;
  private garageOrbitAngle = 0.55;

  private carRig: CarModelRig | null = null;
  private ghostRig: CarModelRig | null = null;
  private stageMeshes: BuiltStageMeshes | null = null;
  private garageGroup: THREE.Group | null = null;
  private currentStageData: GeneratedStageData | null = null;
  private currentVehicleSpec: VehicleSpec | null = null;

  // Detached crash debris pieces resting on terrain
  private debrisItems: {
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
    rx: number;
    ry: number;
    rz: number;
    settled: boolean;
  }[] = [];
  private prevDetached = {
    leftMirror: false,
    rightMirror: false,
    splitter: false,
    bumper: false,
    diffuser: false,
    hood: false,
    wing: false,
  };

  // Particle pool (gravel/snow/mud/water + engine damage smoke)
  private particles: ParticleItem[] = [];
  private particlePoints: THREE.Points | null = null;
  private particlePositions: Float32Array;
  private particleColors: Float32Array;
  private particleTex: THREE.CanvasTexture;
  private particleCursor = 0;

  // Smooth camera state
  private camPos = new THREE.Vector3(0, 3, 7);
  private camTarget = new THREE.Vector3(0, 1, 0);
  private camRoll = 0;

  private readonly _vec3A = new THREE.Vector3();
  private readonly _vec3B = new THREE.Vector3();
  private readonly _sunDir = new THREE.Vector3(0.45, 0.55, 0.4).normalize();
  private readonly _colorA = new THREE.Color();

  private frameId = 0;
  private disposed = false;

  constructor(container: HTMLElement, initialQuality: GraphicsQuality) {
    this.quality = initialQuality;

    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && initialQuality !== 'Low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && initialQuality !== 'Low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.applyQualityRendererSettings(initialQuality);

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0E131B');
    this.scene.fog = new THREE.FogExp2('#0E131B', 0.0022);

    const aspect = (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.12, 1200);

    // Atmospheric Sky Dome
    this.skyDome = new SkyDome();
    this.scene.add(this.skyDome.mesh);

    // Procedural Studio RoomEnvironment for PBR reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.hemiLight = new THREE.HemisphereLight(0x9bc4e2, 0x3b352c, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff3dc, 1.9);
    this.sunLight.position.set(28, 42, 22);
    this.sunLight.castShadow = !this.isSoftwareGl && initialQuality !== 'Low';
    const shadowRes = QUALITY_SHADOW_SIZE[initialQuality];
    this.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 140;
    const d = 32;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x88b4e8, 0.55);
    this.rimLight.position.set(-20, 14, -24);
    this.scene.add(this.rimLight);

    const maxP = 320;
    this.particlePositions = new Float32Array(maxP * 3);
    this.particleColors = new Float32Array(maxP * 3);
    this.particleTex = createParticleSpriteTexture();
    for (let i = 0; i < maxP; i++) {
      this.particles.push({ active: false, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, gravity: 1.8, life: 0, maxLife: 1 });
      this.particlePositions[i * 3 + 1] = -999;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(this.particleColors, 3));
    const pMat = new THREE.PointsMaterial({
      size: 1.5,
      map: this.particleTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    this.particlePoints = new THREE.Points(pGeo, pMat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());
  }

  public setQuality(quality: GraphicsQuality, currentStage?: GeneratedStageData) {
    this.quality = quality;
    this.applyQualityRendererSettings(quality);
    if (currentStage && !this.isGarageMode) {
      this.loadStageScene(currentStage);
    }
  }

  private applyQualityRendererSettings(quality: GraphicsQuality) {
    const maxPr = quality === 'Ultra' ? 2 : quality === 'High' ? 1.5 : quality === 'Medium' ? 1.15 : 0.85;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, maxPr));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && quality !== 'Low';
    if (this.sunLight) {
      this.sunLight.castShadow = !this.isSoftwareGl && quality !== 'Low';
      const sz = QUALITY_SHADOW_SIZE[quality];
      if (this.sunLight.shadow.mapSize.width !== sz) {
        this.sunLight.shadow.mapSize.set(sz, sz);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
    }
    if (this.camera) {
      this.camera.far = quality === 'Ultra' ? 1400 : quality === 'High' ? 1200 : quality === 'Medium' ? 980 : 920;
      this.camera.updateProjectionMatrix();
    }
  }

  public setCameraMode(mode: CameraMode) {
    this.cameraMode = mode;
  }

  public cycleCameraMode(): CameraMode {
    const order: CameraMode[] = ['chase', 'aerial', 'hood', 'bumper', 'cockpit'];
    const next = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.cameraMode = next;
    return next;
  }

  public loadVehicle(spec: VehicleSpec, includeGhost = false) {
    if (this.carRig) {
      this.scene.remove(this.carRig.root);
      this.carRig.dispose();
    }
    if (this.ghostRig) {
      this.scene.remove(this.ghostRig.root);
      this.ghostRig.dispose();
      this.ghostRig = null;
    }

    this.carRig = buildProceduralRallyCar(spec, false, this.isSoftwareGl);
    this.scene.add(this.carRig.root);

    if (includeGhost) {
      this.ghostRig = buildProceduralRallyCar(spec, true, this.isSoftwareGl);
      this.ghostRig.root.visible = false;
      this.scene.add(this.ghostRig.root);
    }
  }

  public enterGarageShowroom(spec: VehicleSpec) {
    this.isGarageMode = true;
    this.currentStageData = null;
    this.currentVehicleSpec = spec;
    this.clearDebris();
    this.clearStageScene();
    this.loadVehicle(spec, false);

    if (this.carRig) {
      this.carRig.root.position.set(0, 0, 0);
      this.carRig.root.rotation.set(0, 0, 0);
    }

    if (!this.garageGroup) {
      this.garageGroup = new THREE.Group();
      const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
      const floorTex = createGarageFloorTexture(maxAniso);
      const floorMat = new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.42,
        metalness: 0.25,
      });
      const floor = new THREE.Mesh(new THREE.CircleGeometry(48, 48), floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      this.garageGroup.add(floor);

      const ringMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.45,
        roughness: 0.3,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(2.75, 2.86, 64), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.015;
      this.garageGroup.add(ring);

      this.scene.add(this.garageGroup);
    }
    this.garageGroup.visible = true;

    this.skyDome.configureForGarage();
    this.scene.background = new THREE.Color('#0B0E14');
    this.scene.fog = new THREE.FogExp2('#0B0E14', 0.018);
    this.sunLight.color.set('#FFF4E0');
    this.sunLight.intensity = 2.25;
    this.sunLight.position.set(8, 12, 8);
    this.sunLight.target.position.set(0, 0.6, 0);
    this.hemiLight.color.set(0x8bb4d9);
    this.hemiLight.groundColor.set(0x1f242d);
    this.hemiLight.intensity = 0.85;
  }

  public enterStageRace(stageData: GeneratedStageData, spec: VehicleSpec, withGhost: boolean) {
    this.isGarageMode = false;
    this.currentStageData = stageData;
    this.currentVehicleSpec = spec;
    this.clearDebris();
    if (this.garageGroup) this.garageGroup.visible = false;
    this.loadVehicle(spec, withGhost);
    this.loadStageScene(stageData);
    this.applyStageAtmosphere(stageData.spec);

    // Snap initial chase camera behind car on start line
    const start = stageData.sampleAtDistance(6);
    const startY = stageData.terrainHeightAt(start.position.x, start.position.z, 6);
    this.camPos.set(
      start.position.x - start.tangent.x * 5.8,
      startY + 2.35,
      start.position.z - start.tangent.z * 5.8,
    );
    this.camTarget.set(
      start.position.x + start.tangent.x * 7.5,
      startY + 0.95,
      start.position.z + start.tangent.z * 7.5,
    );
  }

  private clearStageScene() {
    if (this.stageMeshes) {
      this.scene.remove(this.stageMeshes.group);
      this.stageMeshes.dispose();
      this.stageMeshes = null;
    }
  }

  private loadStageScene(stageData: GeneratedStageData) {
    this.clearStageScene();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.stageMeshes = buildStage3DEnvironment(stageData, this.quality, maxAniso);
    this.scene.add(this.stageMeshes.group);
  }

  private applyStageAtmosphere(spec: StageSpec) {
    if (spec.weather === 'golden_hour') {
      this._sunDir.set(0.65, 0.22, -0.55).normalize();
    } else if (spec.weather === 'rain' || spec.weather === 'fog') {
      this._sunDir.set(0.3, 0.45, 0.3).normalize();
    } else {
      this._sunDir.set(0.45, 0.56, 0.35).normalize();
    }

    this.skyDome.configureForStage(spec, this._sunDir);
    this.scene.background = new THREE.Color(spec.fogColor);
    const fogMult = this.quality === 'Low' ? 1.35 : this.quality === 'Medium' ? 1.15 : 1.0;
    this.scene.fog = new THREE.FogExp2(spec.fogColor, spec.fogDensity * fogMult);
    this.sunLight.color.set(spec.sunColor);
    this.sunLight.intensity = spec.sunIntensity;
    this.hemiLight.color.set(spec.skyColor);
    this.hemiLight.groundColor.set(spec.groundColor);
    this.hemiLight.intensity = 0.72;
  }

  public updateGarageFrame(dt: number, wheelSteerPreview = 0) {
    if (!this.isGarageMode || !this.carRig) return;
    this.garageOrbitAngle += dt * 0.24;
    const radius = 5.0;
    this.camera.position.set(
      Math.sin(this.garageOrbitAngle) * radius,
      1.72,
      Math.cos(this.garageOrbitAngle) * radius,
    );
    this.camera.lookAt(0, 0.7, 0);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 45, 6, dt);
    this.camera.updateProjectionMatrix();

    this.skyDome.update(dt, this.camera.position);

    this.carRig.frontKnuckles.forEach((k) => {
      k.rotation.y = wheelSteerPreview;
    });
  }

  public updateRaceFrame(
    dt: number,
    telemetry: VehicleTelemetry,
    carPos: THREE.Vector3,
    carYaw: number,
    wheelSpinAngle: number,
    steerAngleRad: number,
    ghostPose: { x: number; y: number; z: number; yaw: number; pitch: number; roll: number } | null,
  ) {
    if (!this.carRig) return;

    // 1. Update Car Transform & Suspension/Wheel Kinematics
    this.carRig.root.position.copy(carPos);
    this.carRig.root.rotation.set(0, carYaw, 0);

    const pitchRad = THREE.MathUtils.degToRad(telemetry.pitchDeg);
    const rollRad = THREE.MathUtils.degToRad(telemetry.rollDeg);

    const avgComp =
      (telemetry.suspensionCompression[0] +
        telemetry.suspensionCompression[1] +
        telemetry.suspensionCompression[2] +
        telemetry.suspensionCompression[3]) *
      0.25;
    this.carRig.chassisGroup.position.y = 0.25 - avgComp * 0.04;
    this.carRig.chassisGroup.rotation.set(pitchRad, 0, rollRad);

    // Visual steering + damaged toe-out & progressive wheel camber bend + slope-aligned wheel contact
    this.carRig.frontKnuckles.forEach((k, idx) => {
      const wd = telemetry.damage.wheelDamage[idx] ?? 0;
      k.rotation.y = steerAngleRad + (idx === 0 ? telemetry.damage.steering * 0.14 : -wd * 0.1);
    });
    const sinPitch = Math.sin(pitchRad);
    const sinRoll = Math.sin(rollRad);
    this.carRig.wheels.forEach((w, idx) => {
      w.rotation.x = -wheelSpinAngle;
      const knuckle = w.parent;
      if (knuckle) {
        knuckle.position.y = 0.33 - knuckle.position.z * sinPitch + knuckle.position.x * sinRoll;
        const sideSign = idx % 2 === 0 ? -1 : 1;
        const wd = telemetry.damage.wheelDamage[idx] ?? 0;
        knuckle.rotation.z = sideSign * wd * 0.24;
        if (idx >= 2) {
          knuckle.rotation.y = sideSign * wd * 0.14;
        }
      }
    });

    this.carRig.steeringWheel.rotation.z = steerAngleRad * 3.8;
    this.carRig.brakeLightMat.emissiveIntensity =
      telemetry.brake > 0.1 || telemetry.handbrake > 0 ? 3.2 : 0.7;

    const flashMat = this.carRig.exhaustFlash.material as THREE.MeshBasicMaterial;
    flashMat.opacity =
      telemetry.rpm > telemetry.shiftRpm * 0.96 && telemetry.throttle < 0.3 ? 0.85 : 0;

    this.carRig.applyDamageVisuals(telemetry.damage);
    this.syncDetachedDebris(dt, telemetry, carPos, carYaw);

    // 2. Update Ghost Car
    if (this.ghostRig) {
      if (ghostPose) {
        this.ghostRig.root.visible = true;
        this.ghostRig.root.position.set(ghostPose.x, ghostPose.y, ghostPose.z);
        this.ghostRig.root.rotation.set(0, ghostPose.yaw, 0);
        this.ghostRig.chassisGroup.rotation.set(
          THREE.MathUtils.degToRad(ghostPose.pitch),
          0,
          THREE.MathUtils.degToRad(ghostPose.roll),
        );
      } else {
        this.ghostRig.root.visible = false;
      }
    }

    // 3. Move Sun Shadow Camera along sun direction
    this.sunLight.position.set(
      carPos.x + this._sunDir.x * 55,
      carPos.y + this._sunDir.y * 55,
      carPos.z + this._sunDir.z * 55,
    );
    this.sunLight.target.position.copy(carPos);

    // 4. Camera Choreography (clamped above terrain so camera never clips underground)
    const fwdX = -Math.sin(carYaw);
    const fwdZ = -Math.cos(carYaw);
    const rightX = Math.cos(carYaw);
    const rightZ = -Math.sin(carYaw);

    let targetFov = 62 + Math.min(18, telemetry.speedKmh * 0.11);

    if (this.cameraMode === 'chase') {
      const dist = 5.6 + Math.min(1.1, telemetry.speedKmh * 0.006);
      this._vec3A.set(carPos.x - fwdX * dist, carPos.y + 2.28, carPos.z - fwdZ * dist);
      if (this.currentStageData) {
        const minCamY =
          this.currentStageData.terrainHeightAt(this._vec3A.x, this._vec3A.z, telemetry.distanceM) +
          1.25;
        if (this._vec3A.y < minCamY) this._vec3A.y = minCamY;
      }
      this._vec3B.set(carPos.x + fwdX * 7.5, carPos.y + 0.95, carPos.z + fwdZ * 7.5);
      this.camPos.lerp(this._vec3A, 1 - Math.exp(-10 * dt));
      this.camTarget.lerp(this._vec3B, 1 - Math.exp(-14 * dt));
      this.camRoll = THREE.MathUtils.damp(this.camRoll, telemetry.rollDeg * 0.007, 8, dt);
    } else if (this.cameraMode === 'aerial') {
      // High aerial camera centered straight behind and aimed directly at the car
      this._vec3A.set(
        carPos.x - fwdX * 18.5,
        carPos.y + 14.5,
        carPos.z - fwdZ * 18.5,
      );
      if (this.currentStageData) {
        const minAerialY =
          this.currentStageData.terrainHeightAt(this._vec3A.x, this._vec3A.z, telemetry.distanceM) +
          10.0;
        if (this._vec3A.y < minAerialY) this._vec3A.y = minAerialY;
      }
      this._vec3B.set(carPos.x, carPos.y + 0.85, carPos.z);
      this.camPos.lerp(this._vec3A, 1 - Math.exp(-8 * dt));
      this.camTarget.lerp(this._vec3B, 1 - Math.exp(-12 * dt));
      this.camRoll = THREE.MathUtils.damp(this.camRoll, 0, 8, dt);
      targetFov = 64;
    } else if (this.cameraMode === 'hood') {
      this._vec3A.set(carPos.x + fwdX * 0.65, carPos.y + 1.24, carPos.z + fwdZ * 0.65);
      this._vec3B.set(carPos.x + fwdX * 18, carPos.y + 1.0, carPos.z + fwdZ * 18);
      this.camPos.copy(this._vec3A);
      this.camTarget.copy(this._vec3B);
      this.camRoll = THREE.MathUtils.damp(this.camRoll, telemetry.rollDeg * 0.011, 12, dt);
      targetFov += 4;
    } else if (this.cameraMode === 'bumper') {
      this._vec3A.set(carPos.x + fwdX * 2.15, carPos.y + 0.56, carPos.z + fwdZ * 2.15);
      this._vec3B.set(carPos.x + fwdX * 22, carPos.y + 0.62, carPos.z + fwdZ * 22);
      this.camPos.copy(this._vec3A);
      this.camTarget.copy(this._vec3B);
      this.camRoll = 0;
      targetFov += 8;
    } else {
      this._vec3A.set(
        carPos.x - rightX * 0.34 + fwdX * 0.05,
        carPos.y + 1.14,
        carPos.z - rightZ * 0.34 + fwdZ * 0.05,
      );
      this._vec3B.set(
        carPos.x - rightX * 0.34 + fwdX * 16,
        carPos.y + 1.02,
        carPos.z - rightZ * 0.34 + fwdZ * 16,
      );
      this.camPos.copy(this._vec3A);
      this.camTarget.copy(this._vec3B);
      this.camRoll = THREE.MathUtils.damp(this.camRoll, telemetry.rollDeg * 0.013, 12, dt);
      targetFov -= 2;
    }

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    this.camera.rotateZ(this.camRoll);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
    this.camera.updateProjectionMatrix();

    // Update Sky Dome clouds & position + Stage Animals/Birds
    this.skyDome.update(dt, this.camera.position);
    this.stageMeshes?.update?.(dt);

    // 5. Update Surface & Engine Smoke Particles
    this.updateParticles(dt, telemetry, carPos, fwdX, fwdZ, rightX, rightZ);
  }

  private updateParticles(
    dt: number,
    telemetry: VehicleTelemetry,
    carPos: THREE.Vector3,
    fwdX: number,
    fwdZ: number,
    rightX: number,
    rightZ: number,
  ) {
    const activeLimit = QUALITY_PARTICLE_COUNT[this.quality];
    const shouldEmit =
      !telemetry.isAirborne &&
      telemetry.speedKmh > 18 &&
      (telemetry.currentSurface !== 'dry_asphalt' || telemetry.handbrake > 0 || telemetry.offTrack);

    if (shouldEmit) {
      const emitCount = this.quality === 'Low' ? 1 : 2;
      for (let e = 0; e < emitCount; e++) {
        const side = e % 2 === 0 ? -0.82 : 0.82;
        const pIdx = this.particleCursor;
        const p = this.particles[pIdx];
        this.setParticleSurfaceColor(telemetry.currentSurface, pIdx);
        this.particleCursor = (this.particleCursor + 1) % activeLimit;

        p.active = true;
        p.x = carPos.x - fwdX * 1.45 + rightX * side + (Math.random() - 0.5) * 0.35;
        p.y = carPos.y + 0.25;
        p.z = carPos.z - fwdZ * 1.45 + rightZ * side + (Math.random() - 0.5) * 0.35;
        p.vx = -fwdX * 3.5 + (Math.random() - 0.5) * 2.2;
        p.vy = 1.4 + Math.random() * 2.4;
        p.vz = -fwdZ * 3.5 + (Math.random() - 0.5) * 2.2;
        p.gravity = 1.8;
        p.life = 0;
        p.maxLife = 0.55 + Math.random() * 0.45;
      }
    }

    // Engine Damage Smoke from hood when engine > 35% damaged
    if (telemetry.damage.engine > 0.35) {
      const pIdx = this.particleCursor;
      const p = this.particles[pIdx];
      this.particleColors[pIdx * 3] = 0.28;
      this.particleColors[pIdx * 3 + 1] = 0.3;
      this.particleColors[pIdx * 3 + 2] = 0.34;
      this.particleCursor = (this.particleCursor + 1) % activeLimit;

      p.active = true;
      p.x = carPos.x + fwdX * 1.35 + (Math.random() - 0.5) * 0.3;
      p.y = carPos.y + 0.92;
      p.z = carPos.z + fwdZ * 1.35 + (Math.random() - 0.5) * 0.3;
      p.vx = (Math.random() - 0.5) * 1.2;
      p.vy = 2.2 + Math.random() * 1.8;
      p.vz = (Math.random() - 0.5) * 1.2;
      p.gravity = 0.4;
      p.life = 0;
      p.maxLife = 0.75;
    }

    // Ambient falling snow atmosphere for snowy stages (e.g. Sweden)
    if (this.currentStageData?.spec.weather === 'snowfall') {
      const snowCount = this.quality === 'Low' ? 1 : 2;
      for (let s = 0; s < snowCount; s++) {
        const pIdx = this.particleCursor;
        const p = this.particles[pIdx];
        this._colorA.setHex(0xeef6ff);
        this.particleColors[pIdx * 3] = this._colorA.r;
        this.particleColors[pIdx * 3 + 1] = this._colorA.g;
        this.particleColors[pIdx * 3 + 2] = this._colorA.b;
        this.particleCursor = (this.particleCursor + 1) % activeLimit;

        p.active = true;
        p.x = carPos.x + fwdX * 12 + (Math.random() - 0.5) * 42;
        p.y = carPos.y + 7 + Math.random() * 9;
        p.z = carPos.z + fwdZ * 12 + (Math.random() - 0.5) * 42;
        p.vx = (Math.random() - 0.5) * 1.6 + 0.6;
        p.vy = -2.4 - Math.random() * 1.2;
        p.vz = (Math.random() - 0.5) * 1.6;
        p.gravity = 0;
        p.life = 0;
        p.maxLife = 3.2 + Math.random() * 1.4;
      }
    }

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.particlePositions[i * 3 + 1] = -999;
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      this.particlePositions[i * 3] = p.x;
      this.particlePositions[i * 3 + 1] = p.y;
      this.particlePositions[i * 3 + 2] = p.z;
    }

    if (this.particlePoints) {
      const posAttr = this.particlePoints.geometry.attributes.position as THREE.BufferAttribute;
      const colAttr = this.particlePoints.geometry.attributes.color as THREE.BufferAttribute;
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
    }
  }

  private setParticleSurfaceColor(surface: SurfaceType, pIdx: number) {
    if (surface === 'snow' || surface === 'ice') this._colorA.setHex(0xeaf4ff);
    else if (surface === 'deep_mud') this._colorA.setHex(0x6e5138);
    else if (surface === 'wet_asphalt') this._colorA.setHex(0xcbd5e1);
    else if (surface === 'dry_asphalt') this._colorA.setHex(0x94a3b8);
    else this._colorA.setHex(0xc7a372);

    this.particleColors[pIdx * 3] = this._colorA.r;
    this.particleColors[pIdx * 3 + 1] = this._colorA.g;
    this.particleColors[pIdx * 3 + 2] = this._colorA.b;
  }

  public startLoop(onTick: (dt: number) => void) {
    let lastTime = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      onTick(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public resize(width: number, height: number) {
    if (!width || !height) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private clearDebris() {
    for (const item of this.debrisItems) {
      this.scene.remove(item.mesh);
      item.mesh.geometry.dispose();
      (item.mesh.material as THREE.Material).dispose();
    }
    this.debrisItems = [];
    this.prevDetached = {
      leftMirror: false,
      rightMirror: false,
      splitter: false,
      bumper: false,
      diffuser: false,
      hood: false,
      wing: false,
    };
  }

  private spawnDebrisPiece(
    carPos: THREE.Vector3,
    carYaw: number,
    localOffset: [number, number, number],
    size: [number, number, number],
    colorHex: string,
  ) {
    const fwdX = -Math.sin(carYaw);
    const fwdZ = -Math.cos(carYaw);
    const rightX = Math.cos(carYaw);
    const rightZ = -Math.sin(carYaw);

    const wx = carPos.x + rightX * localOffset[0] - fwdX * localOffset[2];
    const wy = carPos.y + localOffset[1];
    const wz = carPos.z + rightZ * localOffset[0] - fwdZ * localOffset[2];

    const geo = new THREE.BoxGeometry(size[0], size[1], size[2]);
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorHex),
      roughness: 0.45,
      metalness: 0.25,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(wx, wy, wz);
    mesh.rotation.set(Math.random() * 0.5, carYaw + (Math.random() - 0.5) * 0.6, Math.random() * 0.5);
    mesh.castShadow = !this.isSoftwareGl && this.quality !== 'Low';
    this.scene.add(mesh);

    this.debrisItems.push({
      mesh,
      vx: rightX * (localOffset[0] * 1.4 + (Math.random() - 0.5) * 2.2) - fwdX * 1.2,
      vy: 1.4 + Math.random() * 1.4,
      vz: rightZ * (localOffset[0] * 1.4 + (Math.random() - 0.5) * 2.2) - fwdZ * 1.2,
      rx: (Math.random() - 0.5) * 5,
      ry: (Math.random() - 0.5) * 5,
      rz: (Math.random() - 0.5) * 5,
      settled: false,
    });
  }

  private syncDetachedDebris(
    dt: number,
    telemetry: VehicleTelemetry,
    carPos: THREE.Vector3,
    carYaw: number,
  ) {
    const d = telemetry.damage;
    const anyDetached =
      d.leftMirrorDetached ||
      d.rightMirrorDetached ||
      d.splitterDetached ||
      d.bumperDetached ||
      d.diffuserDetached ||
      d.hoodDetached ||
      d.wingDetached;

    // Reset tracking if car was repaired (e.g. Shakedown repair or stage restart)
    if (!anyDetached && (this.prevDetached.leftMirror || this.prevDetached.rightMirror || this.prevDetached.splitter || this.prevDetached.bumper || this.prevDetached.diffuser || this.prevDetached.hood || this.prevDetached.wing)) {
      this.clearDebris();
    }

    const livery = this.currentVehicleSpec?.livery;
    const secHex = livery?.secondary ?? '#1E293B';
    const accHex = livery?.accent ?? '#F59E0B';

    if (d.leftMirrorDetached && !this.prevDetached.leftMirror) {
      this.prevDetached.leftMirror = true;
      this.spawnDebrisPiece(carPos, carYaw, [-0.95, 0.92, -0.68], [0.18, 0.09, 0.14], '#20242C');
    }
    if (d.rightMirrorDetached && !this.prevDetached.rightMirror) {
      this.prevDetached.rightMirror = true;
      this.spawnDebrisPiece(carPos, carYaw, [0.95, 0.92, -0.68], [0.18, 0.09, 0.14], '#20242C');
    }
    if (d.splitterDetached && !this.prevDetached.splitter) {
      this.prevDetached.splitter = true;
      this.spawnDebrisPiece(carPos, carYaw, [0, 0.3, -2.0], [1.7, 0.05, 0.3], '#1A1E26');
    }
    if (d.bumperDetached && !this.prevDetached.bumper) {
      this.prevDetached.bumper = true;
      this.spawnDebrisPiece(carPos, carYaw, [0, 0.45, -1.95], [1.65, 0.28, 0.22], secHex);
    }
    if (d.diffuserDetached && !this.prevDetached.diffuser) {
      this.prevDetached.diffuser = true;
      this.spawnDebrisPiece(carPos, carYaw, [0, 0.34, 1.9], [1.4, 0.14, 0.22], '#1A1E26');
    }
    if (d.hoodDetached && !this.prevDetached.hood) {
      this.prevDetached.hood = true;
      this.spawnDebrisPiece(carPos, carYaw, [0, 0.82, -1.25], [1.25, 0.05, 1.02], '#20242C');
    }
    if (d.wingDetached && !this.prevDetached.wing) {
      this.prevDetached.wing = true;
      this.spawnDebrisPiece(carPos, carYaw, [0, 1.25, 1.85], [1.7, 0.06, 0.34], accHex);
    }

    for (const item of this.debrisItems) {
      if (item.settled) continue;
      item.vy -= 9.81 * dt;
      item.mesh.position.x += item.vx * dt;
      item.mesh.position.y += item.vy * dt;
      item.mesh.position.z += item.vz * dt;
      item.mesh.rotation.x += item.rx * dt;
      item.mesh.rotation.y += item.ry * dt;
      item.mesh.rotation.z += item.rz * dt;

      const groundY = this.currentStageData
        ? this.currentStageData.terrainHeightAt(item.mesh.position.x, item.mesh.position.z, telemetry.distanceM)
        : 0;
      if (item.mesh.position.y <= groundY + 0.06) {
        item.mesh.position.y = groundY + 0.06;
        item.settled = true;
      }
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.clearDebris();
    this.clearStageScene();
    this.carRig?.dispose();
    this.ghostRig?.dispose();
    this.skyDome.dispose();
    this.particleTex.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
