// Sprite asset registry & preloader for 60fps Canvas + Illustrated Shop Cards

const ASSET_BASE = import.meta.env.BASE_URL;

type OfflineAssetGlobal = { __OFFLINE_ASSETS__?: Record<string, string> };

function resolveAssetUrl(relPath: string): string {
  const map =
    typeof globalThis !== 'undefined'
      ? (globalThis as unknown as OfflineAssetGlobal).__OFFLINE_ASSETS__
      : undefined;
  if (map && map[relPath]) return map[relPath];
  return `${ASSET_BASE}${relPath}`;
}

export const ARENA_BG_URL = resolveAssetUrl('assets/arena-bg.webp');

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

export type EnemySpriteKey = (typeof ENEMY_SPRITE_KEYS)[number];

export function getEnemySpriteUrlByKey(spriteKey: EnemySpriteKey): string {
  return resolveAssetUrl(`assets/sprites/${spriteKey}.webp`);
}

export function getUnitSpriteUrl(defId: string, team: 'player' | 'enemy' = 'player'): string {
  if (team === 'enemy') {
    const key = ENEMY_SPRITE_MAP[defId] ?? 'slime';
    return resolveAssetUrl(`assets/sprites/${key}.webp`);
  }
  if (defId === 'a2a_drone') {
    return resolveAssetUrl('assets/sprites/a2a.webp');
  }
  return resolveAssetUrl(`assets/sprites/${defId}.webp`);
}

interface CacheEntry {
  img: HTMLImageElement;
  status: 'loading' | 'loaded' | 'error';
  retries: number;
  nextRetryAt: number;
}

const MAX_RETRIES = 4;
const imageCache = new Map<string, CacheEntry>();

function buildRetryUrl(baseUrl: string, attempt: number): string {
  if (attempt <= 0 || baseUrl.startsWith('data:')) return baseUrl;
  const sep = baseUrl.includes('?') ? '&' : '?';
  return `${baseUrl}${sep}r=${attempt}`;
}

function startImageLoad(url: string, attempt: number): CacheEntry {
  const img = new Image();
  img.decoding = 'async';
  const entry: CacheEntry = {
    img,
    status: 'loading',
    retries: attempt,
    nextRetryAt: 0,
  };
  // Bind handlers before setting src so synchronously-cached images are never missed
  img.onload = () => {
    entry.status = 'loaded';
  };
  img.onerror = () => {
    entry.status = 'error';
    entry.nextRetryAt = Date.now() + 800 * Math.pow(2, attempt);
  };
  img.src = buildRetryUrl(url, attempt);
  if (img.complete && img.naturalWidth > 0) {
    entry.status = 'loaded';
  }
  imageCache.set(url, entry);
  return entry;
}

export function getCachedImage(url: string): HTMLImageElement | null {
  let entry = imageCache.get(url);
  if (!entry) {
    entry = startImageLoad(url, 0);
  } else if (entry.status === 'error' && entry.retries < MAX_RETRIES && Date.now() >= entry.nextRetryAt) {
    entry = startImageLoad(url, entry.retries + 1);
  }

  if (entry.img.complete && entry.img.naturalWidth > 0) {
    entry.status = 'loaded';
    return entry.img;
  }
  return null;
}

export function retryImageElement(img: HTMLImageElement, maxRetries = 3): void {
  const rawSrc = img.getAttribute('src') ?? '';
  if (!rawSrc || rawSrc.startsWith('data:')) return;
  const baseUrl = rawSrc.replace(/([?&])r=\d+(&?)/, (_, p1: string, p2: string) =>
    p2 ? p1 : '',
  );
  // Reset retry state when React reuses the <img> element for a different sprite URL
  if (img.dataset.baseSrc !== baseUrl) {
    img.dataset.baseSrc = baseUrl;
    img.dataset.retryCount = '0';
  }
  const attempt = Number(img.dataset.retryCount ?? '0');
  if (attempt >= maxRetries) return;
  const next = attempt + 1;
  img.dataset.retryCount = String(next);
  window.setTimeout(() => {
    if (img.dataset.baseSrc === baseUrl) {
      img.src = buildRetryUrl(baseUrl, next);
    }
  }, 600 * next);
}

function loadUrlOnce(url: string): Promise<void> {
  if (getCachedImage(url)) return Promise.resolve();
  const entry = imageCache.get(url);
  if (!entry) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => resolve();
    entry.img.addEventListener('load', done, { once: true });
    entry.img.addEventListener('error', done, { once: true });
  });
}

async function preloadBatch(urls: string[], concurrency: number): Promise<void> {
  let cursor = 0;
  const workers = Array.from({ length: Math.min(concurrency, urls.length) }, async () => {
    while (cursor < urls.length) {
      const url = urls[cursor++];
      await loadUrlOnce(url);
    }
  });
  await Promise.all(workers);
}

const PRIORITY_SPRITE_PATHS = [
  'assets/arena-bg.webp',
  'assets/sprites/sensor.webp',
  'assets/sprites/react.webp',
  'assets/sprites/prompter.webp',
  'assets/sprites/toolreg.webp',
  'assets/sprites/slime.webp',
  'assets/sprites/lowcode.webp',
  'assets/sprites/grpo.webp',
  'assets/sprites/architect.webp',
];

let preloadStarted = false;

export function preloadAllSprites(): void {
  if (preloadStarted) return;
  preloadStarted = true;

  const priorityUrls = PRIORITY_SPRITE_PATHS.map((p) => resolveAssetUrl(p));
  const prioritySet = new Set(PRIORITY_SPRITE_PATHS);
  const restUrls: string[] = [];
  for (const id of HERO_SPRITE_IDS) {
    const rel = `assets/sprites/${id}.webp`;
    if (!prioritySet.has(rel)) restUrls.push(resolveAssetUrl(rel));
  }
  for (const id of ENEMY_SPRITE_KEYS) {
    const rel = `assets/sprites/${id}.webp`;
    if (!prioritySet.has(rel)) restUrls.push(resolveAssetUrl(rel));
  }

  // Prioritize arena background and early-game sprites before trickle-loading later waves
  void preloadBatch(priorityUrls, 4).then(() => preloadBatch(restUrls, 3));
}

export function resetSpriteCacheForTests(): void {
  imageCache.clear();
  preloadStarted = false;
}
