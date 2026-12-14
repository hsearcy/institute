import {
  CLOAK_COLORS,
  ELEMENT_LABELS,
  GRADE_BANDS,
  GRADE_BAND_META,
  MAX_PARTY_SIZE,
  MONSTER_SPECIES,
  MONSTER_SPECIES_IDS,
  STARTER_SPECIES_IDS,
  getMonsterMoves,
  getNextLockedMove,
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

export interface BattleVictoryBanner {
  title: string;
  subtitle?: string;
  partnerSpeciesId?: MonsterSpeciesId;
  xpPct?: number;
  xpText?: string;
  level?: number;
  levelFlash?: boolean;
  statGains?: { maxHp: number; attack: number; defense: number; speed: number };
  learnedMoves?: MonsterMove[];
  canContinue?: boolean;
  onContinue?: () => void;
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
  victoryBanner?: BattleVictoryBanner | null;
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
  onOpenParty: () => void;
  onSwapPartySlot: (monsterId: string, slot: number | null) => void;
  onFeedBerryFromParty: (monsterId: string) => void;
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
  onBattleOpenParty: () => void;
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

function moveChipHtml(mv: MonsterMove): string {
  const th = ELEMENT_THEMES[mv.element];
  return `<span class="iw-move-chip" style="--chip-bg:${th.portraitTint};--chip-border:${th.pillBorder};--chip-text:${th.pillBorder};">${elementIconSvg(mv.element, 11)}<span>${escapeHtml(mv.name)}</span></span>`;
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

  private modalLayer: HTMLDivElement;
  private partyLayer: HTMLDivElement;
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
  private victoryXpState: {
    speciesId: MonsterSpeciesId;
    xpPct: number;
    xpText: string;
    level: number;
    levelFlash: boolean;
  } | null = null;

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
    bottomWrap.append(this.promptChip);

    const controls = el("div", "iw-controls-hint");
    controls.innerHTML =
      "<span><b>WASD</b> Move</span><span><b>Space</b> Jump</span><span><b>F</b> Battle</span><span><b>Q</b> Orb</span><span><b>P</b> Party</span><span><b>B</b> Guide</span>";

    this.exploreLayer.append(topbar, bottomWrap, controls);
    this.root.appendChild(this.exploreLayer);

    this.starterLayer = el("div", "iw-starter-hud iw-hidden");
    this.battleLayer = el("div", "iw-battle-hud iw-hidden");
    this.bestiaryLayer = el("div", "iw-bestiary-hud iw-hidden");
    this.modalLayer = el("div", "iw-modal-backdrop iw-interactive iw-hidden");
    this.partyLayer = el("div", "iw-modal-backdrop iw-interactive iw-hidden");
    this.mathLayer = el("div", "iw-math-dock iw-hidden");

    this.root.append(
      this.starterLayer,
      this.battleLayer,
      this.bestiaryLayer,
      this.modalLayer,
      this.partyLayer,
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

    const party = getPartyMonsters(state);
    const lead = party[0];
    const partyBtn = el("button", "iw-ivory-pill iw-ivory-btn");
    partyBtn.type = "button";
    partyBtn.setAttribute("data-open-party", "true");
    partyBtn.title = "Open Party Menu [P]";
    partyBtn.innerHTML = `${lead ? `<span class="iw-pill-avatar"><img src="${portraitUrl(lead.speciesId)}" alt="${escapeHtml(MONSTER_SPECIES[lead.speciesId].name)}" /></span>` : UI_ICONS.party(19)}<span class="iw-counter-val">${party.length}/${MAX_PARTY_SIZE}</span><span class="iw-counter-lbl">Party</span>`;
    partyBtn.onclick = () => this.cb.onOpenParty();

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

    this.topLeftPills.append(profBtn, partyBtn, orbPill, berryPill, dexBtn);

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
  }

  isPartyOpen(): boolean {
    return !this.partyLayer.classList.contains("iw-hidden");
  }

  closePartyMenu() {
    this.partyLayer.classList.add("iw-hidden");
    this.partyLayer.innerHTML = "";
  }

  showPartyMenu(
    state: MonsterSaveState,
    opts?: {
      mode?: "explore" | "battle";
      activeBattleId?: string;
      mustChoose?: boolean;
      onBattlePick?: (monsterId: string) => void;
    },
  ) {
    const mode = opts?.mode ?? "explore";
    const party = getPartyMonsters(state);
    const camp = state.monsters.filter((m) => !m.inParty);

    this.partyLayer.innerHTML = "";
    this.partyLayer.classList.remove("iw-hidden");

    const modal = el("div", "iw-modal iw-party-modal");
    const head = el("div", "iw-party-head");
    const headLeft = el("div");
    headLeft.innerHTML = `
      <div class="iw-brand-badge">${UI_ICONS.party(16)}<span>${mode === "battle" ? "Choose Your Next Wildling" : `Active Party · ${party.length} / ${MAX_PARTY_SIZE}`}</span></div>
      <h2 class="iw-title" style="font-size:25px;">${mode === "battle" ? "Switch Wildling" : "Your Wildling Party"}</h2>
    `;
    head.appendChild(headLeft);

    if (!opts?.mustChoose) {
      const closeBtn = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Close");
      closeBtn.type = "button";
      closeBtn.setAttribute("data-close-party", "true");
      closeBtn.onclick = () => this.closePartyMenu();
      head.appendChild(closeBtn);
    }
    modal.appendChild(head);

    const grid = el("div", "iw-party-grid");
    for (let slot = 0; slot < MAX_PARTY_SIZE; slot++) {
      const mon = party.find((m) => m.partySlot === slot) ?? party[slot];
      if (!mon || (mon.partySlot !== null && mon.partySlot !== slot)) {
        const empty = el("div", "iw-party-card is-empty");
        empty.innerHTML = `${UI_ICONS.orb(22)}<span>Slot ${slot + 1} · Empty</span>`;
        grid.appendChild(empty);
        continue;
      }

      const sp = MONSTER_SPECIES[mon.speciesId];
      const isLead = mon.partySlot === 0;
      const isActiveBattle = mode === "battle" && mon.id === opts?.activeBattleId;
      const fainted = mon.hp <= 0;
      const ratio = mon.hp / Math.max(1, mon.maxHp);
      const nextXp = monsterXpForNextLevel(mon.level);
      const xpPct = Math.min(100, Math.round((mon.xp / Math.max(1, nextXp)) * 100));
      const moves = getMonsterMoves(mon.speciesId, mon.level);
      const nextMove = getNextLockedMove(mon.speciesId, mon.level);

      const card = el(
        "div",
        `iw-party-card${isLead || isActiveBattle ? " is-lead" : ""}${fainted ? " is-fainted" : ""}`,
      );
      card.innerHTML = `
        <div class="iw-party-card-top">
          ${portraitHtml(mon.speciesId, "iw-party-card-avatar", isLead || isActiveBattle)}
          <div style="flex:1;min-width:0;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <span style="display:inline-flex;align-items:center;gap:5px;font-family:var(--iw-font-display);font-size:17px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                ${isLead ? UI_ICONS.crown(14) : ""}
                <span>${escapeHtml(monsterDisplayName(mon))}</span>
              </span>
              ${elementPillHtml(sp.element, 11)}
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;margin-top:2px;font-family:var(--iw-font-display);font-size:12px;color:var(--iw-ink-soft);">
              <span>Lv. ${mon.level} · ${escapeHtml(sp.name)}</span>
              <span class="iw-num">${mon.hp}/${mon.maxHp} HP</span>
            </div>
            <div class="iw-hp-track" style="height:9px;margin-top:4px;">
              <div class="iw-hp-fill ${hpClass(ratio)}" style="width:${Math.round(ratio * 100)}%"></div>
            </div>
            <div class="iw-battle-xp-row">
              <span class="iw-xp-tag">EXP</span>
              <div class="iw-battle-xp-track">
                <div class="iw-battle-xp-fill" style="width:${xpPct}%"></div>
              </div>
              <span style="font-size:10.5px;font-weight:800;color:var(--iw-ink-muted);font-variant-numeric:tabular-nums;">${mon.xp}/${nextXp}</span>
            </div>
          </div>
        </div>
        <div class="iw-party-card-moves">
          ${moves.map((mv) => moveChipHtml(mv)).join("")}
          ${nextMove ? `<span class="iw-move-chip is-locked-move">Next: Lv.${nextMove.learnLevel}</span>` : ""}
        </div>
      `;

      const actRow = el("div", "iw-party-card-actions");
      if (mode === "battle") {
        const sendBtn = el(
          "button",
          `iw-btn iw-btn-sm ${isActiveBattle || fainted ? "iw-btn-secondary" : "iw-btn-emerald"}`,
          isActiveBattle ? "In Battle" : fainted ? "Fainted" : "Send Out!",
        );
        sendBtn.type = "button";
        sendBtn.disabled = isActiveBattle || fainted;
        sendBtn.onclick = () => {
          this.closePartyMenu();
          opts?.onBattlePick?.(mon.id);
        };
        actRow.appendChild(sendBtn);
      } else {
        if (!isLead) {
          const leadBtn = el("button", "iw-btn iw-btn-emerald iw-btn-sm", "Make Lead");
          leadBtn.type = "button";
          leadBtn.onclick = () => this.cb.onSwapLead(mon.id);
          actRow.appendChild(leadBtn);
        } else {
          actRow.appendChild(
            el("span", "iw-pill-subtag", "Lead Wildling"),
          );
        }
        if (state.xpBerries > 0) {
          const berryBtn = el("button", "iw-btn iw-btn-teal iw-btn-sm");
          berryBtn.type = "button";
          berryBtn.innerHTML = `${UI_ICONS.berry(14)}<span>+22 XP</span>`;
          berryBtn.onclick = () => this.cb.onFeedBerryFromParty(mon.id);
          actRow.appendChild(berryBtn);
        }
        if (party.length > 1) {
          const campBtn = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Move to Camp");
          campBtn.type = "button";
          campBtn.onclick = () => this.cb.onSwapPartySlot(mon.id, null);
          actRow.appendChild(campBtn);
        }
      }
      card.appendChild(actRow);
      grid.appendChild(card);
    }
    modal.appendChild(grid);

    if (mode === "explore" && camp.length > 0) {
      const campBox = el("div", "iw-camp-section");
      campBox.appendChild(
        el("h3", "iw-section-heading", `Meadow Camp (${camp.length})`),
      );
      const campGrid = el("div", "iw-camp-grid");
      const usedSlots = new Set(party.map((m) => m.partySlot));
      const freeSlot =
        Array.from({ length: MAX_PARTY_SIZE }, (_, i) => i).find(
          (s) => !usedSlots.has(s),
        ) ?? null;

      for (const mon of camp) {
        const sp = MONSTER_SPECIES[mon.speciesId];
        const row = el("div", "iw-party-card");
        row.style.padding = "8px 10px";
        row.innerHTML = `
          <div class="iw-party-card-top">
            ${portraitHtml(mon.speciesId, "iw-bestiary-thumb")}
            <div style="flex:1;min-width:0;">
              <div style="font-family:var(--iw-font-display);font-size:14.5px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(monsterDisplayName(mon))}</div>
              <div style="font-size:11.5px;font-weight:700;color:var(--iw-ink-soft);">Lv.${mon.level} · ${escapeHtml(sp.name)}</div>
            </div>
          </div>
        `;
        const addBtn = el(
          "button",
          "iw-btn iw-btn-emerald iw-btn-sm",
          freeSlot !== null ? "Add to Party" : "Swap Into Slot 6",
        );
        addBtn.type = "button";
        addBtn.onclick = () =>
          this.cb.onSwapPartySlot(mon.id, freeSlot !== null ? freeSlot : MAX_PARTY_SIZE - 1);
        row.appendChild(addBtn);
        campGrid.appendChild(row);
      }
      campBox.appendChild(campGrid);
      modal.appendChild(campBox);
    }

    this.partyLayer.appendChild(modal);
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
    const pNextXp = monsterXpForNextLevel(b.player.level);
    const pXpPct = Math.min(100, Math.round((b.player.xp / Math.max(1, pNextXp)) * 100));
    pCard.innerHTML = `
      ${portraitHtml(b.player.speciesId, "iw-battle-portrait")}
      <div class="iw-status-body">
        <div class="iw-status-head">
          <span class="iw-status-name">${escapeHtml(monsterDisplayName(b.player))}</span>
          ${elementPillHtml(pSp.element, 12)}
        </div>
        <div class="iw-status-lv" data-battle-lv="true">Lv. ${b.player.level}</div>
        <div class="iw-battle-hp-row">
          <div class="iw-hp-track iw-battle-hp-track">
            <div class="iw-hp-ghost" data-ghost="player" style="width:${pGhostStart}%"></div>
            <div class="iw-hp-fill ${hpClass(pRatio)}" data-battle-hp-fill="true" style="width:${pPct}%"></div>
          </div>
          <span class="iw-hp-num" data-battle-hp-num="true">${b.player.hp}/${b.player.maxHp}</span>
        </div>
        <div class="iw-battle-xp-row">
          <span class="iw-xp-tag">EXP</span>
          <div class="iw-battle-xp-track">
            <div class="iw-battle-xp-fill" data-battle-xp-fill="true" style="width:${pXpPct}%"></div>
          </div>
          <span class="iw-xp-num" data-battle-xp-text="true">${b.player.xp}/${pNextXp}</span>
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
    if (b.wildHp > 0) {
      wWrap.appendChild(
        el("div", "iw-ribbon-tag iw-ribbon-catch iw-num", `Catch ${b.catchPercent}%`),
      );
    }

    topRow.append(pWrap, wWrap);
    this.lastPlayerHpPct = pPct;
    this.lastWildHpPct = wildPct;
    requestAnimationFrame(() => {
      const pg = pCard.querySelector<HTMLElement>('[data-ghost="player"]');
      if (pg) pg.style.width = `${pPct}%`;
      const wg = wCard.querySelector<HTMLElement>('[data-ghost="wild"]');
      if (wg) wg.style.width = `${wildPct}%`;
    });

    // Bottom combat dock OR Post-Battle Victory/XP Dialogue Box
    const bottomCol = el("div", "iw-battle-bottom");
    bottomCol.setAttribute("data-battle-bottom", "true");

    if (b.victoryBanner) {
      this.victoryXpState = {
        speciesId: b.victoryBanner.partnerSpeciesId ?? b.player.speciesId,
        xpPct: b.victoryBanner.xpPct ?? pXpPct,
        xpText: b.victoryBanner.xpText ?? `${b.player.xp}/${pNextXp}`,
        level: b.victoryBanner.level ?? b.player.level,
        levelFlash: Boolean(b.victoryBanner.levelFlash),
      };
      bottomCol.appendChild(this.buildVictoryBox(b.victoryBanner));
    } else {
      this.victoryXpState = null;
      if (b.statusText) {
        const banner = el("div", "iw-battle-banner", b.statusText);
        bottomCol.appendChild(banner);
      }

      const actions = el("div", "iw-battle-actions iw-interactive");
      const knownMoves = getMonsterMoves(b.player.speciesId, b.player.level);
      const moveGrid = el(
        "div",
        `iw-move-grid${knownMoves.length >= 3 ? " is-quad" : ""}`,
      );
      for (const mv of knownMoves) {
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
            <span class="iw-move-sub">${ELEMENT_LABELS[mv.element]} · ${mv.power}</span>
          </span>
        `;
        btn.onclick = () => this.cb.onBattleMove(mv);
        moveGrid.appendChild(btn);
      }
      actions.appendChild(moveGrid);

      const utilRow = el("div", "iw-battle-utility");

      // Round glossy Capture Orb button with overlapping ×count badge
      const orbBtn = el("button", "iw-orb-btn");
      orbBtn.type = "button";
      orbBtn.disabled = b.busy || b.orbs <= 0;
      orbBtn.title = `Throw Capture Orb (${b.orbs} left)`;
      orbBtn.setAttribute("aria-label", `Capture Orb (${b.orbs})`);
      orbBtn.setAttribute("data-battle-orb", "true");
      orbBtn.innerHTML = `${UI_ICONS.orb(44)}<span class="iw-orb-count">×${b.orbs}</span>`;
      orbBtn.onclick = () => this.cb.onBattleOrb();
      utilRow.appendChild(orbBtn);

      const aliveAlternates = b.party.filter(
        (m) => m.id !== b.player.id && m.hp > 0,
      );
      if (b.party.length > 1) {
        const partyBtn = el("button", "iw-run-btn iw-swap-btn");
        partyBtn.type = "button";
        partyBtn.disabled = b.busy || aliveAlternates.length === 0;
        partyBtn.setAttribute("data-battle-party", "true");
        partyBtn.title = "Switch Wildling from your party";
        partyBtn.innerHTML = `${UI_ICONS.party(20)}<span>Party</span>`;
        partyBtn.onclick = () => this.cb.onBattleOpenParty();
        utilRow.appendChild(partyBtn);
      }

      const runBtn = el("button", "iw-run-btn");
      runBtn.type = "button";
      runBtn.disabled = b.busy;
      runBtn.innerHTML = `${UI_ICONS.run(18)}<span>Run</span>`;
      runBtn.onclick = () => this.cb.onBattleRun();
      utilRow.appendChild(runBtn);

      actions.appendChild(utilRow);
      bottomCol.appendChild(actions);
    }
    this.battleLayer.append(topRow, bottomCol);
  }

  private buildVictoryBox(banner: BattleVictoryBanner): HTMLDivElement {
    const box = el("div", "iw-victory-box iw-interactive");
    const xpState = this.victoryXpState;
    const row = el("div", "iw-victory-row");

    const lead = el("div", "iw-victory-lead");
    const spId = banner.partnerSpeciesId ?? xpState?.speciesId;
    if (spId) {
      lead.insertAdjacentHTML("beforeend", portraitHtml(spId, "iw-victory-portrait", true));
    }
    const copy = el("div", "iw-victory-copy");
    copy.appendChild(el("div", "iw-victory-text", banner.title));
    copy.appendChild(el("div", "iw-victory-sub", banner.subtitle ?? ""));
    lead.appendChild(copy);
    row.appendChild(lead);

    const actionSlot = el("div", "iw-victory-action-slot");
    if (banner.canContinue && banner.onContinue) {
      const contBtn = el("button", "iw-btn iw-btn-emerald", "Continue");
      contBtn.type = "button";
      contBtn.setAttribute("data-battle-continue", "true");
      contBtn.onclick = () => banner.onContinue?.();
      actionSlot.appendChild(contBtn);
    }
    row.appendChild(actionSlot);
    box.appendChild(row);

    // Prominent real-time EXP bar right in the bottom Victory Box (where the player's eyes look!)
    const xpPct = banner.xpPct ?? xpState?.xpPct ?? 0;
    const xpText = banner.xpText ?? xpState?.xpText ?? "";
    const lv = banner.level ?? xpState?.level;
    const flash = banner.levelFlash ?? xpState?.levelFlash ?? false;
    if (lv !== undefined) {
      const xpWrap = el("div", "iw-victory-xp-wrap");
      xpWrap.innerHTML = `
        <span class="iw-victory-lv-badge" data-victory-lv="true">Lv. ${lv}</span>
        <span class="iw-xp-tag">EXP</span>
        <div class="iw-victory-xp-track">
          <div class="iw-victory-xp-fill${flash ? " is-level-flash" : ""}" data-victory-xp-fill="true" style="width:${Math.max(0, Math.min(100, xpPct)).toFixed(2)}%"></div>
        </div>
        <span class="iw-victory-xp-num" data-victory-xp-text="true">${escapeHtml(xpText)}</span>
      `;
      box.appendChild(xpWrap);
    }

    const pills = el("div", "iw-victory-pills");
    if (banner.statGains) {
      const g = banner.statGains;
      if (g.maxHp > 0) pills.appendChild(el("span", "iw-stat-gain-pill", `HP +${g.maxHp}`));
      if (g.attack > 0) pills.appendChild(el("span", "iw-stat-gain-pill", `ATK +${g.attack}`));
      if (g.defense > 0) pills.appendChild(el("span", "iw-stat-gain-pill", `DEF +${g.defense}`));
      if (g.speed > 0) pills.appendChild(el("span", "iw-stat-gain-pill", `SPD +${g.speed}`));
    }
    if (banner.learnedMoves && banner.learnedMoves.length > 0) {
      for (const mv of banner.learnedMoves) {
        const th = ELEMENT_THEMES[mv.element];
        const chip = el("span", "iw-el-pill");
        chip.style.setProperty("--el-bg", th.pillBg);
        chip.style.setProperty("--el-border", th.pillBorder);
        chip.style.setProperty("--el-text", th.pillText);
        chip.innerHTML = `${elementIconSvg(mv.element, 12)}<span>NEW: ${escapeHtml(mv.name)}</span>`;
        pills.appendChild(chip);
      }
    }
    if (pills.childElementCount === 0) pills.classList.add("iw-hidden");
    box.appendChild(pills);
    return box;
  }

  /** Smoothly updates BOTH the top Battle Plaque EXP bar AND the bottom Victory Box EXP bar in lockstep! */
  updateBattleXpBar(opts: {
    xpPct: number;
    xpText?: string;
    level?: number;
    hp?: number;
    maxHp?: number;
    levelFlash?: boolean;
    pulseCard?: boolean;
  }) {
    const pctStr = `${Math.max(0, Math.min(100, opts.xpPct)).toFixed(2)}%`;
    if (this.victoryXpState) {
      this.victoryXpState.xpPct = opts.xpPct;
      if (opts.xpText !== undefined) this.victoryXpState.xpText = opts.xpText;
      if (opts.level !== undefined) this.victoryXpState.level = opts.level;
      if (opts.levelFlash !== undefined) this.victoryXpState.levelFlash = opts.levelFlash;
    }

    const fills = this.battleLayer.querySelectorAll<HTMLElement>(
      '[data-battle-xp-fill="true"], [data-victory-xp-fill="true"]',
    );
    for (const fill of fills) {
      fill.classList.toggle("is-level-flash", Boolean(opts.levelFlash));
      fill.style.width = pctStr;
    }
    if (opts.xpText !== undefined) {
      const txts = this.battleLayer.querySelectorAll<HTMLElement>(
        '[data-battle-xp-text="true"], [data-victory-xp-text="true"]',
      );
      for (const txt of txts) txt.textContent = opts.xpText;
    }
    if (opts.level !== undefined) {
      const lvs = this.battleLayer.querySelectorAll<HTMLElement>(
        '[data-battle-lv="true"], [data-victory-lv="true"]',
      );
      for (const lvEl of lvs) lvEl.textContent = `Lv. ${opts.level}`;
    }
    if (opts.hp !== undefined && opts.maxHp !== undefined) {
      const hpNum = this.battleLayer.querySelector<HTMLElement>('[data-battle-hp-num="true"]');
      if (hpNum) hpNum.textContent = `${opts.hp}/${opts.maxHp}`;
      const hpFill = this.battleLayer.querySelector<HTMLElement>('[data-battle-hp-fill="true"]');
      if (hpFill) {
        const ratio = opts.hp / Math.max(1, opts.maxHp);
        hpFill.style.width = `${Math.round(ratio * 100)}%`;
        hpFill.className = `iw-hp-fill ${hpClass(ratio)}`;
      }
    }
    if (opts.pulseCard) {
      const card = this.battleLayer.querySelector<HTMLElement>(".iw-status-player");
      if (card) {
        card.classList.remove("iw-card-levelup");
        void card.offsetWidth;
        card.classList.add("iw-card-levelup");
      }
      const vbox = this.battleLayer.querySelector<HTMLElement>(".iw-victory-box");
      if (vbox) {
        vbox.classList.remove("iw-card-levelup");
        void vbox.offsetWidth;
        vbox.classList.add("iw-card-levelup");
      }
    }
  }

  /** Updates the victory box text/pills/button in-place so the bottom EXP bar never flickers! */
  setBattleVictoryBanner(banner: BattleVictoryBanner) {
    const bottom = this.battleLayer.querySelector<HTMLElement>('[data-battle-bottom="true"]');
    if (!bottom) return;
    const existing = bottom.querySelector<HTMLElement>(".iw-victory-box");
    if (!existing) {
      bottom.innerHTML = "";
      bottom.appendChild(this.buildVictoryBox(banner));
      return;
    }
    const titleEl = existing.querySelector<HTMLElement>(".iw-victory-text");
    if (titleEl) titleEl.textContent = banner.title;
    const subEl = existing.querySelector<HTMLElement>(".iw-victory-sub");
    if (subEl) subEl.textContent = banner.subtitle ?? "";

    const actionSlot = existing.querySelector<HTMLElement>(".iw-victory-action-slot");
    if (actionSlot) {
      actionSlot.innerHTML = "";
      if (banner.canContinue && banner.onContinue) {
        const contBtn = el("button", "iw-btn iw-btn-emerald", "Continue");
        contBtn.type = "button";
        contBtn.setAttribute("data-battle-continue", "true");
        contBtn.onclick = () => banner.onContinue?.();
        actionSlot.appendChild(contBtn);
      }
    }

    const pills = existing.querySelector<HTMLElement>(".iw-victory-pills");
    if (pills) {
      pills.innerHTML = "";
      if (banner.statGains) {
        const g = banner.statGains;
        if (g.maxHp > 0) pills.appendChild(el("span", "iw-stat-gain-pill", `HP +${g.maxHp}`));
        if (g.attack > 0) pills.appendChild(el("span", "iw-stat-gain-pill", `ATK +${g.attack}`));
        if (g.defense > 0) pills.appendChild(el("span", "iw-stat-gain-pill", `DEF +${g.defense}`));
        if (g.speed > 0) pills.appendChild(el("span", "iw-stat-gain-pill", `SPD +${g.speed}`));
      }
      if (banner.learnedMoves && banner.learnedMoves.length > 0) {
        for (const mv of banner.learnedMoves) {
          const th = ELEMENT_THEMES[mv.element];
          const chip = el("span", "iw-el-pill");
          chip.style.setProperty("--el-bg", th.pillBg);
          chip.style.setProperty("--el-border", th.pillBorder);
          chip.style.setProperty("--el-text", th.pillText);
          chip.innerHTML = `${elementIconSvg(mv.element, 12)}<span>NEW: ${escapeHtml(mv.name)}</span>`;
          pills.appendChild(chip);
        }
      }
      pills.classList.toggle("iw-hidden", pills.childElementCount === 0);
    }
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
      const knownMoves = getMonsterMoves(active.speciesId, active.level);
      const nextMove = getNextLockedMove(active.speciesId, active.level);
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
        <div class="iw-bestiary-moves">${knownMoves.map((mv) => moveChipHtml(mv)).join("")}${nextMove ? `<span class="iw-move-chip is-locked-move">Next: Lv.${nextMove.learnLevel}</span>` : ""}</div>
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
