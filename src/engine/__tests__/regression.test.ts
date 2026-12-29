import { describe, expect, it, vi } from 'vitest';
import { sfx } from '../../audio/sfx';
import { ACT_DEFINITIONS, BLUEPRINTS, CHAPTER_INDEX, getActForWave } from '../../data/blueprints';
import { GLOSSARY_CATEGORY_META, GLOSSARY_ENTRIES } from '../../data/glossary';
import { MONSTER_BESTIARY } from '../../data/monsters';
import { PROMPT_COMMANDS } from '../../data/promptCommands';
import { ENEMY_SPRITE_KEYS, getEnemySpriteUrlByKey, getUnitSpriteUrl, retryImageElement } from '../../data/sprites';
import { hexToRgba, ORIGIN_TRAITS, ROLE_TRAITS, TRAIT_LIST } from '../../data/traits';
import { UNITS } from '../../data/units';
import { WAVES } from '../../data/waves';
import { BoardUnitInstance, CombatMetrics, CombatRecording } from '../../types/game';
import { diagnoseCombatResult } from '../diagnosis';
import { BOARD_COLS, BOARD_ROWS } from '../hex';
import { BENCH_SIZE, canPurchaseUnit, computeInterest, getSellValue } from '../shop';

function makeDummyRecording(overrides: Partial<CombatMetrics>): CombatRecording {
  return {
    seed: 1,
    wave: 10,
    busLinks: [],
    frames: [],
    traces: [],
    metrics: {
      winner: 'enemy',
      durationSec: 12,
      totalTicks: 240,
      totalAttacks: 20,
      hallucinatedCount: 1,
      hallucinationRate: 0.05,
      groundedCrits: 0,
      peakContextLoad: 40,
      overflowCount: 0,
      reflectionsTriggered: 0,
      injectionsBlocked: 0,
      injectionsSucceeded: 0,
      enemyHealedTotal: 0,
      bossPhase2Count: 0,
      traitProcs: 0,
      busCount: 2,
      frontlineDeathSec: 8,
      timedOut: false,
      playerSurvivors: 0,
      enemySurvivors: 2,
      damageByUnit: [],
      ...overrides,
    },
  };
}

describe('Historical Optimization Regression Suite', () => {
  it('M1: computes accurate sell refunds, interest caps, and full-bench star-up purchases', () => {
    const u1: BoardUnitInstance = {
      uid: 's1',
      defId: 'react', // cost 1
      star: 1,
      items: [],
      location: { type: 'bench', slot: 0 },
      episodicStacks: 0,
    };
    const u2: BoardUnitInstance = { ...u1, uid: 's2', defId: 'grpo', star: 2 }; // cost 4, 2* -> 11
    const u3: BoardUnitInstance = { ...u1, uid: 's3', defId: 'grpo', star: 3 }; // cost 4, 3* -> 34
    expect(getSellValue(u1)).toBe(1);
    expect(getSellValue(u2)).toBe(11);
    expect(getSellValue(u3)).toBe(34);

    expect(computeInterest(0)).toBe(0);
    expect(computeInterest(39)).toBe(3);
    expect(computeInterest(80)).toBe(5);
    expect(computeInterest(80, 2)).toBe(7);

    // Full bench blocks unrelated purchase, but allows 3-of-a-kind star-up purchase
    const fullBench: BoardUnitInstance[] = Array.from({ length: BENCH_SIZE }, (_, idx) => ({
      uid: `b_${idx}`,
      defId: idx < 2 ? 'react' : 'sensor',
      star: 1,
      items: [],
      location: { type: 'bench', slot: idx },
      episodicStacks: 0,
    }));
    expect(canPurchaseUnit('prompter', fullBench, 10).canBuy).toBe(false);
    const starUpBuy = canPurchaseUnit('react', fullBench, 10);
    expect(starUpBuy.canBuy).toBe(true);
    expect(starUpBuy.willStarUp).toBe(2);
  });

  it('M2: keeps 4 acts contiguous across 16 waves, valid blueprints, and full 16-chapter index', () => {
    expect(ACT_DEFINITIONS.length).toBe(4);
    for (let w = 1; w <= 16; w++) {
      const act = getActForWave(w);
      expect(w).toBeGreaterThanOrEqual(act.startWave);
      expect(w).toBeLessThanOrEqual(act.endWave);
    }

    expect(BLUEPRINTS.length).toBeGreaterThanOrEqual(4);
    for (const bp of BLUEPRINTS) {
      for (const uid of bp.coreUnitIds) {
        expect(UNITS[uid]).toBeDefined();
      }
      for (const pos of bp.recommendedPositions) {
        expect(UNITS[pos.unitId]).toBeDefined();
        expect(pos.row).toBeGreaterThanOrEqual(2);
        expect(pos.row).toBeLessThan(BOARD_ROWS);
        expect(pos.col).toBeGreaterThanOrEqual(0);
        expect(pos.col).toBeLessThan(BOARD_COLS);
      }
    }

    expect(CHAPTER_INDEX.map((c) => c.num)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    for (const ch of CHAPTER_INDEX) {
      expect(ch.title.length).toBeGreaterThan(0);
      expect(ch.desc.length).toBeGreaterThan(0);
    }
  });

  it('M3: preserves Boss waves and diagnoses every architectural failure category', () => {
    const bossWaves = WAVES.filter((w) => w.isBoss).map((w) => w.wave);
    expect(bossWaves).toEqual([4, 8, 12, 13, 14, 15, 16]);
    for (const w of WAVES.filter((x) => x.isBoss)) {
      expect(w.enemies.some((e) => e.isBoss)).toBe(true);
    }

    const wave10 = WAVES[9];
    const trapCmd = PROMPT_COMMANDS[10].options.find((o) => o.isTrap)!;
    expect(
      diagnoseCombatResult(makeDummyRecording({}), wave10, [], trapCmd).some((d) => d.id === 'trap_prompt'),
    ).toBe(true);
    expect(
      diagnoseCombatResult(makeDummyRecording({ overflowCount: 2 }), wave10, [], null).some(
        (d) => d.id === 'context_rot',
      ),
    ).toBe(true);
    expect(
      diagnoseCombatResult(makeDummyRecording({ injectionsSucceeded: 1 }), wave10, [], null).some(
        (d) => d.id === 'prompt_injection',
      ),
    ).toBe(true);
    expect(
      diagnoseCombatResult(makeDummyRecording({ hallucinationRate: 0.4 }), wave10, [], null).some(
        (d) => d.id === 'hallucination',
      ),
    ).toBe(true);
    expect(
      diagnoseCombatResult(makeDummyRecording({ enemyHealedTotal: 500 }), wave10, [], null).some(
        (d) => d.id === 'enemy_regen',
      ),
    ).toBe(true);
    expect(
      diagnoseCombatResult(makeDummyRecording({ frontlineDeathSec: 3.2 }), wave10, [], null).some(
        (d) => d.id === 'weak_frontline',
      ),
    ).toBe(true);
    expect(
      diagnoseCombatResult(makeDummyRecording({ busCount: 0 }), wave10, [], null).some(
        (d) => d.id === 'no_synergy_bus',
      ),
    ).toBe(true);
  });

  it('M4: keeps distinct trait colors, rgba conversion, and complete unique glossary entries', () => {
    expect(ORIGIN_TRAITS.length).toBe(6);
    expect(ROLE_TRAITS.length).toBe(4);
    expect(new Set(TRAIT_LIST.map((t) => t.color)).size).toBe(TRAIT_LIST.length);
    expect(hexToRgba('#2563eb', 0.5)).toBe('rgba(37, 99, 235, 0.5)');

    const ids = new Set<string>();
    for (const entry of GLOSSARY_ENTRIES) {
      expect(ids.has(entry.id)).toBe(false);
      ids.add(entry.id);
      expect(GLOSSARY_CATEGORY_META[entry.category]).toBeDefined();
      expect(entry.plainExplain.length).toBeGreaterThan(0);
      expect(entry.inGame.length).toBeGreaterThan(0);
      expect(entry.engineeringTip.length).toBeGreaterThan(0);
    }
  });

  it('M5: switches dual-phase BGM modes and mute state safely without Web Audio crashes', () => {
    expect(() => sfx.unlock()).not.toThrow();
    expect(() => sfx.setBgmMode('combat')).not.toThrow();
    expect(() => sfx.setBgmMode('calm')).not.toThrow();
    sfx.setBgmMuted(true);
    expect(sfx.bgmMuted).toBe(true);
    sfx.setBgmMuted(false);
    expect(sfx.bgmMuted).toBe(false);
  });

  it('M6: retries DOM sprite errors and resets retry state when React reuses img elements', () => {
    vi.useFakeTimers();
    const origWindow = globalThis.window;
    vi.stubGlobal('window', { setTimeout: globalThis.setTimeout });

    try {
      const fakeObj = {
        dataset: {} as Record<string, string>,
        src: './assets/sprites/prompter.webp',
        getAttribute(name: string) {
          return name === 'src' ? fakeObj.src : null;
        },
      };
      const fakeImg = fakeObj as unknown as HTMLImageElement;

      retryImageElement(fakeImg, 2);
      expect(fakeImg.dataset.retryCount).toBe('1');
      vi.advanceTimersByTime(600);
      expect(fakeImg.src).toBe('./assets/sprites/prompter.webp?r=1');

      // React rerolls shop slot -> reuses same DOM node with a new hero URL
      fakeImg.src = './assets/sprites/toolreg.webp';
      retryImageElement(fakeImg, 2);
      expect(fakeImg.dataset.baseSrc).toBe('./assets/sprites/toolreg.webp');
      expect(fakeImg.dataset.retryCount).toBe('1');
      vi.advanceTimersByTime(600);
      expect(fakeImg.src).toBe('./assets/sprites/toolreg.webp?r=1');

      // Exceeding maxRetries stops further retries
      retryImageElement(fakeImg, 2);
      vi.advanceTimersByTime(1200);
      expect(fakeImg.src).toBe('./assets/sprites/toolreg.webp?r=2');
      retryImageElement(fakeImg, 2);
      vi.advanceTimersByTime(5000);
      expect(fakeImg.src).toBe('./assets/sprites/toolreg.webp?r=2');
    } finally {
      vi.stubGlobal('window', origWindow);
      vi.useRealTimers();
    }
  });

  it('M7: resolves inline base64 sprites in offline single-file mode without mutating data URIs', () => {
    const g = globalThis as unknown as { __OFFLINE_ASSETS__?: Record<string, string> };
    const prev = g.__OFFLINE_ASSETS__;
    try {
      const sampleDataUri = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';
      g.__OFFLINE_ASSETS__ = {
        'assets/sprites/react.webp': sampleDataUri,
        'assets/sprites/phantom.webp': sampleDataUri,
      };
      expect(getUnitSpriteUrl('react', 'player')).toBe(sampleDataUri);
      expect(getUnitSpriteUrl('w3_e1', 'enemy')).toBe(sampleDataUri);

      const fakeObj = {
        dataset: {} as Record<string, string>,
        src: sampleDataUri,
        getAttribute(name: string) {
          return name === 'src' ? fakeObj.src : null;
        },
      };
      retryImageElement(fakeObj as unknown as HTMLImageElement, 2);
      expect(fakeObj.dataset.retryCount).toBeUndefined();
      expect(fakeObj.src).toBe(sampleDataUri);
    } finally {
      if (prev === undefined) delete g.__OFFLINE_ASSETS__;
      else g.__OFFLINE_ASSETS__ = prev;
    }
  });

  it('M8: covers every enemy sprite in monster bestiary with valid waves, real-world bugs, and counter heroes', () => {
    const keys = MONSTER_BESTIARY.map((m) => m.spriteKey);
    expect(new Set(keys).size).toBe(ENEMY_SPRITE_KEYS.length);
    for (const key of ENEMY_SPRITE_KEYS) {
      expect(keys).toContain(key);
      expect(getEnemySpriteUrlByKey(key).endsWith(`assets/sprites/${key}.webp`)).toBe(true);
    }

    expect(MONSTER_BESTIARY.filter((m) => m.category === 'mob').length).toBe(6);
    expect(MONSTER_BESTIARY.filter((m) => m.category === 'boss').length).toBe(4);

    for (const monster of MONSTER_BESTIARY) {
      expect(monster.name.length).toBeGreaterThan(0);
      expect(monster.bugTag.length).toBeGreaterThan(0);
      expect(monster.inGameMechanic.length).toBeGreaterThan(0);
      expect(monster.realWorldBug.length).toBeGreaterThan(0);
      expect(monster.counterStrategy.length).toBeGreaterThan(0);
      expect(monster.appearWaves.length).toBeGreaterThan(0);
      for (const w of monster.appearWaves) {
        expect(w).toBeGreaterThanOrEqual(1);
        expect(w).toBeLessThanOrEqual(16);
      }
      expect(monster.counterUnitIds.length).toBeGreaterThan(0);
      for (const uid of monster.counterUnitIds) {
        expect(UNITS[uid]).toBeDefined();
      }
    }
  });
});
