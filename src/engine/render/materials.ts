import * as THREE from 'three';
import type { PbrTextureSet } from './textures';

export interface StylizedArmorOptions {
  color: string;
  textures: PbrTextureSet;
  metalness?: number;
  roughness?: number;
  emissive?: string;
  emissiveIntensity?: number;
  rimColor?: string;
  rimWarmColor?: string;
  rimStrength?: number;
  side?: THREE.Side;
}

/**
 * Adds a WuWa-inspired stylized Fresnel dual-temperature rim light
 * (cool moonlight top/edge + subtle warm ember bounce from below)
 * onto a PBR MeshStandardMaterial so armor silhouettes pop dramatically.
 */
export function applyStylizedRimShader(
  material: THREE.MeshStandardMaterial,
  rimColorHex = '#9ec8ff',
  rimWarmHex = '#ff9248',
  rimStrength = 0.65,
): void {
  const rimCool = new THREE.Color(rimColorHex);
  const rimWarm = new THREE.Color(rimWarmHex);

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimCool = { value: rimCool };
    shader.uniforms.uRimWarm = { value: rimWarm };
    shader.uniforms.uRimStrength = { value: rimStrength };

    shader.fragmentShader =
      `
      uniform vec3 uRimCool;
      uniform vec3 uRimWarm;
      uniform float uRimStrength;
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <tonemapping_fragment>',
      `
      {
        vec3 nView = normalize(vNormal);
        vec3 vDir = normalize(vViewPosition);
        float fresnel = pow(1.0 - max(dot(nView, vDir), 0.0), 2.2);
        float celBand = smoothstep(0.22, 0.56, fresnel);
        float upMix = smoothstep(-0.35, 0.55, nView.y);
        vec3 rimCol = mix(uRimWarm * 0.72, uRimCool, upMix);
        gl_FragColor.rgb += rimCol * celBand * uRimStrength;
      }
      #include <tonemapping_fragment>
      `,
    );
  };
  material.customProgramCacheKey = () =>
    `ashen-rim-${rimColorHex}-${rimWarmHex}-${rimStrength.toFixed(2)}`;
}

export function createStylizedArmorMaterial(
  opts: StylizedArmorOptions,
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(opts.color),
    map: opts.textures.map,
    normalMap: opts.textures.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: opts.textures.roughnessMap,
    metalness: opts.metalness ?? 0.82,
    roughness: opts.roughness ?? 0.34,
    emissive: new THREE.Color(opts.emissive ?? '#000000'),
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    side: opts.side ?? THREE.FrontSide,
  });
  applyStylizedRimShader(
    mat,
    opts.rimColor ?? '#a4ccff',
    opts.rimWarmColor ?? '#ff8b3d',
    opts.rimStrength ?? 0.62,
  );
  return mat;
}

export function createStoneMaterial(
  textures: PbrTextureSet,
  tint = '#ffffff',
  roughness = 0.85,
  normalStrength = 1.15,
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(tint),
    map: textures.map,
    normalMap: textures.normalMap,
    normalScale: new THREE.Vector2(normalStrength, normalStrength),
    roughnessMap: textures.roughnessMap,
    metalness: 0.08,
    roughness,
  });
  applyStylizedRimShader(mat, '#6b94cc', '#d4743b', 0.16);
  return mat;
}

export function createEmissiveGlowMaterial(
  color: string,
  intensity = 1.8,
  opacity = 1.0,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    emissive: new THREE.Color(color),
    emissiveIntensity: intensity,
    roughness: 0.2,
    metalness: 0.1,
    transparent: opacity < 1,
    opacity,
  });
}
