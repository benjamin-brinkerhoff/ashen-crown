export function buildAppMarkup(): string {
  return /* html */ `
    <div id="viewport" class="viewport"></div>

    <!-- TITLE SCREEN -->
    <section id="title-screen" class="screen-overlay title-screen ui-interactive" aria-label="Ashen Crown Title">
      <div class="title-content">
        <div class="title-crest" aria-hidden="true">
          <svg viewBox="0 0 120 48" width="96" height="38" fill="none">
            <path d="M18 38L10 14L38 26L60 6L82 26L110 14L102 38H18Z" stroke="#e8bd6a" stroke-width="2.4" fill="rgba(232,189,106,0.14)"/>
            <path d="M24 42H96" stroke="#e8bd6a" stroke-width="2" />
            <circle cx="60" cy="6" r="3" fill="#ffe29a"/>
          </svg>
        </div>
        <h1 class="game-title">ASHEN CROWN</h1>
        <p class="game-subtitle">Oakhaven Village · Road to the Ashen Cathedral</p>
        <div class="title-actions">
          <button id="btn-play" class="btn-primary">ENTER</button>
          <button id="btn-title-armory" class="btn-secondary">ARMORY</button>
        </div>
        <div class="quality-strip" role="group" aria-label="Graphics Quality">
          <button class="pill-btn" data-quality="balanced">Balanced</button>
          <button class="pill-btn" data-quality="high">High</button>
          <button class="pill-btn" data-quality="ultra">Ultra</button>
        </div>
      </div>
    </section>

    <!-- IN-GAME HUD -->
    <section id="hud" class="hud hidden" aria-live="off">
      <!-- Zone Location Banner -->
      <div id="zone-banner" class="zone-banner">
        <span id="zone-banner-name">OAKHAVEN VILLAGE</span>
        <small id="zone-banner-sub">Follow the North Gate to the Cathedral</small>
      </div>

      <!-- Contextual Interact / Travel Prompt -->
      <button id="interact-prompt" class="interact-prompt hidden ui-interactive">
        <span id="interact-text">Interact</span>
      </button>

      <!-- Top-Center Boss Bar (hidden in peaceful village hub) -->
      <div id="boss-hud" class="boss-hud">
        <div class="boss-header">
          <span class="boss-name">VAELOR, THE ASHEN TEMPLAR</span>
          <span id="boss-phase-tag" class="boss-phase">I</span>
        </div>
        <div class="bar-track boss-hp-track">
          <div id="boss-hp-fill" class="bar-fill boss-hp-fill"></div>
        </div>
        <div class="bar-track boss-posture-track">
          <div id="boss-posture-fill" class="bar-fill boss-posture-fill"></div>
        </div>
      </div>

      <!-- Top-Left Combo, Artifact & Callouts -->
      <div class="status-left">
        <div id="combo-badge" class="combo-badge hidden">
          <span id="combo-count" class="combo-num">0</span>
          <span class="combo-label">COMBO</span>
        </div>
        <div id="artifact-chip" class="artifact-chip">Aurelia Chalice</div>
        <div id="callout-stack" class="callout-stack"></div>
      </div>

      <!-- Top-Right Party Swap Portraits & Utility -->
      <div class="party-hud ui-interactive">
        <div class="utility-row">
          <span id="fps-badge" class="fps-badge">60 FPS</span>
          <button id="btn-mute" class="icon-btn" title="Toggle Audio" aria-label="Toggle Audio">🔊</button>
          <button id="btn-pause" class="icon-btn" title="Pause / Armory" aria-label="Pause and Armory">II</button>
        </div>
        <button id="portrait-alden" class="knight-card active" data-swap="alden">
          <div class="concerto-ring" id="ring-alden"></div>
          <div class="knight-meta">
            <span class="k-name"><span class="k-key">1</span> KNIGHT</span>
            <span id="weapon-tag-alden" class="k-weapon">Sword</span>
          </div>
          <div class="k-hp-track"><div id="hp-alden" class="k-hp-fill"></div></div>
          <span id="ko-alden" class="ko-stamp hidden">KO</span>
        </button>
        <button id="portrait-vesper" class="knight-card" data-swap="vesper">
          <div class="concerto-ring" id="ring-vesper"></div>
          <div class="knight-meta">
            <span class="k-name"><span class="k-key">2</span> ROGUE</span>
            <span id="weapon-tag-vesper" class="k-weapon">Dagger</span>
          </div>
          <div class="k-hp-track"><div id="hp-vesper" class="k-hp-fill"></div></div>
          <span id="ko-vesper" class="ko-stamp hidden">KO</span>
        </button>
        <button id="portrait-isolde" class="knight-card" data-swap="isolde">
          <div class="concerto-ring" id="ring-isolde"></div>
          <div class="knight-meta">
            <span class="k-name"><span class="k-key">3</span> MAGE</span>
            <span id="weapon-tag-isolde" class="k-weapon">Staff</span>
          </div>
          <div class="k-hp-track"><div id="hp-isolde" class="k-hp-fill"></div></div>
          <span id="ko-isolde" class="ko-stamp hidden">KO</span>
        </button>
      </div>

      <!-- Bottom-Left Touch Joystick + Crimson Vial -->
      <div id="touch-left" class="touch-left ui-interactive">
        <div id="joystick-base" class="joystick-base" aria-label="Movement Joystick">
          <div id="joystick-knob" class="joystick-knob"></div>
        </div>
        <button id="btn-heal" class="vial-btn" aria-label="Drink Crimson Vial">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
            <path d="M9 3h6M10 3v5l-5 8a4 4 0 0 0 3.4 6h7.2a4 4 0 0 0 3.4-6l-5-8V3" stroke="#ff7c7c" stroke-width="1.9" fill="rgba(218,52,66,0.35)"/>
          </svg>
          <span id="vial-count" class="vial-count">3</span>
        </button>
      </div>

      <!-- Bottom-Right Ergonomic Combat Cluster (includes Jump!) -->
      <div id="touch-right" class="touch-right ui-interactive">
        <button class="act-btn act-lock" data-act="lock" aria-label="Lock On">◎</button>
        <button class="act-btn act-grapple" data-act="grapple" aria-label="Grapple">HOOK</button>
        <button class="act-btn act-burst" id="btn-burst" data-act="burst" aria-label="Burst Ultimate">
          <span>BURST</span>
          <small id="burst-pct">0%</small>
        </button>
        <button class="act-btn act-skill" id="btn-skill" data-act="skill" aria-label="Resonance Skill">
          <span>SKILL</span>
          <small id="skill-cd">RDY</small>
        </button>
        <button class="act-btn act-jump" data-act="jump" aria-label="Jump">JUMP</button>
        <button class="act-btn act-dodge" data-act="dodge" aria-label="Dodge">DODGE</button>
        <button class="act-btn act-heavy" data-act="heavy" aria-label="Heavy or Plunge">HEAVY</button>
        <button class="act-btn act-attack" data-act="attack" aria-label="Attack">ATK</button>
      </div>

      <!-- Desktop Ability Bar & Hints -->
      <div id="desktop-hints" class="desktop-bar">
        <div class="desktop-abilities">
          <span class="d-chip" id="d-skill">E · SKILL <strong>RDY</strong></span>
          <span class="d-chip" id="d-burst">Q · BURST <strong>0%</strong></span>
          <span class="d-chip d-vial" id="d-vial">H · VIAL <strong>3</strong></span>
        </div>
        <div class="desktop-hints">
          WASD Move · Space Jump · Shift Dodge · LMB/J Atk · RMB/K Heavy/Plunge · F Interact · R Hook · 1/2/3 Swap · Esc Menu
        </div>
      </div>
    </section>

    <!-- ARMORY / LOADOUT DIALOG -->
    <dialog id="armory-dialog" class="modal-dialog ui-interactive">
      <div class="modal-header">
        <h2>ARMORY &amp; RELICS</h2>
        <button id="btn-close-armory" class="icon-btn" aria-label="Close Armory">✕</button>
      </div>
      <div id="armory-body" class="armory-body"></div>
      <div class="modal-footer">
        <button id="btn-armory-done" class="btn-primary">DONE</button>
      </div>
    </dialog>

    <!-- PAUSE DIALOG -->
    <dialog id="pause-dialog" class="modal-dialog ui-interactive">
      <div class="modal-header">
        <h2>PAUSED</h2>
        <button id="btn-close-pause" class="icon-btn" aria-label="Resume">✕</button>
      </div>
      <div class="pause-body">
        <div class="pause-actions">
          <button id="btn-resume" class="btn-primary">RESUME</button>
          <button id="btn-pause-armory" class="btn-secondary">ARMORY &amp; RELICS</button>
          <button id="btn-travel-village" class="btn-secondary">OAKHAVEN VILLAGE</button>
          <button id="btn-travel-cathedral" class="btn-secondary">CATHEDRAL BOSS</button>
          <button id="btn-restart" class="btn-ghost">RESET ZONE</button>
          <button id="btn-title" class="btn-ghost">RETURN TO TITLE</button>
        </div>
        <div class="setting-row">
          <span>Graphics</span>
          <div class="quality-strip">
            <button class="pill-btn" data-quality="balanced">Balanced</button>
            <button class="pill-btn" data-quality="high">High</button>
            <button class="pill-btn" data-quality="ultra">Ultra</button>
          </div>
        </div>
        <div class="setting-row">
          <span>Touch Controls</span>
          <div class="quality-strip">
            <button class="pill-btn" data-touch="auto">Auto</button>
            <button class="pill-btn" data-touch="true">On</button>
            <button class="pill-btn" data-touch="false">Off</button>
          </div>
        </div>
        <p class="controls-note">
          Jump clears red ground shockwaves. Attacking inside Vaelor's golden halo triggers a high-stagger Parry.
          Mid-air Heavy performs a Plunge Slam.
        </p>
      </div>
    </dialog>

    <!-- VICTORY / DEFEAT OVERLAY -->
    <section id="outcome-screen" class="screen-overlay outcome-screen hidden ui-interactive">
      <div class="outcome-card">
        <h2 id="outcome-title" class="outcome-title">VICTORY</h2>
        <p id="outcome-subtitle" class="outcome-subtitle">VAELOR FELLED</p>
        <div id="outcome-stats" class="outcome-stats"></div>
        <div class="title-actions">
          <button id="btn-rematch" class="btn-primary">REMATCH</button>
          <button id="btn-outcome-village" class="btn-secondary">VILLAGE</button>
          <button id="btn-outcome-armory" class="btn-secondary">ARMORY</button>
          <button id="btn-outcome-title" class="btn-ghost">TITLE</button>
        </div>
      </div>
    </section>
  `;
}
