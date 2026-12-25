import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getQualityConfig, type QualityConfig, type QualityPreset } from './quality';

const AtmospherePostShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.36 },
    uSlowMo: { value: 0.0 },
    uChromatic: { value: 0.0 },
    uTint: { value: new THREE.Color(0x0b1220) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uVignette;
    uniform float uSlowMo;
    uniform float uChromatic;
    uniform vec3 uTint;
    varying vec2 vUv;
    void main() {
      vec2 center = vUv - 0.5;
      float dist = length(center);
      vec2 shift = center * uChromatic * 0.018;
      float r = texture2D(tDiffuse, vUv + shift).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - shift).b;
      vec3 col = vec3(r, g, b);

      // Slow-mo cool silver-blue desaturation
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 coolMono = mix(vec3(luma), vec3(luma * 0.78, luma * 0.94, luma * 1.2), 0.55);
      col = mix(col, coolMono, uSlowMo * 0.65);

      float vig = smoothstep(0.32, 0.92, dist);
      col = mix(col, uTint, vig * uVignette);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export class SceneRenderer {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private postPass: ShaderPass | null = null;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private config: QualityConfig;
  private width = 1280;
  private height = 720;

  constructor(container: HTMLElement, initialPreset: QualityPreset) {
    this.config = getQualityConfig(initialPreset);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(56, 16 / 9, 0.2, 220);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Procedural IBL reflection map so steel armor, gold trim, and wet cobblestones gleam richly
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRenderTarget = pmrem.fromScene(roomEnv, 0.045);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.30;
    roomEnv.dispose();
    pmrem.dispose();

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    container.appendChild(canvas);

    this.setupComposer();
    this.applyQuality(initialPreset);
    this.resize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  }

  private setupComposer(): void {
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.width, this.height),
      this.config.bloomStrength,
      0.48,
      0.86,
    );
    this.composer.addPass(this.bloomPass);
    this.postPass = new ShaderPass(AtmospherePostShader);
    this.composer.addPass(this.postPass);
    this.composer.addPass(new OutputPass());
  }

  getQuality(): QualityConfig {
    return this.config;
  }

  applyQuality(preset: QualityPreset): void {
    this.config = getQualityConfig(preset);
    const dpr = Math.min(window.devicePixelRatio || 1, this.config.maxDpr);
    this.renderer.setPixelRatio(dpr);
    if (this.bloomPass) {
      this.bloomPass.enabled = this.config.bloomEnabled;
      this.bloomPass.strength = this.config.bloomStrength;
    }
    this.composer?.setPixelRatio(dpr);
  }

  setAtmosphereEffects(vignette: number, slowMo: number, chromatic: number): void {
    if (!this.postPass) return;
    this.postPass.uniforms.uVignette.value = vignette;
    this.postPass.uniforms.uSlowMo.value = slowMo;
    this.postPass.uniforms.uChromatic.value = chromatic;
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height, false);
    this.composer?.setSize(this.width, this.height);
    this.bloomPass?.resolution.set(this.width, this.height);
  }

  render(): void {
    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  dispose(): void {
    this.bloomPass?.dispose();
    this.composer?.dispose();
    this.envRenderTarget?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
