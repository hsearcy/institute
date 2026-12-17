export const graphicsLabels = {
  auto: "Auto", low: "Laptop", balanced: "Balanced", high: "Enhanced",
} as const;
export type GraphicsMode = keyof typeof graphicsLabels;
export type Level = Exclude<GraphicsMode, "auto">;
export const graphicsKey = "wildreach.graphics.v1";

export function graphicsMode(value: string | null): GraphicsMode {
  return value && Object.hasOwn(graphicsLabels, value) ? value as GraphicsMode : "auto";
}

export function initialGraphics() {
  const override = new URLSearchParams(location.search).get("graphics");
  if (override) return graphicsMode(override);
  try { return graphicsMode(localStorage.getItem(graphicsKey)); } catch { return "auto"; }
}

// Only the 3D buffer scales. DOM text, input and camera stay in CSS pixels.
export function renderScale(level: Level, width: number, height: number, dpr: number) {
  const pixels = { low: 800_000, balanced: 1_500_000, high: 3_000_000 }[level];
  const cap = { low: 0.83, balanced: 1, high: 1.25 }[level];
  return Math.min(dpr || 1, cap, Math.sqrt(pixels / Math.max(1, width * height)));
}

export class Graphics {
  level: Level;
  private elapsed = 0;
  private frames = 0;
  private good = 0;
  private bad = 0;
  private settle = 2500;
  private cooldown = 0;

  constructor(readonly mode: GraphicsMode) {
    this.level = mode === "auto" ? "balanced" : mode;
  }

  // Require multiple slow windows to react, not one shader compile or zone load.
  // A failed upgrade must earn sustained headroom before another attempt.
  sample(ms: number): boolean {
    if (this.mode !== "auto" || !(ms > 0) || ms > 500) return false;
    this.cooldown = Math.max(0, this.cooldown - ms);
    if (this.settle > 0) { this.settle -= ms; return false; }
    this.elapsed += ms;
    this.frames++;
    if (this.elapsed < 1000) return false;
    const avg = this.elapsed / this.frames;
    this.elapsed = this.frames = 0;
    this.bad = avg > 32 ? this.bad + 1 : 0;
    this.good = avg < 19 && !this.cooldown ? this.good + 1 : 0;
    if (this.bad >= 2 && this.level !== "low") {
      this.level = this.level === "high" ? "balanced" : "low";
      this.cooldown = 60_000;
    } else if (this.good >= 16 && this.level !== "high") {
      this.level = this.level === "low" ? "balanced" : "high";
    } else return false;
    this.bad = this.good = 0;
    this.settle = 1500;
    return true;
  }
}
