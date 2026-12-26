import { GameEngine, type GameMode } from '../game/GameEngine';
import type { SimulationSnapshot } from '../game/combat/types';
import {
  getAffinityDamageMultiplier,
  getAffinityMissChance,
  getAffinityRank,
} from '../game/data/affinity';
import { HEALING_ARTIFACTS, getArtifactById } from '../game/data/healing';
import { KNIGHT_ROSTER, type KnightId } from '../game/data/knights';
import { PLAYABLE_WEAPONS, getWeaponById } from '../game/data/weapons';
import type { QualityPreset, SaveState } from '../game/storage/saveStore';
import { buildAppMarkup } from './templates';

export class HudController {
  private readonly root: HTMLElement;
  private engine: GameEngine | null = null;
  private lastMode: GameMode = 'title';
  private saveSnapshot: SaveState | null = null;
  private armoryReturnDialog: HTMLDialogElement | null = null;
  private lastZoneId = '';
  private bannerTimer = 0;

  constructor(container: HTMLElement) {
    this.root = container;
    this.root.innerHTML = buildAppMarkup();
    this.bindControls();
  }

  attach(engine: GameEngine): void {
    this.engine = engine;
    this.syncSaveUi(engine.getSaveState());
  }

  private q<T extends HTMLElement>(selector: string): T {
    return this.root.querySelector(selector) as T;
  }

  private bindControls(): void {
    this.q('#btn-play').addEventListener('click', () => this.engine?.startDuel());
    this.q('#btn-title-armory').addEventListener('click', () => this.openArmory());
    this.q('#btn-pause-armory').addEventListener('click', () => {
      const pause = this.q<HTMLDialogElement>('#pause-dialog');
      pause.close();
      this.openArmory(pause);
    });
    this.q('#btn-outcome-armory').addEventListener('click', () => this.openArmory());
    this.q('#btn-close-armory').addEventListener('click', () => this.closeArmory());
    this.q('#btn-armory-done').addEventListener('click', () => this.closeArmory());

    this.q('#btn-pause').addEventListener('click', () => this.engine?.togglePause());
    this.q('#btn-close-pause').addEventListener('click', () => this.engine?.togglePause());
    this.q('#btn-resume').addEventListener('click', () => this.engine?.togglePause());
    this.q('#btn-travel-village').addEventListener('click', () => {
      this.q<HTMLDialogElement>('#pause-dialog').close();
      this.engine?.loadZone('oakhaven_village');
    });
    this.q('#btn-travel-cathedral').addEventListener('click', () => {
      this.q<HTMLDialogElement>('#pause-dialog').close();
      this.engine?.loadZone('cathedral_courtyard');
    });
    this.q('#btn-outcome-village').addEventListener('click', () => {
      this.engine?.loadZone('oakhaven_village');
    });
    this.q('#interact-prompt').addEventListener('click', () => {
      this.engine?.sound.unlock();
      this.engine?.triggerInteractOrPortal();
    });
    this.q('#btn-restart').addEventListener('click', () => {
      this.q<HTMLDialogElement>('#pause-dialog').close();
      this.engine?.startDuel();
    });
    this.q('#btn-title').addEventListener('click', () => {
      this.q<HTMLDialogElement>('#pause-dialog').close();
      this.engine?.returnToTitle();
    });
    this.q('#btn-rematch').addEventListener('click', () => this.engine?.startDuel());
    this.q('#btn-outcome-title').addEventListener('click', () => this.engine?.returnToTitle());

    this.q('#btn-mute').addEventListener('click', () => {
      if (!this.engine) return;
      this.engine.sound.unlock();
      this.engine.setMuted(!this.engine.getSaveState().muted);
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-quality]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = btn.dataset.quality as QualityPreset;
        this.engine?.setQuality(preset);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-touch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const raw = btn.dataset.touch;
        const val = raw === 'true' ? true : raw === 'false' ? false : 'auto';
        this.engine?.setShowTouchControls(val);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-swap]').forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        this.engine?.sound.unlock();
        this.engine?.input.triggerSwap(btn.dataset.swap as KnightId);
      });
    });

    this.q('#btn-heal').addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.engine?.sound.unlock();
      this.engine?.input.triggerAction('heal');
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        this.engine?.sound.unlock();
        const act = btn.dataset.act as
          | 'attack'
          | 'heavy'
          | 'jump'
          | 'dodge'
          | 'skill'
          | 'burst'
          | 'grapple'
          | 'lock';
        this.engine?.input.triggerAction(act);
      });
    });

    this.bindVirtualJoystick();

    // Sync Esc close of native dialogs cleanly
    this.q<HTMLDialogElement>('#pause-dialog').addEventListener('cancel', (e) => {
      e.preventDefault();
      this.engine?.togglePause();
    });
    this.q<HTMLDialogElement>('#armory-dialog').addEventListener('cancel', (e) => {
      e.preventDefault();
      this.closeArmory();
    });
  }

  private bindVirtualJoystick(): void {
    const base = this.q('#joystick-base');
    const knob = this.q('#joystick-knob');
    let activePointer: number | null = null;
    const maxDist = 42;

    const updateStick = (clientX: number, clientY: number) => {
      const rect = base.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxDist) {
        dx = (dx / dist) * maxDist;
        dy = (dy / dist) * maxDist;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.engine?.input.setTouchMove(dx / maxDist, dy / maxDist, dist > maxDist * 0.85);
    };

    base.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.engine?.sound.unlock();
      activePointer = e.pointerId;
      base.setPointerCapture(e.pointerId);
      updateStick(e.clientX, e.clientY);
    });
    base.addEventListener('pointermove', (e) => {
      if (e.pointerId !== activePointer) return;
      updateStick(e.clientX, e.clientY);
    });
    const endStick = (e: PointerEvent) => {
      if (e.pointerId !== activePointer) return;
      activePointer = null;
      knob.style.transform = 'translate(0px, 0px)';
      this.engine?.input.setTouchMove(0, 0, false);
    };
    base.addEventListener('pointerup', endStick);
    base.addEventListener('pointercancel', endStick);
  }

  openArmoryPublic(): void { this.openArmory(); }

  private openArmory(returnTo?: HTMLDialogElement): void {
    this.armoryReturnDialog = returnTo ?? null;
    this.renderArmoryBody();
    this.q<HTMLDialogElement>('#armory-dialog').showModal();
  }

  private closeArmory(): void {
    this.q<HTMLDialogElement>('#armory-dialog').close();
    if (this.armoryReturnDialog && this.lastMode === 'paused') {
      this.armoryReturnDialog.showModal();
    } else if (this.lastMode === 'paused') {
      this.engine?.togglePause();
    }
    this.armoryReturnDialog = null;
  }

  private renderArmoryBody(): void {
    const save = this.saveSnapshot;
    if (!save) return;
    const body = this.q('#armory-body');

    const knightCards = KNIGHT_ROSTER.map((k) => {
      const equippedId = save.loadout[k.id];
      const weaponButtons = PLAYABLE_WEAPONS.map((w) => {
        const aff = save.affinities[k.id][w.family];
        const rank = getAffinityRank(aff.level);
        const dmgPct = Math.round(getAffinityDamageMultiplier(aff.level) * 100);
        const missPct = Math.round(getAffinityMissChance(aff.level) * 100);
        const active = w.id === equippedId;
        return `
          <button class="armory-weapon-btn ${active ? 'selected' : ''}" aria-pressed="${active}" data-equip-knight="${k.id}" data-equip-weapon="${w.id}">
            <div class="aw-top">
              <strong>${w.name}</strong>
              <span class="aw-rank">${rank} · Lv.${aff.level}</span>
            </div>
            <div class="aw-bar"><div class="aw-bar-fill" style="width:${aff.level}%"></div></div>
            <div class="aw-meta">DMG ${dmgPct}% · Glance ${missPct}% · XP ${Math.round(aff.xp)}/100</div>
          </button>
        `;
      }).join('');

      return `
        <div class="armory-knight-block">
          <div class="ak-head">
            <span class="ak-name" style="color:${k.accentColor}">${k.name}</span>
            <span class="ak-title">${k.title}</span>
          </div>
          <div class="armory-weapon-grid">${weaponButtons}</div>
        </div>
      `;
    }).join('');

    const artifactCards = HEALING_ARTIFACTS.map((art) => {
      const selected = save.equippedArtifact === art.id;
      return `
        <button class="artifact-card ${selected ? 'selected' : ''}" aria-pressed="${selected}" data-artifact="${art.id}">
          <strong style="color:${art.accentColor}">${art.name}</strong>
          <span>${art.description}</span>
        </button>
      `;
    }).join('');

    body.innerHTML = `
      ${knightCards}
      <div class="armory-section-label">EQUIPPED HEALING ARTIFACT</div>
      <div class="artifact-grid">${artifactCards}</div>
      <p class="future-note">Equip any standalone medieval weapon onto any hero's hand bone — affinity grows with every swing.</p>
    `;

    body.querySelectorAll<HTMLButtonElement>('[data-equip-weapon]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kid = btn.dataset.equipKnight as KnightId;
        const wid = btn.dataset.equipWeapon!;
        this.engine?.equipWeapon(kid, wid);
        this.renderArmoryBody();
      });
    });

    body.querySelectorAll<HTMLButtonElement>('[data-artifact]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine?.equipArtifact(btn.dataset.artifact as typeof HEALING_ARTIFACTS[number]['id']);
        this.renderArmoryBody();
      });
    });
  }

  syncSaveUi(save: SaveState): void {
    this.saveSnapshot = save;
    this.q('#btn-mute').textContent = save.muted ? '🔇' : '🔊';
    this.root.querySelectorAll<HTMLButtonElement>('[data-quality]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.quality === save.quality);
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-touch]').forEach((btn) => {
      btn.classList.toggle('active', String(save.showTouchControls) === btn.dataset.touch);
    });

    const isTouchAuto =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 920);
    const showTouch =
      save.showTouchControls === 'auto' ? isTouchAuto : save.showTouchControls;
    this.q('#touch-left').classList.toggle('force-hidden', !showTouch);
    this.q('#touch-right').classList.toggle('force-hidden', !showTouch);
    this.q('#desktop-hints').classList.toggle('hidden', showTouch);

    this.q('#artifact-chip').textContent = getArtifactById(save.equippedArtifact).shortName;
  }

  pushCallout(text: string, color: string): void {
    const stack = this.q('#callout-stack');
    const el = document.createElement('div');
    el.className = 'callout-pill';
    el.style.borderColor = color;
    el.style.color = color;
    el.textContent = text;
    stack.prepend(el);
    while (stack.children.length > 3) stack.lastElementChild?.remove();
    window.setTimeout(() => el.remove(), 1450);
  }

  updateSnapshot(snap: SimulationSnapshot, mode: GameMode, _lockOn: boolean, fps: number): void {
    const title = this.q('#title-screen');
    const hud = this.q('#hud');
    const outcome = this.q('#outcome-screen');
    const pauseDlg = this.q<HTMLDialogElement>('#pause-dialog');

    if (mode !== this.lastMode) {
      title.classList.toggle('hidden', mode !== 'title');
      hud.classList.toggle('hidden', mode === 'title');
      outcome.classList.toggle('hidden', mode !== 'victory' && mode !== 'defeat');
      if (mode === 'paused' && !pauseDlg.open) pauseDlg.showModal();
      if (mode !== 'paused' && pauseDlg.open) pauseDlg.close();
      if (mode === 'victory' || mode === 'defeat') {
        this.renderOutcome(snap, mode);
      }
      this.lastMode = mode;
    }

    this.q('#fps-badge').textContent = `${fps} FPS`;

    // Zone change banner & Boss HUD toggle
    const isHub = snap.zoneMode === 'hub';
    this.q('#boss-hud').classList.toggle('hidden', isHub);
    if (mode === 'title') {
      this.lastZoneId = '';
    } else if (mode === 'playing' && snap.zoneId !== this.lastZoneId) {
      this.lastZoneId = snap.zoneId;
      this.q('#zone-banner-name').textContent = snap.zoneName.toUpperCase();
      this.q('#zone-banner-sub').textContent = isHub
        ? 'Forge · Shrine · Dummy · North Gate → Cathedral'
        : 'South Gate → Oakhaven Village';
      this.q('#zone-banner').classList.add('show');
      if (this.bannerTimer) window.clearTimeout(this.bannerTimer);
      this.bannerTimer = window.setTimeout(() => {
        this.q('#zone-banner').classList.remove('show');
      }, 3600);
    }

    // Contextual interact / portal prompt
    const prompt = this.q('#interact-prompt');
    const promptText = this.q('#interact-text');
    if (snap.nearbyInteractable && snap.nearbyInteractable.kind !== 'dummy') {
      prompt.classList.remove('hidden');
      promptText.textContent = `[F / Tap] ${snap.nearbyInteractable.label}`;
    } else if (snap.nearbyPortal) {
      prompt.classList.remove('hidden');
      promptText.textContent = `Walk In / Tap · ${snap.nearbyPortal.label}`;
    } else {
      prompt.classList.add('hidden');
    }

    // Boss bar
    const hpPct = (snap.boss.hp / Math.max(1, snap.boss.maxHp)) * 100;
    const posPct = (snap.boss.posture / Math.max(1, snap.boss.maxPosture)) * 100;
    this.q('#boss-hp-fill').style.width = `${hpPct}%`;
    this.q('#boss-posture-fill').style.width = `${posPct}%`;
    this.q('#boss-phase-tag').textContent = snap.boss.staggered
      ? 'BREAK'
      : snap.boss.phase === 2
        ? 'II'
        : 'I';

    // Combo
    const comboBadge = this.q('#combo-badge');
    comboBadge.classList.toggle('hidden', snap.stats.comboCount < 2);
    this.q('#combo-count').textContent = String(snap.stats.comboCount);

    // Party cards
    for (const k of KNIGHT_ROSTER) {
      const ks = snap.party[k.id];
      const card = this.q<HTMLButtonElement>(`#portrait-${k.id}`);
      card.disabled = ks.ko;
      card.classList.toggle('active', snap.activeKnightId === k.id);
      card.classList.toggle('ko', ks.ko);
      this.q(`#hp-${k.id}`).style.width = `${(ks.hp / Math.max(1, ks.maxHp)) * 100}%`;
      this.q(`#ko-${k.id}`).classList.toggle('hidden', !ks.ko);
      const fam = getWeaponById(ks.weaponId).family;
      const tag = fam === 'greatsword' ? 'G.Sword' : fam === 'greataxe' ? 'G.Axe' : fam.charAt(0).toUpperCase() + fam.slice(1);
      this.q(`#weapon-tag-${k.id}`).textContent = tag;
      const ring = this.q(`#ring-${k.id}`);
      ring.classList.toggle('ready', ks.concertoGauge >= 100 && !ks.ko);
    }

    // Active skill & burst & vials
    const active = snap.party[snap.activeKnightId];
    this.q('#skill-cd').textContent = active.skillCooldown > 0.05 ? `${active.skillCooldown.toFixed(1)}s` : 'RDY';
    this.q('#btn-skill').classList.toggle('cooldown', active.skillCooldown > 0.05);
    this.q('#burst-pct').textContent = active.burstGauge >= 100 ? 'RDY' : `${Math.floor(active.burstGauge)}%`;
    this.q('#btn-burst').classList.toggle('ready', active.burstGauge >= 100);
    this.q('#vial-count').textContent = `${snap.vialsRemaining}`;
    this.q('#btn-heal').classList.toggle('empty', snap.vialsRemaining <= 0);
    const dSkill = this.q('#d-skill strong');
    if (dSkill) dSkill.textContent = active.skillCooldown > 0.05 ? `${active.skillCooldown.toFixed(1)}s` : 'RDY';
    const dBurst = this.q('#d-burst strong');
    if (dBurst) dBurst.textContent = active.burstGauge >= 100 ? 'RDY' : `${Math.floor(active.burstGauge)}%`;
    const dVial = this.q('#d-vial strong');
    if (dVial) dVial.textContent = `${snap.vialsRemaining}/${snap.maxVials}`;
  }

  private renderOutcome(snap: SimulationSnapshot, mode: 'victory' | 'defeat'): void {
    const titleEl = this.q('#outcome-title');
    titleEl.textContent = mode === 'victory' ? 'VICTORY' : 'FALLEN';
    titleEl.className = `outcome-title ${mode}`;
    this.q('#outcome-subtitle').textContent =
      mode === 'victory' ? 'VAELOR, THE ASHEN TEMPLAR FELLED' : 'YOUR KNIGHTS HAVE FALLEN';
    this.q('#outcome-stats').innerHTML = `
      <div><span>Time</span><strong>${snap.stats.elapsedSec.toFixed(1)}s</strong></div>
      <div><span>Parries</span><strong>${snap.stats.parries}</strong></div>
      <div><span>Perfect Dodges</span><strong>${snap.stats.perfectDodges}</strong></div>
      <div><span>Max Combo</span><strong>${snap.stats.maxCombo}</strong></div>
      <div><span>Glances</span><strong>${snap.stats.glances}</strong></div>
      <div><span>Vials Used</span><strong>${snap.stats.vialsUsed}/${snap.maxVials}</strong></div>
      <div><span>Knight Aff. XP</span><strong>+${snap.stats.affinityXpGained.alden}</strong></div>
      <div><span>Rogue Aff. XP</span><strong>+${snap.stats.affinityXpGained.vesper}</strong></div>
      <div><span>Mage Aff. XP</span><strong>+${snap.stats.affinityXpGained.isolde}</strong></div>
    `;
  }
}
