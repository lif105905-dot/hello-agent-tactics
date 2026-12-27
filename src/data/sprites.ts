// Sprite asset registry & preloader for 60fps Canvas + Illustrated Shop Cards

const ASSET_BASE = import.meta.env.BASE_URL;

export const ARENA_BG_URL = `${ASSET_BASE}assets/arena-bg.jpg`;

// All 18 player heroes map 1:1 to their defId
export const HERO_SPRITE_IDS = [
  'sensor',
  'symbolic',
  'prompter',
  'toolreg',
  'workmem',
  'react',
  'plansolve',
  'reflection',
  'lowcode',
  'langgraph',
  'rag',
  'gssc',
  'mcp',
  'a2a',
  'episodic',
  'judge',
  'grpo',
  'architect',
] as const;

// Map every wave enemy spec ID across all 16 waves to its 3D monster/boss figurine
export const ENEMY_SPRITE_MAP: Record<string, string> = {
  // Act I (W1–W4)
  w1_e1: 'slime',
  w1_e2: 'slime',
  w2_e1: 'golem',
  w2_e2: 'slime',
  w3_e1: 'phantom',
  w3_e2: 'phantom',
  w3_e3: 'slime',
  w4_e1: 'golem',
  w4_e2: 'phantom',
  w4_e3: 'golem',
  // Act II (W5–W8)
  w5_e1: 'rogue_bot',
  w5_e2: 'golem',
  w5_e3: 'rogue_bot',
  w6_e1: 'rogue_bot',
  w6_e2: 'phantom',
  w6_e3: 'golem',
  w7_e1: 'fortress',
  w7_e2: 'rogue_bot',
  w7_e3: 'phantom',
  w8_e1: 'fortress',
  w8_e2: 'golem',
  w8_e3: 'worm',
  w8_e4: 'phantom',
  // Act III (W9–W12)
  w9_e1: 'worm',
  w9_e2: 'worm',
  w9_e3: 'phantom',
  w10_e1: 'fortress',
  w10_e2: 'rogue_bot',
  w10_e3: 'worm',
  w10_e4: 'phantom',
  w11_e1: 'fortress',
  w11_e2: 'rogue_bot',
  w11_e3: 'golem',
  w11_e4: 'phantom',
  w12_e1: 'fortress',
  w12_e2: 'rogue_bot',
  w12_e3: 'worm',
  w12_e4: 'phantom',
  // Act IV (W13–W16)
  w13_boss: 'boss_travel',
  w13_e2: 'rogue_bot',
  w13_e3: 'fortress',
  w13_e4: 'worm',
  w14_boss: 'boss_spider',
  w14_e2: 'fortress',
  w14_e3: 'worm',
  w14_e4: 'phantom',
  w15_boss: 'boss_cybertown',
  w15_e2: 'rogue_bot',
  w15_e3: 'worm',
  w15_e4: 'phantom',
  w16_boss: 'boss_singularity',
  w16_e2: 'fortress',
  w16_e3: 'worm',
  w16_e4: 'rogue_bot',
};

export const ENEMY_SPRITE_KEYS = [
  'slime',
  'phantom',
  'golem',
  'worm',
  'fortress',
  'rogue_bot',
  'boss_travel',
  'boss_spider',
  'boss_cybertown',
  'boss_singularity',
] as const;

export function getUnitSpriteUrl(defId: string, team: 'player' | 'enemy' = 'player'): string {
  if (team === 'enemy') {
    const key = ENEMY_SPRITE_MAP[defId] ?? 'slime';
    return `${ASSET_BASE}assets/sprites/${key}.png`;
  }
  if (defId === 'a2a_drone') {
    return `${ASSET_BASE}assets/sprites/a2a.png`;
  }
  return `${ASSET_BASE}assets/sprites/${defId}.png`;
}

const imageCache = new Map<string, HTMLImageElement>();
const loadedFlags = new Map<string, boolean>();

export function getCachedImage(url: string): HTMLImageElement | null {
  let img = imageCache.get(url);
  if (!img) {
    img = new Image();
    img.src = url;
    img.onload = () => {
      loadedFlags.set(url, true);
    };
    img.onerror = () => {
      loadedFlags.set(url, false);
    };
    imageCache.set(url, img);
  }
  return loadedFlags.get(url) && img.complete && img.naturalWidth > 0 ? img : null;
}

export function preloadAllSprites(): void {
  getCachedImage(ARENA_BG_URL);
  for (const id of HERO_SPRITE_IDS) {
    getCachedImage(`${ASSET_BASE}assets/sprites/${id}.png`);
  }
  for (const id of ENEMY_SPRITE_KEYS) {
    getCachedImage(`${ASSET_BASE}assets/sprites/${id}.png`);
  }
}
