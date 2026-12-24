import { describe, expect, test } from "bun:test";
import { REGION_PODS, type PlayableZoneId } from "@institute/shared";
import { MUSIC_TRACK_DEFS, type PlayableMusicZone } from "../src/monsters/ZoneMusicSynth";
import { CHORDS, VOICES } from "../src/monsters/music/types";
import { ZONE_MUSIC_MAP, resolveExploreMusicZone } from "../src/monsters/music/routing";

const PLAYABLE_ZONES = [
  ...new Set(
    Object.values(REGION_PODS)
      .map((r) => r.playableZoneId)
      .filter((z): z is PlayableZoneId => Boolean(z)),
  ),
];

describe("Zone Music Uniqueness & Composition Integrity", () => {
  test("every playable zone has its own globally unique town track and unique wild track", () => {
    const used = new Set<PlayableMusicZone>();
    for (const zoneId of PLAYABLE_ZONES) {
      const mapping = ZONE_MUSIC_MAP[zoneId];
      expect(mapping).toBeDefined();
      expect(mapping.town).not.toBe(mapping.wild);
      expect(used.has(mapping.town)).toBe(false);
      expect(used.has(mapping.wild)).toBe(false);
      used.add(mapping.town);
      used.add(mapping.wild);
      expect(MUSIC_TRACK_DEFS[mapping.town]).toBeDefined();
      expect(MUSIC_TRACK_DEFS[mapping.wild]).toBeDefined();
    }
    // 6 playable zones -> 12 unique exploration tracks
    expect(used.size).toBe(PLAYABLE_ZONES.length * 2);
  });

  test("resolveExploreMusicZone switches cleanly between each zone's walled town and wilds", () => {
    // Zone 1: Beacon Town vs Sunmeadow Valley
    expect(resolveExploreMusicZone("r1_sunmeadow", 0, -40)).toBe("town");
    expect(resolveExploreMusicZone("r1_sunmeadow", 0, 20)).toBe("valley");

    // Zone 2: Saltpray Post vs Driftglass Coast
    expect(resolveExploreMusicZone("r2_driftglass", -120, 6)).toBe("town_coast");
    expect(resolveExploreMusicZone("r2_driftglass", 0, 0)).toBe("coast");

    // Zone 3: Fernhollow Outpost vs Whispering Canopy
    expect(resolveExploreMusicZone("r3_canopy", -88, 74)).toBe("town_canopy");
    expect(resolveExploreMusicZone("r3_canopy", 0, 0)).toBe("canopy");

    // Zone 4: Redrock Outpost vs Cindersteppe Basin
    expect(resolveExploreMusicZone("r4_cindersteppe", -88, 74)).toBe("town_cinder");
    expect(resolveExploreMusicZone("r4_cindersteppe", 0, 0)).toBe("cinder");

    // Zone 5: Glacier Watch Outpost vs Frostspire Peaks
    expect(resolveExploreMusicZone("r5_frostspire", -88, 74)).toBe("town_frost");
    expect(resolveExploreMusicZone("r5_frostspire", 0, 0)).toBe("frost");

    // Zone 6: Cloudgate Landing vs Starfall Citadel
    expect(resolveExploreMusicZone("c1_starfall_citadel", 0, 88)).toBe("town_citadel");
    expect(resolveExploreMusicZone("c1_starfall_citadel", 0, 0)).toBe("citadel");
  });

  test("every track has valid chords, voices, MIDI bounds, multi-section length, and unique melody", () => {
    const fingerprints = new Map<string, PlayableMusicZone>();

    for (const [id, def] of Object.entries(MUSIC_TRACK_DEFS) as [
      PlayableMusicZone,
      (typeof MUSIC_TRACK_DEFS)[PlayableMusicZone],
    ][]) {
      expect(def.id).toBe(id);
      expect(def.bpm).toBeGreaterThanOrEqual(72);
      expect(def.bpm).toBeLessThanOrEqual(168);
      if (id !== "victory") {
        expect(def.bars.length).toBeGreaterThanOrEqual(32);
      }
      expect(def.steps.length).toBe(def.bars.length * 8);

      let noteCount = 0;
      const sigParts: string[] = [];
      for (const [chord, melody, answer] of def.bars) {
        expect(CHORDS[chord]).toBeDefined();
        for (const [step, midi, len] of melody) {
          expect(step).toBeGreaterThanOrEqual(0);
          expect(step).toBeLessThanOrEqual(7);
          expect(midi).toBeGreaterThanOrEqual(48);
          expect(midi).toBeLessThanOrEqual(96);
          expect(len).toBeGreaterThan(0);
          sigParts.push(`${step}:${midi}`);
        }
        for (const [step, midi, len] of answer ?? []) {
          expect(step).toBeGreaterThanOrEqual(0);
          expect(step).toBeLessThanOrEqual(7);
          expect(midi).toBeGreaterThanOrEqual(40);
          expect(midi).toBeLessThanOrEqual(104);
          expect(len).toBeGreaterThan(0);
        }
      }

      for (const step of def.steps) {
        expect(step.seconds).toBeGreaterThan(0.05);
        for (const n of step.notes) {
          expect(VOICES[n.voice]).toBeDefined();
          expect(n.midi).toBeGreaterThanOrEqual(28);
          expect(n.midi).toBeLessThanOrEqual(100);
          noteCount++;
        }
      }
      expect(noteCount).toBeGreaterThan(120);

      // Every single track must be a genuinely distinct composition (no copied/cloned melody)
      const fp = sigParts.slice(0, 48).join(",");
      expect(fingerprints.has(fp)).toBe(false);
      fingerprints.set(fp, id);
    }
  });
});
