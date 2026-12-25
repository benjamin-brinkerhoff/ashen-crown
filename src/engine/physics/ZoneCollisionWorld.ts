export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface WalkableSurface {
  readonly surfaceId: string;
  heightAt(x: number, z: number): number | null;
}

export interface WallCylinder {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly minY: number;
  readonly maxY: number;
}

export interface WallBox {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly halfW: number;
  readonly halfD: number;
  readonly minY: number;
  readonly maxY: number;
}

export class ZoneCollisionWorld {
  constructor(
    private readonly surfaces: readonly WalkableSurface[],
    private readonly walls: readonly WallCylinder[],
    public readonly arenaRadius: number,
    private readonly wallBoxes: readonly WallBox[] = [],
  ) {}

  /**
   * Returns the highest walkable surface beneath or within stepUpAllowance of y,
   * preventing entities from snapping upward onto overhead bridges or balconies.
   */
  sampleGround(
    x: number,
    y: number,
    z: number,
    stepUpAllowance = 0.65,
  ): { y: number; surfaceId: string } {
    const maxCandidate = y + stepUpAllowance;
    let bestY = -Infinity;
    let bestId = 'void';

    for (const surface of this.surfaces) {
      const h = surface.heightAt(x, z);
      if (h !== null && h <= maxCandidate && h > bestY) {
        bestY = h;
        bestId = surface.surfaceId;
      }
    }

    if (bestY === -Infinity) {
      return { y: 0, surfaceId: 'default' };
    }
    return { y: bestY, surfaceId: bestId };
  }

  clampToArena(
    x: number,
    y: number,
    z: number,
    entityRadius: number,
  ): { x: number; z: number } {
    let cx = x;
    let cz = z;

    for (const wall of this.walls) {
      if (y < wall.minY - 0.1 || y > wall.maxY) continue;
      const dx = cx - wall.x;
      const dz = cz - wall.z;
      const minDist = wall.radius + entityRadius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq);
        if (dist > 1e-4) {
          const push = minDist / dist;
          cx = wall.x + dx * push;
          cz = wall.z + dz * push;
        } else {
          cx = wall.x + minDist;
        }
      }
    }

    for (const box of this.wallBoxes) {
      if (y < box.minY - 0.1 || y > box.maxY) continue;
      const hw = box.halfW + entityRadius;
      const hd = box.halfD + entityRadius;
      const dx = cx - box.x;
      const dz = cz - box.z;
      if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
        const penX = hw - Math.abs(dx);
        const penZ = hd - Math.abs(dz);
        if (penX < penZ) {
          cx = box.x + (dx >= 0 ? hw : -hw);
        } else {
          cz = box.z + (dz >= 0 ? hd : -hd);
        }
      }
    }

    const maxR = Math.max(0.5, this.arenaRadius - entityRadius);
    const rSq = cx * cx + cz * cz;
    if (rSq > maxR * maxR) {
      const r = Math.sqrt(rSq);
      cx = (cx / r) * maxR;
      cz = (cz / r) * maxR;
    }

    return { x: cx, z: cz };
  }

  /**
   * Checks whether the segment a->b intersects any cylindrical wall collider.
   */
  raycastLine(a: Vec3, b: Vec3): boolean {
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const lenSq = abx * abx + abz * abz;

    for (const wall of this.walls) {
      let t = 0;
      if (lenSq > 1e-6) {
        t = ((wall.x - a.x) * abx + (wall.z - a.z) * abz) / lenSq;
        t = Math.max(0, Math.min(1, t));
      }
      const py = a.y + (b.y - a.y) * t;
      if (py < wall.minY || py > wall.maxY) continue;
      const px = a.x + abx * t;
      const pz = a.z + abz * t;
      const distSq = (px - wall.x) ** 2 + (pz - wall.z) ** 2;
      if (distSq <= wall.radius * wall.radius) {
        return true;
      }
    }
    return false;
  }
}
