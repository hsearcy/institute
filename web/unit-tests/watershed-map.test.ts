import { describe, expect, test } from "bun:test";
import rawTopics from "../../shared/src/topics.json";
import { buildVoyage } from "../src/rpg/masteryMapModel";
import type { MasteryTopic } from "../src/rpg/tutor";
import {
  pickInitialWatershedTopic,
  renderWatershedPanel,
} from "../src/monsters/ui/WatershedMapView";

type RawTopic = {
  id: string;
  name: string;
  kidLabel?: string;
  domain: string;
  prereqs?: string[];
  assessmentPrompt?: string;
};

function buildSampleVoyage() {
  const list = (Array.isArray(rawTopics) ? rawTopics : (rawTopics as { topics: RawTopic[] }).topics);
  const masteredIds = new Set([
    "mt_t9BICauBSI",
    "mt_WcfaSfVT33",
    "mt__h7hvT4tEb",
    "mt_sYpKWbq5ra",
    "mt_BK5xwkrD5C",
    "mt_yqAL6O5i_v",
  ]);
  const practicingIds = new Set(["mt_xmmgAzxe5j"]);

  const topics: MasteryTopic[] = list.map((t) => {
    const prereqs = t.prereqs ?? [];
    const mastered = masteredIds.has(t.id);
    const practicing = practicingIds.has(t.id);
    const unlocked = mastered || practicing || prereqs.every((p) => masteredIds.has(p));
    return {
      id: t.id,
      name: t.name,
      kidLabel: t.kidLabel ?? t.name,
      domain: t.domain,
      prereqs,
      assessmentPrompt: t.assessmentPrompt ?? "",
      unlocked,
      state: mastered ? "mastered" : practicing ? "practicing" : "new",
      attempts: mastered ? 12 : practicing ? 5 : 0,
      correct: mastered ? 11 : practicing ? 4 : 0,
      fluentMs: 5000,
    } as MasteryTopic;
  });

  return buildVoyage(topics);
}

describe("Wildreach Skill Watershed + Focus Lens", () => {
  test("picks practicing skill as initial focus", () => {
    const voyage = buildSampleVoyage();
    const initial = pickInitialWatershedTopic(voyage);
    expect(initial?.id).toBe("mt_xmmgAzxe5j");
  });

  test("renders proportional rivers, 3 column lens, and dash free text", () => {
    const voyage = buildSampleVoyage();
    const html = renderWatershedPanel({
      profileName: "Showcase",
      gender: "boy",
      voyage,
      selectedTopicId: "mt_r0VXbfAmsH",
      trayOpen: true,
    });

    expect(html).toContain("Wildreach Skill Watershed");
    expect(html).toContain("Make a Ten");
    expect(html).toContain("Builds On");
    expect(html).toContain("Opens Up Next");
    expect(html).toContain("5 links");
    expect(html).toContain("9 links");
    expect(html).toContain("/assets/portraits/pebblit.webp");
    expect(html).not.toContain("{{name}}");

    // Strip tags & attributes to verify all visible text is dash-free
    const visibleText = html
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    expect(visibleText).not.toMatch(/[–—-]/);
  });

  test("handles null or empty voyage gracefully", () => {
    const html = renderWatershedPanel({
      profileName: "Showcase",
      gender: "girl",
      voyage: null,
      selectedTopicId: null,
      trayOpen: false,
    });
    expect(html).toContain("Could not load the skill map");
  });
});
