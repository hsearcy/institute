import type { MonsterSaveState, State, TopicTimeline } from "@institute/shared";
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

function newRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Hosts the complete original Institute Parent Learning Journal inside Wildreach:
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
  private timelineData: TopicTimeline | null = null;
  private timelineOptions: TimelineOptions = {
    filter: "all",
    sort: "longest",
    window: "all",
  };
  private timelineSelectedId: string | null = null;
  private redemptionBusy = false;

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
    let out = html;
    if (this.state.gender === "girl") {
      out = out
        .replaceAll("See what he knows, what he is practicing, and what comes next.", "See what she knows, what she is practicing, and what comes next.")
        .replaceAll("<strong>Ask him</strong>", "<strong>Ask her</strong>");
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

    const { mastery, legacy } = await this.client.fetchLegacyParentBundle(
      this.state.profileId,
      this.state.name,
    );
    if (this.disposed || this.panel !== "parent") return;

    const rawHtml = renderParentJournal(
      this.state.name,
      mastery,
      legacy,
      this.state.battlesWon,
    );
    // Open Math Records by default so the 14-day chart & stat tiles are visible immediately!
    const html = this.adaptCopy(rawHtml)
      .replace(
        '<details class="rpg-journal-rewards rpg-journal-records">',
        '<details class="rpg-journal-rewards rpg-journal-records" open>',
      )
      .replace("expeditions cleared", "battles won");
    this.content.innerHTML = html;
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
    this.content.innerHTML = renderTopicTimelinePanel(
      this.state.name,
      this.timelineData,
      this.timelineOptions,
      this.timelineSelectedId,
    );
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
    this.content.innerHTML = this.adaptCopy(renderVoyagePanel(this.state.name, voyage));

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

  private async redeemParentReward(currency: "coin" | "dime") {
    if (this.redemptionBusy || this.panel !== "parent") return;
    const journal = this.content.querySelector<HTMLElement>(".rpg-parent-journal");
    if (!journal) return;
    const buttons = [
      ...journal.querySelectorAll<HTMLButtonElement>(
        '[data-action="redeem"], [data-action="redeem-dime"]',
      ),
    ];
    const status = journal.querySelector<HTMLElement>(
      "[data-parent-redemption-status]",
    );
    const storageKey = `wildreach:${this.state.profileId}:redeem:${currency}`;
    const requestId =
      window.sessionStorage.getItem(storageKey) ?? newRequestId();
    window.sessionStorage.setItem(storageKey, requestId);

    this.redemptionBusy = true;
    buttons.forEach((b) => {
      b.disabled = true;
    });
    if (status) status.textContent = "Saving redemption...";
    try {
      const result = await this.client.redeemParentReward(
        this.state.profileId,
        currency,
        requestId,
      );
      if (!result) {
        if (status) {
          status.textContent =
            "Could not confirm the redemption. Try again to check the same request.";
        }
        return;
      }
      window.sessionStorage.removeItem(storageKey);
      const balance =
        "crazyCoins" in result ? result.crazyCoins : result.dimes;
      const balEl = journal.querySelector<HTMLElement>(
        `[data-parent-balance="${currency}"]`,
      );
      if (balEl) balEl.textContent = String(balance);
      if (status) {
        status.textContent = result.ok
          ? currency === "coin"
            ? `Redeemed one Crazy Coin. ${balance} left.`
            : `Redeemed one dime. ${balance} left to pay.`
          : result.reason ?? "Nothing left to redeem.";
      }
    } finally {
      this.redemptionBusy = false;
      const coinBal = Number(
        journal.querySelector<HTMLElement>('[data-parent-balance="coin"]')
          ?.textContent ?? 0,
      );
      const dimeBal = Number(
        journal.querySelector<HTMLElement>('[data-parent-balance="dime"]')
          ?.textContent ?? 0,
      );
      const coinBtn = journal.querySelector<HTMLButtonElement>(
        '[data-action="redeem"]',
      );
      const dimeBtn = journal.querySelector<HTMLButtonElement>(
        '[data-action="redeem-dime"]',
      );
      if (coinBtn) coinBtn.disabled = coinBal < 1;
      if (dimeBtn) dimeBtn.disabled = dimeBal < 1;
    }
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
      case "redeem":
        void this.redeemParentReward("coin");
        break;
      case "redeem-dime":
        void this.redeemParentReward("dime");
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
