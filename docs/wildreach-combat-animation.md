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
