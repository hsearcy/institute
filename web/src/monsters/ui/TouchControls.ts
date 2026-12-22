export interface TouchActions {
  canPlay(): boolean;
  jump(): void;
  aim(): boolean;
  endAim(throwOrb: boolean): void;
}

// A hold belongs to one finger. Losing capture, hiding the HUD or switching
// apps cancels it, which must never count as a deliberate orb release.
function bindHold(
  el: HTMLElement,
  start: (event: PointerEvent) => boolean,
  end: (released: boolean) => void,
  move?: (event: PointerEvent) => void,
) {
  let owner: number | null = null;
  el.onpointerdown = e => {
    if (owner !== null || e.button !== 0 || !start(e)) return;
    e.preventDefault();
    owner = e.pointerId;
    el.setPointerCapture(owner);
    el.classList.add("is-held");
    move?.(e);
  };
  el.onpointermove = e => { if (e.pointerId === owner) move?.(e); };
  const finish = (e?: PointerEvent) => {
    if (owner === null || (e && e.pointerId !== owner)) return;
    const id = owner;
    owner = null;
    if (el.hasPointerCapture(id)) el.releasePointerCapture(id);
    el.classList.remove("is-held");
    end(e?.type === "pointerup");
  };
  el.onpointerup = el.onpointercancel = el.onlostpointercapture = finish;
  el.oncontextmenu = e => e.preventDefault();
  return () => finish();
}

export class TouchControls {
  x = 0;
  z = 0;
  sprint = false;
  private readonly cancelStick: () => void;
  private readonly cancelOrb: () => void;
  private readonly orb: HTMLButtonElement;

  constructor(private layer: HTMLElement, actions: TouchActions, orbIcon: string) {
    layer.classList.add("iw-touch", "iw-touch-blocked");
    const stick = document.createElement("div");
    stick.className = "iw-stick";
    stick.setAttribute("aria-label", "Drag to walk. Push to the edge to run.");
    stick.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true" fill="currentColor">
      <path d="M43 15 50 8 57 15Z M43 85 50 92 57 85Z M15 43 8 50 15 57Z M85 43 92 50 85 57Z"/></svg>`;
    const knob = document.createElement("span");
    stick.append(knob);
    const buttons = document.createElement("div");
    buttons.className = "iw-touch-buttons";
    buttons.innerHTML = `
      <button type="button" class="iw-touch-orb" aria-label="Hold to aim, release to throw a Capture Orb">${orbIcon}Hold Orb</button>
      <button type="button" class="iw-touch-jump">
        <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M5 13 14 4 23 13 M14 5V19 M7 24H21"/></svg>Jump</button>`;
    layer.append(stick, buttons);
    const jump = buttons.querySelector<HTMLButtonElement>(".iw-touch-jump")!;
    this.orb = buttons.querySelector<HTMLButtonElement>(".iw-touch-orb")!;
    // A second finger does not reliably produce a click while the stick is held.
    jump.onpointerdown = e => {
      if (e.button === 0 && actions.canPlay()) {
        e.preventDefault();
        actions.jump();
      }
    };
    jump.onclick = e => { if (e.detail === 0 && actions.canPlay()) actions.jump(); };
    this.cancelOrb = bindHold(this.orb, () => actions.canPlay() && actions.aim(),
      released => actions.endAim(released && actions.canPlay()));
    let cx = 0, cy = 0, radius = 0;
    this.cancelStick = bindHold(stick, () => {
      if (!actions.canPlay()) return false;
      const rect = stick.getBoundingClientRect();
      cx = rect.x + rect.width / 2;
      cy = rect.y + rect.height / 2;
      radius = rect.width / 2;
      return radius > 0;
    }, () => {
      this.x = this.z = 0;
      this.sprint = false;
      knob.style.transform = "";
    }, e => {
      const dx = e.clientX - cx, dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);
      const scale = Math.min(1, radius * 0.64 / (dist || 1));
      knob.style.transform = `translate(${dx * scale}px, ${dy * scale}px)`;
      const moving = dist > radius * 0.16;
      this.x = moving ? dx / dist : 0;
      this.z = moving ? dy / dist : 0;
      this.sprint = dist >= radius * 0.78;
    });
  }

  setEnabled(enabled: boolean, canAim = false) {
    this.layer.classList.toggle("iw-touch-blocked", !enabled);
    if (!enabled) this.cancelStick();
    if (!enabled || !canAim) this.cancelOrb();
    if (this.orb.hidden === canAim) this.orb.hidden = !canAim;
  }
}
