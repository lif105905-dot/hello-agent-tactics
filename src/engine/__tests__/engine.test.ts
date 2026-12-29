import { describe, expect, it, vi } from 'vitest';
import { GLOSSARY_ENTRIES } from '../../data/glossary';
import { ALL_ITEMS, ITEMS } from '../../data/items';
import { assembleUnitPrompt } from '../../data/promptAssembler';
import { PROMPT_COMMANDS } from '../../data/promptCommands';
import {
  ARENA_BG_URL,
  ENEMY_SPRITE_KEYS,
  getCachedImage,
  getUnitSpriteUrl,
  HERO_SPRITE_IDS,
  resetSpriteCacheForTests,
} from '../../data/sprites';
import { getPrimaryOriginTrait, ORIGIN_TRAITS, TRAITS } from '../../data/traits';
import { UNIT_LIST, UNITS } from '../../data/units';
import { WAVES } from '../../data/waves';
import { BoardUnitInstance, ItemId } from '../../types/game';
import { simulateCombat } from '../combat';
import { areHexesAdjacent, findNextStep, hexDistance, hexKey } from '../hex';
import { LEVEL_SHOP_ODDS, MAX_LEVEL, resolveStarUps, rollShop } from '../shop';
import { combineItemsInBag, computeActiveTraits, equipItemOnUnit } from '../synergy';
import { diagnoseCombatResult } from '../diagnosis';
import { computeArchitectureBuses } from '../wiring';

function makeUnit(
  uid: string,
  defId: string,
  row: number,
  col: number,
  star: 1 | 2 | 3 = 1,
  items: BoardUnitInstance['items'] = [],
): BoardUnitInstance {
  return {
    uid,
    defId,
    star,
    items,
    location: { type: 'board', row, col },
    episodicStacks: 0,
  };
}

describe('Hex Grid & Pathfinding', () => {
  it('computes exact odd-r hex distance and adjacency', () => {
    expect(hexDistance({ row: 2, col: 2 }, { row: 2, col: 3 })).toBe(1);
    expect(hexDistance({ row: 2, col: 2 }, { row: 3, col: 2 })).toBe(1);
    expect(areHexesAdjacent({ row: 2, col: 2 }, { row: 3, col: 1 })).toBe(true);
    expect(hexDistance({ row: 0, col: 0 }, { row: 3, col: 5 })).toBeGreaterThan(4);
  });

  it('finds BFS detour around occupied hexes', () => {
    const occupied = new Set<string>([hexKey(2, 2), hexKey(2, 3), hexKey(1, 2)]);
    const step = findNextStep({ row: 3, col: 2 }, { row: 0, col: 2 }, occupied);
    expect(step).not.toBeNull();
    expect(occupied.has(hexKey(step!.row, step!.col))).toBe(false);
  });
});

describe('Architecture Bus Wiring & Traits', () => {
  it('wires Tool Bus (including LowCode & LangGraph), GSSC Pipe, Reflect Arc, and A2A Mesh', () => {
    const board = [
      makeUnit('u1', 'react', 2, 2),
      makeUnit('u2', 'lowcode', 2, 3), // adjacent -> Tool Bus
      makeUnit('u3', 'gssc', 3, 2), // adjacent to react -> GSSC Pipe
      makeUnit('u4', 'reflection', 2, 1), // adjacent to react -> Reflect Arc
      makeUnit('u5', 'a2a', 3, 1), // adjacent to reflection & gssc -> A2A Mesh
      makeUnit('u6', 'langgraph', 3, 3), // adjacent to lowcode & gssc -> Tool Bus + GSSC Pipe
    ];
    const { links, buffsByUid } = computeArchitectureBuses(board);
    expect(links.some((l) => l.type === 'tool_bus')).toBe(true);
    expect(links.some((l) => l.type === 'gssc_pipe')).toBe(true);
    expect(links.some((l) => l.type === 'reflect_arc')).toBe(true);
    expect(links.some((l) => l.type === 'a2a_mesh')).toBe(true);
    expect(buffsByUid['u1'].hasToolBus).toBe(true);
    expect(buffsByUid['u6'].hasToolBus).toBe(true);
    expect(buffsByUid['u6'].hasGsscPipe).toBe(true);
    expect(buffsByUid['u1'].reflectorUid).toBe('u4');
  });

  it('deduplicates identical units when counting trait tiers', () => {
    const dupes = [makeUnit('a', 'react', 2, 1), makeUnit('b', 'react', 2, 2)];
    const traits = computeActiveTraits(dupes);
    const paradigm = traits.find((t) => t.id === 'paradigm')!;
    expect(paradigm.count).toBe(1);
    expect(paradigm.activeTierIndex).toBe(-1);
  });
});

describe('16-Wave Campaign, 18-Hero Roster & Shop Scaling', () => {
  it('covers 16 waves, 18 heroes, 4 prompt trial waves, and Level 8 odds', () => {
    expect(WAVES.length).toBe(16);
    expect(UNIT_LIST.length).toBe(18);
    expect(Object.keys(PROMPT_COMMANDS).map(Number)).toEqual([3, 6, 10, 14]);
    expect(MAX_LEVEL).toBe(8);
    expect(LEVEL_SHOP_ODDS[8]).toBeDefined();
    expect(UNITS.symbolic.baseHallucination).toBe(0);
    expect(UNITS.lowcode.chapterNum).toBe(5);
    expect(UNITS.langgraph.chapterNum).toBe(6);
  });

  it('auto-combines base Prompt items and generates production System Prompts', () => {
    const res1 = equipItemOnUnit([], 'role');
    expect(res1.nextItems).toEqual(['role']);
    const res2 = equipItemOnUnit(res1.nextItems, 'cot');
    expect(res2.craftedItem).toBe('react_template');
    expect(res2.nextItems).toEqual(['react_template']);

    const weak = assembleUnitPrompt(UNITS.react, []);
    const prod = assembleUnitPrompt(UNITS.react, res2.nextItems);
    expect(weak.qualityTier).toBe('weak');
    expect(prod.qualityTier).toBe('production');
    expect(prod.fullPrompt).toContain('ReAct Loop Protocol');
  });

  it('combines base plugins directly inside itemBag and rejects invalid combinations', () => {
    const bag: ItemId[] = ['role', 'xml', 'cot'];
    const okRes = combineItemsInBag(bag, 0, 2);
    expect(okRes.ok).toBe(true);
    expect(okRes.craftedItem).toBe('react_template');
    expect(okRes.nextBag).toEqual(['xml', 'react_template']);

    // Cannot combine a combined item with a base item or an item with itself
    expect(combineItemsInBag(okRes.nextBag, 0, 1).ok).toBe(false);
    expect(combineItemsInBag(bag, 1, 1).ok).toBe(false);

    // Every origin trait has a distinct color & glossary covers core terms cleanly
    expect(new Set(ORIGIN_TRAITS.map((t) => t.color)).size).toBe(ORIGIN_TRAITS.length);
    expect(getPrimaryOriginTrait(UNITS.react.traits).id).toBe('paradigm');
    expect(GLOSSARY_ENTRIES.length).toBeGreaterThanOrEqual(30);

    // Consolidated trait structure: standard heroes have 1 Origin + 1 Role; Architect has 2 Origins + 1 Role
    for (const u of UNIT_LIST) {
      const origins = u.traits.filter((t) => TRAITS[t].category === 'origin');
      const roles = u.traits.filter((t) => TRAITS[t].category === 'role');
      expect(roles.length).toBe(1);
      expect(origins.length).toBe(u.id === 'architect' ? 2 : 1);
    }

    // Every plugin item carries valid recommended heroes & role guidance
    for (const item of ALL_ITEMS) {
      expect(item.bestForRole.length).toBeGreaterThan(0);
      expect(item.recommendedUnitIds.length).toBeGreaterThanOrEqual(2);
      for (const uid of item.recommendedUnitIds) {
        expect(UNITS[uid]).toBeDefined();
      }
    }
    expect(ITEMS.react_template.recommendedUnitIds).toContain('react');
  });

  it('resolves 3-of-a-kind star-up keeping board unit and inheriting items safely', () => {
    const units: BoardUnitInstance[] = [
      { uid: 'b1', defId: 'react', star: 1, items: ['role'], location: { type: 'bench', slot: 0 }, episodicStacks: 0 },
      { uid: 'on1', defId: 'react', star: 1, items: ['cot'], location: { type: 'board', row: 2, col: 2 }, episodicStacks: 0 },
      { uid: 'b2', defId: 'react', star: 1, items: ['xml'], location: { type: 'bench', slot: 1 }, episodicStacks: 0 },
    ];
    const merged = resolveStarUps(units);
    expect(merged.units.length).toBe(1);
    expect(merged.units[0].uid).toBe('on1');
    expect(merged.units[0].star).toBe(2);
    expect(merged.units[0].location.type).toBe('board');
    expect(merged.units[0].items).toContain('react_template');
    expect(merged.units[0].items).toContain('xml');
    expect(merged.overflowItems.length).toBe(0);
  });

  it('respects wave progressive unlock in campaign mode', () => {
    const wave1Shop = rollShop({ wave: 1, level: 3, mode: 'campaign', ownedUnits: [] });
    for (const slot of wave1Shop) {
      expect(UNITS[slot.defId!].unlockWave).toBeLessThanOrEqual(1);
    }
    const wave12Shop = rollShop({ wave: 12, level: 8, mode: 'campaign', ownedUnits: [] });
    expect(wave12Shop.length).toBe(5);
  });
});

describe('Deterministic Combat Physics & Pedagogical Causality', () => {
  it('reproduces byte-identical metrics given the same seed', () => {
    const board = [
      makeUnit('u1', 'sensor', 2, 2),
      makeUnit('u2', 'react', 3, 2, 1, ['role']),
      makeUnit('u3', 'toolreg', 3, 3),
    ];
    const r1 = simulateCombat({ boardUnits: board, wave: 1, augments: [], promptCommand: null, winsSoFar: 0, seed: 12345 });
    const r2 = simulateCombat({ boardUnits: board, wave: 1, augments: [], promptCommand: null, winsSoFar: 0, seed: 12345 });
    expect(r1.metrics).toEqual(r2.metrics);
    expect(r1.frames.length).toBe(r2.frames.length);
  });

  it('proves GSSC Compressor slashes Context Peak on Wave 9 Context Worm', () => {
    const withoutGssc = [
      makeUnit('u1', 'sensor', 2, 2, 2),
      makeUnit('u2', 'rag', 3, 1, 2),
      makeUnit('u3', 'react', 3, 2, 2),
      makeUnit('u4', 'prompter', 3, 3, 2),
      makeUnit('u5', 'lowcode', 3, 4, 2),
    ];
    const withGssc = [
      makeUnit('u1', 'sensor', 2, 2, 2),
      makeUnit('u2', 'rag', 3, 1, 2),
      makeUnit('u3', 'gssc', 3, 2, 2, ['gssc_template']),
      makeUnit('u4', 'react', 3, 3, 2),
      makeUnit('u5', 'lowcode', 3, 4, 2),
    ];
    const rNo = simulateCombat({ boardUnits: withoutGssc, wave: 9, augments: [], promptCommand: null, winsSoFar: 8, seed: 777 });
    const rYes = simulateCombat({ boardUnits: withGssc, wave: 9, augments: [], promptCommand: null, winsSoFar: 8, seed: 777 });
    expect(rYes.metrics.peakContextLoad).toBeLessThan(rNo.metrics.peakContextLoad);
    expect(rYes.metrics.overflowCount).toBeLessThanOrEqual(rNo.metrics.overflowCount);
  });

  it('proves Good Prompt Command outperforms Trap Prompt Command causally on Wave 10', () => {
    const board = [
      makeUnit('u1', 'sensor', 2, 2, 2),
      makeUnit('u2', 'react', 3, 2, 2),
      makeUnit('u3', 'lowcode', 3, 3, 2),
      makeUnit('u4', 'rag', 3, 1, 2),
      makeUnit('u5', 'langgraph', 3, 4, 2),
    ];
    const trapCmd = PROMPT_COMMANDS[10].options[0];
    const goodCmd = PROMPT_COMMANDS[10].options[1];

    const rTrap = simulateCombat({ boardUnits: board, wave: 10, augments: [], promptCommand: trapCmd, winsSoFar: 9, seed: 999 });
    const rGood = simulateCombat({ boardUnits: board, wave: 10, augments: [], promptCommand: goodCmd, winsSoFar: 9, seed: 999 });
    expect(rGood.metrics.overflowCount).toBeLessThan(rTrap.metrics.overflowCount);
    expect(rGood.metrics.hallucinationRate).toBeLessThanOrEqual(rTrap.metrics.hallucinationRate);
  });

  it('proves XML Firewall & A2A block Wave 16 Final Singularity Prompt Injection hijacks', () => {
    const protectedBoard = [
      makeUnit('u1', 'a2a', 2, 2, 2, ['xml_firewall']),
      makeUnit('u2', 'mcp', 2, 3, 2, ['protocol_contract']),
      makeUnit('u3', 'gssc', 3, 1, 2, ['gssc_template']),
      makeUnit('u4', 'grpo', 3, 2, 2, ['self_consistency', 'langgpt_persona']),
      makeUnit('u5', 'architect', 3, 3, 2, ['react_template', 'json_schema']),
      makeUnit('u6', 'judge', 3, 4, 2, ['reflection_critique']),
      makeUnit('u7', 'langgraph', 2, 4, 2, ['xml_firewall']),
      makeUnit('u8', 'reflection', 2, 1, 2, ['grounding_guardrail']),
    ];
    const res = simulateCombat({
      boardUnits: protectedBoard,
      wave: 16,
      augments: ['mcp_ecosystem', 'sft_cold_start', 'gaia_benchmark', 'token_budget_ctrl'],
      promptCommand: PROMPT_COMMANDS[14].options[0],
      winsSoFar: 15,
      seed: 2026,
    });
    expect(res.metrics.injectionsSucceeded).toBe(0);
    expect(res.metrics.injectionsBlocked).toBeGreaterThan(0);
    expect(res.metrics.winner).toBe('player');
    expect(res.metrics.bossPhase2Count).toBeGreaterThan(0);
  });

  it('activates dual-axis role traits, summons A2A drone at 4 Protocol, and diagnoses naive defeats', () => {
    const protocol4Board = [
      makeUnit('p1', 'plansolve', 3, 0, 2),
      makeUnit('p2', 'langgraph', 3, 1, 2),
      makeUnit('p3', 'mcp', 2, 2, 2),
      makeUnit('p4', 'a2a', 2, 3, 2),
    ];
    const traits = computeActiveTraits(protocol4Board);
    expect(traits.find((t) => t.id === 'protocol')?.activeTierIndex).toBe(1);
    expect(traits.find((t) => t.id === 'caster')?.activeTierIndex).toBe(0);

    const rec = simulateCombat({
      boardUnits: protocol4Board,
      wave: 10,
      augments: [],
      promptCommand: null,
      winsSoFar: 9,
      seed: 4242,
    });
    expect(rec.frames[0].units.some((u) => u.isSummon && u.defId === 'a2a_drone')).toBe(true);

    // Naive comp on Wave 9 without GSSC must lose and trigger Context Rot diagnosis
    const naiveW9 = [
      makeUnit('n1', 'sensor', 2, 0, 2),
      makeUnit('n2', 'react', 3, 0, 2),
      makeUnit('n3', 'rag', 3, 2, 2),
      makeUnit('n4', 'plansolve', 3, 4, 2),
      makeUnit('n5', 'prompter', 3, 5, 2),
      makeUnit('n6', 'workmem', 2, 5, 2),
    ];
    const naiveRec = simulateCombat({
      boardUnits: naiveW9,
      wave: 9,
      augments: [],
      promptCommand: null,
      winsSoFar: 8,
      seed: 1001,
    });
    expect(naiveRec.metrics.winner).toBe('enemy');
    const diags = diagnoseCombatResult(naiveRec, WAVES[8], computeActiveTraits(naiveW9), null);
    expect(diags.some((d) => d.id === 'context_rot')).toBe(true);
  });
});

describe('Sprite Asset Integrity & Resilient Loader', () => {
  it('maps arena background and every hero/enemy sprite to compressed WebP paths', () => {
    expect(ARENA_BG_URL.endsWith('assets/arena-bg.webp')).toBe(true);

    for (const id of HERO_SPRITE_IDS) {
      expect(getUnitSpriteUrl(id, 'player').endsWith(`assets/sprites/${id}.webp`)).toBe(true);
    }
    const enemyKeySet = new Set<string>(ENEMY_SPRITE_KEYS);
    for (const w of WAVES) {
      for (const e of w.enemies) {
        const url = getUnitSpriteUrl(e.id, 'enemy');
        expect(url.endsWith('.webp')).toBe(true);
        const key = url.split('/').pop()!.replace(/\.webp$/, '');
        expect(enemyKeySet.has(key)).toBe(true);
      }
    }
  });

  it('returns synchronously cached images and retries failed loads after backoff', () => {
    resetSpriteCacheForTests();
    const originalImage = globalThis.Image;
    let mode: 'sync_complete' | 'fail_once' = 'sync_complete';
    let calls = 0;

    class FakeImage {
      complete = false;
      naturalWidth = 0;
      decoding = 'auto';
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      private _src = '';
      get src() {
        return this._src;
      }
      set src(val: string) {
        this._src = val;
        calls += 1;
        if (mode === 'sync_complete') {
          // Simulates Safari memory cache: already complete without firing onload
          this.complete = true;
          this.naturalWidth = 256;
        } else if (calls === 1) {
          this.onerror?.();
        } else {
          this.complete = true;
          this.naturalWidth = 256;
          this.onload?.();
        }
      }
    }

    vi.stubGlobal('Image', FakeImage);
    try {
      const cached = getCachedImage('./assets/arena-bg.webp');
      expect(cached).not.toBeNull();

      resetSpriteCacheForTests();
      mode = 'fail_once';
      calls = 0;
      const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(1000);
      expect(getCachedImage('./assets/sprites/prompter.webp')).toBeNull();
      // Still inside backoff window -> does not thrash retries
      nowSpy.mockReturnValue(1500);
      expect(getCachedImage('./assets/sprites/prompter.webp')).toBeNull();
      expect(calls).toBe(1);
      // After backoff window -> retries with cache-busting query and succeeds
      nowSpy.mockReturnValue(2500);
      const recovered = getCachedImage('./assets/sprites/prompter.webp');
      expect(recovered).not.toBeNull();
      expect(calls).toBe(2);
      expect(recovered?.src).toContain('r=1');
      nowSpy.mockRestore();
    } finally {
      vi.stubGlobal('Image', originalImage);
      resetSpriteCacheForTests();
    }
  });
});
