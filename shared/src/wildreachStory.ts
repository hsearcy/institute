import {
  MONSTER_SPECIES,
  type MonsterSaveState,
  type MonsterSpeciesId,
} from "./monsters";
import {
  WORLD_COLLECTIBLES,
  isCompassBadgeActivated,
  resolveRivalName,
  type NpcPortraitId,
  type PlayableZoneId,
  type PlayerGender,
} from "./wildreach";

export interface StoryDialoguePayload {
  speaker: string;
  role?: string;
  portraitId?: NpcPortraitId;
  lines: string[];
}

export interface TrainerStoryScript {
  introLines: string[];
  victoryLines: string[];
  defeatLines: string[];
  postDefeatLines: string[];
}

export interface StoryDiscoveryBeat {
  id: string;
  flagId: string;
  zoneId: PlayableZoneId;
  trigger:
    | { kind: "area"; areaLabel: string; requiresStarter?: boolean }
    | { kind: "near"; x: number; z: number; radius: number; requiresStarter?: boolean }
    | {
        kind: "milestone";
        requiresFlag?: string;
        requiresBadge?: string;
        minDiscovered?: number;
      };
  build: (state: MonsterSaveState) => StoryDialoguePayload;
}

export type StoryMilestoneId =
  | "mill_cleared"
  | "sunleaf_badge"
  | "prism_recovered"
  | "tidecrest_badge"
  | "lantern_badge"
  | "first_catch"
  | "way_arch_unlocked";

interface RivalTokens {
  name: "Flint" | "Briar";
  subj: "he" | "she";
  obj: "him" | "her";
  poss: "his" | "her";
  portraitId: NpcPortraitId;
}

function getPlayerName(state: Pick<MonsterSaveState, "name">): string {
  const trimmed = state.name?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : "Explorer";
}

function getRivalTokens(gender: PlayerGender): RivalTokens {
  const name = resolveRivalName(gender);
  if (gender === "girl") {
    return {
      name,
      subj: "she",
      obj: "her",
      poss: "her",
      portraitId: "rival_briar",
    };
  }
  return {
    name,
    subj: "he",
    obj: "him",
    poss: "his",
    portraitId: "rival_flint",
  };
}

function countCollectedByItemId(state: MonsterSaveState, itemId: string): number {
  const matchingIds = WORLD_COLLECTIBLES.filter((c) => c.itemId === itemId).map((c) => c.id);
  const byCollectibleId = matchingIds.filter((id) => state.collectedItems.includes(id)).length;
  if (byCollectibleId > 0) return byCollectibleId;
  return state.collectedItems.filter((id) => id === itemId).length;
}

function hasFlag(state: Pick<MonsterSaveState, "storyFlags">, flagId: string): boolean {
  return state.storyFlags.includes(flagId);
}

function hasBadge(state: Pick<MonsterSaveState, "badges">, badgeId: string): boolean {
  return state.badges.includes(badgeId);
}

export function getArrivalIntroDialogue(state: MonsterSaveState): StoryDialoguePayload {
  const player = getPlayerName(state);
  return {
    speaker: "The Wildreach",
    role: "Frontier Chronicle",
    lines: [
      "Long ago, a vast frontier called the Wildreach shimmered with ancient stone arches, all linked to the giant stone ring at the heart of the land.",
      "Then came the Starfall. The stone ring shattered, and a wall of silver mist called the Veil sealed the outer valleys away for generations.",
      "Now, without warning, the Veil is pulling back from the southern hills. Wild Wildlings are stirring in the tall grass, and the Frontier Institute has built Beacon Town right at the edge of the unknown.",
      `Today is your first morning as a Junior Explorer, ${player}! Walk over to Survey Hall in Beacon Town to meet Professor Ares. The Institute has almost no maps of what lies past the wall, and she really needs your help exploring!`,
    ],
  };
}

export function getStarterCeremonyDialogue(
  state: MonsterSaveState,
  phase: "invite" | "after_pick",
  partnerName?: string,
  speciesId?: MonsterSpeciesId,
): StoryDialoguePayload {
  const player = getPlayerName(state);
  const rival = getRivalTokens(state.gender);

  if (phase === "invite") {
    return {
      speaker: "Professor Ares",
      role: "Lead Field Researcher",
      portraitId: "prof_ares",
      lines: [
        `There you are, ${player}! Welcome to Beacon Town, the official launchpad for the Frontier Institute.`,
        "Long ago, the Starfall shattered the ancient stone ring at the heart of the Wildreach, and a wall of silver mist called the Veil sealed the outer valleys away for generations.",
        "Now the Veil just pulled back from the southern hills beyond our gate, and our maps are completely blank! Nobody knows what wild Wildlings roam out there, or what ancient ruins are waking up.",
        "We really need your help exploring! See that giant compass stone ring in the plaza? We call it the Grand Compass, and we still have no idea what powers it or what waits past the mists.",
        "Take this Field Atlas to log every uncharted Wildling and landmark you find, and report back whatever you uncover out there.",
        "You cannot step past the wall alone, though. Now for the moment that counts: choose your first partner Wildling!",
      ],
    };
  }

  const resolvedName =
    partnerName?.trim() ||
    (speciesId ? MONSTER_SPECIES[speciesId].name : "your new partner");

  let bondLine = `${resolvedName}! Strong pick! Look how locked in your new partner already is.`;
  if (speciesId === "emberfox") {
    bondLine = `${resolvedName}! Look at that ember tail flaring up already! Fast, fierce, and itching for its first real clash in the tall grass.`;
  } else if (speciesId === "twigkin") {
    bondLine = `${resolvedName}! Sharp stance and iron roots! That partner will hold its ground against any Wildling out there.`;
  } else if (speciesId === "dewshell") {
    bondLine = `${resolvedName}! Calm under pressure and built like a fortress! Ready for every river crossing and coastal storm.`;
  }

  return {
    speaker: "Professor Ares",
    role: "Lead Field Researcher",
    portraitId: "prof_ares",
    lines: [
      bondLine,
      "Quick field briefing before you step out. Stalk roaming Wildlings in the tall grass to strike first, weaken them in battle, and lock them in with a Capture Orb.",
      "Once a fight starts, sharp thinking powers every move your Wildling unleashes. Trust your head and your squad!",
      "Head south through the Beacon Town gate into Sunmeadow Valley when you are ready. Catch uncharted Wildlings, map every landmark, and tell me whatever you uncover beyond the hills!",
      `One warning before you go. Another rookie named ${rival.name} grabbed a partner five minutes ago and bolted out bragging that ${rival.subj} would chart the whole valley first. Do not let ${rival.obj} beat you to whatever is hiding out there!`,
    ],
  };
}

export function getPlacementIntroDialogue(
  state: MonsterSaveState,
  partnerName: string,
  speciesId: MonsterSpeciesId,
): StoryDialoguePayload {
  const player = getPlayerName(state);
  const resolvedName = partnerName.trim() || MONSTER_SPECIES[speciesId].name;
  let bondLine = `${resolvedName}! Strong pick! Look how locked in your new partner already is.`;
  if (speciesId === "emberfox") {
    bondLine = `${resolvedName}! Look at that ember tail flaring up already! Fast, fierce, and eager for the trail.`;
  } else if (speciesId === "twigkin") {
    bondLine = `${resolvedName}! Sharp stance and iron roots! That partner will stand tall in any meadow.`;
  } else if (speciesId === "dewshell") {
    bondLine = `${resolvedName}! Calm under pressure and built like a fortress! Ready for every river crossing.`;
  }

  return {
    speaker: "Professor Ares",
    role: "Lead Field Researcher",
    portraitId: "prof_ares",
    lines: [
      bondLine,
      `Before I open the South Gate, let's calibrate your Field Comms together, ${player}!`,
      "We will run a quick Field Check with a handful of trail puzzles so your Field Atlas matches what you already know.",
      "There is zero pressure here. Answer the ones you know, and tap I don't know anytime you see something new so I know right where to start your training!",
    ],
  };
}

export function getPlacementResultDialogue(
  state: MonsterSaveState,
  rankTitle: string,
  placedRung: number,
  unlockedPreviewLabels: string[],
): StoryDialoguePayload {
  const player = getPlayerName(state);
  const rival = getRivalTokens(state.gender);
  const sample = unlockedPreviewLabels.slice(0, 3).join(", ");

  let calibrationLine = `Field Comms calibrated, ${player}! You are starting out as a ${rankTitle}.`;
  if (placedRung === 0) {
    calibrationLine = `Field Comms calibrated, ${player}! You are starting out as a ${rankTitle}, with bright visual counting, patterns, and shape trails ready to explore!`;
  } else if (placedRung <= 2) {
    calibrationLine = `Nice work, ${player}! Your Field Comms are tuned as a ${rankTitle}. Your Field Atlas is set up for ${sample || "number bonds, tens and ones, and trail sums"}!`;
  } else if (placedRung <= 4) {
    calibrationLine = `Sharp instincts, ${player}! You calibrated right in as a ${rankTitle}. We marked the early basics complete and opened trails like ${sample || "two digit math, clocks, and times tables"}!`;
  } else {
    calibrationLine = `Whoa, impressive field work, ${player}! You calibrated as a ${rankTitle}. We cleared the foundational trails and opened advanced paths like ${sample || "multi digit math, fractions, decimals, and geometry"}!`;
  }

  return {
    speaker: "Professor Ares",
    role: "Lead Field Researcher",
    portraitId: "prof_ares",
    lines: [
      calibrationLine,
      "Quick field briefing before you step out. Stalk roaming Wildlings in the tall grass to strike first, weaken them in battle, and lock them in with a Capture Orb.",
      "Head south through the Beacon Town gate into Sunmeadow Valley when you are ready. Catch uncharted Wildlings, map every landmark, and tell me whatever you uncover beyond the hills!",
      `One warning before you go. Another rookie named ${rival.name} grabbed a partner five minutes ago and bolted out bragging that ${rival.subj} would chart the whole valley first. Do not let ${rival.obj} beat you to whatever is hiding out there!`,
    ],
  };
}

export function getGateNoStarterDialogue(state: MonsterSaveState): StoryDialoguePayload {
  const player = getPlayerName(state);
  return {
    speaker: "Professor Ares",
    role: "Lead Field Researcher",
    portraitId: "prof_ares",
    lines: [
      `Hold on, ${player}! Do not step past the south gate without a partner!`,
      "Wildlings beyond the stone wall do not play gentle. They are fierce, territorial, and ready to strike on sight.",
      "Come up to Survey Hall right now and pick a partner Wildling before heading into Sunmeadow Valley!",
    ],
  };
}

export function getTownRivalIntroDialogue(
  state: MonsterSaveState,
  _starterName: string,
  speciesId: MonsterSpeciesId,
): StoryDialoguePayload {
  const player = getPlayerName(state);
  const rival = getRivalTokens(state.gender);
  // The rival has not heard your starter's nickname yet, so they always refer to its species name!
  const speciesName = MONSTER_SPECIES[speciesId].name;

  let sizeUpLine = `Heh, so you picked ${speciesName}? Not a bad start, for a rookie.`;
  if (speciesId === "emberfox") {
    sizeUpLine = `Heh, so you picked ${speciesName}? All spark and attitude. Let us see if it can actually take a hit when we clash.`;
  } else if (speciesId === "twigkin") {
    sizeUpLine = `Heh, so you picked ${speciesName}? Hope those sprouting twigs can hold up once the real battles start.`;
  } else if (speciesId === "dewshell") {
    sizeUpLine = `Heh, so you picked ${speciesName}? Hiding behind a water shell is not going to save you when my team comes knocking.`;
  }

  return {
    speaker: rival.name,
    role: "Rival Explorer",
    portraitId: rival.portraitId,
    lines: [
      `Well, well, ${player}! Finally finished picking your partner up at Survey Hall?`,
      sizeUpLine,
      "I already claimed my partner and loaded my belt. While you are still fumbling with your first Capture Orb, I am tearing deep into Sunmeadow Valley to catch stronger Wildlings and uncover whatever big secret hides past the old ruins before you can!",
      `Try keeping up if you think you have got what it takes, ${player}. See you in the dust!`,
    ],
  };
}

export function getFirstHuntTutorialDialogue(
  state: MonsterSaveState,
  stage: "lead_out" | "caught",
): StoryDialoguePayload {
  const player = getPlayerName(state);
  const rival = getRivalTokens(state.gender);

  if (stage === "lead_out") {
    return {
      speaker: "Professor Ares",
      role: "Lead Field Researcher",
      portraitId: "prof_ares",
      lines: [
        `Alright, ${player}, welcome to the edge of Sunmeadow Valley! Keep your eyes sharp on the tall grass right ahead.`,
        "See that wild Puffowl prowling out there? Lock onto it and hit [F] to launch your first ambush strike!",
        "Wear it down in battle, then throw a Capture Orb while you have the opening. Let us see how you handle a real wild encounter!",
      ],
    };
  }

  return {
    speaker: "Professor Ares",
    role: "Lead Field Researcher",
    portraitId: "prof_ares",
    lines: [
      `Boom! Clean capture, ${player}! Your very first wild Wildling is locked into your Field Atlas!`,
      "Remember that Capture Orbs are precious field gear. Campfires heal your Wildlings' HP only, so buy more Capture Orbs from Pippa's Supply Cart or earn them from quests, chests, and trainer battles.",
      `We really need your help exploring the rest of Sunmeadow Valley now! Chart the uncharted trails, build an unstoppable team, and beat ${rival.name} to whatever ancient mystery waits deep in the hills!`,
    ],
  };
}

export function getFriendlyNpcDialogue(
  npcId: string,
  state: MonsterSaveState,
): StoryDialoguePayload {
  const player = getPlayerName(state);
  const rival = getRivalTokens(state.gender);
  const discoveredCount = state.discoveredSpecies.length;

  switch (npcId) {
    case "prof_ares": {
      if (!state.starterChosen) {
        return {
          speaker: "Professor Ares",
          role: "Lead Field Researcher",
          portraitId: "prof_ares",
          lines: [
            `We really need your help exploring what lies beyond the Veil, ${player}! Ready to pick your very first Wildling partner?`,
            "Step right up here at Survey Hall whenever you are set, and we will launch your expedition into Sunmeadow Valley!",
          ],
        };
      }

      if (hasBadge(state, "badge_lantern")) {
        const atlasNote =
          discoveredCount >= 15
            ? `And ${discoveredCount} unique Wildlings already logged in your Field Atlas! You are charting the entire frontier faster than our mapmakers can ink it!`
            : `Your Field Atlas tracks ${discoveredCount} unique Wildlings so far. Keep hunting through Mossroot Floor and Firefly Hollow to chart every canopy species!`;

        return {
          speaker: "Professor Ares",
          role: "Lead Field Researcher",
          portraitId: "prof_ares",
          lines: [
            `Three Frontier Badges blazing on your coat, ${player}! Warden Kael sent word straight from the Treetop Ring about how your squad outlasted the entire canopy!`,
            "With your Lantern Badge awake, Beacon Town's new Lantern Watchtower shines over the valley, and the Cindersteppe Way Arch beyond the redwoods is beginning to hum!",
            atlasNote,
          ],
        };
      }

      if (hasBadge(state, "badge_tidecrest")) {
        const atlasNote =
          discoveredCount >= 7
            ? "And look at your Field Atlas! You have caught every single Wildling known across both regions. True Frontier Ace work!"
            : discoveredCount >= 5
              ? `Your Field Atlas already tracks ${discoveredCount} unique Wildlings! Keep pushing across both regions and clearing town requests while we chart the next trail.`
              : "Keep hunting across Sunmeadow Valley and Driftglass Coast to fill your Field Atlas while we chart the giant redwoods ahead!";

        return {
          speaker: "Professor Ares",
          role: "Lead Field Researcher",
          portraitId: "prof_ares",
          lines: [
            `Two Frontier Badges gleaming on your coat, ${player}! First the Moss Courtyard and now Captain Mara's Leaning Lighthouse! Both Wardens sent glowing reports back to Beacon Town.`,
            "Look north from the Leaning Lighthouse. The Canopy Way Arch is humming, and the silver Veil is thinning over the giant redwoods of Whispering Canopy!",
            atlasNote,
          ],
        };
      }

      if (hasBadge(state, "badge_sunleaf")) {
        if (hasFlag(state, "r2_prism_recovered")) {
          return {
            speaker: "Professor Ares",
            role: "Lead Field Researcher",
            portraitId: "prof_ares",
            lines: [
              `Word travels fast across the Way Arch, ${player}! You chased Lieutenant Trix right out of Smuggler's Tidecave and rescued that stolen Prism!`,
              "Carry it north up the coastal cliffs and uncover what ancient tower or guardian is waiting by the sea. Report back the second you find out!",
            ],
          };
        }

        if (state.claimedQuests.includes("q_main_sunleaf")) {
          return {
            speaker: "Professor Ares",
            role: "Lead Field Researcher",
            portraitId: "prof_ares",
            lines: isCompassBadgeActivated("badge_sunleaf", state)
              ? [
                  `How is the coast looking, ${player}?`,
                  "Take the Way Arch east of the Moss Courtyard to Driftglass Coast. Ask the folks at Saltpray Post what they have seen!",
                ]
              : [
                  `Ready to light up the town, ${player}?`,
                  "Set your Sunleaf Badge in the Grand Compass in the plaza. Watch which way the light points!",
                ],
          };
        }

        const extraLine =
          discoveredCount >= 5 && !state.claimedQuests.includes("q_atlas_1")
            ? `Whoa, you also logged ${discoveredCount} unique Wildlings in your Field Atlas! Open your Quest Journal to claim your Atlas Check In reward!`
            : "Step through the newly awakened Driftglass Way Arch east of the Moss Courtyard, explore the uncharted coast, and find out whether another ancient guardian or secret waits by the sea!";

        return {
          speaker: "Professor Ares",
          role: "Lead Field Researcher",
          portraitId: "prof_ares",
          lines: [
            `Wait, hold everything, ${player}! There really is an ancient Sanctum Warden out there guarding the Veil, and their Sunleaf Badge woke up the Driftglass Way Arch?! That changes everything!`,
            `Look at that Sunleaf Badge shining! ${rival.name} already ran past here bragging, by the way. I think you are about to ruin ${rival.poss} whole week.`,
            extraLine,
          ],
        };
      }

      const foundSanctumR1 =
        hasFlag(state, "flag_found_sanctum_r1") ||
        hasFlag(state, "story_beat_moss_courtyard");

      if (foundSanctumR1) {
        return {
          speaker: "Professor Ares",
          role: "Lead Field Researcher",
          portraitId: "prof_ares",
          lines: [
            `Wait, hold everything, ${player}! You actually discovered an ancient hidden Sanctum up past Sunstone Ridge, with a real Warden named Rowan guarding the Veil?!`,
            "Nobody at the Institute even dreamed the old ruins still had living guardians! If beating Warden Rowan unlocks a Way Key for that sealed eastern arch, that changes everything!",
            "Rest up, sharpen your best squad, and go see if you can earn Warden Rowan's Sunleaf Badge!",
          ],
        };
      }

      if (hasFlag(state, "r1_mill_cleared")) {
        const lines = [
          "Stray Crown raiders prying an ancient glowing key out of the Old Windmill? That confirms it: Captain Rook's syndicate is hunting relics across the uncharted valley.",
          `Strong work breaking their hold on the mill, ${player}! The trail north up Sunstone Ridge is finally open. Climb those cliffs and report back whatever ruins or secrets you uncover up there!`,
        ];
        if (discoveredCount >= 5 && !state.claimedQuests.includes("q_atlas_1")) {
          lines.push(
            `And ${discoveredCount} unique Wildlings in your Field Atlas already? Be sure to claim your Atlas Check In reward!`,
          );
        }
        return {
          speaker: "Professor Ares",
          role: "Lead Field Researcher",
          portraitId: "prof_ares",
          lines,
        };
      }

      if (discoveredCount >= 5) {
        return {
          speaker: "Professor Ares",
          role: "Lead Field Researcher",
          portraitId: "prof_ares",
          lines: [
            `Whoa, ${discoveredCount} unique Wildlings recorded in your Field Atlas already, ${player}? Our blank maps are finally filling in!`,
            "We still need your help exploring the deep valley. Follow the South Trail past Scout Milo, cross Pebblebrook Bridge, and chart whatever ancient mystery waits up in the high northern hills!",
          ],
        };
      }

      return {
        speaker: "Professor Ares",
        role: "Lead Field Researcher",
        portraitId: "prof_ares",
        lines: [
          `We really need your help exploring Sunmeadow Valley, ${player}! Head down the South Trail past Scout Milo and Bridgekeeper Owen at Pebblebrook Bridge to map what lies beyond the creek.`,
          "Hunt the tall grass and Pebble Pond for uncharted Wildlings to fill your Field Atlas, report back anything strange you find in the hills, and remember that campfires restore your team's HP whenever you take heavy hits!",
        ],
      };
    }

    case "merchant_pippa_town": {
      const satchelCount = countCollectedByItemId(state, "pippa_satchel");
      const satchelClaimed = state.claimedQuests.includes("q_pippa_satchel");

      if (!state.starterChosen) {
        return {
          speaker: "Merchant Pippa",
          role: "Beacon Town Supply Post",
          portraitId: "merchant_pippa",
          lines: [
            "Welcome to Pippa's Supply Post! Once Professor Ares sets you up with your first Wildling partner, swing right back by my wagon!",
            "I keep fresh Capture Orbs, Meadow Tonics, and potent XP Berries stocked for every Frontier Explorer.",
          ],
        };
      }

      if (satchelClaimed) {
        if (hasBadge(state, "badge_sunleaf")) {
          return {
            speaker: "Merchant Pippa",
            role: "Beacon Town Supply Post",
            portraitId: "merchant_pippa",
            lines: [
              `Welcome back, ${player}! Look at the banners and new Craft Bench raising Beacon Town's profile since you took the Sunleaf Badge!`,
              "I even rolled a seaside cart through the Way Arch to Saltpray Post. Stock up on Capture Orbs, Meadow Tonics, or XP Berries anytime!",
            ],
          };
        }
        return {
          speaker: "Merchant Pippa",
          role: "Beacon Town Supply Post",
          portraitId: "merchant_pippa",
          lines: [
            `My red satchel is safe behind the counter thanks to you, ${player}! Not a single supply crushed!`,
            "Need extra Capture Orbs, Meadow Tonics, or potent XP Berries for Sunmeadow Valley? Everything is stocked and ready!",
          ],
        };
      }

      if (satchelCount >= 1) {
        return {
          speaker: "Merchant Pippa",
          role: "Beacon Town Supply Post",
          portraitId: "merchant_pippa",
          lines: [
            `My satchel! You actually tracked it down beside the fallen mossy log, ${player}!`,
            "Every supply inside is intact! Claim your extra Capture Orbs on the house and stock up whenever your belt runs low!",
          ],
        };
      }

      return {
        speaker: "Merchant Pippa",
        role: "Beacon Town Supply Post",
        portraitId: "merchant_pippa",
        lines: [
          "Welcome to Pippa's Supply Post! Need Capture Orbs, Meadow Tonics, or potent XP Berries for the trail?",
          "And good timing, too! A territorial wild Twigkin ambushed me in western Birchlight Meadow, and I dropped my red satchel beside a fallen mossy log.",
          "Bring my red satchel back and I will load your belt with extra Capture Orbs!",
        ],
      };
    }

    case "camp_cook": {
      const berries = countCollectedByItemId(state, "sunberry");
      const claimed = state.claimedQuests.includes("q_sunberries");

      if (claimed) {
        return {
          speaker: "Camp Cook Bramwell",
          role: "Beacon Town Campfire",
          lines: [
            `Three golden Sunberries! My Sunberry Cobbler is the talk of all Beacon Town, ${player}!`,
            "Whenever your Wildlings feel tired from the trail, step right beside the campfire. Warm stew and crackling embers heal every team right up!",
          ],
        };
      }

      if (berries >= 3) {
        return {
          speaker: "Camp Cook Bramwell",
          role: "Beacon Town Campfire",
          lines: [
            `Hold the ladle! Are those three glowing Sunberries from Sunstone Ridge, ${player}?`,
            "Now that is proper frontier cooking! Claim your trail treats, and enjoy the warmest campfire in the Wildreach!",
          ],
        };
      }

      if (berries > 0) {
        const remaining = 3 - berries;
        return {
          speaker: "Camp Cook Bramwell",
          role: "Beacon Town Campfire",
          lines: [
            "Smell that stew simmering? Nothing recharges a tired Wildling squad like a warm campfire!",
            `I see you already picked ${berries} glowing Sunberr${berries === 1 ? "y" : "ies"}! Gather ${remaining} more up on Sunstone Ridge and my famous cobbler will be ready in no time.`,
          ],
        };
      }

      return {
        speaker: "Camp Cook Bramwell",
        role: "Beacon Town Campfire",
        lines: [
          "Smell that stew? Nothing recharges a tired Wildling squad like a warm campfire!",
          "I am brewing my famous Sunberry Cobbler, except I am completely out of Sunberries! If you spot three glowing berries up on Sunstone Ridge, bring them back for a tasty reward.",
        ],
      };
    }

    case "miller_hale": {
      const claimed = state.claimedQuests.includes("q_silent_windmill");
      const millCleared = hasFlag(state, "r1_mill_cleared");

      if (claimed) {
        return {
          speaker: "Old Miller Hale",
          role: "Windmill Keeper",
          lines: [
            `Listen to those wooden sails turning smoothly in the valley breeze again, ${player}! Sunmeadow feels alive once more.`,
            "The trail north up Sunstone Ridge is wide open now. Folks say ancient mossy ruins sit at the very top of those cliffs!",
          ],
        };
      }

      if (millCleared) {
        return {
          speaker: "Old Miller Hale",
          role: "Windmill Keeper",
          lines: [
            `Bless your boots, ${player}! You drove those Stray Crown raiders right off my hill and brought back the Sunstone Key!`,
            "Listen to those sails turning again! The path north up Sunstone Ridge is clear, and I set aside a thank you reward for you!",
          ],
        };
      }

      return {
        speaker: "Old Miller Hale",
        role: "Windmill Keeper",
        lines: [
          "Trouble on the hill! Those purple scarf raiders calling themselves the Stray Crown jammed my whole waterwheel!",
          `Two tough lieutenants named Bram and Trix are prying the glowing Sunstone Key right out of my mill wall. Drive them off, ${player}!`,
        ],
      };
    }

    case "old_sal": {
      const hatFound = countCollectedByItemId(state, "ferryman_hat") >= 1;
      const hatClaimed = state.claimedQuests.includes("q_ferryman_hat");
      const prismRecovered = hasFlag(state, "r2_prism_recovered");
      const hasTidecrest = hasBadge(state, "badge_tidecrest");

      if (hasTidecrest && hatClaimed) {
        return {
          speaker: "Ferryman Old Sal",
          role: "Saltpray Post",
          lines: [
            `Ahoy, Tidecrest Champion ${player}! My lucky blue cap sits proud on my head, and Captain Mara's Lighthouse beam shines bright across the cove!`,
            "I already shipped fresh timber back through the Way Arch so Beacon Town can finish its brand new Ferry Pier. Fair winds ahead!",
          ],
        };
      }

      if (hatFound && !hatClaimed) {
        return {
          speaker: "Ferryman Old Sal",
          role: "Saltpray Post",
          lines: [
            `Well blow me down! My lucky blue cap! You have the eyes of a sea hawk, ${player}!`,
            prismRecovered
              ? "Take these coastal supplies! With the Lighthouse Prism safe again, Captain Mara is waiting for your challenge up on the lantern deck!"
              : "Take these coastal supplies! And if you are aiming for Captain Mara's Lighthouse, head into Smuggler's Tidecave and grab her Prism back from Lieutenant Trix!",
          ],
        };
      }

      if (hasTidecrest) {
        return {
          speaker: "Ferryman Old Sal",
          role: "Saltpray Post",
          lines: [
            `Ahoy there, ${player}! You steered right past Captain Mara and earned the Tidecrest Badge!`,
            "If you take another stroll across the Sea Stack Causeway, keep an eye out for my lucky blue cap on the southern rocks!",
          ],
        };
      }

      if (prismRecovered) {
        return {
          speaker: "Ferryman Old Sal",
          role: "Saltpray Post",
          lines: [
            `Huzzah! You rescued Captain Mara's Lighthouse Prism right out from under Lieutenant Trix's nose, ${player}!`,
            "Carry the news north to Lookout Nadia at Lighthouse Point. Oh, and if you spot my lucky blue cap on the southern sea stack, bring it on back!",
          ],
        };
      }

      return {
        speaker: "Ferryman Old Sal",
        role: "Saltpray Post",
        lines: [
          `Ahoy there, ${player}! First fresh explorer through the Coastline Way Arch in a century! Welcome to Saltpray Post.`,
          "Bad news if you came to challenge Captain Mara, though. Stray Crown raiders sailed into Smuggler's Tidecave and stole the Lighthouse Prism right out of her tower!",
          "And while you cross the Sea Stack Causeway, watch for my lucky blue cap. A gust of wind blew it clean onto the southern rocks!",
        ],
      };
    }

    case "merchant_pippa_coast": {
      const shards = countCollectedByItemId(state, "driftglass_shard");
      const claimed = state.claimedQuests.includes("q_seaglass_lanterns");

      if (claimed) {
        return {
          speaker: "Merchant Pippa",
          role: "Saltpray Supply Stand",
          portraitId: "merchant_pippa",
          lines: [
            `Look at those turquoise sea glass lanterns blazing along the boardwalk, ${player}! Saltpray Post shines like a beacon now!`,
            "Stock up on Capture Orbs, Meadow Tonics, or XP Berries anytime before heading out to the Leaning Lighthouse!",
          ],
        };
      }

      if (shards >= 4) {
        return {
          speaker: "Merchant Pippa",
          role: "Saltpray Supply Stand",
          portraitId: "merchant_pippa",
          lines: [
            `Four gleaming driftglass shards! Look at that brilliant turquoise shimmer, ${player}!`,
            "The whole boardwalk will glow tonight! Claim your reward and browse my seaside supplies anytime!",
          ],
        };
      }

      if (shards > 0) {
        const remaining = 4 - shards;
        return {
          speaker: "Merchant Pippa",
          role: "Saltpray Supply Stand",
          portraitId: "merchant_pippa",
          lines: [
            `Ahoy from my seaside stall, ${player}! Need Capture Orbs or Meadow Tonics before braving the Sea Stack Causeway?`,
            `You already gathered ${shards} glowing driftglass shard${shards === 1 ? "" : "s"}! Find ${remaining} more around the Shellwind Cove tidepools and we will light up the whole boardwalk!`,
          ],
        };
      }

      return {
        speaker: "Merchant Pippa",
        role: "Saltpray Supply Stand",
        portraitId: "merchant_pippa",
        lines: [
          `Surprise, ${player}! The moment you opened the Coastline Way Arch, I rolled my supply wagon right through to Saltpray Post!`,
          "If you bring me four glowing driftglass shards from the Shellwind Cove tidepools, I will craft sea glass lanterns for the boardwalk and pay you handsomely!",
        ],
      };
    }

    case "npc_keeper_soren": {
      const jars = countCollectedByItemId(state, "firefly_jar");
      const jarsClaimed = state.claimedQuests.includes("q_r3_firefly_jars");
      const pillarsCleared = hasFlag(state, "r3_pillars_cleared");
      const hasLantern = hasBadge(state, "badge_lantern");

      if (hasLantern && jarsClaimed) {
        return {
          speaker: "Keeper Soren",
          role: "Fernhollow Camp Keeper",
          portraitId: "keeper_soren",
          lines: [
            `Look at Fernhollow Camp glowing warm gold beneath the redwoods, ${player}! Warden Kael himself hailed your victory at the Treetop Ring!`,
            "Those four Firefly Jars keep every trail lantern burning bright, and our scouts are already charting the high rim toward Cindersteppe Basin.",
          ],
        };
      }

      if (jars >= 4 && !jarsClaimed) {
        return {
          speaker: "Keeper Soren",
          role: "Fernhollow Camp Keeper",
          portraitId: "keeper_soren",
          lines: [
            `Four full Glowing Firefly Jars, ${player}! Listen to those golden sparks hum!`,
            pillarsCleared
              ? "Fernhollow Camp will shine like midday tonight! Claim your reward, and climb proud toward Bridge Ranger Vance and the Treetop Ring!"
              : "Fernhollow Camp will shine like midday tonight! Claim your reward, and stay sharp up by the Lantern Pillars where Stray Crown scouts are causing trouble!",
          ],
        };
      }

      if (hasLantern) {
        return {
          speaker: "Keeper Soren",
          role: "Fernhollow Camp Keeper",
          portraitId: "keeper_soren",
          lines: [
            `Lantern Champion ${player}! Word of your clash with Warden Kael echoed down every redwood trunk!`,
            jars > 0
              ? `You already found ${jars} Glowing Firefly Jar${jars === 1 ? "" : "s"} out on the boughs! Gather ${4 - jars} more whenever you swing back through camp.`
              : "If you roam back across Mossroot Floor and Firefly Hollow, keep an eye out for four Glowing Firefly Jars to relight our camp!",
          ],
        };
      }

      if (pillarsCleared) {
        return {
          speaker: "Keeper Soren",
          role: "Fernhollow Camp Keeper",
          portraitId: "keeper_soren",
          lines: [
            `You sent Bram and Trix packing off the Lantern Pillars, ${player}! The whole canopy breathes easier tonight!`,
            jars > 0
              ? `Bridge Ranger Vance opened the way to the Treetop Ring! Oh, and you already have ${jars} of my four Glowing Firefly Jars. Bring back ${4 - jars} more anytime!`
              : "Bridge Ranger Vance is ready to test you for the Treetop Ring bridge! And if you spot four Glowing Firefly Jars along the roots and hollow, bring them back to camp!",
          ],
        };
      }

      if (jars > 0) {
        const remaining = 4 - jars;
        return {
          speaker: "Keeper Soren",
          role: "Fernhollow Camp Keeper",
          portraitId: "keeper_soren",
          lines: [
            `Good to see you back at Fernhollow Camp, ${player}! You already gathered ${jars} Glowing Firefly Jar${jars === 1 ? "" : "s"}!`,
            `Track down ${remaining} more along Mossroot Floor, Lantern Boughs, and Firefly Hollow. And watch out up on the Lantern Pillars: Stray Crown raiders are draining their glow!`,
          ],
        };
      }

      return {
        speaker: "Keeper Soren",
        role: "Fernhollow Camp Keeper",
        portraitId: "keeper_soren",
        lines: [
          `Welcome beneath the giant redwoods, ${player}! I am Keeper Soren, warden of Fernhollow Camp.`,
          "Bad news in the boughs above us. Stray Crown raiders in purple scarves climbed onto the Lantern Pillars and began draining the forest lights!",
          "If you also spot four Glowing Firefly Jars scattered along Mossroot Floor, Lantern Boughs, and Firefly Hollow, bring them back here so we can keep camp lit!",
        ],
      };
    }

    case "npc_sketcher_pip": {
      const bookFound = countCollectedByItemId(state, "hollow_sketchbook") >= 1;
      const bookClaimed = state.claimedQuests.includes("q_r3_hollow_sketchbook");
      const hasLantern = hasBadge(state, "badge_lantern");

      if (bookClaimed) {
        return {
          speaker: "Sketcher Pip",
          role: "Canopy Field Artist",
          lines: [
            hasLantern
              ? `My Hollow Sketchbook is safe in my satchel, and I just finished drawing your epic battle atop the Treetop Ring, ${player}!`
              : `Every single charcoal page of my Hollow Sketchbook survived without a smudge thanks to you, ${player}!`,
            "Wait until Beacon Town sees my sketches of Barklynx, Hollowoot, and the glowing Fernwhisk of Firefly Hollow!",
          ],
        };
      }

      if (bookFound) {
        return {
          speaker: "Sketcher Pip",
          role: "Canopy Field Artist",
          lines: [
            `Wait, is that my leather bound Hollow Sketchbook?! You actually braved the western fern thickets to rescue it, ${player}!`,
            "Not a single drawing ruined! Claim these trail berries and tonics right away, you just saved a whole season of canopy field sketches!",
          ],
        };
      }

      return {
        speaker: "Sketcher Pip",
        role: "Canopy Field Artist",
        lines: [
          `Hey there, explorer! I am Pip, sketching every rare Wildling that prowls Whispering Canopy!`,
          "Only one tiny problem: a cheeky wild Snapbud spooked me near the western fern grove past Botanist Mae, and I dropped my Hollow Sketchbook in the brush!",
          `If you track down my sketchbook out on the western side of Mossroot Floor, ${player}, I will reward you with my best field supplies!`,
        ],
      };
    }

    default:
      return {
        speaker: "Frontier Explorer",
        role: "The Wildreach",
        lines: [
          `Good to see a fellow Institute explorer out on the trail, ${player}!`,
          "Keep your Wildlings rested at campfires and watch for shimmering chests along the paths.",
        ],
      };
  }
}

export function getTrainerStoryScript(
  trainerId: string,
  state: Pick<MonsterSaveState, "name" | "gender" | "storyFlags" | "badges">,
): TrainerStoryScript | null {
  const player = getPlayerName(state);
  const rival = getRivalTokens(state.gender);

  switch (trainerId) {
    // ============ REGION 1: SUNMEADOW VALLEY ============
    case "tr_r1_milo":
      return {
        introLines: [
          "Hold it, rookie! Professor Ares posted me here to test every new explorer heading toward Pebblebrook Creek.",
          "I just finished drilling my Puffowl under these birch trees. Show me if your squad can handle a real fight!",
        ],
        victoryLines: [
          `Whoa, your Wildlings hit hard, ${player}!`,
          "You passed my check. Head down the valley road toward Pebblebrook Bridge!",
        ],
        defeatLines: [
          "Not quite sharp enough yet! Every rookie takes a knockdown at first.",
          "Heal your team's HP at the Beacon Town campfire behind you and come back swinging!",
        ],
        postDefeatLines: [
          "Bridgekeeper Owen holds Pebblebrook Bridge down south. He does not take it easy on anybody!",
          "Keep hunting the tall grass too. You will want a full, balanced team before pushing deeper into the uncharted valley.",
        ],
      };

    case "tr_r1_nia":
      return {
        introLines: [
          "So you tracked down my hidden overlook in the birch trees!",
          "Nobody touches that supply chest without beating my squad in a real Wildling battle first!",
        ],
        victoryLines: [
          "Clean tactics! Your team has serious punch.",
          "You earned whatever gear is stashed inside that chest by the ferns!",
        ],
        defeatLines: [
          "Hah, my forest squad knows every inch of these birch groves!",
          "Patch up at camp and come back when you are ready for a real rematch.",
        ],
        postDefeatLines: [
          "Have you spotted Pippa's red satchel beside the fallen mossy log nearby?",
          "A wild Twigkin jumped straight out of the brush and sent her sprinting back to town!",
        ],
      };

    case "tr_r1_west_scout":
      return {
        introLines: [
          "Whoa, another explorer actually trekked all the way out to Far West Birch Hollow!",
          "I track rare Wildlings out here past the birch ridge. Let us see if your squad can handle the outer woods!",
        ],
        victoryLines: [
          `Sharp calls and tough partners, ${player}! You earned the deep birch trail.`,
          "Keep scouting just south of this glade and you will find a glowing Ancient Survey Marker tucked in the grass!",
        ],
        defeatLines: [
          "The western woods pack a real punch! Even veteran scouts get surprised out here.",
          "Heal up by the Beacon Town campfire and hike back out for round two!",
        ],
        postDefeatLines: [
          "Grab that glowing Ancient Survey Marker nearby if you have not logged it for Professor Ares yet.",
          "Between the Northwest Timberline and this hollow, the western frontier hides plenty of rare catches!",
        ],
      };

    case "tr_r1_owen":
      return {
        introLines: [
          "Stop right there, explorer! Pebblebrook Bridge leads deep into serious Wildling territory.",
          "Nobody crosses my stones without proving their squad can hold the line!",
        ],
        victoryLines: [
          `Strong command, ${player}! You earned passage across Pebblebrook Bridge.`,
          "Stay alert near the Old Windmill to the east, though. Stray Crown raiders in purple scarves were swarming up that hill!",
        ],
        defeatLines: [
          "This bridge stays locked down until you can break my defense!",
          "Train in Birchlight Meadow, heal at camp, and come back ready to fight.",
        ],
        postDefeatLines: [
          `${rival.name} tore across this bridge right before you, bragging that nobody in Beacon Town could touch ${rival.obj}!`,
          "Keep an eye on Old Miller Hale's windmill to the east. Those Stray Crown raiders mean trouble.",
        ],
      };

    case "tr_r1_south_ranger":
      return {
        introLines: [
          "Impressive hike! Not many explorers push south past Pebblebrook Bridge all the way down to these cliffs.",
          "I am Bluff Scout Kira, and nobody claims the Southern Bluffs overlook without testing their squad against mine!",
        ],
        victoryLines: [
          `Fierce tactics, ${player}! Your Wildlings did not even flinch up on the rim.`,
          "Head just down the bluff edge to pick up a glowing Ancient Survey Marker for your frontier map!",
        ],
        defeatLines: [
          "The Southern Bluffs belong to battle tested teams! My rocky squad holds high ground.",
          "Patch up at a campfire and march back south whenever you want a rematch!",
        ],
        postDefeatLines: [
          "That Ancient Survey Marker near the southern overlook is one of four markers charting Sunmeadow Valley.",
          "Wild Gritclaw and Pebblit love these warm southern ledges. Keep your Capture Orbs ready!",
        ],
      };

    case "tr_r1_rival1":
      return {
        introLines: [
          `Took you long enough, ${player}! I smashed past Bridgekeeper Owen ten minutes ago!`,
          "Turns out Stray Crown raiders locked down the Old Windmill up the hill. I am about to crush them and claim the trail myself.",
          "Before I do, let me warm up on your rookie team and see if you have even learned how to battle!",
        ],
        victoryLines: [
          "Tch! What?! Lucky hit, nothing more! My team was not even warmed up yet!",
          `Do not get cocky over one fluke, ${player}. Clear the windmill if you can handle it, because I am still reaching the hidden northern ridge ruins before you!`,
        ],
        defeatLines: [
          "Hah! Not even close! Told you I am the strongest rookie out of Beacon Town!",
          "Go heal your squad at a campfire and train harder before you try challenging me again!",
        ],
        postDefeatLines: [
          "The Old Windmill is right up the eastern hill. Clear out those Stray Crown raiders if you think you are tough enough.",
          "Do not fall behind! I heard rumors of ancient ruins past the northern ridge, and I am claiming whatever waits up there first!",
        ],
      };

    case "tr_r1_grunt1":
      return {
        introLines: [
          "Back off, Institute rookie! The Stray Crown locked down the Old Windmill!",
          "Lieutenants Bram and Trix are securing the Sunstone Key, and nobody gets past my barricade!",
        ],
        victoryLines: [
          "Gah! How did a rookie tear through my squad that fast?!",
          "Bram! Trix! An Institute challenger just broke the barricade!",
        ],
        defeatLines: [
          "Heh! Nobody breaks a Stray Crown blockade!",
          "Go patch up your team and stay out of Stray Crown territory!",
        ],
        postDefeatLines: [
          "Alright, alright, get past me then!",
          "Just wait until Bram and Trix flatten you up by the mill door.",
        ],
      };

    case "tr_r1_bram_trix":
      return {
        introLines: [
          "Bram: One more heave, Trix, and this Sunstone Key breaks free of the mill wall!",
          "Trix: Stop yammering, Bram! We have an Institute challenger right behind us!",
          "Bram: Hah! Good timing! Captain Rook ordered the Stray Crown to seize every ancient Way Stone in the Wildreach, starting with this one!",
          "Trix: Hand over the trail, rookie, or watch our squad crush yours!",
        ],
        victoryLines: [
          "Bram: No way! How did a fresh Institute kid blow straight through both of us?!",
          "Trix: Fall back, Bram! Leave the Sunstone Key for now. Our main strike is already moving on Driftglass Coast!",
          "Trix: Remember this moment, rookie. Next time the Stray Crown will not hold back!",
        ],
        defeatLines: [
          "Bram: Hah! The Stray Crown dominates every field we step on!",
          "Trix: Regroup at camp, rookie, and come back if you think you can stop us!",
        ],
        postDefeatLines: [
          "Bram: Do not get smug just because you got the Sunstone Key back!",
          "Trix: Quiet, Bram. Climb Sunstone Ridge if you dare, kid. Something far tougher than us guards the old ruins up north!",
        ],
      };

    case "tr_r1_tessa":
      return {
        introLines: [
          "Steep climb up Sunstone Ridge! Thin air, tough Wildlings, and no room for weak teams.",
          "Step up and test your squad against mine before you push toward the ancient ruins up north!",
        ],
        victoryLines: [
          "Hard fought battle! Your Wildlings handle pressure like pros.",
          "Keep an eye on the rocky ledges around this plateau for three glowing Sunberries!",
        ],
        defeatLines: [
          "My ridge team held the high ground!",
          "Patch up your squad and climb back up whenever you want a fierce cliffside rematch!",
        ],
        postDefeatLines: [
          "You can see Beacon Town's Grand Compass gleaming far below from up here!",
          "Ranger Cole guards the stone steps further north. Bring your A game if you want to see what hides up there.",
        ],
      };

    case "tr_r1_cole":
      return {
        introLines: [
          "Just past these mossy steps sits the Moss Courtyard, Warden Rowan's Sanctum.",
          "Before you step inside, prove your squad can handle Sanctum level pressure!",
        ],
        victoryLines: [
          `Solid win, ${player}! You are definitely Sanctum ready.`,
          "Step onto both glowing mossy rune plates inside the courtyard to raise the stone bridges to Warden Rowan's dais!",
        ],
        defeatLines: [
          "Close fight, but not quite enough to pass the Sanctum gate!",
          "Rest up at camp, train on Sunstone Ridge, and come back sharper!",
        ],
        postDefeatLines: [
          "Remember to step on both mossy rune plates inside the courtyard to unlock the path!",
          "Warden Rowan will push your squad to the limit. Go earn that Sunleaf Badge!",
        ],
      };

    case "tr_r1_fern":
      return {
        introLines: [
          "Welcome to the Moss Courtyard! Every challenger answers to the Sanctum guard first.",
          "Beat my team to earn your stride across these ancient stones!",
        ],
        victoryLines: [
          "Sharp command and clean execution!",
          "Step onto the glowing mossy rune plates to unlock the path to Warden Rowan's central dais.",
        ],
        defeatLines: [
          "Hold your stance and train harder!",
          "The Moss Courtyard will be waiting when your team is stronger.",
        ],
        postDefeatLines: [
          "Sanctum tip: Fire and Flying moves tear straight through Grass Wildlings!",
          "Step on both glowing moss plates so Warden Rowan's dais awakens.",
        ],
      };

    case "tr_r1_jasper":
      return {
        introLines: [
          "Warden Rowan watches every challenger from the central dais just ahead.",
          "Think your squad can break through Sunmeadow's strongest defense? Prove it!",
        ],
        victoryLines: [
          "Well fought! You cut straight through my formation.",
          "Step right up to the central dais and face Warden Rowan!",
        ],
        defeatLines: [
          "Strong grit, explorer! You get sharper with every clash.",
          "Heal up by the campfire and come challenge me again.",
        ],
        postDefeatLines: [
          "Warden Rowan's Grass team is disciplined, resilient, and hits harder than it looks.",
          "Step on both mossy rune plates if you have not yet, and bring your best strategy!",
        ],
      };

    case "tr_r1_rowan":
      return {
        introLines: [
          `Welcome to the Moss Courtyard, ${player}. I am Warden Rowan, keeper of Sunmeadow's ancient Sanctum.`,
          "Every true Frontier Champion starts with unshakable roots and total command of their squad.",
          "Step onto the dais and show me if you have earned the Sunleaf Badge!",
        ],
        victoryLines: [
          `Well earned, ${player}! Sharp tactics, fearless calls, and real strength. The Sunleaf Badge is yours!`,
          "Take the Tideglass Way Key as well. Carry it east to the Coastline Way Arch, break the silver Veil, and claim the road to Driftglass Coast!",
        ],
        defeatLines: [
          "A fierce attempt, challenger! Even the mightiest oak takes storms to harden its wood.",
          "Rest at camp, train along Sunstone Ridge, and challenge my dais again when you are ready.",
        ],
        postDefeatLines: [
          "Your Sunleaf Badge proves you can hang with the frontier's best! Beacon Town is already rallying behind you.",
          "Head east to the Coastline Way Arch whenever you are ready to break into Driftglass Coast!",
        ],
      };

    // ============ REGION 2: DRIFTGLASS COAST ============
    case "tr_r2_sammy":
      return {
        introLines: [
          "Hold it, newcomer! My Wildling squad owns the Shellwind Cove tidepools!",
          "Beat me in a real fight if you want passage onto the Sea Stack Causeway!",
        ],
        victoryLines: [
          "Wiped out! Guess you really did earn that Sunleaf Badge!",
          "Alright, the Sea Stack Causeway is yours, hotshot!",
        ],
        defeatLines: [
          "Reeled you straight in! My tidepool squad does not budge!",
          "Regroup at the Saltpray Post campfire and challenge me again.",
        ],
        postDefeatLines: [
          "Watch your footing out on the Sea Stack Causeway! The sea wind hits hard.",
          "Sailor Scout Juno locks down the middle bridge up ahead!",
        ],
      };

    case "tr_r2_leo":
      return {
        introLines: [
          "Hold up under the sea glass arch! Captain Mara is the fiercest Warden on the coast!",
          "Want that coastal supply chest tucked over here? Beat my squad for it!",
        ],
        victoryLines: [
          "Fair fight! That coastal chest is all yours.",
          "Check the sandy tidepools around Shellwind Cove for glowing driftglass shards too!",
        ],
        defeatLines: [
          "My tidepool squad held the beach today!",
          "Rest up at Saltpray Post and come back whenever you want a rematch!",
        ],
        postDefeatLines: [
          "Coastal tip: Electric and Grass moves wreck Water Wildlings out here!",
          "Did you track down all four turquoise driftglass shards for Pippa's boardwalk lanterns yet?",
        ],
      };

    case "tr_r2_juno":
      return {
        introLines: [
          "Hold steady on the Sea Stack Causeway, challenger!",
          "Nobody crosses my windswept bridge without proving their squad can weather a real battle!",
        ],
        victoryLines: [
          "Rock solid! You earned clear passage straight across!",
          `${rival.name} is waiting just ahead at the overlook, fired up and looking for a fight!`,
        ],
        defeatLines: [
          "The squall took that round! Even veteran sailors regroup after a heavy hit.",
          "Heal up at Saltpray Post and come back swinging!",
        ],
        postDefeatLines: [
          "Smuggler's Tidecave sits just south of the causeway overlook.",
          "We spotted Stray Crown raiders in purple scarves slipping down into the cavern!",
        ],
      };

    case "tr_r2_eli":
      return {
        introLines: [
          "Sharp salt wind and a clear view of the Leaning Lighthouse across the surf!",
          "No better spot on the coast for a real cliffside clash. Ready?",
        ],
        victoryLines: [
          "Tough squad! You battle like a seasoned coastal explorer.",
          "Grab the hidden supply chest tucked over by the sea rock!",
        ],
        defeatLines: [
          "Solid fight! My cliffside team held firm today.",
          "Saltpray Post's campfire will restore your squad's HP whenever you want round two.",
        ],
        postDefeatLines: [
          "The Leaning Lighthouse beacon went dead earlier today.",
          "I would bet my compass that the Stray Crown hid the Prism inside Smuggler's Tidecave!",
        ],
      };

    case "tr_r2_rival2":
      return {
        introLines: [
          `Oh great, you again, ${player}! Wait, you already broke through the Coastline Way Arch?!`,
          "Do not get the wrong idea! I had those Stray Crown raiders inside Smuggler's Tidecave completely handled. I did NOT need your help!",
          "Before we kick them out and open that Lighthouse, battle me right here so I can prove Sunmeadow was a fluke!",
        ],
        victoryLines: [
          "Gah! Seriously?! Fine, I will admit it, your team actually got tough.",
          "Go tear that Lighthouse Prism out of their hands then! Just know I am still beating Captain Mara to the Tidecrest Badge before you!",
        ],
        defeatLines: [
          "Hah! Now that is what I am talking about! Back on top where I belong!",
          "Heal up at Saltpray Post and try catching up to me again!",
        ],
        postDefeatLines: [
          "Smuggler's Tidecave is straight down the southern path. Take out Lieutenant Trix and do not slow me down!",
          "Once that Prism is back, race you to the top of Captain Mara's Leaning Lighthouse!",
        ],
      };

    case "tr_r2_grunt2":
      return {
        introLines: [
          "Stay back, Institute scout! Smuggler's Tidecave is Stray Crown territory!",
          "Our skiff is loaded inside, and Lieutenant Trix ordered us to crush any Institute snoops on sight!",
        ],
        victoryLines: [
          "Ack! How did you tear straight through my squad?!",
          "Lieutenant Trix! That Institute challenger from the windmill just broke our blockade!",
        ],
        defeatLines: [
          "Back to the boardwalk with you!",
          "Nobody breaks through the Stray Crown sea watch!",
        ],
        postDefeatLines: [
          "Lieutenant Trix is right inside the tidecave guarding the Lighthouse Prism.",
          "Good luck getting past her coastal squad.",
        ],
      };

    case "tr_r2_trix":
      return {
        introLines: [
          `Well, well! If it is not the Institute rookie from the windmill, ${player}!`,
          "We seized Captain Mara's Lighthouse Prism so nobody opens the Canopy Way Arch before Captain Rook secures the redwoods.",
          "Our skiff is loaded, the reef is locked down, and my coastal squad does not lose twice. Stand down or get flattened!",
        ],
        victoryLines: [
          "Tch! How did you break through my entire coastal crew?!",
          "Fine, keep the Prism! Bram, untie the skiff, we are heading north for Whispering Canopy!",
          "Captain Rook is already moving on the redwoods, and he will not be half as forgiving. Trix, out!",
        ],
        defeatLines: [
          "Outclassed! Nobody wrecks a Stray Crown operation twice!",
          "Regroup at Saltpray Post and come back if you dare!",
        ],
        postDefeatLines: [
          "Take the Lighthouse Prism north to Captain Mara's Leaning Lighthouse.",
          "Captain Rook is going to hear your name in Whispering Canopy!",
        ],
      };

    case "tr_r2_nadia":
      return {
        introLines: [
          "You tore the Lighthouse Prism straight out of Stray Crown hands! The whole cove respects that!",
          "Captain Mara still requires every challenger to beat me before climbing onto the Leaning Lighthouse plaza. Ready?",
        ],
        victoryLines: [
          "Clean victory! Your squad has serious power!",
          "Light both crystal mirror pedestals around the plaza to lock in the beacon and face Captain Mara!",
        ],
        defeatLines: [
          "Close! Your team is almost ready to face the Lighthouse.",
          "Heal up at Saltpray Post and come back for another shot!",
        ],
        postDefeatLines: [
          "Activate both crystal mirror pedestals around the Leaning Lighthouse to fire up the beam!",
          "Captain Mara is waiting up on the lantern deck, ready to go all out!",
        ],
      };

    case "tr_r2_penn":
      return {
        introLines: [
          "All hands on deck! Welcome aboard the toughest coastal Sanctum in the Wildreach!",
          "Beat my crew, align the crystal mirror pedestals, and earn your climb!",
        ],
        victoryLines: [
          "Aye, fierce battling! Up toward the lantern deck you go!",
          "Make sure both crystal mirrors are glowing to wake Captain Mara's beam!",
        ],
        defeatLines: [
          "Rough seas! Keep your stance steady and come back swinging!",
          "Saltpray Post's campfire will patch your squad's HP right up.",
        ],
        postDefeatLines: [
          "Captain Mara's squad hits like an ocean squall. Stay sharp!",
          "Turn both crystal mirrors to unlock the final battle on the deck!",
        ],
      };

    case "tr_r2_cora":
      return {
        introLines: [
          "Every navigator reads the storm before it strikes.",
          "One last mirror beam to align! Show me your squad can steer through rough seas!",
        ],
        victoryLines: [
          "Clean victory! The lantern deck is wide open!",
          "Captain Mara is waiting right ahead to test your crew!",
        ],
        defeatLines: [
          "Tough run! Chart a sharper strategy and take another shot at the deck.",
          "You have got real grit!",
        ],
        postDefeatLines: [
          "Captain Mara does not hold back for anybody!",
          "Keep Electric and Grass moves ready against her Water Wildlings.",
        ],
      };

    case "tr_r2_mara":
      return {
        introLines: [
          `Hahaha! Welcome aboard the Leaning Lighthouse, ${player}!`,
          "You pried my Lighthouse Prism straight out of Stray Crown hands. That takes real nerve!",
          "Hope your squad brought their sea legs, because my coastal crew hits like a high tide. Let us battle!",
        ],
        victoryLines: [
          `What a storm! You cut straight through my strongest crew without flinching, ${player}!`,
          "Take the Tidecrest Badge and the Canopy Way Key! The northern arch leads straight into the giant redwoods of Whispering Canopy!",
          "And tell Beacon Town I shipped timber to finish their brand new Ferry Pier in your honor!",
        ],
        defeatLines: [
          "Hahaha, fierce grit, challenger! That was a real battle!",
          "Regroup by the campfire at Saltpray Post and climb back up whenever you want round two!",
        ],
        postDefeatLines: [
          "With two Frontier Badges blazing, Beacon Town's Ferry Pier is open and the Canopy Way Arch is humming!",
          "Sharp winds wherever the Veil breaks next, explorer!",
        ],
      };

    // ============ REGION 3: WHISPERING CANOPY ============
    case "tr_r3_ivy":
      return {
        introLines: [
          "Hold your ropes, climber! The moss trails above Fernhollow climb straight into wild redwood country.",
          "Beat my canopy squad right here to prove your team can handle the heights!",
        ],
        victoryLines: [
          `Clean footing and fearless calls, ${player}!`,
          "You earned clear passage up the roots toward Lantern Boughs!",
        ],
        defeatLines: [
          "The redwoods claimed this round! Even veteran climbers slip on wet moss.",
          "Heal up at Fernhollow Camp behind you and climb right back for a rematch!",
        ],
        postDefeatLines: [
          "Mushroom Scout Bramble watches the upper rope bridges ahead. Watch out for his Poison and Bug combos!",
          "Keep your eyes peeled around the mossy roots too. Glowing Firefly Jars hide right beside the ferns.",
        ],
      };

    case "tr_r3_mae":
      return {
        introLines: [
          "Shhh, step lightly through these western ferns! Rare glowcaps and amber beetles thrive right under these roots.",
          "Nobody explores my botanical grove without testing their team against my forest specimens first!",
        ],
        victoryLines: [
          "Fascinating synergy! Your Wildlings adapt faster than any grove creature I have studied.",
          "Check deeper past these western ferns if you are hunting for Sketcher Pip's lost sketchbook!",
        ],
        defeatLines: [
          "My canopy specimens held the undergrowth!",
          "Rest up at Fernhollow Camp and bring fresh tactics next time!",
        ],
        postDefeatLines: [
          "Field note for you: Poison strikes hit both Grass and Fairy Wildlings super hard!",
          "Keep an eye on Saplet too. Its amber carapace shrugs off careless attacks.",
        ],
      };

    case "tr_r3_bramble":
      return {
        introLines: [
          "Whoa there, explorer! You are stepping onto the high Lantern Boughs now!",
          "Prove those two Badges were no fluke by breaking through my spore and lantern squad!",
        ],
        victoryLines: [
          `Straight through my defense! You really know how to command a squad, ${player}!`,
          "The hanging bridges ahead are yours, though stay alert! Stray Crown scouts swarmed onto the Lantern Pillars!",
        ],
        defeatLines: [
          "Tangled right up in canopy mist!",
          "Patch up at Fernhollow Camp and come back ready to climb!",
        ],
        postDefeatLines: [
          "Purple scarves everywhere across the Lantern Pillars east of here.",
          "Those Stray Crown raiders are draining the bough lanterns. Somebody needs to knock them off the walkways!",
        ],
      };

    case "tr_r3_orlo":
      return {
        introLines: [
          "Haha, somebody finally found my secret eastern bough perch!",
          "I travel the entire Wildreach collecting glowing Wildlings. Let us light up these branches with a real clash!",
        ],
        victoryLines: [
          "Blinding brilliance! Your squad outshone my whole lantern collection!",
          "Grab whatever treasure awaits out on this high perch. You earned it!",
        ],
        defeatLines: [
          "Dazzled by the glow! My lantern squad never dims!",
          "Rest up down in Fernhollow and climb back whenever you want another bright clash!",
        ],
        postDefeatLines: [
          "Canopy secret: Dark moves tear straight through Ghost and Psychic Wildlings in Firefly Hollow!",
          "Watch out for wild Wispoot floating around the twilight branches too.",
        ],
      };

    case "tr_r3_grunt3a":
      return {
        introLines: [
          "Halt right there, Institute snooper! The Lantern Pillars belong to the Stray Crown now!",
          "Lieutenants Bram and Trix are siphoning the ancient lantern cores for Captain Rook, and you are not taking another step!",
        ],
        victoryLines: [
          "Gah! How do you keep tearing straight through our barricades?!",
          "Sound the whistle! That Institute troublemaker is storming the pillars!",
        ],
        defeatLines: [
          "Heh! Stay down on the mossy floor where rookies belong!",
          "Nobody messes with a Stray Crown sky operation!",
        ],
        postDefeatLines: [
          "Go ahead then! Our second scout and both Lieutenants will wipe your squad out across the span!",
          "Captain Rook's plan is already rolling toward Cindersteppe Basin anyway.",
        ],
      };

    case "tr_r3_grunt3b":
      return {
        introLines: [
          "You got past the first bridge guard? Bad move, kid!",
          "Bram and Trix evolved their entire crew for this mission, and I am softening your squad up right now!",
        ],
        victoryLines: [
          "No way! My whole canopy patrol wiped out in minutes!",
          "Lieutenants Bram and Trix, the Institute challenger broke through!",
        ],
        defeatLines: [
          "Haha! Stopped cold on the high walkway!",
          "Climb back down to camp and stay out of Stray Crown business!",
        ],
        postDefeatLines: [
          "Bram and Trix are waiting right past me with Barklynx, Sapfang, Sporemaw, and Glaivewing.",
          "Hope you brought your strongest team, because they are furious.",
        ],
      };

    case "tr_r3_bram_trix3":
      return {
        introLines: [
          `Trix: Look who crawled up the redwoods, Bram! Our favorite Institute nuisance, ${player}!`,
          "Bram: Hahaha, perfect timing! We trained non stop after Driftglass Coast, and every Wildling on our belt evolved!",
          "Trix: Captain Rook needs these Canopy Lantern cores to crack open Cindersteppe Basin. We are NOT losing to you a third time. Attack!",
        ],
        victoryLines: [
          "Bram: What?! Even our evolved squad could not stop this kid?!",
          "Trix: Enough! Drop the siphon gear and fall back to Cindersteppe Basin, Bram! Now!",
          `Trix: Enjoy your glowing redwoods while you can, ${player}. Captain Rook himself is waiting in the mesas ahead, and he shows zero mercy!`,
        ],
        defeatLines: [
          "Bram: Booooom! Payback tastes awesome, rookie!",
          "Trix: That is what happens when you step to evolved Stray Crown power! Regroup and try again if you dare!",
        ],
        postDefeatLines: [
          "Bram: Keep your shiny pillars! You only got lucky up here!",
          "Trix: Quiet, Bram. Move on to the Treetop Ring, explorer. We will settle the final score in Cindersteppe Basin.",
        ],
      };

    case "tr_r3_rival3":
      return {
        introLines: [
          `Hold everything in Firefly Hollow, ${player}! Heard you sent Bram and Trix running again!`,
          "Do not think that makes you the top explorer out of Beacon Town. I hunted the deepest hollows, evolved my strongest partners, and tuned every move!",
          "Right here under the fireflies, let us see who really deserves to step into the Treetop Ring first!",
        ],
        victoryLines: [
          "Argh! Again?! You read every switch and countered every surge!",
          `Alright, ${player}, I will say it out loud. You are a monster of a trainer. Go take down Warden Kael, because I am training twice as hard for Cindersteppe Basin!`,
        ],
        defeatLines: [
          "Hah! Yes! Took the lead right back under the fireflies!",
          "Heal up your squad and come find me when you can keep pace with an evolved crew!",
        ],
        postDefeatLines: [
          "Bridge Ranger Vance guards the final bridge up to the Treetop Ring just northeast of here.",
          "Do not lose to Warden Kael after beating me, alright? Make Beacon Town proud!",
        ],
      };

    case "tr_r3_vance":
      return {
        introLines: [
          "Word already reached my bridge that you rescued the Lantern Pillars from the Stray Crown!",
          "Still, only true high canopy tamers cross onto the Treetop Ring. Prove your nerve against my squad!",
        ],
        victoryLines: [
          `Sharp, decisive, and totally unshaken, ${player}! The high bridge is open!`,
          "Inside the Treetop Ring, defeat Acrobat Wren, Scout Alder, and Lantern Keeper Moss to earn Warden Kael's trial!",
        ],
        defeatLines: [
          "The high wind knocked your squad off balance!",
          "Train among the glowing hollows below and challenge my bridge again!",
        ],
        postDefeatLines: [
          "All three Treetop Apprentices must fall before Warden Kael accepts your challenge.",
          "Keep tonics handy. The air up on the Treetop Ring gets fierce!",
        ],
      };

    case "tr_r3_wren":
      return {
        introLines: [
          "Welcome to the highest boughs in Whispering Canopy! I am Acrobat Wren of the Treetop Ring!",
          "Up here, lightning reflexes rule the sky. Try keeping up with my high wire squad!",
        ],
        victoryLines: [
          "Incredible reflexes! You answered every swoop without missing a beat!",
          "Two more Treetop Apprentices stand between you and Warden Kael. Keep soaring!",
        ],
        defeatLines: [
          "Outpaced on the high wire! Speed wins battles up in the clouds.",
          "Catch your breath and come back faster!",
        ],
        postDefeatLines: [
          "Watch out for Scout Alder's rock hard defense and Lantern Keeper Moss's ghostly ambushes!",
          "Warden Kael watches every match from the heart of the ring.",
        ],
      };

    case "tr_r3_alder":
      return {
        introLines: [
          "I am Scout Alder. These ancient redwood crowns have stood for a thousand storms.",
          "Let us see whether your Wildlings can crack the full resilience of the canopy!",
        ],
        victoryLines: [
          "Clean breakthrough! Your tactics tore right past my strongest defense!",
          "Warden Kael will enjoy testing a challenger with that much poise.",
        ],
        defeatLines: [
          "Deep roots never bend to a gust!",
          "Patch up your squad and test my guard again whenever you are ready.",
        ],
        postDefeatLines: [
          "Sanctum tip: Warden Kael's ace Fernwhisk blends Grass and Psychic power. Bug and Dark moves hit it hard!",
          "Finish every apprentice duel inside the ring to unlock Kael's challenge.",
        ],
      };

    case "tr_r3_moss":
      return {
        introLines: [
          "Soft lantern light hides the sharpest shadows of Firefly Hollow. I am Lantern Keeper Moss.",
          "Face my spirit and spore squad, and show me your resolve does not flicker!",
        ],
        victoryLines: [
          "Steady as a lighthouse flame! You cut straight through every shadow I summoned!",
          "The path to Warden Kael stands wide open. Step forward and shine!",
        ],
        defeatLines: [
          "The twilight mist claimed that match!",
          "Rest beneath the lanterns and step back into the ring with fresh fire.",
        ],
        postDefeatLines: [
          "Warden Kael commands five fierce canopy partners with zero hesitation.",
          "Bring answers for Flying, Electric, Ghost, Dark, and Psychic types!",
        ],
      };

    case "tr_r3_kael":
      return {
        introLines: [
          `Welcome to the Treetop Ring, ${player}. I am Warden Kael, guardian of Whispering Canopy.`,
          "You drove the Stray Crown off our Lantern Pillars and bested all three of my Treetop Apprentices with true composure.",
          "Now let the ancient redwoods witness a five strong canopy battle at full height. Show me your light!",
        ],
        victoryLines: [
          `Magnificent, ${player}! Every lantern in the Treetop Ring blazes brighter for that clash!`,
          "You have earned the Lantern Badge and the Cinder Way Key! Beyond our northern boughs lies the Cindersteppe Way Arch, leading toward the glowing mesas ahead.",
          "Carry that Lantern Badge back to Beacon Town's Grand Compass ring too. My builders will raise a tall Lantern Watchtower in your honor!",
        ],
        defeatLines: [
          "A bold climb, challenger! Few tamers push my canopy squad that close.",
          "Rest at Fernhollow Camp, sharpen your counters in Firefly Hollow, and ascend my ring again!",
        ],
        postDefeatLines: [
          "Three Frontier Badges shine on your coat now, and Whispering Canopy stands safe beneath the lanterns.",
          "Carry your light back to Beacon Town's Grand Compass and prepare for Cindersteppe Basin!",
        ],
      };

    default:
      return null;
  }
}

export const STORY_DISCOVERY_BEATS: StoryDiscoveryBeat[] = [
  {
    id: "beat_r1_birchlight_arrival",
    flagId: "story_beat_birchlight_arrival",
    zoneId: "r1_sunmeadow",
    trigger: {
      kind: "area",
      areaLabel: "Birchlight Meadow",
      requiresStarter: true,
    },
    build: (state) => {
      const player = getPlayerName(state);
      return {
        speaker: "Professor Ares",
        role: "Field Check In",
        portraitId: "prof_ares",
        lines: [
          `You are out in uncharted Sunmeadow Valley now, ${player}! We really need your help exploring every trail beyond the wall.`,
          "Watch for supply chests hidden behind trees and boulders, and remember that campfires heal your squad's HP only. Buy extra Capture Orbs from Pippa or earn them on the trail.",
          "Push south past Scout Milo, cross Pebblebrook Bridge, and map whatever landmarks or ancient ruins wait deeper in the hills!",
        ],
      };
    },
  },
  {
    id: "beat_r1_grand_arch_mystery",
    flagId: "story_beat_grand_arch_mystery",
    zoneId: "r1_sunmeadow",
    trigger: {
      kind: "near",
      x: 0,
      z: -64,
      radius: 12,
      requiresStarter: true,
    },
    build: (state) => {
      const badgeCount = state.badges.length;
      const statusLine =
        badgeCount > 0
          ? `Look! ${badgeCount} of the five ancient runes on the Grand Arch already shimmer in answer to your Badges!`
          : "Five unlit star sockets curve around the ancient stone ring, silent and completely mysterious.";
      const closingLine =
        badgeCount > 0
          ? "Professor Ares suspects that when all five sockets shine together, this towering arch will open a road straight into the clouds!"
          : "Professor Ares has been studying these markings for months, hoping explorers out in the valley will uncover whatever ancient power wakes them up!";
      return {
        speaker: "Grand Arch",
        role: "Ancient Monument",
        lines: [
          "A deep golden hum vibrates through the towering stone arch at the north edge of Beacon Town.",
          statusLine,
          closingLine,
        ],
      };
    },
  },
  {
    id: "beat_r1_pebble_pond",
    flagId: "story_beat_pebble_pond",
    zoneId: "r1_sunmeadow",
    trigger: {
      kind: "near",
      x: -56,
      z: 36,
      radius: 24,
      requiresStarter: true,
    },
    build: () => ({
      speaker: "Field Atlas Note",
      role: "Pebble Pond Discovery",
      lines: [
        "Sunlight glints across the clear blue ripples of Pebble Pond, tucked in western Birchlight Meadow!",
        "Wild Water Wildlings prowl along these grassy banks, and old mossy logs nearby often hide lost explorer gear.",
      ],
    }),
  },
  {
    id: "beat_r1_pebblebrook_bridge",
    flagId: "story_beat_pebblebrook_bridge",
    zoneId: "r1_sunmeadow",
    trigger: {
      kind: "near",
      x: 62,
      z: 142,
      radius: 26,
      requiresStarter: true,
    },
    build: (state) => {
      const rival = getRivalTokens(state.gender);
      return {
        speaker: "Field Atlas Note",
        role: "Pebblebrook Crossing",
        lines: [
          "Clear mountain water rushes beneath the sturdy stone arches of Pebblebrook Bridge!",
          `Fresh bootprints race straight across the planks. Looks like ${rival.name} charged ahead toward the eastern hills!`,
        ],
      };
    },
  },
  {
    id: "beat_r1_old_windmill",
    flagId: "story_beat_old_windmill",
    zoneId: "r1_sunmeadow",
    trigger: {
      kind: "near",
      x: 168,
      z: 96,
      radius: 36,
      requiresStarter: true,
    },
    build: (state) => {
      if (hasFlag(state, "r1_mill_cleared")) {
        return {
          speaker: "Field Atlas Note",
          role: "Old Windmill Hill",
          lines: [
            "The giant wooden sails of Old Miller Hale's windmill spin strong in the valley wind once more!",
            "With the Stray Crown driven out, the uphill trail north to Sunstone Ridge stands wide open.",
          ],
        };
      }
      return {
        speaker: "Field Atlas Note",
        role: "Old Windmill Hill",
        lines: [
          "The tall wooden windmill on the hill has stopped spinning completely, and loud voices echo from the mill yard!",
          "Those flashes of purple bandana can only mean one thing: the Stray Crown is meddling with Old Miller Hale's mill!",
        ],
      };
    },
  },
  {
    id: "beat_r1_sunstone_ridge",
    flagId: "story_beat_sunstone_ridge",
    zoneId: "r1_sunmeadow",
    trigger: {
      kind: "near",
      x: 142,
      z: 42,
      radius: 28,
      requiresStarter: true,
    },
    build: () => ({
      speaker: "Field Atlas Note",
      role: "Sunstone Ridge",
      lines: [
        "Whoa, look at that golden view from Sunstone Ridge! Wildflowers sway in the breeze above the whole valley.",
        "Keep an eye out for glowing Sunberries for Camp Cook Bramwell. Strange ancient stone pillars rise further north along the high ridge!",
      ],
    }),
  },
  {
    id: "beat_r1_moss_courtyard",
    flagId: "story_beat_moss_courtyard",
    zoneId: "r1_sunmeadow",
    trigger: {
      kind: "near",
      x: 172,
      z: -62,
      radius: 26,
      requiresStarter: true,
    },
    build: () => ({
      speaker: "Warden Rowan",
      role: "The Moss Courtyard",
      portraitId: "warden_rowan",
      lines: [
        "Halt, young explorer! Few outsiders have ever climbed this high to discover the Moss Courtyard, Sunmeadow's hidden Sanctum.",
        "I am Warden Rowan, keeper of these ancient stones. Step onto both glowing mossy rune plates beside my apprentices to awaken the path to my central dais!",
      ],
    }),
  },
  {
    id: "beat_r1_coastline_arch",
    flagId: "story_beat_coastline_arch",
    zoneId: "r1_sunmeadow",
    trigger: {
      kind: "near",
      x: 206,
      z: -68,
      radius: 18,
      requiresStarter: true,
    },
    build: (state) => {
      if (hasBadge(state, "badge_sunleaf")) {
        return {
          speaker: "Coastline Way Arch",
          role: "Ancient Way Arch",
          lines: [
            "Your Tideglass Way Key chimes softly, and bright turquoise runes ripple up the mossy stone pillars!",
            "The silver Veil parts ahead, filling the air with salty ocean breeze. Step through to Driftglass Coast!",
          ],
        };
      }
      const foundSanctumR1 =
        hasFlag(state, "flag_found_sanctum_r1") ||
        hasFlag(state, "story_beat_moss_courtyard");
      return {
        speaker: "Coastline Way Arch",
        role: "Ancient Way Arch",
        lines: [
          "A towering mossy stone arch stands right at the edge of the shimmering silver Veil, smelling faintly of ocean spray.",
          foundSanctumR1
            ? "Its turquoise runes stay quiet for now. Earn the Sunleaf Badge and Tideglass Way Key from Warden Rowan to wake it up!"
            : "Its turquoise runes stay quiet for now, sealed tight against the mist. Something hidden in these high ridge ruins must hold the key to waking it up!",
        ],
      };
    },
  },
  {
    id: "beat_r1_briarstag_awakens",
    flagId: "story_beat_briarstag_awakens",
    zoneId: "r1_sunmeadow",
    trigger: {
      kind: "milestone",
      requiresBadge: "badge_sunleaf",
      minDiscovered: 8,
    },
    build: (state) => {
      const player = getPlayerName(state);
      return {
        speaker: "Professor Ares",
        role: "Frontier Signal",
        portraitId: "prof_ares",
        lines: [
          `Big signal, ${player}! With your Sunleaf Badge gleaming and eight unique Wildlings in your Field Atlas, the ancient ridge ruins just lit up with starlight!`,
          "Old frontier legends say the rare woodland guardian Briarstag only reveals itself once to explorers who truly master Sunmeadow Valley.",
          "Keep your eyes sharp near the sunlit glade shrine on the northern ridge. You might spot glowing starlight antlers!",
        ],
      };
    },
  },
  {
    id: "beat_r2_coast_arrival",
    flagId: "story_beat_coast_arrival",
    zoneId: "r2_driftglass",
    trigger: {
      kind: "near",
      x: -134,
      z: 10,
      radius: 24,
      requiresStarter: true,
    },
    build: (state) => {
      const player = getPlayerName(state);
      return {
        speaker: "Professor Ares",
        role: "Coastal Discovery",
        portraitId: "prof_ares",
        lines: [
          `Whoa, you made it through to Driftglass Coast, ${player}! Turquoise tidepools, white sea stacks, and a weathered boardwalk right ahead!`,
          "Nobody from the Institute has set foot on these sands in a hundred years. Talk to the locals along the shore and uncover what secrets or guardians wait along this coast!",
        ],
      };
    },
  },
  {
    id: "beat_r2_causeway",
    flagId: "story_beat_causeway",
    zoneId: "r2_driftglass",
    trigger: {
      kind: "area",
      areaLabel: "Sea Stack Causeway",
      requiresStarter: true,
    },
    build: () => ({
      speaker: "Field Atlas Note",
      role: "Sea Stack Causeway",
      lines: [
        "Wooden bridges and natural stone arches link the tall sea stacks high above the sparkling surf!",
        "Look out across the waves: Smuggler's Tidecave hides to the south, and the Leaning Lighthouse tilts proudly to the north!",
      ],
    }),
  },
  {
    id: "beat_r2_tidecave",
    flagId: "story_beat_tidecave",
    zoneId: "r2_driftglass",
    trigger: {
      kind: "area",
      areaLabel: "Smuggler's Tidecave",
      requiresStarter: true,
    },
    build: (state) => {
      if (hasFlag(state, "r2_prism_recovered")) {
        return {
          speaker: "Field Atlas Note",
          role: "Smuggler's Tidecave",
          lines: [
            "The tidecave echoes peacefully now that Lieutenant Trix and her Stray Crown crew sailed off in a hurry!",
            "Time to head north to the Leaning Lighthouse and face Captain Mara!",
          ],
        };
      }
      return {
        speaker: "Field Atlas Note",
        role: "Smuggler's Tidecave",
        lines: [
          "Cool sea mist drifts from the echoing cavern, lit by a bright stolen glow deep inside!",
          "That must be Captain Mara's missing Lighthouse Prism. Watch out for Stray Crown sailors guarding their rogue skiff!",
        ],
      };
    },
  },
  {
    id: "beat_r2_leaning_lighthouse",
    flagId: "story_beat_leaning_lighthouse",
    zoneId: "r2_driftglass",
    trigger: {
      kind: "area",
      areaLabel: "The Leaning Lighthouse",
      requiresStarter: true,
    },
    build: () => ({
      speaker: "Captain Mara",
      role: "The Leaning Lighthouse",
      portraitId: "warden_mara",
      lines: [
        "Ahoy down there! Welcome to the Leaning Lighthouse, the crookedest Sanctum on the seven seas!",
        "Align both crystal mirror pedestals around the plaza to spin up my beacon, then come test your sea legs on my deck!",
      ],
    }),
  },
  {
    id: "beat_r3_canopy_arrival",
    flagId: "story_beat_canopy_arrival",
    zoneId: "r3_canopy",
    trigger: {
      kind: "near",
      x: -88,
      z: 76,
      radius: 24,
      requiresStarter: true,
    },
    build: (state) => {
      const player = getPlayerName(state);
      return {
        speaker: "Professor Ares",
        role: "Canopy Expedition",
        portraitId: "prof_ares",
        lines: [
          `Whoa, look up, ${player}! Those towering redwoods disappear straight into golden mist! Welcome to Whispering Canopy!`,
          "Mossroot Floor and Fernhollow Camp sit right ahead. Talk to Keeper Soren and Sketcher Pip, chart the new Ghost, Poison, and Psychic Wildlings, and watch for Stray Crown tracks in the boughs!",
        ],
      };
    },
  },
  {
    id: "beat_r3_lantern_boughs",
    flagId: "story_beat_lantern_boughs",
    zoneId: "r3_canopy",
    trigger: {
      kind: "area",
      areaLabel: "Lantern Boughs",
      requiresStarter: true,
    },
    build: (state) => {
      if (hasFlag(state, "r3_pillars_cleared")) {
        return {
          speaker: "Field Atlas Note",
          role: "Lantern Boughs",
          lines: [
            "Warm golden lanterns sway peacefully along the towering redwood boughs once again!",
            "With Bram and Trix driven off the Lantern Pillars, the high bridges toward Firefly Hollow stand open.",
          ],
        };
      }
      return {
        speaker: "Field Atlas Note",
        role: "Lantern Boughs",
        lines: [
          "Swaying rope bridges weave through gigantic redwood limbs hung with glowing amber lanterns!",
          "Wait! Flickering sparks shoot off the central Lantern Pillars ahead. Stray Crown scouts in purple scarves are siphoning their power!",
        ],
      };
    },
  },
  {
    id: "beat_r3_firefly_hollow",
    flagId: "story_beat_firefly_hollow",
    zoneId: "r3_canopy",
    trigger: {
      kind: "area",
      areaLabel: "Firefly Hollow",
      requiresStarter: true,
    },
    build: () => ({
      speaker: "Field Atlas Note",
      role: "Firefly Hollow",
      lines: [
        "Thousands of golden fireflies swirl through the misty glade of Firefly Hollow, lighting up rare Barklynx, Hollowoot, and Fernwhisk!",
        "Far above the hollow floor, the glowing rope span rises straight toward the Treetop Ring!",
      ],
    }),
  },
];

export function findNextStoryDiscoveryBeat(ctx: {
  state: MonsterSaveState;
  zoneId: PlayableZoneId;
  x: number;
  z: number;
  areaLabel: string;
}): { beat: StoryDiscoveryBeat; payload: StoryDialoguePayload } | null {
  const normalizedArea = ctx.areaLabel.trim().toLowerCase();

  for (const beat of STORY_DISCOVERY_BEATS) {
    if (beat.zoneId !== ctx.zoneId) continue;
    if (ctx.state.storyFlags.includes(beat.flagId)) continue;

    const { trigger } = beat;
    let matched = false;

    if (trigger.kind === "area") {
      if (trigger.requiresStarter && !ctx.state.starterChosen) continue;
      matched = normalizedArea === trigger.areaLabel.trim().toLowerCase();
    } else if (trigger.kind === "near") {
      if (trigger.requiresStarter && !ctx.state.starterChosen) continue;
      const dist = Math.hypot(ctx.x - trigger.x, ctx.z - trigger.z);
      matched = dist <= trigger.radius;
    } else if (trigger.kind === "milestone") {
      if (!ctx.state.starterChosen) continue;
      const flagOk = !trigger.requiresFlag || ctx.state.storyFlags.includes(trigger.requiresFlag);
      const badgeOk = !trigger.requiresBadge || ctx.state.badges.includes(trigger.requiresBadge);
      const discoveredOk =
        typeof trigger.minDiscovered !== "number" ||
        ctx.state.discoveredSpecies.length >= trigger.minDiscovered;
      matched = flagOk && badgeOk && discoveredOk;
    }

    if (matched) {
      return {
        beat,
        payload: beat.build(ctx.state),
      };
    }
  }

  return null;
}

export function getMilestoneDialogue(
  milestoneId: StoryMilestoneId,
  state: MonsterSaveState,
): StoryDialoguePayload {
  const player = getPlayerName(state);
  const rival = getRivalTokens(state.gender);

  switch (milestoneId) {
    case "first_catch":
      return {
        speaker: "Professor Ares",
        role: "Field Atlas Update",
        portraitId: "prof_ares",
        lines: [
          `Clean catch, ${player}! You just logged a brand new Wildling into your Field Atlas!`,
          "Any Wildling not riding on your active squad stays ready in reserve at Beacon Town's Meadow Pasture.",
          "Keep hunting the tall grass and building a balanced squad of different elements!",
        ],
      };

    case "mill_cleared":
      return {
        speaker: "Professor Ares",
        role: "Frontier Report",
        portraitId: "prof_ares",
        lines: [
          `You recovered the Sunstone Key and sent Bram and Trix running, ${player}!`,
          "Stop by Old Miller Hale to see the windmill sails spinning again, then climb Sunstone Ridge to explore whatever ancient ruins wait in the high northern hills.",
          "If Captain Rook's Stray Crown is hunting relics across the Wildreach, we need to map these cliffs before they do!",
        ],
      };

    case "sunleaf_badge":
      return {
        speaker: "Warden Rowan",
        role: "Sunmeadow Sanctum Warden",
        portraitId: "warden_rowan",
        lines: [
          `Congratulations, ${player}! You have proven your team and earned both the Sunleaf Badge and the Tideglass Way Key!`,
          "Carry that Sunleaf Badge back to Beacon Town and set it into the Grand Compass ring in the center of the plaza. That ancient stone circle needs a Warden's badge to wake its first crystal!",
          "Once you light the Sunleaf crystal on the Grand Compass, the Coastline Way Arch east of here will wake up and open the road to Driftglass Coast!",
        ],
      };

    case "way_arch_unlocked":
      return {
        speaker: "Professor Ares",
        role: "Lead Field Researcher",
        portraitId: "prof_ares",
        lines: [
          "The Tideglass Way Key resonates with the ancient stone! Turquoise starlight swirls through the entire arch!",
          `Whoa, look at that glow, ${player}! The silver Veil just pulled all the way back from an entire uncharted coastline!`,
          `Step straight through whenever you are ready. Explore Driftglass Coast, beat ${rival.name} to whatever ancient guardian or secret waits by the sea, and report back what you find!`,
        ],
      };

    case "prism_recovered":
      return {
        speaker: "Ferryman Old Sal",
        role: "Saltpray Post",
        portraitId: "old_sal",
        lines: [
          `Huzzah, ${player}! You rescued the Lighthouse Prism right out of Smuggler's Tidecave!`,
          "Lieutenant Trix and Bram scrambled onto their skiff and bolted north toward Whispering Canopy!",
          "Head up to Lookout Nadia at Lighthouse Point and bring that beam back to Captain Mara!",
        ],
      };

    case "tidecrest_badge":
      return {
        speaker: "Captain Mara",
        role: "Driftglass Sanctum Warden",
        portraitId: "warden_mara",
        lines: [
          `Three cheers for ${player}! The Tidecrest Badge and the Canopy Way Key are officially yours!`,
          "Head back to Beacon Town and lock that Tidecrest Badge into the Grand Compass ring! Wait until Professor Ares and the whole town see a second frontier crystal blaze to life!",
          "As soon as the tide crystal wakes in the plaza, my crew will bring fresh coastal timber through the Way Arch to raise Beacon Town's new Ferry Pier in your honor!",
        ],
      };

    case "lantern_badge":
      return {
        speaker: "Warden Kael",
        role: "Canopy Sanctum Warden",
        portraitId: "warden_kael",
        lines: [
          `Well fought atop the redwoods, ${player}! The Lantern Badge and the Cinder Way Key belong to you!`,
          "Carry that golden Lantern Badge back to Beacon Town and lock it into the Grand Compass ring! Three ancient crystals blazing together will echo across the entire frontier!",
          "My canopy carpenters are already sending gilded redwood beams back to Beacon Town to raise a grand Lantern Watchtower in your name!",
        ],
      };
  }
}

export function getCompassActivationDialogue(
  badgeId: "badge_sunleaf" | "badge_tidecrest" | "badge_lantern",
  state: MonsterSaveState,
): StoryDialoguePayload {
  const player = getPlayerName(state);
  const rival = getRivalTokens(state.gender);
  if (badgeId === "badge_sunleaf") {
    return {
      speaker: "Professor Ares",
      role: "Lead Field Researcher",
      portraitId: "prof_ares",
      lines: [
        `Whoa, ${player}! Look at the Grand Compass! The emerald Sunleaf crystal just shot a beam straight into the sky!`,
        "So THAT is what those ancient stone sockets were built for! The whole town felt that pulse, and Pippa already strung up garlands and rolled out a brand new Craft Bench in the plaza to celebrate!",
        `Even better, my Field Atlas is picking up a huge surge from the Coastline Way Arch out past the Moss Courtyard. Your Tideglass Way Key is awake now! Head through the Way Arch to explore Driftglass Coast before ${rival.name} gets too far ahead!`,
      ],
    };
  }
  if (badgeId === "badge_lantern") {
    return {
      speaker: "Professor Ares",
      role: "Lead Field Researcher",
      portraitId: "prof_ares",
      lines: [
        `Unbelievable, ${player}! Three Grand Compass crystals blazing in harmony! That golden Lantern beam lit up the whole valley sky!`,
        "Warden Kael's canopy crew kept their promise too. Look at Beacon Town's brand new Lantern Watchtower gleaming beside Survey Hall!",
        `Your Cinder Way Key is already resonating toward the Cindersteppe Way Arch beyond the Treetop Ring. With ${rival.name} and Captain Rook both racing for the mesas, the frontier has never seen an explorer like you!`,
      ],
    };
  }
  return {
    speaker: "Professor Ares",
    role: "Lead Field Researcher",
    portraitId: "prof_ares",
    lines: [
      `Incredible work, ${player}! A second starlight crystal just blazed turquoise right out of the Grand Compass ring!`,
      "Captain Mara kept her word too. Her sailors hauled coastal timber straight into Beacon Town and built a brand new Ferry Pier by the plaza!",
      "Your Canopy Way Key is humming toward the giant redwoods beyond the northern arch. You have already pushed back the Veil farther than any explorer in Beacon Town history!",
    ],
  };
}
