import * as THREE from 'three';
import type { FlameWaveProjectile, ShockwaveRing } from './types';

interface SparkParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface ExpandingEffect {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  growSpeed: number;
  fadeStart: number;
  riseSpeed?: number;
}

export class VfxSystem {
  public readonly group = new THREE.Group();
  private readonly sparks: SparkParticle[] = [];
  private readonly expanding: ExpandingEffect[] = [];
  private readonly ringMeshes = new Map<number, THREE.Mesh>();
  private readonly waveMeshes = new Map<number, THREE.Mesh>();
  private readonly sparkGeo = new THREE.BoxGeometry(0.06, 0.06, 0.42);
  private readonly burstRingGeo = new THREE.RingGeometry(0.45, 0.78, 32);
  private readonly pillarGeo = new THREE.CylinderGeometry(0.4, 2.2, 16, 16, 1, true);
  private readonly grappleLine: THREE.Line;
  private grappleTimer = 0;

  constructor(scene: THREE.Scene) {
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const lineMat = new THREE.LineBasicMaterial({
      color: '#bfe8ff',
      transparent: true,
      opacity: 0.95,
    });
    this.grappleLine = new THREE.Line(lineGeo, lineMat);
    this.grappleLine.visible = false;
    this.group.add(this.grappleLine);
    scene.add(this.group);
  }

  spawnSparks(x: number, y: number, z: number, color: string, count = 14, speed = 11): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.sparkGeo, mat.clone());
      m.position.set(x, y, z);
      const dir = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        Math.random() * 1.4,
        (Math.random() - 0.5) * 2,
      ).normalize();
      const vel = dir.multiplyScalar(speed * (0.45 + Math.random() * 0.75));
      m.lookAt(x + vel.x, y + vel.y, z + vel.z);
      this.group.add(m);
      this.sparks.push({ mesh: m, vel, life: 0, maxLife: 0.28 + Math.random() * 0.24 });
    }
    mat.dispose();
  }

  spawnRingBurst(x: number, y: number, z: number, color: string, scaleSpeed = 16, vertical = false): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.burstRingGeo, mat);
    mesh.position.set(x, y, z);
    if (!vertical) mesh.rotation.x = -Math.PI / 2;
    this.group.add(mesh);
    this.expanding.push({ mesh, life: 0, maxLife: 0.42, growSpeed: scaleSpeed, fadeStart: 0.08 });
  }

  spawnLightPillar(x: number, y: number, z: number, color: string, maxLife = 0.72): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.pillarGeo, mat);
    mesh.position.set(x, y + 8, z);
    this.group.add(mesh);
    this.expanding.push({ mesh, life: 0, maxLife, growSpeed: 3.4, fadeStart: 0.12 });
  }

  spawnGrappleLine(from: THREE.Vector3, to: THREE.Vector3): void {
    const attr = this.grappleLine.geometry.getAttribute('position') as THREE.BufferAttribute;
    attr.setXYZ(0, from.x, from.y, from.z);
    attr.setXYZ(1, to.x, to.y, to.z);
    attr.needsUpdate = true;
    this.grappleLine.visible = true;
    this.grappleTimer = 0.34;
  }

  spawnHealMotes(x: number, y: number, z: number): void {
    this.spawnSparks(x, y, z, '#73f5b0', 14, 4.5);
    this.spawnRingBurst(x, y - 0.85, z, '#7cf7b8', 5.5, false);
  }

  syncShockwaves(shockwaves: readonly ShockwaveRing[]): void {
    const aliveIds = new Set<number>();
    for (const r of shockwaves) {
      aliveIds.add(r.id);
      let mesh = this.ringMeshes.get(r.id);
      if (!mesh) {
        const geo = new THREE.TorusGeometry(1, 0.09, 8, 48);
        const mat = new THREE.MeshBasicMaterial({
          color: r.color,
          transparent: true,
          opacity: 0.88,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.x = Math.PI / 2;
        this.group.add(mesh);
        this.ringMeshes.set(r.id, mesh);
      }
      mesh.position.set(r.x, r.y + 0.38, r.z);
      mesh.scale.set(r.radius, r.radius, 1.3);
    }
    for (const [id, mesh] of this.ringMeshes.entries()) {
      if (!aliveIds.has(id)) {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
        mesh.removeFromParent();
        this.ringMeshes.delete(id);
      }
    }
  }

  syncFlameWaves(waves: readonly FlameWaveProjectile[]): void {
    const aliveIds = new Set<number>();
    for (const w of waves) {
      aliveIds.add(w.id);
      let mesh = this.waveMeshes.get(w.id);
      if (!mesh) {
        const geo = new THREE.TorusGeometry(1.15, 0.16, 8, 20, Math.PI * 0.9);
        const mat = new THREE.MeshBasicMaterial({
          color: '#ff6e2a',
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        mesh = new THREE.Mesh(geo, mat);
        this.group.add(mesh);
        this.waveMeshes.set(w.id, mesh);
      }
      mesh.position.set(w.x, w.y, w.z);
      mesh.rotation.y = Math.atan2(w.dirX, w.dirZ);
      mesh.rotation.z = Math.PI * 0.05;
    }
    for (const [id, mesh] of this.waveMeshes.entries()) {
      if (!aliveIds.has(id)) {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
        mesh.removeFromParent();
        this.waveMeshes.delete(id);
      }
    }
  }

  update(dt: number): void {
    if (this.grappleTimer > 0) {
      this.grappleTimer -= dt;
      if (this.grappleTimer <= 0) this.grappleLine.visible = false;
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        (s.mesh.material as THREE.Material).dispose();
        s.mesh.removeFromParent();
        this.sparks.splice(i, 1);
        continue;
      }
      s.vel.y -= 18 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      const t = s.life / s.maxLife;
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - t;
    }

    for (let i = this.expanding.length - 1; i >= 0; i--) {
      const e = this.expanding[i];
      e.life += dt;
      if (e.life >= e.maxLife) {
        (e.mesh.material as THREE.Material).dispose();
        e.mesh.removeFromParent();
        this.expanding.splice(i, 1);
        continue;
      }
      const scale = 1 + e.life * e.growSpeed;
      e.mesh.scale.setScalar(scale);
      if (e.riseSpeed) e.mesh.position.y += e.riseSpeed * dt;
      const t = Math.max(0, (e.life - e.fadeStart) / Math.max(0.01, e.maxLife - e.fadeStart));
      (e.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - t);
    }
  }

  clear(): void {
    for (const s of this.sparks) {
      (s.mesh.material as THREE.Material).dispose();
      s.mesh.removeFromParent();
    }
    this.sparks.length = 0;
    for (const e of this.expanding) {
      (e.mesh.material as THREE.Material).dispose();
      e.mesh.removeFromParent();
    }
    this.expanding.length = 0;
    this.syncShockwaves([]);
    this.syncFlameWaves([]);
    this.grappleLine.visible = false;
  }

  dispose(): void {
    this.clear();
    this.sparkGeo.dispose();
    this.burstRingGeo.dispose();
    this.pillarGeo.dispose();
    this.grappleLine.geometry.dispose();
    (this.grappleLine.material as THREE.Material).dispose();
    this.group.removeFromParent();
  }
}
