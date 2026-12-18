# Institute: The Wildreach | Physical combat animation

Start with the shared move, not a separate fighting style for every species. The reference is **Dewshell tackling Twigkin**. You should be able to tell who delivered the hit, where the force went and how each Wildling got its balance back, even with the effects turned off.

## What Tackle should look like

| Strike time | What the player sees |
| --- | --- |
| 0 to 0.155 s | The attacker lowers its weight and draws back slightly. |
| 0.155 to 0.47 s | It accelerates into the target. Contact lands once, at 0.47 s. |
| 0.47 to 0.85 s | The attacker drives through contact, brakes and plants. The defender gives ground, takes uneven steps and catches itself. Keep the silhouettes visible through the flecks and skid dust. |
| 0.85 to 1.53 s | The attacker backs away in four steps while still facing the defender. The defender holds its ground until about 1.13 s, then steps forward. |
| 1.62 s | Both are settled on their exact original marks. The next action can take over. |

The return is part of the performance. Don't teleport the actors home, pull them back in sync or leave them where the impact carried them. For the next physical move, choose a follow-through that suits its force and direction rather than copying Tackle's timing.

## Implementation and checks

- Use the resolved melee kind from `MoveChoreography.ts`. Apply the same choreography to a partner, a wild counterattack and an opening ambush. Do not change damage, critical hits, effectiveness or move selection to sell the contact.
- `CreatureActor.ts` samples the impact even when a frame crosses it. `Tackle.ts` uses that strike clock for both displacements. Move the rendered actors, never the saved positions. Follow terrain and shorten both the drive and the shove when space behind the defender is blocked.
- In `MonsterGame.ts`, a timer expiring is not proof the animation finished. Check tutorial controls, a knockout, a replacement and the transition from ambush to battle. Cancellation must restore the marks without firing a stale transition.
- Keep the effect small on Laptop settings. Use brief contact cues in `ElementalVfx.ts`, not a screen-filling flash or a new rendering pass.
- Run `bun --no-env-file test web/unit-tests/tackle.test.ts` and check an actual encounter on a disposable profile. Watch both directions at full speed and inspect contact and recovery frame by frame. Check a slope, a blocked retreat, slow frames and an interruption. Expect a single impact and no drift across turns.

## Scratch: check, cross, plant

Scratch borrows Tackle’s commitment to contact, not its shove. Close on an angle, set the outside foot, and let the first paw wind the opposite shoulder. The second paw cuts back through the line. The defender turns with each swipe, catches its weight on one foot and squares up as the attacker finishes three quick steps out. Keep claw trails short enough to see that turn.

- One move, two visual beats. The lead at 0.48 s is a reaction only. The cross at 0.62 s is the **only** damage event. The attacker plants by 1.09 s; the defender settles just after it. Both are home by 1.16 s.
- `Scratch.ts` uses the attacker's clock through hitstop. Only the defender’s local pose moves. `StrikeRecovery.ts` gates UI and ambush handoffs for both Scratch and Tackle; cancellation must not run a pending handoff.
- Run `bun --no-env-file test web/unit-tests/scratch.test.ts web/unit-tests/tackle.test.ts`. Check both directions on a disposable profile: no HP change on the lead, one on the cross, no drift at the next turn. Check the tutorial, a knockout and an ambush too.

## Bite: clamp, tug, release

Trailbound biting Twigkin is the reference. The attacker checks its stride, snaps forward and holds for a beat. As it shifts its weight back, the defender gets pulled **toward** it. The defender takes a short extra step after release and braces while the attacker backs out in two steps. Four small glints leave the contact visible. There’s no second hit or Tackle-style shove.

- Keep the single impact at 0.48 s. The pull runs from 0.522 to 0.673 s, with release at 0.70 s. The attacker plants first. Both are back on their marks by 1.10 s.
- `CloseStrike.ts` shares the attacker clock with the defender for Bite and Scratch, including through hitstop. `Bite.ts` limits the pull to the available reach. Apply it to the defender’s local pose, never its saved position. Use the resolved move kind: Trailbound’s Bite uses the `scratch` effect tag.
- Run `bun --no-env-file test web/unit-tests/bite.test.ts web/unit-tests/scratch.test.ts web/unit-tests/tackle.test.ts`. Inspect contact and release from both sides and check the ambush handoff on a disposable profile. In the battle QA helper, Trailbound’s Bite is species move index 1, not the first equipped slot.
