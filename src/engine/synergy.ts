import { findRecipeResult, ITEMS } from '../data/items';
import { TRAITS } from '../data/traits';
import { UNITS } from '../data/units';
import { BoardUnitInstance, ItemId, TraitId } from '../types/game';

export interface ActiveTraitStatus {
  id: TraitId;
  count: number;
  activeTierIndex: number; // -1 if inactive, 0 for tier 1, 1 for tier 2
  activeThreshold: number;
  nextThreshold: number | null;
}

export function computeActiveTraits(boardUnits: BoardUnitInstance[]): ActiveTraitStatus[] {
  const uniqueDefIds = new Set<string>();
  for (const u of boardUnits) {
    if (u.location.type === 'board') {
      uniqueDefIds.add(u.defId);
    }
  }

  const counts: Record<TraitId, number> = {
    paradigm: 0,
    memory: 0,
    toolchain: 0,
    context: 0,
    protocol: 0,
    alignment: 0,
    vanguard: 0,
    caster: 0,
    executor: 0,
    orchestrator: 0,
  };

  for (const defId of uniqueDefIds) {
    const def = UNITS[defId];
    if (!def) continue;
    for (const t of def.traits) {
      counts[t] += 1;
    }
  }

  const statuses: ActiveTraitStatus[] = (Object.keys(TRAITS) as TraitId[]).map((id) => {
    const def = TRAITS[id];
    const count = counts[id];
    let activeTierIndex = -1;
    let activeThreshold = 0;
    let nextThreshold: number | null = def.tiers[0]?.count ?? null;

    for (let idx = 0; idx < def.tiers.length; idx++) {
      if (count >= def.tiers[idx].count) {
        activeTierIndex = idx;
        activeThreshold = def.tiers[idx].count;
        nextThreshold = def.tiers[idx + 1]?.count ?? null;
      }
    }

    return { id, count, activeTierIndex, activeThreshold, nextThreshold };
  });

  // Sort active traits first, then by count descending
  statuses.sort((a, b) => {
    if (a.activeTierIndex !== b.activeTierIndex) return b.activeTierIndex - a.activeTierIndex;
    return b.count - a.count;
  });

  return statuses;
}

export function getActiveTraitMap(boardUnits: BoardUnitInstance[]): Record<TraitId, number> {
  const statuses = computeActiveTraits(boardUnits);
  const map: Record<TraitId, number> = {
    paradigm: 0,
    memory: 0,
    toolchain: 0,
    context: 0,
    protocol: 0,
    alignment: 0,
    vanguard: 0,
    caster: 0,
    executor: 0,
    orchestrator: 0,
  };
  for (const s of statuses) {
    map[s.id] = s.activeTierIndex + 1; // 0 = inactive, 1 = tier1, 2 = tier2
  }
  return map;
}

/**
 * Equips an item onto a unit. If the unit already holds a base item and `newItem` is a base item,
 * automatically combines them into the matching production Prompt item (max 3 items per unit).
 */
export function equipItemOnUnit(
  currentItems: ItemId[],
  newItem: ItemId,
): { nextItems: ItemId[]; craftedItem: ItemId | null; ok: boolean } {
  const newDef = ITEMS[newItem];
  if (newDef.isBase) {
    const baseIdx = currentItems.findIndex((id) => ITEMS[id].isBase);
    if (baseIdx !== -1) {
      const combined = findRecipeResult(currentItems[baseIdx], newItem);
      if (combined) {
        const nextItems = [...currentItems];
        nextItems[baseIdx] = combined;
        return { nextItems, craftedItem: combined, ok: true };
      }
    }
  }

  if (currentItems.length >= 3) {
    return { nextItems: currentItems, craftedItem: null, ok: false };
  }

  return { nextItems: [...currentItems, newItem], craftedItem: null, ok: true };
}

export function previewItemCombine(currentItems: ItemId[], candidate: ItemId): ItemId | null {
  if (!ITEMS[candidate]?.isBase) return null;
  const existingBase = currentItems.find((id) => ITEMS[id].isBase);
  if (!existingBase) return null;
  return findRecipeResult(existingBase, candidate);
}

/**
 * Combines two base items directly inside the player's plugin bag.
 * Keeps the crafted item at the drop target index so visual position stays intuitive.
 */
export function combineItemsInBag(
  bag: ItemId[],
  fromIdx: number,
  toIdx: number,
): { nextBag: ItemId[]; craftedItem: ItemId | null; ok: boolean } {
  if (
    fromIdx === toIdx ||
    fromIdx < 0 ||
    toIdx < 0 ||
    fromIdx >= bag.length ||
    toIdx >= bag.length
  ) {
    return { nextBag: bag, craftedItem: null, ok: false };
  }
  const combined = findRecipeResult(bag[fromIdx], bag[toIdx]);
  if (!combined) {
    return { nextBag: bag, craftedItem: null, ok: false };
  }
  const nextBag: ItemId[] = [];
  for (let i = 0; i < bag.length; i++) {
    if (i === fromIdx) continue;
    nextBag.push(i === toIdx ? combined : bag[i]);
  }
  return { nextBag, craftedItem: combined, ok: true };
}
