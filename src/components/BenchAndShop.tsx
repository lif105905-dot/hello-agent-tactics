import React from 'react';
import { ArrowUpCircle, Coins, RefreshCw, Sparkles, Swords } from 'lucide-react';
import { BLUEPRINTS } from '../data/blueprints';
import { ITEMS } from '../data/items';
import { getUnitSpriteUrl } from '../data/sprites';
import { TRAITS } from '../data/traits';
import { UNITS } from '../data/units';
import { canPurchaseUnit, LEVEL_XP_CURVE, MAX_LEVEL, ROLL_COST, XP_COST } from '../engine/shop';
import { previewItemCombine } from '../engine/synergy';
import { BoardUnitInstance, GamePhase, ItemId, ShopSlot } from '../types/game';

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
  activeBlueprintId: string | null;
  onSelectBagItem: (idx: number | null) => void;
  onBuyUnit: (slotIndex: number) => void;
  onReroll: () => void;
  onBuyXp: () => void;
  onStartCombat: () => void;
}

const COST_CARD_THEME: Record<
  1 | 2 | 3 | 4,
  { border: string; bg: string; badge: string; glow: string }
> = {
  1: {
    border: 'border-slate-300 hover:border-sky-400',
    bg: 'from-[#f8fbff] via-[#edf4fc] to-[#e2ecf8]',
    badge: 'bg-slate-600 text-white',
    glow: '#94a3b8',
  },
  2: {
    border: 'border-emerald-300 hover:border-emerald-500',
    bg: 'from-[#f2fdf8] via-[#e2f9ee] to-[#cef3e2]',
    badge: 'bg-emerald-600 text-white',
    glow: '#34d399',
  },
  3: {
    border: 'border-sky-300 hover:border-sky-500',
    bg: 'from-[#f0f9ff] via-[#dff2fe] to-[#cbe8fd]',
    badge: 'bg-sky-600 text-white',
    glow: '#38bdf8',
  },
  4: {
    border: 'border-amber-400 hover:border-orange-500',
    bg: 'from-[#fffbeb] via-[#fef3c7] to-[#fde68a]',
    badge: 'bg-gradient-to-r from-amber-500 to-orange-500 text-white',
    glow: '#f59e0b',
  },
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
  activeBlueprintId,
  onSelectBagItem,
  onBuyUnit,
  onReroll,
  onBuyXp,
  onStartCombat,
}) => {
  const isPrep = phase === 'PREP';
  const bp = BLUEPRINTS.find((b) => b.id === activeBlueprintId);
  const xpNeeded = LEVEL_XP_CURVE[level] ?? 999;
  const xpPct = level >= MAX_LEVEL ? 100 : Math.min(100, Math.round((xp / xpNeeded) * 100));
  const selectedUnitObj = units.find((u) => u.uid === selectedUnitUid) ?? null;

  return (
    <section className="w-full max-w-[1320px] mx-auto px-2 sm:px-3 pb-2.5 shrink-0">
      <div className="rounded-2xl bg-gradient-to-b from-[#fffcf5]/96 to-[#f5ecd9]/98 border-2 border-amber-300/80 shadow-[0_12px_36px_rgba(146,104,45,0.18)] p-2 sm:p-2.5 flex flex-col lg:flex-row gap-2.5 items-stretch">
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

        {/* Center: 5 Bright Illustrated 3D Figurine Hero Cards */}
        <div className="flex-1 grid grid-cols-2 sm:grid-cols-5 gap-2">
          {shop.map((slot) => {
            if (slot.purchased || !slot.defId) {
              return (
                <div
                  key={slot.slotIndex}
                  className="rounded-xl border border-amber-200/80 bg-amber-50/50 flex items-center justify-center text-[11px] font-semibold text-amber-800/40 min-h-[138px]"
                >
                  已售罄
                </div>
              );
            }

            const def = UNITS[slot.defId];
            const theme = COST_CARD_THEME[def.cost];
            const check = canPurchaseUnit(slot.defId, units, gold);
            const ownedSame = units.filter((u) => u.defId === slot.defId && u.star === 1).length;
            const isPairHighlight = check.willStarUp !== null;
            const isBlueprintRec = bp?.coreUnitIds.includes(slot.defId);

            return (
              <button
                key={slot.slotIndex}
                disabled={!isPrep || !check.canBuy}
                onClick={() => onBuyUnit(slot.slotIndex)}
                title={`${def.name} (${def.chapter})\n技能：${def.skillDesc}`}
                className={`group relative rounded-xl border-2 overflow-hidden bg-gradient-to-b ${theme.bg} ${
                  isPairHighlight
                    ? 'border-amber-400 pair-gold-glow'
                    : ownedSame === 1
                      ? 'border-sky-400'
                      : theme.border
                } flex flex-col justify-between min-h-[138px] text-left transition-transform hover:-translate-y-0.5 cursor-pointer disabled:opacity-45 disabled:hover:translate-y-0 shadow-sm`}
              >
                {isPairHighlight ? (
                  <span className="absolute top-1.5 left-1.5 z-20 px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black flex items-center gap-0.5 shadow">
                    <Sparkles className="w-2.5 h-2.5" />
                    升{check.willStarUp}★
                  </span>
                ) : isBlueprintRec ? (
                  <span className="absolute top-1.5 left-1.5 z-20 px-1.5 py-0.5 rounded-full bg-sky-500 text-white text-[9px] font-black shadow">
                    推荐
                  </span>
                ) : null}

                <span
                  className={`absolute top-1.5 right-1.5 z-20 px-1.5 py-0.5 rounded-md text-[10px] font-mono font-black flex items-center gap-0.5 shadow ${theme.badge}`}
                >
                  <Coins className="w-2.5 h-2.5" />
                  {def.cost}
                </span>

                <div className="relative flex-1 flex items-center justify-center pt-2 px-2 overflow-hidden">
                  <div
                    className="absolute inset-x-4 bottom-0 h-12 rounded-full blur-xl opacity-30 group-hover:opacity-50 transition"
                    style={{ backgroundColor: theme.glow }}
                  />
                  <img
                    src={getUnitSpriteUrl(def.id, 'player')}
                    alt={def.name}
                    className="relative z-10 h-[86px] w-[86px] object-contain drop-shadow-[0_6px_8px_rgba(30,41,59,0.28)] group-hover:scale-105 transition-transform"
                  />
                </div>

                <div className="relative z-10 bg-white/92 border-t border-slate-200/80 px-2 py-1.5">
                  <div className="text-xs font-black text-slate-900 truncate">{def.name}</div>
                  <div className="flex flex-wrap items-center gap-0.5 mt-0.5">
                    {def.traits.map((tId) => {
                      const tr = TRAITS[tId];
                      return (
                        <span
                          key={tId}
                          className={`text-[9px] font-bold px-1 py-0.5 rounded truncate ${
                            tr.category === 'role'
                              ? 'text-sky-800 bg-sky-100/90'
                              : 'text-slate-700 bg-amber-50/90'
                          }`}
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

        {/* Right Compact Plugin Bag */}
        <div className="w-full lg:w-[164px] shrink-0 rounded-xl bg-white/85 border border-amber-200 p-2 flex flex-col justify-between shadow-inner">
          <div className="flex items-center justify-between text-[10px] mb-1.5">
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
                const craftRes =
                  selectedUnitObj && isPicked ? previewItemCombine(selectedUnitObj.items, id) : null;

                return (
                  <button
                    key={`${id}_${idx}`}
                    disabled={!isPrep}
                    onClick={() => onSelectBagItem(isPicked ? null : idx)}
                    title={`${item.name}\n${item.effectSummary}\n${
                      craftRes ? `对选中英雄合成：${ITEMS[craftRes].name}` : '点击后再点英雄穿戴，两件散件自动合成'
                    }`}
                    className={`relative h-10 rounded-lg border flex flex-col items-center justify-center transition cursor-pointer ${
                      isPicked
                        ? 'bg-amber-100 border-amber-500 scale-105 shadow'
                        : 'bg-amber-50/50 border-amber-200 hover:border-amber-400'
                    }`}
                  >
                    <span className="text-base leading-none">{item.icon}</span>
                    <span className="text-[8px] font-semibold text-slate-700 truncate max-w-full px-0.5 mt-0.5">
                      {item.name.slice(0, 4)}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {selectedBagIndex !== null && (
            <div className="mt-1 text-[9px] font-bold text-amber-700 text-center animate-pulse">
              点击场上或备战英雄装备
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
