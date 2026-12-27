import { describe, expect, it } from 'vitest';
import { assembleUnitPrompt } from '../../data/promptAssembler';
import { PROMPT_COMMANDS } from '../../data/promptCommands';
import { UNITS } from '../../data/units';
import { BoardUnitInstance } from '../../types/game';
import { simulateCombat } from '../combat';
import { areHexesAdjacent, findNextStep, hexDistance, hexKey } from '../hex';
import { resolveStarUps, rollShop } from '../shop';
import { computeActiveTraits, equipItemOnUnit } from '../synergy';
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
  it('wires Tool Bus, GSSC Pipe, Reflect Arc, and A2A Mesh on adjacent hexes', () => {
    const board = [
      makeUnit('u1', 'react', 2, 2),
      makeUnit('u2', 'toolreg', 2, 3), // adjacent -> Tool Bus
      makeUnit('u3', 'gssc', 3, 2), // adjacent to react -> GSSC Pipe
      makeUnit('u4', 'reflection', 2, 1), // adjacent to react -> Reflect Arc
      makeUnit('u5', 'a2a', 3, 1), // adjacent to reflection & gssc -> A2A Mesh
    ];
    const { links, buffsByUid } = computeArchitectureBuses(board);
    expect(links.some((l) => l.type === 'tool_bus')).toBe(true);
    expect(links.some((l) => l.type === 'gssc_pipe')).toBe(true);
    expect(links.some((l) => l.type === 'reflect_arc')).toBe(true);
    expect(links.some((l) => l.type === 'a2a_mesh')).toBe(true);
    expect(buffsByUid['u1'].hasToolBus).toBe(true);
    expect(buffsByUid['u1'].hasGsscPipe).toBe(true);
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

describe('Shop, Star-Up & Prompt Item Crafting', () => {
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
    // cot + role auto-combines into react_template, plus xml remains!
    expect(merged.units[0].items).toContain('react_template');
    expect(merged.units[0].items).toContain('xml');
    expect(merged.overflowItems.length).toBe(0);
  });

  it('respects wave progressive unlock in campaign mode', () => {
    const wave1Shop = rollShop({ wave: 1, level: 3, mode: 'campaign', ownedUnits: [] });
    for (const slot of wave1Shop) {
      expect(UNITS[slot.defId!].unlockWave).toBeLessThanOrEqual(1);
    }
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

  it('proves GSSC Compressor slashes Context Peak on Wave 4 Context Worm', () => {
    const withoutGssc = [
      makeUnit('u1', 'sensor', 2, 2, 2),
      makeUnit('u2', 'rag', 3, 1, 2),
      makeUnit('u3', 'react', 3, 2, 2),
      makeUnit('u4', 'prompter', 3, 3, 2),
    ];
    const withGssc = [
      makeUnit('u1', 'sensor', 2, 2, 2),
      makeUnit('u2', 'rag', 3, 1, 2),
      makeUnit('u3', 'gssc', 3, 2, 2, ['gssc_template']),
      makeUnit('u4', 'react', 3, 3, 2),
    ];
    const rNo = simulateCombat({ boardUnits: withoutGssc, wave: 4, augments: [], promptCommand: null, winsSoFar: 3, seed: 777 });
    const rYes = simulateCombat({ boardUnits: withGssc, wave: 4, augments: [], promptCommand: null, winsSoFar: 3, seed: 777 });
    expect(rYes.metrics.peakContextLoad).toBeLessThan(rNo.metrics.peakContextLoad);
    expect(rYes.metrics.overflowCount).toBeLessThanOrEqual(rNo.metrics.overflowCount);
  });

  it('proves Good Prompt Command outperforms Trap Prompt Command causally', () => {
    const board = [
      makeUnit('u1', 'sensor', 2, 2, 2),
      makeUnit('u2', 'react', 3, 2, 2),
      makeUnit('u3', 'prompter', 3, 3, 2),
      makeUnit('u4', 'rag', 3, 1, 2),
    ];
    const trapCmd = PROMPT_COMMANDS[5].options[0]; // 무차별 dump
    const goodCmd = PROMPT_COMMANDS[5].options[1]; // GSSC 精选

    const rTrap = simulateCombat({ boardUnits: board, wave: 5, augments: [], promptCommand: trapCmd, winsSoFar: 4, seed: 999 });
    const rGood = simulateCombat({ boardUnits: board, wave: 5, augments: [], promptCommand: goodCmd, winsSoFar: 4, seed: 999 });
    expect(rGood.metrics.overflowCount).toBeLessThan(rTrap.metrics.overflowCount);
    expect(rGood.metrics.hallucinationRate).toBeLessThanOrEqual(rTrap.metrics.hallucinationRate);
  });

  it('proves XML Firewall & A2A block Wave 8 Prompt Injection hijacks', () => {
    const protectedBoard = [
      makeUnit('u1', 'a2a', 2, 2, 2, ['xml_firewall']),
      makeUnit('u2', 'grpo', 3, 2, 2, ['xml_firewall']),
      makeUnit('u3', 'architect', 3, 3, 2, ['protocol_contract']),
      makeUnit('u4', 'gssc', 3, 1, 2, ['gssc_template']),
      makeUnit('u5', 'mcp', 2, 3, 2),
    ];
    const res = simulateCombat({
      boardUnits: protectedBoard,
      wave: 8,
      augments: ['mcp_ecosystem'],
      promptCommand: PROMPT_COMMANDS[7].options[0], // XML firewall command
      winsSoFar: 7,
      seed: 2026,
    });
    expect(res.metrics.injectionsSucceeded).toBe(0);
    expect(res.metrics.injectionsBlocked).toBeGreaterThan(0);
  });
});
