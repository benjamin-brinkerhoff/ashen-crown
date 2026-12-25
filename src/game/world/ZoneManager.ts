import type { ZoneDefinition } from './ZoneDefinition';

export class ZoneManager {
  private readonly zones = new Map<string, ZoneDefinition>();
  private active: ZoneDefinition | null = null;

  register(zone: ZoneDefinition): void {
    this.zones.set(zone.id, zone);
  }

  load(id: string): ZoneDefinition {
    const next = this.zones.get(id);
    if (!next) {
      throw new Error(`Unknown zone id: ${id}`);
    }
    if (this.active && this.active !== next) {
      this.disposeActive();
    }
    this.active = next;
    return next;
  }

  getActive(): ZoneDefinition | null {
    return this.active;
  }

  disposeActive(): void {
    if (!this.active) return;
    this.active.onDispose?.();
    this.active = null;
  }
}
