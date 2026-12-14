import {
  MONSTER_SPECIES,
  type MonsterSaveState,
  type MonsterSpeciesId,
} from "./monsters";
import {
  WORLD_COLLECTIBLES,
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
      "Long ago, a vast frontier called the Wildreach glowed with ancient stone Way Arches, all tuned to the Grand Compass at the heart of the land.",
      "Then came the Starfall. The Grand Compass shattered, and a shimmering silver mist called the Veil sealed the outer regions away.",
      "Now, after generations of silence, the Veil is finally pulling back. Wildlings are stirring in the tall grass, and the Frontier Institute has built Beacon Town right at the edge of the unknown.",
      `Today is your first morning as a Junior Explorer, ${player}! Walk over to Survey Hall in Beacon Town to meet Professor Ares and begin your expedition.`,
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
        "See that giant stone ring in the plaza? That is the Grand Compass. When the Starfall shattered it, the silver Veil hid five whole regions beyond our hills.",
        "Now the Veil is thinning, and my map is embarrassingly blank! Your mission is to explore each region, befriend roaming Wildlings, and challenge each Sanctum Warden for their Frontier Badge.",
        "Every Warden guards a Way Key that lights a Way Arch and pulls back the Veil. Light all five Badges on the Grand Compass, and the Grand Arch right here in town will open the road to the legendary Starfall Citadel!",
        "First, take this Field Atlas to record every Wildling you meet. Now for the best part: pick your very first partner Wildling!",
      ],
    };
  }

  const resolvedName =
    partnerName?.trim() ||
    (speciesId ? MONSTER_SPECIES[speciesId].name : "your new partner");

  let bondLine = `${resolvedName}! Oh, wonderful pick! Look how excited your new partner already is to travel with you.`;
  if (speciesId === "emberfox") {
    bondLine = `${resolvedName}! Look at that bright ember tail sparking already! That brave little fox is bursting to race into the tall grass with you.`;
  } else if (speciesId === "twigkin") {
    bondLine = `${resolvedName}! Look how happily those sprouting crown twigs wiggle! Steady roots make the very best trail partner.`;
  } else if (speciesId === "dewshell") {
    bondLine = `${resolvedName}! Look at that joyful little splash! Calm, sturdy, and ready for every brook and coastal tidepool.`;
  }

  return {
    speaker: "Professor Ares",
    role: "Lead Field Researcher",
    portraitId: "prof_ares",
    lines: [
      bondLine,
      "Quick field tip before you head out. In the tall grass, you can sneak right up on roaming Wildlings to surprise them or try a quiet capture with your Capture Orbs.",
      "Once a battle begins, your quick thinking powers every move your Wildling makes. Trust your brain and your partner!",
      "Head south through the Beacon Town gate into Sunmeadow Valley whenever you are ready. Warden Rowan awaits at the Moss Courtyard!",
      `Oh, one last warning. Another rookie named ${rival.name} picked a partner five minutes ago and ran off bragging. Try not to let ${rival.obj} get under your skin!`,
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
            `Ready to pick your very first Wildling partner, ${player}?`,
            "Step right up here at Survey Hall whenever you are set, and we will launch your expedition into Sunmeadow Valley!",
          ],
        };
      }

      if (hasBadge(state, "badge_tidecrest")) {
        const atlasNote =
          discoveredCount >= 7
            ? "And look at your Field Atlas! You have befriended every single Wildling known across both regions. True Frontier Ace work!"
            : discoveredCount >= 5
              ? `Your Field Atlas already shines with ${discoveredCount} unique Wildlings! Keep exploring both regions and finishing town requests while we chart the next trail.`
              : "Keep wandering Sunmeadow Valley and Driftglass Coast to fill your Field Atlas while we chart the giant redwoods ahead!";

        return {
          speaker: "Professor Ares",
          role: "Lead Field Researcher",
          portraitId: "prof_ares",
          lines: [
            `Two Frontier Badges gleaming on your coat, ${player}! Warden Rowan and Captain Mara both sent glowing reports back to Beacon Town.`,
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
              `Word travels fast across the Way Arch, ${player}! You chased Lieutenant Trix right out of Smuggler's Tidecave and rescued the Lighthouse Prism!`,
              "Head up to the Leaning Lighthouse on Driftglass Coast, align both crystal mirrors, and challenge Captain Mara for the Tidecrest Badge!",
            ],
          };
        }

        const extraLine =
          discoveredCount >= 5 && !state.claimedQuests.includes("q_atlas_1")
            ? `Whoa, you also logged ${discoveredCount} unique Wildlings in your Field Atlas! Open your Quest Journal to claim your Atlas Check In reward!`
            : "Step through the Coastline Way Arch east of the Moss Courtyard and introduce yourself to Ferryman Old Sal at Saltpray Post!";

        return {
          speaker: "Professor Ares",
          role: "Lead Field Researcher",
          portraitId: "prof_ares",
          lines: [
            `Look at that Sunleaf Badge shining! ${rival.name} already ran past here bragging, by the way. I think you are about to ruin ${rival.poss} whole week.`,
            "Carry your Tideglass Way Key to the eastern Way Arch, light the stone, and watch the Veil roll back from Driftglass Coast!",
            extraLine,
          ],
        };
      }

      if (hasFlag(state, "r1_mill_cleared")) {
        const lines = [
          "Bandana wearing treasure hunters prying at the Old Windmill? So the Stray Crown really is chasing ancient Way Stones across the Wildreach.",
          `Great work sending Bram and Trix packing, ${player}! Climb north up Sunstone Ridge and show Warden Rowan what your squad can do at the Moss Courtyard.`,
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
            `Whoa, ${discoveredCount} unique Wildlings recorded in your Field Atlas already, ${player}? You have the instincts of a seasoned Frontier Scout!`,
            "Follow the South Trail past Scout Milo, cross Pebblebrook Bridge, and climb toward Warden Rowan at the Moss Courtyard!",
          ],
        };
      }

      return {
        speaker: "Professor Ares",
        role: "Lead Field Researcher",
        portraitId: "prof_ares",
        lines: [
          `Sunmeadow Valley is waiting right down the South Trail, ${player}. Keep an eye out for Scout Milo along Birchlight Path and Bridgekeeper Owen at Pebblebrook Bridge.`,
          "Check the tall grass and Pebble Pond for roaming Wildlings to fill your Field Atlas, and rest at any campfire whenever your team needs a breather!",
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
            "Welcome to Pippa's Supply Post! Once Professor Ares introduces you to your first Wildling partner, stop right back by my wagon!",
            "I keep fresh Capture Orbs, Meadow Tonics, and sweet XP Berries stocked for every Junior Explorer.",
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
              `Welcome back, ${player}! Look at the flower garlands and new Craft Bench brightening Beacon Town since you won the Sunleaf Badge!`,
              "I even rolled a seaside cart through the Way Arch to Saltpray Post. Stock up on Capture Orbs, Meadow Tonics, or XP Berries anytime!",
            ],
          };
        }
        return {
          speaker: "Merchant Pippa",
          role: "Beacon Town Supply Post",
          portraitId: "merchant_pippa",
          lines: [
            `My red satchel is safe behind the counter thanks to you, ${player}! Not even a single berry squished!`,
            "Need extra Capture Orbs, Meadow Tonics, or sweet XP Berries for Sunmeadow Valley? Everything is fresh off the wagon!",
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
            "Not a single berry squished! You are a lifesaver. Claim your extra Capture Orbs on the house and browse my supplies anytime!",
          ],
        };
      }

      return {
        speaker: "Merchant Pippa",
        role: "Beacon Town Supply Post",
        portraitId: "merchant_pippa",
        lines: [
          "Welcome to Pippa's Supply Post! Need Capture Orbs, Meadow Tonics, or sweet XP Berries for the trail?",
          "Oh, and thank goodness an explorer walked by! A cheeky Wildling startled me in western Birchlight Meadow, and I dropped my red satchel beside a fallen mossy log.",
          "Bring my red satchel back and I will load you up with extra Capture Orbs!",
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
            "The trail north up Sunstone Ridge to the Moss Courtyard is wide open. Warden Rowan will be proud to meet your squad!",
          ],
        };
      }

      if (millCleared) {
        return {
          speaker: "Old Miller Hale",
          role: "Windmill Keeper",
          lines: [
            `Bless your boots, ${player}! You chased those bandana rascals right off my hill and brought back the Sunstone Key!`,
            "Listen to those sails turning again! The path north to Sunstone Ridge and the Moss Courtyard is clear, and I set aside a thank you reward for you!",
          ],
        };
      }

      return {
        speaker: "Old Miller Hale",
        role: "Windmill Keeper",
        lines: [
          "Oh dear, oh dear! Those purple bandana rascals calling themselves the Stray Crown jammed my whole waterwheel!",
          `Two loud troublemakers named Bram and Trix are tugging at the glowing Sunstone Key right up by my windmill door. Please chase them off, ${player}!`,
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
          "Bad news if you came to challenge Captain Mara, though. Stray Crown bandits sailed into Smuggler's Tidecave and swiped the Lighthouse Prism right out of her tower!",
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
            `Look at those turquoise sea glass lanterns glowing along the boardwalk, ${player}! Saltpray Post looks magical!`,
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
          `Hold up, fellow rookie! Professor Ares asked me to check every new explorer heading toward Pebblebrook Creek.`,
          "I just finished training my Puffowl under these birch trees. Show me what your squad can do!",
        ],
        victoryLines: [
          `Whoa, your Wildlings mean business, ${player}!`,
          "Go right on ahead down the valley road toward Pebblebrook Bridge. You are going to go far!",
        ],
        defeatLines: [
          "Good warm up! Every great explorer takes a breather now and then.",
          "Rest up by the Beacon Town campfire behind you and try me again anytime!",
        ],
        postDefeatLines: [
          "Bridgekeeper Owen guards Pebblebrook Bridge down south. He loves a spirited match!",
          "Keep sneaking through the tall grass too, there are plenty of Wildlings waiting to join your team.",
        ],
      };

    case "tr_r1_nia":
      return {
        introLines: [
          "Spotted my secret berry overlook in the birch trees, did you?",
          "Nobody peeks inside that hidden treasure chest without a quick friendly Wildling match first!",
        ],
        victoryLines: [
          "Fair and square! What a cheerful team you have.",
          "The supplies tucked inside that chest over by the ferns are all yours!",
        ],
        defeatLines: [
          "Ha, my forest team knows these birch groves well!",
          "Rest up at camp and come back whenever you want a sunny rematch.",
        ],
        postDefeatLines: [
          "Have you spotted Pippa's red satchel beside the fallen mossy log nearby?",
          "She dropped it when a wild Twigkin popped out and surprised her!",
        ],
      };

    case "tr_r1_owen":
      return {
        introLines: [
          "Stop right there, explorer! Pebblebrook Bridge leads deep into the valley.",
          "Nobody crosses my stones without proving their Wildling team can hold the line!",
        ],
        victoryLines: [
          `Strong work, ${player}! You earned safe passage across Pebblebrook Bridge.`,
          "Watch out near the Old Windmill to the east, though. Some loud strangers in purple bandanas were poking around up there!",
        ],
        defeatLines: [
          "This bridge stays closed for just a little longer!",
          "Train in Birchlight Meadow, heal at camp, and come back ready to roll.",
        ],
        postDefeatLines: [
          `${rival.name} sprinted across this bridge right before you, bragging the whole way!`,
          "Keep an eye on Old Miller Hale's windmill to the east. Those bandana folks looked up to no good.",
        ],
      };

    case "tr_r1_rival1":
      return {
        introLines: [
          `Still catching up, slowpoke? I crossed Pebblebrook Bridge ten minutes ago, ${player}!`,
          "Only problem is, some goofy crew in purple bandanas jammed the waterwheel over at the Old Windmill, so everybody is in an uproar.",
          "Before I go chase them off myself, let us see if your squad can even keep pace with mine!",
        ],
        victoryLines: [
          "Wait, what?! Hey, my team was not even warmed up yet!",
          `Enjoy your lucky win, ${player}. You still have to clear the windmill mess first, and by the next Way Arch I will be miles ahead of you!`,
        ],
        defeatLines: [
          "Boom! Told you I am the fastest rookie at the Frontier Institute!",
          "Rest up by a campfire and try to keep up. Try not to let the windmill bandits scare you off!",
        ],
        postDefeatLines: [
          "The Old Windmill is right up the eastern hill. Those Stray Crown clowns jammed something loud up there.",
          "Do not get comfortable! I am still reaching Warden Rowan's Moss Courtyard before you!",
        ],
      };

    case "tr_r1_grunt1":
      return {
        introLines: [
          "Hey, beat it, Institute rookie! The Stray Crown claimed this windmill first!",
          "Lieutenants Bram and Trix are busy with totally official treasure business. Nobody gets past my barricade!",
        ],
        victoryLines: [
          "Yikes! That was way too fast!",
          "Bram! Trix! We have Institute company coming up the hill!",
        ],
        defeatLines: [
          "Haha! Nobody crashes a Stray Crown treasure hunt!",
          "Come back once your Wildlings catch their breath if you want round two.",
        ],
        postDefeatLines: [
          "Okay, okay, I am staying out of your way!",
          "Just do not tell Captain Rook I let you past the barricade, alright?",
        ],
      };

    case "tr_r1_bram_trix":
      return {
        introLines: [
          "Bram: Almost got it, Trix! One more pull and this shiny Sunstone Key is ours!",
          "Trix: Bram, stop pulling! You jammed the whole waterwheel! Wait, who is that kid?!",
          "Bram: Aha! Witness the mighty Stray Crown! Captain Rook sent us to collect every ancient relic in the Wildreach, starting right here!",
          "Trix: Step aside, rookie, or face our unbeatable squad!",
        ],
        victoryLines: [
          "Bram: Whoa, wait, how did a brand new Institute kid flatten our whole team?!",
          "Trix: Tactical retreat! Drop the heavy glowing rock, Bram, that was totally part of the plan!",
          "Trix: We are heading for Driftglass Coast! You have not seen the last of the Stray Crown!",
        ],
        defeatLines: [
          "Bram: Aha! Victory for the mighty Stray Crown!",
          "Trix: Catch your breath, rookie, and come back if you dare!",
        ],
        postDefeatLines: [
          "Bram: We are packing up! Dropping the Sunstone Key was totally on purpose, right Trix?",
          "Trix: Quiet, Bram! Good luck climbing Sunstone Ridge to meet Warden Rowan, kid!",
        ],
      };

    case "tr_r1_tessa":
      return {
        introLines: [
          "Love a good uphill climb! Look at that sweeping view across Sunstone Ridge.",
          "Care to trade a few lively moves on the overlook before heading to the Sanctum?",
        ],
        victoryLines: [
          "What a match! Your Wildlings climb just as well as they battle.",
          "Watch the sunny ledges around this plateau for three glowing Sunberries!",
        ],
        defeatLines: [
          "Keep climbing, explorer! The ridge breeze will lift your spirits right up.",
          "Come back anytime for another friendly cliffside duel!",
        ],
        postDefeatLines: [
          "You can almost see Beacon Town's Grand Compass from up here!",
          "Ranger Cole guards the steps north into the Moss Courtyard.",
        ],
      };

    case "tr_r1_cole":
      return {
        introLines: [
          "Just past these mossy steps sits the Moss Courtyard, home of Warden Rowan.",
          "Before you step inside the Sanctum, let me see if your squad is truly ready!",
        ],
        victoryLines: [
          `Yep, you are definitely Sanctum ready, ${player}!`,
          "Step onto both glowing mossy rune plates inside the courtyard to raise the stone walkways to Warden Rowan's dais!",
        ],
        defeatLines: [
          "Almost there! Your squad has awesome spark.",
          "Rest up at camp, train on Sunstone Ridge, and give me another go!",
        ],
        postDefeatLines: [
          "Remember to step on both mossy rune plates inside the courtyard to awaken the path!",
          "Warden Rowan is going to love battling your team. Go grab that Sunleaf Badge!",
        ],
      };

    case "tr_r1_fern":
      return {
        introLines: [
          "Welcome to the Moss Courtyard! Step lightly across these ancient sunlit stones.",
          "Beat me in a Sanctum warm up to earn your stride across the courtyard!",
        ],
        victoryLines: [
          "Smooth footing and bright teamwork!",
          "Step onto the glowing mossy rune plates to open the way to Warden Rowan's central dais.",
        ],
        defeatLines: [
          "Steady your roots and try the courtyard again!",
          "The sunlit moss welcomes every explorer back.",
        ],
        postDefeatLines: [
          "Little Sanctum tip: Fire and Flying moves shine extra bright against Grass Wildlings!",
          "Step on both glowing moss plates so Warden Rowan's dais awakens.",
        ],
      };

    case "tr_r1_jasper":
      return {
        introLines: [
          "Warden Rowan watches from the central dais just ahead.",
          "Show me your squad can match the calm rhythm of Sunmeadow's wildflowers!",
        ],
        victoryLines: [
          "Well fought! Your bond with your Wildlings shines clear as morning sun.",
          "Step right up to the sunlit dais and meet Warden Rowan!",
        ],
        defeatLines: [
          "Good hustle, explorer! You grow sharper with every turn.",
          "Heal up by the campfire and come challenge me again anytime.",
        ],
        postDefeatLines: [
          "Warden Rowan's Grass team is calm, sturdy, and proud.",
          "Step on both mossy rune plates if you have not yet, and show the Warden your best!",
        ],
      };

    case "tr_r1_rowan":
      return {
        introLines: [
          `Welcome to the Moss Courtyard, ${player}. I am Warden Rowan, keeper of Sunmeadow's sunlit ruins.`,
          "Every great journey across the Wildreach begins with steady roots and trust between explorer and Wildling.",
          "Step onto the dais and show me the bond you have built with your team!",
        ],
        victoryLines: [
          `Magnificent, ${player}! Calm, clever, and full of heart. You have truly earned the Sunleaf Badge!`,
          "Take the Tideglass Way Key as well. Carry it east to the Coastline Way Arch, and watch the silver Veil part to reveal Driftglass Coast!",
        ],
        defeatLines: [
          "Strong effort, young explorer! Even the tallest birch takes a little time to grow.",
          "Rest at camp, train along Sunstone Ridge, and come challenge my dais again anytime.",
        ],
        postDefeatLines: [
          "Your Sunleaf Badge looks proud on your vest! Beacon Town is already celebrating with flower garlands.",
          "Head east to the Coastline Way Arch whenever you are ready to step into Driftglass Coast!",
        ],
      };

    // ============ REGION 2: DRIFTGLASS COAST ============
    case "tr_r2_sammy":
      return {
        introLines: [
          "Hey there, newcomer! My Wildling squad rules the Shellwind Cove tidepools!",
          "Beat me in a splashy duel and the boardwalk onto the Sea Stack Causeway is all yours!",
        ],
        victoryLines: [
          "Splash out! You really did earn that Sunleaf Badge!",
          "Alright, pass right on through to the Sea Stack Causeway, hotshot!",
        ],
        defeatLines: [
          "Whoa, reeled you right in like a prize tidepool catch!",
          "Dry off at the Saltpray Post campfire and challenge me again anytime.",
        ],
        postDefeatLines: [
          "Watch your balance out on the Sea Stack Causeway! The ocean breeze gets lively.",
          "Sailor Scout Juno guards the middle bridge up ahead!",
        ],
      };

    case "tr_r2_leo":
      return {
        introLines: [
          "Finders keepers under this sea glass arch! Captain Mara is my all time hero!",
          "Want a peek at the coastal treasure chest tucked here? Battle me for it!",
        ],
        victoryLines: [
          "Fair fight! That shiny coastal chest is all yours.",
          "Check the sandy tidepools around Shellwind Cove for glowing driftglass shards too!",
        ],
        defeatLines: [
          "Good waves! My tidepool team held the beach today.",
          "Rest up at Saltpray Post and come back whenever you want a rematch!",
        ],
        postDefeatLines: [
          "Coastal tip: Electric and Grass moves make a huge splash against Water Wildlings!",
          "Did you find all four turquoise driftglass shards for Pippa's boardwalk lanterns yet?",
        ],
      };

    case "tr_r2_juno":
      return {
        introLines: [
          "Watch your balance on the Sea Stack Causeway, explorer!",
          "Nobody crosses my windswept bridge without proving their sea legs in a proper duel!",
        ],
        victoryLines: [
          "Steady as a lighthouse! Smooth sailing straight across!",
          `${rival.name} is waiting just ahead at the overlook, looking pretty fired up!`,
        ],
        defeatLines: [
          "A bit choppy out here today! Even the best sailors reset their sails.",
          "Rest up at Saltpray Post and come sail back across!",
        ],
        postDefeatLines: [
          "Smuggler's Tidecave sits just south of the causeway overlook.",
          "We spotted suspicious purple Stray Crown scarves sneaking down toward the cavern!",
        ],
      };

    case "tr_r2_eli":
      return {
        introLines: [
          "Best ocean breeze in the whole Wildreach right up on this cliff!",
          "From here you can see the Leaning Lighthouse across the surf. Ready for a quick cliffside battle?",
        ],
        victoryLines: [
          "Awesome moves! You battled like a true coastal explorer.",
          "Help yourself to the hidden treasure chest tucked over by the sea rock!",
        ],
        defeatLines: [
          "Great duel! Enjoy the sea breeze and try me again soon.",
          "Saltpray Post's campfire is always warm if your squad needs a boost.",
        ],
        postDefeatLines: [
          "The Leaning Lighthouse beacon went dark earlier today.",
          "I would bet my compass that the Stray Crown hid the Prism inside Smuggler's Tidecave!",
        ],
      };

    case "tr_r2_rival2":
      return {
        introLines: [
          `Oh great, you again, ${player}! Wait, you already crossed the Coastline Way Arch?!`,
          "Look, I had those purple bandana clowns inside Smuggler's Tidecave completely handled, okay? I did NOT need help!",
          "Before we chase them out and get that Lighthouse open, battle me right here so I can prove Sunmeadow was a fluke!",
        ],
        victoryLines: [
          "Ugh, fine, you are getting seriously annoying! Okay, maybe you did get stronger.",
          "Go grab that Lighthouse Prism then! Just know I am still beating Captain Mara before you!",
        ],
        defeatLines: [
          "Now that is what I am talking about! Back on top where I belong!",
          "Catch your breath at Saltpray Post and meet me right back on the causeway!",
        ],
        postDefeatLines: [
          "Smuggler's Tidecave is right down the southern path. Go show Lieutenant Trix who runs this coast!",
          "Once that Prism is back, race you to the top of Captain Mara's Leaning Lighthouse!",
        ],
      };

    case "tr_r2_grunt2":
      return {
        introLines: [
          "No entry, landlubber! This sea cave is private Stray Crown property!",
          "Our rogue skiff is parked right inside, and Lieutenant Trix said zero Institute snoops!",
        ],
        victoryLines: [
          "Ack! How did you wash right through my team?!",
          "Lieutenant Trix! That Institute explorer from the windmill is here!",
        ],
        defeatLines: [
          "Back to the boardwalk with you, landlubber!",
          "Nobody sneaks past the Stray Crown sea watch!",
        ],
        postDefeatLines: [
          "Lieutenant Trix is right inside the tidecave with the glowing Lighthouse Prism.",
          "Honestly, I only joined the Stray Crown because I liked the purple scarf...",
        ],
      };

    case "tr_r2_trix":
      return {
        introLines: [
          `Well, well! If it is not our favorite little Institute shadow from the windmill, ${player}!`,
          "We borrowed Captain Mara's shiny Lighthouse Prism so nobody unlocks the next Way Arch before Captain Rook does. Brilliant plan, right?",
          "Our skiff is loaded, the reef is ours, and my coastal crew is unstoppable. En garde!",
        ],
        victoryLines: [
          "Ack! How did you break through my whole coastal crew?!",
          "Fine, keep the heavy glowing Prism! Bram, untie the boat, we are heading north for the giant redwoods of Whispering Canopy!",
          "Our next move will be ten times grander anyway! Trix, out!",
        ],
        defeatLines: [
          "Told you my plan was totally unstoppable!",
          "Heal up at Saltpray Post and come back if you dare!",
        ],
        postDefeatLines: [
          "Take the shiny Lighthouse Prism north to Captain Mara's Leaning Lighthouse!",
          "Captain Rook is going to hear all about you in Whispering Canopy!",
        ],
      };

    case "tr_r2_nadia":
      return {
        introLines: [
          "You brought back the Lighthouse Prism! The whole cove owes you a huge cheer!",
          "Captain Mara only opens the Leaning Lighthouse plaza for explorers who can get past me first. Ready?",
        ],
        victoryLines: [
          "You passed with flying colors! What a spirited squad!",
          "Light both crystal mirror pedestals around the plaza to align the beacon and face Captain Mara!",
        ],
        defeatLines: [
          "Almost! Your team is super close to Lighthouse ready.",
          "Heal up at Saltpray Post and give me another lively match!",
        ],
        postDefeatLines: [
          "Activate both crystal mirror pedestals around the Leaning Lighthouse to spin up the beam!",
          "Captain Mara is waiting up on the lantern deck with a big grin!",
        ],
      };

    case "tr_r2_penn":
      return {
        introLines: [
          "All hands on deck! Welcome aboard the crookedest Sanctum in the Wildreach!",
          "Beat my crew, align the crystal mirror pedestals, and climb on up!",
        ],
        victoryLines: [
          "Aye, sharp battling! Up toward the lantern deck you go!",
          "Make sure both crystal mirrors are glowing to wake Captain Mara's beam!",
        ],
        defeatLines: [
          "Rough seas today! Keep your sea legs steady and try again!",
          "Saltpray Post's campfire will patch your team right up.",
        ],
        postDefeatLines: [
          "Captain Mara's squad moves fast like an ocean squall. Stay nimble!",
          "Turn both crystal mirrors to unlock the final duel on the deck!",
        ],
      };

    case "tr_r2_cora":
      return {
        introLines: [
          "Every navigator reads the wind, the waves, and the stars.",
          "One last mirror beam to align! Show me you can steer through rough seas!",
        ],
        victoryLines: [
          "Brilliant course! The lantern deck is wide open!",
          "Captain Mara is waiting right ahead to test your crew!",
        ],
        defeatLines: [
          "Good sailing! Chart a fresh course and take another run at the deck.",
          "You have real explorer grit!",
        ],
        postDefeatLines: [
          "Captain Mara is going to love battling your squad!",
          "Keep Electric and Grass moves handy against her Water Wildlings.",
        ],
      };

    case "tr_r2_mara":
      return {
        introLines: [
          `Hahaha! Welcome aboard the crookedest arena in the Wildreach, ${player}!`,
          "Thanks for hauling my Lighthouse Prism right back from those sea cave bandits. You have real frontier spirit!",
          "Hope you brought your sea legs, because my coastal crew rides the high tide. Let us battle!",
        ],
        victoryLines: [
          `What a squall! You steered right through my best team without blinking, ${player}!`,
          "Take the Tidecrest Badge and the Canopy Way Key! The northern arch leads straight toward the giant redwoods of Whispering Canopy!",
          "Oh, and tell Beacon Town I sent timber to finish their brand new Ferry Pier in your honor!",
        ],
        defeatLines: [
          "Hahaha, awesome grit, sailor! That was a blast!",
          "Dry off by the campfire at Saltpray Post and climb back up anytime you want a rematch!",
        ],
        postDefeatLines: [
          "With two Frontier Badges gleaming, Beacon Town's Ferry Pier is open and the Canopy Way Arch is humming!",
          "Safe winds wherever the Veil parts next, explorer!",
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
          `Nice work stepping out into Sunmeadow Valley, ${player}! Look at all those wildflowers and birch groves.`,
          "Keep your eyes peeled for wooden treasure chests tucked behind trees and boulders, and remember that campfires heal your whole squad anytime.",
          "Follow the trail south past Scout Milo, cross Pebblebrook Bridge, and aim for Warden Rowan at the Moss Courtyard. I am cheering for you!",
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
          : "Five unlit star sockets curve around the ancient stone ring, waiting for five Frontier Badges to awaken them.";
      return {
        speaker: "Grand Arch",
        role: "Ancient Monument",
        lines: [
          "A gentle golden hum vibrates through the towering stone arch at the north edge of Beacon Town.",
          statusLine,
          "Professor Ares says when all five Badges shine together, this arch will lift explorers straight into the clouds of Starfall Citadel!",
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
        "Sunlight dances across the clear blue ripples of Pebble Pond, tucked in western Birchlight Meadow!",
        "Splashy Wildlings love playing along these grassy banks, and old mossy logs nearby often hide lost explorer gear.",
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
            "The giant wooden sails of Old Miller Hale's windmill turn happily in the sunlit breeze once more!",
            "With the Stray Crown chased away, the uphill path north to Sunstone Ridge looks clear and inviting.",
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
        "Keep an eye out for glowing Sunberries for Camp Cook Bramwell, and follow the ridge north to the Moss Courtyard!",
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
        "Welcome to the Moss Courtyard, young explorer! Ancient stone pillars frame this sunlit Sanctum garden.",
        "Step onto both glowing mossy rune plates beside the apprentices to awaken the path to my central dais!",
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
      return {
        speaker: "Coastline Way Arch",
        role: "Ancient Way Arch",
        lines: [
          "A towering mossy stone arch stands right at the edge of the shimmering silver Veil, smelling faintly of ocean spray.",
          "Its turquoise runes stay quiet for now. Earn the Sunleaf Badge and Tideglass Way Key from Warden Rowan to wake it up!",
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
      minDiscovered: 3,
    },
    build: (state) => {
      const player = getPlayerName(state);
      return {
        speaker: "Professor Ares",
        role: "Frontier Signal",
        portraitId: "prof_ares",
        lines: [
          `Incredible news, ${player}! Your Field Atlas just crossed three unique Wildlings, and the meadow ruins began to shimmer!`,
          "Old frontier legends say the gentle woodland guardian Briarstag only reveals itself to explorers who truly befriend the wilds.",
          "Keep your eyes open near the sunlit glade shrine in Sunmeadow Valley. You might spot glowing starlight antlers!",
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
      x: -42,
      z: 10,
      radius: 22,
      requiresStarter: true,
    },
    build: (state) => {
      const player = getPlayerName(state);
      return {
        speaker: "Professor Ares",
        role: "Coastal Discovery",
        portraitId: "prof_ares",
        lines: [
          `Welcome to Driftglass Coast, ${player}! Turquoise tidepools, white sea stacks, and Saltpray Post right on the boardwalk!`,
          "Nobody from the Institute has set foot on these sands in a hundred years. Go say hello to Ferryman Old Sal and find out what is happening at the Leaning Lighthouse!",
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
          `Way to go, ${player}! You just befriended a brand new Wildling and lit up a fresh page in your Field Atlas!`,
          "Any Wildling not traveling on your active squad gets to nap and play right inside Beacon Town's Meadow Pasture.",
          "Keep sneaking through tall grass and building a balanced team of different elements!",
        ],
      };

    case "mill_cleared":
      return {
        speaker: "Professor Ares",
        role: "Frontier Report",
        portraitId: "prof_ares",
        lines: [
          `You recovered the Sunstone Key and sent Bram and Trix running, ${player}!`,
          "Stop by Old Miller Hale to see the windmill sails spinning again, then climb Sunstone Ridge toward Warden Rowan's Moss Courtyard.",
          "If Captain Rook's Stray Crown is hunting Way Stones across the Wildreach, we are going to stay one step ahead of them!",
        ],
      };

    case "sunleaf_badge":
      return {
        speaker: "Warden Rowan",
        role: "Sunmeadow Sanctum Warden",
        portraitId: "warden_rowan",
        lines: [
          `Congratulations, ${player}! The Sunleaf Badge shines on your vest, and the first socket on Beacon Town's Grand Compass just lit bright emerald!`,
          "Word already reached town too. Pippa and the builders set up flower garlands and a new Craft Bench in your honor!",
          "Carry your Tideglass Way Key east to the Coastline Way Arch whenever you are ready to part the Veil to Driftglass Coast!",
        ],
      };

    case "way_arch_unlocked":
      return {
        speaker: "Professor Ares",
        role: "Lead Field Researcher",
        portraitId: "prof_ares",
        lines: [
          "The Tideglass Way Key resonates with the ancient stone! Turquoise starlight swirls through the entire arch!",
          `Whoa, look at that glow, ${player}! The silver Veil just pulled all the way back from Driftglass Coast!`,
          `Step straight through whenever you are ready. Good luck beating ${rival.name} to Captain Mara's Leaning Lighthouse!`,
        ],
      };

    case "prism_recovered":
      return {
        speaker: "Ferryman Old Sal",
        role: "Saltpray Post",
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
          `Three cheers for ${player}! The Tidecrest Badge gleams on your coat, and a second starlight socket now shines on Beacon Town's Grand Compass!`,
          "My sailors already sent fresh timber through the Way Arch to finish Beacon Town's brand new Ferry Pier!",
          "With the Canopy Way Key in your pack, the northern arch is humming toward the giant redwoods of Whispering Canopy. Adventure awaits!",
        ],
      };
  }
}
