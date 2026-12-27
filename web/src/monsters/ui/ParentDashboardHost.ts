import {
  CLOAK_COLORS,
  MATH_CURRICULUM_ID,
  type CurriculumGraphSummary,
  type DeletedMonsterProfile,
  type MonsterSaveState,
  type State,
  type TopicTimeline,
} from "@institute/shared";
import { renderParentJournal } from "../../rpg/parentJournalView";
import {
  renderTopicTimelineDetail,
  renderTopicTimelinePanel,
} from "../../rpg/topicTimelineView";
import type {
  TimelineFilter,
  TimelineOptions,
  TimelineSort,
  TimelineWindow,
} from "../../rpg/topicTimelineModel";
import { buildVoyage, type Voyage } from "../../rpg/masteryMapModel";
import type { Mastery } from "../../rpg/tutor";
import type { MathGateClient } from "../MathGateClient";
import { openKnowledgeGraphModal } from "./KnowledgeGraphModal";
import {
  pickInitialWatershedTopic,
  renderWatershedPanel,
  syncWatershedLensConnectors,
} from "./WatershedMapView";
import "../../rpg/parent-journal.css";
import "../../rpg/topic-timeline.css";
import "./watershed-map.css";

type ParentPanel = "parent" | "topic-timeline" | "mastery-map";

/**
 * Hosts the original Institute Parent Learning Journal inside Wildreach:
 * - Learning Path (topological domains, speed goals, help counts, prereqs, assessment prompts)
 * - Math Records (14-day bar chart + 6 stat tiles + encouragement banner)
 * - Daily Quests & Parent Reward Redemptions (Crazy Coins & Dimes)
 * - Chronological Topic Timeline (interactive Gantt + day-by-day practice log)
 * - Interactive Wildreach Skill Watershed + Focus Lens (topic rivers + 3 column causal inspector)
 */
export class ParentDashboardHost {
  private shell: HTMLDivElement;
  private root: HTMLDivElement;
  private content: HTMLDivElement;
  private client: MathGateClient;
  private state: MonsterSaveState;
  private onClose: () => void;
  private onCurriculumChanged?: (curriculumId: string) => void;

  private panel: ParentPanel = "parent";
  private disposed = false;
  private masteryData: Mastery | null = null;
  private availableGraphs: CurriculumGraphSummary[] = [];
  private switchingCurriculum = false;
  private curriculumNotice: string | null = null;
  private watershedVoyage: Voyage | null = null;
  private watershedSelectedId: string | null = null;
  private watershedTrayOpen = false;
  private activeSubgraphId: string | null = null;
  private subgraphRoadmapOpen = true;
  private expandingTopicId: string | null = null;
  private watershedNotice: string | null = null;
  private watershedResizeObserver: ResizeObserver | null = null;
  private disposeModal: (() => void) | null = null;
  private deletedProfiles: DeletedMonsterProfile[] = [];
  private restoreNotice: string | null = null;
  private restoringProfileId: string | null = null;
  private timelineData: TopicTimeline | null = null;
  private timelineOptions: TimelineOptions = {
    filter: "all",
    sort: "longest",
    window: "all",
  };
  private timelineSelectedId: string | null = null;

  constructor(
    container: HTMLElement,
    client: MathGateClient,
    state: MonsterSaveState,
    onClose: () => void,
    onCurriculumChanged?: (curriculumId: string) => void,
  ) {
    this.client = client;
    this.state = state;
    this.onClose = onClose;
    this.onCurriculumChanged = onCurriculumChanged;

    this.shell = document.createElement("div");
    this.shell.id = "rpg-ui";
    this.shell.className = "iw-parent-legacy-shell";
    this.shell.dataset.panel = "parent";

    this.root = document.createElement("div");
    this.root.className = "iw-parent-legacy-dialog rpg-dialog";
    this.root.setAttribute("data-parent-dashboard", "true");
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-modal", "true");
    this.root.setAttribute("aria-labelledby", "rpg-dialog-title");

    this.content = document.createElement("div");
    this.content.id = "rpg-dialog-content";
    this.content.className = "iw-parent-legacy-content";
    this.root.appendChild(this.content);
    this.shell.appendChild(this.root);
    container.appendChild(this.shell);

    this.root.addEventListener("click", this.handleClick);
    this.root.addEventListener("change", this.handleChange);
    void this.showParent();
  }

  private currentCurriculumId(): string {
    return (
      this.masteryData?.curriculumId ??
      this.state.curriculumId ??
      MATH_CURRICULUM_ID
    );
  }

  private isCustomCurriculum(): boolean {
    return this.currentCurriculumId() !== MATH_CURRICULUM_ID;
  }

  private adaptCopy(html: string): string {
    let out = html
      .replaceAll(
        "Days you mined at least one gem",
        "Days you solved at least one problem",
      )
      .replaceAll("Open the voyage map", "Open skill map");
    if (this.isCustomCurriculum()) {
      const title = this.masteryData?.curriculumTitle || "Knowledge Graph";
      out = out
        .replaceAll("PARENT JOURNAL", "LEARNING JOURNAL")
        .replaceAll("MATH MASTERY", this.escapeText(title.toUpperCase()))
        .replaceAll("Math records", "Study records")
        .replaceAll("Could not load math records.", "Could not load study records.")
        .replaceAll(
          "No math topics are available yet.",
          "No topics are available yet.",
        )
        .replaceAll(
          "See what he knows, what he is practicing, and what comes next.",
          "Track your mastery, active recall progress, and what unlocks next.",
        )
        .replaceAll("<strong>Ask him</strong>", "<strong>Check recall</strong>")
        .replaceAll(
          "See how long he has been on each topic, which days he practiced it, and how much active time he spent.",
          "See how long you spent on each topic, which days you studied, and active recall fluency.",
        )
        .replaceAll(
          "Once he answers his first problem",
          "Once you complete your first recall check",
        );
      return out;
    }
    if (this.state.gender === "girl") {
      out = out
        .replaceAll("See what he knows, what he is practicing, and what comes next.", "See what she knows, what she is practicing, and what comes next.")
        .replaceAll("<strong>Ask him</strong>", "<strong>Ask her</strong>")
        .replaceAll(
          "See how long he has been on each topic, which days he practiced it, and how much active time he spent.",
          "See how long she has been on each topic, which days she practiced it, and how much active time she spent.",
        )
        .replaceAll("Once he answers his first problem", "Once she answers her first problem");
    }
    return out;
  }

  private disposeWatershed() {
    this.watershedResizeObserver?.disconnect();
    this.watershedResizeObserver = null;
  }

  private async showParent() {
    this.disposeWatershed();
    this.panel = "parent";
    this.shell.dataset.panel = "parent";
    this.root.dataset.parentView = "parent";
    this.root.scrollTop = 0;
    this.content.innerHTML = `<div class="rpg-parent-journal"><header class="rpg-journal-heading"><p class="rpg-eyebrow">PARENT JOURNAL · ${this.state.name}</p><h2 id="rpg-dialog-title">The learning journey</h2><p>Loading learning progress...</p></header></div>`;

    const [{ mastery, legacy }, deletedProfiles, graphs] = await Promise.all([
      this.client.fetchLegacyParentBundle(
        this.state.profileId,
        this.state.name,
      ),
      this.client.listDeletedProfiles(),
      this.client.listCurriculumGraphs().catch(() => [] as CurriculumGraphSummary[]),
    ]);
    if (this.disposed || this.panel !== "parent") return;
    this.masteryData = mastery;
    this.deletedProfiles = deletedProfiles;
    if (graphs.length > 0) this.availableGraphs = graphs;

    const rawHtml = renderParentJournal(
      this.state.name,
      mastery,
      legacy,
      this.state.battlesWon,
    );

    // Streamline the Parent Journal for Wildreach:
    // - Replace legacy gems/coins/dimes/expeditions strip with clean math-only stats
    // - Remove the legacy Daily Quests & Crazy Coin / Dime redemption drawer (daily quests now live with town villagers!)
    // - Open Math Records by default so the 14-day chart & stat tiles are visible immediately
    const topics = mastery?.topics ?? [];
    const masteredCount = topics.filter((t) => t.unlocked && t.state === "mastered").length;
    const practicingCount = topics.filter((t) => t.unlocked && t.state === "practicing").length;
    const readyCount = topics.filter((t) => t.unlocked && t.state === "unstarted").length;
    const solvedToday = legacy?.daily?.today ?? 0;
    const dayStreak = legacy?.daily?.stats.currentStreakDays ?? 0;

    const cleanStatsHtml = `<div class="rpg-journal-stats"><span><b>${mastery ? masteredCount : "..."}</b>topics mastered</span><span><b>${mastery ? practicingCount : "..."}</b>practicing</span><span><b>${mastery ? readyCount : "..."}</b>ready next</span><span><b>${legacy ? solvedToday : "..."}</b>solved today</span><span><b>${legacy ? dayStreak : "..."}</b>day streak</span></div>`;

    const closeHtml = `<button type="button" class="iw-btn iw-btn-secondary iw-btn-sm iw-parent-top-close" data-action="close">Close</button>`;
    const deletedSectionHtml = this.renderDeletedProfilesSection(false);
    const switcherHtml = this.renderCurriculumSwitcherHtml();
    const newGraphBtnHtml = `<button type="button" data-action="new-graph">+ New Topic Graph</button>`;
    const html = this.adaptCopy(rawHtml)
      .replace('<header class="rpg-journal-heading">', `<header class="rpg-journal-heading">${closeHtml}`)
      .replace(/<div class="rpg-journal-stats">[\s\S]*?<\/div>/, `${switcherHtml}${cleanStatsHtml}`)
      .replace(/<details class="rpg-journal-rewards">[\s\S]*?<\/details>/, "")
      .replace(
        '<details class="rpg-journal-rewards rpg-journal-records">',
        '<details class="rpg-journal-rewards rpg-journal-records" open>',
      )
      .replace(
        '<button data-action="mastery-map">Open skill map</button>',
        `${newGraphBtnHtml}<button data-action="mastery-map">Open skill map</button>`,
      )
      .replace(
        '<footer class="rpg-button-row">',
        `${deletedSectionHtml}<footer class="rpg-button-row">`,
      );
    this.content.innerHTML = html;
  }

  private renderCurriculumSwitcherHtml(): string {
    const curId = this.currentCurriculumId();
    const list =
      this.availableGraphs.length > 0
        ? this.availableGraphs
        : [
            {
              graphId: MATH_CURRICULUM_ID,
              title: "Wildreach Math",
              topicCount: 122,
              readySubgraphs: 0,
              totalSubgraphs: 0,
            } as CurriculumGraphSummary,
          ];
    const hasCurrent = list.some((g) => g.graphId === curId);
    const options = hasCurrent
      ? list
      : [
          ...list,
          {
            graphId: curId,
            title: this.masteryData?.curriculumTitle || curId,
            topicCount: this.masteryData?.topics.length ?? 0,
            readySubgraphs: 0,
            totalSubgraphs: 0,
          } as CurriculumGraphSummary,
        ];
    const optionsHtml = options
      .map((g) => {
        const selected = g.graphId === curId ? " selected" : "";
        const subInfo =
          g.totalSubgraphs > 0
            ? ` (${g.readySubgraphs}/${g.totalSubgraphs} modules, ${g.topicCount} topics)`
            : ` (${g.topicCount} topics)`;
        return `<option value="${this.escapeText(g.graphId)}"${selected}>${this.escapeText(g.title)}${this.escapeText(subInfo)}</option>`;
      })
      .join("");
    const noticeHtml = this.curriculumNotice
      ? `<div class="iw-parent-curriculum-notice">${this.escapeText(this.curriculumNotice)}</div>`
      : "";
    return `
      <div class="iw-parent-curriculum-bar" data-curriculum-switcher="true">
        <div class="iw-parent-curriculum-row">
          <label class="iw-parent-curriculum-label" for="iw-parent-curriculum-select">Learning Track</label>
          <select id="iw-parent-curriculum-select" class="iw-parent-curriculum-select" data-curriculum-select="true"${this.switchingCurriculum ? " disabled" : ""}>
            ${optionsHtml}
          </select>
          <button type="button" class="iw-btn iw-btn-secondary iw-btn-sm" data-action="new-graph">+ New Graph</button>
        </div>
        <p class="iw-parent-curriculum-hint">Progress is saved separately for each track, so switching never erases past mastery.</p>
        ${noticeHtml}
      </div>
    `;
  }

  private async switchProfileCurriculum(nextGraphId: string) {
    const cleanId = nextGraphId.trim() || MATH_CURRICULUM_ID;
    if (this.switchingCurriculum || cleanId === this.currentCurriculumId()) return;
    this.switchingCurriculum = true;
    this.curriculumNotice = "Switching learning track...";
    const selectEl = this.content.querySelector<HTMLSelectElement>("[data-curriculum-select]");
    if (selectEl) selectEl.disabled = true;
    try {
      await this.client.setProfileCurriculum(this.state.profileId, cleanId);
      if (this.disposed) return;
      this.state.curriculumId = cleanId;
      this.activeSubgraphId = null;
      this.watershedSelectedId = null;
      this.onCurriculumChanged?.(cleanId);
      const chosen = this.availableGraphs.find((g) => g.graphId === cleanId);
      this.curriculumNotice = `Switched ${this.state.name} to ${chosen?.title || cleanId}!`;
      if (this.panel === "mastery-map") {
        await this.showMasteryMap();
      } else {
        await this.showParent();
      }
    } catch (err) {
      if (this.disposed) return;
      this.curriculumNotice =
        err instanceof Error
          ? err.message
          : "Could not switch learning track right now.";
      await this.showParent();
    } finally {
      this.switchingCurriculum = false;
    }
  }

  private handleChange = (event: Event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (target.matches("[data-curriculum-select]")) {
      const sel = target as HTMLSelectElement;
      void this.switchProfileCurriculum(sel.value);
    }
  };

  private escapeText(value: string): string {
    return value
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  private renderDeletedProfilesSection(openByDefault: boolean): string {
    const count = this.deletedProfiles.length;
    const countBadge =
      count > 0
        ? ` <span class="iw-parent-deleted-count">${count}</span>`
        : "";
    const noticeHtml = this.restoreNotice
      ? `<div class="iw-parent-restore-banner" data-parent-restore-banner="true">${this.escapeText(this.restoreNotice)}</div>`
      : "";
    const listHtml =
      count === 0
        ? `<p class="iw-parent-deleted-empty">No deleted profiles right now. Any deleted explorer stays tucked safely here for 30 days before permanent removal.</p>`
        : `<div class="iw-parent-deleted-list">${this.deletedProfiles
            .map((p) => {
              const swatch =
                CLOAK_COLORS.find((c) => c.id === p.cloakColor)?.hex ??
                "#4d7c5d";
              const stats: string[] = [];
              if (p.monsterCount > 0) {
                stats.push(
                  `${p.monsterCount} Wildling${p.monsterCount === 1 ? "" : "s"}`,
                );
              }
              if ((p.badgesCount ?? 0) > 0) {
                stats.push(
                  `${p.badgesCount} Badge${p.badgesCount === 1 ? "" : "s"}`,
                );
              }
              const daysLabel =
                p.daysRemaining === 1
                  ? "1 day left before permanent removal"
                  : `${p.daysRemaining} days left before permanent removal`;
              const metaLine =
                stats.length > 0
                  ? `${stats.join(" · ")} · ${daysLabel}`
                  : daysLabel;
              const isBusy = this.restoringProfileId === p.profileId;
              return `
                <div class="iw-parent-deleted-row" data-deleted-profile-row="${this.escapeText(p.profileId)}">
                  <div class="iw-parent-deleted-info">
                    <div class="iw-parent-deleted-name">
                      <span class="iw-swatch" style="background:${swatch}"></span>
                      <span>${this.escapeText(p.name)}</span>
                    </div>
                    <div class="iw-parent-deleted-meta">${this.escapeText(metaLine)}</div>
                  </div>
                  <button
                    type="button"
                    class="iw-btn iw-btn-emerald iw-btn-sm"
                    data-restore-profile="${this.escapeText(p.profileId)}"
                    ${isBusy ? "disabled" : ""}
                  >${isBusy ? "Restoring..." : "Restore Profile"}</button>
                </div>
              `;
            })
            .join("")}</div>`;

    return `
      <details class="rpg-journal-rewards iw-parent-deleted-drawer" data-parent-deleted-drawer="true"${openByDefault ? " open" : ""}>
        <summary>Recently Deleted Profiles${countBadge}</summary>
        <div class="iw-parent-deleted-body">
          <p class="iw-parent-deleted-hint">Deleted profiles are hidden from the explorer screen and kept here for 30 days in case they need to be rescued.</p>
          ${noticeHtml}
          ${listHtml}
        </div>
      </details>
    `;
  }

  private refreshDeletedProfilesDrawer(keepOpen = true) {
    const existing = this.content.querySelector<HTMLElement>(
      "[data-parent-deleted-drawer]",
    );
    if (!existing) return;
    const temp = document.createElement("div");
    temp.innerHTML = this.renderDeletedProfilesSection(keepOpen);
    const next = temp.firstElementChild;
    if (next) {
      existing.replaceWith(next);
    }
  }

  private async handleRestoreProfile(profileId: string) {
    if (this.restoringProfileId) return;
    this.restoringProfileId = profileId;
    this.restoreNotice = null;
    this.refreshDeletedProfilesDrawer(true);
    try {
      const res = await this.client.restoreProfile(profileId);
      if (this.disposed) return;
      this.deletedProfiles = res.deletedProfiles;
      this.restoreNotice = `Restored ${res.restoredName}! They are back on the explorer screen.`;
    } catch (err) {
      if (this.disposed) return;
      this.restoreNotice =
        err instanceof Error && err.message
          ? err.message
          : "Could not restore this profile right now.";
    } finally {
      this.restoringProfileId = null;
      if (!this.disposed) {
        this.refreshDeletedProfilesDrawer(true);
      }
    }
  }

  private async showTopicTimeline() {
    this.disposeWatershed();
    this.panel = "topic-timeline";
    this.shell.dataset.panel = "topic-timeline";
    this.root.dataset.parentView = "topic-timeline";
    this.root.scrollTop = 0;
    this.content.innerHTML = `<div class="rpg-tl"><header class="rpg-tl-heading"><p class="rpg-eyebrow">PARENT JOURNAL · ${this.state.name}</p><h2 id="rpg-dialog-title">Topic timeline</h2><p>Charting time on each topic...</p></header></div>`;

    const timeline = await this.client.fetchTopicTimeline(this.state.profileId);
    if (this.disposed || this.panel !== "topic-timeline") return;
    this.timelineData = timeline;
    if (
      timeline &&
      (!this.timelineSelectedId ||
        !timeline.topics.some((t) => t.id === this.timelineSelectedId))
    ) {
      this.timelineSelectedId = timeline.topics[0]?.id ?? null;
    }
    this.renderTopicTimeline();
  }

  private renderTopicTimeline() {
    if (this.disposed || this.panel !== "topic-timeline") return;
    const closeHtml = `<button type="button" class="iw-btn iw-btn-secondary iw-btn-sm iw-parent-top-close" data-action="close">Close</button>`;
    this.content.innerHTML = this.adaptCopy(
      renderTopicTimelinePanel(
        this.state.name,
        this.timelineData,
        this.timelineOptions,
        this.timelineSelectedId,
      ),
    ).replace('<header class="rpg-tl-heading">', `<header class="rpg-tl-heading">${closeHtml}`);
  }

  private selectTimelineTopic(id: string) {
    if (this.disposed || this.panel !== "topic-timeline" || !this.timelineData) return;
    this.timelineSelectedId = id;
    this.content
      .querySelectorAll<HTMLButtonElement>("[data-timeline-topic]")
      .forEach((row) => {
        const active = row.dataset.timelineTopic === id;
        row.classList.toggle("selected", active);
        row.setAttribute("aria-pressed", String(active));
      });
    const detail = this.content.querySelector<HTMLElement>("[data-timeline-detail]");
    if (detail) {
      const entry = this.timelineData.topics.find((t) => t.id === id) ?? null;
      detail.innerHTML = renderTopicTimelineDetail(entry, this.timelineData);
    }
  }

  private rebuildWatershedVoyage() {
    if (!this.masteryData) {
      this.watershedVoyage = null;
      this.watershedSelectedId = null;
      return;
    }
    const allTopics = this.masteryData.topics ?? [];
    const filteredTopics = this.activeSubgraphId
      ? allTopics.filter((t) => t.subgraphId === this.activeSubgraphId)
      : allTopics;
    this.watershedVoyage = buildVoyage(filteredTopics);
    if (
      !this.watershedSelectedId ||
      !this.watershedVoyage.topics.some((t) => t.id === this.watershedSelectedId)
    ) {
      this.watershedSelectedId =
        pickInitialWatershedTopic(this.watershedVoyage)?.id ?? null;
    }
  }

  private async showMasteryMap() {
    this.disposeWatershed();
    this.panel = "mastery-map";
    this.shell.dataset.panel = "mastery-map";
    this.root.dataset.parentView = "mastery-map";
    this.root.scrollTop = 0;
    const loadingEyebrow = this.isCustomCurriculum() ? "LEARNING JOURNAL" : "PARENT JOURNAL";
    const loadingTitle = this.isCustomCurriculum()
      ? `${this.escapeText(this.masteryData?.curriculumTitle || "Knowledge")} Skill Map`
      : "Wildreach Skill Watershed";
    this.content.innerHTML = `<div class="iw-ws-panel"><header class="iw-ws-header"><p class="rpg-eyebrow">${loadingEyebrow} · ${this.escapeText(this.state.name)}</p><h2 id="rpg-dialog-title">${loadingTitle}</h2><p>Charting the habitats...</p></header></div>`;

    const { mastery } = await this.client.fetchLegacyParentBundle(
      this.state.profileId,
      this.state.name,
    );
    if (this.disposed || this.panel !== "mastery-map") return;

    this.masteryData = mastery;
    this.watershedNotice = null;
    this.subgraphRoadmapOpen = Boolean(mastery?.subgraphs && mastery.subgraphs.length > 0);
    this.rebuildWatershedVoyage();
    this.watershedTrayOpen = false;
    this.renderWatershed();
  }

  private renderWatershed() {
    if (this.disposed || this.panel !== "mastery-map") return;
    this.disposeWatershed();

    this.content.innerHTML = this.adaptCopy(
      renderWatershedPanel({
        profileName: this.state.name,
        gender: this.state.gender,
        voyage: this.watershedVoyage,
        selectedTopicId: this.watershedSelectedId,
        trayOpen: this.watershedTrayOpen,
        curriculumId: this.currentCurriculumId(),
        curriculumTitle: this.masteryData?.curriculumTitle,
        subgraphs: this.masteryData?.subgraphs,
        activeSubgraphId: this.activeSubgraphId,
        subgraphRoadmapOpen: this.subgraphRoadmapOpen,
        expandingTopicId: this.expandingTopicId,
        noticeText: this.watershedNotice,
        canGenerateGraph: true,
      }),
    );

    const lensStage = this.content.querySelector<HTMLElement>("[data-ws-lens-stage]");
    if (!lensStage) return;

    const redraw = () => {
      if (!this.disposed && this.panel === "mastery-map") {
        syncWatershedLensConnectors(this.content);
      }
    };
    requestAnimationFrame(() => requestAnimationFrame(redraw));

    if (typeof ResizeObserver !== "undefined") {
      this.watershedResizeObserver = new ResizeObserver(redraw);
      this.watershedResizeObserver.observe(lensStage);
    }
    this.content
      .querySelectorAll<HTMLElement>(".iw-ws-card-list")
      .forEach((list) => list.addEventListener("scroll", redraw, { passive: true }));
  }

  private async handleExpandTopic(topicId: string) {
    if (this.expandingTopicId || !this.isCustomCurriculum()) return;
    const graphId = this.currentCurriculumId();
    this.expandingTopicId = topicId;
    this.watershedNotice = null;
    this.renderWatershed();
    try {
      const res = await this.client.expandGraphNode(graphId, topicId, {
        count: 3,
        webResearch: false,
        sources: [],
      });
      if (this.disposed) return;
      const { mastery } = await this.client.fetchLegacyParentBundle(
        this.state.profileId,
        this.state.name,
      );
      if (this.disposed) return;
      this.masteryData = mastery;
      this.expandingTopicId = null;
      this.rebuildWatershedVoyage();
      const addedCount = res.addedTopics?.length ?? 0;
      this.watershedNotice =
        addedCount > 0
          ? `Expanded with ${addedCount} deeper topic${addedCount === 1 ? "" : "s"}!`
          : "Expansion complete!";
      this.renderWatershed();
    } catch (err) {
      if (this.disposed) return;
      this.expandingTopicId = null;
      this.watershedNotice =
        err instanceof Error && err.message
          ? `Could not expand topic: ${err.message}`
          : "Could not expand this topic right now.";
      this.renderWatershed();
    }
  }

  private openSubgraphGeneratorModal(subgraphId: string) {
    const subgraphs = this.masteryData?.subgraphs ?? [];
    const target = subgraphs.find((s) => s.id === subgraphId);
    if (!target) return;
    const graphId = this.currentCurriculumId();
    const graphTitle = this.masteryData?.curriculumTitle || graphId;
    const prereqTitles = target.prereqSubgraphIds
      .map((pid) => subgraphs.find((s) => s.id === pid)?.title ?? pid)
      .filter(Boolean);

    this.disposeModal?.();
    this.disposeModal = openKnowledgeGraphModal(this.shell, {
      mode: "generate_subgraph",
      graphId,
      graphTitle,
      subgraph: target,
      prereqTitles,
      onGenerateSubgraph: (gid, sid, req) =>
        this.client.generateSubgraph(gid, sid, req),
      onIngestFile: (path) => this.client.ingestLocalSourceFile(path),
      onGenerated: async (result) => {
        this.disposeModal = null;
        if (this.disposed) return;
        const { mastery } = await this.client.fetchLegacyParentBundle(
          this.state.profileId,
          this.state.name,
        );
        if (this.disposed) return;
        this.masteryData = mastery;
        this.activeSubgraphId = result.subgraph.id;
        this.watershedSelectedId = null;
        this.rebuildWatershedVoyage();
        this.watershedNotice = `Generated ${result.subgraph.title}: ${result.addedTopics} topics and ${result.addedItems} active recall items ready!`;
        if (this.panel === "mastery-map") {
          this.renderWatershed();
        }
      },
      onClose: () => {
        this.disposeModal = null;
      },
    });
  }

  private openNewGraphModal() {
    this.disposeModal?.();
    this.disposeModal = openKnowledgeGraphModal(this.shell, {
      mode: "create_graph",
      onGenerateGraph: (req) => this.client.generateCurriculumGraph(req),
      onIngestFile: (path) => this.client.ingestLocalSourceFile(path),
      onCreated: async (graph) => {
        this.disposeModal = null;
        if (this.disposed) return;
        try {
          await this.client.setProfileCurriculum(
            this.state.profileId,
            graph.graphId,
          );
          this.state.curriculumId = graph.graphId;
          this.onCurriculumChanged?.(graph.graphId);
          this.availableGraphs = await this.client.listCurriculumGraphs().catch(() => this.availableGraphs);
        } catch {
          /* non-fatal */
        }
        if (this.disposed) return;
        this.activeSubgraphId = null;
        this.watershedSelectedId = null;
        await this.showMasteryMap();
        if (!this.disposed) {
          this.watershedNotice = `Created and switched to ${graph.title} (${graph.topicCount} topics ready)!`;
          this.renderWatershed();
        }
      },
      onClose: () => {
        this.disposeModal = null;
      },
    });
  }

  private handleClick = (event: MouseEvent) => {
    const target = event.target as Element | null;
    if (!target) return;

    // Watershed interactive SVG lakes/stones, subgraph roadmap, expand button, focus cards, and skill tray
    if (this.panel === "mastery-map") {
      const toggleSubgraphs = target.closest<HTMLElement>("[data-ws-toggle-subgraphs]");
      if (toggleSubgraphs) {
        this.subgraphRoadmapOpen = !this.subgraphRoadmapOpen;
        this.renderWatershed();
        return;
      }
      const newGraphBtn = target.closest<HTMLElement>("[data-ws-new-graph]");
      if (newGraphBtn) {
        this.openNewGraphModal();
        return;
      }
      const filterSubgraph = target.closest<HTMLElement>("[data-ws-subgraph-filter]");
      if (filterSubgraph) {
        const nextId = filterSubgraph.getAttribute("data-ws-subgraph-filter") || null;
        this.activeSubgraphId = nextId === this.activeSubgraphId ? null : nextId;
        this.watershedSelectedId = null;
        this.watershedNotice = null;
        this.rebuildWatershedVoyage();
        this.renderWatershed();
        return;
      }
      const genSubgraph = target.closest<HTMLElement>("[data-ws-subgraph-generate]");
      if (genSubgraph) {
        const sgId = genSubgraph.getAttribute("data-ws-subgraph-generate");
        if (sgId) this.openSubgraphGeneratorModal(sgId);
        return;
      }
      const expandTopic = target.closest<HTMLElement>("[data-ws-expand-topic]");
      if (expandTopic) {
        const tid = expandTopic.getAttribute("data-ws-expand-topic");
        if (tid) void this.handleExpandTopic(tid);
        return;
      }
      const toggleTray = target.closest<HTMLElement>("[data-ws-toggle-tray]");
      if (toggleTray) {
        this.watershedTrayOpen = !this.watershedTrayOpen;
        this.renderWatershed();
        return;
      }
      const topicEl = target.closest<Element>("[data-ws-topic]");
      const topicId = topicEl?.getAttribute("data-ws-topic");
      if (topicId) {
        this.watershedSelectedId = topicId;
        this.renderWatershed();
        return;
      }
    }

    // Smooth in-modal anchor scrolling for domain jump links
    const anchor = target.closest<HTMLAnchorElement>('.rpg-journal-domains a[href^="#"]');
    if (anchor) {
      event.preventDefault();
      const id = anchor.getAttribute("href")?.slice(1);
      if (id) {
        const section = this.content.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
        section?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      return;
    }

    const button = target.closest<HTMLButtonElement>("button");
    if (!button) return;

    if (button.dataset.restoreProfile) {
      void this.handleRestoreProfile(button.dataset.restoreProfile);
      return;
    }

    if (button.dataset.timelineFilter) {
      this.timelineOptions = {
        ...this.timelineOptions,
        filter: button.dataset.timelineFilter as TimelineFilter,
      };
      this.renderTopicTimeline();
      return;
    }
    if (button.dataset.timelineSort) {
      this.timelineOptions = {
        ...this.timelineOptions,
        sort: button.dataset.timelineSort as TimelineSort,
      };
      this.renderTopicTimeline();
      return;
    }
    if (button.dataset.timelineWindow) {
      this.timelineOptions = {
        ...this.timelineOptions,
        window: button.dataset.timelineWindow as TimelineWindow,
      };
      this.renderTopicTimeline();
      return;
    }
    if (button.dataset.timelineTopic) {
      this.selectTimelineTopic(button.dataset.timelineTopic);
      return;
    }

    switch (button.dataset.action) {
      case "close":
        this.onClose();
        break;
      case "parent":
        void this.showParent();
        break;
      case "topic-timeline":
        void this.showTopicTimeline();
        break;
      case "mastery-map":
        void this.showMasteryMap();
        break;
      case "new-graph":
        this.openNewGraphModal();
        break;
    }
  };

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.disposeModal?.();
    this.disposeModal = null;
    this.disposeWatershed();
    this.root.removeEventListener("click", this.handleClick);
    this.root.removeEventListener("change", this.handleChange);
    this.shell.remove();
  }
}

export type LegacyParentBundle = {
  mastery: Mastery | null;
  legacy: State | null;
};
