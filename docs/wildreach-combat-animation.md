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

## Quick Dash: flank cut, drift, zip home

Voltkit dashing past Dewshell is the reference. The attacker coils low, bursts onto the camera-near flank (`flankSign`), clips past the defender's shoulder at 0.39 s without stopping, banks hard through a high-G U-turn skid, and zips back in three uneven strides to plant at 1.00 s.

- `QuickDash.ts` drives the curved flank path (`quickDashCoords` / `quickDashVelocity`), tangent facing (`tangentBlend`), and speed blur (`quickDashBlur`). Only the defender's local pose moves via `CloseStrike`: clipped sideways twist, off-balance catch-step, and a staggered two-step square-up finishing at 1.12 s after the attacker has planted.
- Screen-space motion blur peaks across the pass-through slash and return burst, paired with an additive motion smear ribbon and an electric-tinted impact pulse (`PostProcess.ts` + `ElementalVfx.ts`).
- Audio layers a crisp anticipation crunch, Doppler dash whoosh, dual drift skids, and a light return plant routed through the active biome reverb zone (`AudioReverb.ts` + `SoundEngine.ts`).

## Peck: dart, 1-2 pause, step-in finisher

Puffowl pecking Twigkin is the reference. The attacker darts in, checks its weight, snaps two fast uneven jabs at 0.395 s and 0.495 s, holds a deliberate recoil wind-up pause, and lunges forward for the piercing Jab 3 finisher at 0.675 s before backpedaling in three uneven steps to plant at 1.11 s.

- `Peck.ts` drives syncopated 1-2-3 spacing: Jab 1 (`PECK_JAB1`) and Jab 2 (`PECK_JAB2`) are visual/audio reaction beats only; Jab 3 (`PECK_HIT`) is the **only** damage event.
- `peckDefender` snaps the defender's head on opposite angles across beats 1 and 2, then drives a deep torso pushback and rear-foot catch-plant that settles on exact marks at 1.22 s.
- Contact bounce lighting (`meleeContactLightSpec`) and impact pitch (`beatPitchStep`) escalate cleanly from beat 1 to beat 3 while keeping both silhouettes unobstructed.

## Tail Whip: coil, 360 whip, skid brake

Emberfox whipping Twigkin is the reference. The attacker sprints in, sets its front paws, coils opposite the spin, accelerates through a full 360-degree whip plus over-rotation (`tailWhipSpinYaw`) peaking at 0.54 s, brakes laterally out of the turn, and backpedals to plant at 1.125 s.

- `TailWhip.ts` drives the tangential whip force: the defender is swept sideways along `-flankSign` with counter-yaw spin, upper-body roll, and a stumbling lateral catch-step that squares up at 1.24 s.
- Radial-biased spin motion blur (`tailWhipBlur`) and a tangential motion smear accent the whip arc without hiding the defender's sideways stumble.
- Audio aligns a pivot skid, whip-crack spin whoosh, high-crack impact snap, and braking skid in biome reverb.

## Body Slam: vault, apex hang, seismic crater

Pebblit slamming Twigkin is the reference. The attacker crouches heavy, accelerates into an athletic 1.18 m vault with an 80 ms apex hang-time float, drops under gravity acceleration (`u^2.35`) into a volume-preserving pancake crash at 0.68 s (`sy ~ 0.62`, `sx/sz ~ 1.27`), holds briefly in the crater, hops off, and backpedals in four heavy uneven steps to 1.59 s.

- `BodySlam.ts` uses `BodySlamRecovery` (like `TackleRecovery`) to move the defender's rendered foot along the terrain up to `BODY_SLAM_SHOVE` (0.96 m), shortened proportionally when space behind the defender is blocked. Saved spawn and party positions are never mutated.
- `bodySlamDefenderPose` drives an immediate downward seismic crush, shockwave hop, catch-plant, and staggered walk-back settling on exact original marks at 1.72 s.
- Dynamic contact shadows (`computeDynamicContactShadow`) soften and contract during the 1.18 m vault while expanding the faint penumbra, then widen and darken sharply on the pancake touchdown. Downward motion blur (`bodySlamBlur`), a vertical drop smear, and a warm-tinted bloom surge emphasize the meteoric fall; audio layers sub-bass drop impact and staggered rubble settles.

## Horn Ram: double dirt-scrape, bull charge, gore flick

Briarstag ramming Voltkit is the reference. The attacker plants its haunches, scrapes the ground twice (`0.095 s`, `0.215 s`) with head locked low, explodes into a thundering `u^1.65` charge, drives upward through contact at 0.62 s with a violent horn-gore flick, brakes proudly, and returns in three uneven steps by 1.46 s.

- `HornRam.ts` uses `HornRamRecovery` to probe terrain and obstacle clearance up to `HORN_RAM_SHOVE` (1.08 m), driving the defender's rendered foot back while `hornRamDefenderPose` sells the upward chin-whip, brief heel-lift launch, touchdown crunch, and staggered return by 1.60 s.
- Contact shadows track the defender's brief heel-lift cleanly and ground immediately on touchdown. Forward-to-upward motion blur (`hornRamBlur`) and a gore-line smear bridge the charge into the upward toss.
- Audio plays two distinct dirt-scrape foley cues before the hooved charge thumps and resonant horn impact.

## Pounce: stalk coil, predator leap, backflip spring-off

Emberfox pouncing Twigkin is the reference. The attacker sinks into a still stalk with twitching tail, launches on a ballistic leap to pin the defender at 0.50 s, holds a 90 ms pinning crunch, then kicks off at 0.59 s into an acrobatic backflip (or weighty back-vault for heavy species with mass > 1.8) before two short settling steps to 1.16 s.

- `Pounce.ts` drives the defender via `CloseStrike` (`pounceDefenderPose`): pinned downward and slightly forward on contact, pushed back on the 0.59 s spring-kick, and braced back onto exact original marks at 1.24 s.
- Dynamic contact shadows track the leap and backflip altitude smoothly, tightening during the aerial arc and darkening on landing squash. Directional dive-and-spring blur (`pounceBlur`) and dive smear keep the predator arc legible.
- Audio pairs stalk anticipation, leap whoosh, pinning thud, spring-kick, and crouched landing foley.

## Uppercut: slip, coiled dip, skyward launch

Gritclaw uppercutting Pebblit is the reference. The attacker slips in, plants into a deep right-shoulder dip with a deliberate anticipation hold (`0.415–0.47 s`), and erupts skyward under the chin at 0.54 s with a brief front-foot hop, athletic touchdown at 0.70 s, and three boxed-out return steps planting at 1.15 s.

- `Uppercut.ts` drives the defender via `CloseStrike` (`uppercutDefenderPose`): violent chin-snap upward, 0.30 m airborne pop, backward tilt, stumbling landing catch-step, and crisp square-up on exact marks at 1.24 s.
- Dynamic contact shadows tighten smoothly during vertical stretch and airborne pop, track the defender's backward recoil and side catch-step on the ground without clipping, and pulse on landing. Skyward motion blur (`uppercutBlur`) and an upward smear ribbon frame the launch.
- Audio rises from a planted dip skid into an upward-sweeping whoosh, sharp uppercut crack, and crisp landing thump.

## Ranged elemental attacks (all 18 spells)

Every damaging elemental spell (`fireball`, `fireburst`, `bubble`, `wave`, `vines`, `leafstorm`, `sparkburst`, `lightning`, `shards`, `crystalburst`, `frost`, `iceburst`, `gust`, `windburst`, `starlight_horn`, `starlight`, `dragonbreath`, `cometburst`) runs on a shared `RangedStrike` clock (`RangedStrike.ts` + `RangedRegistry.ts`) across overworld ambushes, player battle attacks, wild counterattacks, and `VfxLab.ts`:

- **Bespoke 3-pack choreography**: `RangedPyroHydro.ts` (fire, water, grass), `RangedStormGeo.ts` (electric, crystal, wind), and `RangedFrostAstral.ts` (ice, starlight, dragon/astral) provide distinct caster wind-up, release recoil, optional multi-hit/sustained `subBeats`, volume-preserving defender recoil, screen-space directional/radial motion blur, and grounded footstep/dust cues.
- **Shared clock & exact mark recovery**: `CreatureActor.ts` advances `rangedStrike.sample(age)` through `profile.end` so both caster and defender stay locked across hitstop and variable frame times. `onTrigger` fires at exact `profile.releaseAt`, matching `ElementalVfx.ts`'s `rangedSpellImpactDelay(kind)` (`impactAt === releaseAt + 0.56 s`). Casters settle back to neutral at `casterEnd < end` while defenders finish staggered recovery and snap cleanly to exact 0 marks at `end`. `StrikeRecovery` gates battle UI and ambush transitions; `cancelMelee()` cancels active ranged strikes and clears motion blur cleanly.
- **3-phase resident-PointLight VFX**: `ElementalVfx.ts` (`rangedSpellLightSpec`) drives caster charge anticipation glow, projectile/beam travel, and target + ground impact bounce light exclusively on the single resident `PointLight` (zero added lights, zero shader recompilation freezes), paired with element-tinted `impactPulse` bloom/contrast punch in `PostProcess.ts`.
- **Multi-phase biome-reverb audio**: `SoundEngine.ts` (`RANGED_AUDIO_PROFILES` + `playRangedCue`) layers `charge`, `release`, `volley`, `sustain`, `impact`, and `aftermath` cues (ElevenLabs samples + procedural synth layers + sub-bass impact weight) routed through the active biome `ConvolverNode` reverb zone without double-playing charge or impact cues.

## Capture Orb throw, catch and breakout ceremonies

Capture Orb sequences run on one unified clock (`CaptureChoreography.ts`) across overworld sneak-catches, live battle catches, and `VfxLab.ts` (`prepareCeremony("capture_catch" | "capture_breakout")`):

- **Athletic Tamer throw** (`tamerThrowPose`): `CreatureActor.ts` `playAction("throw")` defaults to `TAMER_THROW_END` (0.96 s) with release at `TAMER_THROW_RELEASE` (0.34 s): coiled pitcher wind-up, forward stride-in with arm whip snap and volume-preserving stretch, planted follow-through brake, and clean return to neutral 0 marks.
- **Unified orb physics, bounces, wiggles and outcome** (`computeCaptureTimeline` + `sampleCaptureOrb` in `ElementalVfx.ts`):
  - **0.00 to 0.62 s (Throw)**: Fast uneven arc peaking 2.18 m above baseline with forward flips, cyan-gold trail sparks, directional throw blur, and altitude-tracked ground contact shadow.
  - **0.62 to 1.24 s (Absorb)**: Upward recoil pop and radiant vortex hover with two contracting starlight rings and inward-spiraling motes while the Wildling (`captureTargetPose(..., "absorb")`) braces, stretches upward into the vortex, and collapses smoothly to `visScale = 0`.
  - **1.24 to 1.90 s (Gravity drop & 3 bounces)**: Quadratic free-fall (`u^2.25`) into three uneven volume-preserving bounces (`1.44 s`, `1.62 s`, `1.74 s`, `sy = 0.72 -> 0.84 -> 0.93`) with dust puffs, crisp shock rings, and descending metallic-rubber bounce audio (`SoundEngine.playOrbBounce(1 | 2 | 3)`), settling into dead stillness before Wiggle 1.
  - **1.90 s+ (1 to 3 escalating wiggles)**: Distinct asymmetric rock-and-snap cycles (1.0 s each with dead-still silence between rocks), escalating from cyan lean to golden micro-hop to amber double-tug rock with matching rising audio (`playOrbWiggle`).
  - **Catch lock vs. breakout**: Catches hold 0.35 s of stillness before mechanical lock compression (`sy = 0.80`), golden pop (`sy = 1.18`), twin lock rings, 3 golden star bursts, and `playOrbClick` + `playCatchFanfare`. Breakouts build violent tremor into an explosive crimson-amber shockwave (`playOrbBreakout`) while the Wildling (`captureTargetPose(..., "breakout")`) springs out, lands with a `sy = 0.74` cushion squash, shakes off defiantly, and settles back to exact neutral 0 marks.

## KO faint collapse and luminous recall

Opponent knockouts (both trainer mid-battle and final battle victory) and player partner faints use the shared `KoFaintSequence` clock (`KoFaint.ts`) wired through `CreatureActor.ts` `playAction("ko")` and `MonsterGame.ts` `playActorKo`:

- **3-phase kid-friendly collapse**: Staggered balance-loss sway with drooping head and closing eyes (0.00 to 0.28 s), gravity-accelerated collapse (`u^2.25`, deeper/slower for heavy species with `mass >= 1.6`, gentle wing tuck for owls) into a volume-preserving cushion thud at `KO_THUD_AT` (0.48 s, `sy ~ 0.68`) with grounded `y >= 0` and brief downward collapse blur (`koBlur`), then a brief calm settle followed by luminous recall shimmer lift and smooth `visScale` dissolve (`1 -> 0`) finishing at `KO_END` (1.06 s) for wild/trainer foes or `KO_PLAYER_END` (0.96 s) for player partners.
- **Audio, VFX and safe handoffs**: Bitmask-deduped `KO_FOLEY_CUES` (`stagger`, `thud`, `recall` -> `SoundEngine.playKoFaint`) and `KO_STEP_CUES` (step dust) pair with `ElementalVfx.spawnKoEffect` (ground dust ring + rising starlight recall ribbon on the single resident `PointLight`). `KoFaintSequence` (extending `StrikeRecovery`) gates UI/swap/blackout transitions and cancels cleanly in `cancelMelee()`. `CreatureActor.resetFaint()` clears fainted visibility and capture state whenever a Wildling respawns, heals, swaps in, or returns to exploration.

## Victory celebrations

Battle victories and capture celebrations drive rig-aware `victoryCheerPose` (`VictoryChoreography.ts`) on both Tamer (`VICTORY_TAMER_END = 1.18 s`, coiled anticipation -> skyward fist-pump hop -> cushioned landing -> proud chest lift) and Wildling partners (`VICTORY_END = 1.24 s`, exuberant double-hop with rig-specific wing flaps, foreleg lifts, and stag head flourish), settling cleanly to exact neutral 0 marks:

- Bitmask-deduped `VICTORY_FOLEY_CUES` (`sparkle` -> `SoundEngine.playVictorySparkle`) and `VICTORY_STEP_CUES` (launch/land dust) synchronize with `ElementalVfx.spawnVictoryBurst` (warm golden starlight burst + rising halo on the resident `PointLight`) and a gentle warm golden `victoryBloomPulse` (`<= 0.42`) in `PostProcess.ts`.

## Shared lighting, shadows, reverb and verification

- **Dynamic contact shadows** (`CreatureActor.ts`): `penumbraShadow`, `umbraShadow`, and quadruped paw shadows track local recoil offsets (`poseX`, `poseZ`), squash-and-stretch footprint spread (`poseSx`, `poseSz`, `poseSy`), altitude softening (`jumpHeight + max(0, poseY)`), and touchdown darkening without NaNs or underground clipping.
- **Velocity motion blur & tinted impact pulse** (`PostProcess.ts`): 5-tap directional/radial motion blur bypasses completely at idle (`strength < 0.001`) and on Laptop (`low`) detail; `setImpactPulse(amount, tintHex)` tints bloom and radial contrast using the move's element palette without washing out silhouettes.
- **Biome reverb zones** (`AudioReverb.ts` + `SoundEngine.ts`): Every outdoor zone (`meadow`, `coast`, `canopy`, `canyon`, `frost_cavern`, `citadel_hall`) and indoor workshop (`indoor_workshop`) resolves automatically on zone changes and workshop transitions, crossfading dual `ConvolverNode`s smoothly while keeping dry attack transients punchy.
- **Verification**: Run the full combat and ceremony suite with `bun --no-env-file test web/unit-tests/capture-choreography.test.ts web/unit-tests/ko-faint.test.ts web/unit-tests/victory-choreography.test.ts web/unit-tests/ceremony-vfx.test.ts web/unit-tests/ceremony-audio.test.ts web/unit-tests/ceremony-integration.test.ts web/unit-tests/ranged-pyro-hydro.test.ts web/unit-tests/ranged-storm-geo.test.ts web/unit-tests/ranged-frost-astral.test.ts web/unit-tests/ranged-vfx.test.ts web/unit-tests/ranged-audio.test.ts web/unit-tests/ranged-integration.test.ts web/unit-tests/tackle.test.ts web/unit-tests/scratch.test.ts web/unit-tests/bite.test.ts web/unit-tests/quick-dash.test.ts web/unit-tests/peck.test.ts web/unit-tests/tail-whip.test.ts web/unit-tests/body-slam.test.ts web/unit-tests/horn-ram.test.ts web/unit-tests/pounce.test.ts web/unit-tests/uppercut.test.ts web/unit-tests/post-vfx-combat.test.ts web/unit-tests/sound-reverb.test.ts web/unit-tests/combat-integration.test.ts web/unit-tests/move-choreography.test.ts`.
