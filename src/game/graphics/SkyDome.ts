import * as THREE from 'three';
import { StageSpec } from '../types';

export class SkyDome {
  public readonly mesh: THREE.Mesh;
  private material: THREE.ShaderMaterial;

  constructor() {
    const geo = new THREE.SphereGeometry(880, 32, 20);
    this.material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3(0.45, 0.42, 0.35).normalize() },
        uZenithColor: { value: new THREE.Color('#22559C') },
        uHorizonColor: { value: new THREE.Color('#9EC3E6') },
        uGroundHazeColor: { value: new THREE.Color('#5C6874') },
        uSunColor: { value: new THREE.Color('#FFF4D6') },
        uCloudCoverage: { value: 0.48 },
        uCloudBrightness: { value: 0.96 },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uZenithColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uGroundHazeColor;
        uniform vec3 uSunColor;
        uniform float uCloudCoverage;
        uniform float uCloudBrightness;

        varying vec3 vWorldDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p = rot * p * 2.05;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float elev = dir.y;

          // Atmospheric Rayleigh gradient
          float skyT = pow(clamp(elev, 0.0, 1.0), 0.52);
          vec3 sky = mix(uHorizonColor, uZenithColor, skyT);

          // Below horizon haze blend
          if (elev < 0.0) {
            float gT = clamp(-elev * 4.0, 0.0, 1.0);
            sky = mix(uHorizonColor, uGroundHazeColor, gT);
          }

          // Mie Solar Disc + Corona
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          float sunHalo = pow(sunDot, 12.0) * 0.35 + pow(sunDot, 90.0) * 0.65;
          float sunDisc = smoothstep(0.9992, 0.9997, sunDot) * 2.2;
          sky += uSunColor * (sunHalo + sunDisc) * smoothstep(-0.08, 0.12, elev);

          // Volumetric FBM Cloud Layer above horizon
          if (elev > 0.015) {
            vec2 cloudUv = dir.xz / (elev + 0.18) * 1.15 + vec2(uTime * 0.008, uTime * 0.004);
            float n = fbm(cloudUv);
            float cloudDensity = smoothstep(1.0 - uCloudCoverage, 1.0 - uCloudCoverage + 0.34, n);
            float horizonFade = smoothstep(0.015, 0.18, elev);

            // Cloud shading: brighter near sun, slightly deeper base
            float lightMix = mix(0.68, 1.08, pow(sunDot, 3.0));
            vec3 cloudCol = mix(uHorizonColor * 0.78, vec3(1.0) * uCloudBrightness, lightMix);
            cloudCol = mix(cloudCol, uSunColor, pow(sunDot, 8.0) * 0.4);

            sky = mix(sky, cloudCol, cloudDensity * horizonFade * 0.85);
          }

          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });

    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.frustumCulled = false;
  }

  public configureForStage(spec: StageSpec, sunDir: THREE.Vector3) {
    this.material.uniforms.uSunDir.value.copy(sunDir).normalize();
    this.material.uniforms.uHorizonColor.value.set(spec.fogColor);
    this.material.uniforms.uGroundHazeColor.value.set(spec.groundColor).multiplyScalar(0.65);
    this.material.uniforms.uSunColor.value.set(spec.sunColor);

    if (spec.weather === 'golden_hour') {
      this.material.uniforms.uZenithColor.value.set('#284B7E');
      this.material.uniforms.uCloudCoverage.value = 0.42;
      this.material.uniforms.uCloudBrightness.value = 1.0;
    } else if (spec.weather === 'rain' || spec.weather === 'fog') {
      this.material.uniforms.uZenithColor.value.set(spec.skyColor).multiplyScalar(0.75);
      this.material.uniforms.uCloudCoverage.value = 0.78;
      this.material.uniforms.uCloudBrightness.value = 0.72;
    } else if (spec.weather === 'snowfall' || spec.weather === 'overcast') {
      this.material.uniforms.uZenithColor.value.set(spec.skyColor).multiplyScalar(0.85);
      this.material.uniforms.uCloudCoverage.value = 0.7;
      this.material.uniforms.uCloudBrightness.value = 0.88;
    } else {
      // Clear daylight
      this.material.uniforms.uZenithColor.value.set('#1F57A4');
      this.material.uniforms.uCloudCoverage.value = 0.46;
      this.material.uniforms.uCloudBrightness.value = 1.0;
    }
  }

  public configureForGarage() {
    this.material.uniforms.uSunDir.value.set(0.5, 0.35, 0.5).normalize();
    this.material.uniforms.uZenithColor.value.set('#0B1019');
    this.material.uniforms.uHorizonColor.value.set('#182232');
    this.material.uniforms.uGroundHazeColor.value.set('#0B0E14');
    this.material.uniforms.uSunColor.value.set('#F59E0B');
    this.material.uniforms.uCloudCoverage.value = 0.25;
    this.material.uniforms.uCloudBrightness.value = 0.3;
  }

  public update(dt: number, cameraPos: THREE.Vector3) {
    this.material.uniforms.uTime.value += dt;
    this.mesh.position.copy(cameraPos);
  }

  public dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
