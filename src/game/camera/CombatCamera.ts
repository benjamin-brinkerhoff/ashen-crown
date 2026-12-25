import * as THREE from 'three';

export class CombatCamera {
  public yaw = 0;
  public pitch = 0.28;
  private shakeIntensity = 0;
  private fovKick = 0;
  private currentPos = new THREE.Vector3(0, 5.2, 17);
  private currentLook = new THREE.Vector3(0, 1.8, 0);

  reset(playerX: number, playerZ: number, bossX: number, bossZ: number): void {
    const angle = Math.atan2(playerX - bossX, playerZ - bossZ);
    this.yaw = angle;
    this.pitch = 0.26;
    this.shakeIntensity = 0;
    this.fovKick = 0;
  }

  addOrbitDelta(deltaYaw: number, deltaPitch: number): void {
    this.yaw -= deltaYaw;
    this.pitch = Math.max(0.08, Math.min(0.88, this.pitch + deltaPitch));
  }

  addShake(amount: number): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, Math.min(1.1, amount));
  }

  addFovKick(amount: number): void {
    this.fovKick = Math.max(this.fovKick, amount);
  }

  snapTitleCamera(camera: THREE.PerspectiveCamera, isVillage = true): void {
    const pos = isVillage
      ? new THREE.Vector3(0, 1.95, 16.4)
      : new THREE.Vector3(0, 3.0, 13.8);
    const look = isVillage
      ? new THREE.Vector3(0, 1.6, 8.8)
      : new THREE.Vector3(0, 2.35, -3.5);
    camera.position.copy(pos);
    camera.lookAt(look);
    camera.fov = 54;
    camera.updateProjectionMatrix();
  }

  updateTitleCamera(camera: THREE.PerspectiveCamera, elapsed: number, isVillage = true): void {
    const sway = Math.sin(elapsed * 0.2) * 0.3;
    const targetPos = isVillage
      ? new THREE.Vector3(Math.sin(sway) * 2.2, 1.95 + Math.sin(elapsed * 0.38) * 0.12, 16.4)
      : new THREE.Vector3(Math.sin(sway) * 7.8, 3.0 + Math.sin(elapsed * 0.4) * 0.2, 13.8);
    const targetLook = isVillage
      ? new THREE.Vector3(0, 1.6, 8.8)
      : new THREE.Vector3(0, 2.35, -3.5);
    camera.position.lerp(targetPos, 0.08);
    camera.lookAt(targetLook);
    camera.fov = THREE.MathUtils.lerp(camera.fov, 54, 0.08);
    camera.updateProjectionMatrix();
  }

  updateCombat(
    dt: number,
    camera: THREE.PerspectiveCamera,
    playerX: number,
    playerY: number,
    playerZ: number,
    bossX: number,
    bossY: number,
    bossZ: number,
    lockOn: boolean,
    isBurst: boolean,
    arenaRadius: number,
    slowMo: boolean,
  ): void {
    if (lockOn) {
      const targetYaw = Math.atan2(playerX - bossX, playerZ - bossZ);
      let diff = ((targetYaw - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      this.yaw += diff * Math.min(1, dt * 4.2);
    }

    // Wider framing on narrow/4:3 iPads vs ultra-wide iPhones
    const aspect = camera.aspect || 16 / 9;
    const baseFov = aspect < 1.55 ? 64 : 56;
    const targetFov = baseFov + this.fovKick + (isBurst ? 11 : 0) + (slowMo ? -5 : 0);
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 7));
    camera.updateProjectionMatrix();
    this.fovKick = Math.max(0, this.fovKick - dt * 18);

    const dist = isBurst ? 6.8 : 9.4;
    const desiredPos = new THREE.Vector3(
      playerX + Math.sin(this.yaw) * dist * Math.cos(this.pitch),
      playerY + 2.3 + Math.sin(this.pitch) * dist * 0.72 + (isBurst ? 0.9 : 0),
      playerZ + Math.cos(this.yaw) * dist * Math.cos(this.pitch),
    );

    // Clamp inside outer courtyard walls
    const r = Math.hypot(desiredPos.x, desiredPos.z);
    if (r > arenaRadius - 1.2) {
      const s = (arenaRadius - 1.2) / r;
      desiredPos.x *= s;
      desiredPos.z *= s;
    }

    const focusX = lockOn ? playerX * 0.65 + bossX * 0.35 : playerX;
    const focusY = lockOn ? playerY * 0.55 + (bossY + 1.8) * 0.45 : playerY + 1.7;
    const focusZ = lockOn ? playerZ * 0.65 + bossZ * 0.35 : playerZ;
    const desiredLook = new THREE.Vector3(focusX, focusY, focusZ);

    const smooth = Math.min(1, dt * 9.5);
    this.currentPos.lerp(desiredPos, smooth);
    this.currentLook.lerp(desiredLook, smooth);

    camera.position.copy(this.currentPos);
    if (this.shakeIntensity > 0.01) {
      camera.position.x += (Math.random() - 0.5) * this.shakeIntensity * 0.55;
      camera.position.y += (Math.random() - 0.5) * this.shakeIntensity * 0.45;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 3.8);
    }
    camera.lookAt(this.currentLook);
  }
}
