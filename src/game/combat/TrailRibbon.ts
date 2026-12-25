import * as THREE from 'three';

/**
 * Tapering additive sword/lance energy ribbon trail sampled from hilt & tip sockets.
 */
export class TrailRibbon {
  public readonly mesh: THREE.Mesh;
  private readonly samples = 18;
  private readonly positions: Float32Array;
  private readonly colors: Float32Array;
  private readonly hiltHist: THREE.Vector3[] = [];
  private readonly tipHist: THREE.Vector3[] = [];
  private readonly primary = new THREE.Color('#ffcf6e');
  private readonly secondary = new THREE.Color('#ff7a2f');
  private readonly geo: THREE.BufferGeometry;
  private readonly mat: THREE.MeshBasicMaterial;
  private activeFade = 0;

  constructor(scene: THREE.Scene) {
    const vertCount = this.samples * 2;
    this.positions = new Float32Array(vertCount * 3);
    this.colors = new Float32Array(vertCount * 3);
    const indices: number[] = [];
    for (let i = 0; i < this.samples - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }

    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.geo.setIndex(indices);

    this.mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  setPalette(primaryHex: string, secondaryHex: string): void {
    this.primary.set(primaryHex);
    this.secondary.set(secondaryHex);
  }

  clear(): void {
    this.hiltHist.length = 0;
    this.tipHist.length = 0;
    this.activeFade = 0;
    this.mesh.visible = false;
  }

  update(dt: number, hiltSocket: THREE.Object3D, tipSocket: THREE.Object3D, emit: boolean): void {
    if (emit) {
      this.activeFade = 1;
      const hilt = new THREE.Vector3();
      const tip = new THREE.Vector3();
      hiltSocket.getWorldPosition(hilt);
      tipSocket.getWorldPosition(tip);
      this.hiltHist.unshift(hilt);
      this.tipHist.unshift(tip);
      if (this.hiltHist.length > this.samples) {
        this.hiltHist.pop();
        this.tipHist.pop();
      }
    } else {
      this.activeFade = Math.max(0, this.activeFade - dt * 5.2);
      if (this.hiltHist.length > 0 && this.activeFade < 0.85) {
        this.hiltHist.pop();
        this.tipHist.pop();
      }
    }

    if (this.hiltHist.length < 2 || this.activeFade <= 0.02) {
      this.mesh.visible = false;
      return;
    }

    this.mesh.visible = true;
    const count = this.hiltHist.length;
    const colTmp = new THREE.Color();

    for (let i = 0; i < this.samples; i++) {
      const srcIdx = Math.min(i, count - 1);
      const t = i / (this.samples - 1);
      const fade = (1 - t) * this.activeFade;
      const h = this.hiltHist[srcIdx];
      const tp = this.tipHist[srcIdx];
      const base = i * 6;
      this.positions[base] = h.x;
      this.positions[base + 1] = h.y;
      this.positions[base + 2] = h.z;
      this.positions[base + 3] = tp.x;
      this.positions[base + 4] = tp.y;
      this.positions[base + 5] = tp.z;

      colTmp.copy(this.secondary).multiplyScalar(fade * 0.45);
      this.colors[base] = colTmp.r;
      this.colors[base + 1] = colTmp.g;
      this.colors[base + 2] = colTmp.b;

      colTmp.copy(this.primary).multiplyScalar(fade * 1.15);
      this.colors[base + 3] = colTmp.r;
      this.colors[base + 4] = colTmp.g;
      this.colors[base + 5] = colTmp.b;
    }

    (this.geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
  }

  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
    this.mesh.removeFromParent();
  }
}
