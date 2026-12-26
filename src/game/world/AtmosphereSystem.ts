import * as THREE from 'three';
import type { QualityConfig } from '../../engine/render/quality';

export class AtmosphereSystem {
  public readonly group = new THREE.Group();
  private readonly skyMaterial: THREE.ShaderMaterial;
  private readonly sceneRef: THREE.Scene;
  private readonly hemiLight: THREE.HemisphereLight;
  private hasRain = true;
  private isHubMode = false;
  private readonly skyDome: THREE.Mesh;
  private readonly godRayMats: THREE.MeshBasicMaterial[] = [];
  private readonly moonLight: THREE.DirectionalLight;
  private readonly godRays: THREE.Mesh[] = [];
  private readonly rainLines: THREE.LineSegments;
  private readonly rainPositions: Float32Array;
  private readonly emberPoints: THREE.Points;
  private readonly emberPositions: Float32Array;
  private readonly emberPhases: Float32Array;
  private lightningIntensity = 0;
  private lightningCooldown = 5.5;
  private maxRain: number;
  private maxEmbers: number;

  constructor(scene: THREE.Scene, config: QualityConfig) {
    this.sceneRef = scene;
    this.maxRain = config.rainCount;
    this.maxEmbers = config.emberCount;

    scene.fog = new THREE.FogExp2('#101829', 0.0155);
    scene.background = new THREE.Color('#09101d');

    // Procedural storm sky dome with moonlight halo & dynamic lightning flash
    this.skyMaterial = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uLightning: { value: 0 },
        uPhase2: { value: 0 },
        uZenith: { value: new THREE.Color('#081021') },
        uHorizon: { value: new THREE.Color('#213657') },
        uMoonDir: { value: new THREE.Vector3(0.08, 0.48, -0.87).normalize() },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uLightning;
        uniform float uPhase2;
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uMoonDir;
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
        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 zenith = mix(uZenith, vec3(0.11, 0.04, 0.06), uPhase2 * 0.65);
          vec3 horizon = mix(uHorizon, vec3(0.32, 0.14, 0.09), uPhase2 * 0.65);
          vec3 col = mix(horizon, zenith, pow(h, 0.6));

          // Layered storm clouds
          vec2 cloudUv = dir.xz / (h + 0.28) * 1.6 + vec2(uTime * 0.015, uTime * 0.008);
          float c1 = noise(cloudUv * 2.0);
          float c2 = noise(cloudUv * 4.5 - uTime * 0.02);
          float clouds = smoothstep(0.32, 0.85, c1 * 0.65 + c2 * 0.35);
          col = mix(col, col + vec3(0.14, 0.18, 0.28), clouds * (1.0 - h * 0.45));

          // Silver moon disc & dramatic halo
          float moonDot = max(dot(dir, uMoonDir), 0.0);
          float halo = pow(moonDot, 10.0) * 0.48;
          float disc = smoothstep(0.9965, 0.9985, moonDot);
          col += vec3(0.68, 0.83, 1.0) * halo + vec3(1.15, 1.25, 1.45) * disc;

          // Lightning flash across clouds
          col += vec3(0.65, 0.78, 1.0) * uLightning * (0.35 + clouds * 0.9);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(125, 24, 16), this.skyMaterial);
    this.group.add(this.skyDome);

    // Three-point dramatic medieval lighting
    this.hemiLight = new THREE.HemisphereLight('#7fa4e0', '#3f2419', 0.78);
    this.group.add(this.hemiLight);

    this.moonLight = new THREE.DirectionalLight('#b9d7ff', 2.45);
    this.moonLight.position.set(14, 34, -20);
    this.moonLight.castShadow = true;
    if (this.moonLight.shadow.mapSize.x !== config.shadowMapSize) {
      this.moonLight.shadow.map?.dispose();
      this.moonLight.shadow.map = null;
      this.moonLight.shadow.mapSize.set(config.shadowMapSize, config.shadowMapSize);
    }
    this.moonLight.shadow.camera.near = 2;
    this.moonLight.shadow.camera.far = 90;
    const s = 26;
    this.moonLight.shadow.camera.left = -s;
    this.moonLight.shadow.camera.right = s;
    this.moonLight.shadow.camera.top = s;
    this.moonLight.shadow.camera.bottom = -s;
    this.moonLight.shadow.bias = -0.0005;
    this.group.add(this.moonLight);

    // Warm rim fill from front-left to sculpt knight armor silhouette against dark stone
    const rimFill = new THREE.DirectionalLight('#ffb06c', 1.35);
    rimFill.position.set(-18, 9, 20);
    this.group.add(rimFill);

    // Diagonal volumetric god-ray light shafts pouring through the broken rose window
    for (let i = 0; i < 4; i++) {
      const rayMat = new THREE.MeshBasicMaterial({
        color: '#b4d7ff',
        transparent: true,
        opacity: 0.075,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.godRayMats.push(rayMat);
      const rayGeo = new THREE.ConeGeometry(4.2 + i * 0.9, 32, 12, 1, true);
      const ray = new THREE.Mesh(rayGeo, rayMat);
      ray.position.set(-2.5 + i * 1.9, 9.6, -12.0 + i * 2.1);
      ray.rotation.x = 0.72;
      ray.rotation.z = -0.1 + i * 0.08;
      ray.visible = config.godRays;
      this.group.add(ray);
      this.godRays.push(ray);
    }

    // Rain streak LineSegments
    const maxRainPool = 1600;
    this.rainPositions = new Float32Array(maxRainPool * 6);
    for (let i = 0; i < maxRainPool; i++) {
      const rx = (Math.random() - 0.5) * 44;
      const ry = Math.random() * 22;
      const rz = (Math.random() - 0.5) * 44;
      const idx = i * 6;
      this.rainPositions[idx] = rx;
      this.rainPositions[idx + 1] = ry;
      this.rainPositions[idx + 2] = rz;
      this.rainPositions[idx + 3] = rx - 0.08;
      this.rainPositions[idx + 4] = ry - 0.85;
      this.rainPositions[idx + 5] = rz + 0.04;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    rainGeo.setDrawRange(0, this.maxRain * 2);
    const rainMat = new THREE.LineBasicMaterial({
      color: '#9ec4f0',
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.group.add(this.rainLines);

    // Floating warm embers & ash motes
    const maxEmberPool = 240;
    this.emberPositions = new Float32Array(maxEmberPool * 3);
    this.emberPhases = new Float32Array(maxEmberPool);
    for (let i = 0; i < maxEmberPool; i++) {
      this.emberPositions[i * 3] = (Math.random() - 0.5) * 34;
      this.emberPositions[i * 3 + 1] = Math.random() * 11;
      this.emberPositions[i * 3 + 2] = (Math.random() - 0.5) * 34;
      this.emberPhases[i] = Math.random() * Math.PI * 2;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(this.emberPositions, 3));
    emberGeo.setDrawRange(0, this.maxEmbers);
    const emberMat = new THREE.PointsMaterial({
      color: '#ff9c42',
      size: 0.16,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.emberPoints = new THREE.Points(emberGeo, emberMat);
    this.group.add(this.emberPoints);

    scene.add(this.group);
  }

  applyBiome(biome: {
    skyTop: string;
    skyHorizon: string;
    fogColor: string;
    fogDensity: number;
    moonColor: string;
    moonIntensity: number;
    ambientColor: string;
    ambientIntensity: number;
    emberColor: string;
    hasRain: boolean;
  }, isHub: boolean): void {
    this.hasRain = biome.hasRain;
    this.isHubMode = isHub;
    this.rainLines.visible = biome.hasRain;
    for (const r of this.godRays) r.visible = !isHub;
    this.skyMaterial.uniforms.uZenith.value.set(biome.skyTop);
    this.skyMaterial.uniforms.uHorizon.value.set(biome.skyHorizon);
    this.sceneRef.fog = new THREE.FogExp2(biome.fogColor, biome.fogDensity);
    this.sceneRef.background = new THREE.Color(biome.skyTop);
    this.moonLight.color.set(biome.moonColor);
    this.moonLight.intensity = biome.moonIntensity;
    this.hemiLight.color.set(biome.ambientColor);
    this.hemiLight.intensity = biome.ambientIntensity;
    (this.emberPoints.material as THREE.PointsMaterial).color.set(biome.emberColor);
  }

  applyQuality(config: QualityConfig): void {
    this.maxRain = config.rainCount;
    this.maxEmbers = config.emberCount;
    this.rainLines.geometry.setDrawRange(0, this.maxRain * 2);
    this.emberPoints.geometry.setDrawRange(0, this.maxEmbers);
    for (const r of this.godRays) r.visible = !this.isHubMode && config.godRays;
    if (this.moonLight.shadow.mapSize.x !== config.shadowMapSize) {
      this.moonLight.shadow.map?.dispose();
      this.moonLight.shadow.map = null;
      this.moonLight.shadow.mapSize.set(config.shadowMapSize, config.shadowMapSize);
    }
  }

  /**
   * Returns 1 when a fresh lightning bolt strikes so GameEngine can trigger distant thunder audio.
   */
  update(dt: number, elapsed: number, phase2Intensity: number, forceLightning = false): number {
    this.skyMaterial.uniforms.uTime.value = elapsed;
    this.skyMaterial.uniforms.uPhase2.value = phase2Intensity;

    let thunderTriggered = 0;
    this.lightningCooldown -= dt;
    if (forceLightning || (!this.isHubMode && this.lightningCooldown <= 0)) {
      this.lightningIntensity = 1.0;
      this.lightningCooldown = phase2Intensity > 0.5 ? 4.5 + Math.random() * 5 : 9 + Math.random() * 10;
      thunderTriggered = 1;
    }
    this.lightningIntensity = Math.max(0, this.lightningIntensity - dt * 2.4);
    this.skyMaterial.uniforms.uLightning.value = this.lightningIntensity;
    if (!this.isHubMode) this.moonLight.intensity = 2.45 + this.lightningIntensity * 2.2;

    // Gentle god-ray shimmer
    for (let i = 0; i < this.godRays.length; i++) {
      const m = this.godRays[i].material as THREE.MeshBasicMaterial;
      m.opacity = 0.055 + Math.sin(elapsed * 0.7 + i * 1.4) * 0.015 + this.lightningIntensity * 0.05;
    }

    // Update falling rain
    if (this.hasRain) {
    const rPos = this.rainPositions;
    for (let i = 0; i < this.maxRain; i++) {
      const idx = i * 6;
      rPos[idx + 1] -= 22 * dt;
      rPos[idx] -= 1.8 * dt;
      if (rPos[idx + 1] < 0) {
        const nx = (Math.random() - 0.5) * 44;
        const ny = 18 + Math.random() * 6;
        const nz = (Math.random() - 0.5) * 44;
        rPos[idx] = nx;
        rPos[idx + 1] = ny;
        rPos[idx + 2] = nz;
      }
      rPos[idx + 3] = rPos[idx] - 0.08;
      rPos[idx + 4] = rPos[idx + 1] - 0.85;
      rPos[idx + 5] = rPos[idx + 2] + 0.04;
    }
    (this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    }

    // Update rising embers
    const ePos = this.emberPositions;
    const speedMult = 1 + phase2Intensity * 0.9;
    for (let i = 0; i < this.maxEmbers; i++) {
      const idx = i * 3;
      const ph = this.emberPhases[i];
      ePos[idx] += Math.sin(elapsed * 1.1 + ph) * 0.55 * dt;
      ePos[idx + 1] += (0.85 + (i % 4) * 0.28) * speedMult * dt;
      ePos[idx + 2] += Math.cos(elapsed * 0.9 + ph) * 0.55 * dt;
      if (ePos[idx + 1] > 12) {
        ePos[idx] = (Math.random() - 0.5) * 32;
        ePos[idx + 1] = 0.2;
        ePos[idx + 2] = (Math.random() - 0.5) * 32;
      }
    }
    (this.emberPoints.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;

    return thunderTriggered;
  }

  dispose(): void {
    this.skyDome.geometry.dispose();
    this.skyMaterial.dispose();
    for (const r of this.godRays) r.geometry.dispose();
    for (const m of this.godRayMats) m.dispose();
    this.rainLines.geometry.dispose();
    (this.rainLines.material as THREE.Material).dispose();
    this.emberPoints.geometry.dispose();
    (this.emberPoints.material as THREE.Material).dispose();
    this.group.removeFromParent();
  }
}
