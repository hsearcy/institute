import {
  MONSTER_SPECIES,
  type MonsterSaveState,
  type MonsterSpeciesId,
} from "./monsters";
import {
  DAILY_VILLAGER_QUESTS,
  WILDREACH_QUESTS,
  WORLD_COLLECTIBLES,
  getNpcTurnInInfo,
  isCompassBadgeActivated,
  resolveRivalName,
  type DailyVillagerQuestDef,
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
  | "gorge_cleared"
  | "emberstone_badge"
  | "ice_camp_cleared"
  | "starfrost_badge"
  | "starfall_crown"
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

export function formatQuestRewardSummary(reward: {
  rewardCoins?: number;
  rewardOrbs?: number;
  rewardBerries?: number;
  rewardTonics?: number;
}): string {
  const parts: string[] = [];
  if ((reward.rewardCoins ?? 0) > 0) {
    parts.push(`${reward.rewardCoins} ${reward.rewardCoins === 1 ? "Coin" : "Coins"}`);
  }
  if ((reward.rewardOrbs ?? 0) > 0) {
    parts.push(`${reward.rewardOrbs} Capture ${reward.rewardOrbs === 1 ? "Orb" : "Orbs"}`);
  }
  if ((reward.rewardBerries ?? 0) > 0) {
    parts.push(`${reward.rewardBerries} XP ${reward.rewardBerries === 1 ? "Berry" : "Berries"}`);
  }
  if ((reward.rewardTonics ?? 0) > 0) {
    parts.push(`${reward.rewardTonics} Meadow ${reward.rewardTonics === 1 ? "Tonic" : "Tonics"}`);
  }
  if (parts.length === 0) return "a field bonus";
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")}, and ${parts[parts.length - 1]}`;
}

export function getArrivalIntroDialogue(state: MonsterSaveState): StoryDialoguePayload {
  const player = getPlayerName(state);
  return {
    speaker: "The Wildreach",
    role: "Frontier Chronicle",
    lines: [
      "Generations ago, a vast wild frontier called the Wildreach glowed with ancient stone arches, all tied to a single giant compass ring at the heart of the land.",
      "Then came the Starfall. The ring cracked, its arches went dark, and a wall of silver mist called the Veil sealed the outer regions away.",
      "Now, without a single warning, the Veil is peeling back from the southern hills. Wildlings are prowling the tall grass again, and the Frontier Institute has planted Beacon Town right on the border of the unknown.",
      `This morning is your first day as a Junior Explorer, ${player}. Head up to Survey Hall to meet Professor Ares. Almost every map on her desk is still blank, and she really needs your help exploring!`,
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
        `There you are, ${player}! Welcome to Beacon Town, the wildest little research camp on the map.`,
        "Years ago, the Starfall shattered the ancient stone ring out in the plaza, and a silver mist called the Veil locked the outer valleys away for generations.",
        "Last week, the Veil suddenly pulled back from the southern hills beyond our gate. Our maps out there are completely blank. Nobody even knows half the Wildlings roaming that grass, or what old ruins are waking up.",
        "We really need your help exploring! See that huge carved ring in the plaza? We call it the Grand Compass, and I have a hunch whatever lies past the mist is tied straight to it.",
        "Take this Field Atlas. Every new Wildling you spot and every weird landmark you find goes straight onto these pages.",
        "You can't hike past the south wall alone, though. So let's start with the best part: pick your first partner Wildling!",
      ],
    };
  }

  const resolvedName =
    partnerName?.trim() ||
    (speciesId ? MONSTER_SPECIES[speciesId].name : "your new partner");

  let bondLine = `${resolvedName}! Oh, nice pick. Look how locked in your new partner already is.`;
  if (speciesId === "emberfox") {
    bondLine = `${resolvedName}! Look at that ember tail flaring up already. Quick on its paws, bold as brass, and clearly itching for its first scrap in the tall grass.`;
  } else if (speciesId === "twigkin") {
    bondLine = `${resolvedName}! Low stance, stubborn roots, zero flinch. That partner is going to hold its ground against anything the valley throws at you.`;
  } else if (speciesId === "dewshell") {
    bondLine = `${resolvedName}! Cool under pressure and built like a little fortress. River crossings and coastal storms aren't going to bother that one for a second.`;
  }

  return {
    speaker: "Professor Ares",
    role: "Lead Field Researcher",
    portraitId: "prof_ares",
    lines: [
      bondLine,
      "Quick field briefing before you head out. Sneak up on roaming Wildlings in the tall grass to strike first, wear them down in battle, and catch them with a Capture Orb.",
      "Once a battle locks in, sharp thinking powers every move your Wildling throws. Trust your head and trust your team.",
      "Head south through the Beacon Town gate into Sunmeadow Valley whenever you're ready. Chart the trails, catch uncharted Wildlings, and come tell me whatever weird things you find out there.",
      `Oh, one heads up. Another rookie named ${rival.name} grabbed a partner five minutes ago and sprinted off bragging that ${rival.subj} would map the whole valley before lunch. Please don't let ${rival.obj} beat you to the good discoveries.`,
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
  let bondLine = `${resolvedName}! Great pick. Look how ready your partner already is.`;
  if (speciesId === "emberfox") {
    bondLine = `${resolvedName}! Look at that ember tail sparking already. Fast, fiery, and impatient to hit the trail.`;
  } else if (speciesId === "twigkin") {
    bondLine = `${resolvedName}! Steady stance and stubborn roots. That partner is going to stand tall out there.`;
  } else if (speciesId === "dewshell") {
    bondLine = `${resolvedName}! Calm under pressure and armored like a tiny boulder. Ready for any river crossing.`;
  }

  return {
    speaker: "Professor Ares",
    role: "Lead Field Researcher",
    portraitId: "prof_ares",
    lines: [
      bondLine,
      `Before I unlock the South Gate, let's tune your Field Comms together, ${player}.`,
      "We'll run a quick Field Check with a handful of trail puzzles so your Field Atlas matches what you already know.",
      "Zero pressure here. Answer the ones you recognize, and tap I don't know anytime something looks brand new so I know right where we should start!",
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

  let calibrationLine = `Field Comms locked in, ${player}! You're starting out as a ${rankTitle}.`;
  if (placedRung === 0) {
    calibrationLine = `Field Comms locked in, ${player}! You're starting out as a ${rankTitle}, with bright visual counting, patterns, and shape trails ready to explore.`;
  } else if (placedRung <= 2) {
    calibrationLine = `Nice work, ${player}! Your Field Comms tuned right in as a ${rankTitle}. Your Field Atlas is set up for ${sample || "number bonds, tens and ones, and trail sums"}.`;
  } else if (placedRung <= 4) {
    calibrationLine = `Sharp instincts, ${player}! You calibrated right in as a ${rankTitle}. I checked off the early basics and opened trails like ${sample || "two digit math, clocks, and times tables"}.`;
  } else {
    calibrationLine = `Whoa, serious field work, ${player}! You calibrated as a ${rankTitle}. I cleared the foundational trails and opened advanced paths like ${sample || "multi digit math, fractions, decimals, and geometry"}!`;
  }

  return {
    speaker: "Professor Ares",
    role: "Lead Field Researcher",
    portraitId: "prof_ares",
    lines: [
      calibrationLine,
      "Quick refresher before you roll out: stalk roaming Wildlings in the tall grass to strike first, wear them down in battle, and catch them with a Capture Orb.",
      "Head south through the Beacon Town gate into Sunmeadow Valley whenever you're set. Catch uncharted Wildlings, map every landmark, and tell me whatever you uncover beyond the hills.",
      `One warning before you go. Another rookie named ${rival.name} grabbed a partner five minutes ago and took off bragging that ${rival.subj} would chart the whole valley first. Don't let ${rival.obj} hog all the glory.`,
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
      `Whoa, easy there, ${player}! Don't wander past the south gate without a partner.`,
      "The Wildlings out in Sunmeadow Valley aren't town pets. They're wild, territorial, and they'll jump you on sight.",
      "Come back up to Survey Hall first and pick a partner Wildling. Then the valley is all yours!",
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

  let sizeUpLine = `Heh, so you went with ${speciesName}? Cute choice, for a rookie.`;
  if (speciesId === "emberfox") {
    sizeUpLine = `Heh, so you went with ${speciesName}? Lots of spark, sure. Let's see if it can actually take a hit when we clash.`;
  } else if (speciesId === "twigkin") {
    sizeUpLine = `Heh, so you went with ${speciesName}? Hope those leafy little elbows hold up once real battles start.`;
  } else if (speciesId === "dewshell") {
    sizeUpLine = `Heh, so you went with ${speciesName}? Ducking inside a water shell isn't going to save you when my team comes knocking.`;
  }

  return {
    speaker: rival.name,
    role: "Rival Explorer",
    portraitId: rival.portraitId,
    lines: [
      `Well, look who finally wandered down from Survey Hall. Took your sweet time, ${player}.`,
      sizeUpLine,
      "I already picked my partner and loaded my belt. While you're still figuring out which way a Capture Orb opens, I'm heading deep into Sunmeadow Valley to catch stronger Wildlings and find whatever big secret is hiding past the old ruins first.",
      `Try keeping up if you think you've got what it takes, ${player}. Eat my dust!`,
    ],
  };
}

export function getFirstHuntTutorialDialogue(
  state: MonsterSaveState,
  stage: "lead_out" | "caught",
  touch = false,
): StoryDialoguePayload {
  const player = getPlayerName(state);
  const rival = getRivalTokens(state.gender);

  if (stage === "lead_out") {
    return {
      speaker: "Professor Ares",
      role: "Lead Field Researcher",
      portraitId: "prof_ares",
      lines: [
        `Alright, ${player}, welcome to the edge of Sunmeadow Valley. Breathe it in, then keep your eyes on the grass right ahead.`,
        touch
          ? "See that wild Puffowl ruffling its feathers? When we get close, tap Attack to surprise it!"
          : "See that wild Puffowl ruffling its feathers out there? Lock onto it and hit [F] to launch your first ambush strike!",
        "Soften it up in battle, then toss a Capture Orb while you've got the opening. Let's see how you handle a real wild catch!",
      ],
    };
  }

  return {
    speaker: "Professor Ares",
    role: "Lead Field Researcher",
    portraitId: "prof_ares",
    lines: [
      `Boom! Clean catch, ${player}! Your very first wild Wildling is officially inked into the Field Atlas.`,
      "Quick gear tip: Capture Orbs don't grow on trees. Campfires heal your Wildlings' HP only, so grab extra Capture Orbs from Pippa's Supply Cart or earn them from quests, chests, and trainers.",
      `Now we really need your help exploring the rest of Sunmeadow Valley! Chart the trails, build a squad nobody can push around, and beat ${rival.name} to whatever mystery is hiding up in those hills.`,
    ],
  };
}

export function getQuestTurnInDialogue(
  questId: string,
  state: MonsterSaveState,
): StoryDialoguePayload {
  const player = getPlayerName(state);
  const rival = getRivalTokens(state.gender);
  const quest = WILDREACH_QUESTS.find((q) => q.id === questId);
  const giver = getNpcTurnInInfo(quest?.giverNpcId ?? "prof_ares");
  const rewardText = quest ? formatQuestRewardSummary(quest) : "your reward";
  const discoveredCount = state.discoveredSpecies.length;

  switch (questId) {
    case "q_main_old_mill":
      return {
        speaker: "Professor Ares",
        role: "Quest Complete",
        portraitId: "prof_ares",
        lines: [
          `Wait, Bram and Trix were trying to pry an ancient glowing key right out of the Old Windmill wall?! That confirms it. Captain Rook's Stray Crown is hunting relics across the whole valley.`,
          `You broke their blockade and saved Hale's mill, ${player}. Here is your field payout: ${rewardText}, straight into your pack!`,
        ],
      };

    case "q_main_sunleaf":
      return {
        speaker: "Professor Ares",
        role: "Quest Complete",
        portraitId: "prof_ares",
        lines: [
          `Wait, hold everything, ${player}! There really is an ancient Sanctum Warden out there guarding the Veil, and Warden Rowan's Sunleaf Badge wakes up the eastern Way Arch?! That changes everything we thought we knew!`,
          `Look at that Sunleaf Badge shining on your coat. ${rival.name} just marched past Survey Hall bragging, by the way, so you are officially about to ruin ${rival.poss} whole week.`,
          `You earned every bit of this frontier bounty: ${rewardText}. Take it!`,
        ],
      };

    case "q_sunstone_rubbings":
      return {
        speaker: "Professor Ares",
        role: "Quest Complete",
        portraitId: "prof_ares",
        lines: [
          `Ooh, hand those over carefully! Three intact Sunstone Shards, and look at the starlight runes still pulsing along the fractures!`,
          `These match the carvings on our Grand Compass almost line for line, ${player}. Here is your survey pay: ${rewardText}!`,
        ],
      };

    case "q_r1_frontier_beacons":
      return {
        speaker: "Professor Ares",
        role: "Quest Complete",
        portraitId: "prof_ares",
        lines: [
          `All four Ancient Survey Markers from the outer corners of Sunmeadow Valley?! Do you know how long my cartographers have stared at those blank edges of the map, ${player}?`,
          `Northwest Timberline, Birch Hollow, the Southern Bluffs, and the Eastern Cliffs are finally charted for real. You earned a full explorer's purse: ${rewardText}!`,
        ],
      };

    case "q_r1_trail_master":
      return {
        speaker: "Professor Ares",
        role: "Quest Complete",
        portraitId: "prof_ares",
        lines: [
          `Hold on, my field ledger says you beat every single trainer in Sunmeadow Valley, even the hidden scouts tucked off the main roads?!`,
          `Half the Institute is already swapping stories about your squad, ${player}. Here is your Trail Champion bonus: ${rewardText}!`,
        ],
      };

    case "q_atlas_1":
      return {
        speaker: "Professor Ares",
        role: "Quest Complete",
        portraitId: "prof_ares",
        lines: [
          `Whoa, let me see that Field Atlas! ${discoveredCount} unique Wildlings logged already, ${player}? Our blank valley pages are finally starting to look like a real encyclopedia!`,
          `Keep that momentum rolling. Here is your Atlas Check In reward: ${rewardText}!`,
        ],
      };

    case "q_atlas_2":
      return {
        speaker: "Professor Ares",
        role: "Quest Complete",
        portraitId: "prof_ares",
        lines: [
          `Ten unique Wildlings charted in your Field Atlas! Look at the detail on these entries, ${player}, right down to habitats and rare evolutions.`,
          `My research team is going to be studying your field notes all week. Here is your next Atlas grant: ${rewardText}!`,
        ],
      };

    case "q_atlas_3":
      return {
        speaker: "Professor Ares",
        role: "Quest Complete",
        portraitId: "prof_ares",
        lines: [
          `Fifteen unique Wildlings across the frontier! Honestly, ${player}, you're outpacing the entire Beacon Town survey division all by yourself.`,
          `That deserves a master researcher's payout. Put ${rewardText} straight to good use!`,
        ],
      };

    case "q_main_tidecrest":
      return {
        speaker: "Professor Ares",
        role: "Quest Complete",
        portraitId: "prof_ares",
        lines: [
          `You actually sailed into Driftglass Coast, took back the Lighthouse Prism, and beat Captain Mara on top of the Leaning Lighthouse?!`,
          `She sent a roaring letter back through the Way Arch saying you've got the steadiest nerve she's seen in twenty years, ${player}. Here is your coastal expedition bounty: ${rewardText}!`,
        ],
      };

    case "q_main_canopy":
      return {
        speaker: "Professor Ares",
        role: "Quest Complete",
        portraitId: "prof_ares",
        lines: [
          `The Lantern Badge! Warden Kael sent word straight from the Treetop Ring that your squad outlasted the entire redwood canopy, ${player}!`,
          `Three Sanctums, three Badges, and the whole frontier waking up behind you. Take this expedition bounty: ${rewardText}!`,
        ],
      };

    case "q_pippa_satchel":
      return {
        speaker: "Merchant Pippa",
        role: "Quest Complete",
        portraitId: "merchant_pippa",
        lines: [
          `My red satchel! Oh, thank goodness, ${player}! Let me peek inside... ledger dry, glass vials intact, and not a single biscuit squished!`,
          `Next time a Twigkin pops out of a bush, I'm throwing a decoy muffin and running faster. Here is what I promised you: ${rewardText}!`,
        ],
      };

    case "q_sunberries":
      return {
        speaker: "Camp Cook Bramwell",
        role: "Quest Complete",
        portraitId: "camp_cook",
        lines: [
          `Hold the ladle! Three real golden Sunberries fresh off Sunstone Ridge! Just smell that sweet warm snap, ${player}!`,
          `Tonight's Sunberry Cobbler is going to make the whole plaza float off its boots. Take these trail supplies on the house: ${rewardText}!`,
        ],
      };

    case "q_r1_northwoods_herbs":
      return {
        speaker: "Camp Cook Bramwell",
        role: "Quest Complete",
        portraitId: "camp_cook",
        lines: [
          `Wild Mint Sprigs from the Northwoods! Oh, those leaves are still crisp with mountain dew, ${player}.`,
          `Steep one sprig in campfire kettle water and a tired Wildling's ears perk right back up. Here is your kitchen reward: ${rewardText}!`,
        ],
      };

    case "q_silent_windmill":
      return {
        speaker: "Old Miller Hale",
        role: "Quest Complete",
        portraitId: "miller_hale",
        lines: [
          `Bless your boots, ${player}! You chased those purple scarf hooligans clean off my hill and brought my Sunstone Key right back where it belongs!`,
          `Hear that steady creak of the wooden sails catching the valley breeze again? Best music in Sunmeadow. Here, I put aside ${rewardText} for you!`,
        ],
      };

    case "q_main_prism":
      return {
        speaker: "Ferryman Old Sal",
        role: "Quest Complete",
        portraitId: "old_sal",
        lines: [
          `Well shiver my oars! You marched into Smuggler's Tidecave and pried Captain Mara's Lighthouse Prism right out of Lieutenant Trix's hands, ${player}!`,
          `The whole harbor heard Trix yelling as her skiff splashed out of the cove. Here is Saltpray Post's finest thank you: ${rewardText}!`,
        ],
      };

    case "q_ferryman_hat":
      return {
        speaker: "Ferryman Old Sal",
        role: "Quest Complete",
        portraitId: "old_sal",
        lines: [
          `My lucky blue cap! Not even chewed by a Scuttlet! You've got the sharp eyes of a sea hawk, ${player}.`,
          `A sailor without his cap can't tell a fair wind from a squall. Take ${rewardText} from my harbor locker, you earned it!`,
        ],
      };

    case "q_drift_bottles":
      return {
        speaker: "Ferryman Old Sal",
        role: "Quest Complete",
        portraitId: "old_sal",
        lines: [
          `Three sealed Message Bottles pulled straight off the Driftglass tide! Look at that old wax stamp, ${player}. These drifted all the way from sailors who charted the sea before the Veil fell.`,
          `I'll dry these letters by the harbor stove and share every secret map note with Beacon Town. Take ${rewardText} for your trouble!`,
        ],
      };

    case "q_r2_coast_master":
      return {
        speaker: "Ferryman Old Sal",
        role: "Quest Complete",
        portraitId: "old_sal",
        lines: [
          `Wait a minute, ${player}, you beat every single trainer from Shellwind Cove to the top of the Leaning Lighthouse?!`,
          `Old Sammy is still telling everyone his boots got blown right off the jetty. Here is a true Driftglass Champion's haul: ${rewardText}!`,
        ],
      };

    case "q_seaglass_lanterns":
      return {
        speaker: "Merchant Pippa",
        role: "Quest Complete",
        portraitId: "merchant_pippa",
        lines: [
          `Four glowing driftglass shards! Oh, hold them up to the sea breeze, ${player}, that turquoise shimmer is pure magic!`,
          `Once I hang these lanterns along the boardwalk, every sailor on the coast is going to spot Saltpray Post from a mile out. Here is your pay: ${rewardText}!`,
        ],
      };

    case "q_main_canopy_pillars":
      return {
        speaker: "Keeper Soren",
        role: "Quest Complete",
        portraitId: "keeper_soren",
        lines: [
          `Look up through the redwoods, ${player}. The Lantern Pillars are humming steadily again, and Bram and Trix ran so fast they left their siphon coils swinging in the wind.`,
          `The whole canopy owes you a quiet night's rest. Please accept ${rewardText} from Fernhollow Camp!`,
        ],
      };

    case "q_r3_firefly_jars":
      return {
        speaker: "Keeper Soren",
        role: "Quest Complete",
        portraitId: "keeper_soren",
        lines: [
          `Four brimming Firefly Jars! Listen to that soft golden hum, ${player}. The moths around camp are already dancing toward the glow.`,
          `Fernhollow will shine warm and clear all night thanks to you. Take ${rewardText} for the climb ahead!`,
        ],
      };

    case "q_r3_hollow_sketchbook":
      return {
        speaker: "Sketcher Pip",
        role: "Quest Complete",
        portraitId: "sketcher_pip",
        lines: [
          `Wait, is that my leather bound Hollow Sketchbook?! ${player}, you actually went into the western fern thickets after that grumpy Snapbud for me?!`,
          `Every single charcoal page is dry! Even my three quarter sketch of Barklynx! Take ${rewardText} right now, you just saved my entire season!`,
        ],
      };

    case "q_r3_atlas_15":
      return {
        speaker: "Keeper Soren",
        role: "Quest Complete",
        portraitId: "keeper_soren",
        lines: [
          `Fifteen unique Wildlings recorded in your Field Atlas, ${player}? Even our oldest redwood trackers haven't sketched half the creatures you've met up here.`,
          `Sharing what you found helps keep Fernhollow safe and curious. Take ${rewardText} with our thanks!`,
        ],
      };

    case "q_r3_canopy_master":
      return {
        speaker: "Keeper Soren",
        role: "Quest Complete",
        portraitId: "keeper_soren",
        lines: [
          `Word travels fast across the rope bridges, ${player}. Not a single trainer in Whispering Canopy managed to turn your squad back.`,
          `Even Botanist Mae closed her notebook just to applaud. Here is the canopy's highest reward: ${rewardText}!`,
        ],
      };

    case "q_main_gorge_quarry":
      return {
        speaker: "Prospector Dara",
        role: "Quest Complete",
        portraitId: "prospector_dara",
        lines: [
          `You marched straight into Amber Gorge and forced Captain Rook himself to abandon the dig, ${player}?! Every miner at Redrock Outpost is cheering your name!`,
          `With the quarry free and clear, our canyon survey can finally roll again. Here is your expedition payout: ${rewardText}!`,
        ],
      };

    case "q_main_cindersteppe":
      return {
        speaker: "Professor Ares",
        role: "Quest Complete",
        portraitId: "prof_ares",
        lines: [
          `The Emberstone Badge straight from Forgemaster Torin's anvil, AND you stared down Captain Rook in Amber Gorge, ${player}?!`,
          `Four Frontier Badges gleaming on your coat now! Only Frostspire Peaks stands between us and the Starfall Citadel. Take this master bounty: ${rewardText}!`,
        ],
      };

    case "q_r4_ember_ore":
      return {
        speaker: "Prospector Dara",
        role: "Quest Complete",
        portraitId: "prospector_dara",
        lines: [
          `Look at the orange shimmer running through these three chunks of Glowing Ember Ore, ${player}! Pure volcanic mineral straight from the mesas!`,
          `My geological samples for Beacon Town are set for the whole season. Put ${rewardText} straight into your trail pack!`,
        ],
      };

    case "q_r4_sun_amber":
      return {
        speaker: "Smith Tavi",
        role: "Quest Complete",
        portraitId: "smith_tavi",
        lines: [
          `Whoa, Golden Sun Amber from the northwest Sun Mesa ledges! Hold it up to the breeze, ${player}, it glows like trapped desert sunset!`,
          `I can finally finish Forgemaster Torin's ceremonial hammer handle! Take ${rewardText} from my anvil chest with my huge thanks!`,
        ],
      };

    case "q_r4_atlas_20":
      return {
        speaker: "Prospector Dara",
        role: "Quest Complete",
        portraitId: "prospector_dara",
        lines: [
          `Twenty unique Wildlings charted in your Field Atlas, ${player}? From burrowing Cindermole to shimmering Miragynx, your field notes put our whole outpost to shame!`,
          `The Institute is lucky to have an explorer with eyes as sharp as yours. Take ${rewardText} for the road ahead!`,
        ],
      };

    case "q_r4_basin_master":
      return {
        speaker: "Prospector Dara",
        role: "Quest Complete",
        portraitId: "prospector_dara",
        lines: [
          `Every single trainer from Redrock Outpost to the heart of The Obsidian Forge beaten by one Beacon Town squad, ${player}?!`,
          `Even Ramp Warden Dante came down from the ridge shaking his head in admiration. Here is Cindersteppe Basin's highest payout: ${rewardText}!`,
        ],
      };

    case "q_main_ice_camp":
      return {
        speaker: "Astronomer Soren",
        role: "Quest Complete",
        portraitId: "astronomer_soren",
        lines: [
          `You marched right into Crystal Gorge, defeated Bram and Trix's evolved frost squad, and brought back our stolen Aurora Star Lens, ${player}?!`,
          `Every stargazer at Glacier Watch Outpost is cheering beneath the aurora! Here is your expedition reward: ${rewardText}!`,
        ],
      };

    case "q_main_frostspire":
      return {
        speaker: "Professor Ares",
        role: "Quest Complete",
        portraitId: "prof_ares",
        lines: [
          `The Starfrost Badge straight from Warden Astrid's Aurora Observatory, ${player}! All five Frontier Badges shining together at last!`,
          `Carry that Starfrost Badge straight to the Grand Compass ring in Beacon Town plaza so we can light the fifth and final socket for Starfall Citadel! First, take this master expedition bounty: ${rewardText}!`,
        ],
      };

    case "q_r5_frost_crystals":
      return {
        speaker: "Astronomer Soren",
        role: "Quest Complete",
        portraitId: "astronomer_soren",
        lines: [
          `Look at the clear glacier blue refraction inside these three Starfrost Ice Crystals, ${player}! They chime in exact harmony with the northern lights!`,
          `My frost prism charts for Beacon Town are complete thanks to you. Put ${rewardText} straight into your pack!`,
        ],
      };

    case "q_r5_aurora_prism":
      return {
        speaker: "Mountain Guide Freya",
        role: "Quest Complete",
        portraitId: "guide_freya",
        lines: [
          `A true Glacier Aurora Prism straight off the northwest Starlight Shrine ridge, ${player}! Look how it splits snowlight into teal and violet ribbons!`,
          `Every climber at Glacier Watch Outpost will spot our trail lantern through the heaviest blizzard now! Take ${rewardText} from my alpine pack with huge thanks!`,
        ],
      };

    case "q_r5_atlas_25":
      return {
        speaker: "Astronomer Soren",
        role: "Quest Complete",
        portraitId: "astronomer_soren",
        lines: [
          `Twenty five unique Wildlings logged in your Field Atlas, ${player}! From waddling Snowdle to rare Mirrormink and haunting Rimeshade, your field notes are extraordinary!`,
          `The entire Frontier Institute will study these pages for decades. Take ${rewardText} for the climb ahead!`,
        ],
      };

    case "q_r5_peaks_master":
      return {
        speaker: "Astronomer Soren",
        role: "Quest Complete",
        portraitId: "astronomer_soren",
        lines: [
          `Every single trainer from Glacier Watch Outpost to the summit dome of The Aurora Observatory defeated by your squad, ${player}?!`,
          `Even Observatory Guard Valen sent a lantern salute down the ridge! Here is Frostspire Peaks' highest reward: ${rewardText}!`,
        ],
      };

    case "q_main_starfall":
      return {
        speaker: "Professor Ares",
        role: "Quest Complete",
        portraitId: "prof_ares",
        lines: [
          `You awakened all three Constellation Seals, crossed onto The Starfall Dais, and defeated Captain Rook's entire six Wildling team to win the Starfall Crown, ${player}!`,
          `Look beyond the golden balustrade! The Veil is parting toward the Skybound Isles, The Sunken Atoll, Echo Marshes, and Starfall Crater. Take this grand Chapter One championship bounty: ${rewardText}!`,
        ],
      };

    case "q_c1_lore_tablets":
      return {
        speaker: "Archivist Celeste",
        role: "Quest Complete",
        portraitId: "archivist_celeste",
        lines: [
          `All three ancient Starfall Lore Tablets intact, ${player}! Listen to what the Sky Builders carved before the Veil fell: a wandering comet grazed the central Astrolabe Spire, and the Citadel raised its three Constellation Seals to shelter the frontier from the astral storm!`,
          `Now we finally know WHY the Starfall happened, and why only an explorer trusted by all five Sanctums could open the outer sky roads safely. Please accept ${rewardText} from the Citadel archive!`,
        ],
      };

    case "q_c1_sky_shards":
      return {
        speaker: "Cloudsmith Orin",
        role: "Quest Complete",
        portraitId: "cloudsmith_orin",
        lines: [
          `Whoa, hear those three Sky Starlight Shards ringing together, ${player}! Pure sky crystal tempered right in the twilight wind!`,
          `With these shards my sky forge can repair the ancient cloudway beacons for every explorer who follows you up here. Take ${rewardText} straight from my workbench!`,
        ],
      };

    case "q_c1_atlas_30":
      return {
        speaker: "Archivist Celeste",
        role: "Quest Complete",
        portraitId: "archivist_celeste",
        lines: [
          `Thirty unique Wildlings documented in one Field Atlas, ${player}! From Sunmeadow Valley all the way to celestial Dragon and Fairy guardians above the clouds, this volume belongs beside the oldest Citadel chronicles!`,
          `Every researcher in Beacon Town and Starfall Citadel salutes your curiosity. Take ${rewardText} for the horizons ahead!`,
        ],
      };

    case "q_c1_citadel_master":
      return {
        speaker: "Professor Ares",
        role: "Quest Complete",
        portraitId: "prof_ares",
        lines: [
          `Every single Acolyte, Sage, Star Knight, Stray Crown Lieutenant, your rival, AND Captain Rook himself defeated across Starfall Citadel, ${player}?!`,
          `Nobody in Frontier Institute history has ever swept an entire sky temple like that. Here is our highest possible explorer honor: ${rewardText}!`,
        ],
      };

    default:
      return {
        speaker: giver.npcName,
        role: "Quest Complete",
        portraitId: giver.portraitId,
        lines: [
          `Nice work finishing "${quest?.title ?? "that request"}", ${player}!`,
          `Here is your reward: ${rewardText}. Put it to good use out on the trail!`,
        ],
      };
  }
}

export function getDailyQuestTurnInDialogue(
  questKey: DailyVillagerQuestDef["questKey"],
  npcId: string,
  state: MonsterSaveState,
): StoryDialoguePayload {
  const player = getPlayerName(state);
  const dq = DAILY_VILLAGER_QUESTS.find((d) => d.questKey === questKey);
  const info = getNpcTurnInInfo(npcId);
  const rewardText = dq ? formatQuestRewardSummary(dq) : "a daily bonus";

  if (questKey === "solve_10") {
    if (npcId === "npc_c1_orin") {
      return {
        speaker: info.npcName,
        role: "Daily Request Complete",
        portraitId: info.portraitId,
        lines: [
          `Twenty crisp solves right above the cloud sea, ${player}! That kind of sharp rhythm keeps my sky forge glowing gold!`,
          `Here is your Campfire Warmup bonus from Cloudgate Landing: ${rewardText}. Keep reaching for the stars!`,
        ],
      };
    }
    if (npcId === "npc_guide_freya") {
      return {
        speaker: info.npcName,
        role: "Daily Request Complete",
        portraitId: info.portraitId,
        lines: [
          `Twenty crisp solves in the mountain air, ${player}! That kind of sharp pace melts right through alpine frost!`,
          `Here is your Campfire Warmup bonus from Glacier Watch Outpost: ${rewardText}. Stay warm out on the ridges!`,
        ],
      };
    }
    if (npcId === "npc_smith_tavi") {
      return {
        speaker: info.npcName,
        role: "Daily Request Complete",
        portraitId: info.portraitId,
        lines: [
          `Twenty crisp solves in one day, ${player}! Your focus rings louder than my favorite hammer on fresh iron!`,
          `Here is your Campfire Warmup bonus from Redrock Outpost: ${rewardText}. Keep those sparks flying!`,
        ],
      };
    }
    return {
      speaker: info.npcName,
      role: "Daily Request Complete",
      portraitId: info.portraitId,
      lines: [
        `Twenty sharp solves in a single day, ${player}! You've got my stew pot bubbling just watching you work.`,
        `Here is your Campfire Warmup reward: ${rewardText}. Keep that brain sharp and those boots warm!`,
      ],
    };
  }

  if (questKey === "streak_5") {
    return {
      speaker: info.npcName,
      role: "Daily Request Complete",
      portraitId: info.portraitId,
      lines: [
        `Ten answers in a row without blinking, ${player}! That's the kind of focus that makes a whole Wildling team shine.`,
        `Here is your Surveyor's Streak payout: ${rewardText}. Well earned!`,
      ],
    };
  }

  if (questKey === "speed_8") {
    return {
      speaker: info.npcName,
      role: "Daily Request Complete",
      portraitId: info.portraitId,
      lines: [
        `Five quick fire solves in under twenty seconds?! ${player}, if my wagon wheels spun that fast I'd own half the frontier by Tuesday!`,
        `Here is your Quick Cart Delivery bonus from my best shelf: ${rewardText}!`,
      ],
    };
  }

  if (npcId === "old_sal") {
    return {
      speaker: info.npcName,
      role: "Daily Request Complete",
      portraitId: info.portraitId,
      lines: [
        `Four different math trails charted in one day, ${player}! A true navigator never sticks to just one breeze.`,
        `Here is your Four Trail Sampler haul: ${rewardText}. Fair winds to you!`,
      ],
    };
  }

  if (npcId === "camp_cook") {
    return {
      speaker: info.npcName,
      role: "Daily Request Complete",
      portraitId: info.portraitId,
      lines: [
        `Four different math topics in one day, ${player}! Like tasting every spice in the pantry and mastering all of them.`,
        `Here is your Four Trail Sampler reward: ${rewardText}!`,
      ],
    };
  }

  if (npcId === "npc_prospector_dara") {
    return {
      speaker: info.npcName,
      role: "Daily Request Complete",
      portraitId: info.portraitId,
      lines: [
        `Four different math trails sampled in a single day, ${player}! Just like surveying sandstone, basalt, amber, and obsidian all in one trek!`,
        `Here is your Four Trail Sampler payout from Redrock Outpost: ${rewardText}!`,
      ],
    };
  }

  if (npcId === "npc_astronomer_soren") {
    return {
      speaker: info.npcName,
      role: "Daily Request Complete",
      portraitId: info.portraitId,
      lines: [
        `Four different math trails charted beneath the northern sky, ${player}! Like mapping four constellations in a single clear evening!`,
        `Here is your Four Trail Sampler payout from Glacier Watch Outpost: ${rewardText}!`,
      ],
    };
  }

  return {
    speaker: info.npcName,
    role: "Daily Request Complete",
    portraitId: info.portraitId,
    lines: [
      `Four whole math topics in one day, ${player}! You shift gears smoother than my windmill in an autumn breeze.`,
      `Here is your Four Trail Sampler reward: ${rewardText}. Stop by again tomorrow!`,
    ],
  };
}

export function getDailyQuestReminderLine(
  dq: DailyVillagerQuestDef,
  npcId: string,
  progress: number,
  target: number,
): string {
  if (dq.questKey === "solve_10") {
    return progress > 0
      ? `Oh, and for today's Campfire Warmup, you're already at ${progress} of ${target} math solves! Hit ${target} and I'll pack your bag with ${formatQuestRewardSummary(dq)}.`
      : `By the way, if you're up for today's Campfire Warmup, knock out ${target} math solves and I'll treat you to ${formatQuestRewardSummary(dq)}.`;
  }
  if (dq.questKey === "streak_5") {
    return progress > 0
      ? `Also, you're at ${progress} of ${target} toward today's Surveyor's Streak! String together ${target} in a row and I've got ${formatQuestRewardSummary(dq)} waiting for you.`
      : `Also, I've got a daily Surveyor's Streak bonus ready today: hit a ${target} answer streak and I'll hand over ${formatQuestRewardSummary(dq)}.`;
  }
  if (dq.questKey === "speed_8") {
    return progress > 0
      ? `Quick reminder on my Quick Cart Delivery today: you've nailed ${progress} of ${target} fast solves! Hit ${target} under 20 seconds and I'll hand you ${formatQuestRewardSummary(dq)}.`
      : `Want a Quick Cart Delivery bonus today? Nail ${target} solves in under 20 seconds and I'll slide ${formatQuestRewardSummary(dq)} right across the counter!`;
  }
  if (npcId === "old_sal") {
    return progress > 0
      ? `You've charted ${progress} of ${target} math topics for today's Four Trail Sampler! Hit all ${target} and I'll share ${formatQuestRewardSummary(dq)}.`
      : `Feeling curious today? Try ${target} different math topics for the Four Trail Sampler and swing back for ${formatQuestRewardSummary(dq)}.`;
  }
  return progress > 0
    ? `Looks like you're at ${progress} of ${target} topics on today's Four Trail Sampler! Try ${target} different math topics and come back for ${formatQuestRewardSummary(dq)}.`
    : `If you like mixing things up today, try ${target} different math topics for the Four Trail Sampler and I'll set aside ${formatQuestRewardSummary(dq)} for you.`;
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
            `We really need your help exploring what's waking up beyond the Veil, ${player}. Ready to meet your first Wildling partner?`,
            "Step right up here at Survey Hall whenever you're set, and let's get your expedition rolling!",
          ],
        };
      }

      if (hasBadge(state, "badge_starfall")) {
        return {
          speaker: "Professor Ares",
          role: "Lead Field Researcher",
          portraitId: "prof_ares",
          lines: [
            `Starfall Champion ${player}! The whole frontier is buzzing after you claimed the Starfall Crown atop The Starfall Dais and changed Captain Rook's whole outlook!`,
            `With ${discoveredCount} unique Wildlings logged in your Field Atlas and the ancient seals awake, our charts are finally catching sight of the Skybound Isles, The Sunken Atoll, Echo Marshes, and Starfall Crater beyond the Veil!`,
          ],
        };
      }

      if (hasBadge(state, "badge_starfrost")) {
        const atlasNote =
          discoveredCount >= 25
            ? `And ${discoveredCount} unique Wildlings inked into your Field Atlas! You turned our blank frontier maps into a living legend.`
            : `Your Field Atlas stands at ${discoveredCount} unique Wildlings so far. Keep roaming the frozen passes if you want every alpine species recorded!`;

        return {
          speaker: "Professor Ares",
          role: "Lead Field Researcher",
          portraitId: "prof_ares",
          lines: [
            `All five Frontier Badges shining on your coat, ${player}! Warden Astrid sent a starlight dispatch from The Aurora Observatory saying Borealux itself bowed to your team!`,
            isCompassBadgeActivated("badge_starfrost", state)
              ? "Every single crystal on Beacon Town's Grand Compass is blazing in harmony, and the Grand Arch is resonating straight toward Starfall Citadel above the clouds!"
              : "Step out to the Grand Compass ring in the plaza right now and slot your Starfrost Badge into the fifth and final socket to awaken Starfall Citadel!",
            atlasNote,
          ],
        };
      }

      if (hasBadge(state, "badge_emberstone")) {
        const atlasNote =
          discoveredCount >= 20
            ? `And ${discoveredCount} unique Wildlings already recorded in your Field Atlas! Every researcher in Survey Hall is studying your Cindersteppe notes.`
            : `Your Field Atlas is up to ${discoveredCount} unique Wildlings so far. Keep exploring the mesas and Amber Gorge to chart every Fire, Ground, and Steel species out there.`;

        return {
          speaker: "Professor Ares",
          role: "Lead Field Researcher",
          portraitId: "prof_ares",
          lines: [
            `Four Frontier Badges blazing on your coat, ${player}! Forgemaster Torin sent a booming message straight through the Way Arch praising your match at The Obsidian Forge.`,
            "With your Emberstone Badge awake, Beacon Town's new Forge Anvil is humming in the plaza, and the icy Frostspire Way Arch is starting to glow beyond the northern rim!",
            atlasNote,
          ],
        };
      }

      if (hasBadge(state, "badge_lantern")) {
        const atlasNote =
          discoveredCount >= 15
            ? `And ${discoveredCount} unique Wildlings already logged in your Field Atlas! My mapmakers can barely keep their ink pens wet trying to keep up with you.`
            : `Your Field Atlas is up to ${discoveredCount} unique Wildlings so far. Keep poking around Mossroot Floor and Firefly Hollow if you want every canopy creature inked in.`;

        return {
          speaker: "Professor Ares",
          role: "Lead Field Researcher",
          portraitId: "prof_ares",
          lines: [
            `Three Frontier Badges gleaming on your coat, ${player}. Warden Kael sent word from the Treetop Ring that you didn't even blink up there in the wind.`,
            "With your Lantern Badge awake, Beacon Town's new Lantern Watchtower lights up the whole valley, and the Cindersteppe Way Arch past the redwoods is starting to hum.",
            atlasNote,
          ],
        };
      }

      if (hasBadge(state, "badge_tidecrest")) {
        const atlasNote =
          discoveredCount >= 7
            ? "Plus look at your Field Atlas. You've charted every single Wildling we know of across both regions. Actual legend behavior."
            : discoveredCount >= 5
              ? `You've already got ${discoveredCount} unique Wildlings in your Field Atlas. Keep exploring both regions while we study the redwood trail ahead.`
              : "Keep scouting Sunmeadow Valley and Driftglass Coast to fill out your Field Atlas before you climb into the giant redwoods!";

        return {
          speaker: "Professor Ares",
          role: "Lead Field Researcher",
          portraitId: "prof_ares",
          lines: [
            `Two Frontier Badges already, ${player}! First the Moss Courtyard and now Captain Mara's Leaning Lighthouse. Both Wardens sent glowing reports back to Survey Hall.`,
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
              `News travels fast through a Way Arch, ${player}! You chased Lieutenant Trix clean out of Smuggler's Tidecave and got that stolen Prism back!`,
              "Carry it north up the coastal cliffs and find out what ancient tower or guardian is waiting by the sea. Come tell me the second you see it!",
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
                  `How's the sea breeze out on the coast, ${player}?`,
                  "Head through the Way Arch east of the Moss Courtyard to Driftglass Coast, and ask the locals at Saltpray Post what's been washing up!",
                ]
              : [
                  `Ready to light up Beacon Town, ${player}?`,
                  "Walk out to the Grand Compass in the plaza and slot your Sunleaf Badge into the stone ring. Watch what happens to the light!",
                ],
          };
        }

        return {
          speaker: "Professor Ares",
          role: "Lead Field Researcher",
          portraitId: "prof_ares",
          lines: [
            `Wait, hold everything, ${player}! There really is an ancient Sanctum Warden out there guarding the Veil, and their Sunleaf Badge woke up the Driftglass Way Arch?! That changes everything!`,
            `Look at that Sunleaf Badge shining! ${rival.name} just marched past here bragging, by the way. I think you're about to ruin ${rival.poss} whole week.`,
            "Set your Sunleaf Badge in the Grand Compass or step through the Coastline Way Arch east of the Moss Courtyard, and go see what waits by the sea!",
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
            `Hold everything, ${player}! You actually found an ancient hidden Sanctum up past Sunstone Ridge, with a real Warden named Rowan still guarding it?!`,
            "Nobody at the Institute even dreamed the old ruins had living guardians. If beating Warden Rowan unlocks a Way Key for that sealed eastern arch, that blows our whole map wide open!",
            "Rest up by the campfire, tune your best squad, and go see if you can earn Warden Rowan's Sunleaf Badge.",
          ],
        };
      }

      if (hasFlag(state, "r1_mill_cleared")) {
        if (state.claimedQuests.includes("q_main_old_mill")) {
          return {
            speaker: "Professor Ares",
            role: "Lead Field Researcher",
            portraitId: "prof_ares",
            lines: [
              `With Hale's windmill turning again, the cliff road north up Sunstone Ridge is finally wide open, ${player}.`,
              "Whenever your squad is rested up, climb those high ledges and come tell me what kind of ancient ruins are hiding up there!",
            ],
          };
        }
        return {
          speaker: "Professor Ares",
          role: "Lead Field Researcher",
          portraitId: "prof_ares",
          lines: [
            `Stray Crown raiders prying an ancient glowing key out of Hale's windmill? Now we know why Captain Rook's crew is sniffing around the valley.`,
            `Awesome work breaking their hold on the hill, ${player}. The trail north up Sunstone Ridge is finally open. Climb those cliffs and tell me what kind of ruins are waiting up there!`,
          ],
        };
      }

      if (discoveredCount >= 5) {
        return {
          speaker: "Professor Ares",
          role: "Lead Field Researcher",
          portraitId: "prof_ares",
          lines: [
            `Whoa, ${discoveredCount} unique Wildlings in your Field Atlas already, ${player}? Our blank maps are actually starting to look respectable!`,
            "We still need your help exploring the deep valley. Follow the South Trail past Scout Milo, cross Pebblebrook Bridge, and see what ancient mystery is sitting up in those northern hills.",
          ],
        };
      }

      return {
        speaker: "Professor Ares",
        role: "Lead Field Researcher",
        portraitId: "prof_ares",
        lines: [
          `We really need your help exploring Sunmeadow Valley, ${player}. Follow the South Trail past Scout Milo and Bridgekeeper Owen at Pebblebrook Bridge to chart what's past the creek.`,
          "Check the tall grass and Pebble Pond for new Wildlings to log in your Field Atlas, and swing back by the campfire anytime your squad takes a beating!",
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
            "Welcome to Pippa's Supply Post! Grab your first Wildling partner from Professor Ares up at Survey Hall, then swing right back by my wagon.",
            "I keep fresh Capture Orbs, Meadow Tonics, and crisp XP Berries stocked for every explorer heading past the wall.",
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
              `Hey there, ${player}! Look at the garlands and brand new Craft Bench in the plaza since you brought home that Sunleaf Badge!`,
              "I even rolled a beach cart straight through the Way Arch to Saltpray Post. First merchant on the sand sets the best deals, right? Browse anytime!",
            ],
          };
        }
        return {
          speaker: "Merchant Pippa",
          role: "Beacon Town Supply Post",
          portraitId: "merchant_pippa",
          lines: [
            `My red satchel is tucked safe behind the counter thanks to you, ${player}. Not even a twig left inside it!`,
            "Need extra Capture Orbs, Meadow Tonics, or XP Berries before heading back into Sunmeadow Valley? Take a look!",
          ],
        };
      }

      if (satchelCount >= 1) {
        return {
          speaker: "Merchant Pippa",
          role: "Beacon Town Supply Post",
          portraitId: "merchant_pippa",
          lines: [
            `Wait, is that my red satchel on your shoulder, ${player}?! You actually fished it out from beside that mossy log!`,
            "Everything inside looks spotless! Browse my supply cart anytime your belt starts running light.",
          ],
        };
      }

      return {
        speaker: "Merchant Pippa",
        role: "Beacon Town Supply Post",
        portraitId: "merchant_pippa",
        lines: [
          "Welcome to Pippa's Supply Post! Fresh Capture Orbs, Meadow Tonics, and XP Berries, all packed tight for the trail.",
          "Say, if you're heading out into western Birchlight Meadow, could you keep an eye out for my red satchel? A very opinionated wild Twigkin jumped out of a bush and I left it by a fallen mossy log.",
          "Bring it back in one piece and I'll load your belt with extra Capture Orbs!",
        ],
      };
    }

    case "camp_cook": {
      const berries = countCollectedByItemId(state, "sunberry");
      const claimed = state.claimedQuests.includes("q_sunberries");
      const herbs = countCollectedByItemId(state, "north_herb");
      const herbsClaimed = state.claimedQuests.includes("q_r1_northwoods_herbs");

      if (claimed && herbsClaimed) {
        return {
          speaker: "Camp Cook Bramwell",
          role: "Beacon Town Campfire",
          portraitId: "camp_cook",
          lines: [
            `Sunberry Cobbler in the oven and Northwoods Mint Tea on the kettle! You've turned my campfire into the finest kitchen in the Wildreach, ${player}.`,
            "Pull up a log whenever your Wildlings look worn down. One warm bowl of stew and they'll be bouncing off the stone walls again!",
          ],
        };
      }

      if (claimed) {
        return {
          speaker: "Camp Cook Bramwell",
          role: "Beacon Town Campfire",
          portraitId: "camp_cook",
          lines: [
            `Half of Beacon Town is still asking for seconds of that Sunberry Cobbler, ${player}! Best batch I've baked all year.`,
            herbs > 0
              ? `Ooh, and I smell ${herbs} Wild Mint Sprig${herbs === 1 ? "" : "s"} in your pocket! Bring ${3 - herbs} more from the Northwoods behind town whenever you loop up there.`
              : "By the way, if you wander behind town into the Northwoods, keep an eye out for three Wild Mint Sprigs. Makes a killer campfire tea!",
          ],
        };
      }

      if (berries >= 3) {
        return {
          speaker: "Camp Cook Bramwell",
          role: "Beacon Town Campfire",
          portraitId: "camp_cook",
          lines: [
            `Hold the ladle! Are those three glowing Sunberries from Sunstone Ridge, ${player}?`,
            "Step right by the fire anytime your team needs a hot meal and full HP!",
          ],
        };
      }

      if (berries > 0) {
        const remaining = 3 - berries;
        return {
          speaker: "Camp Cook Bramwell",
          role: "Beacon Town Campfire",
          portraitId: "camp_cook",
          lines: [
            "Smell that stew simmering? Pull your Wildlings close to the embers whenever they need a breather.",
            `Ooh, I spot ${berries} glowing Sunberr${berries === 1 ? "y" : "ies"} in your pack! Grab ${remaining} more up on Sunstone Ridge and my famous cobbler is back on the menu.`,
          ],
        };
      }

      return {
        speaker: "Camp Cook Bramwell",
        role: "Beacon Town Campfire",
        portraitId: "camp_cook",
        lines: [
          "Smell that stew? Nothing brings a tired Wildling squad back to full bounce like a hot campfire.",
          "I'd bake you my famous Sunberry Cobbler too, except I'm completely out of Sunberries. If you spot three glowing berries up on Sunstone Ridge, bring them back and I'll make it worth the climb!",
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
          portraitId: "miller_hale",
          lines: [
            `Hear those wooden sails turning steady in the valley wind again, ${player}? Whole hill sounds right with the world now.`,
            "The cliff trail north up Sunstone Ridge is clear whenever you're ready to climb. Old folks used to whisper about mossy ruins perched right at the top.",
          ],
        };
      }

      if (millCleared) {
        return {
          speaker: "Old Miller Hale",
          role: "Windmill Keeper",
          portraitId: "miller_hale",
          lines: [
            `Still grinning over how fast you sent those purple scarf punks running down my hill, ${player}!`,
            "The path north up Sunstone Ridge is wide open now. Watch your footing on the ledges up there.",
          ],
        };
      }

      return {
        speaker: "Old Miller Hale",
        role: "Windmill Keeper",
        portraitId: "miller_hale",
        lines: [
          "Consarned trouble up on my hill! A bunch of purple scarf hooligans calling themselves the Stray Crown jammed my whole waterwheel!",
          `Two loudmouth lieutenants named Bram and Trix are prying the glowing Sunstone Key straight out of my mill wall. Knock some sense into them, ${player}!`,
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
          portraitId: "old_sal",
          lines: [
            `Ahoy, Tidecrest Champion ${player}! My lucky blue cap sits snug on my head, and Captain Mara's beam is sweeping clean across the cove again.`,
            "Already shipped fresh coastal timber back through the Way Arch so Beacon Town can build its brand new Ferry Pier. Fair winds wherever you sail next!",
          ],
        };
      }

      if (hatFound && !hatClaimed) {
        return {
          speaker: "Ferryman Old Sal",
          role: "Saltpray Post",
          portraitId: "old_sal",
          lines: [
            `Well blow me down, is that my lucky blue cap tucked under your arm, ${player}?!`,
            prismRecovered
              ? "With the Lighthouse Prism safe again, Captain Mara is grinning ear to ear waiting for you up on the lantern deck!"
              : "If you're aiming for Captain Mara's Lighthouse, head into Smuggler's Tidecave and grab her Prism back from Lieutenant Trix!",
          ],
        };
      }

      if (hasTidecrest) {
        return {
          speaker: "Ferryman Old Sal",
          role: "Saltpray Post",
          portraitId: "old_sal",
          lines: [
            `Ahoy there, ${player}! You steered right through Captain Mara's best storm and walked off with the Tidecrest Badge!`,
            "If you wander back across the Sea Stack Causeway, keep an eye on the southern rocks for my lucky blue cap. A cheeky gust stole it right off my skull.",
          ],
        };
      }

      if (prismRecovered) {
        return {
          speaker: "Ferryman Old Sal",
          role: "Saltpray Post",
          portraitId: "old_sal",
          lines: [
            `Huzzah! Still can't believe you snatched Captain Mara's Lighthouse Prism right out from under Lieutenant Trix's nose, ${player}!`,
            hatClaimed
              ? "Carry the good news north to Lookout Nadia at Lighthouse Point. Captain Mara is itching for a proper clash!"
              : "Carry the good news north to Lookout Nadia at Lighthouse Point. Oh, and if you spot my lucky blue cap on the southern sea stack, bring it on back!",
          ],
        };
      }

      return {
        speaker: "Ferryman Old Sal",
        role: "Saltpray Post",
        portraitId: "old_sal",
        lines: [
          `Ahoy there, ${player}! First fresh face through the Coastline Way Arch in a hundred years! Welcome to Saltpray Post.`,
          "Bad timing if you came to challenge Captain Mara, though. Stray Crown raiders sailed into Smuggler's Tidecave and swiped the Lighthouse Prism right out of her tower!",
          "Oh, and while you cross the Sea Stack Causeway, watch for my lucky blue cap on the southern rocks. Lost it to a sneeze and a sea gust at the exact same second.",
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
            `Look at those turquoise sea glass lanterns glowing down the boardwalk, ${player}! Best curb appeal on the whole coast!`,
            "Stock up on Capture Orbs, Meadow Tonics, or XP Berries anytime before you march out toward the Leaning Lighthouse.",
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
            "Browse my seaside stand anytime you need gear for the causeway.",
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
            `Ahoy from my seaside stall, ${player}! Need Capture Orbs or Meadow Tonics before tackling the Sea Stack Causeway?`,
            `I see you already scooped up ${shards} glowing driftglass shard${shards === 1 ? "" : "s"}! Find ${remaining} more around the Shellwind Cove tidepools and we'll light up this whole boardwalk!`,
          ],
        };
      }

      return {
        speaker: "Merchant Pippa",
        role: "Saltpray Supply Stand",
        portraitId: "merchant_pippa",
        lines: [
          `Surprise, ${player}! The second you cracked open the Coastline Way Arch, I rolled my wagon straight onto the sand. First stall on the beach gets the best view!`,
          "If you bring me four glowing driftglass shards from the Shellwind Cove tidepools, I'll build sea glass lanterns for the boardwalk and pay you handsomely!",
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
            `Look at Fernhollow Camp glowing warm amber beneath the redwoods, ${player}. Even the wild Mothwicks are calmer since your match at the Treetop Ring.`,
            "Those four Firefly Jars keep every trail post bright, and our scouts are already peering north toward the red mesas of Cindersteppe Basin.",
          ],
        };
      }

      if (jars >= 4 && !jarsClaimed) {
        return {
          speaker: "Keeper Soren",
          role: "Fernhollow Camp Keeper",
          portraitId: "keeper_soren",
          lines: [
            `Four brimming Firefly Jars, ${player}! Even through glass, that golden hum warms the whole clearing.`,
            pillarsCleared
              ? "Climb proud toward Bridge Ranger Vance and the Treetop Ring whenever you're ready."
              : "Stay sharp up on the Lantern Pillars where those Stray Crown scouts have been draining the lights.",
          ],
        };
      }

      if (hasLantern) {
        return {
          speaker: "Keeper Soren",
          role: "Fernhollow Camp Keeper",
          portraitId: "keeper_soren",
          lines: [
            `Lantern Champion ${player}. Word of your clash with Warden Kael traveled down every redwood trunk faster than a falling pinecone.`,
            jars > 0
              ? `You've already tucked away ${jars} Glowing Firefly Jar${jars === 1 ? "" : "s"}. Bring back ${4 - jars} more whenever your trail swings past camp.`
              : "If you roam back through Mossroot Floor and Firefly Hollow, keep an eye out for four Glowing Firefly Jars to relight our camp posts.",
          ],
        };
      }

      if (pillarsCleared) {
        return {
          speaker: "Keeper Soren",
          role: "Fernhollow Camp Keeper",
          portraitId: "keeper_soren",
          lines: [
            `The whole canopy breathes easier since you sent Bram and Trix packing off the Lantern Pillars, ${player}.`,
            jars > 0
              ? `Bridge Ranger Vance is waiting up on the Treetop Ring bridge. Oh, and you've already found ${jars} of my four Glowing Firefly Jars, just ${4 - jars} to go!`
              : "Bridge Ranger Vance is waiting to test you at the Treetop Ring bridge. And if you spot four Glowing Firefly Jars along the roots and hollow, bring them down to camp!",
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
            `Good to see you back at Fernhollow, ${player}. You've already gathered ${jars} Glowing Firefly Jar${jars === 1 ? "" : "s"}!`,
            `Track down ${remaining} more across Mossroot Floor, Lantern Boughs, and Firefly Hollow. And keep your guard up by the Lantern Pillars: Stray Crown raiders are draining their glow.`,
          ],
        };
      }

      return {
        speaker: "Keeper Soren",
        role: "Fernhollow Camp Keeper",
        portraitId: "keeper_soren",
        lines: [
          `Welcome beneath the redwoods, ${player}. I'm Keeper Soren, caretaker of Fernhollow Camp.`,
          "We've got trouble high in the boughs. Stray Crown raiders in purple scarves climbed onto the Lantern Pillars and started siphoning off the forest lights.",
          "If you also happen across four Glowing Firefly Jars along Mossroot Floor, Lantern Boughs, and Firefly Hollow, bring them back here so camp doesn't go dark at dusk.",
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
          portraitId: "sketcher_pip",
          lines: [
            hasLantern
              ? `My Hollow Sketchbook is safe in my satchel, and I just finished a two page spread of your battle on top of the Treetop Ring, ${player}!`
              : `Not a single charcoal smudge on my Hollow Sketchbook thanks to you, ${player}!`,
            "Wait until the researchers in Beacon Town see my drawings of Barklynx, Hollowoot, and a glowing Fernwhisk drifting through Firefly Hollow!",
          ],
        };
      }

      if (bookFound) {
        return {
          speaker: "Sketcher Pip",
          role: "Canopy Field Artist",
          portraitId: "sketcher_pip",
          lines: [
            `Hold on, is that my leather bound Hollow Sketchbook?! You actually braved the western fern thickets to rescue it, ${player}!`,
            "Every sketch of the canopy Wildlings is still inside. You're my favorite explorer in the whole forest!",
          ],
        };
      }

      return {
        speaker: "Sketcher Pip",
        role: "Canopy Field Artist",
        portraitId: "sketcher_pip",
        lines: [
          `Hey there, ${player}! I'm Pip. I've been trying to sketch every rare Wildling that slips through Whispering Canopy!`,
          "Slight hiccup, though: a very cranky wild Snapbud hissed at me in the western fern grove past Botanist Mae, and I dropped my Hollow Sketchbook in the brush.",
          "If you spot a leather bound sketchbook out on the western edge of Mossroot Floor, grab it for me and I'll share my best trail supplies!",
        ],
      };
    }

    case "npc_prospector_dara": {
      const oreCount = countCollectedByItemId(state, "ember_ore");
      const oreClaimed = state.claimedQuests.includes("q_r4_ember_ore");
      const gorgeCleared = hasFlag(state, "r4_gorge_cleared");
      const hasEmberstone = hasBadge(state, "badge_emberstone");

      if (hasEmberstone && oreClaimed) {
        return {
          speaker: "Prospector Dara",
          role: "Redrock Outpost Geologist",
          portraitId: "prospector_dara",
          lines: [
            `Emberstone Champion ${player}! Redrock Outpost hasn't buzzed like this in years, and my Ember Ore crates are gleaming right beside the tent.`,
            "With Captain Rook chased out of Amber Gorge and Forgemaster Torin saluting your team, the road toward Frostspire Peaks is calling your name!",
          ],
        };
      }

      if (oreCount >= 3 && !oreClaimed) {
        return {
          speaker: "Prospector Dara",
          role: "Redrock Outpost Geologist",
          portraitId: "prospector_dara",
          lines: [
            `Hold everything, ${player}! Are those three bright chunks of Glowing Ember Ore in your satchel?!`,
            gorgeCleared
              ? "With Amber Gorge clear too, Ramp Warden Dante is waiting up on the Obsidian Ramp whenever you're ready for Forgemaster Torin!"
              : "Watch your step past the Gorge Span bridge, though. Captain Rook himself locked down the Amber Gorge quarry.",
          ],
        };
      }

      if (hasEmberstone) {
        return {
          speaker: "Prospector Dara",
          role: "Redrock Outpost Geologist",
          portraitId: "prospector_dara",
          lines: [
            `You actually took home the Emberstone Badge from Forgemaster Torin, ${player}! Even the basalt spires echoed with that clash!`,
            oreCount > 0
              ? `You already gathered ${oreCount} chunk${oreCount === 1 ? "" : "s"} of Glowing Ember Ore. Bring ${3 - oreCount} more whenever you roam back across the mesas.`
              : "If you sweep back through the Terracotta Mesas and Amber Gorge rim, bring me three chunks of Glowing Ember Ore for my survey crates!",
          ],
        };
      }

      if (gorgeCleared) {
        return {
          speaker: "Prospector Dara",
          role: "Redrock Outpost Geologist",
          portraitId: "prospector_dara",
          lines: [
            `Still can't believe you stared down Captain Rook and drove the Stray Crown clean out of Amber Gorge, ${player}!`,
            oreCount > 0
              ? `Now grab the Obsidian Forge Igniter up on East Rim Spire to challenge Forgemaster Torin. Oh, and you've already got ${oreCount} of my three Glowing Ember Ore chunks!`
              : "Head northeast toward East Rim Spire for the Obsidian Forge Igniter, then climb straight to Forgemaster Torin. Keep an eye out for three Glowing Ember Ore chunks along the way too!",
          ],
        };
      }

      if (oreCount > 0) {
        const remaining = 3 - oreCount;
        return {
          speaker: "Prospector Dara",
          role: "Redrock Outpost Geologist",
          portraitId: "prospector_dara",
          lines: [
            `Welcome back to Redrock Outpost, ${player}! I spot ${oreCount} glowing chunk${oreCount === 1 ? "" : "s"} of Ember Ore in your pack already!`,
            `Scout out ${remaining} more across the Terracotta Mesas and Amber Gorge rim. And brace yourself out east: Captain Rook and his Stray Crown miners seized the Amber Gorge quarry!`,
          ],
        };
      }

      return {
        speaker: "Prospector Dara",
        role: "Redrock Outpost Geologist",
        portraitId: "prospector_dara",
        lines: [
          `Welcome to Redrock Outpost, ${player}! I'm Prospector Dara, charting every sandstone ridge in Cindersteppe Basin.`,
          "Bad news out east, though. Captain Rook himself led a Stray Crown crew into the Amber Gorge quarry and locked the stockade tight.",
          "If you also spot three chunks of Glowing Ember Ore across the Terracotta Mesas and gorge rim, haul them back here and I'll pay top frontier coin!",
        ],
      };
    }

    case "npc_smith_tavi": {
      const amberFound = countCollectedByItemId(state, "sun_amber") >= 1;
      const amberClaimed = state.claimedQuests.includes("q_r4_sun_amber");
      const hasEmberstone = hasBadge(state, "badge_emberstone");

      if (amberClaimed) {
        return {
          speaker: "Smith Tavi",
          role: "Outpost Anvil Apprentice",
          portraitId: "smith_tavi",
          lines: [
            hasEmberstone
              ? `That Golden Sun Amber gleams right on my anvil bench, and Forgemaster Torin hasn't stopped bragging about your Emberstone match, ${player}!`
              : `My anvil bench is shining bright with that Golden Sun Amber thanks to you, ${player}!`,
            "If you see Clinket or Clangor sparring out among the canyon boulders, toss a Capture Orb. Steel and Fighting partners hit like thunder!",
          ],
        };
      }

      if (amberFound) {
        return {
          speaker: "Smith Tavi",
          role: "Outpost Anvil Apprentice",
          portraitId: "smith_tavi",
          lines: [
            `Wait a second, is that real Golden Sun Amber glowing in your pocket, ${player}?! You climbed past Mesa Climber Nora all the way up the northwest Sun Mesa ledges for it!`,
            "That stone is clearer than molten glass. You just made my whole week at Redrock Outpost!",
          ],
        };
      }

      return {
        speaker: "Smith Tavi",
        role: "Outpost Anvil Apprentice",
        portraitId: "smith_tavi",
        lines: [
          `Hey there, ${player}! I'm Tavi. Forgemaster Torin stationed me down at Redrock Outpost to keep travelers' gear hammered straight!`,
          "I'm trying to craft a ceremonial hammer hilt for The Obsidian Forge, and I need one rare chunk of Golden Sun Amber.",
          "Mesa Climber Nora swears a piece gleams high on the northwest Sun Mesa ledges. Bring it back and I'll share my finest forge supplies!",
        ],
      };
    }

    case "npc_astronomer_soren": {
      const crystalCount = countCollectedByItemId(state, "frost_crystal");
      const crystalsClaimed = state.claimedQuests.includes("q_r5_frost_crystals");
      const campCleared = hasFlag(state, "r5_camp_cleared");
      const hasStarfrost = hasBadge(state, "badge_starfrost");

      if (hasStarfrost && crystalsClaimed) {
        return {
          speaker: "Astronomer Soren",
          role: "Glacier Watch Stargazer",
          portraitId: "astronomer_soren",
          lines: [
            `Starfrost Champion ${player}! Our Starfrost Ice Crystals are humming softly beside my telescope, and the aurora over Glacier Watch Outpost has never burned brighter!`,
            "Carry that fifth Frontier Badge straight back to Beacon Town's Grand Compass ring. Starfall Citadel itself is waiting above the clouds!",
          ],
        };
      }

      if (crystalCount >= 3 && !crystalsClaimed) {
        return {
          speaker: "Astronomer Soren",
          role: "Glacier Watch Stargazer",
          portraitId: "astronomer_soren",
          lines: [
            `Whoa, ${player}! Are those three gleaming Starfrost Ice Crystals chiming in your pack?!`,
            campCleared
              ? "With the Stray Crown Ice Camp cleared too, Observatory Guard Valen is waiting up on the summit steps for your climb to Warden Astrid!"
              : "Watch your footing past the Mirrorlake Icebridge, though. Bram and Trix fortified an ice camp inside Crystal Gorge and swiped our Aurora Star Lens.",
          ],
        };
      }

      if (hasStarfrost) {
        return {
          speaker: "Astronomer Soren",
          role: "Glacier Watch Stargazer",
          portraitId: "astronomer_soren",
          lines: [
            `You actually defeated Warden Astrid and Borealux beneath The Aurora Observatory dome, ${player}! All five Frontier Badges belong to you!`,
            crystalCount > 0
              ? `You already gathered ${crystalCount} Starfrost Ice Crystal${crystalCount === 1 ? "" : "s"}. Bring ${3 - crystalCount} more whenever you roam back through Mirrorlake Pass and Crystal Gorge.`
              : "If you sweep back across Mirrorlake Pass and Crystal Gorge, bring me three Starfrost Ice Crystals for my telescope readings!",
          ],
        };
      }

      if (campCleared) {
        return {
          speaker: "Astronomer Soren",
          role: "Glacier Watch Stargazer",
          portraitId: "astronomer_soren",
          lines: [
            `You sent Bram and Trix packing out of Crystal Gorge and reclaimed our Aurora Star Lens, ${player}! The whole outpost cheered when the ice camp banners came down!`,
            crystalCount > 0
              ? `Now unlock the Crystal Glacier Pass and carry that Aurora Star Lens up to Warden Astrid. Oh, and you already hold ${crystalCount} of my three Starfrost Ice Crystals!`
              : "Carry that Aurora Star Lens north toward The Aurora Observatory and Warden Astrid. Keep an eye out for three Starfrost Ice Crystals along the frozen passes too!",
          ],
        };
      }

      if (crystalCount > 0) {
        const remaining = 3 - crystalCount;
        return {
          speaker: "Astronomer Soren",
          role: "Glacier Watch Stargazer",
          portraitId: "astronomer_soren",
          lines: [
            `Welcome back inside the walls of Glacier Watch Outpost, ${player}! I spot ${crystalCount} shimmering Starfrost Ice Crystal${crystalCount === 1 ? "" : "s"} in your satchel already!`,
            `Collect ${remaining} more across Mirrorlake Pass and Crystal Gorge. And stay sharp east of the icebridge: Bram and Trix built a Stray Crown ice camp around our stolen Aurora Star Lens!`,
          ],
        };
      }

      return {
        speaker: "Astronomer Soren",
        role: "Glacier Watch Stargazer",
        portraitId: "astronomer_soren",
        lines: [
          `Welcome to Glacier Watch Outpost, ${player}! I'm Astronomer Soren, charting the northern lights across Frostspire Peaks.`,
          "Bad trouble east in Crystal Gorge, though. Stray Crown Lieutenants Bram and Trix pitched an ice camp and stole the Aurora Star Lens right off Warden Astrid's observatory!",
          "If you also find three shimmering Starfrost Ice Crystals across Mirrorlake Pass and Crystal Gorge, bring them back here for a generous frontier reward!",
        ],
      };
    }

    case "npc_guide_freya": {
      const prismFound = countCollectedByItemId(state, "aurora_prism_shard") >= 1;
      const prismClaimed = state.claimedQuests.includes("q_r5_aurora_prism");
      const hasStarfrost = hasBadge(state, "badge_starfrost");

      if (prismClaimed) {
        return {
          speaker: "Mountain Guide Freya",
          role: "Frostspire Trail Guide",
          portraitId: "guide_freya",
          lines: [
            hasStarfrost
              ? `That Glacier Aurora Prism lights up our entire outpost beacon, and every scout on the mountain is still talking about your battle with Warden Astrid, ${player}!`
              : `Our snow trail lantern shines bright with that Glacier Aurora Prism thanks to you, ${player}!`,
            "Keep Fire, Steel, Rock, and Fighting moves sharp out on the glacier. Ice Wildlings hit hard when the snow picks up!",
          ],
        };
      }

      if (prismFound) {
        return {
          speaker: "Mountain Guide Freya",
          role: "Frostspire Trail Guide",
          portraitId: "guide_freya",
          lines: [
            `Hold on, is that a real Glacier Aurora Prism gleaming in your satchel, ${player}?! You climbed past Glacier Hiker Ingrid all the way up the northwest ridge for it!`,
            "Look at those clear teal ribbons dancing through the crystal. You just saved every mountaineer on Frostspire Peaks!",
          ],
        };
      }

      return {
        speaker: "Mountain Guide Freya",
        role: "Frostspire Trail Guide",
        portraitId: "guide_freya",
        lines: [
          `Bundle up tight, ${player}! I'm Mountain Guide Freya, and I keep the snow trails clear out past our East Outpost Gate.`,
          "I need one rare Glacier Aurora Prism to relight our blizzard guide lantern so climbers never lose the ridge in whiteouts.",
          "Glacier Hiker Ingrid swears a prism glows along the northwest Starlight Shrine ridge. Fetch it for me and I'll share my best summit gear!",
        ],
      };
    }

    case "npc_c1_ares": {
      const hasCrown = hasBadge(state, "badge_starfall");
      const sealsFound = ["col_c1_sun_seal", "col_c1_moon_seal", "col_c1_comet_seal"].filter(
        (id) => state.collectedItems.includes(id),
      ).length;

      if (hasCrown) {
        return {
          speaker: "Professor Ares",
          role: "Lead Field Researcher",
          portraitId: "prof_ares",
          lines: [
            `Starfall Champion ${player}! I still get chills thinking about that six Wildling championship clash against Captain Rook beneath the Astrolabe Spire!`,
            "Even Rook admitted you unlocked the sky roads the right way, through trust and curiosity instead of brute force. Look out past the golden horizon: the Skybound Isles, The Sunken Atoll, Echo Marshes, and Starfall Crater are waiting for Chapter Two!",
          ],
        };
      }

      if (sealsFound >= 3) {
        return {
          speaker: "Professor Ares",
          role: "Lead Field Researcher",
          portraitId: "prof_ares",
          lines: [
            `Whoa, all three Constellation Seals singing together in your pack, ${player}! The northern Starfall Dais Constellation Barrier just parted wide open!`,
            `Captain Rook is waiting beneath the monumental Astrolabe Spire with a full six Wildling team led by a Dragon sovereign. Bring Ice, Fairy, and Dragon counters, and show him what a true Beacon Town explorer can do!`,
          ],
        };
      }

      if (sealsFound > 0) {
        return {
          speaker: "Professor Ares",
          role: "Lead Field Researcher",
          portraitId: "prof_ares",
          lines: [
            `Amazing progress above the clouds, ${player}! You already awakened ${sealsFound} of the 3 Constellation Seals!`,
            "Remember, Starfall Citadel is wide open: sweep Sunburst Cloister to the west, Prism Observatory to the east, and Central Skycourt straight ahead in any order you like, and peek out onto the outer cloud ledges for rare Wildlings and ancient tablets!",
          ],
        };
      }

      return {
        speaker: "Professor Ares",
        role: "Lead Field Researcher",
        portraitId: "prof_ares",
        lines: [
          `Look around you, ${player}! We are standing on Cloudgate Landing at the gates of Starfall Citadel, floating right above the silver Veil!`,
          "Captain Rook already climbed north toward The Starfall Dais, yet the ancient Constellation Barrier sealed the summit behind three scattered seals: Sun in the west, Moon in the east, and Comet straight ahead.",
          `Explore the three terraces in any order, chat with Archivist Celeste and Cloudsmith Orin here inside the landing walls, and keep an eye out for ${rival.name} and brand new Dragon Wildlings!`,
        ],
      };
    }

    case "npc_c1_celeste": {
      const tabletCount = countCollectedByItemId(state, "starfall_tablet");
      const tabletsClaimed = state.claimedQuests.includes("q_c1_lore_tablets");
      const hasCrown = hasBadge(state, "badge_starfall");

      if (hasCrown && tabletsClaimed) {
        return {
          speaker: "Archivist Celeste",
          role: "Citadel Lore Archivist",
          portraitId: "archivist_celeste",
          lines: [
            `Starfall Champion ${player}! With all three Starfall Lore Tablets translated and the Starfall Crown shining on your coat, the mystery of the Veil is solved at last!`,
            "Our sky charts now point straight toward four outer horizons waiting beyond the cloud sea: the Skybound Isles, The Sunken Atoll, Echo Marshes, and Starfall Crater.",
          ],
        };
      }

      if (tabletCount >= 3 && !tabletsClaimed) {
        return {
          speaker: "Archivist Celeste",
          role: "Citadel Lore Archivist",
          portraitId: "archivist_celeste",
          lines: [
            `Hold everything, ${player}! You actually found all three Starfall Lore Tablets tucked on the outer ledges and Central Overlook?!`,
            "Let me read the comet glyphs right now! They explain the exact night the Starfall cracked the Grand Compass and why these floating arches were built!",
          ],
        };
      }

      if (tabletCount > 0) {
        const remaining = 3 - tabletCount;
        return {
          speaker: "Archivist Celeste",
          role: "Citadel Lore Archivist",
          portraitId: "archivist_celeste",
          lines: [
            `Fascinating finds, ${player}! You already hold ${tabletCount} Starfall Lore Tablet${tabletCount === 1 ? "" : "s"} in your satchel!`,
            `Search the Southwest Secret Ledge, Southeast Secret Ledge, and Central Overlook for ${remaining} more tablet${remaining === 1 ? "" : "s"} so we can piece together why the Starfall truly happened.`,
          ],
        };
      }

      return {
        speaker: "Archivist Celeste",
        role: "Citadel Lore Archivist",
        portraitId: "archivist_celeste",
        lines: [
          `Welcome above the Veil, ${player}. I am Archivist Celeste, keeper of Starfall Citadel's quiet sky chronicles.`,
          "Everyone in Beacon Town wonders WHY the Starfall struck generations ago. Three carved Starfall Lore Tablets still rest out on the Southwest Secret Ledge, Southeast Secret Ledge, and Central Overlook.",
          "Bring all three tablets back to me and I will translate the true history of the Citadel, plus reward you well for charting thirty unique Wildlings in your Field Atlas!",
        ],
      };
    }

    case "npc_c1_orin": {
      const shardCount = countCollectedByItemId(state, "sky_starlight_shard");
      const shardsClaimed = state.claimedQuests.includes("q_c1_sky_shards");
      const hasCrown = hasBadge(state, "badge_starfall");

      if (shardsClaimed) {
        return {
          speaker: "Cloudsmith Orin",
          role: "Sky Forge Artisan",
          portraitId: "cloudsmith_orin",
          lines: [
            hasCrown
              ? `Every skyway brazier on Cloudgate Landing burns twice as bright with your Sky Starlight Shards, Champion ${player}!`
              : `Those three Sky Starlight Shards have my anvil singing clear across the cloud sea, ${player}!`,
            "Remember a sky forge tip before facing Dragon guardians: Fire, Water, Grass, and Electric bounce right off their scales, so lean on Ice, Fairy, or Dragon moves!",
          ],
        };
      }

      if (shardCount >= 3) {
        return {
          speaker: "Cloudsmith Orin",
          role: "Sky Forge Artisan",
          portraitId: "cloudsmith_orin",
          lines: [
            `Aha! Hear that clear glass chime in your pack, ${player}?! You brought back all three Sky Starlight Shards!`,
            "My cloud forge has been waiting generations for starlight crystal this pure!",
          ],
        };
      }

      if (shardCount > 0) {
        const remaining = 3 - shardCount;
        return {
          speaker: "Cloudsmith Orin",
          role: "Sky Forge Artisan",
          portraitId: "cloudsmith_orin",
          lines: [
            `Good eye out on the marble spans, ${player}! You already picked up ${shardCount} Sky Starlight Shard${shardCount === 1 ? "" : "s"}!`,
            `Bring me ${remaining} more from the Sunburst, Prism, and Central Skycourt terraces and I'll pack your bag with my best sky forge supplies.`,
          ],
        };
      }

      return {
        speaker: "Cloudsmith Orin",
        role: "Sky Forge Artisan",
        portraitId: "cloudsmith_orin",
        lines: [
          `Welcome to Cloudgate Landing, ${player}! I'm Cloudsmith Orin, keeping these floating marble balustrades and star braziers steady in the wind!`,
          "Three radiant Sky Starlight Shards drifted loose onto the Sunburst, Prism, and Central Skycourt terraces when the Grand Compass woke up.",
          "Fetch all three for my sky forge and I'll trade you a hefty bundle of Coins, XP Berries, and Tonics!",
        ],
      };
    }

    default:
      return {
        speaker: "Frontier Explorer",
        role: "The Wildreach",
        lines: [
          `Good seeing another Institute explorer out on the trail, ${player}!`,
          "Rest your Wildlings by a campfire when things get rough, and keep an eye out for tucked away supply chests.",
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
          "Whoa, hold up, rookie! Professor Ares stationed me out here to check every new explorer before they hike down to Pebblebrook Creek.",
          "My Puffowl and I have been running wind sprints between these birches all morning. Let's see how your squad handles its first real trainer clash!",
        ],
        victoryLines: [
          `Oof, your Wildlings pack way more punch than I expected, ${player}!`,
          "You're definitely ready for the valley road. Go see what Bridgekeeper Owen thinks of that team!",
        ],
        defeatLines: [
          "Haha, gotcha! Don't sweat it, almost every rookie trips on their first trail check.",
          "Run back to Bramwell's campfire in Beacon Town to top off your HP, then come take another swing at me!",
        ],
        postDefeatLines: [
          "Bridgekeeper Owen holds Pebblebrook Bridge down south, and he takes bridge security way more seriously than I do.",
          "Catch a couple more species in the tall grass before you head down there. Variety wins fights!",
        ],
      };

    case "tr_r1_nia":
      return {
        introLines: [
          "Hey! How'd you even spot my secret birch overlook? Nobody ever looks behind these ferns!",
          "Rule of the ridge: if you want a peek inside my supply chest, you've got to beat my forest squad first.",
        ],
        victoryLines: [
          "Alright, alright, fair and square! Your team doesn't mess around.",
          "The chest by the ferns is all yours. Go grab whatever goodies are hiding in there!",
        ],
        defeatLines: [
          "Told you nobody beats me on my own birch ridge!",
          "Take a breather back at camp and hike up again whenever you want round two.",
        ],
        postDefeatLines: [
          "Psst, did you see Pippa's red satchel over by that fallen mossy log?",
          "A wild Twigkin popped out of the leaves like a jack in the box and she bolted straight back to town!",
        ],
      };

    case "tr_r1_west_scout":
      return {
        introLines: [
          "Well I'll be! Another explorer who actually wandered all the way out to Far West Birch Hollow!",
          "I track rare critters out here where the birch canopy gets thick. Let's see if your squad has what it takes for the deep woods!",
        ],
        victoryLines: [
          `Now that is real trail sense, ${player}. Didn't waste a single turn.`,
          "Check the grass just south of this glade, by the way. There's a glowing Ancient Survey Marker half buried in the clover!",
        ],
        defeatLines: [
          "The outer woods bite back, huh? Even longtime scouts get caught off guard out here.",
          "Warm up by the Beacon Town campfire and trek back out whenever you want a rematch.",
        ],
        postDefeatLines: [
          "Make sure you scoop up that glowing Ancient Survey Marker nearby for Professor Ares.",
          "Between the Northwest Timberline and this hollow, the western border hides some seriously cool Wildlings.",
        ],
      };

    case "tr_r1_owen":
      return {
        introLines: [
          "Hold your boots right there, explorer. I built half the stone arches on Pebblebrook Bridge myself, and I don't let half baked teams cross into the rough hills.",
          "Show me your squad can hold the line, and the bridge is yours!",
        ],
        victoryLines: [
          `Steady footing and sharp calls, ${player}. You earned every plank of Pebblebrook Bridge.`,
          "Keep your eyes peeled up by the Old Windmill to the east, though. Folks in purple scarves were swarming that hill ten minutes ago.",
        ],
        defeatLines: [
          "Bridge stays closed until somebody can crack my defense!",
          "Train a bit in Birchlight Meadow, warm up by the campfire, and try me again.",
        ],
        postDefeatLines: [
          `${rival.name} tore across my bridge right ahead of you, yelling that nobody in Beacon Town could keep up with ${rival.obj}.`,
          "Go check on Old Miller Hale's windmill to the east. Those Stray Crown troublemakers look up to no good.",
        ],
      };

    case "tr_r1_south_ranger":
      return {
        introLines: [
          "Hey, nice hike! Hardly anybody bothers climbing past Pebblebrook Bridge all the way down to the Southern Bluffs.",
          "I'm Bluff Scout Kira. The wind up here separates casual strolls from real teams, so let's see what yours can do!",
        ],
        victoryLines: [
          `Whoa, your Wildlings didn't even blink up on the cliff edge, ${player}!`,
          "Walk a few paces down the bluff rim and grab that glowing Ancient Survey Marker for your map!",
        ],
        defeatLines: [
          "High ground belongs to my rocky squad! Nothing shakes them on these cliffs.",
          "Rest up by a campfire and march back south whenever you want another go!",
        ],
        postDefeatLines: [
          "That Ancient Survey Marker on the bluff rim is one of four marking the corners of Sunmeadow Valley.",
          "Wild Gritclaw and Pebblit love sunbathing on these warm ledges, so keep your Capture Orbs handy.",
        ],
      };

    case "tr_r1_rival1":
      return {
        introLines: [
          `Took you long enough, ${player}! I blew past Bridgekeeper Owen ten minutes ago!`,
          "Turns out some purple scarf raiders called the Stray Crown jammed up the Old Windmill. I'm about to kick them off the hill and take the trail myself.",
          "Figured I'd warm up on your rookie squad first. Let's see if you even figured out how to battle yet!",
        ],
        victoryLines: ["I let you win!", "Quit smiling. See ya, nerd!"],
        defeatLines: ["Wait, that was your WHOLE team?", "I was just warming up! See ya, nerd!"],
        postDefeatLines: [
          "The Old Windmill is right up the eastern slope. Deal with those Stray Crown clowns if you can handle them.",
          "Don't drag your feet, either. Word is there are ancient ruins up past the northern ridge, and I'm calling dibs first!",
        ],
      };

    case "tr_r1_grunt1":
      return {
        introLines: [
          "Hey! Turn around, Institute kid! The Stray Crown closed this hill for official syndicate business!",
          "Lieutenants Bram and Trix are pulling the Sunstone Key out of the mill wall, and nobody gets past me!",
        ],
        victoryLines: [
          "Gah! How did an Institute rookie blow straight through my whole squad?!",
          "Bram! Trix! We've got a problem coming up the hill!",
        ],
        defeatLines: [
          "Heh! Nobody gets past the Stray Crown on my shift!",
          "Go patch up your team and stay off our turf!",
        ],
        postDefeatLines: [
          "Fine, fine, walk right past me then!",
          "Let's see how tough you feel once Bram and Trix drop the hammer by the mill door.",
        ],
      };

    case "tr_r1_bram_trix":
      return {
        introLines: [
          "Bram: One more tug, Trix, and this glowing Sunstone Key pops straight out of the stonework!",
          "Trix: Quit yelling our whole plan out loud, Bram! There's an Institute kid standing right behind us!",
          "Bram: Oh! Hey! Captain Rook ordered the Stray Crown to grab every ancient Way Stone in the Wildreach, starting right here!",
          "Trix: Unbelievable. Just battle the rookie before you spill our lunch order too!",
        ],
        victoryLines: [
          "Bram: No way! One Beacon Town kid just flattened BOTH of us?!",
          "Trix: Grab your gear and fall back, Bram! Leave the Sunstone Key, our main crew is already moving on Driftglass Coast!",
          "Trix: Enjoy your little win, kid. Next time we won't underestimate an Institute rookie!",
        ],
        defeatLines: [
          "Bram: Boom! That's Stray Crown muscle right there!",
          "Trix: Head back to camp, rookie. Come back if you feel like losing a second time.",
        ],
        postDefeatLines: [
          "Bram: Don't get smug just because you got the Sunstone Key back!",
          "Trix: Quiet, Bram. Climb Sunstone Ridge if you're feeling brave, kid. Something way tougher than us sits up in those northern ruins.",
        ],
      };

    case "tr_r1_tessa":
      return {
        introLines: [
          "Whew, steep hike up Sunstone Ridge, right? Thin air, sharp rocks, and zero room for lazy footwork.",
          "My ridge team loves a good climb and an even better clash. Catch your breath and let's go!",
        ],
        victoryLines: [
          "Now that was a workout! Your Wildlings handle pressure like old pros.",
          "Keep an eye on the rocky ledges around this plateau, by the way. Three glowing Sunberries sprout right up here!",
        ],
        defeatLines: [
          "Hah, the ridge crew holds the high ground today!",
          "Patch up your team and hike back up anytime you want a cliffside rematch.",
        ],
        postDefeatLines: [
          "You can spot Beacon Town's Grand Compass gleaming like a tiny coin from up here!",
          "Ranger Cole guards the stone steps further north. Bring your A game if you want to see what's behind him.",
        ],
      };

    case "tr_r1_cole":
      return {
        introLines: [
          "Just past these mossy steps lies the Moss Courtyard, Warden Rowan's ancient Sanctum.",
          "Rowan doesn't waste time on half ready challengers. Let's see if your squad can handle Sanctum pressure!",
        ],
        victoryLines: [
          `Clean win, ${player}! Yeah, you're definitely ready for the Courtyard.`,
          "Step onto both glowing mossy rune plates inside to raise the stone bridge up to Warden Rowan's dais!",
        ],
        defeatLines: [
          "Close scrap, just not quite sharp enough to reach the Sanctum yet!",
          "Rest up, drill on Sunstone Ridge, and come back ready to break through.",
        ],
        postDefeatLines: [
          "Don't forget to step onto both glowing mossy rune plates inside the courtyard.",
          "Warden Rowan's squad will test every habit you've built. Go earn that Sunleaf Badge!",
        ],
      };

    case "tr_r1_fern":
      return {
        introLines: [
          "Welcome to the Moss Courtyard! Every challenger answers to the Sanctum apprentices first.",
          "Step lightly on the ancient stones, then show me if your team can keep up with mine!",
        ],
        victoryLines: [
          "Crisp calls and zero hesitation! You read my opening clean.",
          "Step onto the glowing mossy rune plates to wake the bridge to Warden Rowan's central dais.",
        ],
        defeatLines: [
          "Hold your footing and come back sharper!",
          "These old stones aren't going anywhere while you train.",
        ],
        postDefeatLines: [
          "Sanctum tip: Fire and Flying moves slice right through Grass Wildlings in here.",
          "Light both glowing moss plates so Warden Rowan knows you're ready.",
        ],
      };

    case "tr_r1_jasper":
      return {
        introLines: [
          "Warden Rowan watches every duel from the central dais right behind me.",
          "Think your squad can crack Sunmeadow's sturdiest defense? Let's find out!",
        ],
        victoryLines: [
          "Well fought! You punched right through my guard without blinking.",
          "Step on up to the central dais. Warden Rowan is waiting for you!",
        ],
        defeatLines: [
          "Good grit, explorer! You're getting sharper every round.",
          "Heal up by the campfire and come test my formation again.",
        ],
        postDefeatLines: [
          "Warden Rowan's Grass squad is patient, tough, and hits way harder than it looks.",
          "Make sure both mossy rune plates are glowing before you step up to the dais.",
        ],
      };

    case "tr_r1_rowan":
      return {
        introLines: [
          `Welcome to the Moss Courtyard, ${player}. I am Warden Rowan, keeper of Sunmeadow's ancient Sanctum.`,
          "Any tree can grow fast in fair weather. True strength is what holds when the wind turns sharp.",
          "Step onto the dais, and show me if you've earned the Sunleaf Badge!",
        ],
        victoryLines: [
          `Well earned, ${player}. Calm reads, fearless calls, and real heart. The Sunleaf Badge is yours!`,
          "Take the Tideglass Way Key as well. Carry it east to the Coastline Way Arch, part the silver Veil, and claim the road to Driftglass Coast!",
        ],
        defeatLines: [
          "A brave stand, challenger. Even the tallest oak needs a few storms to harden its grain.",
          "Rest at camp, train along Sunstone Ridge, and step back onto my dais whenever you're ready.",
        ],
        postDefeatLines: [
          "Your Sunleaf Badge proves you can stand with the frontier's finest. Beacon Town is going to cheer loud when you walk back in.",
          "Carry the Tideglass Way Key east to the Coastline Way Arch whenever you're ready for Driftglass Coast.",
        ],
      };

    // ============ REGION 2: DRIFTGLASS COAST ============
    case "tr_r2_sammy":
      return {
        introLines: [
          "Whoa there, mainlander! My Wildlings and I own every tidepool in Shellwind Cove!",
          "If you want onto the Sea Stack Causeway, you've gotta beat the undisputed king of the jetty first!",
        ],
        victoryLines: [
          "Wiped out! Okay, okay, guess you really did earn that Sunleaf Badge!",
          "Alright, hotshot, the Sea Stack Causeway is all yours!",
        ],
        defeatLines: [
          "Reeled you straight in! Nobody knocks my tidepool squad off the jetty!",
          "Go dry off at the Saltpray Post campfire and come back for round two.",
        ],
        postDefeatLines: [
          "Watch your hat out on the Sea Stack Causeway! The sea gusts hit sideways out there.",
          "Sailor Scout Juno guards the middle bridge ahead, and she does not blink.",
        ],
      };

    case "tr_r2_leo":
      return {
        introLines: [
          "Nice spot under the sea glass arch, huh? I come down here between low tides to look for treasures and pick tough fights.",
          "Eyeing that coastal supply chest behind me? Beat my squad and it's yours!",
        ],
        victoryLines: [
          "Fair fight! Go crack open that chest, you earned whatever's inside.",
          "Keep an eye on the sandy tidepools around Shellwind Cove for glowing driftglass shards too!",
        ],
        defeatLines: [
          "Tidepool squad holds the beach today!",
          "Rest up at Saltpray Post and swing back whenever you want another round.",
        ],
        postDefeatLines: [
          "Coastal tip: Electric and Grass moves make quick work of Water Wildlings out here.",
          "Found all four turquoise driftglass shards for Pippa's boardwalk lanterns yet?",
        ],
      };

    case "tr_r2_juno":
      return {
        introLines: [
          "Plant your boots, challenger! The wind out on the Sea Stack Causeway knocks careless explorers straight back to shore.",
          "Show me your team can hold steady in a real coastal clash before you cross my bridge!",
        ],
        victoryLines: [
          "Rock solid! You didn't budge an inch out here.",
          `Heads up: ${rival.name} just tore past here toward the eastern headland looking super fired up!`,
        ],
        defeatLines: [
          "The squall took that round! Even old sailors regroup after a heavy wave.",
          "Heal up back at Saltpray Post and come back swinging!",
        ],
        postDefeatLines: [
          "Smuggler's Tidecave drops straight down south of the causeway overlook.",
          "We spotted Stray Crown raiders in purple scarves sneaking a skiff inside earlier.",
        ],
      };

    case "tr_r2_eli":
      return {
        introLines: [
          "Salty wind in your face and a front row view of the Leaning Lighthouse across the surf. Doesn't get much better than this, right?",
          "Only thing that makes this cliff better is a good Wildling clash. You in?",
        ],
        victoryLines: [
          "Whoa, tough squad! You battle like you grew up on these cliffs.",
          "Go snag that hidden supply chest tucked over by the sea rock. All yours!",
        ],
        defeatLines: [
          "Good scrap! My cliffside team dug in and held firm today.",
          "Saltpray Post's campfire will patch your squad up whenever you want a rematch.",
        ],
        postDefeatLines: [
          "The Leaning Lighthouse beam went completely dark right after lunch.",
          "I'd bet my favorite brass compass the Stray Crown stashed that Prism down inside Smuggler's Tidecave.",
        ],
      };

    case "tr_r2_rival2":
      return {
        introLines: [
          `Oh great, you again, ${player}! Wait, how did you already get through the Coastline Way Arch?!`,
          "Don't get the wrong idea! I had those Stray Crown raiders down in Smuggler's Tidecave totally handled. I did NOT need backup!",
          "Before we drag that Lighthouse Prism out of there, let me show you what a real explorer can do!",
        ],
        victoryLines: ["I had sand in my shoe! That one doesn't count.", "Last one to the lighthouse is a rotten egg!"],
        defeatLines: ["You know what moves faster than you?", "The tide. Later, slowpoke!"],
        postDefeatLines: [
          "Smuggler's Tidecave is right down the southern slope. Knock Lieutenant Trix out of there and don't slow me down!",
          "Once that Prism is back, race you to the top of Captain Mara's Leaning Lighthouse!",
        ],
      };

    case "tr_r2_grunt2":
      return {
        introLines: [
          "Hey! Back away from Smuggler's Tidecave, Institute scout! This cove is Stray Crown property now!",
          "Our skiff is loaded, the tide is rising, and Lieutenant Trix told us to toss any snoops right back onto the boardwalk!",
        ],
        victoryLines: [
          "Ack! How'd you tear through my whole crew so fast?!",
          "Lieutenant Trix! That kid from the windmill just crashed our sea blockade!",
        ],
        defeatLines: [
          "Back to the boardwalk with you!",
          "Nobody slips past the Stray Crown sea watch!",
        ],
        postDefeatLines: [
          "Lieutenant Trix is right inside the tidecave guarding the Lighthouse Prism.",
          "Good luck getting past her coastal crew. She's in a real mood today.",
        ],
      };

    case "tr_r2_trix":
      return {
        introLines: [
          `Well, well. Look what the tide dragged in. Our favorite Institute pest from the windmill, ${player}!`,
          "We grabbed Captain Mara's Lighthouse Prism so nobody wakes the Canopy Way Arch before Captain Rook locks down the redwoods.",
          "My skiff is loaded, Bram isn't here to spoil my rhythm, and my coastal squad does NOT lose twice. Let's go!",
        ],
        victoryLines: [
          "Tch! Again?! How did you cut straight through my whole coastal crew?!",
          "Fine, keep the shiny rock! Bram, untie the skiff, we're heading north for Whispering Canopy!",
          "Captain Rook is already moving on the redwoods, kid, and he isn't half as playful as I am. Trix, out!",
        ],
        defeatLines: [
          "Hah! Outclassed! Nobody wrecks a Stray Crown job twice!",
          "Patch up at Saltpray Post and come back if you dare.",
        ],
        postDefeatLines: [
          "Carry that Lighthouse Prism north to Captain Mara's Leaning Lighthouse.",
          "Trust me, Captain Rook is going to know your name by the time you hit Whispering Canopy.",
        ],
      };

    case "tr_r2_nadia":
      return {
        introLines: [
          "You pried the Lighthouse Prism straight out of Stray Crown hands? Every sailor in the cove is cheering your name!",
          "Still, Captain Mara's house rule stands: nobody climbs onto the Leaning Lighthouse plaza without getting past me first. Ready?",
        ],
        victoryLines: [
          "Clean win! Your squad hits like a breaker wave!",
          "Align both crystal mirror pedestals around the plaza to ignite the beacon, then head up to Captain Mara!",
        ],
        defeatLines: [
          "Ooh, close one! Your squad is right on the edge of Lighthouse ready.",
          "Rest up back at Saltpray Post and take another crack at me!",
        ],
        postDefeatLines: [
          "Turn both crystal mirror pedestals around the Leaning Lighthouse to fire up the beam.",
          "Captain Mara is up on the lantern deck, grinning like a shark and ready to go all out!",
        ],
      };

    case "tr_r2_penn":
      return {
        introLines: [
          "All hands on deck! Welcome aboard the crookedest, toughest coastal Sanctum in the Wildreach!",
          "Get past my crew, line up the crystal mirrors, and earn your climb up the tower!",
        ],
        victoryLines: [
          "Aye, now THAT'S proper deck fighting! Up toward the lantern you go!",
          "Make sure both crystal mirrors are blazing so Captain Mara's beam locks in!",
        ],
        defeatLines: [
          "Rough seas today! Keep your knees bent and come back swinging!",
          "Saltpray Post's campfire will get your crew shipshape in no time.",
        ],
        postDefeatLines: [
          "Captain Mara's squad hits like an ocean squall. Don't blink up there!",
          "Align both crystal mirrors to open the final clash on the lantern deck.",
        ],
      };

    case "tr_r2_cora":
      return {
        introLines: [
          "A good navigator reads the storm clouds long before the first drop of rain hits the deck.",
          "One last mirror beam to line up. Show me your squad can steer through rough water!",
        ],
        victoryLines: [
          "Smooth sailing and sharp timing! The lantern deck is wide open!",
          "Captain Mara is waiting right ahead. Give her a match she'll brag about for years!",
        ],
        defeatLines: [
          "Tough run, challenger! Rework your chart and take another shot at the deck.",
          "You've got real sea grit, I'll give you that.",
        ],
        postDefeatLines: [
          "Captain Mara never pulls punches for anybody, badge or no badge.",
          "Keep Electric and Grass moves ready for her Water Wildlings.",
        ],
      };

    case "tr_r2_mara":
      return {
        introLines: [
          `Hahaha! Welcome aboard the Leaning Lighthouse, ${player}! Mind the tilt, it keeps the rookies awake!`,
          "You walked into Smuggler's Tidecave and ripped my Prism right back from the Stray Crown. That takes real backbone!",
          "Hope your squad brought their sea legs, because my coastal crew hits like a king tide. Let's battle!",
        ],
        victoryLines: [
          `What a storm! You sailed straight through my strongest crew without flinching once, ${player}!`,
          "Take the Tidecrest Badge and the Canopy Way Key! That northern arch leads straight into the giant redwoods of Whispering Canopy!",
          "And tell Beacon Town I'm shipping coastal timber through the arch to build them a proper Ferry Pier in your honor!",
        ],
        defeatLines: [
          "Hahaha, fierce grit, kid! Now THAT'S what I call a lighthouse brawl!",
          "Catch your breath by the campfire at Saltpray Post and climb right back up for round two!",
        ],
        postDefeatLines: [
          "Two Frontier Badges gleaming, Beacon Town's Ferry Pier going up, and the Canopy Way Arch humming! Not a bad week's work!",
          "Fair winds wherever the Veil parts next, explorer!",
        ],
      };

    // ============ REGION 3: WHISPERING CANOPY ============
    case "tr_r3_ivy":
      return {
        introLines: [
          "Check your knots, climber! Once you step past Fernhollow, the moss roots climb straight into wild redwood sky.",
          "Nobody heads up my ropes without proving their team won't wobble in the heights!",
        ],
        victoryLines: [
          `Clean footing and fearless calls, ${player}! You move like you were born in the branches.`,
          "The root trail up to Lantern Boughs is all yours!",
        ],
        defeatLines: [
          "The redwoods took this round! Even veteran climbers slip on wet moss now and then.",
          "Rest up at Fernhollow Camp right behind you and climb back for a rematch!",
        ],
        postDefeatLines: [
          "Mushroom Scout Bramble watches the upper rope bridges ahead. Watch out for his Poison and Bug tricks!",
          "Peek around the mossy roots while you hike too. Glowing Firefly Jars love hiding right under the ferns.",
        ],
      };

    case "tr_r3_mae":
      return {
        introLines: [
          "Shhh, step softly through these western ferns. Rare glowcaps and amber beetles nest right beneath these roots.",
          "If you're going to march through my botanical grove, at least let me study how your team handles my forest specimens!",
        ],
        victoryLines: [
          "Fascinating! Your Wildlings adapt faster than any grove creature in my field ledger.",
          "Check deeper past these western ferns if you're hunting for Sketcher Pip's lost sketchbook. A cheeky Snapbud ran off that way!",
        ],
        defeatLines: [
          "My canopy specimens held the undergrowth!",
          "Rest up at Fernhollow Camp and bring fresh tactics next time!",
        ],
        postDefeatLines: [
          "Quick field note: Poison moves hit both Grass and Fairy Wildlings super hard.",
          "Watch out for Saplet too. That sticky amber shell shrugs off careless hits.",
        ],
      };

    case "tr_r3_orin":
      return {
        introLines: [
          "Quiet footsteps in deep twilight moss. Not many explorers ever follow the roots this far northwest into Mossveil Hollow!",
          "My canopy trackers love testing teams that stray off the main rope trail. Show me how your squad handles the deep woods!",
        ],
        victoryLines: [
          `Sharp eyes and fearless calls, ${player}! Your Wildlings cut straight through the hollow mist.`,
          "Keep pushing northwest toward the glowing roots and you will find the ancient Mossveil Root Shrine.",
        ],
        defeatLines: [
          "The deep redwood shadows took this round!",
          "Rest up at Fernhollow Camp and hike back into Mossveil Hollow whenever you want a rematch.",
        ],
        postDefeatLines: [
          "The ancient Mossveil Root Shrine sits just northwest of my post, glowing soft emerald beneath the roots.",
          "Heard someone left a heavy Redwood Rope Pulley resting right beside the shrine stones!",
        ],
      };

    case "tr_r3_bramble":
      return {
        introLines: [
          "Whoa there, high flyer! Welcome up to the Lantern Boughs!",
          "Heard you brought two Badges all the way from the coast. Let's see how they hold up against my spore and lantern squad!",
        ],
        victoryLines: [
          `Right through my guard! Okay, those two Badges were definitely no fluke, ${player}!`,
          "The hanging bridges ahead are clear, though keep your head on a swivel. Stray Crown scouts swarmed onto the Lantern Pillars!",
        ],
        defeatLines: [
          "Tangled right up in canopy mist!",
          "Patch up down at Fernhollow Camp and climb back up for round two!",
        ],
        postDefeatLines: [
          "Purple scarves everywhere across the Lantern Pillars east of here.",
          "Those Stray Crown raiders are draining the bough lanterns dry. Somebody needs to bounce them off the walkways!",
        ],
      };

    case "tr_r3_orlo":
      return {
        introLines: [
          "Haha, someone actually found my secret eastern bough perch! Took me three weeks just to find a spot this glowy!",
          "I travel the whole Wildreach collecting Wildlings that light up the dark. Let's turn these branches into a lantern show!",
        ],
        victoryLines: [
          "Blinding brilliance! Your squad outshone my entire glowing collection!",
          "Grab whatever treasure is sitting out on this high perch. You earned it!",
        ],
        defeatLines: [
          "Dazzled by the glow! My lantern crew never dims!",
          "Rest up down in Fernhollow and climb back whenever you want another bright clash!",
        ],
        postDefeatLines: [
          "Canopy secret: Dark moves tear right through Ghost and Psychic Wildlings in Firefly Hollow!",
          "Watch out for wild Wispoot drifting between the twilight branches too.",
        ],
      };

    case "tr_r3_grunt3a":
      return {
        introLines: [
          "Freeze right there, Institute snooper! The Lantern Pillars belong to the Stray Crown now!",
          "Lieutenants Bram and Trix are siphoning the ancient lantern cores for Captain Rook, and you're not crossing this bridge!",
        ],
        victoryLines: [
          "Gah! How do you keep slipping past our patrols?!",
          "Blow the whistle! That Institute kid is storming the pillars!",
        ],
        defeatLines: [
          "Heh! Stay down on the mossy floor where rookies belong!",
          "Nobody messes with a Stray Crown sky operation!",
        ],
        postDefeatLines: [
          "Go on then! Our second guard and both Lieutenants are right across the span!",
          "Captain Rook's real move is already rolling toward Cindersteppe Basin anyway.",
        ],
      };

    case "tr_r3_grunt3b":
      return {
        introLines: [
          "You got past the first bridge guard? Big mistake, kid!",
          "Bram and Trix evolved their entire squad after the coast, and I'm softening your team up right now!",
        ],
        victoryLines: [
          "No way! My whole canopy patrol knocked flat in minutes!",
          "Lieutenants Bram and Trix, the Institute challenger broke through!",
        ],
        defeatLines: [
          "Haha! Stopped cold on the high walkway!",
          "Climb back down to camp and stay out of Stray Crown business!",
        ],
        postDefeatLines: [
          "Bram and Trix are waiting right past me with Barklynx, Sapfang, Sporemaw, and Glaivewing.",
          "Hope you brought your sharpest squad, because Trix is furious.",
        ],
      };

    case "tr_r3_bram_trix3":
      return {
        introLines: [
          `Trix: Look who climbed all the way up the redwoods, Bram. Our favorite Beacon Town headache, ${player}!`,
          "Bram: Hahaha, awesome timing! We trained non stop after Driftglass Coast, and EVERY Wildling on our belt evolved!",
          "Trix: Captain Rook needs these Canopy Lantern cores to crack open Cindersteppe Basin. We are NOT losing to you three times in a row. Attack!",
        ],
        victoryLines: [
          "Bram: Wait, WHAT?! Even our evolved squad couldn't stop this kid?!",
          "Trix: Enough! Drop the siphon gear and fall back to Cindersteppe Basin, Bram! Move!",
          `Trix: Enjoy your glowing redwoods while you can, ${player}. Captain Rook is waiting in the mesas ahead, and he shows zero mercy!`,
        ],
        defeatLines: [
          "Bram: Booooom! Payback tastes awesome, rookie!",
          "Trix: That's what evolved Stray Crown power feels like! Regroup and climb back if you dare!",
        ],
        postDefeatLines: [
          "Bram: Keep your shiny pillars! You just got lucky up here!",
          "Trix: Zip it, Bram. Go on to the Treetop Ring, explorer. We'll settle the score in Cindersteppe Basin.",
        ],
      };

    case "tr_r3_rival3":
      return {
        introLines: [
          `Hold up in Firefly Hollow, ${player}! Heard you sent Bram and Trix sprinting off the pillars again.`,
          "Don't think that automatically makes you Beacon Town's top explorer. I hunted the deepest hollows, evolved my strongest partners, and tuned every move on my belt!",
          "Right here under the fireflies, let's settle who deserves to walk into the Treetop Ring first!",
        ],
        victoryLines: ["Fine. You're good. Tell anyone I said that and I'll deny it.", "See ya, nerd!"],
        defeatLines: ["Did you see that? Even the fireflies are clapping for me!", "Eat my dust!"],
        postDefeatLines: [
          "Bridge Ranger Vance guards the final bridge up to the Treetop Ring just northeast of here.",
          "Hey, don't lose to Warden Kael after beating me, alright? Make Beacon Town proud!",
        ],
      };

    case "tr_r3_vance":
      return {
        introLines: [
          "Word already crossed my bridge that you rescued the Lantern Pillars from the Stray Crown!",
          "Still, the wind up on the Treetop Ring doesn't forgive sloppy calls. Show me your nerve before I let you across!",
        ],
        victoryLines: [
          `Sharp, decisive, and totally unshaken, ${player}. The high bridge is open!`,
          "Inside the Treetop Ring, best Acrobat Wren, Scout Alder, and Lantern Keeper Moss to earn Warden Kael's trial.",
        ],
        defeatLines: [
          "The high breeze knocked your squad off balance!",
          "Train among the glowing hollows below and test my bridge again whenever you're set.",
        ],
        postDefeatLines: [
          "All three Treetop Apprentices have to fall before Warden Kael steps onto the ring.",
          "Keep tonics ready. The battles up in the redwoods get fierce!",
        ],
      };

    case "tr_r3_wren":
      return {
        introLines: [
          "Welcome to the highest boughs in Whispering Canopy! I'm Acrobat Wren, and yes, I really do walk the handrail for fun!",
          "Up here in the clouds, lightning reflexes rule the sky. Try keeping up with my high wire squad!",
        ],
        victoryLines: [
          "Whoa, serious reflexes! You answered every swoop without missing a single beat!",
          "Two more Treetop Apprentices stand between you and Warden Kael. Keep soaring!",
        ],
        defeatLines: [
          "Outpaced on the high wire! Speed wins fights up in the branches.",
          "Catch your breath and come back faster!",
        ],
        postDefeatLines: [
          "Watch out for Scout Alder's stubborn defense and Lantern Keeper Moss's sneaky ghostly ambushes!",
          "Warden Kael watches every single clash from the heart of the ring.",
        ],
      };

    case "tr_r3_alder":
      return {
        introLines: [
          "I'm Scout Alder. These ancient redwood crowns have outlasted a thousand storms without cracking.",
          "Let's see if your Wildlings have the bite to break through canopy resilience!",
        ],
        victoryLines: [
          "Clean breakthrough! Your tactics cut straight past my strongest wall!",
          "Warden Kael is going to enjoy testing a challenger with that much poise.",
        ],
        defeatLines: [
          "Deep roots don't bend to a passing gust!",
          "Patch up your squad and test my guard again whenever you're ready.",
        ],
        postDefeatLines: [
          "Sanctum tip: Warden Kael's ace Fernwhisk blends Grass and Psychic power. Bug and Dark moves hit it hard!",
          "Clear all three apprentice duels inside the ring to unlock Kael's trial.",
        ],
      };

    case "tr_r3_moss":
      return {
        introLines: [
          "Warm lantern light casts the sharpest shadows in Firefly Hollow. I am Lantern Keeper Moss.",
          "Step into my spirit and spore squad, and show me your focus doesn't flicker!",
        ],
        victoryLines: [
          "Steady as a beacon flame! You cut straight through every shadow I summoned.",
          "The path to Warden Kael stands wide open. Step forward and shine!",
        ],
        defeatLines: [
          "The twilight mist took that round!",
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
          "You drove the Stray Crown off our Lantern Pillars and bested all three of my Treetop Apprentices with calm, clear focus.",
          "Now let the ancient redwoods witness a five strong canopy clash at full height. Show me your light!",
        ],
        victoryLines: [
          `Magnificent, ${player}! Every lantern in the Treetop Ring shines brighter after a battle like that!`,
          "You've earned the Lantern Badge and the Cinder Way Key! Beyond our northern boughs waits the Cindersteppe Way Arch, opening toward the glowing mesas ahead.",
          "Carry that Lantern Badge back to Beacon Town's Grand Compass ring too. My builders will raise a tall Lantern Watchtower in your name!",
        ],
        defeatLines: [
          "A bold climb, challenger! Very few explorers push my canopy squad that close.",
          "Rest at Fernhollow Camp, sharpen your counters in Firefly Hollow, and ascend my ring again!",
        ],
        postDefeatLines: [
          "Three Frontier Badges gleam on your coat now, and Whispering Canopy rests easy beneath the lanterns.",
          "Carry your light back to Beacon Town's Grand Compass and get ready for Cindersteppe Basin!",
        ],
      };

    // ============ REGION 4: CINDERSTEPPE BASIN ============
    case "tr_r4_kellan":
      return {
        introLines: [
          "Check your boots before stepping past Redrock Outpost! The sandstone floor out in Terracotta Mesas stays hot enough to sizzle careless teams.",
          "I'm Canyon Scout Kellan. Show me three Frontier Badges actually hold up in desert heat!",
        ],
        victoryLines: [
          `Cool nerves and fierce rhythm, ${player}! You didn't even break a sweat out here.`,
          "The sandstone road across the Terracotta Mesas is wide open. Keep an eye on the northwest ledges too!",
        ],
        defeatLines: [
          "The canyon sun won that round! Desert Wildlings hit fast when you blink.",
          "Rest up at the Redrock Outpost campfire right behind you and hike back out stronger!",
        ],
        postDefeatLines: [
          "Bellows Guard Bren watches the Gorge Span bridge east of here, though rumor says its winch handle went missing.",
          "Try climbing northwest toward Mesa Climber Nora and the ancient Sun Mesa Shrine if that gate won't budge.",
        ],
      };

    case "tr_r4_nora":
      return {
        introLines: [
          "Whoa, another climber actually made it up to the northwest Sun Mesa trail! Most explorers turn back at the first dry switchback!",
          "My canyon partners love sparring beneath these towering red spires. Catch your breath and let's clash!",
        ],
        victoryLines: [
          `Serious grit up on the high mesas, ${player}! Your Wildlings climbed straight over my best counters.`,
          "Keep pushing northwest past these sandstone arches to reach the ancient Sun Mesa Shrine!",
        ],
        defeatLines: [
          "High mesa wind belongs to my squad today!",
          "Patch up down at Redrock Outpost and climb right back up for round two!",
        ],
        postDefeatLines: [
          "Look along the ledge north of here for a gleaming piece of Golden Sun Amber for Smith Tavi.",
          "And right beside the Sun Mesa Shrine stones sits the missing Gorge Span Winch Handle!",
        ],
      };

    case "tr_r4_bren":
      return {
        introLines: [
          "Aha! You tracked down the Gorge Span Winch Handle all the way from the Sun Mesa Shrine and cranked my bridge open!",
          "Still, nobody crosses into Amber Gorge without getting past Bellows Guard Bren first. Let's turn up the heat!",
        ],
        victoryLines: [
          `Boom! You punched clean through my forge defense without flinching once, ${player}!`,
          "Amber Gorge stretches right ahead. Rest at the gorge campfire if you need to, because Captain Rook's crew is dug in deep!",
        ],
        defeatLines: [
          "My bellows squad blasted that round wide open!",
          "Cool off at Redrock Outpost and come back with Water or Ground counters!",
        ],
        postDefeatLines: [
          "Stray Crown miners fenced off the whole Amber Gorge quarry north of the bridge.",
          "Watch the southeast ridge trail too. Rumor says they hid their quarry gate seal out past Ridge Tracker Sable.",
        ],
      };

    case "tr_r4_sable":
      return {
        introLines: [
          "Sharp eyes to follow the basalt ledges all the way out to Southeast Basalt Ridge!",
          "Rare Miragynx and venomous Scorpire prowl these dark rocks. Let's see if your squad can handle Cindersteppe's rarest hunters!",
        ],
        victoryLines: [
          `Unbelievable reads, ${player}! You shut down both my Scorpire and Miragynx without losing stride!`,
          "Follow the basalt crest right behind me to snatch the Amber Quarry Gate Seal those Stray Crown scouts stashed up here!",
        ],
        defeatLines: [
          "The wild hunters of Basalt Ridge don't yield easy!",
          "Heal up at the Amber Gorge campfire and trek back up whenever you want a rematch.",
        ],
        postDefeatLines: [
          "Basalt tip: Ground and Water moves hammer Fire and Steel Wildlings across the whole basin.",
          "With that Amber Quarry Gate Seal in hand, Captain Rook's stockade won't keep you out for another second!",
        ],
      };

    case "tr_r4_grunt4a":
      return {
        introLines: [
          "Hold it right there, Institute kid! Captain Rook claimed every amber vein in this gorge for the Stray Crown!",
          "Bram and Trix told us you were stubborn, so I'm stopping you right here before you even reach our stockade!",
        ],
        victoryLines: [
          "Gah! How does one Beacon Town explorer hit like an entire squad?!",
          "Blow the warning horn! That kid is marching straight for the quarry gate!",
        ],
        defeatLines: [
          "Hah! Back across the bridge with you, rookie!",
          "Nobody breaks a Stray Crown quarry line on Captain Rook's watch!",
        ],
        postDefeatLines: [
          "Go stare at our locked stockade gate all you want!",
          "Unless you hike way out to Basalt Ridge past Ridge Tracker Sable for the seal, you aren't getting inside!",
        ],
      };

    case "tr_r4_grunt4b":
      return {
        introLines: [
          "Wait, you actually cracked open the Amber Quarry Stockade Gate?!",
          "No way you're interrupting Captain Rook while he extracts the canyon core! My heavy squad is flattening you right here!",
        ],
        victoryLines: [
          "Argh! Straight through my whole quarry guard?!",
          "Captain Rook! The explorer from Beacon Town just broke into the dig!",
        ],
        defeatLines: [
          "Boom! Stopped cold inside the quarry walls!",
          "Climb back out to the campfire and stay clear of Captain Rook!",
        ],
        postDefeatLines: [
          "Captain Rook is waiting right up on the obsidian dig platform.",
          "He's nothing like Bram and Trix. Bring every ounce of strategy you've got!",
        ],
      };

    case "tr_r4_rook":
      return {
        introLines: [
          `So at last we meet face to face, ${player}. Bram and Trix spoke loudly about the Beacon Town upstart who wrecked three of our operations.`,
          "I am Captain Rook, Commander of the Stray Crown. While your Institute scribbles maps in the dirt, I am claiming the ancient Way Keys to reach Starfall Citadel first.",
          "My lieutenants underestimated you. I will not make their mistake. Step forward and face my full command squad!",
        ],
        victoryLines: [
          `Impressive. Every single report about you fell short of the truth, ${player}.`,
          "You drove back my Scorpire, Nighttalon, Magmadillo, and Infernyx without wavering once. Take this quarry, then.",
          "Our advance team already charted the mountain pass toward Frostspire Peaks. Earn your Emberstone Badge if you can, explorer. We will finish this above the clouds!",
        ],
        defeatLines: [
          "See the difference between my lieutenants and the Commander of the Stray Crown?",
          "Heal your team, sharpen your counters, and return when you are truly ready to challenge me.",
        ],
        postDefeatLines: [
          "The quarry is yours, and the northern trail to The Obsidian Forge stands open before you.",
          "Remember my words when you reach Frostspire Peaks, explorer. Next time, the Starfall Citadel itself will be on the line.",
        ],
      };

    case "tr_r4_rival4":
      return {
        introLines: [
          `Whoa, freeze right there, ${player}! Did you seriously just chase Captain Rook himself out of Amber Gorge?!`,
          "Okay, I'll admit it, that was awesome. Still doesn't mean I'm handing you the Emberstone Badge without a fight!",
          "I caught a Miragynx, evolved my desert squad, and pushed all five of my partners to the limit. Let's settle this right below The Obsidian Forge!",
        ],
        victoryLines: ["Okay, fine, you win the desert too. Don't let it go to your head!", "Beat Torin so I can beat you in Frostspire!"],
        defeatLines: ["Boom! Four regions in and I finally took the crown back!", "Catch up if you can, slowpoke!"],
        postDefeatLines: [
          "Ramp Warden Dante holds the Obsidian Ramp northeast of here, and you'll need the Forge Igniter from East Rim Spire to light his gate.",
          "Go knock Forgemaster Torin off his anvil, alright? I'll see you at the Frostspire Way Arch!",
        ],
      };

    case "tr_r4_dante":
      return {
        introLines: [
          "You drove Captain Rook out of Amber Gorge AND hauled the Obsidian Forge Igniter straight off East Rim Spire!",
          "Before I open the hearth to Forgemaster Torin, show me your squad can handle the blistering draft on my Obsidian Ramp!",
        ],
        victoryLines: [
          `Tempered like masterwork steel, ${player}! The Obsidian Forge welcomes you!`,
          "Inside the sanctum, best Apprentice Ember, Apprentice Flintsmith, and Apprentice Kora, and stoke both Forge Bellows pedestals to face Forgemaster Torin!",
        ],
        defeatLines: [
          "The updraft off the forge sent your squad reeling!",
          "Catch your breath at the Forge Approach campfire right behind you and climb back up!",
        ],
        postDefeatLines: [
          "Remember: clear all three Forge Apprentices AND activate both Forge Bellows pedestals to rouse Forgemaster Torin!",
          "Keep Ground, Water, and Fighting moves sharp inside the hearth.",
        ],
      };

    case "tr_r4_ember":
      return {
        introLines: [
          "Welcome inside The Obsidian Forge! I'm Apprentice Ember, keeper of the smelter flames.",
          "Everything weak burns away in here. Let's test how bright your squad shines under white hot heat!",
        ],
        victoryLines: [
          "Whoa, not even a single scorch mark on your rhythm! Brilliant command!",
          "Pump the Forge Bellows pedestals and clear my fellow apprentices to earn Forgemaster Torin's anvil!",
        ],
        defeatLines: [
          "Too hot beside the smelter today!",
          "Cool off by the approach campfire and bring fresh fire next round!",
        ],
        postDefeatLines: [
          "Water moves douse Fire and Ground partners like Magmadillo fast.",
          "Two more apprentices and two bellows pedestals stand between you and Forgemaster Torin!",
        ],
      };

    case "tr_r4_flintsmith":
      return {
        introLines: [
          "Hear that steady ring of steel on basalt? I'm Apprentice Flintsmith, master of the heavy hammer!",
          "My Anvilon and Clangor shatter sloppy tactics in two swings. Let's see what your squad is forged from!",
        ],
        victoryLines: [
          "Now THAT rang like pure tempered starlight! You cracked my iron line clean open!",
          "Forgemaster Torin is watching from the hearth with a grin ten miles wide!",
        ],
        defeatLines: [
          "Solid steel holds the floor today!",
          "Rest up at camp, tune your counters, and swing back at my anvil!",
        ],
        postDefeatLines: [
          "Forgemaster Torin's ace Anvilon combines Steel and Fighting power. Fire, Ground, and Fighting moves hit it super hard!",
          "Make sure both Forge Bellows pedestals are stoked before stepping up to the central hearth.",
        ],
      };

    case "tr_r4_kora":
      return {
        introLines: [
          "Raw ore only becomes a blade after fire, hammer, and cold quench. I am Apprentice Kora.",
          "You beat the flames and the iron. Now face my balanced forge trio before stepping up to Forgemaster Torin!",
        ],
        victoryLines: [
          "Flawless balance! Not a single crack in your strategy from start to finish!",
          "Stoke both bellows pedestals if you haven't yet, and step right up to Forgemaster Torin!",
        ],
        defeatLines: [
          "So close to masterwork form! One tiny crack cost you that round.",
          "Heal up and step back onto the obsidian floor whenever you're ready!",
        ],
        postDefeatLines: [
          "Forgemaster Torin commands five fully evolved basin powerhouses at full strength.",
          "Bring answers for Fire, Ground, Flying, Rock, Psychic, and Steel types!",
        ],
      };

    case "tr_r4_torin":
      return {
        introLines: [
          `Hahaha! Welcome to the heart of The Obsidian Forge, ${player}! I am Forgemaster Torin, Warden of Cindersteppe Basin!`,
          "You chased Captain Rook clean out of Amber Gorge, stoked both of my ancient bellows, and rang every one of my apprentices like a bell!",
          "Now let the canyon hear what happens when true explorers clash at the anvil. Face my full five Wildling forge squad!",
        ],
        victoryLines: [
          `Bellows and starfire, ${player}! What a glorious ring of steel and flame! You beat my strongest team fair and square!`,
          "Take the Emberstone Badge and the Frost Way Key! Beyond our northern rim stands the Frostspire Way Arch, opening toward the icy summits of Frostspire Peaks!",
          "Carry that Emberstone Badge back to Beacon Town's Grand Compass ring too! I'm sending my finest basalt stones back to raise a master Forge Anvil in your honor!",
        ],
        defeatLines: [
          "Hahaha! Sparks flew clean to the ceiling! What a brawl!",
          "Rest by the Forge Approach campfire, temper your squad one more time, and step right back to my anvil!",
        ],
        postDefeatLines: [
          "Four Frontier Badges gleaming on your coat! Only Frostspire Peaks stands left before the Starfall Citadel!",
          "Carry your Emberstone Badge back to Beacon Town's Grand Compass and brace for the snows ahead!",
        ],
      };

    // ============ REGION 5: FROSTSPIRE PEAKS ============
    case "tr_r5_bjorn":
      return {
        introLines: [
          "Tighten your cloak before stepping past Glacier Watch Outpost! The wind sweeping across Mirrorlake Pass freezes sloppy squads solid.",
          "I'm Trail Scout Bjorn. Show me four Frontier Badges actually hold up in true mountain cold!",
        ],
        victoryLines: [
          `Steady stance and blazing rhythm, ${player}! The frost didn't slow your commands down by a single beat.`,
          "The frozen path across Mirrorlake Pass is open. Check the northwest ridge too if the icebridge crank is missing!",
        ],
        defeatLines: [
          "The mountain frost won this round! Ice Wildlings strike fast when the wind picks up.",
          "Warm up by the Glacier Watch Outpost campfire right behind you and hike back out stronger!",
        ],
        postDefeatLines: [
          "Icebridge Keeper Halvor guards the Mirrorlake Icebridge east of here, though rumor says his winch crank vanished.",
          "Try climbing northwest past Glacier Hiker Ingrid toward the Starlight Shrine if that bridge gate won't budge.",
        ],
      };

    case "tr_r5_ingrid":
      return {
        introLines: [
          "Whoa, another explorer actually climbed up to the northwest Starlight Shrine trail! Most hikers turn right around at the first glacier switchback!",
          "My alpine squad loves sparring beneath the glowing frost pines. Catch your breath and let's battle!",
        ],
        victoryLines: [
          `Fearless climbing and crisp tactics, ${player}! Your Wildlings cut clean through my mountain defense.`,
          "Push northwest past these frosted arches to reach the ancient Starlight Shrine!",
        ],
        defeatLines: [
          "The high snowy ridge belongs to my squad today!",
          "Rest up back inside Glacier Watch Outpost and climb right back up for round two!",
        ],
        postDefeatLines: [
          "Watch the snow ledge just north of here for a gleaming Glacier Aurora Prism for Mountain Guide Freya.",
          "And right beside the Starlight Shrine arch rests the missing Icebridge Winch Crank!",
        ],
      };

    case "tr_r5_halvor":
      return {
        introLines: [
          "Aha! You tracked down the Icebridge Winch Crank all the way from the Starlight Shrine and unlocked my frozen span!",
          "Still, nobody crosses into Crystal Gorge without getting past Icebridge Keeper Halvor first. Brace for the chill!",
        ],
        victoryLines: [
          `Clear as blue glacier ice, ${player}! You broke straight through my frost formation without blinking!`,
          "Crystal Gorge stretches right ahead. Warm up at the gorge campfire if you need to, because Bram and Trix built a full Stray Crown ice camp ahead!",
        ],
        defeatLines: [
          "My icebridge squad froze that round solid!",
          "Rest at Glacier Watch Outpost and bring Fire, Steel, Rock, or Fighting counters next time!",
        ],
        postDefeatLines: [
          "Bram and Trix barricaded the heart of Crystal Gorge with the stolen Aurora Star Lens.",
          "Watch the southeast ridge trail too. Aurora Tracker Nils guards the path up to Icicle Overlook where the Crystal Glacier Key sits!",
        ],
      };

    case "tr_r5_nils":
      return {
        introLines: [
          "Sharp eyes to hike all the way up to Southeast Icicle Overlook where rare ghost and mirage Ice Wildlings roam!",
          "My Rimeshade and Mirrormink love testing explorers who hunt off the beaten snow trail. Ready for a real alpine duel?",
        ],
        victoryLines: [
          `Brilliant reads, ${player}! You dismantled my rarest Frostspire partners without losing your footing once!`,
          "Step right up to the overlook crest behind me to claim the Crystal Glacier Key!",
        ],
        defeatLines: [
          "Icicle Overlook does not yield easy!",
          "Warm up at the Crystal Gorge campfire and trek back up whenever you want another shot.",
        ],
        postDefeatLines: [
          "Glacier tip: Fire, Steel, Rock, and Fighting attacks slice right through Ice Wildlings across the whole mountain.",
          "With that Crystal Glacier Key in hand, the Crystal Glacier Pass Gate opens straight toward the snowy northern approach!",
        ],
      };

    case "tr_r5_grunt5a":
      return {
        introLines: [
          "Hold it right there, Institute scout! Lieutenants Bram and Trix claimed Crystal Gorge for the Stray Crown!",
          "Captain Rook told us to lock down the Aurora Star Lens so nobody lights that fifth Grand Compass socket, and you aren't getting past me!",
        ],
        victoryLines: [
          "Gah! Sound the frost horn! That Beacon Town explorer just tore through our outer ice camp watch!",
          "Lieutenants Bram and Trix, the Institute kid is marching straight for the banner!",
        ],
        defeatLines: [
          "Hah! Turn around and hike back across the icebridge!",
          "Nobody cracks a Stray Crown alpine blockade!",
        ],
        postDefeatLines: [
          "Our Ice Scout and both Lieutenants are right inside the camp with fully evolved frost monsters.",
          "Hope your coat is warm, because Bram and Trix are done playing nice!",
        ],
      };

    case "tr_r5_grunt5b":
      return {
        introLines: [
          "You beat our outer raider and pushed straight into the Stray Crown Ice Camp?!",
          "No way you're snatching the Aurora Star Lens back for The Aurora Observatory! My glacier patrol is stopping you cold!",
        ],
        victoryLines: [
          "No way! My whole frost patrol knocked flat in minutes!",
          "Lieutenants Bram and Trix, the Beacon Town challenger broke right into camp!",
        ],
        defeatLines: [
          "Boom! Stopped cold inside the snow drifts!",
          "Climb back to the campfire and leave Crystal Gorge to the Stray Crown!",
        ],
        postDefeatLines: [
          "Bram and Trix are waiting right ahead beside the Aurora Star Lens crate.",
          "They brought Rimeshade, Barklynx, Glaciadon, and Emperime. Give it everything you've got!",
        ],
      };

    case "tr_r5_bram_trix_5":
      return {
        introLines: [
          `Trix: Well look who braved five entire regions of snow and fire, Bram. Our legendary Beacon Town rival, ${player}!`,
          "Bram: Hahaha, no holding back this time! Captain Rook already pushed ahead for Starfall Citadel, and we caught Glaciadon and Emperime to guard this Aurora Star Lens!",
          "Trix: Five zones of unfinished business end right here in Crystal Gorge. Show us everything you learned on the frontier!",
        ],
        victoryLines: [
          "Bram: Whoa! Even Glaciadon AND Emperime couldn't stop this kid?! Honestly... respect!",
          `Trix: Fine! You win, ${player}! Take the Aurora Star Lens from our camp crate and earn your fifth badge.`,
          "Trix: We're packing up our Frostspire tents for good. Just remember, Captain Rook won't go down half this cheerful when Starfall Citadel opens!",
        ],
        defeatLines: [
          "Bram: Booooom! Frostspire belongs to Bram and Trix today!",
          "Trix: That's what peak glacier power feels like! Warm up at camp and march back when you're ready!",
        ],
        postDefeatLines: [
          "Bram: Grab that glowing Aurora Star Lens right behind us and go show Warden Astrid what you've got!",
          "Trix: Don't disappoint us up at Starfall Citadel after beating us five regions straight, explorer.",
        ],
      };

    case "tr_r5_rival5":
      return {
        introLines: [
          `Surprise, ${player}! Bet you thought unlocking the Crystal Glacier Pass meant a quiet jog straight up to The Aurora Observatory!`,
          "Remember that morning in Beacon Town when we grabbed our very first partners? Five regions later, we're both standing at the snowy roof of the Wildreach!",
          "Before either of us challenges Warden Astrid and lights the fifth Grand Compass socket, let's have the greatest rival clash of our lives!",
        ],
        victoryLines: [
          `Hahaha... alright, ${player}, you earned that crown fair and square across all five regions!`,
          "Go knock Warden Astrid off her observatory dome and light up that fifth Grand Compass socket in Beacon Town. I'll race you to Starfall Citadel!",
        ],
        defeatLines: [
          "Yes!! Summit snow belongs to me today!",
          "Warm up at camp and come back swinging, because I'm not waiting forever at the observatory steps!",
        ],
        postDefeatLines: [
          "Observatory Guard Valen watches the final approach northeast of here, and you'll need the Aurora Star Lens from Bram and Trix's ice camp to unbar his gate.",
          "Go win the Starfrost Badge, alright? Beacon Town is waiting to see all five sockets blaze!",
        ],
      };

    case "tr_r5_valen":
      return {
        introLines: [
          "You drove Bram and Trix clean out of Crystal Gorge and carried our Aurora Star Lens all the way up the ridge!",
          "Before I open the frosted stairs to The Aurora Observatory, show me your squad can stand steady in summit wind!",
        ],
        victoryLines: [
          `Clear as northern starlight, ${player}! The Aurora Observatory welcomes a true frontier challenger!`,
          "Inside the dome, best Apprentice Lyra, Apprentice Orion, and Apprentice Nova, and align both Aurora Prism pedestals to face Warden Astrid!",
        ],
        defeatLines: [
          "The summit wind pushed your squad back down the steps!",
          "Rest up at the Observatory Approach campfire right behind you and climb back up.",
        ],
        postDefeatLines: [
          "Remember: defeat all three Observatory Apprentices AND activate both Aurora Prism pedestals to rouse Warden Astrid!",
          "Keep Fire, Steel, Rock, and Fighting moves sharp beneath the dome.",
        ],
      };

    case "tr_r5_lyra":
      return {
        introLines: [
          "Welcome beneath the brass rings of The Aurora Observatory! I am Apprentice Lyra, keeper of the star charts.",
          "Every ribbon of northern light guides my Aurorane, Mirrormink, and Emperime. Let's see how bright your tactics shine!",
        ],
        victoryLines: [
          "Luminous strategy! You saw straight through every mirror reflection I cast.",
          "Align both Aurora Prism pedestals and clear my fellow apprentices to earn Warden Astrid's trial!",
        ],
        defeatLines: [
          "Dazzled by the aurora dome today!",
          "Catch your breath by the approach campfire and step back beneath the stars!",
        ],
        postDefeatLines: [
          "Fire and Fighting moves shatter Ice and Steel partners like Emperime fast.",
          "Two more apprentices and two Aurora Prisms stand between you and Warden Astrid!",
        ],
      };

    case "tr_r5_orion":
      return {
        introLines: [
          "Only granite and glacier ice endure a thousand winters at this altitude. I am Apprentice Orion.",
          "Step forward and show me if your team can crack the sturdiest permafrost guard in Frostspire Peaks!",
        ],
        victoryLines: [
          "Clean breakthrough! Even my Glaciadon bowed before your timing and grit!",
          "Warden Astrid is watching from the observatory center with a proud smile.",
        ],
        defeatLines: [
          "Solid permafrost holds the observatory floor today!",
          "Warm up at camp, adjust your counters, and test my glacier line again!",
        ],
        postDefeatLines: [
          "Warden Astrid's ace Borealux blends Ice and Fairy power. Steel and Fire moves hit it super hard!",
          "Make sure both Aurora Prism pedestals are shining before stepping up to Warden Astrid.",
        ],
      };

    case "tr_r5_nova":
      return {
        introLines: [
          "You stand at the highest Sanctum in the Wildreach beneath the dancing aurora. I am Apprentice Nova.",
          "Face my Mirrormink, Emperime, and Borealux to prove you're ready for the fifth and final Frontier Warden!",
        ],
        victoryLines: [
          "Brilliant from start to finish! Not a single flicker of doubt across the whole duel!",
          "Ignite both Aurora Prisms if you haven't yet, and step right up to Warden Astrid!",
        ],
        defeatLines: [
          "So close to the summit constellations! One slip cost you the match.",
          "Rest up and step back beneath the astrolabe dome whenever you're ready!",
        ],
        postDefeatLines: [
          "Warden Astrid commands five peak Frostspire partners led by her legendary Borealux.",
          "Bring answers for Ice, Fairy, Steel, Rock, Psychic, and Ghost types!",
        ],
      };

    case "tr_r5_astrid":
      return {
        introLines: [
          `Welcome beneath The Aurora Observatory, ${player}. I am Warden Astrid, guardian of Frostspire Peaks and keeper of the fifth Frontier Sanctum.`,
          "You drove the Stray Crown out of Crystal Gorge, restored our Aurora Star Lens, aligned both Aurora Prisms, and outshone every one of my apprentices.",
          "Now let the northern lights bear witness. Face Borealux and my full five Wildling summit team for the Starfrost Badge!",
        ],
        victoryLines: [
          `Magnificent beneath the stars, ${player}! Even Borealux spreads its wings in salute to your bond and courage!`,
          "Take the Starfrost Badge and the final Grand Compass Shard! All five Frontier Badges now shine on your coat!",
          "Carry the Starfrost Badge straight back to Beacon Town and light the fifth and final socket on the Grand Compass ring! Once all five crystals blaze in unison, the sky road to Starfall Citadel will awaken!",
        ],
        defeatLines: [
          "A breathtaking clash beneath the aurora! Your squad pushed my summit team to the very edge.",
          "Warm up by the Observatory Approach campfire, tune your counters, and step back beneath my dome!",
        ],
        postDefeatLines: [
          "All five Frontier Badges gleam together at last! Return to Beacon Town to light the fifth and final socket on the Grand Compass for Starfall Citadel!",
          "My observatory builders are also sending crystal stone back to Beacon Town to raise a shimmering Aurora Spire in your honor!",
        ],
      };

    // ============ REGION 6: STARFALL CITADEL ============
    case "tr_c1_iris":
      return {
        introLines: [
          `Step lightly across the golden flagstones, ${player}! I am Citadel Acolyte Iris, watcher of the western Sunburst Cloister.`,
          "Few explorers ever stand above the clouds with five Frontier Badges gleaming on their coat. Let's see how your team handles Nebuleap, Astragale, and our temple automaton Chronobell!",
        ],
        victoryLines: [
          `Brilliant commands and effortless rhythm, ${player}! My cloud born Wildlings couldn't slip past your timing!`,
          "Follow the sun gilded columns deeper west to face Sun Sage Aurelia and awaken the Sun Constellation Seal.",
        ],
        defeatLines: [
          "The high altitude breeze swept that match right out from under you!",
          "Rest up by the Sunburst Cloister campfire and step right back onto the marble court.",
        ],
        postDefeatLines: [
          "Watch out deeper along the western parapet. Stray Crown aces and Lieutenants Bram and Trix set up a camp near the Sun Shrine.",
          "Oh, and peek out along the Southwest Secret Ledge if you're hunting ancient Starfall Lore Tablets for Archivist Celeste!",
        ],
      };

    case "tr_c1_grunt6a":
      return {
        introLines: [
          "Whoa, easy there, Beacon Town champion! Even above the cloud sea, Stray Crown aces don't step aside without a real fight!",
          "Captain Rook told us he only wants the sharpest challenger alive climbing onto The Starfall Dais. Let's test your squad right here!",
        ],
        victoryLines: [
          `Yikes, even my evolved Astravern couldn't slow you down, ${player}!`,
          "Alright, the western walkway is yours. Bram and Trix are just ahead waiting to give you a proper farewell!",
        ],
        defeatLines: [
          "Hah! Stray Crown's finest sky patrol still packs a serious wallop!",
          "Patch up at the Sunburst Cloister campfire and march right back over.",
        ],
        postDefeatLines: [
          "Honestly, after Frostspire Peaks, half the crew started rooting for you behind Captain Rook's back.",
          "Go talk to Bram and Trix up the terrace. They've been rehearsing their grand speech all morning!",
        ],
      };

    case "tr_c1_bram_trix":
      return {
        introLines: [
          `Trix: Look who finally floated up to Sunburst Cloister, Bram! Our favorite Beacon Town troublemaker, ${player}!`,
          "Bram: Hahaha, don't look so tense! We aren't stealing prisms or blocking mills today. Captain Rook already climbed to The Starfall Dais, and we couldn't let Chapter One end without one last glorious battle!",
          "Trix: Six regions from Old Windmill Hill to the sky temple! No tricks, no shortcuts, just our absolute strongest four Wildling team versus yours!",
        ],
        victoryLines: [
          `Bram: Woooow!! Six for six, ${player}?! You really are unstoppable! Honestly, battling you made our whole team twice as tough!`,
          "Trix: Consider this our official Stray Crown resignation letter. We're keeping our scarves, ditching the villain speeches, and starting our own rival explorer guild out on the Skybound Isles!",
          "Bram: Now go grab that Sun Seal from Sun Sage Aurelia and knock Captain Rook's hat clean into orbit!",
        ],
        defeatLines: [
          "Bram: HOLD EVERYTHING! TRIX, PINCH ME, WE ACTUALLY BEAT THE CHAMPION?!",
          "Trix: Hurry back from the campfire for a rematch before Bram starts crying happy tears!",
        ],
        postDefeatLines: [
          "Bram: Sun Sage Aurelia is right up the steps guarding the Sun Constellation Seal. Give her a show!",
          "Trix: Next time you sail into Chapter Two's Skybound Isles, watch out, because Team Bram and Trix will be racing you to every treasure chest!",
        ],
      };

    case "tr_c1_aurelia":
      return {
        introLines: [
          `Welcome beneath the golden arches of Sunburst Cloister, ${player}. I am Sun Sage Aurelia, sworn keeper of the Sun Constellation Seal.`,
          "Generations ago, the Sky Builders split the Citadel's summit key into Sun, Moon, and Comet seals so only a balanced explorer could awaken The Starfall Dais.",
          "Face my Heliogrif, Volcadrake, and blazing Solarex to prove your squad carries the brilliance of the sun!",
        ],
        victoryLines: [
          `Magnificent! Even Solarex's golden lightning yielded before your strategy and heart, ${player}!`,
          "Step past my pedestal and claim the Sun Constellation Seal. One third of the ancient sky song is now awake!",
        ],
        defeatLines: [
          "Solar thunder burns bright atop the western cloister!",
          "Catch your breath by the Sunburst Cloister campfire and challenge my sun guard again anytime.",
        ],
        postDefeatLines: [
          "Take the Sun Constellation Seal behind me whenever you're ready.",
          "Seek Moon Sage Vesper across Prism Observatory to the east and Star Knight Callum in the Central Skycourt to finish the trio!",
        ],
      };

    case "tr_c1_cyrus":
      return {
        introLines: [
          `Welcome to the crystal galleries of Prism Observatory, ${player}! I am Citadel Acolyte Cyrus.`,
          "Here we study how starlight refracts through floating marble and Dragon scales alike. Show me how cleanly your squad solves a high sky match!",
        ],
        victoryLines: [
          `Sharp as cut prism glass, ${player}! Every turn landed right on the mark.`,
          "Continue east toward Moon Sage Vesper's terrace, and keep your guard up crossing the East Starbridge!",
        ],
        defeatLines: [
          "The observatory's starlight angles tripped your team up today!",
          "Heal up by the Prism Observatory campfire and come test a fresh tactic.",
        ],
        postDefeatLines: [
          `Word is your rival ${rival.name} just sprinted across the East Starbridge looking fired up for a battle!`,
          "And if you wander down to the Southeast Secret Ledge, rare Lunaplume sometimes glide right beside an ancient Starfall Lore Tablet!",
        ],
      };

    case "tr_c1_rival6":
      return {
        introLines: [
          `Boom! Caught you right on the East Starbridge, ${player}! Did you seriously think I'd let you walk through Starfall Citadel without our ultimate Chapter One rematch?!`,
          "Think back to that first morning in Beacon Town when we grabbed our tiny Level 3 partners and raced out the south gate! Now look at us, standing above the clouds!",
          "I evolved my entire five Wildling team and trained with Celestallion, Solarex, and Astravern for this exact moment. Give me everything you've got!",
        ],
        victoryLines: [
          `Hahaha... whew! Alright, ${player}, you really are the greatest explorer Beacon Town ever sent past the Veil!`,
          "Not even my strongest five Wildling squad could top your teamwork. Go claim all three Constellation Seals and beat Captain Rook atop The Starfall Dais!",
          "And hey, once Chapter Two opens the outer skies beyond the Veil, our race starts all over again. Don't get too comfortable at the top!",
        ],
        defeatLines: [
          "YES!! Above the clouds, I finally took the win!",
          "Heal up at the Prism Observatory campfire and come back swinging, because neither of us stops here!",
        ],
        postDefeatLines: [
          "Moon Sage Vesper holds the Moon Constellation Seal east of here, and Star Knight Callum guards the Comet Seal in the Central Skycourt.",
          "Go win that Starfall Crown, alright? Beacon Town is cheering for you all the way down below the clouds!",
        ],
      };

    case "tr_c1_vesper":
      return {
        introLines: [
          `Still twilight settles softly across Prism Observatory, ${player}. I am Moon Sage Vesper, guardian of the Moon Constellation Seal.`,
          "Unlike brute force, true mastery listens to the quiet pattern beneath every battle. Face my Lunaplume, Mirrormink, and Celestallion beneath the silver glass!",
        ],
        victoryLines: [
          `Luminous poise and unmistakable bond, ${player}. Even Celestallion bows its spiral horn to your squad.`,
          "The Moon Constellation Seal awaits right behind my shrine. Carry its quiet silver glow toward the northern starbridge!",
        ],
        defeatLines: [
          "Moonlight waits patiently for those who rush ahead.",
          "Rest by the Prism Observatory campfire, review your counters, and return whenever you feel calm and ready.",
        ],
        postDefeatLines: [
          "Claim the Moon Constellation Seal behind me if you have not lifted it yet.",
          "Remember this Dragon lore before facing Callum and Captain Rook: Dragon Wildlings shrug off Fire, Water, Grass, and Electric, yet Ice, Fairy, and Dragon moves strike super hard!",
        ],
      };

    case "tr_c1_callum":
      return {
        introLines: [
          `Halt upon the Central Starwalk, ${player}! I am Star Knight Callum, sworn blade of Starfall Citadel and keeper of the Comet Constellation Seal.`,
          "Beyond my post rises the northern barrier to The Starfall Dais, where Captain Rook awaits beneath the great Astrolabe Spire.",
          "Before I entrust the Comet Seal to your pack, prove your team can endure my Chronobell, Astravern, and the Dragon sovereign Aetherion!",
        ],
        victoryLines: [
          `By the comet's tail, what a glorious clash, ${player}! You broke clean through Aetherion's starlight guard without blinking!`,
          "Step past me to lift the Comet Constellation Seal! When Sun, Moon, and Comet chime together, the northern Starfall Dais Constellation Barrier will open wide!",
        ],
        defeatLines: [
          "The Central Starwalk holds firm against every challenger who underestimates Dragon power!",
          "Heal up at camp, pack Ice, Fairy, or Dragon counters, and march straight back up the central steps.",
        ],
        postDefeatLines: [
          "Lift the Comet Constellation Seal just behind my watch post.",
          "Once you also hold the Sun Seal from Sunburst Cloister and the Moon Seal from Prism Observatory, cross the northern starbridge to face Captain Rook!",
        ],
      };

    case "tr_c1_rook":
      return {
        introLines: [
          `So you actually did it, ${player}. Five Frontier Badges, all three ancient Constellation Seals, and now you stand face to face with me atop The Starfall Dais.`,
          "You want to know why I led the Stray Crown across the whole frontier? Because generations ago, the Starfall sealed the outer skies behind that silver Veil, and the Institute moved too slowly while whole worlds waited beyond the horizon!",
          "I believed only raw strength could crack this Astrolabe Spire open and reach the Skybound Isles, The Sunken Atoll, Echo Marshes, and Starfall Crater. Prove me wrong right here against my full six Wildling championship squad!",
        ],
        victoryLines: [
          `Haha... unbelievable! All six of my strongest partners, right down to Aetherion itself, outplayed by the rookie who walked out of Beacon Town!`,
          `You just taught an old stubborn navigator a lesson, ${player}. Force didn't wake the Grand Compass or open the three seals. Trust, curiosity, and real bond with your Wildlings did!`,
          "Take the Starfall Crown, champion! Look out past the northern balustrade: the Astrolabe Spire is resonating on its own now, pointing clear toward the outer skies of Chapter Two. Report back to Professor Ares with your head held high!",
        ],
        defeatLines: [
          "That is what six peak partners forged across every corner of the Wildreach can do!",
          "Rest by the Starfall Dais Approach campfire down the bridge and climb right back up. A true champion never quits on the final summit!",
        ],
        postDefeatLines: [
          "The Starfall Crown belongs to you, champion. No more Stray Crown raids, you have my word as a navigator.",
          "Head back down to Professor Ares at Cloudgate Landing to celebrate, and get ready, because the Skybound Isles and the outer skies are calling!",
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
          `You're officially out in uncharted Sunmeadow Valley now, ${player}! We really need your help exploring every trail beyond the wall.`,
          "Peek behind trees and boulders for tucked away supply chests, and remember campfires heal your squad's HP only. Grab extra Capture Orbs from Pippa or earn them out on the trail.",
          "Push south past Scout Milo, cross Pebblebrook Bridge, and map whatever landmarks or old ruins are hiding deeper in the hills!",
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
          ? `Look! ${badgeCount} of the five ancient runes along the Grand Arch already shimmer in answer to your Badges!`
          : "Five dark star sockets curve around the stone ring, silent and completely mysterious.";
      const closingLine =
        badgeCount > 0
          ? "Professor Ares suspects that once all five sockets shine together, this towering arch will open a road straight into the clouds."
          : "Professor Ares has been puzzling over these carvings for months, hoping someone out in the valley uncovers what wakes them up.";
      return {
        speaker: "Grand Arch",
        role: "Ancient Monument",
        lines: [
          "A low golden hum vibrates through the towering stone arch at the north edge of Beacon Town.",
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
        "Sunlight dances across the clear blue ripples of Pebble Pond, tucked inside western Birchlight Meadow.",
        "Wild Water Wildlings splash along these grassy banks, and old mossy logs nearby are a classic hiding spot for lost trail gear.",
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
          "Clear mountain water rushes under the sturdy stone arches of Pebblebrook Bridge.",
          `Fresh bootprints race straight across the planks. Looks like ${rival.name} tore off toward the eastern hills!`,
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
            "The giant wooden sails of Old Miller Hale's windmill turn strong in the valley breeze once more.",
            "With the Stray Crown sent packing, the uphill climb north to Sunstone Ridge stands wide open.",
          ],
        };
      }
      return {
        speaker: "Field Atlas Note",
        role: "Old Windmill Hill",
        lines: [
          "The tall wooden windmill on the hill has ground to a dead stop, and loud voices echo from the mill yard.",
          "Flashes of purple bandana can only mean one thing: the Stray Crown is messing with Old Miller Hale's mill!",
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
        "Whoa, look at that golden view across the whole valley from Sunstone Ridge! Wildflowers lean into the warm mountain wind.",
        "Watch the rocky ledges for glowing Sunberries for Camp Cook Bramwell. Ancient stone pillars rise further north along the ridge!",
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
        "Hold there, young explorer. Very few outsiders have ever climbed this high to find the Moss Courtyard, Sunmeadow's hidden Sanctum.",
        "I am Warden Rowan, keeper of these ancient stones. Step onto both glowing mossy rune plates beside my apprentices to raise the path to my central dais!",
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
            "Your Tideglass Way Key chimes softly, sending bright turquoise ripples straight up the mossy stone pillars!",
            "The silver Veil parts ahead, letting in a crisp rush of ocean breeze. Step through to Driftglass Coast!",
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
          "A towering mossy stone arch stands right against the shimmering silver Veil, smelling faintly of salt spray.",
          foundSanctumR1
            ? "Its turquoise runes stay quiet for now. Earn the Sunleaf Badge and Tideglass Way Key from Warden Rowan to wake it up!"
            : "Its turquoise runes stay dark for now, sealed tight against the mist. Something hidden in these high ridge ruins must hold the key!",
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
          `Whoa, huge reading on my sensors, ${player}! With your Sunleaf Badge awake and eight unique Wildlings logged in your Field Atlas, the ridge ruins just flared with starlight!`,
          "Old frontier tales say the rare woodland guardian Briarstag only shows itself once to explorers who truly master Sunmeadow Valley.",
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
          `Whoa, you actually stepped through to Driftglass Coast, ${player}! Turquoise tidepools, white sea stacks, and a weathered boardwalk right ahead!`,
          "Nobody from the Institute has set foot on these sands in a century. Go chat with the locals along the shore and find out what secrets or guardians are waiting out here!",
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
      areaLabel: "Pier & Sea Stack Causeway",
      requiresStarter: true,
    },
    build: () => ({
      speaker: "Field Atlas Note",
      role: "Sea Stack Causeway",
      lines: [
        "Weathered timber bridges and natural stone arches hop from sea stack to sea stack high above the sparkling surf.",
        "Out across the water, Smuggler's Tidecave yawns to the south while the Leaning Lighthouse tilts proudly to the north!",
      ],
    }),
  },
  {
    id: "beat_r2_headland_fork",
    flagId: "story_beat_headland_fork",
    zoneId: "r2_driftglass",
    trigger: {
      kind: "near",
      x: 116,
      z: 6,
      radius: 20,
      requiresStarter: true,
    },
    build: () => ({
      speaker: "Field Atlas Note",
      role: "Eastern Headland",
      lines: [
        "Fresh sea wind sweeps across the Eastern Headland where the cliff trail splits north and south.",
        "Head south toward Smuggler's Tidecave to recover Captain Mara's stolen Lighthouse Prism, or swing north to rest up at the Lighthouse Point Campfire!",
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
            "The tidecave echoes quietly now that Lieutenant Trix and her Stray Crown crew scrambled out to sea in a hurry.",
            "Time to head north to the Leaning Lighthouse and face Captain Mara!",
          ],
        };
      }
      return {
        speaker: "Field Atlas Note",
        role: "Smuggler's Tidecave",
        lines: [
          "Cool sea mist rolls out of the echoing cavern, lit from within by a bright stolen beam.",
          "That's got to be Captain Mara's missing Lighthouse Prism. Watch out for Stray Crown sailors guarding their skiff!",
        ],
      };
    },
  },
  {
    id: "beat_r2_leaning_lighthouse",
    flagId: "story_beat_leaning_lighthouse",
    zoneId: "r2_driftglass",
    trigger: {
      kind: "near",
      x: 132,
      z: -74,
      radius: 22,
      requiresStarter: true,
    },
    build: () => ({
      speaker: "Captain Mara",
      role: "The Leaning Lighthouse",
      portraitId: "warden_mara",
      lines: [
        "Ahoy down there! Welcome to the Leaning Lighthouse, the crookedest Sanctum on the seven seas!",
        "Line up both crystal mirror pedestals around the plaza to fire up my beacon, then come test your sea legs on my deck!",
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
          `Whoa, tilt your head back, ${player}! Those redwoods shoot straight into golden mist! Welcome to Whispering Canopy!`,
          "Mossroot Floor and Fernhollow Camp are right ahead. Say hello to Keeper Soren and Sketcher Pip, chart the new Ghost, Poison, and Psychic Wildlings, and watch for Stray Crown tracks up in the boughs!",
        ],
      };
    },
  },
  {
    id: "beat_r3_mossveil_shrine",
    flagId: "story_beat_mossveil_shrine",
    zoneId: "r3_canopy",
    trigger: {
      kind: "near",
      x: -82,
      z: -72,
      radius: 24,
      requiresStarter: true,
    },
    build: () => ({
      speaker: "Field Atlas Note",
      role: "Mossveil Root Shrine",
      lines: [
        "Ancient emerald moss drapes over carved stone roots in this quiet northwest glade, framing the hidden Mossveil Root Shrine.",
        "Soft twilight light glints off a sturdy wooden pulley tucked beside the shrine stones, just what the Mossroot rope bridge needs!",
      ],
    }),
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
            "Warm amber lanterns sway gently along the massive redwood limbs once again.",
            "With Bram and Trix chased off the Lantern Pillars, the high bridges toward Firefly Hollow stand wide open.",
          ],
        };
      }
      return {
        speaker: "Field Atlas Note",
        role: "Lantern Boughs",
        lines: [
          "Swaying rope bridges weave between gigantic redwood boughs hung with glowing amber lanterns.",
          "Hold on! Sparks are snapping off the central Lantern Pillars ahead. Stray Crown scouts in purple scarves are draining their power!",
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
        "Thousands of golden fireflies drift through the misty glade of Firefly Hollow, lighting up rare Barklynx, Hollowoot, and Fernwhisk.",
        "High above the hollow floor, a glowing rope span climbs straight up to the Treetop Ring!",
      ],
    }),
  },
  {
    id: "beat_r3_treetop_ring",
    flagId: "story_beat_treetop_ring",
    zoneId: "r3_canopy",
    trigger: {
      kind: "near",
      x: 82,
      z: -76,
      radius: 22,
      requiresStarter: true,
    },
    build: () => ({
      speaker: "Warden Kael",
      role: "The Treetop Ring",
      portraitId: "warden_kael",
      lines: [
        "Welcome to the crown of the redwoods, challenger. You have climbed all the way to The Treetop Ring, Whispering Canopy's high Sanctum.",
        "Best Acrobat Wren, Scout Alder, and Lantern Keeper Moss around this ring, then step to the center to face my full canopy squad!",
      ],
    }),
  },
  {
    id: "beat_r4_cindersteppe_arrival",
    flagId: "story_beat_cindersteppe_arrival",
    zoneId: "r4_cindersteppe",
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
        role: "Basin Expedition",
        portraitId: "prof_ares",
        lines: [
          `Whoa, feel that warm desert updraft, ${player}! Red sandstone mesas, glowing lava vents, and Redrock Outpost waiting right ahead. Welcome to Cindersteppe Basin!`,
          "Meet Prospector Dara and Smith Tavi by the outpost campfire, chart the new Fire, Ground, and Steel Wildlings, and track down what Captain Rook's crew is digging for out in Amber Gorge!",
        ],
      };
    },
  },
  {
    id: "beat_r4_sun_mesa_shrine",
    flagId: "story_beat_sun_mesa_shrine",
    zoneId: "r4_cindersteppe",
    trigger: {
      kind: "near",
      x: -84,
      z: -74,
      radius: 24,
      requiresStarter: true,
    },
    build: () => ({
      speaker: "Field Atlas Note",
      role: "Sun Mesa Shrine",
      lines: [
        "Tall amber crystals rise out of carved red sandstone at the summit of the northwest mesas, framing the ancient Sun Mesa Shrine.",
        "Warm desert sunlight glints off the heavy iron Gorge Span Winch Handle tucked beside the shrine stones, just what Bellows Guard Bren's bridge needs!",
      ],
    }),
  },
  {
    id: "beat_r4_amber_gorge",
    flagId: "story_beat_amber_gorge",
    zoneId: "r4_cindersteppe",
    trigger: {
      kind: "area",
      areaLabel: "Amber Gorge",
      requiresStarter: true,
    },
    build: (state) => {
      if (hasFlag(state, "r4_gorge_cleared")) {
        return {
          speaker: "Field Atlas Note",
          role: "Amber Gorge",
          lines: [
            "Golden dust drifts peacefully across the towering sandstone arches of Amber Gorge now that Captain Rook and his crew pulled out.",
            "With the quarry quiet again, the climb northeast toward East Rim Spire and The Obsidian Forge stands clear!",
          ],
        };
      }
      return {
        speaker: "Field Atlas Note",
        role: "Amber Gorge",
        lines: [
          "Steep amber canyon walls glow beneath the desert sun, echoing with the clang of Stray Crown mining picks.",
          "Captain Rook's crew barricaded the central quarry stockade ahead. Check Southeast Basalt Ridge if you need their gate seal!",
        ],
      };
    },
  },
  {
    id: "beat_r4_obsidian_forge",
    flagId: "story_beat_obsidian_forge",
    zoneId: "r4_cindersteppe",
    trigger: {
      kind: "near",
      x: 84,
      z: -78,
      radius: 24,
      requiresStarter: true,
    },
    build: () => ({
      speaker: "Forgemaster Torin",
      role: "The Obsidian Forge",
      portraitId: "forgemaster_torin",
      lines: [
        "Hahaha! Step right onto the basalt floor, challenger! Welcome to The Obsidian Forge, hottest Sanctum in the Wildreach!",
        "Best Apprentice Ember, Apprentice Flintsmith, and Apprentice Kora and stoke both Forge Bellows pedestals around my hearth to earn a clash at my anvil!",
      ],
    }),
  },
  {
    id: "beat_r5_frostspire_arrival",
    flagId: "story_beat_frostspire_arrival",
    zoneId: "r5_frostspire",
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
        role: "Summit Expedition",
        portraitId: "prof_ares",
        lines: [
          `Whoa, look at those dancing teal ribbons across the sky, ${player}! Snow dusted pines, frozen Mirrorlake Pass, and walled Glacier Watch Outpost waiting right ahead. Welcome to Frostspire Peaks!`,
          "Meet Astronomer Soren and Mountain Guide Freya inside the outpost walls, chart the brand new Ice Wildlings, and find out what Bram and Trix are up to out in Crystal Gorge!",
        ],
      };
    },
  },
  {
    id: "beat_r5_starlight_shrine",
    flagId: "story_beat_starlight_shrine",
    zoneId: "r5_frostspire",
    trigger: {
      kind: "near",
      x: -84,
      z: -74,
      radius: 24,
      requiresStarter: true,
    },
    build: () => ({
      speaker: "Field Atlas Note",
      role: "Starlight Shrine",
      lines: [
        "Sculpted frost crystals crown an ancient alpine archway on the northwest ridge, framing the quiet Starlight Shrine.",
        "Crisp aurora light reflects off the sturdy Icebridge Winch Crank resting beside the shrine stones, just what Icebridge Keeper Halvor's frozen crossing needs!",
      ],
    }),
  },
  {
    id: "beat_r5_crystal_gorge",
    flagId: "story_beat_crystal_gorge",
    zoneId: "r5_frostspire",
    trigger: {
      kind: "area",
      areaLabel: "Crystal Gorge",
      requiresStarter: true,
    },
    build: (state) => {
      if (hasFlag(state, "r5_camp_cleared")) {
        return {
          speaker: "Field Atlas Note",
          role: "Crystal Gorge",
          lines: [
            "Fresh mountain snow drifts peacefully through the blue glacier spires of Crystal Gorge now that Bram and Trix packed up their camp.",
            "With the Aurora Star Lens recovered, the ascent northeast toward The Aurora Observatory stands clear!",
          ],
        };
      }
      return {
        speaker: "Field Atlas Note",
        role: "Crystal Gorge",
        lines: [
          "Towering cyan glacier crystals glow across Crystal Gorge, echoing with the shouting of Stray Crown frost raiders.",
          "Bram and Trix fortified an ice camp ahead around the stolen Aurora Star Lens, and rumor says the Crystal Glacier Key rests up on Southeast Icicle Overlook!",
        ],
      };
    },
  },
  {
    id: "beat_r5_aurora_observatory",
    flagId: "story_beat_aurora_observatory",
    zoneId: "r5_frostspire",
    trigger: {
      kind: "near",
      x: 84,
      z: -78,
      radius: 24,
      requiresStarter: true,
    },
    build: () => ({
      speaker: "Warden Astrid",
      role: "The Aurora Observatory",
      portraitId: "warden_astrid",
      lines: [
        "Welcome to the roof of the Wildreach, explorer. You have ascended to The Aurora Observatory, fifth and highest Frontier Sanctum.",
        "Best Apprentice Lyra, Apprentice Orion, and Apprentice Nova and align both Aurora Prism pedestals beneath my astrolabe dome to challenge me for the Starfrost Badge!",
      ],
    }),
  },
  {
    id: "beat_c1_citadel_arrival",
    flagId: "story_beat_citadel_arrival",
    zoneId: "c1_starfall_citadel",
    trigger: {
      kind: "near",
      x: 0,
      z: 88,
      radius: 24,
      requiresStarter: true,
    },
    build: (state) => {
      const player = getPlayerName(state);
      return {
        speaker: "Professor Ares",
        role: "Starfall Citadel",
        portraitId: "prof_ares",
        lines: [
          `We actually made it above the silver Veil, ${player}! Golden twilight marble, starlit spires, and a drifting cloud sea all around Cloudgate Landing!`,
          "Come speak with Archivist Celeste, Cloudsmith Orin, and me inside the landing walls. Three ancient Constellation Seals guard the northern bridge to Captain Rook, and you can hunt them in any order you choose!",
        ],
      };
    },
  },
  {
    id: "beat_c1_sunburst_cloister",
    flagId: "story_beat_sunburst_cloister",
    zoneId: "c1_starfall_citadel",
    trigger: {
      kind: "area",
      areaLabel: "Sunburst Cloister",
      requiresStarter: true,
    },
    build: () => ({
      speaker: "Field Atlas Note",
      role: "Sunburst Cloister",
      lines: [
        "Warm amber light bathes the western marble colonnades of Sunburst Cloister, where Nebuleap and Solcub bound beside glowing golden braziers.",
        "Deep along the northern parapet shines the Sun Constellation Seal under Sun Sage Aurelia's watch, and purple Stray Crown scarves flutter nearby!",
      ],
    }),
  },
  {
    id: "beat_c1_prism_observatory",
    flagId: "story_beat_prism_observatory",
    zoneId: "c1_starfall_citadel",
    trigger: {
      kind: "area",
      areaLabel: "Prism Observatory",
      requiresStarter: true,
    },
    build: () => ({
      speaker: "Field Atlas Note",
      role: "Prism Observatory",
      lines: [
        "Tall starlight obelisks chime softly across Prism Observatory, refracting twilight indigo into silver ribbons across the eastern court.",
        "Moon Sage Vesper guards the Moon Constellation Seal along the far terrace, while clockwork Chronobell and rare Lunaplume watch from the outer ledges!",
      ],
    }),
  },
  {
    id: "beat_c1_starfall_dais",
    flagId: "story_beat_starfall_dais",
    zoneId: "c1_starfall_citadel",
    trigger: {
      kind: "near",
      x: 0,
      z: -78,
      radius: 26,
      requiresStarter: true,
    },
    build: () => ({
      speaker: "Captain Rook",
      role: "The Starfall Dais",
      portraitId: "captain_rook",
      lines: [
        "Step right onto the celestial sigil beneath the Astrolabe Spire, explorer! All three Constellation Seals sang for you, and not even the Veil can hide the truth anymore.",
        "Bring your absolute finest six Wildling formation forward. Let's decide who earns the Starfall Crown and opens the skies beyond the frontier!",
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
          `Clean catch, ${player}! Another brand new Wildling inked straight into your Field Atlas!`,
          "Any Wildling not riding on your active squad hangs out ready to swap at Beacon Town's Meadow Pasture.",
          "Keep hunting the tall grass and mixing different types so nobody can catch your team off guard!",
        ],
      };

    case "mill_cleared":
      return {
        speaker: "Professor Ares",
        role: "Frontier Report",
        portraitId: "prof_ares",
        lines: [
          `You got the Sunstone Key back and sent Bram and Trix running down the hill, ${player}!`,
          "Swing by Old Miller Hale to hear his sails turning again, then climb Sunstone Ridge and see what old ruins are hiding up north.",
          "If Captain Rook's Stray Crown is hunting relics across the Wildreach, we need to map those cliffs before they do!",
        ],
      };

    case "sunleaf_badge":
      return {
        speaker: "Warden Rowan",
        role: "Sunmeadow Sanctum Warden",
        portraitId: "warden_rowan",
        lines: [
          `Congratulations, ${player}. You've proven your squad and earned both the Sunleaf Badge and the Tideglass Way Key!`,
          "Carry that Sunleaf Badge back to Beacon Town and set it into the Grand Compass ring in the center of the plaza. That ancient circle needs a Warden's badge to wake its first crystal.",
          "Once the Sunleaf crystal blazes on the Grand Compass, the Coastline Way Arch east of here will wake up and open the road to Driftglass Coast!",
        ],
      };

    case "way_arch_unlocked":
      return {
        speaker: "Professor Ares",
        role: "Lead Field Researcher",
        portraitId: "prof_ares",
        lines: [
          "The Tideglass Way Key hums against the stone, and bright turquoise starlight sweeps right up the arch!",
          `Whoa, look at that, ${player}! The silver Veil just peeled all the way back from an entire uncharted coastline!`,
          `Step through whenever you're ready. Explore Driftglass Coast, beat ${rival.name} to whatever ancient guardian or secret is waiting by the waves, and tell me what you find!`,
        ],
      };

    case "prism_recovered":
      return {
        speaker: "Ferryman Old Sal",
        role: "Saltpray Post",
        portraitId: "old_sal",
        lines: [
          `Huzzah, ${player}! You pulled the Lighthouse Prism right out of Smuggler's Tidecave!`,
          "Lieutenant Trix and Bram scrambled onto their skiff and bolted north toward Whispering Canopy!",
          "Take the good news up to Lookout Nadia at Lighthouse Point and bring that beam back to Captain Mara!",
        ],
      };

    case "tidecrest_badge":
      return {
        speaker: "Captain Mara",
        role: "Driftglass Sanctum Warden",
        portraitId: "warden_mara",
        lines: [
          `Three cheers for ${player}! The Tidecrest Badge and the Canopy Way Key are officially yours!`,
          "Carry that Tidecrest Badge back to Beacon Town and lock it into the Grand Compass ring. Wait until Professor Ares and the whole plaza see a second frontier crystal blaze to life!",
          "The second that tide crystal wakes up, my crew will haul fresh coastal timber through the arch to raise Beacon Town's brand new Ferry Pier in your honor!",
        ],
      };

    case "lantern_badge":
      return {
        speaker: "Warden Kael",
        role: "Canopy Sanctum Warden",
        portraitId: "warden_kael",
        lines: [
          `Well fought above the redwoods, ${player}! The Lantern Badge and the Cinder Way Key belong to you.`,
          "Carry that golden Lantern Badge back to Beacon Town and lock it into the Grand Compass ring. Three ancient crystals blazing together will echo across the entire frontier!",
          "My canopy carpenters are already sending gilded redwood beams back to Beacon Town to raise a tall Lantern Watchtower in your name!",
        ],
      };

    case "gorge_cleared":
      return {
        speaker: "Prospector Dara",
        role: "Redrock Outpost Geologist",
        portraitId: "prospector_dara",
        lines: [
          `You actually went toe to toe with Captain Rook in Amber Gorge and sent the Stray Crown packing, ${player}!`,
          "Even though Rook bolted toward Frostspire Peaks, our gorge quarry is finally safe again!",
          "Grab the Obsidian Forge Igniter up on East Rim Spire and march straight up the ramp to Forgemaster Torin!",
        ],
      };

    case "emberstone_badge":
      return {
        speaker: "Forgemaster Torin",
        role: "Cindersteppe Sanctum Warden",
        portraitId: "forgemaster_torin",
        lines: [
          `Masterwork battling, ${player}! The Emberstone Badge and the Frost Way Key are officially yours!`,
          "Carry that glowing Emberstone Badge back to Beacon Town and lock it into the Grand Compass ring. Four frontier crystals blazing together will shake the Veil clear to the snowy peaks!",
          "My smiths are already hauling dark volcanic stone through the Way Arch to set a gleaming Forge Anvil right beside Beacon Town plaza in your name!",
        ],
      };

    case "ice_camp_cleared":
      return {
        speaker: "Astronomer Soren",
        role: "Glacier Watch Stargazer",
        portraitId: "astronomer_soren",
        lines: [
          `You drove Bram and Trix clean out of Crystal Gorge and rescued our stolen Aurora Star Lens, ${player}!`,
          "The whole mountain can breathe easy now that the Stray Crown ice camp is broken for good!",
          "Carry that Aurora Star Lens north past the Crystal Glacier Pass and ascend straight to Warden Astrid at The Aurora Observatory!",
        ],
      };

    case "starfrost_badge":
      return {
        speaker: "Warden Astrid",
        role: "Frostspire Sanctum Warden",
        portraitId: "warden_astrid",
        lines: [
          `Radiant victory beneath the northern lights, ${player}! The Starfrost Badge and the final Grand Compass Shard are officially yours!`,
          "Carry that Starfrost Badge straight back to Beacon Town and lock it into the fifth and final socket on the Grand Compass ring! When all five frontier crystals blaze together, Starfall Citadel will awaken above the clouds!",
          "My observatory artisans are already sending crystal frost stone back to Beacon Town to raise a shimmering Aurora Spire in your honor!",
        ],
      };

    case "starfall_crown":
      return {
        speaker: "Professor Ares",
        role: "Starfall Champion Celebration",
        portraitId: "prof_ares",
        lines: [
          `YOU DID IT, ${player}! YOU CLAIMED THE STARFALL CROWN ATOP STARFALL CITADEL AND CONQUERED CHAPTER ONE OF THE WILDREACH!`,
          "From your very first nervous step past the Beacon Town south gate to defeating Captain Rook's six Wildling Dragon squad above the clouds, you charted the unknown and united all five Frontier Sanctums!",
          `Even ${rival.name}, Bram, Trix, and Captain Rook himself are cheering your name! Look past the Astrolabe Spire as the Veil thins across four brand new Chapter Two horizons: the Skybound Isles, The Sunken Atoll, Echo Marshes, and Starfall Crater!`,
        ],
      };
  }
}

export function getCompassActivationDialogue(
  badgeId: "badge_sunleaf" | "badge_tidecrest" | "badge_lantern" | "badge_emberstone" | "badge_starfrost",
  state: MonsterSaveState,
): StoryDialoguePayload {
  const player = getPlayerName(state);
  const rival = getRivalTokens(state.gender);
  if (badgeId === "badge_starfrost") {
    return {
      speaker: "Professor Ares",
      role: "Lead Field Researcher",
      portraitId: "prof_ares",
      lines: [
        `WE DID IT, ${player}! ALL FIVE GRAND COMPASS CRYSTALS ARE BLAZING IN PERFECT HARMONY! Look at that glacier blue Starfrost beam joining the others high above Beacon Town!`,
        "Warden Astrid kept her promise too. A shimmering Aurora Spire now rises beside the plaza, and the whole town is cheering your name!",
        `Feel the ground humming beneath the Grand Arch to the north! Every rune on the ancient circle is awake at last, and the sky road toward Starfall Citadel is starting to form above the clouds where ${rival.name} and Captain Rook await!`,
      ],
    };
  }
  if (badgeId === "badge_sunleaf") {
    return {
      speaker: "Professor Ares",
      role: "Lead Field Researcher",
      portraitId: "prof_ares",
      lines: [
        `Whoa, ${player}! Look up! The emerald Sunleaf crystal just shot a beam straight into the clouds!`,
        "So THAT is what those ancient sockets were built for! The whole town felt that hum, and Pippa already strung up garlands and rolled out a brand new Craft Bench in the plaza to celebrate!",
        `Even better, my Field Atlas is picking up a huge surge from the Coastline Way Arch out past the Moss Courtyard. Your Tideglass Way Key is awake now! Go explore Driftglass Coast before ${rival.name} gets too far ahead!`,
      ],
    };
  }
  if (badgeId === "badge_lantern") {
    return {
      speaker: "Professor Ares",
      role: "Lead Field Researcher",
      portraitId: "prof_ares",
      lines: [
        `Unbelievable, ${player}! Three Grand Compass crystals blazing in harmony! That golden Lantern beam lit up the entire valley sky!`,
        "Warden Kael's canopy crew kept their promise too. Look at Beacon Town's brand new Lantern Watchtower gleaming right beside Survey Hall!",
        `Your Cinder Way Key is already resonating toward the Cindersteppe Way Arch beyond the Treetop Ring. With ${rival.name} and Captain Rook both racing for the mesas, the frontier has never seen an explorer like you!`,
      ],
    };
  }
  if (badgeId === "badge_emberstone") {
    return {
      speaker: "Professor Ares",
      role: "Lead Field Researcher",
      portraitId: "prof_ares",
      lines: [
        `Incredible, ${player}! Four Grand Compass crystals roaring together! That crimson Emberstone beam lit the clouds all the way to the northern horizon!`,
        "Forgemaster Torin's smiths kept their promise too. A gleaming obsidian Forge Anvil now stands proud right beside Beacon Town plaza!",
        `Only one crystal socket remains dark on the Grand Compass. Your Frost Way Key is already chiming toward Frostspire Peaks, where ${rival.name} and Captain Rook are racing next!`,
      ],
    };
  }
  return {
    speaker: "Professor Ares",
    role: "Lead Field Researcher",
    portraitId: "prof_ares",
    lines: [
      `Incredible work, ${player}! A second starlight crystal just blazed turquoise straight out of the Grand Compass ring!`,
      "Captain Mara kept her word too. Her sailors hauled coastal timber right into Beacon Town and built a brand new Ferry Pier by the plaza!",
      "Your Canopy Way Key is humming toward the giant redwoods beyond the northern arch. You've already pushed back the Veil farther than anyone in Beacon Town history!",
    ],
  };
}
