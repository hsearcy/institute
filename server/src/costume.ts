// server/src/costume.ts — the Wildreach field-story pass. Problems sometimes wear
// Wildreach adventure clothes: `spoken` tells a quick story from Sunmeadow Valley,
// Beacon Town, or Pippa's Supply Cart, while PROMPT, ANSWER, HINT, and NUMBERS stay
// untouched so the topic's envelope and trust-math guard remain intact.
//
// Rules:
// - Third-person characters only (Scout Milo / Ranger Maya) — never "you have N";
//   the child compares any "you have" against their live coin counter.
// - Real Pippa's Supply Cart item names only with their REAL coin prices;
//   otherwise generic trail gear.
// - Zero em/en dashes in spoken text (verified by nodashes.test.ts).
import { PIPPA_SHOP_ITEMS, type GenSpec } from "@institute/shared";
import type { ProblemDraft } from "./generate.ts";

/** Real items Pippa sells at her Supply Cart, for honest price references + LLM catalog. */
export const SHOP_PRICES = PIPPA_SHOP_ITEMS.map((item) => ({
  name: item.name,
  price: item.priceCoins,
}));

const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
const priceItem = (n: number) => {
  const matches = SHOP_PRICES.filter((p) => p.price === n);
  return matches.length ? pick(matches) : undefined;
};

const SCOUTS = ["Scout Milo", "Ranger Maya"];
const GEAR = ["berry basket", "field lantern", "trail compass", "supply pack"];
const norm = (s: string) => s.replace(/[−–—]/g, "-");

/** A Wildreach trail-story `spoken` for this draft, or null when the kind/shape declines.
 *  NEVER mutates the draft; callers decide whether to use it. */
export function costume(draft: ProblemDraft, kind: GenSpec["kind"]): { spoken: string } | null {
  const p = norm(draft.prompt);
  let m: RegExpMatchArray | null;

  switch (kind) {
    case "missing_addend":
    case "missing_any": {
      // Gap shapes only: "a + ? = t" or "? + b = t" (the saving-up story).
      if ((m = p.match(/^(\d+) \+ \? = (\d+)$/)) || (m = p.match(/^\? \+ (\d+) = (\d+)$/))) {
        const [have, want] = [Number(m[1]), Number(m[2])];
        const item = priceItem(want);
        const who = pick(SCOUTS);
        const gear = pick(GEAR);
        return { spoken: item
          ? pick([
            `${who} saved up ${have} coins and wants a ${item.name} from Pippa's cart. It costs ${want}. How many more coins to go?`,
            `A ${item.name} at Pippa's cart costs ${want} coins, and ${who} has ${have}. How many more to go?`,
          ])
          : pick([
            `${who} saved up ${have} coins for a ${gear} that costs ${want}. How many more coins to go?`,
            `A ${gear} at Pippa's cart costs ${want} coins, and ${who} has ${have}. How many more to go?`,
          ]) };
      }
      return null;
    }
    case "add_sub":
    case "two_digit_ones":
    case "add_2d2d":
    case "add_within_100": {
      if ((m = p.match(/^(\d+) \+ (\d+)$/))) {
        const who = pick(SCOUTS);
        return { spoken: pick([
          `${who} picked ${m[1]} wild berries along the trail this morning and ${m[2]} more after lunch. How many berries altogether?`,
          `${who} found ${m[1]} coins in one supply crate and ${m[2]} in another. How many coins in all?`,
        ]) };
      }
      if ((m = p.match(/^(\d+) - (\d+)$/))) {
        const spent = Number(m[2]);
        const item = priceItem(spent);
        const who = pick(SCOUTS);
        return { spoken: pick([
          `${who} had ${m[1]} coins and spent ${spent} at Pippa's cart${item ? ` on a ${item.name}` : ""}. How many coins are left?`,
          `${who} packed ${m[1]} berries, and a hungry Cheeknut snacked on ${spent}! How many berries are left?`,
        ]) };
      }
      return null;
    }
    case "compare_pick": {
      if (!(m = p.match(/^(Bigger|Smaller): (\d+) or (\d+)\?$/))) return null;
      const wantBig = m[1] === "Bigger";
      const [x, y] = [Number(m[2]), Number(m[3])];
      const ix = priceItem(x), iy = priceItem(y);
      if (ix && iy && ix.name !== iy.name) {
        return { spoken: `Which costs ${wantBig ? "more" : "less"}, the ${ix.name} at ${x} coins, or the ${iy.name} at ${y} coins? Tap that price!` };
      }
      return { spoken: `Two supply crates hold ${x} and ${y} coins. Tap the ${wantBig ? "bigger" : "smaller"} number!` };
    }
    case "mul": {
      if (!(m = p.match(/^(\d+) × (\d+)$/))) return null;
      return { spoken: pick([
        `Each supply crate holds ${m[1]} berries. How many berries in ${m[2]} crates?`,
        `A field satchel holds ${m[1]} Capture Orbs, and ${pick(SCOUTS)} packs ${m[2]} satchels. How many Capture Orbs is that?`,
      ]) };
    }
    case "mul_div": {
      if ((m = p.match(/^(\d+) × (\d+)$/))) {
        return { spoken: `Each berry basket holds ${m[1]} berries. How many berries in ${m[2]} baskets?` };
      }
      if ((m = p.match(/^(\d+) ÷ (\d+)$/))) {
        return { spoken: `${pick(SCOUTS)} packs ${m[1]} berries into baskets of ${m[2]}. How many baskets get filled?` };
      }
      return null;
    }
    case "ten_more_less": {
      if (!(m = p.match(/^(\d+) ([+-]) (\d+)$/))) return null;
      const [base, op, step] = [Number(m[1]), m[2], Number(m[3])];
      return { spoken: op === "+"
        ? `A field compass at Pippa's cart costs ${base} coins. The golden compass costs ${step} more. What does the golden one cost?`
        : `A trail pack at Pippa's cart costs ${base} coins, and today it is on sale for ${step} less! What does it cost now?` };
    }
    default:
      return null;
  }
}
