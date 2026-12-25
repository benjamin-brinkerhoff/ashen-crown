import type * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

interface ModelManifest {
  version: number;
  models: Record<string, string>;
}

/**
 * Checks public/assets/models/manifest.json for optional external rigged glTF/GLB assets.
 * Returns null cleanly when absent so procedural articulated medieval rigs stay self-contained.
 */
export class ModelLoader {
  private readonly loader = new GLTFLoader();
  private manifestPromise: Promise<ModelManifest | null> | null = null;

  private loadManifest(): Promise<ModelManifest | null> {
    if (!this.manifestPromise) {
      this.manifestPromise = fetch('./assets/models/manifest.json')
        .then((res) => (res.ok ? (res.json() as Promise<ModelManifest>) : null))
        .catch(() => null);
    }
    return this.manifestPromise;
  }

  async loadOptionalGlb(key: string): Promise<THREE.Group | null> {
    const manifest = await this.loadManifest();
    const url = manifest?.models?.[key];
    if (!url) return null;
    try {
      const gltf = await this.loader.loadAsync(url);
      return gltf.scene;
    } catch {
      return null;
    }
  }
}
