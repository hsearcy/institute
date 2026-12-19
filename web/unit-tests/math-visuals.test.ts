// web/unit-tests/math-visuals.test.ts — verify renderProblemVisual renders valid
// DOM/SVG with zero runtime errors, zero NaN, and zero undefined strings across
// all 12 visual manipulative kinds and all 122 curated topics.
import { describe, expect, test } from "bun:test";
import { TOPICS } from "@institute/shared";
import { problemForTopic } from "../../server/src/topicgen.ts";
import { renderProblemVisual } from "../src/monsters/ui/MathVisuals.ts";

class FakeNode {
  tagName: string;
  className = "";
  textContent = "";
  innerHTML = "";
  attrs: Record<string, string> = {};
  style: Record<string, string> = {};
  children: FakeNode[] = [];
  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
  }
  setAttribute(k: string, v: string) {
    this.attrs[k] = String(v);
    if (k === "class") this.className = String(v);
  }
  appendChild(child: FakeNode) {
    this.children.push(child);
    return child;
  }
  append(...kids: FakeNode[]) {
    for (const k of kids) this.children.push(k);
  }
  serialize(): string {
    const attrs = Object.entries(this.attrs)
      .map(([k, v]) => ` ${k}="${v}"`)
      .join("");
    const body = this.innerHTML || this.textContent + this.children.map((c) => c.serialize()).join("");
    return `<${this.tagName.toLowerCase()}${attrs}>${body}</${this.tagName.toLowerCase()}>`;
  }
}

function withFakeDocument<T>(fn: () => T): T {
  const prev = (globalThis as Record<string, unknown>).document;
  (globalThis as Record<string, unknown>).document = {
    createElement: (tag: string) => new FakeNode(tag),
    createElementNS: (_ns: string, tag: string) => new FakeNode(tag),
  };
  try {
    return fn();
  } finally {
    if (prev === undefined) delete (globalThis as Record<string, unknown>).document;
    else (globalThis as Record<string, unknown>).document = prev;
  }
}

describe("Wildreach MathVisuals renderer", () => {
  test("returns null when visual is undefined", () => {
    expect(withFakeDocument(() => renderProblemVisual(undefined))).toBeNull();
  });

  test("renders all 12 visual kinds across all 122 topics without NaN or undefined", () => {
    const renderedKinds = new Set<string>();
    withFakeDocument(() => {
      for (const topic of TOPICS) {
        for (const d of [0.15, 0.5, 0.85]) {
          const p = problemForTopic(topic, d);
          for (const vis of [p.visual, p.helpVisual]) {
            if (!vis) continue;
            const node = renderProblemVisual(vis) as unknown as FakeNode | null;
            expect(node).not.toBeNull();
            const html = node!.serialize();
            expect(html.length).toBeGreaterThan(20);
            expect(html).not.toContain("NaN");
            expect(html).not.toContain("undefined");
            renderedKinds.add(vis.kind);
          }
        }
      }
    });

    expect(renderedKinds).toEqual(
      new Set([
        "fact_ladder",
        "dot_count",
        "ten_frame",
        "group_ops",
        "base_ten",
        "coins",
        "array_grid",
        "number_line",
        "fraction_model",
        "clock_face",
        "data_chart",
        "geometry_figure",
      ]),
    );
  });
});
