import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { MonsterGame } from "../src/monsters/MonsterGame";

function makeBattleGame(opts: {
  partnerMark: Vector3;
  wildMark: Vector3;
  partnerLive?: Vector3;
  wildLive?: Vector3;
  camYaw: number;
  targetYaw?: number;
}) {
  const game = Object.create(MonsterGame.prototype) as any;
  const swappedCalls: boolean[] = [];
  Object.assign(game, {
    partnerPos: opts.partnerMark.clone(),
    camYaw: opts.camYaw,
    battleCamTransition:
      opts.targetYaw !== undefined
        ? { targetYaw: opts.targetYaw, targetPitch: 0.22, targetDist: 9, elapsed: 0 }
        : null,
    partner: {
      getWorldCenter: () => (opts.partnerLive ?? opts.partnerMark).clone(),
    },
    battle: {
      wild: {
        pos: opts.wildMark.clone(),
        actor: {
          getWorldCenter: () => (opts.wildLive ?? opts.wildMark).clone(),
        },
      },
    },
    ui: {
      setBattleHudSwapped: (v: boolean) => swappedCalls.push(v),
    },
  });
  return { game, swappedCalls };
}

test("battle nameplates never swap when a melee attack lunges past the opponent", () => {
  // Camera at camYaw = 0 (looking toward -Z, screen-right is +X):
  // Partner mark is on the LEFT (x = -2), wild mark is on the RIGHT (x = +2) -> swapped = false
  const { game, swappedCalls } = makeBattleGame({
    partnerMark: new Vector3(-2, 0, 0),
    wildMark: new Vector3(2, 0, 0),
    partnerLive: new Vector3(3.5, 0.5, 0), // Partner lunged all the way past wild during Tackle!
    wildLive: new Vector3(1.8, 0.5, 0),
    camYaw: 0,
  });

  MonsterGame.prototype["syncBattleHudSideAlignment"].call(game);
  expect(swappedCalls).toEqual([false]);
});

test("battle nameplates lock to battleCamTransition.targetYaw instead of flipping mid-pan", () => {
  // Explore camera starts on the opposite side (camYaw = PI), panning to targetYaw = 0:
  // Partner mark is at x = -2 (left at targetYaw = 0), wild mark is at x = +2 (right at targetYaw = 0)
  const { game, swappedCalls } = makeBattleGame({
    partnerMark: new Vector3(-2, 0, 0),
    wildMark: new Vector3(2, 0, 0),
    camYaw: Math.PI,
    targetYaw: 0,
  });

  MonsterGame.prototype["syncBattleHudSideAlignment"].call(game);
  expect(swappedCalls).toEqual([false]);
});

test("battle nameplates mirror cleanly when settled camera views from the opposite side", () => {
  // Settled camera at camYaw = PI (looking toward +Z, screen-right is -X):
  // Partner mark at x = -2 is now on the RIGHT, wild mark at x = +2 is on the LEFT -> swapped = true
  const { game, swappedCalls } = makeBattleGame({
    partnerMark: new Vector3(-2, 0, 0),
    wildMark: new Vector3(2, 0, 0),
    camYaw: Math.PI,
  });

  MonsterGame.prototype["syncBattleHudSideAlignment"].call(game);
  expect(swappedCalls).toEqual([true]);
});
