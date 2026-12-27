import { UNIT_LIST, UNITS } from '../data/units';
import { BoardUnitInstance, GameMode, ItemId, ShopSlot } from '../types/game';
import { equipItemOnUnit } from './synergy';

export const BENCH_SIZE = 6;
export const SHOP_SIZE = 5;
export const ROLL_COST = 2;
export const XP_COST = 4;
export const XP_GAIN = 4;

// Level -> XP required to reach NEXT level (max level 7)
export const LEVEL_XP_CURVE: Record<number, number> = {
  3: 4,
  4: 8,
  5: 12,
  6: 16,
  7: 999,
};

// Shop cost odds [cost1, cost2, cost3, cost4] by player level
export const LEVEL_SHOP_ODDS: Record<number, [number, number, number, number]> = {
  3: [0.75, 0.25, 0.0, 0.0],
  4: [0.55, 0.35, 0.1, 0.0],
  5: [0.35, 0.35, 0.25, 0.05],
  6: [0.22, 0.33, 0.3, 0.15],
  7: [0.14, 0.26, 0.35, 0.25],
};

export function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates 5 shop cards respecting wave-progressive unlocking (in campaign mode),
 * level odds, and +15% soft-pity pair weighting so short 8-round runs feel rewarding.
 */
export function rollShop(params: {
  wave: number;
  level: number;
  mode: GameMode;
  ownedUnits: BoardUnitInstance[];
  hasFewShotAugment?: boolean;
  rng?: () => number;
}): ShopSlot[] {
  const { wave, level, mode, ownedUnits, hasFewShotAugment = false, rng = Math.random } = params;

  const unlocked = UNIT_LIST.filter((u) => mode === 'sandbox' || u.unlockWave <= wave);
  const baseOdds = [...(LEVEL_SHOP_ODDS[Math.min(7, Math.max(3, level))] ?? LEVEL_SHOP_ODDS[3])] as [
    number,
    number,
    number,
    number,
  ];

  if (hasFewShotAugment) {
    baseOdds[0] = Math.max(0.1, baseOdds[0] - 0.1);
    baseOdds[2] += 0.06;
    baseOdds[3] += 0.04;
  }

  // Count owned copies and traits for +15% soft-pity pair weighting
  const ownedCount: Record<string, number> = {};
  const ownedTraits = new Set<string>();
  for (const u of ownedUnits) {
    if (u.star < 3) {
      ownedCount[u.defId] = (ownedCount[u.defId] ?? 0) + 1;
    }
    const def = UNITS[u.defId];
    if (def) def.traits.forEach((t) => ownedTraits.add(t));
  }

  const slots: ShopSlot[] = [];

  for (let i = 0; i < SHOP_SIZE; i++) {
    // Filter cost tiers that actually have unlocked units
    const availableCosts = [1, 2, 3, 4].filter((c) => unlocked.some((u) => u.cost === c));
    const weightedCosts = availableCosts.map((c) => ({ cost: c, weight: Math.max(0.05, baseOdds[c - 1]) }));
    const totalCostW = weightedCosts.reduce((s, x) => s + x.weight, 0);

    let r = rng() * totalCostW;
    let chosenCost = availableCosts[0];
    for (const wc of weightedCosts) {
      r -= wc.weight;
      if (r <= 0) {
        chosenCost = wc.cost;
        break;
      }
    }

    const candidates = unlocked.filter((u) => u.cost === chosenCost);
    const weightedCandidates = candidates.map((u) => {
      let weight = 1;
      const copies = ownedCount[u.id] ?? 0;
      if (copies >= 2) weight += 0.45; // strong pair completion nudge
      else if (copies === 1) weight += 0.2;
      if (u.traits.some((t) => ownedTraits.has(t))) weight += 0.12;
      return { unit: u, weight };
    });

    const totalUnitW = weightedCandidates.reduce((s, x) => s + x.weight, 0);
    let ur = rng() * totalUnitW;
    let chosen = candidates[0];
    for (const wc of weightedCandidates) {
      ur -= wc.weight;
      if (ur <= 0) {
        chosen = wc.unit;
        break;
      }
    }

    slots.push({ slotIndex: i, defId: chosen.id, purchased: false });
  }

  return slots;
}

export function getSellValue(unit: BoardUnitInstance): number {
  const def = UNITS[unit.defId];
  if (!def) return 1;
  if (unit.star === 1) return def.cost;
  if (unit.star === 2) return Math.max(2, def.cost * 3 - 1);
  return def.cost * 9 - 2;
}

export function computeInterest(gold: number, bonusCap = 0): number {
  return Math.min(5 + bonusCap, Math.floor(gold / 10));
}

export interface StarUpResult {
  units: BoardUnitInstance[];
  overflowItems: ItemId[];
  starUpEvents: { defId: string; newStar: 2 | 3; targetUid: string }[];
}

/**
 * Recursively resolves all 3-of-a-kind merges (1★ -> 2★ -> 3★).
 * Always preserves the board unit (if any) as the merge target, and merges/inherits all items
 * without ever losing an item (excess items beyond 3 return safely to item bag).
 */
export function resolveStarUps(units: BoardUnitInstance[]): StarUpResult {
  let current = units.map((u) => ({ ...u, items: [...u.items] }));
  const overflowItems: ItemId[] = [];
  const starUpEvents: { defId: string; newStar: 2 | 3; targetUid: string }[] = [];

  let merged = true;
  while (merged) {
    merged = false;

    // Group by defId + star (only star 1 and 2 can merge)
    const groups = new Map<string, BoardUnitInstance[]>();
    for (const u of current) {
      if (u.star >= 3) continue;
      const key = `${u.defId}:${u.star}`;
      const list = groups.get(key) ?? [];
      list.push(u);
      groups.set(key, list);
    }

    for (const group of groups.values()) {
      if (group.length >= 3) {
        // Prefer keeping a unit already deployed on the board
        group.sort((a, b) => {
          if (a.location.type === 'board' && b.location.type !== 'board') return -1;
          if (b.location.type === 'board' && a.location.type !== 'board') return 1;
          return b.items.length - a.items.length;
        });

        const [keeper, sac1, sac2] = group;
        const newStar = (keeper.star + 1) as 2 | 3;

        // Merge items safely (combining base items if possible, overflowing >3 to bag)
        let mergedItems: ItemId[] = [...keeper.items];
        const inherited = [...sac1.items, ...sac2.items];
        for (const item of inherited) {
          const res = equipItemOnUnit(mergedItems, item);
          if (res.ok) {
            mergedItems = res.nextItems;
          } else {
            overflowItems.push(item);
          }
        }

        const mergedEpisodic = Math.max(keeper.episodicStacks, sac1.episodicStacks, sac2.episodicStacks);
        const removeUids = new Set([sac1.uid, sac2.uid]);

        current = current
          .filter((u) => !removeUids.has(u.uid))
          .map((u) =>
            u.uid === keeper.uid
              ? { ...u, star: newStar, items: mergedItems, episodicStacks: mergedEpisodic }
              : u,
          );

        starUpEvents.push({ defId: keeper.defId, newStar, targetUid: keeper.uid });
        merged = true;
        break;
      }
    }
  }

  return { units: current, overflowItems, starUpEvents };
}

/**
 * Checks if buying `defId` would complete a 2★ or 3★ even when the bench is full!
 */
export function canPurchaseUnit(
  defId: string,
  ownedUnits: BoardUnitInstance[],
  gold: number,
): { canBuy: boolean; willStarUp: 2 | 3 | null; reason?: string } {
  const def = UNITS[defId];
  if (!def) return { canBuy: false, willStarUp: null, reason: '未知棋子' };
  if (gold < def.cost) return { canBuy: false, willStarUp: null, reason: '金币不足' };

  const oneStarCount = ownedUnits.filter((u) => u.defId === defId && u.star === 1).length;
  const twoStarCount = ownedUnits.filter((u) => u.defId === defId && u.star === 2).length;
  const willMake2 = oneStarCount >= 2;
  const willMake3 = willMake2 && twoStarCount >= 2;
  const willStarUp: 2 | 3 | null = willMake3 ? 3 : willMake2 ? 2 : null;

  const benchCount = ownedUnits.filter((u) => u.location.type === 'bench').length;
  if (benchCount >= BENCH_SIZE && !willStarUp) {
    return { canBuy: false, willStarUp: null, reason: '备战席已满' };
  }

  return { canBuy: true, willStarUp };
}

export function getFreeBenchSlot(ownedUnits: BoardUnitInstance[]): number {
  const used = new Set(
    ownedUnits
      .filter((u): u is BoardUnitInstance & { location: { type: 'bench'; slot: number } } => u.location.type === 'bench')
      .map((u) => u.location.slot),
  );
  for (let i = 0; i < BENCH_SIZE; i++) {
    if (!used.has(i)) return i;
  }
  return -1;
}
