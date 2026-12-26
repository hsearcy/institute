import {
  CompareMirrorColumnSchema,
  type CompareMirrorColumn,
  type InteractiveSimVisual,
} from "@institute/shared";
import "../visual-plates.css";

const DEFAULT_ACCENTS: Array<NonNullable<CompareMirrorColumn["accent"]>> = [
  "teal",
  "amber",
  "indigo",
  "emerald",
  "coral",
];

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

function parseColumns(params: Record<string, unknown>): CompareMirrorColumn[] {
  const raw = params.columns;
  if (!Array.isArray(raw)) return [];
  const valid: CompareMirrorColumn[] = [];
  for (const item of raw) {
    const parsed = CompareMirrorColumnSchema.safeParse(item);
    if (parsed.success) {
      valid.push(parsed.data);
    }
  }
  return valid.slice(0, 3);
}

/**
 * Renders a declarative 2-to-3 column side-by-side comparison card styled in
 * Wildreach Field Atlas parchment. Runs synchronously (<10ms) with defensive
 * schema validation against CompareMirrorColumnSchema.
 */
export function renderCompareMirrorCard(
  v: InteractiveSimVisual,
  opts?: { compact?: boolean },
): HTMLDivElement {
  const wrap = el(
    "div",
    opts?.compact
      ? "iw-visual-card iw-compare-card is-compact"
      : "iw-visual-card iw-compare-card",
  );

  const head = el("div", "iw-compare-head");
  const headRow = el("div", "iw-compare-head-row");
  if (v.badge) {
    headRow.appendChild(el("span", "iw-compare-badge", v.badge));
  }
  headRow.appendChild(el("div", "iw-compare-title", v.title));
  head.appendChild(headRow);
  if (v.subtitle) {
    head.appendChild(el("div", "iw-compare-subtitle", v.subtitle));
  }
  wrap.appendChild(head);

  const columns = parseColumns(v.params);
  if (columns.length === 0) {
    const fallback = el("div", "iw-sim-fallback-meta");
    for (const [key, value] of Object.entries(v.params)) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        fallback.appendChild(
          el("span", "iw-sim-fallback-chip", `${key}: ${String(value)}`),
        );
      }
    }
    if (fallback.childElementCount > 0) {
      wrap.appendChild(fallback);
    }
    return wrap;
  }

  const colCount = Math.max(1, Math.min(3, columns.length));
  const grid = el("div", `iw-compare-grid is-cols-${colCount}`);

  columns.forEach((col, idx) => {
    const accent = col.accent ?? DEFAULT_ACCENTS[idx % DEFAULT_ACCENTS.length];
    const colEl = el("div", `iw-compare-col is-accent-${accent}`);

    const colHead = el("div", "iw-compare-col-head");
    colHead.appendChild(el("div", "iw-compare-col-title", col.title));
    if (col.badge) {
      colHead.appendChild(el("span", "iw-compare-col-badge", col.badge));
    }
    colEl.appendChild(colHead);

    const rowsEl = el("div", "iw-compare-rows");
    for (const row of col.rows) {
      const rowEl = el(
        "div",
        row.highlight ? "iw-compare-row is-highlight" : "iw-compare-row",
      );
      const labelEl = el("div", "iw-compare-row-label");
      if (row.highlight) {
        labelEl.appendChild(el("span", "iw-compare-row-dot"));
      }
      labelEl.appendChild(el("span", undefined, row.label));
      rowEl.appendChild(labelEl);
      rowEl.appendChild(el("div", "iw-compare-row-value", row.value));
      rowsEl.appendChild(rowEl);
    }
    colEl.appendChild(rowsEl);
    grid.appendChild(colEl);
  });

  wrap.appendChild(grid);
  return wrap;
}
