import type { ProblemVisual } from "@institute/shared";
import { resolveApiBase } from "../MathGateClient";

const SVG_NS = "http://www.w3.org/2000/svg";

type TokenIcon = "dot" | "berry" | "star" | "gem" | "acorn";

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

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function makeSvg(
  width: number,
  height: number,
  innerMarkup: string,
  className = "iw-visual-svg",
  ariaLabel?: string,
): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  svg.setAttribute("class", className);
  svg.setAttribute("role", "img");
  if (ariaLabel) svg.setAttribute("aria-label", ariaLabel);
  svg.innerHTML = innerMarkup;
  return svg;
}

function formatSignedNumber(n: number): string {
  const rounded = Math.abs(n) < 1e-9 ? 0 : Math.round(n * 1000) / 1000;
  return rounded < 0 ? `−${Math.abs(rounded)}` : String(rounded);
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

/** Draws one crisp storybook token centered at (cx, cy) with radius r. */
function tokenSvgMarkup(
  icon: TokenIcon,
  cx: number,
  cy: number,
  r: number,
  colorOverride?: { fill: string; hi: string; stroke?: string },
): string {
  const stroke = colorOverride?.stroke ?? "#4b3b31";
  const sw = Math.max(1.3, r * 0.14);

  if (icon === "dot") {
    const fill = colorOverride?.fill ?? "#39be62";
    const hi = colorOverride?.hi ?? "#9ef2b5";
    return `<g>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
      <ellipse cx="${cx - r * 0.28}" cy="${cy - r * 0.28}" rx="${r * 0.34}" ry="${r * 0.2}" transform="rotate(-28 ${cx - r * 0.28} ${cy - r * 0.28})" fill="${hi}" opacity="0.88"/>
    </g>`;
  }

  if (icon === "berry") {
    const fill = colorOverride?.fill ?? "#e44c5c";
    const hi = colorOverride?.hi ?? "#ff9ea8";
    return `<g>
      <circle cx="${cx}" cy="${cy + r * 0.1}" r="${r * 0.88}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
      <ellipse cx="${cx - r * 0.26}" cy="${cy - r * 0.14}" rx="${r * 0.28}" ry="${r * 0.17}" transform="rotate(-24 ${cx - r * 0.26} ${cy - r * 0.14})" fill="${hi}" opacity="0.85"/>
      <path d="M ${cx - r * 0.45} ${cy - r * 0.65} Q ${cx} ${cy - r * 0.42} ${cx + r * 0.45} ${cy - r * 0.65} Q ${cx + r * 0.14} ${cy - r * 1.02} ${cx} ${cy - r * 0.72} Q ${cx - r * 0.14} ${cy - r * 1.02} ${cx - r * 0.45} ${cy - r * 0.65} Z" fill="#46b856" stroke="${stroke}" stroke-width="${sw * 0.85}" stroke-linejoin="round"/>
    </g>`;
  }

  if (icon === "star") {
    const fill = colorOverride?.fill ?? "#ffc93c";
    const hi = colorOverride?.hi ?? "#fff2a6";
    const pts: string[] = [];
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r * 1.05 : r * 0.48;
      pts.push(`${(cx + Math.cos(ang) * rad).toFixed(1)},${(cy + Math.sin(ang) * rad).toFixed(1)}`);
    }
    return `<g>
      <polygon points="${pts.join(" ")}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
      <circle cx="${cx - r * 0.16}" cy="${cy - r * 0.16}" r="${r * 0.18}" fill="${hi}" opacity="0.85"/>
    </g>`;
  }

  if (icon === "gem") {
    const fill = colorOverride?.fill ?? "#35bdd1";
    const hi = colorOverride?.hi ?? "#b2f2fa";
    const dark = "#1d8ea1";
    const top = `${cx},${cy - r}`;
    const right = `${cx + r * 0.84},${cy - r * 0.08}`;
    const bot = `${cx},${cy + r}`;
    const left = `${cx - r * 0.84},${cy - r * 0.08}`;
    return `<g>
      <polygon points="${top} ${right} ${bot} ${left}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
      <polygon points="${top} ${cx},${cy - r * 0.08} ${left}" fill="${hi}" opacity="0.72"/>
      <polygon points="${right} ${bot} ${cx},${cy - r * 0.08}" fill="${dark}" opacity="0.45"/>
      <polygon points="${top} ${right} ${bot} ${left}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
    </g>`;
  }

  // acorn
  const nutFill = colorOverride?.fill ?? "#d48d48";
  const capFill = "#7d4b26";
  return `<g>
    <path d="M ${cx - r * 0.72} ${cy - r * 0.18} Q ${cx - r * 0.72} ${cy + r * 0.76} ${cx} ${cy + r * 0.96} Q ${cx + r * 0.72} ${cy + r * 0.76} ${cx + r * 0.72} ${cy - r * 0.18} Z" fill="${nutFill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
    <ellipse cx="${cx - r * 0.24}" cy="${cy + r * 0.2}" rx="${r * 0.16}" ry="${r * 0.28}" fill="#f6c78d" opacity="0.7"/>
    <path d="M ${cx - r * 0.88} ${cy - r * 0.16} Q ${cx - r * 0.8} ${cy - r * 0.86} ${cx} ${cy - r * 0.86} Q ${cx + r * 0.8} ${cy - r * 0.86} ${cx + r * 0.88} ${cy - r * 0.16} Z" fill="${capFill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
    <path d="M ${cx} ${cy - r * 0.86} Q ${cx + r * 0.12} ${cy - r * 1.14} ${cx + r * 0.28} ${cy - r * 1.12}" fill="none" stroke="${stroke}" stroke-width="${sw * 1.1}" stroke-linecap="round"/>
  </g>`;
}

function crossOutOverlayMarkup(cx: number, cy: number, r: number): string {
  const d = r * 0.82;
  return `<g stroke="#c92a2a" stroke-width="${Math.max(2.2, r * 0.22)}" stroke-linecap="round">
    <line x1="${cx - d}" y1="${cy - d}" x2="${cx + d}" y2="${cy + d}"/>
    <line x1="${cx + d}" y1="${cy - d}" x2="${cx - d}" y2="${cy + d}"/>
  </g>`;
}

// ---------------------------------------------------------------------------
// 1. Fact Ladder
// ---------------------------------------------------------------------------
function renderFactLadder(
  v: Extract<ProblemVisual, { kind: "fact_ladder" }>,
): HTMLDivElement {
  const ladder = el("div", "iw-fact-ladder");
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
  return ladder;
}

// ---------------------------------------------------------------------------
// 2. Dot Count
// ---------------------------------------------------------------------------
const DICE_PIPS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
  6: [[28, 23], [28, 50], [28, 77], [72, 23], [72, 50], [72, 77]],
};

function renderDieSvg(count: number, icon: TokenIcon): SVGSVGElement {
  const pips = DICE_PIPS[Math.max(1, Math.min(6, count))] ?? DICE_PIPS[1];
  const r = count >= 5 ? 9.5 : 11;
  const body = `
    <rect x="4" y="4" width="92" height="92" rx="18" fill="#fffdf8" stroke="#4b3b31" stroke-width="3.2"/>
    <rect x="7" y="7" width="86" height="86" rx="15" fill="none" stroke="#efe5cf" stroke-width="2.5"/>
    ${pips.map(([x, y]) => tokenSvgMarkup(icon, x, y, r)).join("")}
  `;
  return makeSvg(100, 100, body, "iw-visual-die", `${count} ${icon}s`);
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function renderDotCount(
  v: Extract<ProblemVisual, { kind: "dot_count" }>,
): HTMLDivElement {
  const wrap = el("div", "iw-visual-card iw-visual-dot-count");

  if (v.layout === "dice" && v.count <= 12) {
    const diceWrap = el("div", "iw-visual-dice-row");
    if (v.count <= 6) {
      diceWrap.appendChild(renderDieSvg(v.count, v.icon));
    } else {
      const first = Math.min(6, Math.ceil(v.count / 2));
      const second = v.count - first;
      diceWrap.appendChild(renderDieSvg(first, v.icon));
      diceWrap.appendChild(renderDieSvg(second, v.icon));
    }
    wrap.appendChild(diceWrap);
    return wrap;
  }

  if (v.layout === "line") {
    const perRow = v.count <= 10 ? v.count : Math.ceil(v.count / 2);
    const rows = Math.ceil(v.count / perRow);
    const r = v.count <= 8 ? 14 : v.count <= 14 ? 12 : 10;
    const step = r * 2.55;
    const extraGroupGap = perRow > 5 ? 10 : 0;
    const padX = r + 10;
    const padY = r + 10;
    const w = Math.round(padX * 2 + (perRow - 1) * step + extraGroupGap);
    const h = Math.round(padY * 2 + (rows - 1) * (r * 2.7));
    let markup = "";
    for (let i = 0; i < v.count; i++) {
      const row = Math.floor(i / perRow);
      const col = i % perRow;
      const cx = padX + col * step + (col >= 5 ? extraGroupGap : 0);
      const cy = padY + row * (r * 2.7);
      markup += tokenSvgMarkup(v.icon, cx, cy, r);
    }
    wrap.appendChild(makeSvg(w, h, markup, "iw-visual-svg", `${v.count} ${v.icon}s`));
    return wrap;
  }

  if (v.layout === "scattered") {
    const w = 320;
    const h = v.count <= 12 ? 96 : 114;
    const r = v.count <= 8 ? 12.5 : v.count <= 16 ? 10.5 : 8.5;
    const minDist = r * 2.45;
    const rng = seededRand(v.count * 7919 + v.icon.charCodeAt(0) * 131);
    const pts: Array<[number, number]> = [];
    const pad = r + 10;

    // Try deterministic non-overlapping scatter, falling back to jittered grid if tight.
    for (let i = 0; i < v.count; i++) {
      let placed = false;
      for (let attempt = 0; attempt < 90; attempt++) {
        const x = pad + rng() * (w - pad * 2);
        const y = pad + rng() * (h - pad * 2);
        if (pts.every(([px, py]) => Math.hypot(px - x, py - y) >= minDist)) {
          pts.push([x, y]);
          placed = true;
          break;
        }
      }
      if (!placed) {
        const cols = Math.ceil(Math.sqrt(v.count * (w / h)));
        const rows = Math.ceil(v.count / cols);
        const gx = i % cols;
        const gy = Math.floor(i / cols);
        const cellW = (w - pad * 2) / Math.max(1, cols);
        const cellH = (h - pad * 2) / Math.max(1, rows);
        pts.push([
          pad + (gx + 0.5) * cellW + (rng() - 0.5) * cellW * 0.25,
          pad + (gy + 0.5) * cellH + (rng() - 0.5) * cellH * 0.25,
        ]);
      }
    }

    const bg = `<rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="14" fill="#fffdf6" stroke="#dfd2b8" stroke-width="2"/>`;
    const tokens = pts.map(([x, y]) => tokenSvgMarkup(v.icon, x, y, r)).join("");
    wrap.appendChild(makeSvg(w, h, bg + tokens, "iw-visual-svg", `${v.count} ${v.icon}s`));
    return wrap;
  }

  // array (rows of 5)
  const cols = Math.min(5, v.count);
  const rows = Math.ceil(v.count / 5);
  const r = rows <= 2 ? 13 : rows <= 4 ? 10.5 : 8.5;
  const stepX = r * 2.75;
  const stepY = r * 2.6;
  const pad = r + 10;
  const w = Math.round(pad * 2 + (cols - 1) * stepX);
  const h = Math.round(pad * 2 + (rows - 1) * stepY);
  let markup = "";
  for (let i = 0; i < v.count; i++) {
    const row = Math.floor(i / 5);
    const col = i % 5;
    markup += tokenSvgMarkup(v.icon, pad + col * stepX, pad + row * stepY, r);
  }
  wrap.appendChild(makeSvg(w, h, markup, "iw-visual-svg", `${v.count} ${v.icon}s`));
  return wrap;
}

// ---------------------------------------------------------------------------
// 3. Ten Frame
// ---------------------------------------------------------------------------
function renderTenFrame(
  v: Extract<ProblemVisual, { kind: "ten_frame" }>,
): HTMLDivElement {
  const wrap = el("div", "iw-visual-card iw-visual-ten-frames");
  const totalB = v.b ?? 0;
  const totalFilled = Math.min(v.frames * 10, v.a + totalB);
  const crossStart = v.crossOut ? Math.max(0, totalFilled - v.crossOut) : totalFilled;

  const cell = 34;
  const w = cell * 5 + 6;
  const h = cell * 2 + 6;

  for (let f = 0; f < v.frames; f++) {
    let inner = `<rect x="3" y="3" width="${cell * 5}" height="${cell * 2}" rx="8" fill="#fffdf8" stroke="#4b3b31" stroke-width="2.6"/>`;
    for (let c = 1; c < 5; c++) {
      const x = 3 + c * cell;
      inner += `<line x1="${x}" y1="3" x2="${x}" y2="${3 + cell * 2}" stroke="#b8a894" stroke-width="1.6"/>`;
    }
    inner += `<line x1="3" y1="${3 + cell}" x2="${3 + cell * 5}" y2="${3 + cell}" stroke="#b8a894" stroke-width="1.6"/>`;

    for (let idx = 0; idx < 10; idx++) {
      const globalIdx = f * 10 + idx;
      const row = Math.floor(idx / 5);
      const col = idx % 5;
      const cx = 3 + col * cell + cell / 2;
      const cy = 3 + row * cell + cell / 2;

      if (globalIdx < v.a) {
        const isCrossed = globalIdx >= crossStart && globalIdx < totalFilled;
        const groupOpen = isCrossed ? `<g opacity="0.45">` : "<g>";
        inner +=
          groupOpen +
          tokenSvgMarkup("dot", cx, cy, 11.5, { fill: "#38be62", hi: "#a6f4bc" }) +
          "</g>";
        if (isCrossed) inner += crossOutOverlayMarkup(cx, cy, 11.5);
      } else if (globalIdx < totalFilled) {
        const isCrossed = globalIdx >= crossStart;
        const groupOpen = isCrossed ? `<g opacity="0.45">` : "<g>";
        inner +=
          groupOpen +
          tokenSvgMarkup("dot", cx, cy, 11.5, { fill: "#f5a623", hi: "#ffe8a3" }) +
          "</g>";
        if (isCrossed) inner += crossOutOverlayMarkup(cx, cy, 11.5);
      } else if (v.showEmptyAsQuestion) {
        inner += `<text x="${cx}" y="${cy + 5.5}" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="16" font-weight="700" fill="#c78512">?</text>`;
      }
    }

    wrap.appendChild(
      makeSvg(w, h, inner, "iw-visual-ten-frame-svg", `Ten frame ${f + 1}`),
    );
  }

  return wrap;
}

// ---------------------------------------------------------------------------
// 4. Group Ops
// ---------------------------------------------------------------------------
function renderIconTraySvg(
  count: number,
  icon: TokenIcon,
  crossLast = 0,
  compact = false,
): SVGSVGElement {
  const safeCount = Math.max(0, count);
  if (safeCount === 0) {
    return makeSvg(
      64,
      40,
      `<text x="32" y="25" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="14" font-weight="700" fill="#938073">0</text>`,
      "iw-visual-svg",
    );
  }
  const maxCols = compact ? Math.min(4, safeCount) : Math.min(5, safeCount);
  const rows = Math.ceil(safeCount / maxCols);
  const r = compact ? (rows > 2 ? 7.5 : 9) : rows > 2 ? 9.5 : 11;
  const step = r * 2.55;
  const pad = r + 6;
  const w = Math.round(pad * 2 + (maxCols - 1) * step);
  const h = Math.round(pad * 2 + (rows - 1) * step);
  const crossStart = Math.max(0, safeCount - crossLast);

  let inner = "";
  for (let i = 0; i < safeCount; i++) {
    const col = i % maxCols;
    const row = Math.floor(i / maxCols);
    const cx = pad + col * step;
    const cy = pad + row * step;
    const crossed = i >= crossStart;
    if (crossed) {
      inner += `<g opacity="0.38">${tokenSvgMarkup(icon, cx, cy, r)}</g>`;
      inner += crossOutOverlayMarkup(cx, cy, r);
    } else {
      inner += tokenSvgMarkup(icon, cx, cy, r);
    }
  }
  return makeSvg(w, h, inner, "iw-visual-svg", `${safeCount} ${icon}s`);
}

function renderGroupOps(
  v: Extract<ProblemVisual, { kind: "group_ops" }>,
): HTMLDivElement {
  const wrap = el("div", `iw-visual-card iw-visual-group-ops is-${v.mode}`);

  if (v.mode === "equal_groups") {
    const groups = Math.max(1, v.groups ?? 2);
    const perGroup = Math.max(1, v.perGroup ?? 2);
    const grid = el("div", "iw-visual-pouches");
    for (let g = 0; g < groups; g++) {
      const pouch = el("div", "iw-visual-pouch");
      pouch.appendChild(renderIconTraySvg(perGroup, v.icon, 0, groups >= 5 || perGroup >= 6));
      grid.appendChild(pouch);
    }
    wrap.appendChild(grid);
    return wrap;
  }

  if (v.mode === "take_away") {
    const tray = el("div", "iw-visual-tray");
    if (v.labels?.[0]) {
      tray.appendChild(el("div", "iw-visual-tray-label", v.labels[0]));
    }
    tray.appendChild(renderIconTraySvg(v.left, v.icon, Math.min(v.left, v.right ?? 0)));
    wrap.appendChild(tray);
    return wrap;
  }

  const leftTray = el("div", "iw-visual-tray");
  const rightTray = el("div", "iw-visual-tray");
  if (v.mode === "compare") {
    leftTray.setAttribute("data-group-side", "left");
    rightTray.setAttribute("data-group-side", "right");
    leftTray.appendChild(el("div", "iw-visual-tray-label", v.labels?.[0] ?? "Left"));
    rightTray.appendChild(el("div", "iw-visual-tray-label", v.labels?.[1] ?? "Right"));
  } else if (v.labels) {
    if (v.labels[0]) leftTray.appendChild(el("div", "iw-visual-tray-label", v.labels[0]));
    if (v.labels[1]) rightTray.appendChild(el("div", "iw-visual-tray-label", v.labels[1]));
  }
  leftTray.appendChild(renderIconTraySvg(v.left, v.icon));
  rightTray.appendChild(renderIconTraySvg(v.right ?? 0, v.icon));

  const mid = el(
    "div",
    v.mode === "combine" ? "iw-visual-op-badge is-plus" : "iw-visual-op-badge is-vs",
    v.mode === "combine" ? "+" : "vs",
  );
  wrap.append(leftTray, mid, rightTray);
  return wrap;
}

// ---------------------------------------------------------------------------
// 5. Base Ten Blocks
// ---------------------------------------------------------------------------
function renderHundredFlatSvg(): SVGSVGElement {
  const s = 44;
  let inner = `<rect x="2" y="2" width="${s}" height="${s}" rx="3" fill="#46c4d4" stroke="#1f6f7a" stroke-width="1.8"/>`;
  const step = s / 10;
  for (let i = 1; i < 10; i++) {
    const pos = 2 + i * step;
    inner += `<line x1="${pos}" y1="2" x2="${pos}" y2="${2 + s}" stroke="#1f6f7a" stroke-width="0.65" opacity="0.55"/>`;
    inner += `<line x1="2" y1="${pos}" x2="${2 + s}" y2="${pos}" stroke="#1f6f7a" stroke-width="0.65" opacity="0.55"/>`;
  }
  return makeSvg(s + 4, s + 4, inner, "iw-b10-flat", "Hundred flat");
}

function renderTenRodSvg(): SVGSVGElement {
  const w = 10;
  const h = 44;
  let inner = `<rect x="1.5" y="1.5" width="${w}" height="${h}" rx="2" fill="#52c96c" stroke="#206b34" stroke-width="1.5"/>`;
  const step = h / 10;
  for (let i = 1; i < 10; i++) {
    const y = 1.5 + i * step;
    inner += `<line x1="1.5" y1="${y}" x2="${1.5 + w}" y2="${y}" stroke="#206b34" stroke-width="0.7" opacity="0.65"/>`;
  }
  return makeSvg(w + 3, h + 3, inner, "iw-b10-rod", "Ten rod");
}

function renderUnitCubeSvg(): SVGSVGElement {
  const inner = `<rect x="1.5" y="1.5" width="11" height="11" rx="2" fill="#f7be42" stroke="#85540a" stroke-width="1.5"/>
    <rect x="3" y="3" width="4" height="2.4" rx="1" fill="#fff2b2" opacity="0.8"/>`;
  return makeSvg(14, 14, inner, "iw-b10-unit", "One cube");
}

function renderBaseTen(
  v: Extract<ProblemVisual, { kind: "base_ten" }>,
): HTMLDivElement {
  const wrap = el("div", "iw-visual-card iw-visual-base-ten");

  const addGroup = (
    kind: "hundreds" | "tens" | "ones",
    label: string,
    count: number,
  ) => {
    if (count <= 0) return;
    const grp = el(
      "div",
      `iw-b10-group is-${kind}${v.highlight === kind ? " is-highlight" : ""}`,
    );
    const items = el("div", `iw-b10-items is-${kind}`);
    for (let i = 0; i < count; i++) {
      if (kind === "hundreds") items.appendChild(renderHundredFlatSvg());
      else if (kind === "tens") items.appendChild(renderTenRodSvg());
      else items.appendChild(renderUnitCubeSvg());
    }
    grp.append(items, el("div", "iw-b10-label", label));
    wrap.appendChild(grp);
  };

  addGroup("hundreds", "Hundreds", v.hundreds);
  addGroup("tens", "Tens", v.tens);
  addGroup("ones", "Ones", v.ones);

  if (wrap.childElementCount === 0) {
    wrap.appendChild(el("div", "iw-b10-label", "0"));
  }
  return wrap;
}

// ---------------------------------------------------------------------------
// 6. Coins
// ---------------------------------------------------------------------------
const COIN_SPECS = {
  quarter: {
    size: 54,
    value: "25¢",
    name: "QUARTER",
    fillTop: "#f4f7fa",
    fillBot: "#bcc6d0",
    rim: "#74818e",
    ink: "#313b45",
    milled: true,
  },
  nickel: {
    size: 46,
    value: "5¢",
    name: "NICKEL",
    fillTop: "#eceff2",
    fillBot: "#b2bac2",
    rim: "#6f7982",
    ink: "#313b45",
    milled: false,
  },
  penny: {
    size: 41,
    value: "1¢",
    name: "PENNY",
    fillTop: "#f1a774",
    fillBot: "#b8612b",
    rim: "#783b16",
    ink: "#4a220a",
    milled: false,
  },
  dime: {
    size: 37,
    value: "10¢",
    name: "DIME",
    fillTop: "#f7f9fb",
    fillBot: "#c3cdd7",
    rim: "#788591",
    ink: "#313b45",
    milled: true,
  },
} as const;

let coinGradSeq = 0;

function renderCoins(
  v: Extract<ProblemVisual, { kind: "coins" }>,
): HTMLDivElement {
  const wrap = el("div", "iw-visual-card iw-visual-coins");
  for (const coin of v.coins) {
    const spec = COIN_SPECS[coin];
    const gid = `iw-cg-${++coinGradSeq}`;
    const s = spec.size;
    const c = s / 2;
    const r = c - 2;
    const fontSize = coin === "quarter" ? 14 : coin === "dime" ? 11.5 : 13;
    const inner = `
      <defs>
        <linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${spec.fillTop}"/>
          <stop offset="100%" stop-color="${spec.fillBot}"/>
        </linearGradient>
      </defs>
      <circle cx="${c}" cy="${c}" r="${r}" fill="url(#${gid})" stroke="${spec.rim}" stroke-width="2.2"/>
      <circle cx="${c}" cy="${c}" r="${r - 3.2}" fill="none" stroke="${spec.rim}" stroke-width="1" stroke-dasharray="${spec.milled ? "2.2 1.8" : "none"}" opacity="0.65"/>
      <text x="${c}" y="${c + fontSize * 0.34}" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="${fontSize}" font-weight="700" fill="${spec.ink}">${spec.value}</text>
    `;
    const coinEl = makeSvg(s, s, inner, "iw-visual-coin", `${spec.name} ${spec.value}`);
    coinEl.setAttribute("title", `${spec.name} (${spec.value})`);
    wrap.appendChild(coinEl);
  }
  return wrap;
}

// ---------------------------------------------------------------------------
// 7. Array Grid (dots, tiles, perimeter, compound L-shape)
// ---------------------------------------------------------------------------
function renderArrayGrid(
  v: Extract<ProblemVisual, { kind: "array_grid" }>,
): HTMLDivElement {
  const wrap = el("div", "iw-visual-card iw-visual-array-grid");
  const unitSuffix = v.unitLabel ? ` ${v.unitLabel}` : "";

  if (v.mode === "dots") {
    const maxW = 280;
    const maxH = 104;
    const cell = Math.max(10, Math.min(24, maxW / v.cols, maxH / v.rows));
    const r = cell * 0.34;
    const pad = 10;
    const w = Math.round(pad * 2 + v.cols * cell);
    const h = Math.round(pad * 2 + v.rows * cell);
    let inner = "";
    for (let row = 0; row < v.rows; row++) {
      for (let col = 0; col < v.cols; col++) {
        const cx = pad + (col + 0.5) * cell;
        const cy = pad + (row + 0.5) * cell;
        inner += tokenSvgMarkup("dot", cx, cy, r, { fill: "#38b8c9", hi: "#aef2fa" });
      }
    }
    wrap.appendChild(makeSvg(w, h, inner, "iw-visual-svg", `${v.rows} by ${v.cols} dot array`));
    return wrap;
  }

  if (v.mode === "tiles") {
    const maxW = 250;
    const maxH = 92;
    const cell = Math.max(10, Math.min(22, maxW / v.cols, maxH / v.rows));
    const gridW = v.cols * cell;
    const gridH = v.rows * cell;
    const leftPad = 36;
    const topPad = 24;
    const w = Math.round(leftPad + gridW + 14);
    const h = Math.round(topPad + gridH + 10);
    let inner = `<rect x="${leftPad}" y="${topPad}" width="${gridW}" height="${gridH}" rx="3" fill="#e2f7f9" stroke="#4b3b31" stroke-width="2.2"/>`;
    for (let c = 1; c < v.cols; c++) {
      const x = leftPad + c * cell;
      inner += `<line x1="${x}" y1="${topPad}" x2="${x}" y2="${topPad + gridH}" stroke="#2f8f9d" stroke-width="1.1"/>`;
    }
    for (let r = 1; r < v.rows; r++) {
      const y = topPad + r * cell;
      inner += `<line x1="${leftPad}" y1="${y}" x2="${leftPad + gridW}" y2="${y}" stroke="#2f8f9d" stroke-width="1.1"/>`;
    }
    inner += `<text x="${leftPad + gridW / 2}" y="${topPad - 7}" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="13" font-weight="700" fill="#382b23">${escapeXml(`${v.cols}${unitSuffix}`)}</text>`;
    inner += `<text x="${leftPad - 8}" y="${topPad + gridH / 2 + 4.5}" text-anchor="end" font-family="Fredoka, sans-serif" font-size="13" font-weight="700" fill="#382b23">${escapeXml(`${v.rows}${unitSuffix}`)}</text>`;
    wrap.appendChild(makeSvg(w, h, inner, "iw-visual-svg", `${v.rows} by ${v.cols} tiled grid`));
    return wrap;
  }

  if (v.mode === "perimeter") {
    const aspect = Math.max(0.42, Math.min(2.4, v.cols / Math.max(1, v.rows)));
    const rectH = aspect >= 1 ? 62 : Math.round(74);
    const rectW = Math.round(Math.min(185, Math.max(62, rectH * aspect)));
    const padX = 52;
    const padY = 24;
    const w = rectW + padX * 2;
    const h = rectH + padY * 2;
    const topLbl = escapeXml(`${v.cols}${unitSuffix}`);
    const sideLbl = escapeXml(`${v.rows}${unitSuffix}`);
    const inner = `
      <rect x="${padX}" y="${padY}" width="${rectW}" height="${rectH}" rx="4" fill="#fff4d1" stroke="#4b3b31" stroke-width="2.8"/>
      <text x="${padX + rectW / 2}" y="${padY - 7}" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="13.5" font-weight="700" fill="#382b23">${topLbl}</text>
      <text x="${padX + rectW / 2}" y="${padY + rectH + 17}" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="13.5" font-weight="700" fill="#382b23">${topLbl}</text>
      <text x="${padX - 9}" y="${padY + rectH / 2 + 5}" text-anchor="end" font-family="Fredoka, sans-serif" font-size="13.5" font-weight="700" fill="#382b23">${sideLbl}</text>
      <text x="${padX + rectW + 9}" y="${padY + rectH / 2 + 5}" text-anchor="start" font-family="Fredoka, sans-serif" font-size="13.5" font-weight="700" fill="#382b23">${sideLbl}</text>
    `;
    wrap.appendChild(makeSvg(w, h, inner, "iw-visual-svg", `Rectangle ${v.cols} by ${v.rows}`));
    return wrap;
  }

  // compound (L-shaped rectilinear polygon with top-right cutout)
  const cutCols = Math.max(1, Math.min(v.cols - 1, v.cutout?.cols ?? Math.floor(v.cols / 2)));
  const cutRows = Math.max(1, Math.min(v.rows - 1, v.cutout?.rows ?? Math.floor(v.rows / 2)));
  const topW = v.cols - cutCols;
  const rightH = v.rows - cutRows;
  const scale = Math.min(180 / Math.max(1, v.cols), 82 / Math.max(1, v.rows));
  const fullW = Math.round(v.cols * scale);
  const fullH = Math.round(v.rows * scale);
  const notchX = Math.round(topW * scale);
  const notchY = Math.round(cutRows * scale);
  const ox = 46;
  const oy = 24;
  const svgW = ox + fullW + 52;
  const svgH = oy + fullH + 26;

  const pts = [
    [ox, oy],
    [ox + notchX, oy],
    [ox + notchX, oy + notchY],
    [ox + fullW, oy + notchY],
    [ox + fullW, oy + fullH],
    [ox, oy + fullH],
  ]
    .map(([x, y]) => `${x},${y}`)
    .join(" ");

  const inner = `
    <polygon points="${pts}" fill="#dcfce7" stroke="#4b3b31" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M ${ox + notchX} ${oy} L ${ox + fullW} ${oy} L ${ox + fullW} ${oy + notchY}" fill="none" stroke="#938073" stroke-width="1.3" stroke-dasharray="4 3"/>
    <text x="${ox - 8}" y="${oy + fullH / 2 + 4.5}" text-anchor="end" font-family="Fredoka, sans-serif" font-size="12.5" font-weight="700" fill="#382b23">${escapeXml(`${v.rows}${unitSuffix}`)}</text>
    <text x="${ox + fullW / 2}" y="${oy + fullH + 17}" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="12.5" font-weight="700" fill="#382b23">${escapeXml(`${v.cols}${unitSuffix}`)}</text>
    <text x="${ox + notchX / 2}" y="${oy - 7}" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="12.5" font-weight="700" fill="#1b6b38">${escapeXml(`${topW}${unitSuffix}`)}</text>
    <text x="${ox + fullW + 8}" y="${oy + notchY + (fullH - notchY) / 2 + 4.5}" text-anchor="start" font-family="Fredoka, sans-serif" font-size="12.5" font-weight="700" fill="#1b6b38">${escapeXml(`${rightH}${unitSuffix}`)}</text>
    <text x="${ox + notchX + (fullW - notchX) / 2}" y="${oy + notchY - 5}" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="11.5" font-weight="700" fill="#6c5a4e">${escapeXml(`${cutCols}${unitSuffix}`)}</text>
    <text x="${ox + notchX + 6}" y="${oy + notchY / 2 + 4}" text-anchor="start" font-family="Fredoka, sans-serif" font-size="11.5" font-weight="700" fill="#6c5a4e">${escapeXml(`${cutRows}${unitSuffix}`)}</text>
  `;
  wrap.appendChild(makeSvg(svgW, svgH, inner, "iw-visual-svg", "Compound L shape"));
  return wrap;
}

// ---------------------------------------------------------------------------
// 8. Number Line
// ---------------------------------------------------------------------------
function formatTickLabel(val: number, fractionDenom?: number): string {
  if (fractionDenom && fractionDenom >= 2) {
    const num = Math.round(val * fractionDenom);
    if (num === 0) return "0";
    if (num % fractionDenom === 0) return formatSignedNumber(num / fractionDenom);
    const sign = num < 0 ? "−" : "";
    const absNum = Math.abs(num);
    const g = gcd(absNum, fractionDenom);
    return `${sign}${absNum / g}/${fractionDenom / g}`;
  }
  return formatSignedNumber(val);
}

function renderNumberLine(
  v: Extract<ProblemVisual, { kind: "number_line" }>,
): HTMLDivElement {
  const wrap = el("div", "iw-visual-card iw-visual-number-line");
  const w = 420;
  const h = v.hopFrom !== undefined && v.hopBy !== undefined ? 96 : 74;
  const lineY = h - 30;
  const padX = 28;
  const span = Math.max(1e-6, v.max - v.min);
  const xOf = (val: number) => padX + ((val - v.min) / span) * (w - padX * 2);

  let inner = `
    <line x1="${padX - 10}" y1="${lineY}" x2="${w - padX + 10}" y2="${lineY}" stroke="#4b3b31" stroke-width="2.8" stroke-linecap="round"/>
    <polygon points="${padX - 14},${lineY} ${padX - 6},${lineY - 4.5} ${padX - 6},${lineY + 4.5}" fill="#4b3b31"/>
    <polygon points="${w - padX + 14},${lineY} ${w - padX + 6},${lineY - 4.5} ${w - padX + 6},${lineY + 4.5}" fill="#4b3b31"/>
  `;

  const totalSteps = Math.round(span / v.step);
  const safeSteps = Math.max(1, Math.min(40, totalSteps));
  const actualStep = totalSteps > 40 ? span / safeSteps : v.step;
  const labelStride = safeSteps > 12 ? Math.ceil(safeSteps / 10) : 1;

  for (let i = 0; i <= safeSteps; i++) {
    const val = i === safeSteps ? v.max : v.min + i * actualStep;
    const x = xOf(val);
    const isMajor = i === 0 || i === safeSteps || i % labelStride === 0;
    const isHiddenTarget =
      v.targetUnknown &&
      v.marker !== undefined &&
      Math.abs(val - v.marker) < actualStep * 0.25;
    const tickH = isMajor ? 8 : 5;
    inner += `<line x1="${x.toFixed(1)}" y1="${lineY - tickH}" x2="${x.toFixed(1)}" y2="${lineY + tickH}" stroke="#4b3b31" stroke-width="${isMajor ? 2.2 : 1.4}"/>`;

    if (isMajor && !isHiddenTarget) {
      const lbl = formatTickLabel(val, v.fractionDenom);
      inner += `<text x="${x.toFixed(1)}" y="${lineY + 22}" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="${safeSteps > 10 ? 11 : 12.5}" font-weight="700" fill="#4b3b31">${escapeXml(lbl)}</text>`;
    }
  }

  // Optional curved hop arrow
  if (v.hopFrom !== undefined && v.hopBy !== undefined) {
    const x1 = xOf(v.hopFrom);
    const x2 = xOf(v.hopFrom + v.hopBy);
    const midX = (x1 + x2) / 2;
    const arcTop = Math.max(14, lineY - 38);
    const hopLabel =
      v.hopBy >= 0
        ? `+${formatTickLabel(v.hopBy, v.fractionDenom)}`
        : formatTickLabel(v.hopBy, v.fractionDenom);
    const arrowDir = x2 >= x1 ? 1 : -1;
    inner += `
      <path d="M ${x1.toFixed(1)} ${lineY - 6} Q ${midX.toFixed(1)} ${arcTop.toFixed(1)} ${x2.toFixed(1)} ${lineY - 8}" fill="none" stroke="#1d8ea1" stroke-width="2.6" stroke-linecap="round"/>
      <polygon points="${x2.toFixed(1)},${lineY - 6} ${(x2 - arrowDir * 7).toFixed(1)},${lineY - 14} ${(x2 + arrowDir * 2).toFixed(1)},${lineY - 15}" fill="#1d8ea1"/>
      <rect x="${(midX - 20).toFixed(1)}" y="${Math.max(2, arcTop - 8).toFixed(1)}" width="40" height="18" rx="9" fill="#e0f7fa" stroke="#1d8ea1" stroke-width="1.6"/>
      <text x="${midX.toFixed(1)}" y="${(Math.max(2, arcTop - 8) + 12.5).toFixed(1)}" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="11.5" font-weight="700" fill="#135d6b">${escapeXml(hopLabel)}</text>
    `;
  }

  // Optional marker pin
  if (v.marker !== undefined) {
    const mx = xOf(v.marker);
    if (v.targetUnknown) {
      inner += `
        <circle cx="${mx.toFixed(1)}" cy="${lineY}" r="6" fill="#ffc93c" stroke="#4b3b31" stroke-width="2.2"/>
        <rect x="${(mx - 13).toFixed(1)}" y="${lineY - 34}" width="26" height="22" rx="8" fill="#ffe599" stroke="#c78512" stroke-width="2"/>
        <text x="${mx.toFixed(1)}" y="${lineY - 18.5}" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="14" font-weight="700" fill="#593503">?</text>
      `;
    } else {
      inner += `<circle cx="${mx.toFixed(1)}" cy="${lineY}" r="6.5" fill="#e44c5c" stroke="#4b3b31" stroke-width="2.2"/>`;
    }
  }

  wrap.appendChild(makeSvg(w, h, inner, "iw-visual-svg", "Number line"));
  return wrap;
}

// ---------------------------------------------------------------------------
// 9. Fraction Model
// ---------------------------------------------------------------------------
function renderFractionBarSvg(
  parts: number,
  shaded: number,
  fill: string,
  width: number,
): SVGSVGElement {
  const h = 34;
  const innerW = width - 6;
  const segW = innerW / parts;
  let inner = `<rect x="3" y="3" width="${innerW}" height="${h - 6}" rx="6" fill="#fffdf8" stroke="#4b3b31" stroke-width="2.4"/>`;
  for (let i = 0; i < parts; i++) {
    const x = 3 + i * segW;
    if (i < shaded) {
      inner += `<rect x="${x.toFixed(1)}" y="3" width="${segW.toFixed(1)}" height="${h - 6}" fill="${fill}"/>`;
    }
  }
  for (let i = 1; i < parts; i++) {
    const x = 3 + i * segW;
    inner += `<line x1="${x.toFixed(1)}" y1="3" x2="${x.toFixed(1)}" y2="${h - 3}" stroke="#4b3b31" stroke-width="1.8"/>`;
  }
  inner += `<rect x="3" y="3" width="${innerW}" height="${h - 6}" rx="6" fill="none" stroke="#4b3b31" stroke-width="2.4"/>`;
  return makeSvg(width, h, inner, "iw-visual-svg", `${shaded} of ${parts} bar`);
}

function renderFractionCircleSvg(
  parts: number,
  shaded: number,
  fill: string,
  size: number,
): SVGSVGElement {
  const c = size / 2;
  const r = c - 4;
  let inner = `<circle cx="${c}" cy="${c}" r="${r}" fill="#fffdf8" stroke="#4b3b31" stroke-width="2.4"/>`;
  for (let i = 0; i < parts; i++) {
    const a0 = -Math.PI / 2 + (i * 2 * Math.PI) / parts;
    const a1 = -Math.PI / 2 + ((i + 1) * 2 * Math.PI) / parts;
    const x0 = c + Math.cos(a0) * r;
    const y0 = c + Math.sin(a0) * r;
    const x1 = c + Math.cos(a1) * r;
    const y1 = c + Math.sin(a1) * r;
    const largeArc = a1 - a0 > Math.PI ? 1 : 0;
    const wedgeFill = i < shaded ? fill : "#fffdf8";
    inner += `<path d="M ${c} ${c} L ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z" fill="${wedgeFill}" stroke="#4b3b31" stroke-width="1.8" stroke-linejoin="round"/>`;
  }
  inner += `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="#4b3b31" stroke-width="2.4"/>`;
  return makeSvg(size, size, inner, "iw-visual-svg", `${shaded} of ${parts} circle`);
}

function renderFractionModel(
  v: Extract<ProblemVisual, { kind: "fraction_model" }>,
): HTMLDivElement {
  const isCompare = Boolean(v.compare);
  const wrap = el(
    "div",
    `iw-visual-card iw-visual-fraction is-${v.shape}${isCompare ? " is-compare" : ""}`,
  );

  const buildItem = (
    parts: number,
    shaded: number,
    fill: string,
    label?: string,
  ) => {
    const item = el("div", "iw-frac-item");
    if (v.shape === "bar") {
      item.appendChild(renderFractionBarSvg(parts, shaded, fill, isCompare ? 220 : 250));
    } else {
      item.appendChild(renderFractionCircleSvg(parts, shaded, fill, isCompare ? 84 : 96));
    }
    if (label) item.appendChild(el("span", "iw-frac-label", label));
    return item;
  };

  wrap.appendChild(buildItem(v.parts, v.shaded, "#49c973", v.label));
  if (v.compare) {
    wrap.appendChild(
      buildItem(v.compare.parts, v.compare.shaded, "#f5a623", v.compare.label),
    );
  }
  return wrap;
}

// ---------------------------------------------------------------------------
// 10. Clock Face
// ---------------------------------------------------------------------------
const ROMAN_HOURS = [
  "XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI",
];

function renderSingleClockSvg(
  hour: number,
  minute: number,
  roman: boolean,
  showMinuteTicks: boolean,
  displaySize: number,
): SVGSVGElement {
  const s = 140;
  const c = 70;
  const r = 61;
  let inner = `
    <circle cx="${c}" cy="${c}" r="${r + 5}" fill="#d99d43" stroke="#4b3b31" stroke-width="3"/>
    <circle cx="${c}" cy="${c}" r="${r}" fill="#fffdf6" stroke="#8f5d16" stroke-width="1.8"/>
  `;

  for (let i = 0; i < 60; i++) {
    const isHour = i % 5 === 0;
    if (!isHour && !showMinuteTicks) continue;
    const ang = -Math.PI / 2 + (i * Math.PI) / 30;
    const outer = r - 3;
    const len = isHour ? 7 : 3.5;
    const x1 = c + Math.cos(ang) * outer;
    const y1 = c + Math.sin(ang) * outer;
    const x2 = c + Math.cos(ang) * (outer - len);
    const y2 = c + Math.sin(ang) * (outer - len);
    inner += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${isHour ? "#4b3b31" : "#9c8b7a"}" stroke-width="${isHour ? 2.2 : 1.1}" stroke-linecap="round"/>`;
  }

  for (let h = 0; h < 12; h++) {
    const ang = -Math.PI / 2 + (h * Math.PI) / 6;
    const numR = roman ? r - 18.5 : r - 17;
    const tx = c + Math.cos(ang) * numR;
    const ty = c + Math.sin(ang) * numR + (roman ? 3.5 : 4.5);
    const txt = roman ? ROMAN_HOURS[h] : String(h === 0 ? 12 : h);
    inner += `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="${roman ? 10 : 12.5}" font-weight="700" fill="#382b23">${txt}</text>`;
  }

  // Smooth hour hand (includes minute fraction)
  const hAngle = -Math.PI / 2 + (((hour % 12) + minute / 60) * Math.PI) / 6;
  const hx = c + Math.cos(hAngle) * 28;
  const hy = c + Math.sin(hAngle) * 28;

  // Minute hand
  const mAngle = -Math.PI / 2 + (minute * Math.PI) / 30;
  const mx = c + Math.cos(mAngle) * 43;
  const my = c + Math.sin(mAngle) * 43;

  inner += `
    <line x1="${c}" y1="${c}" x2="${mx.toFixed(1)}" y2="${my.toFixed(1)}" stroke="#1c8699" stroke-width="3.2" stroke-linecap="round"/>
    <line x1="${c}" y1="${c}" x2="${hx.toFixed(1)}" y2="${hy.toFixed(1)}" stroke="#382b23" stroke-width="5.2" stroke-linecap="round"/>
    <circle cx="${c}" cy="${c}" r="4.5" fill="#eb981c" stroke="#4b3b31" stroke-width="1.8"/>
  `;

  const svg = makeSvg(s, s, inner, "iw-visual-clock-svg", "Analog clock");
  svg.style.width = `${displaySize}px`;
  svg.style.height = `${displaySize}px`;
  return svg;
}

function renderClockFace(
  v: Extract<ProblemVisual, { kind: "clock_face" }>,
): HTMLDivElement {
  const wrap = el("div", "iw-visual-card iw-visual-clocks");
  const size = v.secondClock ? 102 : 114;
  wrap.appendChild(
    renderSingleClockSvg(v.hour, v.minute, Boolean(v.roman), Boolean(v.showMinuteTicks), size),
  );
  if (v.secondClock) {
    wrap.appendChild(el("div", "iw-visual-clock-arrow", "→"));
    wrap.appendChild(
      renderSingleClockSvg(
        v.secondClock.hour,
        v.secondClock.minute,
        Boolean(v.roman),
        Boolean(v.showMinuteTicks),
        size,
      ),
    );
  }
  return wrap;
}

// ---------------------------------------------------------------------------
// 11. Data Chart (bar, pictogram, tally)
// ---------------------------------------------------------------------------
const CHART_COLORS = [
  "#49c973",
  "#f5a623",
  "#38bdd1",
  "#e85d6b",
  "#9b6cd6",
  "#4ea3d9",
];

function renderTallyMarksSvg(count: number): SVGSVGElement {
  const bundles = Math.floor(count / 5);
  const rem = count % 5;
  const bundleW = 30;
  const gap = 8;
  const remW = rem > 0 ? rem * 6 + 4 : 0;
  const w = Math.max(24, bundles * (bundleW + gap) + remW + 6);
  const h = 22;
  let inner = "";
  let x = 4;

  for (let b = 0; b < bundles; b++) {
    for (let i = 0; i < 4; i++) {
      const lx = x + i * 6;
      inner += `<line x1="${lx}" y1="3" x2="${lx}" y2="${h - 3}" stroke="#4b3b31" stroke-width="2.2" stroke-linecap="round"/>`;
    }
    inner += `<line x1="${x - 3}" y1="${h - 4}" x2="${x + 21}" y2="4" stroke="#d4522a" stroke-width="2.2" stroke-linecap="round"/>`;
    x += bundleW + gap;
  }

  for (let i = 0; i < rem; i++) {
    const lx = x + i * 6;
    inner += `<line x1="${lx}" y1="3" x2="${lx}" y2="${h - 3}" stroke="#4b3b31" stroke-width="2.2" stroke-linecap="round"/>`;
  }

  return makeSvg(w, h, inner, "iw-tally-svg", `${count} tally marks`);
}

function renderDataChart(
  v: Extract<ProblemVisual, { kind: "data_chart" }>,
): HTMLDivElement {
  const wrap = el("div", "iw-visual-card iw-visual-chart");
  const header = el("div", "iw-chart-header");
  header.appendChild(el("div", "iw-chart-title", v.title));
  if (v.scale && v.scale > 1) {
    const legendText =
      v.chartType === "pictogram"
        ? `Each ★ = ${v.scale}`
        : `Scale: ${v.scale}`;
    header.appendChild(el("span", "iw-chart-legend", legendText));
  }
  wrap.appendChild(header);

  if (v.chartType === "bar") {
    const w = 350;
    const h = 104;
    const leftPad = 34;
    const rightPad = 14;
    const topPad = 10;
    const botPad = 24;
    const plotW = w - leftPad - rightPad;
    const plotH = h - topPad - botPad;
    const rawMax = Math.max(1, ...v.items.map((it) => it.value));
    const step = v.scale && v.scale > 0 ? v.scale : rawMax <= 5 ? 1 : rawMax <= 12 ? 2 : Math.ceil(rawMax / 4);
    const maxVal = Math.max(step, Math.ceil(rawMax / step) * step);
    const tickCount = Math.min(5, Math.max(2, Math.round(maxVal / step)));
    const tickStep = maxVal / tickCount;

    let inner = "";
    for (let t = 0; t <= tickCount; t++) {
      const val = Math.round(t * tickStep);
      const y = topPad + plotH - (val / maxVal) * plotH;
      inner += `<line x1="${leftPad}" y1="${y.toFixed(1)}" x2="${w - rightPad}" y2="${y.toFixed(1)}" stroke="${t === 0 ? "#4b3b31" : "#e3d6be"}" stroke-width="${t === 0 ? 2 : 1}"/>`;
      inner += `<text x="${leftPad - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-family="Fredoka, sans-serif" font-size="10.5" font-weight="700" fill="#6c5a4e">${val}</text>`;
    }
    inner += `<line x1="${leftPad}" y1="${topPad}" x2="${leftPad}" y2="${topPad + plotH}" stroke="#4b3b31" stroke-width="2"/>`;

    const slotW = plotW / v.items.length;
    const barW = Math.min(36, slotW * 0.56);
    v.items.forEach((item, idx) => {
      const cx = leftPad + (idx + 0.5) * slotW;
      const barH = (item.value / maxVal) * plotH;
      const y = topPad + plotH - barH;
      const color = CHART_COLORS[idx % CHART_COLORS.length];
      inner += `<rect x="${(cx - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(1, barH).toFixed(1)}" rx="4" fill="${color}" stroke="#4b3b31" stroke-width="1.8"/>`;
      inner += `<text x="${cx.toFixed(1)}" y="${h - 7}" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="11" font-weight="700" fill="#382b23">${escapeXml(item.label)}</text>`;
    });

    wrap.appendChild(makeSvg(w, h, inner, "iw-visual-svg", v.title));
    return wrap;
  }

  if (v.chartType === "pictogram") {
    const scale = v.scale ?? 1;
    const table = el("div", "iw-picto-rows");
    for (const item of v.items) {
      const row = el("div", "iw-picto-row");
      row.appendChild(el("span", "iw-picto-label", item.label));
      const fullIcons = Math.floor(item.value / scale);
      const hasHalf = item.value % scale >= scale / 2;
      const total = Math.min(12, fullIcons + (hasHalf ? 1 : 0));
      const r = 8.5;
      const step = 20;
      const svgW = Math.max(24, total * step + 6);
      let inner = "";
      for (let i = 0; i < Math.min(12, fullIcons); i++) {
        inner += tokenSvgMarkup("star", 11 + i * step, 11, r);
      }
      if (hasHalf && fullIcons < 12) {
        const cx = 11 + fullIcons * step;
        const clipId = `iw-half-${++coinGradSeq}`;
        inner += `<defs><clipPath id="${clipId}"><rect x="${cx - r - 2}" y="0" width="${r + 2}" height="22"/></clipPath></defs>`;
        inner += `<g clip-path="url(#${clipId})">${tokenSvgMarkup("star", cx, 11, r)}</g>`;
      }
      row.appendChild(makeSvg(svgW, 22, inner, "iw-picto-svg"));
      table.appendChild(row);
    }
    wrap.appendChild(table);
    return wrap;
  }

  // tally table
  const table = el("div", "iw-tally-table");
  for (const item of v.items) {
    const row = el("div", "iw-tally-row");
    row.appendChild(el("span", "iw-tally-label", item.label));
    row.appendChild(renderTallyMarksSvg(item.value));
    table.appendChild(row);
  }
  wrap.appendChild(table);
  return wrap;
}

// ---------------------------------------------------------------------------
// 12. Geometry Figure
// ---------------------------------------------------------------------------
function regularPolygonPoints(
  cx: number,
  cy: number,
  r: number,
  sides: number,
  startAngle = -Math.PI / 2,
): string {
  const pts: string[] = [];
  for (let i = 0; i < sides; i++) {
    const a = startAngle + (i * 2 * Math.PI) / sides;
    pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
  }
  return pts.join(" ");
}

function renderMiniPatternShape(name: string, size = 32): SVGSVGElement {
  const key = name.trim().toLowerCase();
  const c = size / 2;
  const r = size * 0.36;
  let inner = "";

  if (key === "circle") {
    inner = `<circle cx="${c}" cy="${c}" r="${r}" fill="#ff7a7a" stroke="#4b3b31" stroke-width="2.2"/>`;
  } else if (key === "triangle") {
    inner = `<polygon points="${regularPolygonPoints(c, c + 2, r * 1.12, 3)}" fill="#52c96c" stroke="#4b3b31" stroke-width="2.2" stroke-linejoin="round"/>`;
  } else if (key === "square") {
    const s = r * 1.68;
    inner = `<rect x="${(c - s / 2).toFixed(1)}" y="${(c - s / 2).toFixed(1)}" width="${s.toFixed(1)}" height="${s.toFixed(1)}" rx="3" fill="#46c4d4" stroke="#4b3b31" stroke-width="2.2"/>`;
  } else if (key === "rectangle") {
    const rw = r * 2.15;
    const rh = r * 1.32;
    inner = `<rect x="${(c - rw / 2).toFixed(1)}" y="${(c - rh / 2).toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" rx="3" fill="#5b9df0" stroke="#4b3b31" stroke-width="2.2"/>`;
  } else if (key === "pentagon") {
    inner = `<polygon points="${regularPolygonPoints(c, c + 1, r * 1.06, 5)}" fill="#f29b4b" stroke="#4b3b31" stroke-width="2.2" stroke-linejoin="round"/>`;
  } else if (key === "star") {
    inner = tokenSvgMarkup("star", c, c, r * 1.02);
  } else if (key === "diamond" || key === "rhombus") {
    inner = `<polygon points="${c},${c - r * 1.1} ${c + r * 0.85},${c} ${c},${c + r * 1.1} ${c - r * 0.85},${c}" fill="#b380f2" stroke="#4b3b31" stroke-width="2.2" stroke-linejoin="round"/>`;
  } else if (key === "hexagon") {
    inner = `<polygon points="${regularPolygonPoints(c, c, r * 1.05, 6, 0)}" fill="#f5a623" stroke="#4b3b31" stroke-width="2.2" stroke-linejoin="round"/>`;
  } else if (key === "berry" || key === "gem" || key === "acorn" || key === "dot") {
    inner = tokenSvgMarkup(key, c, c, r);
  } else {
    inner = `<rect x="2" y="2" width="${size - 4}" height="${size - 4}" rx="8" fill="#fff4d1" stroke="#4b3b31" stroke-width="2"/>
      <text x="${c}" y="${c + 5}" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="13" font-weight="700" fill="#382b23">${escapeXml(name.slice(0, 4))}</text>`;
  }

  return makeSvg(size, size, inner, "iw-pattern-shape", name);
}

/** Render a crisp SVG icon for a choice button (e.g. "shape:triangle"). */
export function renderChoiceIcon(icon: string | undefined, size = 40): SVGSVGElement | null {
  if (!icon) return null;
  if (icon.startsWith("shape:")) {
    return renderMiniPatternShape(icon.slice("shape:".length), size);
  }
  return null;
}

function renderPolygonMarkup(shapeName?: string, sides?: number): string {
  const key = (shapeName ?? "").trim().toLowerCase();
  const cx = 80;
  const cy = 50;
  const fill = "#d6f5e3";
  const stroke = "#4b3b31";

  if (key.includes("circle") || key.includes("oval")) {
    const rx = key.includes("oval") ? 50 : 38;
    return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="38" fill="${fill}" stroke="${stroke}" stroke-width="3"/>`;
  }
  if (key.includes("rect")) {
    return `<rect x="24" y="22" width="112" height="56" rx="3" fill="${fill}" stroke="${stroke}" stroke-width="3"/>`;
  }
  if (key.includes("square")) {
    return `<rect x="44" y="14" width="72" height="72" rx="3" fill="${fill}" stroke="${stroke}" stroke-width="3"/>`;
  }
  if (key.includes("trapezoid")) {
    return `<polygon points="44,20 116,20 134,80 26,80" fill="${fill}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>`;
  }
  if (key.includes("rhombus") || key.includes("diamond")) {
    return `<polygon points="80,12 126,50 80,88 34,50" fill="${fill}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>`;
  }
  if (key.includes("parallelogram")) {
    return `<polygon points="42,22 132,22 118,78 28,78" fill="${fill}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>`;
  }
  if (key.includes("heart")) {
    return `<path d="M 80 84 C 36 58 28 24 54 18 C 68 15 76 26 80 34 C 84 26 92 15 106 18 C 132 24 124 58 80 84 Z" fill="#ffd9df" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>`;
  }

  let n = sides ?? 4;
  if (key.includes("tri")) n = 3;
  else if (key.includes("pent")) n = 5;
  else if (key.includes("hex")) n = 6;
  else if (key.includes("hept")) n = 7;
  else if (key.includes("oct")) n = 8;

  const start = n === 4 ? -Math.PI / 4 : -Math.PI / 2;
  return `<polygon points="${regularPolygonPoints(cx, cy + (n === 3 ? 6 : 0), 39, n, start)}" fill="${fill}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>`;
}

function renderSolidMarkup(shapeName?: string): string {
  const key = (shapeName ?? "cube").trim().toLowerCase();
  const s = "#4b3b31";

  if (key.includes("sphere")) {
    return `
      <defs>
        <radialGradient id="iw-sph-grad" cx="35%" cy="32%" r="65%">
          <stop offset="0%" stop-color="#c9f7ff"/>
          <stop offset="65%" stop-color="#49b8c9"/>
          <stop offset="100%" stop-color="#227585"/>
        </radialGradient>
      </defs>
      <circle cx="80" cy="50" r="37" fill="url(#iw-sph-grad)" stroke="${s}" stroke-width="2.8"/>
      <ellipse cx="80" cy="50" rx="37" ry="12" fill="none" stroke="${s}" stroke-width="1.4" stroke-dasharray="4 3" opacity="0.55"/>
    `;
  }

  if (key.includes("cylinder")) {
    return `
      <path d="M 48 24 L 48 76 A 32 11 0 0 0 112 76 L 112 24 Z" fill="#8be0d4" stroke="${s}" stroke-width="2.6" stroke-linejoin="round"/>
      <ellipse cx="80" cy="76" rx="32" ry="11" fill="none" stroke="${s}" stroke-width="1.3" stroke-dasharray="4 3" opacity="0.5"/>
      <ellipse cx="80" cy="24" rx="32" ry="11" fill="#c7f5ee" stroke="${s}" stroke-width="2.6"/>
    `;
  }

  if (key.includes("cone")) {
    return `
      <path d="M 80 12 L 46 76 A 34 11 0 0 0 114 76 Z" fill="#ffd98a" stroke="${s}" stroke-width="2.6" stroke-linejoin="round"/>
      <ellipse cx="80" cy="76" rx="34" ry="11" fill="#f5b84c" stroke="${s}" stroke-width="2" opacity="0.55"/>
      <path d="M 46 76 A 34 11 0 0 0 114 76" fill="none" stroke="${s}" stroke-width="2.6"/>
      <path d="M 46 76 A 34 11 0 0 1 114 76" fill="none" stroke="${s}" stroke-width="1.4" stroke-dasharray="4 3" opacity="0.6"/>
    `;
  }

  if (key.includes("pyramid")) {
    return `
      <polygon points="80,12 40,68 78,86" fill="#ffd07a" stroke="${s}" stroke-width="2.6" stroke-linejoin="round"/>
      <polygon points="80,12 78,86 120,66" fill="#eba038" stroke="${s}" stroke-width="2.6" stroke-linejoin="round"/>
      <line x1="40" y1="68" x2="82" y2="54" stroke="${s}" stroke-width="1.4" stroke-dasharray="4 3" opacity="0.6"/>
      <line x1="120" y1="66" x2="82" y2="54" stroke="${s}" stroke-width="1.4" stroke-dasharray="4 3" opacity="0.6"/>
      <line x1="80" y1="12" x2="82" y2="54" stroke="${s}" stroke-width="1.4" stroke-dasharray="4 3" opacity="0.6"/>
    `;
  }

  if (key.includes("cuboid") || key.includes("prism")) {
    return `
      <polygon points="28,36 96,36 96,82 28,82" fill="#8cd9a4" stroke="${s}" stroke-width="2.6" stroke-linejoin="round"/>
      <polygon points="28,36 52,18 120,18 96,36" fill="#c9f4d5" stroke="${s}" stroke-width="2.6" stroke-linejoin="round"/>
      <polygon points="96,36 120,18 120,64 96,82" fill="#52b570" stroke="${s}" stroke-width="2.6" stroke-linejoin="round"/>
    `;
  }

  // cube
  return `
    <polygon points="44,34 94,34 94,84 44,84" fill="#8cd9a4" stroke="${s}" stroke-width="2.6" stroke-linejoin="round"/>
    <polygon points="44,34 66,16 116,16 94,34" fill="#c9f4d5" stroke="${s}" stroke-width="2.6" stroke-linejoin="round"/>
    <polygon points="94,34 116,16 116,66 94,84" fill="#52b570" stroke="${s}" stroke-width="2.6" stroke-linejoin="round"/>
  `;
}

function renderGeometryFigure(
  v: Extract<ProblemVisual, { kind: "geometry_figure" }>,
): HTMLDivElement {
  const wrap = el("div", `iw-visual-card iw-visual-geometry is-${v.figure}`);

  if (v.figure === "polygon") {
    wrap.appendChild(
      makeSvg(160, 100, renderPolygonMarkup(v.shapeName, v.sides), "iw-visual-svg", v.shapeName ?? "Polygon"),
    );
    return wrap;
  }

  if (v.figure === "solid") {
    wrap.appendChild(
      makeSvg(160, 100, renderSolidMarkup(v.shapeName), "iw-visual-svg", v.shapeName ?? "3D solid"),
    );
    return wrap;
  }

  if (v.figure === "symmetry") {
    const shape = renderPolygonMarkup(v.shapeName ?? "heart", v.sides);
    const line = `<line x1="80" y1="6" x2="80" y2="94" stroke="#e03131" stroke-width="2.4" stroke-dasharray="6 4" stroke-linecap="round"/>`;
    wrap.appendChild(makeSvg(160, 100, shape + line, "iw-visual-svg", "Symmetry figure"));
    return wrap;
  }

  if (v.figure === "angle") {
    const deg = v.angleDeg ?? 90;
    const rad = (deg * Math.PI) / 180;
    const vx = 76;
    const vy = 80;
    const len = 64;
    const x1 = vx + len;
    const y1 = vy;
    const x2 = vx + Math.cos(-rad) * len;
    const y2 = vy + Math.sin(-rad) * len;

    let arcMarkup = "";
    if (Math.abs(deg - 90) < 0.5) {
      const sq = 16;
      arcMarkup = `<path d="M ${vx + sq} ${vy} L ${vx + sq} ${vy - sq} L ${vx} ${vy - sq}" fill="#ffe9be" fill-opacity="0.7" stroke="#d48a1f" stroke-width="2.2"/>`;
    } else {
      const ar = 24;
      const ax1 = vx + ar;
      const ay1 = vy;
      const ax2 = vx + Math.cos(-rad) * ar;
      const ay2 = vy + Math.sin(-rad) * ar;
      arcMarkup = `<path d="M ${vx} ${vy} L ${ax1.toFixed(1)} ${ay1.toFixed(1)} A ${ar} ${ar} 0 0 0 ${ax2.toFixed(1)} ${ay2.toFixed(1)} Z" fill="#ffe9be" opacity="0.78"/>
        <path d="M ${ax1.toFixed(1)} ${ay1.toFixed(1)} A ${ar} ${ar} 0 0 0 ${ax2.toFixed(1)} ${ay2.toFixed(1)}" fill="none" stroke="#d48a1f" stroke-width="2.4"/>`;
    }

    const inner = `
      ${arcMarkup}
      <line x1="${vx}" y1="${vy}" x2="${x1}" y2="${y1}" stroke="#4b3b31" stroke-width="3.2" stroke-linecap="round"/>
      <line x1="${vx}" y1="${vy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#4b3b31" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="${vx}" cy="${vy}" r="4.5" fill="#e44c5c" stroke="#4b3b31" stroke-width="1.8"/>
    `;
    wrap.appendChild(makeSvg(170, 96, inner, "iw-visual-svg", "Angle figure"));
    return wrap;
  }

  if (v.figure === "grid_point") {
    const max = v.gridMax ?? 6;
    const size = 132;
    const padL = 24;
    const padB = 22;
    const padT = 12;
    const padR = 14;
    const plot = size - padL - padR;
    const plotH = size - padT - padB;
    const stepX = plot / max;
    const stepY = plotH / max;
    const xOf = (x: number) => padL + x * stepX;
    const yOf = (y: number) => padT + (max - y) * stepY;

    let inner = `<rect x="${padL}" y="${padT}" width="${plot}" height="${plotH}" fill="#fffdf8" stroke="#d5c6ac" stroke-width="1.2"/>`;
    for (let i = 0; i <= max; i++) {
      const gx = xOf(i);
      const gy = yOf(i);
      inner += `<line x1="${gx.toFixed(1)}" y1="${padT}" x2="${gx.toFixed(1)}" y2="${padT + plotH}" stroke="${i === 0 ? "#4b3b31" : "#e3d6be"}" stroke-width="${i === 0 ? 2 : 1}"/>`;
      inner += `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${padL + plot}" y2="${gy.toFixed(1)}" stroke="${i === 0 ? "#4b3b31" : "#e3d6be"}" stroke-width="${i === 0 ? 2 : 1}"/>`;
      if (max <= 6 || i % 2 === 0) {
        inner += `<text x="${gx.toFixed(1)}" y="${size - 6}" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="10" font-weight="700" fill="#6c5a4e">${i}</text>`;
        if (i > 0) {
          inner += `<text x="${padL - 6}" y="${(gy + 3.5).toFixed(1)}" text-anchor="end" font-family="Fredoka, sans-serif" font-size="10" font-weight="700" fill="#6c5a4e">${i}</text>`;
        }
      }
    }
    inner += `<text x="${padL + plot + 6}" y="${padT + plotH + 4}" font-family="Fredoka, sans-serif" font-size="11" font-weight="700" fill="#4b3b31">x</text>`;
    inner += `<text x="${padL - 3}" y="${padT - 2}" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="11" font-weight="700" fill="#4b3b31">y</text>`;

    if (v.point) {
      const [px, py] = v.point;
      const sx = xOf(px);
      const sy = yOf(py);
      inner += `<line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${sx.toFixed(1)}" y2="${(padT + plotH).toFixed(1)}" stroke="#d48a1f" stroke-width="1.3" stroke-dasharray="3 2"/>`;
      inner += `<line x1="${padL}" y1="${sy.toFixed(1)}" x2="${sx.toFixed(1)}" y2="${sy.toFixed(1)}" stroke="#d48a1f" stroke-width="1.3" stroke-dasharray="3 2"/>`;
      inner += tokenSvgMarkup("star", sx, sy, 7.5);
    }

    wrap.appendChild(makeSvg(size, size, inner, "iw-visual-svg", "Coordinate grid"));
    return wrap;
  }

  // pattern
  const row = el("div", "iw-pattern-row");
  for (const item of v.patternItems ?? []) {
    row.appendChild(renderMiniPatternShape(item, 34));
  }
  if (v.showQuestionSlot) {
    row.appendChild(el("div", "iw-pattern-slot", "?"));
  }
  wrap.appendChild(row);
  return wrap;
}

// ---------------------------------------------------------------------------
// 13. Concept Card (Custom Knowledge Graphs)
// ---------------------------------------------------------------------------
function resolveDiagramSrc(imageUrl: string): string {
  if (/^https?:\/\//i.test(imageUrl) || imageUrl.startsWith("data:")) {
    return imageUrl;
  }
  const base = resolveApiBase();
  return imageUrl.startsWith("/") ? `${base}${imageUrl}` : `${base}/${imageUrl}`;
}

function openDiagramLightbox(src: string, title: string, alt: string): void {
  const existing = document.querySelector(".iw-diagram-lightbox");
  if (existing) existing.remove();

  const overlay = el("div", "iw-diagram-lightbox");
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", title);

  const frame = el("div", "iw-diagram-lightbox-frame");
  const header = el("div", "iw-diagram-lightbox-head");
  header.appendChild(el("div", "iw-diagram-lightbox-title", title));
  const closeBtn = el("button", "iw-diagram-lightbox-close", "Close");
  closeBtn.type = "button";
  header.appendChild(closeBtn);

  const img = document.createElement("img");
  img.className = "iw-diagram-lightbox-img";
  img.src = src;
  img.alt = alt;

  frame.append(header, img);
  overlay.appendChild(frame);

  const close = () => {
    window.removeEventListener("keydown", onKey);
    overlay.remove();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };
  closeBtn.onclick = close;
  overlay.onclick = (e) => {
    if (e.target === overlay) close();
  };
  window.addEventListener("keydown", onKey);
  document.body.appendChild(overlay);
}

function renderConceptCard(
  v: Extract<ProblemVisual, { kind: "concept_card" }>,
): HTMLDivElement {
  const hasImage = Boolean(v.imageUrl && v.imageUrl.trim());
  const wrap = el(
    "div",
    hasImage
      ? "iw-visual-card iw-concept-card has-diagram"
      : "iw-visual-card iw-concept-card",
  );

  const head = el("div", "iw-concept-card-head");
  if (v.badge) {
    head.appendChild(el("span", "iw-concept-badge", v.badge));
  }
  head.appendChild(el("div", "iw-concept-title", v.title));
  wrap.appendChild(head);

  if (hasImage && v.imageUrl) {
    const src = resolveDiagramSrc(v.imageUrl.trim());
    const alt = v.imageAlt || v.title;
    const figureBtn = el("button", "iw-concept-diagram-btn") as HTMLButtonElement;
    figureBtn.type = "button";
    figureBtn.title = "Click to zoom diagram";
    figureBtn.setAttribute("aria-label", `Zoom diagram: ${v.title}`);

    const img = document.createElement("img");
    img.className = "iw-concept-diagram-img";
    img.src = src;
    img.alt = alt;
    img.loading = "eager";
    img.onerror = () => {
      figureBtn.classList.add("iw-hidden");
      wrap.classList.remove("has-diagram");
    };

    const zoomBadge = el("span", "iw-concept-zoom-badge", "Tap to zoom");
    figureBtn.append(img, zoomBadge);
    figureBtn.onclick = (e) => {
      e.stopPropagation();
      openDiagramLightbox(src, v.title, alt);
    };
    wrap.appendChild(figureBtn);

    if (v.imageCaption) {
      wrap.appendChild(el("div", "iw-concept-caption", v.imageCaption));
    }
  }

  if (v.steps && v.steps.length > 0) {
    const flow = el("div", "iw-concept-steps");
    v.steps.forEach((step, idx) => {
      const trimmed = step.trim();
      const isUnknown = trimmed === "?" || trimmed.includes("?");
      flow.appendChild(
        el(
          "span",
          isUnknown ? "iw-concept-step is-unknown" : "iw-concept-step",
          trimmed,
        ),
      );
      if (idx < v.steps!.length - 1) {
        const arrow = makeSvg(
          16,
          12,
          `<path d="M1.5 6H13M9.5 2.5L13.5 6L9.5 9.5" fill="none" stroke="#856e5c" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
          "iw-concept-arrow",
        );
        flow.appendChild(arrow);
      }
    });
    wrap.appendChild(flow);
  }

  if (v.facts && v.facts.length > 0) {
    const table = el("div", "iw-concept-facts");
    for (const fact of v.facts) {
      const row = el("div", "iw-concept-fact-row");
      row.appendChild(el("span", "iw-concept-fact-label", fact.label));
      row.appendChild(el("span", "iw-concept-fact-value", fact.value));
      table.appendChild(row);
    }
    wrap.appendChild(table);
  }

  if (v.note) {
    wrap.appendChild(el("div", "iw-concept-note", v.note));
  }

  return wrap;
}

// ---------------------------------------------------------------------------
// Public Entry Point
// ---------------------------------------------------------------------------
export function renderProblemVisual(
  v: ProblemVisual | undefined,
): HTMLDivElement | null {
  if (!v) return null;
  switch (v.kind) {
    case "fact_ladder":
      return renderFactLadder(v);
    case "dot_count":
      return renderDotCount(v);
    case "ten_frame":
      return renderTenFrame(v);
    case "group_ops":
      return renderGroupOps(v);
    case "base_ten":
      return renderBaseTen(v);
    case "coins":
      return renderCoins(v);
    case "array_grid":
      return renderArrayGrid(v);
    case "number_line":
      return renderNumberLine(v);
    case "fraction_model":
      return renderFractionModel(v);
    case "clock_face":
      return renderClockFace(v);
    case "data_chart":
      return renderDataChart(v);
    case "geometry_figure":
      return renderGeometryFigure(v);
    case "concept_card":
      return renderConceptCard(v);
    default:
      return null;
  }
}
