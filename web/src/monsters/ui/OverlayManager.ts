import {
  CLOAK_COLORS,
  ELEMENT_LABELS,
  GRADE_BANDS,
  GRADE_BAND_META,
  MONSTER_SPECIES,
  MONSTER_SPECIES_IDS,
  STARTER_SPECIES_IDS,
  getPartyMonsters,
  monsterDisplayName,
  monsterStatsForLevel,
  monsterXpForNextLevel,
  type CloakColorId,
  type GradeBand,
  type MonsterElement,
  type MonsterMove,
  type MonsterProfile,
  type MonsterSaveState,
  type MonsterSpeciesId,
  type OwnedMonster,
  type Problem,
} from "@institute/shared";
import {
  ELEMENT_THEMES,
  UI_ICONS,
  elementIconSvg,
  moveBurstIconSvg,
  portraitUrl,
} from "./icons";

export interface MathGatePromptOpts {
  actionLabel: string;
  problem: Problem;
  streak: number;
  onSpeak: (text: string) => void;
  onResolve: (result: { correct: boolean; solveMs: number; answer: number }) => void;
  onCancel?: () => void;
}

export interface BattleHudState {
  player: OwnedMonster;
  wildSpeciesId: MonsterSpeciesId;
  wildLevel: number;
  wildHp: number;
  wildMaxHp: number;
  orbs: number;
  streak: number;
  catchPercent: number;
  busy: boolean;
  party: OwnedMonster[];
  statusText: string;
}

export interface OverlayCallbacks {
  onSelectProfile: (profileId: string) => void;
  onCreateProfile: (input: {
    name: string;
    cloakColor: CloakColorId;
    gradeBand: GradeBand;
  }) => void;
  onInspectStarter: (speciesId: MonsterSpeciesId) => void;
  onConfirmStarter: (speciesId: MonsterSpeciesId, nickname: string) => void;
  onSwapLead: (monsterId: string) => void;
  onOpenBestiary: () => void;
  onCloseBestiary: () => void;
  onSelectBestiaryMonster: (monster: OwnedMonster) => void;
  onBestiaryAction: (
    kind: "cast" | "cheer" | "rename" | "makeLead" | "feedBerry",
    monster: OwnedMonster,
    value?: string,
  ) => void;
  onSwitchProfile: () => void;
  onToggleMood: () => void;
  onToggleSound: () => boolean;
  onBattleMove: (move: MonsterMove) => void;
  onBattleOrb: () => void;
  onBattleSwap: (monsterId: string) => void;
  onBattleRun: () => void;
  onContextPromptClick: () => void;
  getParentDashboardUrl: () => string;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function hpClass(ratio: number): string {
  if (ratio <= 0.28) return "is-low";
  if (ratio <= 0.56) return "is-mid";
  return "";
}

function elementPillHtml(element: MonsterElement, iconSize = 12): string {
  const th = ELEMENT_THEMES[element];
  return `<span class="iw-el-pill" style="--el-bg:${th.pillBg};--el-border:${th.pillBorder};--el-text:${th.pillText};">${elementIconSvg(element, iconSize)}<span>${ELEMENT_LABELS[element]}</span></span>`;
}

function portraitHtml(
  speciesId: MonsterSpeciesId,
  extraClass: string,
  accentRing = false,
): string {
  const sp = MONSTER_SPECIES[speciesId];
  const th = ELEMENT_THEMES[sp.element];
  return `<div class="iw-portrait ${extraClass}${accentRing ? " iw-portrait-ring-accent" : ""}" style="--portrait-tint:${th.portraitTint};--portrait-ring:${th.portraitRing};"><img src="${portraitUrl(speciesId)}" alt="${escapeHtml(sp.name)}" loading="eager" decoding="async" /></div>`;
}

function formatContextPromptHtml(prompt: string): string {
  const escaped = escapeHtml(prompt);
  return escaped.replace(
    /\[([A-Z0-9]+)\]/g,
    '<span class="iw-keycap">$1</span>',
  );
}

export class OverlayManager {
  readonly root: HTMLDivElement;
  private cb: OverlayCallbacks;
  private toastEl: HTMLDivElement;
  private toastTimer: number | null = null;
  private aimBadgeEl: HTMLDivElement;

  private exploreLayer: HTMLDivElement;
  private topLeftPills: HTMLDivElement;
  private topRightPills: HTMLDivElement;
  private promptChip: HTMLButtonElement;
  private partyStrip: HTMLDivElement;

  private modalLayer: HTMLDivElement;
  private starterLayer: HTMLDivElement;
  private battleLayer: HTMLDivElement;
  private mathLayer: HTMLDivElement;
  private bestiaryLayer: HTMLDivElement;

  private selectedStarter: MonsterSpeciesId = "emberfox";
  private selectedBestiaryId: string | null = null;
  private lastPlayerHpPct = 100;
  private lastWildHpPct = 100;
  private hitSidePulse: { side: "player" | "wild"; at: number } | null = null;
  private battleHudSwapped = false;

  constructor(mount: HTMLElement, cb: OverlayCallbacks) {
    this.cb = cb;
    this.root = el("div", "iw-ui-root");
    mount.appendChild(this.root);

    this.toastEl = el("div", "iw-toast iw-hidden");
    this.root.appendChild(this.toastEl);

    this.aimBadgeEl = el(
      "div",
      "iw-aim-badge iw-hidden",
      "Aim Capture Orb: Release [Q] or Right-Click to Throw!",
    );
    this.root.appendChild(this.aimBadgeEl);

    // Overworld HUD layer
    this.exploreLayer = el("div", "iw-ui-root");
    const topbar = el("div", "iw-topbar");
    this.topLeftPills = el("div", "iw-pill-row iw-interactive");
    this.topRightPills = el("div", "iw-pill-row iw-interactive");
    topbar.append(this.topLeftPills, this.topRightPills);

    const bottomWrap = el("div", "iw-bottom-wrap");
    this.promptChip = el("button", "iw-prompt-chip iw-interactive iw-hidden");
    this.promptChip.type = "button";
    this.promptChip.onclick = () => this.cb.onContextPromptClick();

    const dockRow = el("div", "iw-explore-dock-row");
    this.partyStrip = el("div", "iw-party-strip iw-interactive");
    const controls = el("div", "iw-controls-hint");
    controls.innerHTML =
      "<span><b>WASD</b> Move</span><span><b>Space</b> Jump</span><span><b>F</b> Battle</span><span><b>Q</b> Orb</span><span><b>E</b> Use</span><span><b>B</b> Guide</span>";
    dockRow.append(this.partyStrip, controls);

    bottomWrap.append(this.promptChip, dockRow);

    this.exploreLayer.append(topbar, bottomWrap);
    this.root.appendChild(this.exploreLayer);

    this.starterLayer = el("div", "iw-starter-hud iw-hidden");
    this.battleLayer = el("div", "iw-battle-hud iw-hidden");
    this.bestiaryLayer = el("div", "iw-bestiary-hud iw-hidden");
    this.modalLayer = el("div", "iw-modal-backdrop iw-interactive iw-hidden");
    this.mathLayer = el("div", "iw-math-dock iw-hidden");

    this.root.append(
      this.starterLayer,
      this.battleLayer,
      this.bestiaryLayer,
      this.modalLayer,
      this.mathLayer,
    );
  }

  toast(message: string, durationMs = 2600) {
    this.toastEl.textContent = message;
    this.toastEl.classList.remove("iw-hidden");
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.add("iw-hidden");
    }, durationMs);
  }

  setAimIndicator(visible: boolean, label?: string) {
    if (!visible) {
      this.aimBadgeEl.classList.add("iw-hidden");
      return;
    }
    this.aimBadgeEl.textContent =
      label ?? "Aim Capture Orb: Release [Q] or Right-Click to Throw!";
    this.aimBadgeEl.classList.remove("iw-hidden");
  }

  setModeVisibility(
    mode: "profile" | "starter" | "explore" | "battle" | "bestiary",
  ) {
    this.exploreLayer.classList.toggle("iw-hidden", mode !== "explore");
    this.starterLayer.classList.toggle("iw-hidden", mode !== "starter");
    this.battleLayer.classList.toggle("iw-hidden", mode !== "battle");
    this.bestiaryLayer.classList.toggle("iw-hidden", mode !== "bestiary");
  }

  showProfilePicker(profiles: MonsterProfile[]) {
    this.setModeVisibility("profile");
    this.modalLayer.innerHTML = "";
    this.modalLayer.classList.remove("iw-hidden");

    const modal = el("div", "iw-modal");
    const brand = el("div", "iw-brand-badge");
    brand.innerHTML = `${UI_ICONS.orb(18)}<span>3D Creature-Taming Math Adventure</span>`;
    modal.append(
      brand,
      el("h1", "iw-title", "Institute Wilds"),
      el(
        "p",
        "iw-subtitle",
        "Pick your tamer profile or make a new one. Every player keeps their own creatures and math level!",
      ),
    );

    if (profiles.length > 0) {
      const grid = el("div", "iw-profile-grid");
      for (const p of profiles) {
        const swatch =
          CLOAK_COLORS.find((c) => c.id === p.cloakColor)?.hex ?? "#4d7c5d";
        const card = el("button", "iw-profile-card");
        card.type = "button";
        card.setAttribute("data-profile-id", p.profileId);
        const leadName = p.leadSpeciesId
          ? MONSTER_SPECIES[p.leadSpeciesId].name
          : "Pick a Starter!";
        const avatarHtml = p.leadSpeciesId
          ? portraitHtml(p.leadSpeciesId, "iw-profile-avatar")
          : `<div class="iw-bestiary-locked-thumb" style="width:46px;height:46px;background:${swatch}28;border-color:${swatch};color:${swatch};">${UI_ICONS.orb(24)}</div>`;
        card.innerHTML = `
          ${avatarHtml}
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;gap:6px;font-family:var(--iw-font-display);font-size:16px;font-weight:700;">
              <span class="iw-swatch" style="background:${swatch}"></span>
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(p.name)}</span>
            </div>
            <div style="font-size:11.5px;font-weight:800;color:var(--iw-ink-soft);margin-top:2px;">
              ${escapeHtml(GRADE_BAND_META[p.gradeBand].label)}
            </div>
            <div style="font-size:11.5px;color:#c95218;margin-top:2px;font-weight:800;">
              ${p.monsterCount > 0 ? `${p.monsterCount} Caught · ${escapeHtml(leadName)}` : "New Adventure"}
            </div>
          </div>
        `;
        card.onclick = () => {
          this.modalLayer.classList.add("iw-hidden");
          this.cb.onSelectProfile(p.profileId);
        };
        grid.appendChild(card);
      }
      modal.appendChild(grid);
    }

    // New Tamer creation form
    const formBox = el("div", "iw-form-divider");
    formBox.appendChild(el("h3", "iw-section-heading", "Create New Tamer"));

    const nameField = el("div", "iw-field");
    nameField.appendChild(el("label", "", "Tamer Name"));
    const nameInput = el("input", "iw-input") as HTMLInputElement;
    nameInput.placeholder = "e.g. Leo or Maya";
    nameInput.maxLength = 24;
    nameField.appendChild(nameInput);
    formBox.appendChild(nameField);

    let chosenColor: CloakColorId = "sage";
    const colorField = el("div", "iw-field");
    colorField.appendChild(el("label", "", "Cloak Color"));
    const swatchRow = el("div", "iw-swatch-picker");
    for (const c of CLOAK_COLORS) {
      const btn = el(
        "button",
        `iw-swatch-btn ${c.id === chosenColor ? "is-selected" : ""}`,
      );
      btn.type = "button";
      btn.title = c.label;
      btn.style.background = c.hex;
      btn.onclick = () => {
        chosenColor = c.id;
        swatchRow
          .querySelectorAll(".iw-swatch-btn")
          .forEach((b) => b.classList.remove("is-selected"));
        btn.classList.add("is-selected");
      };
      swatchRow.appendChild(btn);
    }
    colorField.appendChild(swatchRow);
    formBox.appendChild(colorField);

    let chosenGrade: GradeBand = "k1";
    const gradeField = el("div", "iw-field");
    gradeField.appendChild(el("label", "", "Starting Math Level"));
    const gradeGrid = el("div", "iw-grade-grid");
    for (const gb of GRADE_BANDS) {
      const meta = GRADE_BAND_META[gb];
      const gbtn = el(
        "button",
        `iw-grade-btn ${gb === chosenGrade ? "is-selected" : ""}`,
      );
      gbtn.type = "button";
      gbtn.innerHTML = `<div style="font-family:var(--iw-font-display);font-weight:700;font-size:13.5px;color:var(--iw-ink);">${escapeHtml(meta.label)}</div><div style="font-size:11.5px;font-weight:700;color:var(--iw-ink-soft);margin-top:3px;line-height:1.3;">${escapeHtml(meta.subtitle)}</div>`;
      gbtn.onclick = () => {
        chosenGrade = gb;
        gradeGrid
          .querySelectorAll(".iw-grade-btn")
          .forEach((b) => b.classList.remove("is-selected"));
        gbtn.classList.add("is-selected");
      };
      gradeGrid.appendChild(gbtn);
    }
    gradeField.appendChild(gradeGrid);
    formBox.appendChild(gradeField);

    const createBtn = el("button", "iw-btn iw-btn-emerald", "Start Adventure!");
    createBtn.type = "button";
    createBtn.style.width = "100%";
    createBtn.onclick = () => {
      const name = nameInput.value.trim() || "Tamer";
      this.modalLayer.classList.add("iw-hidden");
      this.cb.onCreateProfile({
        name,
        cloakColor: chosenColor,
        gradeBand: chosenGrade,
      });
    };
    formBox.appendChild(createBtn);
    modal.appendChild(formBox);

    this.modalLayer.appendChild(modal);
  }

  showStarterShrine(
    profileName: string,
    selected: MonsterSpeciesId = "emberfox",
  ) {
    this.selectedStarter = selected;
    this.setModeVisibility("starter");
    this.starterLayer.innerHTML = "";

    const header = el("div", "iw-starter-header iw-interactive");
    header.innerHTML = `
      <div class="iw-starter-title">Welcome, ${escapeHtml(profileName)}! Choose Your First Partner</div>
      <div class="iw-starter-sub">Click a creature in the meadow or pick a card below. Drag to look around!</div>
    `;

    const bottomCol = el("div", "iw-starter-bottom");

    const cards = el("div", "iw-starter-cards iw-interactive");
    for (const id of STARTER_SPECIES_IDS) {
      const sp = MONSTER_SPECIES[id];
      const th = ELEMENT_THEMES[sp.element];
      const card = el(
        "button",
        `iw-starter-card ${id === this.selectedStarter ? "is-selected" : ""}`,
      );
      card.type = "button";
      card.setAttribute("data-starter-id", id);
      card.style.setProperty("--starter-ring", th.portraitRing);
      card.innerHTML = `
        ${portraitHtml(id, "iw-starter-portrait", id === this.selectedStarter)}
        <div style="flex:1;min-width:0;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <span style="font-family:var(--iw-font-display);font-size:18px;font-weight:700;color:var(--iw-ink);">${escapeHtml(sp.name)}</span>
            ${elementPillHtml(sp.element, 11)}
          </div>
          <div style="font-size:12px;color:#b85814;font-weight:800;margin-top:2px;">${escapeHtml(sp.title)}</div>
          <div style="font-size:12px;color:var(--iw-ink-soft);font-weight:700;margin-top:5px;line-height:1.35;">${escapeHtml(sp.lore)}</div>
        </div>
      `;
      card.onclick = () => {
        this.selectedStarter = id;
        this.cb.onInspectStarter(id);
        this.showStarterShrine(profileName, id);
      };
      cards.appendChild(card);
    }

    const spSel = MONSTER_SPECIES[this.selectedStarter];
    const confirmBar = el("div", "iw-starter-confirm iw-interactive");
    const nickInput = el("input", "iw-input") as HTMLInputElement;
    nickInput.style.width = "210px";
    nickInput.style.padding = "8px 12px";
    nickInput.placeholder = `Nickname (${spSel.name})`;
    nickInput.maxLength = 24;
    const goBtn = el("button", "iw-btn iw-btn-emerald", `Choose ${spSel.name}!`);
    goBtn.type = "button";
    goBtn.setAttribute("data-confirm-starter", "true");
    goBtn.onclick = () => {
      this.cb.onConfirmStarter(this.selectedStarter, nickInput.value.trim());
    };
    confirmBar.append(nickInput, goBtn);

    bottomCol.append(cards, confirmBar);
    this.starterLayer.append(header, bottomCol);
  }

  updateExploreHud(
    state: MonsterSaveState,
    moodLabel: string,
    contextPrompt: string | null,
    soundMuted = false,
  ) {
    const swatch =
      CLOAK_COLORS.find((c) => c.id === state.cloakColor)?.hex ?? "#4d7c5d";
    this.topLeftPills.innerHTML = "";

    const profBtn = el("button", "iw-ivory-pill iw-ivory-btn");
    profBtn.type = "button";
    profBtn.innerHTML = `<span class="iw-swatch" style="background:${swatch}"></span><span>${escapeHtml(state.name)}</span><span class="iw-pill-subtag">Switch</span>`;
    profBtn.onclick = () => this.cb.onSwitchProfile();

    const orbPill = el("div", "iw-ivory-pill");
    orbPill.title = "Capture Orbs";
    orbPill.innerHTML = `${UI_ICONS.orb(22)}<span class="iw-counter-val">×${state.orbs}</span><span class="iw-counter-lbl">Orbs</span>`;

    const berryPill = el("div", "iw-ivory-pill");
    berryPill.title = "XP Berries";
    berryPill.innerHTML = `${UI_ICONS.berry(19)}<span class="iw-counter-val">×${state.xpBerries}</span><span class="iw-counter-lbl">Berries</span>`;

    const dexBtn = el("button", "iw-ivory-pill iw-ivory-btn");
    dexBtn.type = "button";
    dexBtn.setAttribute("data-open-bestiary", "true");
    dexBtn.title = "Open 3D Bestiary [B]";
    dexBtn.innerHTML = `${UI_ICONS.bestiary(19)}<span class="iw-counter-val">${state.discoveredSpecies.length}/${MONSTER_SPECIES_IDS.length}</span><span class="iw-counter-lbl">Bestiary</span>`;
    dexBtn.onclick = () => this.cb.onOpenBestiary();

    this.topLeftPills.append(profBtn, orbPill, berryPill, dexBtn);

    this.topRightPills.innerHTML = "";
    const soundBtn = el("button", "iw-ivory-pill iw-ivory-btn iw-icon-pill");
    soundBtn.type = "button";
    soundBtn.title = soundMuted ? "Unmute Sound" : "Mute Sound";
    const renderSound = (muted: boolean) => {
      soundBtn.innerHTML = `${muted ? UI_ICONS.soundOff(18) : UI_ICONS.soundOn(18)}<span>${muted ? "Muted" : "Sound"}</span>`;
    };
    renderSound(soundMuted);
    soundBtn.onclick = () => {
      const nextMuted = this.cb.onToggleSound();
      renderSound(nextMuted);
    };

    const moodBtn = el("button", "iw-ivory-pill iw-ivory-btn iw-icon-pill");
    moodBtn.type = "button";
    const isDusk = moodLabel.toLowerCase().includes("dusk");
    moodBtn.innerHTML = `${isDusk ? UI_ICONS.dusk(18) : UI_ICONS.sun(18)}<span>${escapeHtml(moodLabel)}</span>`;
    moodBtn.onclick = () => this.cb.onToggleMood();

    const parentLink = el("a", "iw-ivory-pill iw-ivory-btn iw-icon-pill");
    parentLink.href = this.cb.getParentDashboardUrl();
    parentLink.target = "_blank";
    parentLink.rel = "noopener";
    parentLink.innerHTML = `${UI_ICONS.journal(18)}<span>Journal</span>`;

    this.topRightPills.append(soundBtn, moodBtn, parentLink);

    if (contextPrompt) {
      this.promptChip.innerHTML = formatContextPromptHtml(contextPrompt);
      this.promptChip.classList.remove("iw-hidden");
    } else {
      this.promptChip.classList.add("iw-hidden");
    }

    // Party strip with painted creature portraits
    this.partyStrip.innerHTML = "";
    const party = getPartyMonsters(state);
    for (const mon of party) {
      const isLead = mon.partySlot === 0;
      const ratio = mon.hp / Math.max(1, mon.maxHp);
      const slot = el("button", `iw-party-slot ${isLead ? "is-lead" : ""}`);
      slot.type = "button";
      slot.title = isLead
        ? `${monsterDisplayName(mon)} (Lead Partner)`
        : `Click to make ${monsterDisplayName(mon)} your Lead Partner`;
      slot.innerHTML = `
        ${isLead ? `<span class="iw-lead-crown">${UI_ICONS.crown(15)}</span>` : ""}
        ${portraitHtml(mon.speciesId, "iw-party-avatar")}
        <div class="iw-party-info">
          <div class="iw-slot-top">
            <span>${escapeHtml(monsterDisplayName(mon))}</span>
            <span class="iw-slot-lv">Lv.${mon.level}</span>
          </div>
          <div class="iw-slot-hp-row">
            <div class="iw-hp-track">
              <div class="iw-hp-fill ${hpClass(ratio)}" style="width:${Math.round(ratio * 100)}%"></div>
            </div>
            <span class="iw-slot-hp-txt">${mon.hp}/${mon.maxHp}</span>
          </div>
        </div>
      `;
      slot.onclick = () => {
        if (!isLead) this.cb.onSwapLead(mon.id);
      };
      this.partyStrip.appendChild(slot);
    }
  }

  spawnDamagePopup(opts: {
    x: number;
    y: number;
    damage: number;
    heavy?: boolean;
    isCrit?: boolean;
    effectiveness?: "super" | "normal" | "resist";
    customTag?: string;
  }) {
    const pop = el("div", "iw-dmg-popup");
    if (opts.heavy) pop.classList.add("is-heavy");
    if (opts.isCrit) pop.classList.add("is-crit");
    if (opts.effectiveness === "super") pop.classList.add("is-super");
    pop.style.left = `${Math.round(opts.x)}px`;
    pop.style.top = `${Math.round(opts.y)}px`;

    const num = el("div", "iw-dmg-num", `-${opts.damage}`);
    pop.appendChild(num);

    const tags: string[] = [];
    if (opts.customTag) tags.push(opts.customTag);
    if (opts.isCrit) tags.push("CRITICAL!");
    if (opts.effectiveness === "super") tags.push("SUPER EFFECTIVE!");
    else if (opts.effectiveness === "resist") tags.push("RESISTED");
    if (tags.length > 0) {
      pop.appendChild(el("div", "iw-dmg-tag", tags.join(" · ")));
    }
    this.root.appendChild(pop);
    window.setTimeout(() => pop.remove(), 1120);
  }

  pulseBattleCard(side: "player" | "wild") {
    this.hitSidePulse = { side, at: performance.now() };
  }

  resetBattleHpGhosts() {
    this.lastPlayerHpPct = 100;
    this.lastWildHpPct = 100;
    this.hitSidePulse = null;
  }

  /** Aligns battle HP cards with actual screen sides (left creature = left card, right creature = right card) */
  setBattleHudSwapped(swapped: boolean) {
    this.battleHudSwapped = swapped;
    this.battleLayer.classList.toggle("iw-battle-hud--swapped", swapped);
  }

  isBattleHudSwapped(): boolean {
    return this.battleHudSwapped;
  }

  getBattleCardRects(): {
    playerLeft: number | null;
    wildLeft: number | null;
    swapped: boolean;
  } {
    const pEl = this.battleLayer.querySelector<HTMLElement>(".iw-status-player");
    const wEl = this.battleLayer.querySelector<HTMLElement>(".iw-status-wild");
    return {
      playerLeft: pEl ? Math.round(pEl.getBoundingClientRect().left) : null,
      wildLeft: wEl ? Math.round(wEl.getBoundingClientRect().left) : null,
      swapped: this.battleHudSwapped,
    };
  }

  renderBattleHud(b: BattleHudState) {
    this.setModeVisibility("battle");
    this.battleLayer.innerHTML = "";

    const wildSp = MONSTER_SPECIES[b.wildSpeciesId];
    const wildRatio = b.wildHp / Math.max(1, b.wildMaxHp);
    const wildPct = Math.round(wildRatio * 100);
    const wildGhostStart = Math.max(wildPct, this.lastWildHpPct);
    const pSp = MONSTER_SPECIES[b.player.speciesId];
    const pRatio = b.player.hp / Math.max(1, b.player.maxHp);
    const pPct = Math.round(pRatio * 100);
    const pGhostStart = Math.max(pPct, this.lastPlayerHpPct);

    const now = performance.now();
    const shakePlayer =
      this.hitSidePulse?.side === "player" && now - this.hitSidePulse.at < 420;
    const shakeWild =
      this.hitSidePulse?.side === "wild" && now - this.hitSidePulse.at < 420;

    const topRow = el("div", "iw-battle-top");

    // Player status plaque (left by default, mirrored cleanly when swapped)
    const pWrap = el("div", "iw-status-wrap is-left");
    const pCard = el(
      "div",
      `iw-status-card iw-status-player iw-interactive${shakePlayer ? " iw-card-hit" : ""}`,
    );
    pCard.innerHTML = `
      ${portraitHtml(b.player.speciesId, "iw-battle-portrait")}
      <div class="iw-status-body">
        <div class="iw-status-head">
          <span class="iw-status-name">${escapeHtml(monsterDisplayName(b.player))}</span>
          ${elementPillHtml(pSp.element, 12)}
        </div>
        <div class="iw-status-lv">Lv. ${b.player.level}</div>
        <div class="iw-battle-hp-row">
          <div class="iw-hp-track iw-battle-hp-track">
            <div class="iw-hp-ghost" data-ghost="player" style="width:${pGhostStart}%"></div>
            <div class="iw-hp-fill ${hpClass(pRatio)}" style="width:${pPct}%"></div>
          </div>
          <span class="iw-hp-num">${b.player.hp}/${b.player.maxHp}</span>
        </div>
      </div>
    `;
    pWrap.appendChild(pCard);
    if (b.streak > 0) {
      pWrap.appendChild(
        el("div", "iw-ribbon-tag iw-ribbon-streak", `Streak ×${b.streak}`),
      );
    }

    // Wild monster status plaque (right by default, mirrored cleanly when swapped)
    const wWrap = el("div", "iw-status-wrap is-right");
    const wCard = el(
      "div",
      `iw-status-card iw-status-wild iw-interactive${shakeWild ? " iw-card-hit" : ""}`,
    );
    wCard.innerHTML = `
      ${portraitHtml(b.wildSpeciesId, "iw-battle-portrait")}
      <div class="iw-status-body">
        <div class="iw-status-head">
          <span class="iw-status-name">Wild ${escapeHtml(wildSp.name)}</span>
          ${elementPillHtml(wildSp.element, 12)}
        </div>
        <div class="iw-status-lv">Lv. ${b.wildLevel}</div>
        <div class="iw-battle-hp-row">
          <div class="iw-hp-track iw-battle-hp-track">
            <div class="iw-hp-ghost" data-ghost="wild" style="width:${wildGhostStart}%"></div>
            <div class="iw-hp-fill ${hpClass(wildRatio)}" style="width:${wildPct}%"></div>
          </div>
          <span class="iw-hp-num">${b.wildHp}/${b.wildMaxHp}</span>
        </div>
      </div>
    `;
    wWrap.appendChild(wCard);
    wWrap.appendChild(
      el("div", "iw-ribbon-tag iw-ribbon-catch iw-num", `Catch ${b.catchPercent}%`),
    );

    topRow.append(pWrap, wWrap);
    this.lastPlayerHpPct = pPct;
    this.lastWildHpPct = wildPct;
    requestAnimationFrame(() => {
      const pg = pCard.querySelector<HTMLElement>('[data-ghost="player"]');
      if (pg) pg.style.width = `${pPct}%`;
      const wg = wCard.querySelector<HTMLElement>('[data-ghost="wild"]');
      if (wg) wg.style.width = `${wildPct}%`;
    });

    // Bottom combat action dock (floating enamel buttons, zero heavy dark bar)
    const bottomCol = el("div", "iw-battle-bottom");

    if (b.statusText) {
      const banner = el("div", "iw-battle-banner", b.statusText);
      bottomCol.appendChild(banner);
    }

    const actions = el("div", "iw-battle-actions iw-interactive");
    for (const mv of pSp.moves) {
      const th = ELEMENT_THEMES[mv.element];
      const isPower = mv.slot === "power";
      const btn = el("button", `iw-move-btn${isPower ? " is-power" : ""}`);
      btn.type = "button";
      btn.disabled = b.busy;
      btn.setAttribute("data-move-id", mv.id);
      btn.style.setProperty("--btn-top", isPower ? th.powerTop : th.btnTop);
      btn.style.setProperty("--btn-bottom", isPower ? th.powerBottom : th.btnBottom);
      btn.style.setProperty("--btn-shadow", isPower ? th.powerShadow : th.btnShadow);
      btn.innerHTML = `
        <span class="iw-move-icon">${moveBurstIconSvg(mv.element, isPower, 22)}</span>
        <span class="iw-move-copy">
          <span class="iw-move-title">${escapeHtml(mv.name)}</span>
          <span class="iw-move-sub">${isPower ? "Power" : "Quick"} · ${mv.power}</span>
        </span>
      `;
      btn.onclick = () => this.cb.onBattleMove(mv);
      actions.appendChild(btn);
    }

    // Round glossy Capture Orb button with overlapping ×count badge
    const orbBtn = el("button", "iw-orb-btn");
    orbBtn.type = "button";
    orbBtn.disabled = b.busy || b.orbs <= 0;
    orbBtn.title = `Throw Capture Orb (${b.orbs} left)`;
    orbBtn.setAttribute("aria-label", `Capture Orb (${b.orbs})`);
    orbBtn.setAttribute("data-battle-orb", "true");
    orbBtn.innerHTML = `${UI_ICONS.orb(44)}<span class="iw-orb-count">×${b.orbs}</span>`;
    orbBtn.onclick = () => this.cb.onBattleOrb();
    actions.appendChild(orbBtn);

    const aliveAlternates = b.party.filter(
      (m) => m.id !== b.player.id && m.hp > 0,
    );
    if (aliveAlternates.length > 0) {
      const nextAlt = aliveAlternates[0];
      const swapBtn = el("button", "iw-run-btn iw-swap-btn");
      swapBtn.type = "button";
      swapBtn.disabled = b.busy;
      swapBtn.title = `Swap to ${monsterDisplayName(nextAlt)}`;
      swapBtn.innerHTML = `${portraitHtml(nextAlt.speciesId, "iw-swap-avatar")}${UI_ICONS.swap(16)}<span>${escapeHtml(monsterDisplayName(nextAlt))}</span>`;
      swapBtn.onclick = () => this.cb.onBattleSwap(nextAlt.id);
      actions.appendChild(swapBtn);
    }

    const runBtn = el("button", "iw-run-btn");
    runBtn.type = "button";
    runBtn.disabled = b.busy;
    runBtn.innerHTML = `${UI_ICONS.run(18)}<span>Run</span>`;
    runBtn.onclick = () => this.cb.onBattleRun();
    actions.appendChild(runBtn);

    bottomCol.appendChild(actions);
    this.battleLayer.append(topRow, bottomCol);
  }

  showMathGate(opts: MathGatePromptOpts) {
    this.mathLayer.innerHTML = "";
    this.mathLayer.classList.remove("iw-hidden");
    const battleBar = this.battleLayer.querySelector(".iw-battle-actions");
    if (battleBar) battleBar.classList.add("iw-hidden");

    const startedAt = performance.now();
    let settled = false;

    const closeDock = () => {
      this.mathLayer.classList.add("iw-hidden");
      const bar = this.battleLayer.querySelector(".iw-battle-actions");
      if (bar) bar.classList.remove("iw-hidden");
    };

    const card = el("div", "iw-math-card");
    const topMeta = el("div", "iw-math-top-row");

    const actionPill = el("span", "iw-math-action-pill");
    actionPill.innerHTML = `${UI_ICONS.sparkle(13)}<span>${escapeHtml(opts.actionLabel)}</span>`;

    const rightMeta = el("div", "iw-math-meta-right");
    const topicSpan = el(
      "span",
      "iw-math-topic",
      `${opts.problem.topicLabel ?? opts.problem.skill}${opts.streak > 0 ? ` · Streak ×${opts.streak}` : ""}`,
    );
    rightMeta.appendChild(topicSpan);

    const speakBtn = el("button", "iw-math-mini-btn");
    speakBtn.type = "button";
    speakBtn.innerHTML = `${UI_ICONS.speaker(13)}<span>Read</span>`;
    speakBtn.onclick = () => opts.onSpeak(opts.problem.spoken);
    rightMeta.appendChild(speakBtn);

    const hintBox = el("div", "iw-math-hint iw-hidden");

    if (opts.problem.hint) {
      const hintBtn = el("button", "iw-math-mini-btn", "Hint");
      hintBtn.type = "button";
      hintBtn.onclick = () => {
        hintBox.textContent = opts.problem.hint ?? "";
        hintBox.classList.remove("iw-hidden");
      };
      rightMeta.appendChild(hintBtn);
    }

    if (opts.onCancel) {
      const cancelBtn = el("button", "iw-math-mini-btn", "Back");
      cancelBtn.type = "button";
      cancelBtn.onclick = () => {
        if (settled) return;
        settled = true;
        closeDock();
        opts.onCancel?.();
      };
      rightMeta.appendChild(cancelBtn);
    }

    topMeta.append(actionPill, rightMeta);
    card.appendChild(topMeta);

    const mainRow = el("div", "iw-math-main-row");
    const rawPrompt = opts.problem.prompt.trim();
    const formattedPrompt =
      rawPrompt.includes("=") || rawPrompt.includes("?")
        ? rawPrompt
        : `${rawPrompt} = ?`;
    const promptEl = el("div", "iw-math-prompt", formattedPrompt);

    const inputRow = el("div", "iw-math-input-row");
    const input = el("input", "iw-math-answer") as HTMLInputElement;
    input.type = "text";
    input.inputMode = "numeric";
    input.autocomplete = "off";
    input.placeholder = "?";
    input.setAttribute("data-math-input", "true");

    const goBtn = el("button", "iw-btn iw-btn-emerald", "Cast!");
    goBtn.type = "button";
    goBtn.style.height = "46px";
    goBtn.style.padding = "0 20px";
    goBtn.setAttribute("data-math-submit", "true");
    inputRow.append(input, goBtn);

    mainRow.append(promptEl, inputRow);
    card.appendChild(mainRow);

    if (opts.problem.visual?.kind === "fact_ladder") {
      const ladder = el("div", "iw-fact-ladder");
      const v = opts.problem.visual;
      const rows = [
        ...v.rows.map((r) => ({
          factor: r.factor,
          text: `${v.table}×${r.factor}=${r.product}`,
          target: false,
        })),
        { factor: v.target, text: `${v.table}×${v.target}=?`, target: true },
      ].sort((a, b) => a.factor - b.factor);
      for (const r of rows) {
        ladder.appendChild(el("span", r.target ? "is-target" : "", r.text));
      }
      card.appendChild(ladder);
    }

    card.appendChild(hintBox);

    // Compact single-row 1-9-0 + backspace tactile keycap numpad
    const numpad = el("div", "iw-numpad");
    const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
    for (const k of keys) {
      const kb = el("button", "iw-num-key", k);
      kb.type = "button";
      kb.onclick = () => {
        if (settled) return;
        if (input.value.length < 4) input.value += k;
        input.focus();
      };
      numpad.appendChild(kb);
    }
    const backKey = el("button", "iw-num-key is-back", "⌫");
    backKey.type = "button";
    backKey.title = "Backspace";
    backKey.onclick = () => {
      if (settled) return;
      input.value = input.value.slice(0, -1);
      input.focus();
    };
    numpad.appendChild(backKey);
    card.appendChild(numpad);

    const feedback = el("div", "iw-math-feedback iw-hidden");
    card.appendChild(feedback);

    const submit = () => {
      if (settled) return;
      const raw = input.value.trim();
      if (!/^\d+$/.test(raw)) {
        input.focus();
        return;
      }
      settled = true;
      const num = Number(raw);
      const correct = num === opts.problem.answer;
      const solveMs = Math.round(performance.now() - startedAt);
      input.disabled = true;
      goBtn.disabled = true;

      feedback.classList.remove("iw-hidden");
      if (correct) {
        feedback.classList.add("is-right");
        feedback.textContent = `Spot on! ${opts.problem.prompt} = ${opts.problem.answer}!`;
      } else {
        feedback.classList.add("is-wrong");
        feedback.textContent = `Close! The answer is ${opts.problem.answer}. Watch out, the wild creature strikes back!`;
      }

      window.setTimeout(
        () => {
          closeDock();
          opts.onResolve({ correct, solveMs, answer: num });
        },
        correct ? 560 : 1350,
      );
    };

    goBtn.onclick = submit;
    input.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "Enter") submit();
    };

    this.mathLayer.appendChild(card);
    window.setTimeout(() => input.focus(), 30);
  }

  showCatchNicknameModal(
    monster: OwnedMonster,
    onDone: (nickname: string) => void,
  ) {
    const sp = MONSTER_SPECIES[monster.speciesId];
    this.modalLayer.innerHTML = "";
    this.modalLayer.classList.remove("iw-hidden");

    const modal = el("div", "iw-modal");
    modal.style.maxWidth = "460px";
    modal.style.textAlign = "center";
    modal.innerHTML = `
      <div class="iw-catch-portrait-wrap">
        ${portraitHtml(monster.speciesId, "iw-catch-portrait", true)}
      </div>
      <div class="iw-brand-badge">${UI_ICONS.orb(16)}<span>New Friend Caught!</span></div>
      <h2 class="iw-title" style="margin-top:4px;">You caught ${escapeHtml(sp.name)}!</h2>
      <p class="iw-subtitle">${escapeHtml(sp.lore)}</p>
    `;

    const input = el("input", "iw-input") as HTMLInputElement;
    input.placeholder = `Give ${sp.name} a nickname (optional)`;
    input.value = monster.nickname ?? "";
    input.maxLength = 24;
    input.style.textAlign = "center";
    input.style.marginBottom = "14px";
    input.setAttribute("data-nickname-input", "true");

    const saveBtn = el("button", "iw-btn iw-btn-emerald", "Welcome to the Team!");
    saveBtn.type = "button";
    saveBtn.style.width = "100%";
    saveBtn.setAttribute("data-nickname-save", "true");
    const finish = () => {
      this.modalLayer.classList.add("iw-hidden");
      onDone(input.value.trim());
    };
    saveBtn.onclick = finish;
    input.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "Enter") finish();
    };

    modal.append(input, saveBtn);
    this.modalLayer.appendChild(modal);
    window.setTimeout(() => input.focus(), 40);
  }

  showBestiary(state: MonsterSaveState, selected?: OwnedMonster) {
    this.setModeVisibility("bestiary");
    const active =
      selected ??
      state.monsters.find((m) => m.id === this.selectedBestiaryId) ??
      state.monsters[0];
    this.selectedBestiaryId = active?.id ?? null;

    this.bestiaryLayer.innerHTML = "";

    // Left panel: caught team + undiscovered species tracker
    const left = el("div", "iw-bestiary-panel iw-interactive");
    const leftTitle = el("div", "iw-bestiary-panel-title");
    leftTitle.innerHTML = `<span style="display:inline-flex;align-items:center;gap:7px;">${UI_ICONS.bestiary(20)}<span>Field Bestiary</span></span><span class="iw-bestiary-count-chip">${state.discoveredSpecies.length} / ${MONSTER_SPECIES_IDS.length}</span>`;
    left.appendChild(leftTitle);

    for (const mon of state.monsters) {
      const sp = MONSTER_SPECIES[mon.speciesId];
      const item = el(
        "button",
        `iw-bestiary-item ${active?.id === mon.id ? "is-selected" : ""}`,
      );
      item.type = "button";
      item.innerHTML = `
        ${portraitHtml(mon.speciesId, "iw-bestiary-thumb")}
        <div style="flex:1;min-width:0;">
          <div style="display:flex;justify-content:space-between;align-items:baseline;gap:6px;font-family:var(--iw-font-display);font-weight:700;font-size:14.5px;">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(monsterDisplayName(mon))}</span>
            <span style="font-size:12px;color:#b85814;">Lv.${mon.level}</span>
          </div>
          <div style="font-size:11.5px;font-weight:700;color:var(--iw-ink-soft);margin-top:2px;">
            ${escapeHtml(sp.name)} · ${mon.inParty ? (mon.partySlot === 0 ? "Lead Partner" : `Party #${(mon.partySlot ?? 0) + 1}`) : "In Camp"}
          </div>
        </div>
      `;
      item.onclick = () => {
        this.selectedBestiaryId = mon.id;
        this.cb.onSelectBestiaryMonster(mon);
        this.showBestiary(state, mon);
      };
      left.appendChild(item);
    }

    // Undiscovered species silhouettes
    const missing = MONSTER_SPECIES_IDS.filter(
      (id) => !state.discoveredSpecies.includes(id),
    );
    if (missing.length > 0) {
      left.appendChild(el("div", "iw-bestiary-sep", "Still Wild in the Valley"));
      for (const id of missing) {
        const sp = MONSTER_SPECIES[id];
        const locked = el("div", "iw-bestiary-item is-locked");
        locked.innerHTML = `
          <div class="iw-bestiary-locked-thumb">${UI_ICONS.mystery(20)}</div>
          <div style="flex:1;min-width:0;">
            <div style="font-family:var(--iw-font-display);font-weight:700;font-size:14px;color:var(--iw-ink);">??? (${escapeHtml(ELEMENT_LABELS[sp.element])})</div>
            <div style="font-size:11.5px;font-weight:700;color:var(--iw-ink-soft);margin-top:1px;">Habitat: ${escapeHtml(sp.habitat)}</div>
          </div>
        `;
        left.appendChild(locked);
      }
    }

    const closeBtn = el("button", "iw-btn iw-btn-secondary", "Back to Valley");
    closeBtn.type = "button";
    closeBtn.style.marginTop = "auto";
    closeBtn.setAttribute("data-close-bestiary", "true");
    closeBtn.onclick = () => this.cb.onCloseBestiary();
    left.appendChild(closeBtn);

    // Right panel: live 3D inspection controls for selected creature
    const right = el("div", "iw-bestiary-panel iw-interactive");
    if (active) {
      const sp = MONSTER_SPECIES[active.speciesId];
      const stats = monsterStatsForLevel(active.speciesId, active.level);
      const nextXp = monsterXpForNextLevel(active.level);
      const xpPct = Math.min(100, Math.round((active.xp / Math.max(1, nextXp)) * 100));
      right.innerHTML = `
        <div class="iw-bestiary-head">
          ${portraitHtml(active.speciesId, "iw-bestiary-hero-portrait", true)}
          <div class="iw-bestiary-head-copy">
            <div class="iw-bestiary-head-row">
              <div class="iw-bestiary-name">${escapeHtml(monsterDisplayName(active))}</div>
              ${elementPillHtml(sp.element, 11)}
            </div>
            <div class="iw-bestiary-sub" title="${escapeHtml(`${sp.name} · ${sp.title} · Lv ${active.level}`)}">${escapeHtml(sp.title)} · Lv.${active.level}</div>
          </div>
        </div>
        <div class="iw-bestiary-lore">${escapeHtml(sp.lore)}</div>
        <div class="iw-stat-grid">
          <div class="iw-stat-cell">
            <span class="iw-stat-label">HP</span>
            <span class="iw-stat-val">${active.hp}/${stats.maxHp}</span>
          </div>
          <div class="iw-stat-cell">
            <span class="iw-stat-label">ATK</span>
            <span class="iw-stat-val">${stats.attack}</span>
          </div>
          <div class="iw-stat-cell">
            <span class="iw-stat-label">DEF</span>
            <span class="iw-stat-val">${stats.defense}</span>
          </div>
          <div class="iw-stat-cell">
            <span class="iw-stat-label">SPD</span>
            <span class="iw-stat-val">${stats.speed}</span>
          </div>
        </div>
        <div class="iw-xp-box">
          <div class="iw-xp-meta">
            <span>Experience</span>
            <span>${active.xp} / ${nextXp} XP</span>
          </div>
          <div class="iw-xp-track">
            <div class="iw-xp-fill" style="width:${xpPct}%"></div>
          </div>
          <div class="iw-bestiary-tip">Drag viewport to rotate 3D model · Scroll to zoom</div>
        </div>
      `;

      const animRow = el("div");
      animRow.style.display = "flex";
      animRow.style.gap = "8px";
      const castBtn = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Cast Pose");
      castBtn.type = "button";
      castBtn.style.flex = "1";
      castBtn.onclick = () => this.cb.onBestiaryAction("cast", active);
      const cheerBtn = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Cheer");
      cheerBtn.type = "button";
      cheerBtn.style.flex = "1";
      cheerBtn.onclick = () => this.cb.onBestiaryAction("cheer", active);
      animRow.append(castBtn, cheerBtn);
      right.appendChild(animRow);

      // Rename inline
      const renameRow = el("div");
      renameRow.style.display = "flex";
      renameRow.style.gap = "6px";
      const nickIn = el("input", "iw-input") as HTMLInputElement;
      nickIn.value = active.nickname ?? "";
      nickIn.placeholder = `Nickname (${sp.name})`;
      nickIn.style.padding = "7px 10px";
      nickIn.style.fontSize = "13px";
      nickIn.onkeydown = (e) => e.stopPropagation();
      const saveNick = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Rename");
      saveNick.type = "button";
      saveNick.onclick = () =>
        this.cb.onBestiaryAction("rename", active, nickIn.value.trim());
      renameRow.append(nickIn, saveNick);
      right.appendChild(renameRow);

      if (!(active.inParty && active.partySlot === 0)) {
        const leadBtn = el("button", "iw-btn iw-btn-emerald", "Make Lead Partner");
        leadBtn.type = "button";
        leadBtn.onclick = () => this.cb.onBestiaryAction("makeLead", active);
        right.appendChild(leadBtn);
      }

      if (state.xpBerries > 0) {
        const berryBtn = el("button", "iw-btn iw-btn-teal");
        berryBtn.type = "button";
        berryBtn.innerHTML = `${UI_ICONS.berry(18)}<span>Feed XP Berry (+22 XP · ${state.xpBerries} left)</span>`;
        berryBtn.onclick = () => this.cb.onBestiaryAction("feedBerry", active);
        right.appendChild(berryBtn);
      }
    } else {
      right.appendChild(
        el("div", "iw-bestiary-lore", "Catch creatures in the valley to inspect them here in 3D!"),
      );
    }

    this.bestiaryLayer.append(left, right);
  }
}
