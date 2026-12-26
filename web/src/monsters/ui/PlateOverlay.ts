import {
  DiagramStatusResponseSchema,
  type ConceptCardVisual,
  type DiagramOcclusion,
  type VisualHotspot,
  type ZoomCrumb,
} from "@institute/shared";
import { resolveApiBase } from "../MathGateClient";
import "./visual-plates.css";

const SVG_NS = "http://www.w3.org/2000/svg";
const POLL_INTERVAL_MS = 1800;
const POLL_MAX_ATTEMPTS = 15;

export interface InteractivePlateOptions {
  compact?: boolean;
  onRegenerate?: () => Promise<void>;
}

export interface PlateLightboxOptions {
  src: string;
  title: string;
  alt: string;
  hotspots?: VisualHotspot[];
  occlusion?: DiagramOcclusion;
  provenanceLabel?: string;
  topicId?: string;
  diagramKey?: string;
  onRegenerate?: () => Promise<void>;
  onPlateUpdated?: (next: {
    imageUrl: string;
    thumbUrl?: string | null;
    hotspots?: VisualHotspot[];
  }) => void;
}

interface PositionedHotspot {
  hotspot: VisualHotspot;
  side: "left" | "right";
  railY: number;
  isOccluded: boolean;
  isKnockout: boolean;
  pinLabel: string;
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

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function isEditableFocused(): boolean {
  if (typeof document === "undefined") return false;
  const active = document.activeElement as HTMLElement | null;
  if (!active) return false;
  const tag = active.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return Boolean(active.isContentEditable);
}

/** Resolve a relative server diagram URL against the configured API base. */
export function resolveDiagramSrc(url: string): string {
  const trimmed = url.trim();
  if (/^(?:https?:|data:|blob:)/i.test(trimmed)) {
    return trimmed;
  }
  const base = resolveApiBase();
  return trimmed.startsWith("/") ? `${base}${trimmed}` : `${base}/${trimmed}`;
}

function sanitizeHotspots(hotspots: VisualHotspot[] | undefined): VisualHotspot[] {
  if (!Array.isArray(hotspots) || hotspots.length === 0) return [];
  return hotspots.filter((h) => {
    if (!h || !h.id || !h.label) return false;
    if (!Array.isArray(h.anchor) || h.anchor.length !== 2) return false;
    if (!Array.isArray(h.box2d) || h.box2d.length !== 4) return false;
    return (
      Number.isFinite(h.anchor[0]) &&
      Number.isFinite(h.anchor[1]) &&
      h.box2d.every((n) => Number.isFinite(n))
    );
  });
}

/**
 * Simple vertical collision relaxation along a perimeter rail (0..1000 space)
 * so label pills stay near their anchors while never overlapping vertically.
 */
function relaxRailPositions(
  items: PositionedHotspot[],
  minY = 82,
  maxY = 918,
  idealGap = 148,
): void {
  if (items.length <= 1) {
    if (items.length === 1) {
      items[0].railY = clamp(items[0].hotspot.anchor[1], minY, maxY);
    }
    return;
  }

  items.sort((a, b) => a.hotspot.anchor[1] - b.hotspot.anchor[1]);
  const span = maxY - minY;
  const gap = Math.min(idealGap, span / (items.length - 1));

  for (const item of items) {
    item.railY = clamp(item.hotspot.anchor[1], minY, maxY);
  }

  for (let pass = 0; pass < 6; pass++) {
    for (let i = 1; i < items.length; i++) {
      if (items[i].railY - items[i - 1].railY < gap) {
        items[i].railY = items[i - 1].railY + gap;
      }
    }
    if (items[items.length - 1].railY > maxY) {
      items[items.length - 1].railY = maxY;
    }
    for (let i = items.length - 2; i >= 0; i--) {
      if (items[i + 1].railY - items[i].railY < gap) {
        items[i].railY = items[i + 1].railY - gap;
      }
    }
    if (items[0].railY < minY) {
      items[0].railY = minY;
    }
  }
}

function buildPositionedHotspots(
  hotspots: VisualHotspot[] | undefined,
  occlusion: DiagramOcclusion | undefined,
  compact: boolean,
): PositionedHotspot[] {
  const valid = sanitizeHotspots(hotspots);
  if (valid.length === 0) return [];

  const targetSet = new Set(occlusion?.targetHotspotIds ?? []);
  const knockoutSet = new Set(occlusion?.knockoutHotspotIds ?? []);

  let selected = valid;
  if (compact && typeof occlusion?.compactBattleLabels === "number") {
    const limit = Math.max(0, occlusion.compactBattleLabels);
    const priority = valid.filter(
      (h) => targetSet.has(h.id) || knockoutSet.has(h.id),
    );
    const others = valid.filter(
      (h) => !targetSet.has(h.id) && !knockoutSet.has(h.id),
    );
    selected = [...priority, ...others.slice(0, limit)];
  }

  let numberSeq = 1;
  const positioned: PositionedHotspot[] = selected.map((h) => {
    const isKnockout = knockoutSet.has(h.id);
    const isOccluded = !isKnockout && targetSet.has(h.id);
    const side: "left" | "right" =
      h.side ?? (h.anchor[0] < 500 ? "left" : "right");
    const pinLabel = isKnockout
      ? "✕"
      : isOccluded
        ? "?"
        : String(numberSeq++);
    return {
      hotspot: h,
      side,
      railY: clamp(h.anchor[1], 82, 918),
      isOccluded,
      isKnockout,
      pinLabel,
    };
  });

  const leftItems = positioned.filter((p) => p.side === "left");
  const rightItems = positioned.filter((p) => p.side === "right");
  relaxRailPositions(leftItems);
  relaxRailPositions(rightItems);

  return positioned;
}

function populateDefBar(
  bar: HTMLDivElement,
  item: PositionedHotspot | null,
  hasHotspots: boolean,
): void {
  bar.innerHTML = "";
  if (!item) {
    bar.className = "iw-plate-def-bar is-idle";
    bar.textContent = hasHotspots
      ? "Hover or tap any callout to inspect its role."
      : "";
    return;
  }

  if (item.isOccluded) {
    bar.className = "iw-plate-def-bar is-occluded";
    bar.appendChild(el("span", "iw-plate-def-tag is-occluded", "? Hidden Target"));
    bar.appendChild(
      el(
        "span",
        undefined,
        "Identify this marked structure from its visual cues on the plate.",
      ),
    );
    return;
  }

  if (item.isKnockout) {
    bar.className = "iw-plate-def-bar is-knockout";
    bar.appendChild(el("span", "iw-plate-def-tag is-knockout", "✕ Perturbed"));
    bar.appendChild(el("span", "iw-plate-def-name", `${item.hotspot.label}:`));
    bar.appendChild(el("span", undefined, item.hotspot.shortDef));
    return;
  }

  bar.className = "iw-plate-def-bar";
  bar.appendChild(el("span", "iw-plate-def-name", `${item.hotspot.label}:`));
  bar.appendChild(el("span", undefined, item.hotspot.shortDef));
}

interface PlateInteractiveDom {
  stage: HTMLDivElement;
  defBar: HTMLDivElement | null;
  legendBar: HTMLDivElement | null;
}

/**
 * Builds the interactive plate stage (image + SVG halos/leaders + HTML pins or
 * perimeter-rail pills + inspection bar / compact legend). Shared cleanly by
 * inline cards and the fullscreen Lightbox.
 */
function buildInteractivePlateDom(opts: {
  imgSrc: string;
  alt: string;
  hotspots: VisualHotspot[] | undefined;
  occlusion: DiagramOcclusion | undefined;
  compact: boolean;
  allowLightboxTrigger: boolean;
  onRequestLightbox?: () => void;
  onImageError?: () => void;
  fadeIn?: boolean;
}): PlateInteractiveDom {
  const positioned = buildPositionedHotspots(
    opts.hotspots,
    opts.occlusion,
    opts.compact,
  );
  const hasHotspots = positioned.length > 0;

  const stage = el(
    "div",
    `iw-plate-stage ${opts.compact ? "is-pin-mode" : "is-rail-mode"}${opts.fadeIn ? " is-plate-fading-in" : ""}`,
  );
  const mediaWrap = el("div", "iw-plate-media-wrap");

  const img = document.createElement("img");
  img.className = "iw-plate-img";
  img.src = opts.imgSrc;
  img.alt = opts.alt;
  img.loading = "eager";
  if (opts.onImageError) {
    img.onerror = opts.onImageError;
  }
  mediaWrap.appendChild(img);

  const haloById = new Map<string, SVGRectElement>();
  const leaderById = new Map<string, SVGPolylineElement>();
  const controlElsById = new Map<string, HTMLElement[]>();
  const registerControl = (id: string, node: HTMLElement) => {
    const list = controlElsById.get(id);
    if (list) list.push(node);
    else controlElsById.set(id, [node]);
  };

  let defBar: HTMLDivElement | null = null;
  let legendBar: HTMLDivElement | null = null;
  let activeId: string | null = null;

  const setActive = (nextId: string | null) => {
    activeId = nextId;
    const activeItem =
      positioned.find((p) => p.hotspot.id === nextId) ?? null;

    for (const p of positioned) {
      const id = p.hotspot.id;
      const isOn = id === nextId;
      const halo = haloById.get(id);
      if (halo) {
        const base =
          "iw-plate-halo" +
          (p.isKnockout ? " is-knockout" : p.isOccluded ? " is-occluded" : "");
        halo.setAttribute("class", isOn ? `${base} is-active` : base);
      }
      const leader = leaderById.get(id);
      if (leader) {
        const base =
          "iw-plate-leader" +
          (p.isKnockout ? " is-knockout" : p.isOccluded ? " is-occluded" : "");
        leader.setAttribute("class", isOn ? `${base} is-active` : base);
      }
      const ctrls = controlElsById.get(id) ?? [];
      for (const ctrl of ctrls) {
        ctrl.classList?.toggle("is-active", isOn);
      }
    }

    if (defBar) {
      populateDefBar(defBar, activeItem, hasHotspots);
      if (opts.compact) {
        defBar.style.display = activeItem ? "flex" : "none";
      }
    }
  };

  if (hasHotspots) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 1000 1000");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("class", "iw-plate-svg-overlay");
    svg.setAttribute("aria-hidden", "true");

    const htmlLayer = el("div", "iw-plate-html-overlay");

    for (const item of positioned) {
      const { hotspot, side, railY, isOccluded, isKnockout, pinLabel } = item;
      const [ymin, xmin, ymax, xmax] = hotspot.box2d;
      const [ax, ay] = hotspot.anchor;

      // 1. Box2D target halo (skip giant >35%-area boxes so we never wrap the whole canvas in dashed lines)
      const boxW = Math.max(18, clamp(xmax - xmin, 0, 1000));
      const boxH = Math.max(18, clamp(ymax - ymin, 0, 1000));
      if (boxW * boxH <= 350_000) {
        const rect = document.createElementNS(SVG_NS, "rect");
        rect.setAttribute("x", String(clamp(xmin, 0, 1000)));
        rect.setAttribute("y", String(clamp(ymin, 0, 1000)));
        rect.setAttribute("width", String(boxW));
        rect.setAttribute("height", String(boxH));
        rect.setAttribute("rx", "18");
        rect.setAttribute("vector-effect", "non-scaling-stroke");
        rect.setAttribute(
          "class",
          "iw-plate-halo" +
            (isKnockout ? " is-knockout" : isOccluded ? " is-occluded" : ""),
        );
        svg.appendChild(rect);
        haloById.set(hotspot.id, rect);
      }

      const bindInteractions = (btn: HTMLButtonElement) => {
        btn.addEventListener?.("mouseenter", () => setActive(hotspot.id));
        btn.addEventListener?.("focus", () => setActive(hotspot.id));
        btn.addEventListener?.("click", (e) => {
          e.stopPropagation();
          setActive(activeId === hotspot.id ? null : hotspot.id);
        });
      };

      if (opts.compact) {
        // Compact Battle Enamel Pin
        const pin = el(
          "button",
          "iw-plate-pin" +
            (isKnockout ? " is-knockout" : isOccluded ? " is-occluded" : " is-numbered"),
          pinLabel,
        );
        pin.type = "button";
        pin.style.left = `${(clamp(ax, 25, 975) / 10).toFixed(2)}%`;
        pin.style.top = `${(clamp(ay, 35, 965) / 10).toFixed(2)}%`;
        pin.setAttribute(
          "aria-label",
          isOccluded
            ? "Hidden target structure"
            : isKnockout
              ? `Perturbed structure: ${hotspot.label}`
              : `${pinLabel}: ${hotspot.label}`,
        );
        bindInteractions(pin);
        registerControl(hotspot.id, pin);
        htmlLayer.appendChild(pin);
      } else {
        // Full Perimeter-Rail Mode: crisp elbow leader + anchor dot + rail pill
        const railEdgeX = side === "left" ? 218 : 782;
        const elbowX =
          side === "left"
            ? Math.min(ax, Math.max(railEdgeX + 26, Math.round((ax + railEdgeX) * 0.5)))
            : Math.max(ax, Math.min(railEdgeX - 26, Math.round((ax + railEdgeX) * 0.5)));

        const poly = document.createElementNS(SVG_NS, "polyline");
        poly.setAttribute(
          "points",
          `${ax.toFixed(1)},${ay.toFixed(1)} ${elbowX.toFixed(1)},${railY.toFixed(1)} ${railEdgeX.toFixed(1)},${railY.toFixed(1)}`,
        );
        poly.setAttribute("vector-effect", "non-scaling-stroke");
        poly.setAttribute(
          "class",
          "iw-plate-leader" +
            (isKnockout ? " is-knockout" : isOccluded ? " is-occluded" : ""),
        );
        svg.appendChild(poly);
        leaderById.set(hotspot.id, poly);

        // Anchor dot (keep crisp target dot without duplicating the "?" already on the rail pill)
        const dot = el(
          "button",
          "iw-plate-anchor-dot" +
            (isKnockout ? " is-knockout" : isOccluded ? " is-occluded" : ""),
          isKnockout ? "✕" : "",
        );
        dot.type = "button";
        dot.style.left = `${(clamp(ax, 15, 985) / 10).toFixed(2)}%`;
        dot.style.top = `${(clamp(ay, 15, 985) / 10).toFixed(2)}%`;
        dot.setAttribute(
          "aria-label",
          isOccluded ? "Hidden target structure" : hotspot.label,
        );
        bindInteractions(dot);
        registerControl(hotspot.id, dot);
        htmlLayer.appendChild(dot);

        // Perimeter-rail pill
        const pill = el(
          "button",
          `iw-plate-rail-pill is-${side}` +
            (isKnockout ? " is-knockout" : isOccluded ? " is-occluded" : ""),
        );
        pill.type = "button";
        pill.style.top = `${(railY / 10).toFixed(2)}%`;
        if (isOccluded) {
          pill.textContent = "?";
          pill.title = "Hidden target structure";
        } else if (isKnockout) {
          pill.appendChild(el("span", "iw-plate-pill-mark", "✕"));
          pill.appendChild(el("span", undefined, hotspot.label));
          pill.title = `Perturbed: ${hotspot.label}`;
        } else {
          pill.textContent = hotspot.label;
          pill.title = hotspot.label;
        }
        bindInteractions(pill);
        registerControl(hotspot.id, pill);
        htmlLayer.appendChild(pill);
      }
    }

    mediaWrap.appendChild(svg);
    mediaWrap.appendChild(htmlLayer);

    // Definition bar
    defBar = el("div", "iw-plate-def-bar is-idle");
    populateDefBar(defBar, null, true);
    if (opts.compact) {
      defBar.style.display = "none";
    }

    // Compact 1-line legend strip directly beneath the plate
    if (opts.compact) {
      legendBar = el("div", "iw-plate-compact-legend");
      positioned.forEach((item, idx) => {
        if (idx > 0) {
          legendBar!.appendChild(el("span", "iw-plate-legend-sep", "·"));
        }
        const entry = el("button", "iw-plate-legend-item");
        entry.type = "button";
        const keySpan = el(
          "span",
          "iw-plate-legend-key" +
            (item.isKnockout
              ? " is-knockout"
              : item.isOccluded
                ? " is-occluded"
                : ""),
          `${item.pinLabel}:`,
        );
        const textVal = item.isOccluded
          ? "Hidden target"
          : item.isKnockout
            ? `Perturbed (${item.hotspot.label})`
            : item.hotspot.label;
        entry.append(keySpan, el("span", undefined, ` ${textVal}`));
        entry.addEventListener?.("mouseenter", () => setActive(item.hotspot.id));
        entry.addEventListener?.("click", (e) => {
          e.stopPropagation();
          setActive(activeId === item.hotspot.id ? null : item.hotspot.id);
        });
        registerControl(item.hotspot.id, entry);
        legendBar!.appendChild(entry);
      });
    }
  }

  if (opts.allowLightboxTrigger && opts.onRequestLightbox) {
    const zoomBtn = el("button", "iw-plate-zoom-btn", opts.compact ? "Z · Zoom" : "Zoom (Z)");
    zoomBtn.type = "button";
    zoomBtn.setAttribute("aria-label", `Zoom plate: ${opts.alt}`);
    zoomBtn.addEventListener?.("click", (e) => {
      e.stopPropagation();
      opts.onRequestLightbox?.();
    });
    mediaWrap.appendChild(zoomBtn);

    mediaWrap.addEventListener?.("click", (e) => {
      e.stopPropagation();
      opts.onRequestLightbox?.();
    });
  }

  stage.appendChild(mediaWrap);
  return { stage, defBar, legendBar };
}

/**
 * Fullscreen modal rendering a Field Atlas plate in full Perimeter-Rail
 * interactive mode with hover tooltips, occlusion/knockout handling, and a
 * live Regenerate Plate button.
 */
export function openPlateLightbox(opts: PlateLightboxOptions): void {
  if (typeof document === "undefined" || !document.body) return;

  const existing = document.querySelector(".iw-diagram-lightbox");
  if (existing) existing.remove();

  const overlay = el("div", "iw-diagram-lightbox iw-plate-lightbox");
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", opts.title);

  const frame = el("div", "iw-diagram-lightbox-frame iw-plate-lightbox-frame");
  const header = el("div", "iw-diagram-lightbox-head");
  header.appendChild(el("div", "iw-diagram-lightbox-title", opts.title));

  const actions = el("div", "iw-plate-lightbox-actions");
  let regenBtn: HTMLButtonElement | null = null;
  if (opts.topicId || opts.onRegenerate) {
    regenBtn = el("button", "iw-plate-regen-btn", "Regenerate Plate");
    regenBtn.type = "button";
    actions.appendChild(regenBtn);
  }

  const closeBtn = el("button", "iw-diagram-lightbox-close", "Close");
  closeBtn.type = "button";
  actions.appendChild(closeBtn);
  header.appendChild(actions);

  const body = el("div", "iw-plate-lightbox-body");
  const statusLine = el("div", "iw-plate-lightbox-status");
  statusLine.style.display = "none";

  let currentSrc = resolveDiagramSrc(opts.src);
  let currentHotspots = opts.hotspots;

  const renderBody = (fadeIn = false) => {
    body.innerHTML = "";
    const dom = buildInteractivePlateDom({
      imgSrc: currentSrc,
      alt: opts.alt,
      hotspots: currentHotspots,
      occlusion: opts.occlusion,
      compact: false,
      allowLightboxTrigger: false,
      fadeIn,
    });
    body.appendChild(dom.stage);
    if (dom.defBar) body.appendChild(dom.defBar);
    if (opts.provenanceLabel) {
      body.appendChild(
        el("div", "iw-plate-provenance", `Source: ${opts.provenanceLabel}`),
      );
    }
    body.appendChild(statusLine);
  };

  renderBody(false);

  if (regenBtn) {
    regenBtn.onclick = async () => {
      if (!regenBtn) return;
      regenBtn.disabled = true;
      regenBtn.classList.add("is-busy");
      regenBtn.textContent = "Regenerating...";
      statusLine.style.display = "none";

      try {
        if (opts.onRegenerate) {
          await opts.onRegenerate();
          const pollKey = opts.diagramKey || opts.topicId;
          if (pollKey) {
            const res = await fetch(
              `${resolveApiBase()}/diagrams/${encodeURIComponent(pollKey)}/status`,
            );
            if (res.ok) {
              const parsed = DiagramStatusResponseSchema.safeParse(await res.json());
              if (parsed.success && parsed.data.imageUrl) {
                const rawUrl = parsed.data.imageUrl;
                currentSrc = resolveDiagramSrc(rawUrl);
                currentHotspots = parsed.data.hotspots;
                opts.onPlateUpdated?.({
                  imageUrl: rawUrl,
                  thumbUrl: parsed.data.thumbUrl,
                  hotspots: parsed.data.hotspots,
                });
              }
            }
          } else {
            const sep = currentSrc.includes("?") ? "&" : "?";
            currentSrc = `${currentSrc}${sep}v=${Date.now()}`;
          }
          renderBody(true);
        } else if (opts.topicId) {
          const res = await fetch(
            `${resolveApiBase()}/diagrams/${encodeURIComponent(opts.topicId)}/regenerate`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({}),
            },
          );
          if (!res.ok) {
            throw new Error(`Regenerate failed (${res.status})`);
          }
          const parsed = DiagramStatusResponseSchema.safeParse(await res.json());
          if (!parsed.success || !parsed.data.imageUrl) {
            throw new Error("Invalid regenerate response");
          }
          const freshUrl = resolveDiagramSrc(parsed.data.imageUrl);
          currentSrc = freshUrl.includes("?v=")
            ? freshUrl
            : `${freshUrl}${freshUrl.includes("?") ? "&" : "?"}v=${Date.now()}`;
          currentHotspots = parsed.data.hotspots;
          opts.onPlateUpdated?.({
            imageUrl: parsed.data.imageUrl,
            thumbUrl: parsed.data.thumbUrl,
            hotspots: parsed.data.hotspots,
          });
          renderBody(true);
        }

        regenBtn.textContent = "Updated!";
        setTimeout(() => {
          if (regenBtn && regenBtn.isConnected) {
            regenBtn.textContent = "Regenerate Plate";
            regenBtn.disabled = false;
            regenBtn.classList.remove("is-busy");
          }
        }, 1200);
      } catch {
        statusLine.textContent = "Could not regenerate plate right now. Please try again.";
        statusLine.style.display = "block";
        regenBtn.textContent = "Regenerate Plate";
        regenBtn.disabled = false;
        regenBtn.classList.remove("is-busy");
      }
    };
  }

  frame.append(header, body);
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

function buildLoadingPlaceholder(): HTMLDivElement {
  const shell = el("div", "iw-plate-loading-shell");
  shell.appendChild(el("div", "iw-plate-loading-emblem", "✦"));
  shell.appendChild(
    el("div", "iw-plate-loading-label", "Sketching Field Atlas plate..."),
  );
  shell.appendChild(
    el("div", "iw-plate-loading-sub", "Illustrating anatomical structures in the background"),
  );
  return shell;
}

function makeArrowSvg(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 16 12");
  svg.setAttribute("width", "16");
  svg.setAttribute("height", "12");
  svg.setAttribute("class", "iw-concept-arrow");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML =
    '<path d="M1.5 6H13M9.5 2.5L13.5 6L9.5 9.5" fill="none" stroke="#856e5c" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>';
  return svg;
}

/**
 * Renders a ConceptCardVisual as an interactive Field Atlas plate with
 * progressive non-blocking loading, responsive dual-mode hotspots (full
 * perimeter rails vs compact battle enamel pins), occlusion & knockout cues,
 * Lightbox zoom (`Z` or click), and graceful text-only fallback.
 */
export function renderInteractivePlate(
  v: ConceptCardVisual,
  opts?: InteractivePlateOptions,
): HTMLDivElement {
  let isCompact = Boolean(opts?.compact);
  let currentImageUrl = v.imageUrl?.trim() || "";
  let currentThumbUrl = v.thumbUrl?.trim() || "";
  let currentHotspots = v.hotspots;

  const hasInitialMedia = Boolean(currentImageUrl || currentThumbUrl);
  const isGenerating =
    v.diagramStatus === "generating" && !hasInitialMedia && Boolean(v.diagramKey);

  const wrap = el(
    "div",
    "iw-visual-card iw-concept-card iw-plate-card" +
      (hasInitialMedia || isGenerating ? " has-diagram" : "") +
      (isCompact ? " is-plate-compact" : ""),
  );

  // Header
  const head = el("div", "iw-concept-card-head");
  if (v.badge) {
    head.appendChild(el("span", "iw-concept-badge", v.badge));
  }
  head.appendChild(el("div", "iw-concept-title", v.title));
  wrap.appendChild(head);

  // Dynamic plate mount slot (supports seamless progressive loading & compact auto-detect)
  const plateSlot = el("div", "iw-plate-slot");
  wrap.appendChild(plateSlot);

  const openCurrentLightbox = () => {
    const fullSrc = currentImageUrl || currentThumbUrl;
    if (!fullSrc) return;
    openPlateLightbox({
      src: fullSrc,
      title: v.title,
      alt: v.imageAlt || v.title,
      hotspots: currentHotspots,
      occlusion: v.occlusion,
      provenanceLabel: v.provenanceLabel,
      topicId: v.topicId,
      diagramKey: v.diagramKey,
      onRegenerate: opts?.onRegenerate,
      onPlateUpdated: (next) => {
        currentImageUrl = next.imageUrl;
        if (next.thumbUrl) currentThumbUrl = next.thumbUrl;
        if (next.hotspots) currentHotspots = next.hotspots;
        if (wrap.isConnected) {
          mountPlateContent(true);
        }
      },
    });
  };

  let zListenerBound = false;
  const bindZShortcut = () => {
    if (zListenerBound || typeof window === "undefined") return;
    zListenerBound = true;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!wrap.isConnected) {
        window.removeEventListener("keydown", onKeyDown);
        zListenerBound = false;
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key !== "z" && e.key !== "Z") return;
      if (isEditableFocused()) return;
      if (document.querySelector(".iw-diagram-lightbox")) return;
      if (!currentImageUrl && !currentThumbUrl) return;
      const rect = wrap.getBoundingClientRect?.();
      if (rect && rect.width === 0 && rect.height === 0) return;
      e.preventDefault();
      openCurrentLightbox();
    };
    window.addEventListener("keydown", onKeyDown);
  };

  const mountPlateContent = (fadeIn = false) => {
    plateSlot.innerHTML = "";
    const displayUrl = isCompact
      ? currentThumbUrl || currentImageUrl
      : currentImageUrl || currentThumbUrl;

    if (!displayUrl) {
      if (isGenerating) {
        plateSlot.appendChild(buildLoadingPlaceholder());
      }
      return;
    }

    wrap.classList?.add("has-diagram");
    const dom = buildInteractivePlateDom({
      imgSrc: resolveDiagramSrc(displayUrl),
      alt: v.imageAlt || v.title,
      hotspots: currentHotspots,
      occlusion: v.occlusion,
      compact: isCompact,
      allowLightboxTrigger: true,
      onRequestLightbox: openCurrentLightbox,
      onImageError: () => {
        plateSlot.innerHTML = "";
        wrap.classList?.remove("has-diagram");
      },
      fadeIn,
    });

    plateSlot.appendChild(dom.stage);
    if (dom.legendBar) plateSlot.appendChild(dom.legendBar);
    if (dom.defBar) plateSlot.appendChild(dom.defBar);
    if (v.imageCaption && !isCompact) {
      plateSlot.appendChild(el("div", "iw-concept-caption", v.imageCaption));
    }
    bindZShortcut();
  };

  mountPlateContent(false);

  // If caller sets data-plate-compact="true" on an ancestor container instead of
  // passing opts.compact explicitly, adapt automatically right after mount.
  if (
    opts?.compact === undefined &&
    typeof queueMicrotask === "function" &&
    typeof window !== "undefined"
  ) {
    queueMicrotask(() => {
      if (!wrap.isConnected) return;
      const inCompactHost = Boolean(wrap.closest?.('[data-plate-compact="true"]'));
      if (inCompactHost && !isCompact) {
        isCompact = true;
        wrap.classList?.add("is-plate-compact");
        mountPlateContent(false);
      }
    });
  }

  // Progressive polling when diagramStatus === "generating"
  if (isGenerating && v.diagramKey && typeof window !== "undefined") {
    const key = v.diagramKey;
    let attempts = 0;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const scheduleNext = () => {
      if (attempts >= POLL_MAX_ATTEMPTS) return;
      timerId = setTimeout(async () => {
        if (!wrap.isConnected) {
          if (timerId !== null) clearTimeout(timerId);
          return;
        }
        attempts += 1;
        try {
          const res = await fetch(
            `${resolveApiBase()}/diagrams/${encodeURIComponent(key)}/status`,
          );
          if (!wrap.isConnected) return;
          if (res.ok) {
            const parsed = DiagramStatusResponseSchema.safeParse(await res.json());
            if (parsed.success) {
              if (parsed.data.status === "ready" && parsed.data.imageUrl) {
                currentImageUrl = parsed.data.imageUrl;
                currentThumbUrl = parsed.data.thumbUrl || "";
                if (parsed.data.hotspots.length > 0) {
                  currentHotspots = parsed.data.hotspots;
                }
                mountPlateContent(true);
                return;
              }
              if (parsed.data.status === "failed") {
                plateSlot.innerHTML = "";
                wrap.classList?.remove("has-diagram");
                return;
              }
            }
          }
        } catch {
          // Transient poll error; retry until POLL_MAX_ATTEMPTS.
        }
        if (wrap.isConnected && attempts < POLL_MAX_ATTEMPTS) {
          scheduleNext();
        } else if (wrap.isConnected && !currentImageUrl && !currentThumbUrl) {
          const hasTextFallback = Boolean(
            (v.steps && v.steps.length > 0) ||
              (v.facts && v.facts.length > 0) ||
              v.note,
          );
          if (hasTextFallback) {
            plateSlot.innerHTML = "";
            wrap.classList?.remove("has-diagram");
          } else {
            const shell = plateSlot.querySelector?.(".iw-plate-loading-shell");
            shell?.classList?.add("is-settled");
            const lbl = plateSlot.querySelector?.(".iw-plate-loading-label");
            if (lbl) lbl.textContent = "Field plate is still preparing.";
          }
        }
      }, POLL_INTERVAL_MS);
    };

    scheduleNext();
  }

  // Structured steps (preserved for text-only and hybrid cards)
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
        flow.appendChild(makeArrowSvg());
      }
    });
    wrap.appendChild(flow);
  }

  // Structured facts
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

  // Note
  if (v.note) {
    wrap.appendChild(el("div", "iw-concept-note", v.note));
  }

  // Subtle italicized provenance footer
  if (v.provenanceLabel) {
    wrap.appendChild(
      el("div", "iw-plate-provenance", `Source: ${v.provenanceLabel}`),
    );
  }

  return wrap;
}

/**
 * Renders a sleek 1-line 20px-tall spatial zoom breadcrumb
 * (e.g. Cell > Plasma Membrane > Lipid Bilayer). Parent crumbs are clickable
 * buttons calling onPeekTopic; the current leaf crumb is bold teal.
 */
export function renderSpatialZoomBreadcrumb(
  zoomTrail: ZoomCrumb[] | undefined,
  onPeekTopic?: (topicId: string, label: string) => void,
): HTMLDivElement | null {
  if (!zoomTrail || zoomTrail.length === 0) return null;

  const nav = el("div", "iw-zoom-breadcrumb");
  nav.setAttribute("role", "navigation");
  nav.setAttribute("aria-label", "Spatial zoom trail");

  zoomTrail.forEach((crumb, idx) => {
    if (idx > 0) {
      const sep = el("span", "iw-zoom-sep", ">");
      sep.setAttribute("aria-hidden", "true");
      nav.appendChild(sep);
    }

    const isLeaf = idx === zoomTrail.length - 1;
    if (isLeaf) {
      const leaf = el("span", "iw-zoom-crumb is-current", crumb.label);
      leaf.setAttribute("aria-current", "location");
      if (crumb.scaleLevel) {
        leaf.title = `${crumb.label} (${crumb.scaleLevel})`;
      }
      nav.appendChild(leaf);
    } else {
      const btn = el("button", "iw-zoom-crumb is-parent", crumb.label);
      btn.type = "button";
      btn.title = crumb.scaleLevel
        ? `Inspect ${crumb.label} (${crumb.scaleLevel})`
        : `Inspect ${crumb.label}`;
      btn.onclick = (e) => {
        e.stopPropagation();
        onPeekTopic?.(crumb.topicId, crumb.label);
      };
      nav.appendChild(btn);
    }
  });

  return nav;
}

export const InteractivePlateRenderer = {
  resolveDiagramSrc,
  renderInteractivePlate,
  openPlateLightbox,
  renderSpatialZoomBreadcrumb,
};
