import { expect, test } from "bun:test";
import {
  createOwnedMonster, normalizeMonsterSave, MonsterSaveStateSchema, PIPPA_SHOP_ITEMS,
  RECIPES, TONIC_IDS, TONICS, tonicCount, useTonic, type UseTonicAction,
} from "./index";

test("old saves keep their Meadow Tonics and start with no stronger doses", () => {
  const old = normalizeMonsterSave({ profileId: "test", tonics: 7 });
  expect(old).toMatchObject({ tonics: 7, sunleafTonics: 0, driftglassTonics: 0, tonicRevision: 0 });
  expect(tonicCount(old)).toBe(7);
  const stock = { ...old, sunleafTonics: 2, driftglassTonics: 3, tonicRevision: 4 };
  expect(normalizeMonsterSave(MonsterSaveStateSchema.parse(stock))).toEqual(stock);
  expect(tonicCount(stock)).toBe(12);
});

test("shop and bench show each tonic's HP and charge more for stronger doses", () => {
  expect(TONIC_IDS).toEqual(["tonic", "sunleaf", "driftglass"]);
  let coins = 0, materials = 0;
  for (const id of TONIC_IDS) {
    const shop = PIPPA_SHOP_ITEMS.find(item => item.id === id)!;
    const recipe = RECIPES[id];
    const tonic = TONICS[id];
    expect(recipe.item).toBe(tonic.item);
    expect(shop.name).toBe(tonic.name);
    expect(shop.description).toContain(`${tonic.hp} HP`);
    expect(recipe.label).toContain(`${tonic.hp} HP`);
    expect(shop.name + shop.description + recipe.label).not.toMatch(/[-–—]/);
    expect(shop.priceCoins).toBeGreaterThan(coins);
    expect(recipe.seeds + recipe.dust).toBeGreaterThan(materials);
    coins = shop.priceCoins;
    materials = recipe.seeds + recipe.dust;
  }
});

test("only a valid tonic use changes health, supplies or revision", () => {
  const lead = createOwnedMonster("emberfox", 3, "lead", { inParty: true, partySlot: 0 });
  const camp = createOwnedMonster("twigkin", 3, "camp", { inParty: false, partySlot: null });
  const state = normalizeMonsterSave({ profileId: "test", monsters: [lead, camp] });
  const action = { type: "use_tonic", monsterId: lead.id, revision: 0 } as const;
  const invalidActions: UseTonicAction[] = [
    action, { ...action, monsterId: "missing" }, { ...action, partyHp: {} },
    { ...action, partyHp: { lead: 0 } }, { ...action, partyHp: { lead: lead.maxHp } },
    { ...action, monsterId: camp.id, partyHp: { camp: 2 } },
    { ...action, tonic: "sunleaf", partyHp: { lead: 2 } },
  ];
  for (const invalid of invalidActions) {
    const result = useTonic(state, invalid);
    expect(result.meta.healed).toBe(0);
    expect(result.state).toBe(state);
  }
  const result = useTonic(state, { ...action, partyHp: { lead: lead.maxHp - 3, camp: 0 } });
  expect(result.meta.healed).toBe(3);
  expect(result.state.monsters).toEqual([lead, camp]);
  expect(result.state.tonics).toBe(1);
  expect(result.state.tonicRevision).toBe(1);
});

test("a battle snapshot preserves move healing and other party wounds without reviving allies", () => {
  const monsters = ["lead", "wounded", "fallen"].map((id, partySlot) => ({
    ...createOwnedMonster("twigkin", 20, id, { inParty: true, partySlot }),
    hp: id === "fallen" ? 0 : 10,
  }));
  const state = normalizeMonsterSave({ profileId: "test", monsters });
  const result = useTonic(state, { type: "use_tonic", monsterId: "lead", revision: 0,
    partyHp: { lead: 20, wounded: 4, fallen: 10 } });
  expect(result.meta.healed).toBe(40);
  expect(result.state.monsters.map(m => m.hp)).toEqual([60, 4, 0]);
});
