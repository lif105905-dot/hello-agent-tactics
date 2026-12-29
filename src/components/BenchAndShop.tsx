import React, { useMemo, useState } from 'react';
import { ArrowUpCircle, Coins, RefreshCw, Sparkles, Swords, Trash2 } from 'lucide-react';
import { BLUEPRINTS } from '../data/blueprints';
import { findRecipeResult, ITEMS } from '../data/items';
import { getUnitSpriteUrl, retryImageElement } from '../data/sprites';
import { getPrimaryOriginTrait, hexToRgba, TRAITS } from '../data/traits';
import { UNITS } from '../data/units';
import {
  canPurchaseUnit,
  getSellValue,
  LEVEL_XP_CURVE,
  MAX_LEVEL,
  ROLL_COST,
  XP_COST,
} from '../engine/shop';
import { previewItemCombine } from '../engine/synergy';
import { BoardUnitInstance, GamePhase, ItemId, ShopSlot, TraitId } from '../types/game';

interface BenchAndShopProps {
  phase: GamePhase;
  gold: number;
  level: number;
  xp: number;
  freeRolls: number;
  units: BoardUnitInstance[];
  shop: ShopSlot[];
  itemBag: ItemId[];
  selectedUnitUid: string | null;
  selectedBagIndex: number | null;
  draggingUnit: BoardUnitInstance | null;
  draggingBagIndex: number | null;
  highlightedTraitId: TraitId | null;
  activeBlueprintId: string | null;
  onSelectBagItem: (idx: number | null) => void;
  onDragBagItemStart: (idx: number) => void;
  onDragBagItemEnd: () => void;
  onCombineBagItems: (fromIdx: number, toIdx: number) => void;
  onDropSellUnit: () => void;
  onBuyUnit: (slotIndex: number) => void;
  onReroll: () => void;
  onBuyXp: () => void;
  onStartCombat: () => void;
}

const COST_BADGE_CLASS: Record<1 | 2 | 3 | 4, string> = {
  1: 'bg-slate-600 text-white',
  2: 'bg-emerald-600 text-white',
  3: 'bg-sky-600 text-white',
  4: 'bg-gradient-to-r from-amber-500 to-orange-500 text-white',
};

export const BenchAndShop: React.FC<BenchAndShopProps> = ({
  phase,
  gold,
  level,
  xp,
  freeRolls,
  units,
  shop,
  itemBag,
  selectedUnitUid,
  selectedBagIndex,
  draggingUnit,
  draggingBagIndex,
  highlightedTraitId,
  activeBlueprintId,
  onSelectBagItem,
  onDragBagItemStart,
  onDragBagItemEnd,
  onCombineBagItems,
  onDropSellUnit,
  onBuyUnit,
  onReroll,
  onBuyXp,
  onStartCombat,
}) => {
  const [hoveredBagTarget, setHoveredBagTarget] = useState<number | null>(null);
  const [sellZoneHover, setSellZoneHover] = useState(false);

  const isPrep = phase === 'PREP';
  const bp = BLUEPRINTS.find((b) => b.id === activeBlueprintId);
  const xpNeeded = LEVEL_XP_CURVE[level] ?? 999;
  const xpPct = level >= MAX_LEVEL ? 100 : Math.min(100, Math.round((xp / xpNeeded) * 100));
  const selectedUnitObj = units.find((u) => u.uid === selectedUnitUid) ?? null;

  // Traits already present on the player's board for instant synergy resonance badges in shop
  const boardTraitSet = useMemo(() => {
    const s = new Set<TraitId>();
    for (const u of units) {
      if (u.location.type !== 'board') continue;
      const def = UNITS[u.defId];
      if (!def) continue;
      for (const t of def.traits) s.add(t);
    }
    return s;
  }, [units]);

  const activeCraftSourceIdx = draggingBagIndex ?? selectedBagIndex;
  const activeCraftSourceId =
    activeCraftSourceIdx !== null ? itemBag[activeCraftSourceIdx] ?? null : null;

  const draggingDef = draggingUnit ? UNITS[draggingUnit.defId] : null;
  const draggingRefund = draggingUnit ? getSellValue(draggingUnit) : 0;

  const formatRecHeroes = (itemId: ItemId, limit = 3) =>
    (ITEMS[itemId]?.recommendedUnitIds ?? [])
      .slice(0, limit)
      .map((uid) => UNITS[uid]?.name ?? uid)
      .join(' / ');

  const hoveredCraftPreview =
    draggingBagIndex !== null &&
    hoveredBagTarget !== null &&
    itemBag[draggingBagIndex] &&
    itemBag[hoveredBagTarget]
      ? findRecipeResult(itemBag[draggingBagIndex], itemBag[hoveredBagTarget])
      : null;

  return (
    <section className="w-full max-w-[1320px] mx-auto px-2 sm:px-3 pb-2.5 shrink-0">
      <div className="relative rounded-2xl bg-gradient-to-b from-[#fffcf5]/96 to-[#f5ecd9]/98 border-2 border-amber-300/80 shadow-[0_12px_36px_rgba(146,104,45,0.18)] p-2 sm:p-2.5 flex flex-col lg:flex-row gap-2.5 items-stretch">
        {/* Left Action Dock */}
        <div className="w-full lg:w-[172px] shrink-0 flex flex-row lg:flex-col gap-1.5 justify-between">
          <button
            disabled={!isPrep || level >= MAX_LEVEL || gold < XP_COST}
            onClick={onBuyXp}
            className="flex-1 lg:flex-none px-2.5 py-1.5 rounded-xl bg-white hover:bg-sky-50 disabled:opacity-45 border border-sky-300 text-left transition cursor-pointer shadow-sm"
          >
            <div className="flex items-center justify-between text-xs font-extrabold text-sky-900">
              <span className="flex items-center gap-1">
                <ArrowUpCircle className="w-3.5 h-3.5 text-sky-500" />
                升人口 Lv.{level}
              </span>
              <span className="font-mono text-amber-600">{level >= MAX_LEVEL ? '满级' : `${XP_COST}金`}</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden mt-1">
              <div className="h-full bg-sky-500 transition-all" style={{ width: `${xpPct}%` }} />
            </div>
          </button>

          <button
            disabled={!isPrep || (freeRolls === 0 && gold < ROLL_COST)}
            onClick={onReroll}
            className="flex-1 lg:flex-none px-2.5 py-2 rounded-xl bg-white hover:bg-amber-50 disabled:opacity-45 border border-amber-300 flex items-center justify-between text-xs font-extrabold text-amber-900 transition cursor-pointer shadow-sm"
          >
            <span className="flex items-center gap-1">
              <RefreshCw className="w-3.5 h-3.5 text-amber-500" />
              刷新商店
            </span>
            <span className="font-mono text-amber-700">
              {freeRolls > 0 ? `免(${freeRolls})` : `${ROLL_COST}金`}
            </span>
          </button>

          <button
            disabled={!isPrep}
            onClick={onStartCombat}
            className="flex-1 lg:flex-none px-3 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 disabled:opacity-40 text-white font-black text-sm flex items-center justify-center gap-1.5 shadow-lg shadow-orange-500/30 transition cursor-pointer"
          >
            <Swords className="w-4 h-4" />
            开始战斗
          </button>
        </div>

        {/* Center: 5 Trait-Color-Coded Illustrated Hero Cards (or Drop-to-Sell Banner while dragging a hero) */}
        <div className="relative flex-1 grid grid-cols-2 sm:grid-cols-5 gap-2">
          {draggingUnit && draggingDef && isPrep && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setSellZoneHover(true);
              }}
              onDragLeave={() => setSellZoneHover(false)}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setSellZoneHover(false);
                onDropSellUnit();
              }}
              className={`absolute inset-0 z-30 rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-1.5 transition backdrop-blur-sm ${
                sellZoneHover
                  ? 'bg-rose-500/92 border-yellow-300 text-white scale-[1.01] shadow-2xl'
                  : 'bg-gradient-to-r from-rose-500/86 via-orange-500/86 to-amber-500/86 border-amber-200 text-white shadow-xl'
              }`}
            >
              <div className="flex items-center gap-2 text-base sm:text-lg font-black drop-shadow">
                <Trash2 className="w-5 h-5" />
                <span>
                  松手出售「{draggingDef.name} {'★'.repeat(draggingUnit.star)}」
                </span>
                <span className="px-2 py-0.5 rounded-full bg-amber-300 text-slate-950 font-mono text-sm">
                  +{draggingRefund} 金
                </span>
              </div>
              <div className="text-xs font-bold text-amber-100">
                拖到棋盘与备战席外任意处松手均可出售{draggingUnit.items.length > 0 ? ' · 已穿戴插件自动退回装备栏' : ' · 按 Esc 取消'}
              </div>
            </div>
          )}

          {shop.map((slot) => {
            if (slot.purchased || !slot.defId) {
              return (
                <div
                  key={slot.slotIndex}
                  className="rounded-xl border border-amber-200/80 bg-amber-50/50 flex items-center justify-center text-[11px] font-semibold text-amber-800/40 min-h-[144px]"
                >
                  已售罄
                </div>
              );
            }

            const def = UNITS[slot.defId];
            const primaryTrait = getPrimaryOriginTrait(def.traits);
            const check = canPurchaseUnit(slot.defId, units, gold);
            const ownedSame = units.filter((u) => u.defId === slot.defId && u.star === 1).length;
            const isPairHighlight = check.willStarUp !== null;
            const isBlueprintRec = bp?.coreUnitIds.includes(slot.defId);
            const sharedTraits = def.traits.filter((t) => boardTraitSet.has(t));
            const isTraitLit = Boolean(highlightedTraitId && def.traits.includes(highlightedTraitId));
            const isTraitDimmed = Boolean(highlightedTraitId && !isTraitLit);
            const accentColor = isTraitLit && highlightedTraitId
              ? TRAITS[highlightedTraitId].color
              : primaryTrait.color;

            return (
              <button
                key={slot.slotIndex}
                disabled={!isPrep || !check.canBuy}
                onClick={() => onBuyUnit(slot.slotIndex)}
                title={`${def.name} (${def.chapter})\n主架构流派：${primaryTrait.name}\n技能：${def.skillDesc}`}
                style={{
                  borderColor: isPairHighlight
                    ? '#f59e0b'
                    : isTraitLit
                      ? accentColor
                      : hexToRgba(accentColor, ownedSame === 1 ? 0.95 : 0.55),
                  background: `linear-gradient(180deg, ${hexToRgba(accentColor, isTraitLit ? 0.22 : 0.12)} 0%, ${hexToRgba(accentColor, 0.04)} 64%, #ffffff 100%)`,
                  boxShadow: isTraitLit
                    ? `0 0 0 2px ${hexToRgba(accentColor, 0.45)}, 0 8px 18px ${hexToRgba(accentColor, 0.25)}`
                    : undefined,
                }}
                className={`group relative rounded-xl border-2 overflow-hidden flex flex-col justify-between min-h-[144px] text-left transition-all hover:-translate-y-0.5 cursor-pointer disabled:opacity-45 disabled:hover:translate-y-0 shadow-sm ${
                  isPairHighlight ? 'pair-gold-glow' : ''
                } ${isTraitDimmed ? 'opacity-40 scale-[0.98]' : ''}`}
              >
                {/* Top Same-Color-Family Origin Header Strip */}
                <div
                  className="h-1.5 w-full shrink-0"
                  style={{ backgroundColor: accentColor }}
                />

                {isPairHighlight ? (
                  <span className="absolute top-2.5 left-1.5 z-20 px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black flex items-center gap-0.5 shadow">
                    <Sparkles className="w-2.5 h-2.5" />
                    升{check.willStarUp}★
                  </span>
                ) : isTraitLit && highlightedTraitId ? (
                  <span
                    className="absolute top-2.5 left-1.5 z-20 px-1.5 py-0.5 rounded-full text-white text-[9px] font-black shadow"
                    style={{ backgroundColor: accentColor }}
                  >
                    {TRAITS[highlightedTraitId].icon} 同羁绊
                  </span>
                ) : isBlueprintRec ? (
                  <span className="absolute top-2.5 left-1.5 z-20 px-1.5 py-0.5 rounded-full bg-sky-500 text-white text-[9px] font-black shadow">
                    推荐
                  </span>
                ) : sharedTraits.length > 0 ? (
                  <span
                    className="absolute top-2.5 left-1.5 z-20 px-1.5 py-0.5 rounded-full text-[9px] font-black shadow-sm border"
                    style={{
                      backgroundColor: '#ffffff',
                      borderColor: hexToRgba(TRAITS[sharedTraits[0]].color, 0.55),
                      color: TRAITS[sharedTraits[0]].color,
                    }}
                  >
                    共鸣×{sharedTraits.length}
                  </span>
                ) : null}

                <span
                  className={`absolute top-2.5 right-1.5 z-20 px-1.5 py-0.5 rounded-md text-[10px] font-mono font-black flex items-center gap-0.5 shadow ${COST_BADGE_CLASS[def.cost]}`}
                >
                  <Coins className="w-2.5 h-2.5" />
                  {def.cost}
                </span>

                <div className="relative flex-1 flex items-center justify-center pt-1.5 px-2 overflow-hidden">
                  <div
                    className="absolute inset-x-4 bottom-0 h-12 rounded-full blur-xl opacity-35 group-hover:opacity-60 transition"
                    style={{ backgroundColor: accentColor }}
                  />
                  <img
                    src={getUnitSpriteUrl(def.id, 'player')}
                    alt={def.name}
                    onError={(e) => retryImageElement(e.currentTarget)}
                    className="relative z-10 h-[84px] w-[84px] object-contain drop-shadow-[0_6px_8px_rgba(30,41,59,0.28)] group-hover:scale-105 transition-transform"
                  />
                </div>

                <div className="relative z-10 bg-white/95 border-t border-slate-200/80 px-2 py-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-black text-slate-900 truncate">{def.name}</span>
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: primaryTrait.color }}
                      title={`主流派：${primaryTrait.name}`}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-0.5 mt-1">
                    {def.traits.map((tId) => {
                      const tr = TRAITS[tId];
                      const activeOnBoard = boardTraitSet.has(tId);
                      const highlighted = highlightedTraitId === tId;
                      return (
                        <span
                          key={tId}
                          style={{
                            backgroundColor: highlighted || activeOnBoard
                              ? tr.color
                              : hexToRgba(tr.color, 0.14),
                            color: highlighted || activeOnBoard ? '#ffffff' : tr.color,
                            borderColor: hexToRgba(tr.color, 0.5),
                          }}
                          className="text-[9px] font-extrabold px-1 py-0.5 rounded border truncate leading-tight"
                        >
                          {tr.icon}
                          {tr.name.slice(0, 3)}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Compact Plugin Bag (supports Drag-to-Combine inside bag & Drag/Click to Equip!) */}
        <div className="w-full lg:w-[178px] shrink-0 rounded-xl bg-white/88 border border-amber-200 p-2 flex flex-col justify-between shadow-inner">
          <div className="flex items-center justify-between text-[10px] mb-1">
            <span className="font-extrabold text-amber-900">智能体插件 ({itemBag.length})</span>
            {selectedBagIndex !== null && (
              <button
                onClick={() => onSelectBagItem(null)}
                className="text-rose-600 font-bold hover:underline cursor-pointer"
              >
                取消
              </button>
            )}
          </div>

          <div className="grid grid-cols-6 lg:grid-cols-3 gap-1.5 flex-1 content-start">
            {itemBag.length === 0 ? (
              <div className="col-span-6 lg:col-span-3 text-[10px] text-slate-400 text-center py-4 leading-snug">
                击败敌波掉落强化插件
              </div>
            ) : (
              itemBag.map((id, idx) => {
                const item = ITEMS[id];
                const isPicked = selectedBagIndex === idx;
                const isBeingDragged = draggingBagIndex === idx;
                const craftWithActive =
                  activeCraftSourceIdx !== null &&
                  activeCraftSourceIdx !== idx &&
                  activeCraftSourceId
                    ? findRecipeResult(activeCraftSourceId, id)
                    : null;
                const isHoverCraftTarget = hoveredBagTarget === idx && Boolean(craftWithActive);
                const craftResOnUnit =
                  selectedUnitObj && isPicked ? previewItemCombine(selectedUnitObj.items, id) : null;

                return (
                  <button
                    key={`${id}_${idx}`}
                    disabled={!isPrep}
                    draggable={isPrep}
                    onDragStart={(e) => {
                      if (!isPrep) return;
                      e.stopPropagation();
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', `bag:${idx}`);
                      onDragBagItemStart(idx);
                    }}
                    onDragEnd={() => {
                      setHoveredBagTarget(null);
                      onDragBagItemEnd();
                    }}
                    onDragOver={(e) => {
                      if (draggingBagIndex === null || draggingBagIndex === idx) return;
                      const preview = findRecipeResult(itemBag[draggingBagIndex], id);
                      if (preview) {
                        e.preventDefault();
                        e.stopPropagation();
                        setHoveredBagTarget(idx);
                      }
                    }}
                    onDragLeave={() => {
                      if (hoveredBagTarget === idx) setHoveredBagTarget(null);
                    }}
                    onDrop={(e) => {
                      if (draggingBagIndex === null || draggingBagIndex === idx) return;
                      const preview = findRecipeResult(itemBag[draggingBagIndex], id);
                      if (preview) {
                        e.preventDefault();
                        e.stopPropagation();
                        onCombineBagItems(draggingBagIndex, idx);
                        setHoveredBagTarget(null);
                        onDragBagItemEnd();
                      }
                    }}
                    onClick={() => {
                      if (selectedBagIndex !== null && selectedBagIndex !== idx) {
                        const pairCraft = findRecipeResult(itemBag[selectedBagIndex], id);
                        if (pairCraft) {
                          onCombineBagItems(selectedBagIndex, idx);
                          onSelectBagItem(null);
                          return;
                        }
                      }
                      onSelectBagItem(isPicked ? null : idx);
                    }}
                    title={`${item.name}（${item.isBase ? '散件 · 可拖到另一散件上直接合成' : '成装'}）\n${item.effectSummary}\n适用（${item.bestForRole}）：${formatRecHeroes(id, 4)}\n${
                      craftWithActive
                        ? `可合成：${ITEMS[craftWithActive].icon} ${ITEMS[craftWithActive].name}（适用：${formatRecHeroes(craftWithActive, 3)}）`
                        : craftResOnUnit
                          ? `对选中英雄合成：${ITEMS[craftResOnUnit].name}（适用：${formatRecHeroes(craftResOnUnit, 3)}）`
                          : '拖拽到另一散件可直接合成，或拖/点英雄穿戴'
                    }`}
                    className={`relative h-10 rounded-lg border flex flex-col items-center justify-center transition cursor-grab active:cursor-grabbing ${
                      isBeingDragged
                        ? 'opacity-45 border-amber-400 bg-amber-100'
                        : isHoverCraftTarget
                          ? 'bg-amber-200 border-orange-500 scale-110 shadow-md ring-2 ring-amber-400/60'
                          : craftWithActive
                            ? 'bg-amber-50 border-amber-500 ring-1 ring-amber-400/70'
                            : isPicked
                              ? 'bg-amber-100 border-amber-500 scale-105 shadow'
                              : !item.isBase
                                ? 'bg-gradient-to-b from-amber-50 to-orange-50 border-amber-400 hover:border-orange-500'
                                : 'bg-amber-50/45 border-amber-200 hover:border-amber-400'
                    }`}
                  >
                    <span className="text-base leading-none">{item.icon}</span>
                    <span className="text-[8px] font-semibold text-slate-700 truncate max-w-full px-0.5 mt-0.5">
                      {item.name.slice(0, 4)}
                    </span>
                    {!item.isBase && (
                      <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-500 border border-white" />
                    )}
                    {isHoverCraftTarget && craftWithActive && (
                      <span className="absolute -top-7 left-1/2 -translate-x-1/2 z-40 px-1.5 py-0.5 rounded bg-orange-500 text-white text-[9px] font-black whitespace-nowrap shadow-lg pointer-events-none">
                        合:{ITEMS[craftWithActive].name.slice(0, 6)} · 适:{formatRecHeroes(craftWithActive, 2)}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>

          <div className="mt-1 text-[9px] font-bold text-center leading-tight">
            {hoveredCraftPreview ? (
              <span className="text-orange-600 block truncate" title={`适用英雄：${formatRecHeroes(hoveredCraftPreview, 4)}`}>
                合成 {ITEMS[hoveredCraftPreview].name} · 适:{formatRecHeroes(hoveredCraftPreview, 2)}
              </span>
            ) : activeCraftSourceId ? (
              <span
                className="text-emerald-700 block truncate"
                title={`定位：${ITEMS[activeCraftSourceId].bestForRole}\n推荐英雄：${formatRecHeroes(activeCraftSourceId, 4)}`}
              >
                适:{formatRecHeroes(activeCraftSourceId, 2)}
              </span>
            ) : itemBag.filter((id) => ITEMS[id]?.isBase).length >= 2 ? (
              <span className="text-slate-500 block truncate">散件可互相拖拽直接合成成装</span>
            ) : (
              <span className="text-slate-400 block truncate">拖拽或点击插件装备英雄</span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
