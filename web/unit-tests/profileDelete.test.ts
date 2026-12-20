import { describe, expect, test } from "bun:test";
import { MathGateClient } from "../src/monsters/MathGateClient";
import { MonsterGame } from "../src/monsters/MonsterGame";
import {
  LAST_PROFILE_STORAGE_KEY,
  clearLastPlayedProfileId,
  doesDeleteConfirmationMatch,
  getLastPlayedProfileId,
  setLastPlayedProfileId,
} from "../src/monsters/ui/OverlayManager";
import { PROFILE_SOFT_DELETE_RETENTION_MS, type DeletedMonsterProfile, type MonsterProfile } from "@institute/shared";

function makeMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => map.clear(),
  };
}

describe("profile soft-delete confirmation, restore & client cleanup", () => {
  test("doesDeleteConfirmationMatch requires full trimmed profile name (case-insensitive)", () => {
    expect(doesDeleteConfirmationMatch("", "Maya")).toBe(false);
    expect(doesDeleteConfirmationMatch("   ", "Maya")).toBe(false);
    expect(doesDeleteConfirmationMatch("May", "Maya")).toBe(false);
    expect(doesDeleteConfirmationMatch("Maya2", "Maya")).toBe(false);
    expect(doesDeleteConfirmationMatch("Maya", "Maya")).toBe(true);
    expect(doesDeleteConfirmationMatch("  maya  ", "Maya")).toBe(true);
    expect(doesDeleteConfirmationMatch("ALEX SMITH", "Alex Smith")).toBe(true);
  });

  test("clearLastPlayedProfileId clears only when matching target profile", () => {
    const storage = makeMemoryStorage();
    const g = globalThis as Record<string, unknown>;
    const hadWindow = "window" in g;
    const prevWindow = g.window;
    g.window = { localStorage: storage, setTimeout, clearTimeout };
    try {
      setLastPlayedProfileId("alpha");
      expect(getLastPlayedProfileId()).toBe("alpha");

      clearLastPlayedProfileId("beta");
      expect(getLastPlayedProfileId()).toBe("alpha");

      clearLastPlayedProfileId("alpha");
      expect(getLastPlayedProfileId()).toBeNull();
    } finally {
      if (hadWindow) g.window = prevWindow;
      else delete g.window;
    }
  });

  test("MathGateClient soft-deletes, lists deleted profiles, restores, and surfaces 400 validation errors", async () => {
    const storage = makeMemoryStorage();
    const prevLocal = (globalThis as Record<string, unknown>).localStorage;
    const prevFetch = globalThis.fetch;
    (globalThis as Record<string, unknown>).localStorage = storage;

    const kept: MonsterProfile = {
      profileId: "keep-me",
      name: "Keeper",
      cloakColor: "sage",
      gradeBand: "k1",
      gender: "boy",
      createdAt: 1,
      starterChosen: true,
      monsterCount: 2,
      leadSpeciesId: "twigkin",
      badgesCount: 1,
    };
    const target: MonsterProfile = {
      profileId: "drop-me",
      name: "TempKid",
      cloakColor: "crimson",
      gradeBand: "k1",
      gender: "girl",
      createdAt: 2,
      starterChosen: false,
      monsterCount: 0,
      leadSpeciesId: null,
      badgesCount: 0,
    };
    const deletedEntry: DeletedMonsterProfile = {
      ...target,
      deletedAt: 1000,
      purgeAt: 1000 + PROFILE_SOFT_DELETE_RETENTION_MS,
      daysRemaining: 30,
    };

    storage.setItem("institute_wilds_profiles_v1", JSON.stringify([kept, target]));
    storage.setItem(LAST_PROFILE_STORAGE_KEY, "drop-me");

    const client = new MathGateClient();
    const calls: { url: string; method?: string; body?: string }[] = [];

    try {
      // 1. Server 400 validation error propagates cleanly and does NOT touch local cache
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        calls.push({
          url: String(input),
          method: init?.method,
          body: typeof init?.body === "string" ? init.body : undefined,
        });
        return new Response(
          JSON.stringify({ error: "Typed name does not match this profile." }),
          { status: 400, headers: { "Content-Type": "application/json" } },
        );
      }) as typeof fetch;

      await expect(client.deleteProfile("drop-me", "Wrong")).rejects.toThrow(
        "Typed name does not match this profile.",
      );
      expect(storage.getItem(LAST_PROFILE_STORAGE_KEY)).toBe("drop-me");

      // 2. Server 200 soft-deletes, removes from active local list, and clears lastPlayed
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        calls.push({
          url: String(input),
          method: init?.method,
          body: typeof init?.body === "string" ? init.body : undefined,
        });
        return new Response(
          JSON.stringify({
            deletedProfileId: "drop-me",
            deletedName: "TempKid",
            deletedAt: 1000,
            purgeAt: 1000 + PROFILE_SOFT_DELETE_RETENTION_MS,
            profiles: [kept],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }) as typeof fetch;

      const res = await client.deleteProfile("drop-me", "TempKid");
      expect(res.deletedName).toBe("TempKid");
      expect(res.profiles).toEqual([kept]);
      expect(calls.at(-1)?.method).toBe("DELETE");
      expect(calls.at(-1)?.url).toContain("/monsters/profiles/drop-me");
      expect(calls.at(-1)?.body).toBe(JSON.stringify({ confirmName: "TempKid" }));
      expect(storage.getItem(LAST_PROFILE_STORAGE_KEY)).toBeNull();
      expect(JSON.parse(storage.getItem("institute_wilds_profiles_v1") ?? "[]")).toEqual([kept]);

      // 3. listDeletedProfiles hits /monsters/profiles/deleted
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        calls.push({ url: String(input), method: "GET" });
        return new Response(JSON.stringify({ profiles: [deletedEntry] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as typeof fetch;
      const deletedList = await client.listDeletedProfiles();
      expect(deletedList).toEqual([deletedEntry]);
      expect(calls.at(-1)?.url).toContain("/monsters/profiles/deleted");

      // 4. restoreProfile hits POST /monsters/profiles/:id/restore
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        calls.push({ url: String(input), method: init?.method });
        return new Response(
          JSON.stringify({
            restoredProfileId: "drop-me",
            restoredName: "TempKid",
            profiles: [kept, target],
            deletedProfiles: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }) as typeof fetch;
      const restored = await client.restoreProfile("drop-me");
      expect(restored.restoredName).toBe("TempKid");
      expect(restored.deletedProfiles).toEqual([]);
      expect(calls.at(-1)?.method).toBe("POST");
      expect(calls.at(-1)?.url).toContain("/monsters/profiles/drop-me/restore");
    } finally {
      (globalThis as Record<string, unknown>).localStorage = prevLocal;
      globalThis.fetch = prevFetch;
    }
  });

  test("MonsterGame.deleteProfile refreshes profile picker and opens the post-delete confirmation modal", async () => {
    const storage = makeMemoryStorage();
    const g = globalThis as Record<string, unknown>;
    const hadWindow = "window" in g;
    const prevWindow = g.window;
    g.window = { localStorage: storage, setTimeout, clearTimeout };
    storage.setItem(LAST_PROFILE_STORAGE_KEY, "drop-me");

    const game = Object.create(MonsterGame.prototype) as any;
    const shown: MonsterProfile[][] = [];
    const notices: string[] = [];
    game.mode = "profile";
    game.state = { profileId: "drop-me" };
    game.client = {
      deleteProfile: async (pid: string, confirmName: string) => {
        expect(pid).toBe("drop-me");
        expect(confirmName).toBe("TempKid");
        return {
          deletedProfileId: "drop-me",
          deletedName: "TempKid",
          deletedAt: 1000,
          purgeAt: 1000 + PROFILE_SOFT_DELETE_RETENTION_MS,
          profiles: [],
        };
      },
    };
    game.ui = {
      showProfilePicker: (profiles: MonsterProfile[]) => shown.push(profiles),
      showProfileDeletedNotice: (name: string) => notices.push(name),
    };

    try {
      await game.deleteProfile(
        {
          profileId: "drop-me",
          name: "TempKid",
          cloakColor: "crimson",
          gradeBand: "k1",
          gender: "girl",
          createdAt: 2,
          starterChosen: false,
          monsterCount: 0,
          leadSpeciesId: null,
          badgesCount: 0,
        },
        "TempKid",
      );
      expect(game.state).toBeNull();
      expect(storage.getItem(LAST_PROFILE_STORAGE_KEY)).toBeNull();
      expect(shown).toEqual([[]]);
      expect(notices).toEqual(["TempKid"]);
    } finally {
      if (hadWindow) g.window = prevWindow;
      else delete g.window;
    }
  });
});
