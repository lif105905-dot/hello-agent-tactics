import { useEffect, useMemo, useState } from 'react';
import { BookMarked, BookOpen, Music, Play, RotateCw, ShieldCheck, Sparkles, Trophy } from 'lucide-react';
import { sfx } from './audio/sfx';
import { AugmentModal } from './components/AugmentModal';
import { BenchAndShop } from './components/BenchAndShop';
import { CodexDrawer, CodexTab } from './components/CodexDrawer';
import {
  BOARD_CANVAS_H,
  BOARD_CANVAS_W,
  CombatCanvas,
  HEX_ORIGIN_X,
  HEX_ORIGIN_Y,
  HEX_RADIUS,
} from './components/CombatCanvas';
import { HeroInspectorAndDps } from './components/HeroInspectorAndDps';
import { PromptCardModal } from './components/PromptCardModal';
import { RoundReviewModal } from './components/RoundReviewModal';
import { TopHud } from './components/TopHud';
import { TraitSidebar } from './components/TraitSidebar';
import { ACT_DEFINITIONS, BLUEPRINTS } from './data/blueprints';
import { GLOSSARY_ENTRIES } from './data/glossary';
import { ITEMS } from './data/items';
import { ARENA_BG_URL, getUnitSpriteUrl, preloadAllSprites, retryImageElement } from './data/sprites';
import { getPrimaryOriginTrait, hexToRgba, TRAITS } from './data/traits';
import { UNIT_LIST, UNITS } from './data/units';
import { WAVES } from './data/waves';
import { BOARD_COLS, BOARD_ROWS, hexToPixel } from './engine/hex';
import { BENCH_SIZE } from './engine/shop';
import { previewItemCombine } from './engine/synergy';
import { useGameStore } from './store/useGameStore';
import { BoardUnitInstance, HexCoord, TraitId } from './types/game';

const SHOWCASE_HEROES = ['sensor', 'react', 'lowcode', 'grpo', 'architect'] as const;

export default function App() {
  const g = useGameStore();

  const [codexOpen, setCodexOpen] = useState(false);
  const [codexTab, setCodexTab] = useState<CodexTab>('units');
  const [selectedBagIndex, setSelectedBagIndex] = useState<number | null>(null);
  const [draggingBagIndex, setDraggingBagIndex] = useState<number | null>(null);
  const [draggingUid, setDraggingUid] = useState<string | null>(null);
  const [highlightedTraitId, setHighlightedTraitId] = useState<TraitId | null>(null);
  const [hoveredHex, setHoveredHex] = useState<HexCoord | null>(null);
  const [hoveredEnemyId, setHoveredEnemyId] = useState<string | null>(null);

  const openCodexTab = (tab: CodexTab) => {
    setCodexTab(tab);
    setCodexOpen(true);
  };

  const [playhead, setPlayhead] = useState(0);
  const [speed, setSpeed] = useState<number>(1);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    preloadAllSprites();
    const unlockAudio = () => {
      sfx.unlock();
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, []);

  useEffect(() => {
    if (g.phase === 'COMBAT' && g.combatRecording) {
      setPlayhead(0);
      setPaused(false);
    }
  }, [g.phase, g.combatRecording]);

  useEffect(() => {
    if (g.phase !== 'COMBAT' || !g.combatRecording || paused) return;
    const maxFrame = g.combatRecording.frames.length - 1;
    let rafId = 0;
    let lastTs = performance.now();

    const step = (ts: number) => {
      const dtSec = Math.min(0.1, (ts - lastTs) / 1000);
      lastTs = ts;
      setPlayhead((prev) => {
        const next = prev + dtSec * 20 * speed;
        return next >= maxFrame ? maxFrame : next;
      });
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [g.phase, g.combatRecording, paused, speed]);

  useEffect(() => {
    if (
      g.phase === 'COMBAT' &&
      g.combatRecording &&
      playhead >= g.combatRecording.frames.length - 1
    ) {
      const t = setTimeout(() => g.finishCombatPlayback(), 380);
      return () => clearTimeout(t);
    }
  }, [g.phase, g.combatRecording, playhead, g.finishCombatPlayback]);

  const currentFrameIdx = g.combatRecording
    ? Math.min(g.combatRecording.frames.length - 1, Math.floor(playhead))
    : 0;
  const currentFrame = g.combatRecording ? g.combatRecording.frames[currentFrameIdx] : null;

  const selectedUnit = useMemo(
    () => g.units.find((u) => u.uid === g.selectedUnitUid) ?? null,
    [g.units, g.selectedUnitUid],
  );

  const draggingUnit = useMemo(
    () => (draggingUid ? g.units.find((u) => u.uid === draggingUid) ?? null : null),
    [g.units, draggingUid],
  );

  const activeEquipBagIdx = draggingBagIndex ?? selectedBagIndex;
  const activeEquipItemId =
    activeEquipBagIdx !== null ? g.itemBag[activeEquipBagIdx] ?? null : null;

  const benchMap = useMemo(() => {
    const m = new Map<number, BoardUnitInstance>();
    for (const u of g.benchUnits) {
      if (u.location.type === 'bench') m.set(u.location.slot, u);
    }
    return m;
  }, [g.benchUnits]);

  const activeBlueprint = BLUEPRINTS.find((b) => b.id === g.activeBlueprintId) ?? null;
  const hoveredEnemy = g.currentWaveDef.enemies.find((e) => e.id === hoveredEnemyId) ?? null;

  // Bright Sunlit 3D Title Showcase Screen
  if (g.phase === 'TITLE') {
    return (
      <div className="min-h-screen relative flex flex-col items-center justify-center p-6 overflow-hidden bg-gradient-to-b from-[#bae6fd] via-[#e0f2fe] to-[#fef3c7]">
        <img
          src={ARENA_BG_URL}
          alt=""
          onError={(e) => retryImageElement(e.currentTarget)}
          className="absolute inset-0 w-full h-full object-cover opacity-55 scale-105 pointer-events-none select-none"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-sky-200/45 via-white/55 to-amber-100/80 backdrop-blur-[1.5px] pointer-events-none" />

        <button
          onClick={() => {
            sfx.unlock();
            g.setBgmMuted((m) => !m);
          }}
          className={`fixed top-4 right-4 z-30 px-3 py-1.5 rounded-full border text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer transition ${
            g.bgmMuted
              ? 'bg-white/80 border-slate-300 text-slate-500'
              : 'bg-amber-50/95 border-amber-300 text-amber-800'
          }`}
          title={g.bgmMuted ? '开启背景音乐' : '关闭背景音乐'}
        >
          <Music className="w-3.5 h-3.5" />
          {g.bgmMuted ? '音乐关' : '音乐开'}
        </button>

        <div className="relative z-10 max-w-3xl w-full flex flex-col items-center text-center space-y-5">
          {/* 3D Miniature Figurine Hero Lineup */}
          <div className="flex items-end justify-center gap-2 sm:gap-5 pt-2">
            {SHOWCASE_HEROES.map((id, i) => {
              const isCenter = i === 2;
              const isInner = i === 1 || i === 3;
              return (
                <div
                  key={id}
                  className={`relative flex flex-col items-center transition-transform hover:-translate-y-2 ${
                    isCenter ? 'scale-115 z-20' : isInner ? 'scale-100 z-10' : 'scale-90 opacity-95'
                  }`}
                >
                  <div className="absolute bottom-1 w-16 h-4 rounded-full bg-amber-900/20 blur-sm" />
                  <img
                    src={getUnitSpriteUrl(id, 'player')}
                    alt={UNITS[id].name}
                    onError={(e) => retryImageElement(e.currentTarget)}
                    className="relative w-20 h-20 sm:w-28 sm:h-28 object-contain drop-shadow-[0_10px_14px_rgba(30,41,59,0.28)]"
                  />
                </div>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <h1 className="text-4xl sm:text-6xl font-black tracking-tight bg-gradient-to-b from-amber-600 via-orange-500 to-rose-500 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(255,255,255,0.9)]">
              Hello-Agent 弈境
            </h1>
            <p className="text-sm sm:text-base text-slate-800 font-bold">
              晴空浮岛智能体自走棋 · 16 关四大篇章玩通 Hello-Agents 全书与实战提示词
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1 w-full sm:w-auto">
            {g.savedRun && (
              <button
                onClick={g.resumeSavedRun}
                className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-black text-base flex items-center justify-center gap-2 shadow-xl shadow-emerald-500/30 transition hover:scale-105 cursor-pointer"
              >
                <RotateCw className="w-4 h-4" />
                继续第 {g.savedRun.wave} 关
              </button>
            )}

            <button
              onClick={() => g.startNewRun('campaign', 1)}
              className="w-full sm:w-auto px-9 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-white font-black text-base flex items-center justify-center gap-2 shadow-xl shadow-orange-500/35 transition hover:scale-105 cursor-pointer"
            >
              <Play className="w-5 h-5 fill-white" />
              {g.savedRun ? '从头闯关 (16关)' : '开始闯关 (16关)'}
            </button>

            <button
              onClick={() => g.startNewRun('sandbox', 1)}
              className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-white/90 hover:bg-white border-2 border-sky-400 text-sky-900 font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg transition hover:scale-105 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-500" />
              自由全池模式
            </button>
          </div>

          {/* 4-Act Quick-Jump Pills */}
          <div className="w-full max-w-2xl pt-1">
            <div className="text-[11px] font-bold text-slate-600 mb-2">
              也可直接跳至任意篇章试玩（自动配齐对应等级、金币与起手阵容）：
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {ACT_DEFINITIONS.map((act) => (
                <button
                  key={act.act}
                  onClick={() => g.startNewRun('campaign', act.act)}
                  className="rounded-xl bg-white/85 hover:bg-white border border-amber-300/80 hover:border-amber-500 px-2.5 py-2 text-left shadow-sm hover:shadow-md transition cursor-pointer"
                >
                  <div className="flex items-center justify-between text-[11px] font-black text-slate-900">
                    <span>第 {act.roman} 篇</span>
                    <span
                      className="px-1.5 py-0.5 rounded-full text-[9px] text-white font-mono"
                      style={{ backgroundColor: act.color }}
                    >
                      W{act.startWave}-{act.endWave}
                    </span>
                  </div>
                  <div className="text-[11px] font-bold text-slate-700 mt-0.5">{act.name}</div>
                  <div className="text-[10px] text-slate-500">{act.chapters}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              onClick={() => openCodexTab('units')}
              className="px-4 py-1.5 rounded-full bg-white/85 hover:bg-white border border-amber-300 text-xs font-bold text-slate-700 hover:text-amber-800 flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-600" />
              智能体图鉴 ({g.codex.unlockedUnitIds.length}/{UNIT_LIST.length} 英雄 · {g.codex.clearedWaves.length}/{WAVES.length} 关)
            </button>
            <button
              onClick={() => openCodexTab('glossary')}
              className="px-4 py-1.5 rounded-full bg-white/85 hover:bg-white border border-sky-300 text-xs font-bold text-sky-800 hover:text-sky-950 flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <BookMarked className="w-3.5 h-3.5 text-sky-600" />
              专业术语表 ({GLOSSARY_ENTRIES.length} 词条)
            </button>
          </div>
        </div>

        <CodexDrawer
          open={codexOpen}
          initialTab={codexTab}
          codex={g.codex}
          onClose={() => setCodexOpen(false)}
        />
      </div>
    );
  }

  const handleDragSell = () => {
    if (draggingUid && g.phase === 'PREP') {
      g.sellUnit(draggingUid);
      setDraggingUid(null);
      setHoveredHex(null);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        if (draggingUid && g.phase === 'PREP') {
          e.preventDefault();
        }
      }}
      onDrop={(e) => {
        if (draggingUid && g.phase === 'PREP') {
          e.preventDefault();
          handleDragSell();
        } else if (draggingBagIndex !== null) {
          setDraggingBagIndex(null);
        }
      }}
      className={`min-h-screen flex flex-col bg-gradient-to-b from-[#d8f0ff] via-[#ecf6ff] to-[#faf1df] text-slate-900 transition-shadow ${
        draggingUid && g.phase === 'PREP' ? 'ring-4 ring-inset ring-rose-400/55' : ''
      }`}
    >
      <TopHud
        phase={g.phase}
        mode={g.mode}
        wave={g.wave}
        playerHp={g.playerHp}
        gold={g.gold}
        level={g.level}
        deployedCount={g.deployedUnits.length}
        contextLoad={currentFrame ? currentFrame.contextLoad : 10}
        contextOverflow={Boolean(currentFrame && currentFrame.contextOverflowTicks > 0)}
        speed={speed}
        paused={paused}
        muted={g.muted}
        bgmMuted={g.bgmMuted}
        hasTokenBudget={g.augments.includes('token_budget_ctrl')}
        onToggleSpeed={() => setSpeed((s) => (s === 1 ? 2 : s === 2 ? 0.5 : 1))}
        onTogglePause={() => setPaused((p) => !p)}
        onToggleMute={() => g.setMuted((m) => !m)}
        onToggleBgm={() => {
          sfx.unlock();
          g.setBgmMuted((m) => !m);
        }}
        onOpenCodex={() => openCodexTab('units')}
        onOpenGlossary={() => openCodexTab('glossary')}
        onRestart={() => g.setPhase('TITLE')}
      />

      {/* Star-Up & Toast Notifications */}
      {g.starUpToast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 px-5 py-2 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 font-black text-sm shadow-2xl shadow-amber-500/40 animate-bounce pointer-events-none">
          {g.starUpToast.text}
        </div>
      )}
      {g.notice && (
        <div className="fixed top-14 right-5 z-50 px-3.5 py-2 rounded-xl bg-white/95 border-2 border-amber-400 text-amber-900 text-xs font-bold shadow-xl pointer-events-none">
          {g.notice}
        </div>
      )}

      {/* Main Arena Stage */}
      <main className="flex-1 w-full max-w-[1400px] mx-auto px-2 sm:px-3 py-2 flex flex-col lg:flex-row items-center lg:items-start justify-center gap-2.5 min-h-0">
        {/* Left: Compact Floating Sunlit TFT Trait Rail */}
        <TraitSidebar
          activeTraits={g.activeTraits}
          deployedUnitDefIds={g.deployedUnits.map((u) => u.defId)}
          busLinks={g.busTopology.links}
          augments={g.augments}
          activeBlueprintId={g.activeBlueprintId}
          highlightedTraitId={highlightedTraitId}
          onHighlightTrait={setHighlightedTraitId}
          onSelectBlueprint={g.setActiveBlueprintId}
        />

        {/* Center: Full-Size 16:9 Sunlit Sky-Island Arena + Integrated 6-Slot Stone Bench */}
        <section className="flex-1 min-w-0 w-full flex flex-col items-center">
          <div className="relative w-full max-w-[960px] aspect-[16/9] rounded-2xl overflow-hidden border-2 border-amber-400/70 shadow-[0_14px_40px_rgba(14,116,144,0.18)] bg-[#c9e9ff]">
            <CombatCanvas
              mode={g.phase === 'COMBAT' || g.phase === 'REVIEW' ? 'combat' : 'prep'}
              prepPlayerUnits={g.deployedUnits}
              prepEnemies={g.currentWaveDef.enemies}
              busLinks={g.busTopology.links}
              blueprintHints={activeBlueprint?.recommendedPositions ?? []}
              recording={g.combatRecording}
              playheadFloat={playhead}
              highlightedUid={g.phase === 'PREP' ? g.selectedUnitUid : null}
              highlightedTraitId={g.phase === 'PREP' ? highlightedTraitId : null}
              hoveredHex={hoveredHex}
              draggingUid={draggingUid}
              starUpEffect={
                g.starUpToast
                  ? { uid: g.starUpToast.uid, star: g.starUpToast.star, ts: g.starUpToast.ts }
                  : null
              }
            />

            {/* Minimal Top-Center Wave Tag Pill on Arena */}
            {g.phase === 'PREP' && (
              <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex items-center gap-2 px-3 py-1 rounded-full bg-white/88 border border-amber-300 backdrop-blur-sm text-[11px] shadow-sm">
                <span className="font-extrabold text-amber-900">{g.currentWaveDef.problemTag}</span>
                {g.wave === 1 && g.onboardingStep < 3 && (
                  <span className="text-sky-700 font-semibold hidden sm:inline">· 拖拽棋子上阵，相邻触发能量连线</span>
                )}
              </div>
            )}

            {/* Interactive 4x6 Hex Hitbox Overlay */}
            {g.phase === 'PREP' && (
              <div className="absolute inset-0 z-10">
                {Array.from({ length: BOARD_ROWS }).map((_, r) =>
                  Array.from({ length: BOARD_COLS }).map((__, c) => {
                    const { x, y } = hexToPixel(r, c, HEX_RADIUS, HEX_ORIGIN_X, HEX_ORIGIN_Y);
                    const playerUnit = g.deployedUnits.find(
                      (u) => u.location.type === 'board' && u.location.row === r && u.location.col === c,
                    );
                    const enemyUnit = g.currentWaveDef.enemies.find((e) => e.row === r && e.col === c);
                    const craftPreview =
                      playerUnit && activeEquipItemId
                        ? previewItemCombine(playerUnit.items, activeEquipItemId)
                        : null;
                    const craftFitsHero = Boolean(
                      playerUnit &&
                        craftPreview &&
                        ITEMS[craftPreview]?.recommendedUnitIds.includes(playerUnit.defId),
                    );
                    const directFitsHero = Boolean(
                      playerUnit &&
                        !craftPreview &&
                        activeEquipItemId &&
                        playerUnit.items.length < 3 &&
                        ITEMS[activeEquipItemId]?.recommendedUnitIds.includes(playerUnit.defId),
                    );

                    return (
                      <div
                        key={`${r}_${c}`}
                        style={{
                          left: `${((x - 34) / BOARD_CANVAS_W) * 100}%`,
                          top: `${((y - 34) / BOARD_CANVAS_H) * 100}%`,
                          width: `${(68 / BOARD_CANVAS_W) * 100}%`,
                          height: `${(68 / BOARD_CANVAS_H) * 100}%`,
                        }}
                        draggable={Boolean(playerUnit)}
                        onDragStart={(e) => {
                          if (playerUnit) {
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', playerUnit.uid);
                            setDraggingUid(playerUnit.uid);
                          }
                        }}
                        onDragEnd={() => {
                          setDraggingUid(null);
                          setHoveredHex(null);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setHoveredHex({ row: r, col: c });
                        }}
                        onDragLeave={() => setHoveredHex(null)}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (draggingBagIndex !== null) {
                            if (playerUnit) {
                              g.equipItem(draggingBagIndex, playerUnit.uid);
                            }
                            setDraggingBagIndex(null);
                            setHoveredHex(null);
                            return;
                          }
                          if (draggingUid) {
                            g.moveUnit(draggingUid, { type: 'board', row: r, col: c });
                          }
                          setDraggingUid(null);
                          setHoveredHex(null);
                        }}
                        onMouseEnter={() => {
                          setHoveredHex({ row: r, col: c });
                          if (enemyUnit) setHoveredEnemyId(enemyUnit.id);
                        }}
                        onMouseLeave={() => {
                          setHoveredHex(null);
                          if (enemyUnit) setHoveredEnemyId(null);
                        }}
                        onClick={() => {
                          if (playerUnit) {
                            if (selectedBagIndex !== null) {
                              g.equipItem(selectedBagIndex, playerUnit.uid);
                              setSelectedBagIndex(null);
                            } else {
                              g.setSelectedUnitUid(playerUnit.uid);
                            }
                          } else if (r >= 2 && g.selectedUnitUid) {
                            g.moveUnit(g.selectedUnitUid, { type: 'board', row: r, col: c });
                          }
                        }}
                        onDoubleClick={() => {
                          if (playerUnit) g.quickDeployOrBench(playerUnit.uid);
                        }}
                        className={`absolute rounded-full flex items-center justify-center ${
                          playerUnit || r >= 2 ? 'cursor-pointer' : 'cursor-help'
                        }`}
                      >
                        {craftPreview ? (
                          <span
                            className={`absolute -top-4 px-1.5 py-0.5 rounded text-[10px] font-black whitespace-nowrap shadow ${
                              craftFitsHero
                                ? 'bg-emerald-500 text-white ring-2 ring-amber-300'
                                : 'bg-amber-400 text-slate-950'
                            }`}
                          >
                            合:{ITEMS[craftPreview].name}
                            {craftFitsHero ? ' ★适' : ''}
                          </span>
                        ) : directFitsHero ? (
                          <span className="absolute -top-4 px-1.5 py-0.5 rounded-full bg-emerald-500 text-white text-[9px] font-black whitespace-nowrap shadow-md ring-2 ring-white/90 animate-bounce pointer-events-none">
                            ★推荐穿戴
                          </span>
                        ) : null}
                      </div>
                    );
                  }),
                )}

                {/* Compact Enemy Hover Tooltip */}
                {hoveredEnemy && (
                  <div className="absolute top-11 left-1/2 -translate-x-1/2 pointer-events-none bg-white/95 border-2 border-rose-300 rounded-xl px-3 py-1.5 text-xs flex items-center gap-2.5 shadow-xl z-30">
                    <img
                      src={getUnitSpriteUrl(hoveredEnemy.id, 'enemy')}
                      alt={hoveredEnemy.name}
                      onError={(e) => retryImageElement(e.currentTarget)}
                      className="w-8 h-8 object-contain"
                    />
                    <div>
                      <div className="font-black text-rose-800 flex items-center gap-1.5">
                        <span>{hoveredEnemy.name}</span>
                        <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-mono font-bold">
                          {hoveredEnemy.intentTag}
                        </span>
                      </div>
                      <div className="text-[10px] font-semibold text-slate-600">
                        HP {hoveredEnemy.maxHp} · 甲 {hoveredEnemy.armor}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Integrated 6-Slot Bench Pedestals aligned with the sunlit arena's 6 stone squares! */}
            <div
              className="absolute z-20 grid grid-cols-6 gap-1.5 items-end"
              style={{
                left: '23%',
                right: '23%',
                top: '74%',
                bottom: '12%',
              }}
            >
              {Array.from({ length: BENCH_SIZE }).map((_, slotIdx) => {
                const u = benchMap.get(slotIdx);
                const def = u ? UNITS[u.defId] : null;
                const primaryTrait = def ? getPrimaryOriginTrait(def.traits) : null;
                const isSelected = Boolean(u && u.uid === g.selectedUnitUid);
                const isTraitMatched = Boolean(
                  def && highlightedTraitId && def.traits.includes(highlightedTraitId),
                );
                const isTraitDimmed = Boolean(def && highlightedTraitId && !isTraitMatched);
                const slotAccent = isTraitMatched && highlightedTraitId
                  ? TRAITS[highlightedTraitId].color
                  : primaryTrait?.color;
                const previewCraft =
                  u && activeEquipItemId
                    ? previewItemCombine(u.items, activeEquipItemId)
                    : null;
                const benchDirectFit = Boolean(
                  u &&
                    !previewCraft &&
                    activeEquipItemId &&
                    u.items.length < 3 &&
                    ITEMS[activeEquipItemId]?.recommendedUnitIds.includes(u.defId),
                );

                return (
                  <div
                    key={slotIdx}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (draggingBagIndex !== null && g.phase === 'PREP') {
                        if (u) g.equipItem(draggingBagIndex, u.uid);
                        setDraggingBagIndex(null);
                        return;
                      }
                      if (draggingUid && g.phase === 'PREP') {
                        g.moveUnit(draggingUid, { type: 'bench', slot: slotIdx });
                        setDraggingUid(null);
                      }
                    }}
                    onClick={() => {
                      if (!u) return;
                      if (g.phase === 'PREP' && selectedBagIndex !== null) {
                        g.equipItem(selectedBagIndex, u.uid);
                        setSelectedBagIndex(null);
                      } else {
                        g.setSelectedUnitUid(u.uid);
                      }
                    }}
                    onDoubleClick={() => {
                      if (u && g.phase === 'PREP') g.quickDeployOrBench(u.uid);
                    }}
                    draggable={Boolean(u && g.phase === 'PREP')}
                    onDragStart={(e) => {
                      if (u && g.phase === 'PREP') {
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', u.uid);
                        setDraggingUid(u.uid);
                      }
                    }}
                    onDragEnd={() => {
                      setDraggingUid(null);
                      setHoveredHex(null);
                    }}
                    title={u && def ? `${def.name}（双击上阵、拖到棋盘布阵或拖出棋盘出售）` : '备战台空位'}
                    style={
                      u && def && slotAccent
                        ? {
                            borderColor: isSelected ? '#f59e0b' : hexToRgba(slotAccent, isTraitMatched ? 1 : 0.72),
                            backgroundColor: hexToRgba(slotAccent, isTraitMatched ? 0.28 : 0.14),
                            boxShadow: isTraitMatched
                              ? `0 0 0 2px ${hexToRgba(slotAccent, 0.55)}, 0 4px 12px ${hexToRgba(slotAccent, 0.35)}`
                              : undefined,
                          }
                        : undefined
                    }
                    className={`relative h-full rounded-xl border-2 transition flex flex-col items-center justify-end pb-0.5 select-none ${
                      u && def
                        ? `${isTraitDimmed ? 'opacity-45' : ''} cursor-grab active:cursor-grabbing`
                        : 'bg-transparent border-transparent hover:border-amber-500/45 hover:bg-white/15'
                    }`}
                  >
                    {u && def ? (
                      <>
                        <span className="absolute top-0 left-1 text-[9px] font-black text-amber-600 drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)]">
                          {'★'.repeat(u.star)}
                        </span>
                        <div className="absolute top-0.5 right-1 flex gap-0.5">
                          {def.traits.map((tid) => (
                            <span
                              key={tid}
                              className="w-1.5 h-1.5 rounded-full border border-white/80"
                              style={{ backgroundColor: TRAITS[tid].color }}
                            />
                          ))}
                        </div>
                        <img
                          src={getUnitSpriteUrl(def.id, 'player')}
                          alt={def.name}
                          onError={(e) => retryImageElement(e.currentTarget)}
                          className="w-[78%] h-[82%] object-contain drop-shadow-[0_4px_5px_rgba(30,41,59,0.35)] -mt-2 pointer-events-none"
                        />
                        <span className="text-[9px] font-black text-slate-900 bg-white/85 rounded px-1 leading-tight truncate max-w-full">
                          {def.name.slice(0, 5)}
                        </span>
                        {previewCraft ? (
                          <span className="absolute -top-3 px-1 py-0.5 rounded bg-amber-400 text-slate-950 text-[8px] font-black whitespace-nowrap shadow">
                            合:{ITEMS[previewCraft].name.slice(0, 4)}
                          </span>
                        ) : benchDirectFit ? (
                          <span className="absolute -top-3 px-1.5 py-0.5 rounded-full bg-emerald-500 text-white text-[8px] font-black whitespace-nowrap shadow">
                            ★推荐
                          </span>
                        ) : null}
                      </>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right: Real-Time DPS Meter in Combat / On-Demand Hero Card in Prep */}
        <HeroInspectorAndDps
          phase={g.phase}
          selectedUnit={selectedUnit}
          removers={g.removers}
          currentFrame={currentFrame}
          onCloseUnit={() => g.setSelectedUnitUid(null)}
          onRemoveItems={g.removeItemsFromUnit}
          onSellUnit={g.sellUnit}
        />
      </main>

      {/* Bottom: Bright TFT Illustrated 5-Card Shop + Compact Plugin Tray */}
      <BenchAndShop
        phase={g.phase}
        gold={g.gold}
        level={g.level}
        xp={g.xp}
        freeRolls={g.freeRolls}
        units={g.units}
        shop={g.shop}
        itemBag={g.itemBag}
        selectedUnitUid={g.selectedUnitUid}
        selectedBagIndex={selectedBagIndex}
        draggingUnit={draggingUnit}
        draggingBagIndex={draggingBagIndex}
        highlightedTraitId={highlightedTraitId}
        activeBlueprintId={g.activeBlueprintId}
        onSelectBagItem={setSelectedBagIndex}
        onDragBagItemStart={setDraggingBagIndex}
        onDragBagItemEnd={() => setDraggingBagIndex(null)}
        onCombineBagItems={g.combineBagItems}
        onDropSellUnit={handleDragSell}
        onBuyUnit={g.buyUnit}
        onReroll={g.rerollShop}
        onBuyXp={g.buyXp}
        onStartCombat={g.startCombat}
      />

      {/* Lightweight 3-Choice Prompt Card Modal (ONLY on Waves 3, 6, 10, 14) */}
      {g.phase === 'PROMPT_CMD' && g.currentPromptEvent && (
        <PromptCardModal
          event={g.currentPromptEvent}
          onSelect={g.selectPromptCommand}
          onCancel={() => g.setPhase('PREP')}
        />
      )}

      {/* Hex Augment 3-Choice Modal (Waves 4, 8, 12, 15) */}
      {g.phase === 'AUGMENT' && g.pendingAugments.length > 0 && (
        <AugmentModal wave={g.wave} options={g.pendingAugments} onSelect={g.selectAugment} />
      )}

      {/* Snappy Arcade Round Result Banner */}
      {g.phase === 'REVIEW' && g.combatRecording && (
        <RoundReviewModal
          waveDef={g.currentWaveDef}
          recording={g.combatRecording}
          activeTraits={g.activeTraits}
          previousMetrics={g.previousAttemptMetrics}
          activePromptCommand={g.activePromptCommand}
          onDebugRetry={g.debugRetryWave}
          onContinue={g.continueAfterReview}
        />
      )}

      {/* Victory / Defeat Final Screen */}
      {(g.phase === 'VICTORY' || g.phase === 'DEFEAT') && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-3xl bg-gradient-to-b from-[#fffdf8] to-[#f4f7fc] border-2 border-amber-400 p-6 text-center space-y-4 shadow-2xl">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-100 border border-amber-300 flex items-center justify-center">
              {g.phase === 'VICTORY' ? (
                <Trophy className="w-9 h-9 text-amber-500" />
              ) : (
                <ShieldCheck className="w-9 h-9 text-rose-500" />
              )}
            </div>
            <h2 className="text-2xl font-black text-slate-900">
              {g.phase === 'VICTORY' ? '恭喜全通《Hello-Agent 弈境》！' : `止步第 ${g.wave} 关`}
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              {g.phase === 'VICTORY'
                ? '你已率领智能体军团击溃全部 16 关四大篇章与终极奇点 Boss，融会贯通 Hello-Agents 全书精髓！'
                : '图鉴进度已保存，可从任意篇章直接起手尝试新羁绊与连线站位！'}
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={() => openCodexTab('units')}
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold cursor-pointer"
              >
                查看图鉴
              </button>
              <button
                onClick={() => g.setPhase('TITLE')}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-black cursor-pointer shadow-lg"
              >
                返回主页选篇章
              </button>
            </div>
          </div>
        </div>
      )}

      <CodexDrawer
        open={codexOpen}
        initialTab={codexTab}
        codex={g.codex}
        onClose={() => setCodexOpen(false)}
      />
    </div>
  );
}
