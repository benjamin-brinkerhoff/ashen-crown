import type { CombatInput } from '../../game/combat/types';
import type { KnightId } from '../../game/data/knights';

/**
 * Unified input layer combining Desktop Keyboard/Mouse, Mobile Touch Joystick/Buttons,
 * drag-to-orbit camera, and standard Gamepad API.
 */
export class InputManager {
  private readonly keys = new Set<string>();
  private queuedAttack = false;
  private queuedHeavy = false;
  private queuedJump = false;
  private queuedDodge = false;
  private queuedSkill = false;
  private queuedBurst = false;
  private queuedGrapple = false;
  private queuedHeal = false;
  private queuedLockToggle = false;
  private queuedInteract = false;
  private queuedPause = false;
  private queuedSwap: KnightId | null = null;
  private touchMoveX = 0;
  private touchMoveZ = 0;
  private touchSprint = false;
  private orbitDeltaX = 0;
  private orbitDeltaY = 0;
  private dragging = false;
  private dragPointerId: number | null = null;
  private lastDragX = 0;
  private lastDragY = 0;
  private prevGpButtons: boolean[] = [];

  private readonly onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'Tab' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }
    if (e.repeat) return;
    this.keys.add(code);
    if (code === 'Space') this.queuedJump = true;
    else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyC') this.queuedDodge = true;
    else if (code === 'KeyJ') this.queuedAttack = true;
    else if (code === 'KeyK') this.queuedHeavy = true;
    else if (code === 'KeyE') this.queuedSkill = true;
    else if (code === 'KeyQ') this.queuedBurst = true;
    else if (code === 'KeyR') this.queuedGrapple = true;
    else if (code === 'KeyH') this.queuedHeal = true;
    else if (code === 'Digit1') this.queuedSwap = 'alden';
    else if (code === 'Digit2') this.queuedSwap = 'vesper';
    else if (code === 'Digit3') this.queuedSwap = 'isolde';
    else if (code === 'Tab') this.queuedLockToggle = true;
    else if (code === 'KeyF') this.queuedInteract = true;
    else if (code === 'Escape') {
      const armory = document.getElementById('armory-dialog') as HTMLDialogElement | null;
      if (!armory?.open) this.queuedPause = true;
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private readonly onPointerDown = (e: PointerEvent) => {
    const target = e.target as HTMLElement | null;
    if (target && target.closest('.ui-interactive')) return;
    if (e.pointerType === 'mouse') {
      if (e.button === 0) {
        this.queuedAttack = true;
        this.dragging = true;
        this.dragPointerId = e.pointerId;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
      } else if (e.button === 2) {
        this.queuedHeavy = true;
      }
    } else if (this.dragPointerId === null) {
      this.dragging = true;
      this.dragPointerId = e.pointerId;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    }
  };

  private readonly onPointerMove = (e: PointerEvent) => {
    if (!this.dragging || e.pointerId !== this.dragPointerId) return;
    this.orbitDeltaX += (e.clientX - this.lastDragX) * 0.006;
    this.orbitDeltaY += (e.clientY - this.lastDragY) * 0.004;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
  };

  private readonly onPointerUp = (e: PointerEvent) => {
    if (e.pointerId !== this.dragPointerId) return;
    this.dragging = false;
    this.dragPointerId = null;
  };

  private readonly onBlur = () => {
    this.keys.clear();
    this.dragging = false;
    this.dragPointerId = null;
    this.touchMoveX = 0;
    this.touchMoveZ = 0;
    this.touchSprint = false;
  };

  private readonly onContextMenu = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    if (target && !target.closest('.ui-interactive')) e.preventDefault();
  };

  constructor() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('contextmenu', this.onContextMenu);
  }

  setTouchMove(x: number, z: number, sprint: boolean): void {
    this.touchMoveX = x;
    this.touchMoveZ = z;
    this.touchSprint = sprint;
  }

  triggerAction(
    action: 'attack' | 'heavy' | 'jump' | 'dodge' | 'skill' | 'burst' | 'grapple' | 'heal' | 'lock' | 'pause' | 'interact',
  ): void {
    if (action === 'attack') this.queuedAttack = true;
    else if (action === 'heavy') this.queuedHeavy = true;
    else if (action === 'jump') this.queuedJump = true;
    else if (action === 'dodge') this.queuedDodge = true;
    else if (action === 'skill') this.queuedSkill = true;
    else if (action === 'burst') this.queuedBurst = true;
    else if (action === 'grapple') this.queuedGrapple = true;
    else if (action === 'heal') this.queuedHeal = true;
    else if (action === 'lock') this.queuedLockToggle = true;
    else if (action === 'pause') this.queuedPause = true;
    else if (action === 'interact') this.queuedInteract = true;
  }

  triggerSwap(id: KnightId): void {
    this.queuedSwap = id;
  }

  consumeOrbitDelta(): { dx: number; dy: number } {
    const out = { dx: this.orbitDeltaX, dy: this.orbitDeltaY };
    this.orbitDeltaX = 0;
    this.orbitDeltaY = 0;
    return out;
  }

  consumeInteract(): boolean {
    const v = this.queuedInteract;
    this.queuedInteract = false;
    return v;
  }

  consumeLockToggle(): boolean {
    const v = this.queuedLockToggle;
    this.queuedLockToggle = false;
    return v;
  }

  consumePause(): boolean {
    const v = this.queuedPause;
    this.queuedPause = false;
    return v;
  }

  consumeCombatInput(cameraYaw: number): CombatInput {
    let rawX = this.touchMoveX;
    let rawZ = this.touchMoveZ;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) rawX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) rawX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) rawZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) rawZ += 1;

    let sprintHeld = this.touchSprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    // Standard Gamepad polling
    const gp = navigator.getGamepads?.()?.[0];
    if (gp) {
      if (Math.abs(gp.axes[0]) > 0.18) rawX += gp.axes[0];
      if (Math.abs(gp.axes[1]) > 0.18) rawZ += gp.axes[1];
      if (Math.abs(gp.axes[2] ?? 0) > 0.18) this.orbitDeltaX += gp.axes[2] * 0.04;
      if (Math.abs(gp.axes[3] ?? 0) > 0.18) this.orbitDeltaY += gp.axes[3] * 0.025;

      const pressed = (idx: number) => !!gp.buttons[idx]?.pressed && !this.prevGpButtons[idx];
      if (pressed(0)) this.queuedJump = true; // A / Cross
      if (pressed(1)) this.queuedDodge = true; // B / Circle
      if (pressed(2)) this.queuedAttack = true; // X / Square
      if (pressed(3)) this.queuedHeavy = true; // Y / Triangle
      if (pressed(5)) this.queuedSkill = true; // RB
      if (pressed(4)) this.queuedBurst = true; // LB
      if (pressed(7)) this.queuedGrapple = true; // RT
      if (pressed(12)) this.queuedHeal = true; // D-Pad Up
      if (pressed(14)) this.queuedSwap = 'alden';
      if (pressed(15)) this.queuedSwap = 'isolde';
      if (pressed(11)) this.queuedLockToggle = true; // R3
      this.prevGpButtons = gp.buttons.map((b) => b.pressed);
    }

    // Rotate movement input into world XZ based on camera yaw
    const sinY = Math.sin(cameraYaw);
    const cosY = Math.cos(cameraYaw);
    const mag = Math.hypot(rawX, rawZ);
    let moveX = 0;
    let moveZ = 0;
    if (mag > 0.05) {
      const nx = rawX / Math.max(1, mag);
      const nz = rawZ / Math.max(1, mag);
      moveX = nx * cosY + nz * sinY;
      moveZ = -nx * sinY + nz * cosY;
    }

    const input: CombatInput = {
      moveX,
      moveZ,
      sprintHeld,
      attackPressed: this.queuedAttack,
      heavyPressed: this.queuedHeavy,
      jumpPressed: this.queuedJump,
      dodgePressed: this.queuedDodge,
      skillPressed: this.queuedSkill,
      burstPressed: this.queuedBurst,
      grapplePressed: this.queuedGrapple,
      healPressed: this.queuedHeal,
      swapKnightId: this.queuedSwap,
    };

    this.queuedAttack = false;
    this.queuedHeavy = false;
    this.queuedJump = false;
    this.queuedDodge = false;
    this.queuedSkill = false;
    this.queuedBurst = false;
    this.queuedGrapple = false;
    this.queuedHeal = false;
    this.queuedSwap = null;
    return input;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('contextmenu', this.onContextMenu);
  }
}
