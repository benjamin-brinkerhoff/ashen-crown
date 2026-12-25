import * as THREE from 'three';

interface ClothNode {
  pos: THREE.Vector3;
  prev: THREE.Vector3;
}

/**
 * Lightweight pinned Verlet cloth grid for knight capes & boss banners.
 * Reacts smoothly to sprint momentum, dashes, jumps, and cathedral wind gusts.
 */
export interface VerletClothOptions {
  map?: THREE.Texture;
  alphaMap?: THREE.Texture;
  alphaTest?: number;
  roughness?: number;
  metalness?: number;
  emissive?: string;
  emissiveIntensity?: number;
  flareBottom?: number;
}

export class VerletCloth {
  public readonly mesh: THREE.Mesh;
  private readonly cols: number;
  private readonly rows: number;
  private readonly width: number;
  private readonly segLen: number;
  private readonly flareBottom: number;
  private readonly nodes: ClothNode[] = [];
  private readonly geo: THREE.PlaneGeometry;
  private readonly mat: THREE.MeshStandardMaterial;

  constructor(
    width: number,
    height: number,
    cols: number,
    rows: number,
    color: string,
    emissiveOrOpts: string | VerletClothOptions = '#000000',
  ) {
    const opts: VerletClothOptions =
      typeof emissiveOrOpts === 'string'
        ? { emissive: emissiveOrOpts }
        : emissiveOrOpts;

    this.cols = cols;
    this.rows = rows;
    this.width = width;
    this.segLen = height / (rows - 1);
    this.flareBottom = opts.flareBottom ?? 0.42;

    this.geo = new THREE.PlaneGeometry(width, height, cols - 1, rows - 1);
    this.mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      map: opts.map,
      alphaMap: opts.alphaMap,
      alphaTest: opts.alphaTest ?? (opts.alphaMap ? 0.35 : 0),
      emissive: new THREE.Color(opts.emissive ?? '#000000'),
      emissiveIntensity: opts.emissiveIntensity ?? 0.14,
      roughness: opts.roughness ?? 0.84,
      metalness: opts.metalness ?? 0.1,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.castShadow = true;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const u = cols > 1 ? c / (cols - 1) - 0.5 : 0;
        const p = new THREE.Vector3(u * width, -r * this.segLen, -r * 0.08);
        this.nodes.push({ pos: p.clone(), prev: p.clone() });
      }
    }
  }

  reset(anchorPos: THREE.Vector3, backDir: THREE.Vector3): void {
    const right = new THREE.Vector3(-backDir.z, 0, backDir.x).normalize();
    for (let r = 0; r < this.rows; r++) {
      const flare = 1 + (r / this.rows) * this.flareBottom;
      for (let c = 0; c < this.cols; c++) {
        const u = this.cols > 1 ? c / (this.cols - 1) - 0.5 : 0;
        const idx = r * this.cols + c;
        const p = this.nodes[idx].pos;
        p.copy(anchorPos)
          .addScaledVector(right, u * this.width * flare)
          .addScaledVector(backDir, r * this.segLen * 0.38);
        p.y -= r * this.segLen;
        this.nodes[idx].prev.copy(p);
      }
    }
  }

  update(
    dt: number,
    anchorPos: THREE.Vector3,
    backDir: THREE.Vector3,
    windVec: THREE.Vector3,
  ): void {
    const safeDt = Math.min(0.033, Math.max(0.001, dt));
    const right = new THREE.Vector3(-backDir.z, 0, backDir.x).normalize();
    const damping = 0.92;
    const gravY = -12.5 * safeDt * safeDt;

    for (let r = 0; r < this.rows; r++) {
      const flare = 1 + (r / this.rows) * this.flareBottom;
      for (let c = 0; c < this.cols; c++) {
        const idx = r * this.cols + c;
        const node = this.nodes[idx];
        if (r === 0) {
          const u = this.cols > 1 ? c / (this.cols - 1) - 0.5 : 0;
          node.pos
            .copy(anchorPos)
            .addScaledVector(right, u * this.width * flare);
          node.prev.copy(node.pos);
        } else {
          const vx = (node.pos.x - node.prev.x) * damping;
          const vy = (node.pos.y - node.prev.y) * damping;
          const vz = (node.pos.z - node.prev.z) * damping;
          node.prev.copy(node.pos);
          node.pos.x += vx + (windVec.x + backDir.x * 1.4) * safeDt * safeDt;
          node.pos.y += vy + gravY + windVec.y * safeDt * safeDt;
          node.pos.z += vz + (windVec.z + backDir.z * 1.4) * safeDt * safeDt;
        }
      }
    }

    // Distance constraints (3 solver iterations keep cape crisp and stable)
    const diff = new THREE.Vector3();
    for (let iter = 0; iter < 3; iter++) {
      for (let r = 0; r < this.rows - 1; r++) {
        for (let c = 0; c < this.cols; c++) {
          const a = this.nodes[r * this.cols + c];
          const b = this.nodes[(r + 1) * this.cols + c];
          diff.subVectors(b.pos, a.pos);
          const dist = diff.length();
          if (dist > 1e-4) {
            const err = (dist - this.segLen) / dist;
            if (r === 0) {
              b.pos.addScaledVector(diff, -err);
            } else {
              a.pos.addScaledVector(diff, err * 0.45);
              b.pos.addScaledVector(diff, -err * 0.55);
            }
          }
        }
      }
      // Keep cape above courtyard floor
      for (let i = 0; i < this.nodes.length; i++) {
        if (this.nodes[i].pos.y < 0.08) this.nodes[i].pos.y = 0.08;
      }
    }

    const attr = this.geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < this.nodes.length; i++) {
      const p = this.nodes[i].pos;
      attr.setXYZ(i, p.x, p.y, p.z);
    }
    attr.needsUpdate = true;
    this.geo.computeVertexNormals();
  }

  setRgbaTexture(tex: THREE.Texture): void {
    this.mat.map = tex;
    this.mat.alphaMap = null;
    this.mat.alphaTest = 0.42;
    this.mat.color.set('#ffffff');
    this.mat.needsUpdate = true;
  }

  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
    this.mesh.removeFromParent();
  }
}
