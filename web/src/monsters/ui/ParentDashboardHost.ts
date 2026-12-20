import {
  CLOAK_COLORS,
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
import { buildVoyage } from "../../rpg/masteryMapModel";
import {
  renderVoyageDetail,
  renderVoyageIslandSkills,
  renderVoyagePanel,
} from "../../rpg/masteryMapView";
import type { Mastery } from "../../rpg/tutor";
import type { MasteryMapScene } from "../../rpg/masteryMap";
import type { MathGateClient } from "../MathGateClient";
import "../../rpg/parent-journal.css";
import "../../rpg/topic-timeline.css";
import "../../rpg/mastery-map.css";

type ParentPanel = "parent" | "topic-timeline" | "mastery-map";

/**
 * Hosts the original Institute Parent Learning Journal inside Wildreach:
 * - Learning Path (topological domains, speed goals, help counts, prereqs, assessment prompts)
 * - Math Records (14-day bar chart + 6 stat tiles + encouragement banner)
 * - Daily Quests & Parent Reward Redemptions (Crazy Coins & Dimes)
 * - Chronological Topic Timeline (interactive Gantt + day-by-day practice log)
 * - Interactive 3D Voyage Map (MasteryMapScene + prerequisite chain lighting)
 */
export class ParentDashboardHost {
  private shell: HTMLDivElement;
  private root: HTMLDivElement;
  private content: HTMLDivElement;
  private client: MathGateClient;
  private state: MonsterSaveState;
  private onClose: () => void;

  private panel: ParentPanel = "parent";
  private disposed = false;
  private voyageMap: MasteryMapScene | null = null;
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
  ) {
    this.client = client;
    this.state = state;
    this.onClose = onClose;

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
    void this.showParent();
  }

  private adaptCopy(html: string): string {
    let out = html.replaceAll(
      "Days you mined at least one gem",
      "Days you solved at least one problem",
    );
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

  private disposeVoyage() {
    this.voyageMap?.dispose();
    this.voyageMap = null;
  }

  private async showParent() {
    this.disposeVoyage();
    this.panel = "parent";
    this.shell.dataset.panel = "parent";
    this.root.dataset.parentView = "parent";
    this.root.scrollTop = 0;
    this.content.innerHTML = `<div class="rpg-parent-journal"><header class="rpg-journal-heading"><p class="rpg-eyebrow">PARENT JOURNAL · ${this.state.name}</p><h2 id="rpg-dialog-title">The learning journey</h2><p>Loading learning progress...</p></header></div>`;

    const [{ mastery, legacy }, deletedProfiles] = await Promise.all([
      this.client.fetchLegacyParentBundle(
        this.state.profileId,
        this.state.name,
      ),
      this.client.listDeletedProfiles(),
    ]);
    if (this.disposed || this.panel !== "parent") return;
    this.deletedProfiles = deletedProfiles;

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
    const html = this.adaptCopy(rawHtml)
      .replace('<header class="rpg-journal-heading">', `<header class="rpg-journal-heading">${closeHtml}`)
      .replace(/<div class="rpg-journal-stats">[\s\S]*?<\/div>/, cleanStatsHtml)
      .replace(/<details class="rpg-journal-rewards">[\s\S]*?<\/details>/, "")
      .replace(
        '<details class="rpg-journal-rewards rpg-journal-records">',
        '<details class="rpg-journal-rewards rpg-journal-records" open>',
      )
      .replace(
        '<footer class="rpg-button-row">',
        `${deletedSectionHtml}<footer class="rpg-button-row">`,
      );
    this.content.innerHTML = html;
  }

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
    this.disposeVoyage();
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

  private async showMasteryMap() {
    this.disposeVoyage();
    this.panel = "mastery-map";
    this.shell.dataset.panel = "mastery-map";
    this.root.dataset.parentView = "mastery-map";
    this.root.scrollTop = 0;
    this.content.innerHTML = `<div class="rpg-voyage"><header class="rpg-voyage-heading"><p class="rpg-eyebrow">PARENT JOURNAL · ${this.state.name}</p><h2 id="rpg-dialog-title">The voyage map</h2><p>Charting the islands...</p></header></div>`;

    const [{ mastery }, { MasteryMapScene }] = await Promise.all([
      this.client.fetchLegacyParentBundle(this.state.profileId, this.state.name),
      import("../../rpg/masteryMap"),
    ]);
    if (this.disposed || this.panel !== "mastery-map") return;

    const voyage = mastery ? buildVoyage(mastery.topics) : null;
    const closeHtml = `<button type="button" class="iw-btn iw-btn-secondary iw-btn-sm iw-parent-top-close" data-action="close">Close</button>`;
    this.content.innerHTML = this.adaptCopy(
      renderVoyagePanel(this.state.name, voyage),
    ).replace('<header class="rpg-voyage-heading">', `<header class="rpg-voyage-heading">${closeHtml}`);

    const stage = this.content.querySelector<HTMLElement>("[data-voyage-stage]");
    if (!voyage || !stage) return;

    const detail = this.content.querySelector<HTMLElement>("[data-voyage-detail]")!;
    const skillsHost = this.content.querySelector<HTMLElement>(
      "[data-voyage-island-skills]",
    )!;
    const clearButton = this.content.querySelector<HTMLButtonElement>(
      '[data-voyage-action="clear"]',
    );

    let focusedIslandIndex: number | null = voyage.frontier;
    let selectedTopicId: string | null = null;
    const syncIslandSkills = () => {
      const island =
        focusedIslandIndex !== null
          ? voyage.islands[focusedIslandIndex] ?? null
          : voyage.islands[voyage.frontier] ?? null;
      skillsHost.innerHTML = renderVoyageIslandSkills(island, selectedTopicId);
      this.content
        .querySelectorAll<HTMLButtonElement>("[data-voyage-island]")
        .forEach((btn) => {
          btn.classList.toggle(
            "focused",
            Number(btn.dataset.voyageIsland) === focusedIslandIndex,
          );
        });
    };

    this.voyageMap = new MasteryMapScene(stage, voyage, {
      onSelect: (topic) => {
        selectedTopicId = topic?.id ?? null;
        detail.innerHTML = this.adaptCopy(renderVoyageDetail(topic, voyage));
        if (clearButton) clearButton.hidden = !topic;
        if (topic) focusedIslandIndex = topic.island;
        syncIslandSkills();
      },
      onFocusIsland: (index) => {
        focusedIslandIndex = index;
        syncIslandSkills();
      },
    });
    syncIslandSkills();

    this.content
      .querySelectorAll<HTMLButtonElement>("[data-voyage-island]")
      .forEach((button) =>
        button.addEventListener("click", () =>
          this.voyageMap?.focusIsland(Number(button.dataset.voyageIsland)),
        ),
      );
    skillsHost.addEventListener("click", (event) => {
      const btn = (event.target as Element).closest<HTMLButtonElement>(
        "[data-voyage-topic]",
      );
      if (!btn?.dataset.voyageTopic) return;
      if (selectedTopicId === btn.dataset.voyageTopic) {
        this.voyageMap?.clearSelection();
      } else {
        this.voyageMap?.focusTopic(btn.dataset.voyageTopic);
      }
    });
    this.content
      .querySelectorAll<HTMLButtonElement>("[data-voyage-action]")
      .forEach((button) =>
        button.addEventListener("click", () => {
          switch (button.dataset.voyageAction) {
            case "overview":
              this.voyageMap?.resetView();
              break;
            case "ship":
              this.voyageMap?.focusShip();
              break;
            case "zoom-in":
              this.voyageMap?.zoomBy(0.76);
              break;
            case "zoom-out":
              this.voyageMap?.zoomBy(1.32);
              break;
            case "clear":
              this.voyageMap?.clearSelection();
              break;
          }
        }),
      );
  }

  private handleClick = (event: MouseEvent) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;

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
    }
  };

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.disposeVoyage();
    this.root.removeEventListener("click", this.handleClick);
    this.shell.remove();
  }
}

export type LegacyParentBundle = {
  mastery: Mastery | null;
  legacy: State | null;
};
