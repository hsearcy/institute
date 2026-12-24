import { REGION_PODS, ZONE_BOUNDS, type PlayableZoneId } from "@institute/shared";
import { isInSafeSettlement } from "../WildHabitats";

export const FOG_GRID_SIZE = 48;
export const FOG_CELL_COUNT = FOG_GRID_SIZE * FOG_GRID_SIZE;
export const FOG_BYTE_LENGTH = Math.ceil(FOG_CELL_COUNT / 8); // 288 bytes
export const FOG_REVEAL_RADIUS = 38;
export const FOG_AUTO_COMPLETE_RATIO = 0.92;

export interface MapFogSnapshot {
  zoneId: PlayableZoneId;
  bits: Uint8Array;
  version: number;
  chartedPct: number;
  fullyCharted: boolean;
}

const STORAGE_PREFIX = "institute_map_fog_v1:";

export function createEmptyFogBits(): Uint8Array {
  return new Uint8Array(FOG_BYTE_LENGTH);
}

export function encodeFogBits(bits: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bits.length; i++) {
    bin += String.fromCharCode(bits[i]!);
  }
  if (typeof btoa === "function") return btoa(bin);
  return Buffer.from(bits).toString("base64");
}

export function decodeFogBits(encoded: string | undefined | null): Uint8Array {
  const out = createEmptyFogBits();
  if (!encoded || typeof encoded !== "string") return out;
  try {
    if (typeof atob === "function") {
      const bin = atob(encoded);
      const len = Math.min(out.length, bin.length);
      for (let i = 0; i < len; i++) out[i] = bin.charCodeAt(i);
    } else {
      const buf = Buffer.from(encoded, "base64");
      out.set(buf.subarray(0, out.length));
    }
  } catch {
    // ignore malformed strings
  }
  return out;
}

export function mergeFogBits(target: Uint8Array, incoming: Uint8Array): boolean {
  let changed = false;
  const len = Math.min(target.length, incoming.length);
  for (let i = 0; i < len; i++) {
    const merged = target[i]! | incoming[i]!;
    if (merged !== target[i]) {
      target[i] = merged;
      changed = true;
    }
  }
  return changed;
}

export function worldToFogCell(
  x: number,
  z: number,
  zoneId: PlayableZoneId,
): { gx: number; gz: number } {
  const b = ZONE_BOUNDS[zoneId];
  const u = (x - b.minX) / Math.max(1e-6, b.maxX - b.minX);
  const v = (z - b.minZ) / Math.max(1e-6, b.maxZ - b.minZ);
  const gx = Math.max(0, Math.min(FOG_GRID_SIZE - 1, Math.floor(u * FOG_GRID_SIZE)));
  const gz = Math.max(0, Math.min(FOG_GRID_SIZE - 1, Math.floor(v * FOG_GRID_SIZE)));
  return { gx, gz };
}

export function fogCellCenterWorld(
  gx: number,
  gz: number,
  zoneId: PlayableZoneId,
): { x: number; z: number } {
  const b = ZONE_BOUNDS[zoneId];
  return {
    x: b.minX + ((gx + 0.5) / FOG_GRID_SIZE) * (b.maxX - b.minX),
    z: b.minZ + ((gz + 0.5) / FOG_GRID_SIZE) * (b.maxZ - b.minZ),
  };
}

export function getFogBit(bits: Uint8Array, gx: number, gz: number): boolean {
  if (gx < 0 || gz < 0 || gx >= FOG_GRID_SIZE || gz >= FOG_GRID_SIZE) return false;
  const idx = gz * FOG_GRID_SIZE + gx;
  return (bits[idx >> 3]! & (1 << (idx & 7))) !== 0;
}

export function setFogBit(bits: Uint8Array, gx: number, gz: number): boolean {
  if (gx < 0 || gz < 0 || gx >= FOG_GRID_SIZE || gz >= FOG_GRID_SIZE) return false;
  const idx = gz * FOG_GRID_SIZE + gx;
  const byteIdx = idx >> 3;
  const mask = 1 << (idx & 7);
  if ((bits[byteIdx]! & mask) !== 0) return false;
  bits[byteIdx] = bits[byteIdx]! | mask;
  return true;
}

export function isWorldRevealed(
  bits: Uint8Array,
  zoneId: PlayableZoneId,
  x: number,
  z: number,
): boolean {
  const { gx, gz } = worldToFogCell(x, z, zoneId);
  return getFogBit(bits, gx, gz);
}

/**
 * Stamps a circular reveal around world (x, z) in the zone's fog bitset.
 * Returns true if at least one new cell was uncovered.
 */
export function revealFogCircle(
  bits: Uint8Array,
  zoneId: PlayableZoneId,
  x: number,
  z: number,
  radius: number = FOG_REVEAL_RADIUS,
): boolean {
  const b = ZONE_BOUNDS[zoneId];
  const cellW = (b.maxX - b.minX) / FOG_GRID_SIZE;
  const cellH = (b.maxZ - b.minZ) / FOG_GRID_SIZE;
  const r2 = radius * radius;
  const minGx = Math.max(0, Math.floor((x - radius - b.minX) / cellW));
  const maxGx = Math.min(FOG_GRID_SIZE - 1, Math.ceil((x + radius - b.minX) / cellW));
  const minGz = Math.max(0, Math.floor((z - radius - b.minZ) / cellH));
  const maxGz = Math.min(FOG_GRID_SIZE - 1, Math.ceil((z + radius - b.minZ) / cellH));

  let changed = false;
  for (let gz = minGz; gz <= maxGz; gz++) {
    const cz = b.minZ + (gz + 0.5) * cellH;
    const dz = cz - z;
    const dz2 = dz * dz;
    for (let gx = minGx; gx <= maxGx; gx++) {
      const cx = b.minX + (gx + 0.5) * cellW;
      const dx = cx - x;
      if (dx * dx + dz2 <= r2) {
        if (setFogBit(bits, gx, gz)) changed = true;
      }
    }
  }
  return changed;
}

/**
 * Reveals the zone's walled safe settlement town + initial arrival spawn so players
 * immediately see their home sanctuary and front gate clearly on arrival.
 */
export function revealSafeTownArea(bits: Uint8Array, zoneId: PlayableZoneId): boolean {
  let changed = false;
  const pod = REGION_PODS[zoneId];
  if (revealFogCircle(bits, zoneId, pod.spawnX, pod.spawnZ, FOG_REVEAL_RADIUS)) {
    changed = true;
  }
  for (let gz = 0; gz < FOG_GRID_SIZE; gz++) {
    for (let gx = 0; gx < FOG_GRID_SIZE; gx++) {
      const { x, z } = fogCellCenterWorld(gx, gz, zoneId);
      if (isInSafeSettlement(zoneId, x, z, 10)) {
        if (setFogBit(bits, gx, gz)) changed = true;
      }
    }
  }
  return changed;
}

export function computeChartedProgress(bits: Uint8Array): {
  exploredCells: number;
  chartedPct: number;
  fullyCharted: boolean;
} {
  let exploredCells = 0;
  for (let i = 0; i < bits.length; i++) {
    let v = bits[i]!;
    while (v) {
      v &= v - 1;
      exploredCells++;
    }
  }
  const ratio = exploredCells / FOG_CELL_COUNT;
  const fullyCharted = ratio >= FOG_AUTO_COMPLETE_RATIO;
  const chartedPct = fullyCharted
    ? 100
    : Math.min(99, Math.max(1, Math.round((ratio / FOG_AUTO_COMPLETE_RATIO) * 100)));
  return { exploredCells, chartedPct, fullyCharted };
}

/**
 * Manages per-profile, per-zone exploration fog with instant localStorage caching
 * and seamless bitwise-OR merging with server-persisted save data.
 */
export class ZoneFogTracker {
  private profileId = "";
  private zones = new Map<PlayableZoneId, { bits: Uint8Array; version: number }>();

  loadProfile(
    profileId: string,
    savedFog?: Record<string, string>,
  ): void {
    this.profileId = profileId;
    this.zones.clear();
    if (savedFog) {
      for (const [zoneId, encoded] of Object.entries(savedFog)) {
        const bits = decodeFogBits(encoded);
        this.zones.set(zoneId as PlayableZoneId, { bits, version: 1 });
      }
    }
  }

  private storageKey(zoneId: PlayableZoneId): string {
    return `${STORAGE_PREFIX}${this.profileId}:${zoneId}`;
  }

  private ensureZone(zoneId: PlayableZoneId): { bits: Uint8Array; version: number } {
    let entry = this.zones.get(zoneId);
    if (!entry) {
      const bits = createEmptyFogBits();
      if (typeof window !== "undefined" && this.profileId) {
        try {
          const cached = window.localStorage.getItem(this.storageKey(zoneId));
          if (cached) mergeFogBits(bits, decodeFogBits(cached));
        } catch {
          // ignore storage errors
        }
      }
      entry = { bits, version: 1 };
      this.zones.set(zoneId, entry);
    } else if (typeof window !== "undefined" && this.profileId && entry.version === 1) {
      try {
        const cached = window.localStorage.getItem(this.storageKey(zoneId));
        if (cached && mergeFogBits(entry.bits, decodeFogBits(cached))) {
          entry.version++;
        }
      } catch {
        // ignore
      }
    }
    return entry;
  }

  private persistLocal(zoneId: PlayableZoneId, bits: Uint8Array): void {
    if (typeof window === "undefined" || !this.profileId) return;
    try {
      window.localStorage.setItem(this.storageKey(zoneId), encodeFogBits(bits));
    } catch {
      // ignore quota/private-mode errors
    }
  }

  seedZoneOnEnter(
    zoneId: PlayableZoneId,
    priorPoints?: Array<{ x: number; z: number }>,
  ): boolean {
    const entry = this.ensureZone(zoneId);
    let changed = revealSafeTownArea(entry.bits, zoneId);
    if (priorPoints) {
      for (const pt of priorPoints) {
        if (revealFogCircle(entry.bits, zoneId, pt.x, pt.z, FOG_REVEAL_RADIUS * 0.85)) {
          changed = true;
        }
      }
    }
    if (changed) {
      entry.version++;
      this.persistLocal(zoneId, entry.bits);
    }
    return changed;
  }

  revealAt(
    zoneId: PlayableZoneId,
    x: number,
    z: number,
    radius: number = FOG_REVEAL_RADIUS,
  ): boolean {
    const entry = this.ensureZone(zoneId);
    const changed = revealFogCircle(entry.bits, zoneId, x, z, radius);
    if (changed) {
      entry.version++;
      this.persistLocal(zoneId, entry.bits);
    }
    return changed;
  }

  getSnapshot(zoneId: PlayableZoneId): MapFogSnapshot {
    const entry = this.ensureZone(zoneId);
    const { chartedPct, fullyCharted } = computeChartedProgress(entry.bits);
    return {
      zoneId,
      bits: new Uint8Array(entry.bits),
      version: entry.version,
      chartedPct,
      fullyCharted,
    };
  }

  getEncoded(zoneId: PlayableZoneId): string {
    return encodeFogBits(this.ensureZone(zoneId).bits);
  }
}
