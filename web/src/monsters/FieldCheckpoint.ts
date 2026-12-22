import type { FieldPosition, MonsterSaveState } from "@institute/shared";

type Pose = Pick<FieldPosition, "x" | "z" | "yaw" | "camYaw">;

/** One explorer, one visit. Only sample the overworld, never a staged battle or cutscene. */
export class FieldCheckpoint {
  private last: Pose;
  private dirty = false;
  private changedAt = 0;
  private savedAt = performance.now();
  private seq: number;
  private readonly zone: FieldPosition["zoneId"];
  private readonly profileId: string;
  private readonly visit: number;

  constructor(state: MonsterSaveState, initial: Pose,
    private readonly save: (profileId: string, visit: number, position: FieldPosition) => void) {
    this.last = initial;
    this.zone = state.currentZoneId;
    this.profileId = state.profileId;
    this.visit = state.positionVisit ?? 0;
    this.seq = state.position?.seq ?? 0;
  }

  track(state: MonsterSaveState, pose: Pose, now: number) {
    if (state.profileId !== this.profileId || state.currentZoneId !== this.zone ||
        (state.positionVisit ?? 0) !== this.visit) return;
    this.seq = Math.max(this.seq, state.position?.seq ?? 0);
    const prev = this.last;
    if (Math.abs(pose.x - prev.x) + Math.abs(pose.z - prev.z) > 0.001 ||
        Math.abs(pose.yaw - prev.yaw) + Math.abs(pose.camYaw - prev.camYaw) > 0.001) {
      this.last = pose;
      this.dirty = true;
      this.changedAt = now;
    }
    // Save shortly after stopping, and periodically on long walks.
    if (now - this.changedAt >= 250 || now - this.savedAt >= 3000) this.flush(now);
  }

  flush(now = performance.now(), force = false) {
    if (!this.dirty && !force) return;
    this.dirty = false;
    this.savedAt = now;
    this.save(this.profileId, this.visit, { ...this.last, zoneId: this.zone, seq: ++this.seq });
  }
}
