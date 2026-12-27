import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Play, ShieldCheck, Sparkles, Trophy } from 'lucide-react';
import { AugmentModal } from './components/AugmentModal';
import { BenchAndShop } from './components/BenchAndShop';
import { CodexDrawer } from './components/CodexDrawer';
import {
  BOARD_CANVAS_H,
  BOARD_CANVAS_W,
  CombatCanvas,
  HEX_ORIGIN_X,
  HEX_ORIGIN_Y,
  HEX_RADIUS,
} from './components/CombatCanvas';
import { HeroInspectorAndDps } from './components/HeroInspectorAndDps';
import { RoundReviewModal } from './components/RoundReviewModal';
import { TopHud } from './components/TopHud';
import { TraitSidebar } from './components/TraitSidebar';
import { BLUEPRINTS } from './data/blueprints';
import { ITEMS } from './data/items';
import { ARENA_BG_URL, getUnitSpriteUrl, preloadAllSprites } from './data/sprites';
import { UNITS } from './data/units';
import { BOARD_COLS, BOARD_ROWS, hexToPixel } from './engine/hex';
import { BENCH_SIZE } from './engine/shop';
import { previewItemCombine } from './engine/synergy';
import { useGameStore } from './store/useGameStore';
import { BoardUnitInstance, HexCoord } from './types/game';

const SHOWCASE_HEROES = ['sensor', 'react', 'gssc', 'grpo', 'architect'] as const;

export default function App() {
  const g = useGameStore();

  const [codexOpen, setCodexOpen] = useState(false);
  const [selectedBagIndex, setSelectedBagIndex] = useState<number | null>(null);
  const [draggingUid, setDraggingUid] = useState<string | null>(null);
  const [hoveredHex, setHoveredHex] = useState<HexCoord | null>(null);
  const [hoveredEnemyId, setHoveredEnemyId] = useState<string | null>(null);

  // Playback state for deterministic 60fps Canvas combat
  const [playhead, setPlayhead] = useState(0);
  const [speed, setSpeed] = useState<number>(1);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    preloadAllSprites();
  }, []);

  // Reset playhead when a new recording starts
  useEffect(() => {
    if (g.phase === 'COMBAT' && g.combatRecording) {
      setPlayhead(0);
      setPaused(false);
    }
  }, [g.phase, g.combatRecording]);

  // 60fps playhead driver during COMBAT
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

  // Transition COMBAT -> REVIEW automatically when playback finishes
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

  const benchMap = useMemo(() => {
    const m = new Map<number, BoardUnitInstance>();
    for (const u of g.benchUnits) {
      if (u.location.type === 'bench') m.set(u.location.slot, u);
    }
    return m;
  }, [g.benchUnits]);

  const activeBlueprint = BLUEPRINTS.find((b) => b.id === g.activeBlueprintId) ?? null;
  const hoveredEnemy = g.currentWaveDef.enemies.find((e) => e.id === hoveredEnemyId) ?? null;

  // Game Title Screen — Visual Hero Showcase!
  if (g.phase === 'TITLE') {
    return (
      <div className="min-h-screen relative flex flex-col items-center justify-center p-6 overflow-hidden bg-[#060a16]">
        {/* Atmospheric Arena Backdrop */}
        <img
          src={ARENA_BG_URL}
          alt=""
          className="absolute inset-0 w-full h-full object-cover opacity-35 scale-105 blur-[2px] pointer-events-none select-none"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#060a16] via-[#060a16]/60 to-[#060a16]/80 pointer-events-none" />

        <div className="relative z-10 max-w-3xl w-full flex flex-col items-center text-center space-y-6">
          {/* Hero Lineup Showcase */}
          <div className="flex items-end justify-center gap-2 sm:gap-5 pt-2">
            {SHOWCASE_HEROES.map((id, i) => {
              const isCenter = i === 2;
              const isInner = i === 1 || i === 3;
              return (
                <div
                  key={id}
                  className={`relative flex flex-col items-center transition-transform hover:-translate-y-2 ${
                    isCenter ? 'scale-115 z-20' : isInner ? 'scale-100 z-10' : 'scale-90 opacity-90'
                  }`}
                >
                  <div
                    className="absolute bottom-1 w-16 h-6 rounded-full blur-md opacity-50"
                    style={{ backgroundColor: UNITS[id].color }}
                  />
                  <img
                    src={getUnitSpriteUrl(id, 'player')}
                    alt={UNITS[id].name}
                    className="relative w-20 h-20 sm:w-28 sm:h-28 object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.85)]"
                  />
                </div>
              );
            })}
          </div>

          <div className="space-y-2">
            <h1 className="text-4xl sm:text-6xl font-black tracking-tight bg-gradient-to-b from-amber-200 via-amber-400 to-orange-500 bg-clip-text text-transparent drop-shadow-[0_4px_24px_rgba(251,191,36,0.35)]">
              Hello-Agent 弈境
            </h1>
            <p className="text-sm sm:text-base text-cyan-100/90 font-medium">
              金铲铲式智能体自走棋 · 排兵布阵玩懂 Hello-Agents 核心架构
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2 w-full sm:w-auto">
            <button
              onClick={() => g.startNewRun('campaign')}
              className="w-full sm:w-auto px-9 py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-black text-base flex items-center justify-center gap-2 shadow-2xl shadow-amber-500/35 transition hover:scale-105 cursor-pointer"
            >
              <Play className="w-5 h-5 fill-slate-950" />
              开始闯关
            </button>

            <button
              onClick={() => g.startNewRun('sandbox')}
              className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-slate-900/90 hover:bg-slate-800 border-2 border-cyan-400/50 text-cyan-100 font-bold text-sm flex items-center justify-center gap-2 shadow-xl transition hover:scale-105 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              自由全池模式
            </button>
          </div>

          <button
            onClick={() => setCodexOpen(true)}
            className="px-4 py-1.5 rounded-full bg-slate-900/75 hover:bg-slate-800 border border-slate-700 text-xs text-slate-300 hover:text-amber-200 flex items-center gap-1.5 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            智能体图鉴 ({g.codex.unlockedUnitIds.length}/15)
          </button>
        </div>

        <CodexDrawer open={codexOpen} codex={g.codex} onClose={() => setCodexOpen(false)} />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#060a16] text-slate-100">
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
        hasTokenBudget={g.augments.includes('token_budget_ctrl')}
        onToggleSpeed={() => setSpeed((s) => (s === 1 ? 2 : s === 2 ? 0.5 : 1))}
        onTogglePause={() => setPaused((p) => !p)}
        onToggleMute={() => g.setMuted((m) => !m)}
        onOpenCodex={() => setCodexOpen(true)}
        onRestart={() => g.setPhase('TITLE')}
      />

      {/* Star-Up & Toast Notifications */}
      {g.starUpToast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 px-5 py-2 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 font-black text-sm shadow-2xl shadow-amber-500/50 animate-bounce pointer-events-none">
          {g.starUpToast.text}
        </div>
      )}
      {g.notice && (
        <div className="fixed top-14 right-5 z-50 px-3.5 py-2 rounded-xl bg-slate-900/95 border border-amber-400/50 text-amber-100 text-xs font-semibold shadow-xl pointer-events-none">
          {g.notice}
        </div>
      )}

      {/* Main Arena Stage */}
      <main className="flex-1 w-full max-w-[1400px] mx-auto px-2 sm:px-3 py-2 flex flex-col lg:flex-row items-center lg:items-start justify-center gap-2.5 min-h-0">
        {/* Left: Compact Floating TFT Trait Rail */}
        <TraitSidebar
          activeTraits={g.activeTraits}
          busLinks={g.busTopology.links}
          augments={g.augments}
          activeBlueprintId={g.activeBlueprintId}
          onSelectBlueprint={g.setActiveBlueprintId}
        />

        {/* Center: Full-Size 16:9 Cyber-Fantasy Arena + Integrated Bench Pedestals */}
        <section className="flex-1 min-w-0 w-full flex flex-col items-center">
          <div className="relative w-full max-w-[960px] aspect-[16/9] rounded-2xl overflow-hidden border-2 border-amber-500/35 shadow-[0_0_50px_rgba(14,165,233,0.16)] bg-[#080e1f]">
            <CombatCanvas
              mode={g.phase === 'COMBAT' || g.phase === 'REVIEW' ? 'combat' : 'prep'}
              prepPlayerUnits={g.deployedUnits}
              prepEnemies={g.currentWaveDef.enemies}
              busLinks={g.busTopology.links}
              blueprintHints={activeBlueprint?.recommendedPositions ?? []}
              recording={g.combatRecording}
              playheadFloat={playhead}
              highlightedUid={g.phase === 'PREP' ? g.selectedUnitUid : null}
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
              <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex items-center gap-2 px-3 py-1 rounded-full bg-slate-950/80 border border-amber-400/35 backdrop-blur-sm text-[11px]">
                <span className="font-bold text-amber-200">{g.currentWaveDef.problemTag}</span>
                {g.wave === 1 && g.onboardingStep < 3 && (
                  <span className="text-cyan-300 hidden sm:inline">· 拖拽棋子上阵，相邻触发能量连线</span>
                )}
              </div>
            )}

            {/* Interactive 4x6 Hex Hitbox Overlay (percentage-scaled to match Canvas 1:1!) */}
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
                      playerUnit && selectedBagIndex !== null && g.itemBag[selectedBagIndex]
                        ? previewItemCombine(playerUnit.items, g.itemBag[selectedBagIndex])
                        : null;

                    return (
                      <div
                        key={`${r}_${c}`}
                        style={{
                          left: `${((x - 36) / BOARD_CANVAS_W) * 100}%`,
                          top: `${((y - 36) / BOARD_CANVAS_H) * 100}%`,
                          width: `${(72 / BOARD_CANVAS_W) * 100}%`,
                          height: `${(72 / BOARD_CANVAS_H) * 100}%`,
                        }}
                        draggable={Boolean(playerUnit)}
                        onDragStart={() => {
                          if (playerUnit) setDraggingUid(playerUnit.uid);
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
                        onDrop={() => {
                          if (draggingUid && r >= 2) {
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
                        {craftPreview && (
                          <span className="absolute -top-4 px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black whitespace-nowrap shadow">
                            合:{ITEMS[craftPreview].name}
                          </span>
                        )}
                      </div>
                    );
                  }),
                )}

                {/* Compact Enemy Hover Tooltip */}
                {hoveredEnemy && (
                  <div className="absolute top-11 left-1/2 -translate-x-1/2 pointer-events-none bg-slate-950/92 border border-rose-500/50 rounded-xl px-3 py-1.5 text-xs flex items-center gap-2.5 shadow-xl z-30">
                    <img
                      src={getUnitSpriteUrl(hoveredEnemy.id, 'enemy')}
                      alt={hoveredEnemy.name}
                      className="w-8 h-8 object-contain"
                    />
                    <div>
                      <div className="font-bold text-rose-200 flex items-center gap-1.5">
                        <span>{hoveredEnemy.name}</span>
                        <span className="px-1.5 py-0.5 rounded bg-rose-500/25 text-rose-200 text-[10px] font-mono">
                          {hoveredEnemy.intentTag}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-300">HP {hoveredEnemy.maxHp} · 甲 {hoveredEnemy.armor}</div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Integrated 6-Slot Bench Pedestals right on the Arena's Gilded Bottom Ledge! */}
            <div
              className="absolute z-20 grid grid-cols-6 gap-1.5 items-end"
              style={{
                left: '18.5%',
                right: '18.5%',
                top: '76%',
                bottom: '7.5%',
              }}
            >
              {Array.from({ length: BENCH_SIZE }).map((_, slotIdx) => {
                const u = benchMap.get(slotIdx);
                const def = u ? UNITS[u.defId] : null;
                const isSelected = Boolean(u && u.uid === g.selectedUnitUid);
                const previewCraft =
                  u && selectedBagIndex !== null && g.itemBag[selectedBagIndex]
                    ? previewItemCombine(u.items, g.itemBag[selectedBagIndex])
                    : null;

                return (
                  <div
                    key={slotIdx}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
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
                    onDragStart={() => {
                      if (u && g.phase === 'PREP') setDraggingUid(u.uid);
                    }}
                    title={u && def ? `${def.name}（双击上阵或拖到棋盘）` : '备战台空位'}
                    className={`relative h-full rounded-xl border transition flex flex-col items-center justify-end pb-1 select-none ${
                      u && def
                        ? isSelected
                          ? 'bg-amber-400/20 border-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.45)] cursor-pointer'
                          : 'bg-slate-950/35 border-amber-400/35 hover:border-cyan-300/80 hover:bg-cyan-400/15 cursor-pointer'
                        : 'bg-slate-950/20 border-amber-500/20 hover:border-amber-400/45'
                    }`}
                  >
                    {u && def ? (
                      <>
                        <span className="absolute top-0.5 left-1 text-[9px] font-bold text-amber-300 drop-shadow">
                          {'★'.repeat(u.star)}
                        </span>
                        <img
                          src={getUnitSpriteUrl(def.id, 'player')}
                          alt={def.name}
                          className="w-[74%] h-[78%] object-contain drop-shadow-[0_4px_6px_rgba(0,0,0,0.85)] -mt-2 pointer-events-none"
                        />
                        <span className="text-[9px] font-bold text-slate-100 leading-none truncate max-w-full px-1 drop-shadow">
                          {def.name.slice(0, 5)}
                        </span>
                        {previewCraft && (
                          <span className="absolute -top-3 px-1 py-0.5 rounded bg-amber-400 text-slate-950 text-[8px] font-black whitespace-nowrap shadow">
                            合:{ITEMS[previewCraft].name.slice(0, 4)}
                          </span>
                        )}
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

      {/* Bottom: Classic TFT Illustrated 5-Card Shop + Compact Plugin Tray */}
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
        activeBlueprintId={g.activeBlueprintId}
        onSelectBagItem={setSelectedBagIndex}
        onBuyUnit={g.buyUnit}
        onReroll={g.rerollShop}
        onBuyXp={g.buyXp}
        onStartCombat={g.startCombat}
      />

      {/* Hex Augment 3-Choice Modal (Waves 3, 5, 8) */}
      {g.phase === 'AUGMENT' && g.pendingAugments.length > 0 && (
        <AugmentModal wave={g.wave} options={g.pendingAugments} onSelect={g.selectAugment} />
      )}

      {/* Snappy Arcade Round Result Banner */}
      {g.phase === 'REVIEW' && g.combatRecording && (
        <RoundReviewModal
          waveDef={g.currentWaveDef}
          recording={g.combatRecording}
          previousMetrics={g.previousAttemptMetrics}
          onDebugRetry={g.debugRetryWave}
          onContinue={g.continueAfterReview}
        />
      )}

      {/* Victory / Defeat Final Screen */}
      {(g.phase === 'VICTORY' || g.phase === 'DEFEAT') && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-[#0b1326] border-2 border-amber-400/60 p-6 text-center space-y-4 shadow-2xl">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-400/20 border border-amber-300/50 flex items-center justify-center">
              {g.phase === 'VICTORY' ? (
                <Trophy className="w-9 h-9 text-amber-300" />
              ) : (
                <ShieldCheck className="w-9 h-9 text-rose-400" />
              )}
            </div>
            <h2 className="text-2xl font-black text-amber-100">
              {g.phase === 'VICTORY' ? '恭喜登顶《Hello-Agent 弈境》！' : `止步第 ${g.wave} 关`}
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              {g.phase === 'VICTORY'
                ? '你已率领智能体军团击溃全部 8 关挑战，解锁全书核心架构图鉴！'
                : '图鉴进度已保存，再来一局试试不同架构羁绊与连线站位！'}
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={() => setCodexOpen(true)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-xs font-bold cursor-pointer"
              >
                查看图鉴
              </button>
              <button
                onClick={() => g.startNewRun('sandbox')}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-xs font-black cursor-pointer"
              >
                自由全池再来一局
              </button>
            </div>
          </div>
        </div>
      )}

      <CodexDrawer open={codexOpen} codex={g.codex} onClose={() => setCodexOpen(false)} />
    </div>
  );
}
