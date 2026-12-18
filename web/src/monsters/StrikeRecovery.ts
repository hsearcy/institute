// Wall timers may expire inside hitstop. Hand off only after the attacker plants.
export class StrikeRecovery {
  protected state: "active" | "finished" | "cancelled" = "active";
  private pending?: () => void;

  afterReturn(next: () => void) {
    if (this.state === "finished") next();
    else if (this.state === "active") this.pending = next;
  }

  finish() {
    if (this.state !== "active") return;
    this.state = "finished";
    const next = this.pending;
    this.pending = undefined;
    next?.();
  }

  cancel() {
    if (this.state !== "active") return;
    this.state = "cancelled";
    this.pending = undefined;
  }
}
