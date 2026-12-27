import React, { useState } from 'react';
import { BookOpen, Flame, Shield, Swords, Trash2, Wrench, X } from 'lucide-react';
import { ITEMS } from '../data/items';
import { getUnitSpriteUrl } from '../data/sprites';
import { TRAITS } from '../data/traits';
import { UNITS } from '../data/units';
import { getSellValue } from '../engine/shop';
import {
  BoardUnitInstance,
  CombatFrame,
  GamePhase,
} from '../types/game';

interface HeroInspectorAndDpsProps {
  phase: GamePhase;
  selectedUnit: BoardUnitInstance | null;
  removers: number;
  currentFrame: CombatFrame | null;
  onCloseUnit: () => void;
  onRemoveItems: (uid: string) => void;
  onSellUnit: (uid: string) => void;
}

export const HeroInspectorAndDps: React.FC<HeroInspectorAndDpsProps> = ({
  phase,
  selectedUnit,
  removers,
  currentFrame,
  onCloseUnit,
  onRemoveItems,
  onSellUnit,
}) => {
  const [showPrinciple, setShowPrinciple] = useState(false);

  // COMBAT / REVIEW MODE: Crisp TFT Real-Time DPS Damage Meter
  if ((phase === 'COMBAT' || phase === 'REVIEW') && currentFrame) {
    const allies = currentFrame.units
      .filter((u) => u.team === 'player')
      .sort((a, b) => b.damageDealt - a.damageDealt);
    const maxDmg = Math.max(1, ...allies.map((u) => u.damageDealt));

    return (
      <aside className="w-full lg:w-[196px] shrink-0 rounded-2xl bg-[#0a1224]/90 border border-amber-500/25 backdrop-blur-md p-2.5 shadow-xl">
        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200 mb-2">
          <Flame className="w-3.5 h-3.5 text-amber-400" />
          实时伤害榜
        </div>
        <div className="space-y-2">
          {allies.map((u) => {
            const pct = Math.round((u.damageDealt / maxDmg) * 100);
            return (
              <div key={u.uid} className={`flex items-center gap-2 ${u.alive ? '' : 'opacity-50'}`}>
                <img
                  src={getUnitSpriteUrl(u.defId, 'player')}
                  alt={u.name}
                  className="w-7 h-7 rounded-lg object-contain bg-slate-900 border border-slate-700 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-[10px] mb-0.5">
                    <span className="text-slate-200 font-semibold truncate">{u.name.slice(0, 5)}</span>
                    <span className="font-mono font-bold text-amber-200">{Math.round(u.damageDealt)}</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-150"
                      style={{ width: `${Math.max(4, pct)}%`, backgroundColor: u.color }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </aside>
    );
  }

  // PREP MODE: Compact On-Demand Hero Card (hidden if nothing selected -> keeps arena spacious!)
  if (!selectedUnit) {
    return null;
  }

  const def = UNITS[selectedUnit.defId];
  if (!def) return null;

  const starMult = selectedUnit.star === 3 ? 2.95 : selectedUnit.star === 2 ? 1.78 : 1;
  const atkMult = selectedUnit.star === 3 ? 2.45 : selectedUnit.star === 2 ? 1.58 : 1;

  return (
    <aside className="w-full lg:w-[236px] shrink-0 rounded-2xl bg-[#0a1326]/95 border border-amber-400/40 backdrop-blur-md p-3 shadow-2xl space-y-2.5">
      {/* Hero Header with Real Chibi Portrait */}
      <div className="flex items-start gap-2.5">
        <div
          className="w-14 h-14 rounded-xl border-2 bg-gradient-to-b from-slate-800 to-slate-950 flex items-center justify-center shrink-0 overflow-hidden"
          style={{ borderColor: def.color }}
        >
          <img
            src={getUnitSpriteUrl(def.id, 'player')}
            alt={def.name}
            className="w-14 h-14 object-contain"
          />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1">
            <div className="text-sm font-extrabold text-slate-100 truncate">{def.name}</div>
            <button
              onClick={onCloseUnit}
              className="p-0.5 rounded text-slate-400 hover:text-slate-100 cursor-pointer"
              title="收起面板"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="text-xs text-amber-400 leading-none">{'★'.repeat(selectedUnit.star)}</span>
            <span className="text-[10px] font-mono text-amber-300">{def.cost}金</span>
            <span className="text-[10px] text-cyan-300/90 truncate">{def.chapter.split(' ')[0]}</span>
          </div>
          <div className="flex flex-wrap gap-1 mt-1">
            {def.traits.map((t) => (
              <span
                key={t}
                className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700/80 text-[9px] text-slate-300"
              >
                {TRAITS[t].icon} {TRAITS[t].name}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Compact Combat Stats */}
      <div className="grid grid-cols-3 gap-1.5 text-center text-[10px] font-mono">
        <div className="rounded-lg bg-slate-900/90 py-1 border border-slate-800">
          <div className="text-slate-400">生命</div>
          <div className="text-emerald-300 font-bold">{Math.round(def.maxHp * starMult)}</div>
        </div>
        <div className="rounded-lg bg-slate-900/90 py-1 border border-slate-800">
          <div className="text-slate-400">攻击</div>
          <div className="text-amber-300 font-bold">{Math.round(def.atk * atkMult)}</div>
        </div>
        <div className="rounded-lg bg-slate-900/90 py-1 border border-slate-800">
          <div className="text-slate-400">射程</div>
          <div className="text-cyan-300 font-bold">{def.range} 格</div>
        </div>
      </div>

      {/* Skill Summary */}
      <div className="rounded-xl bg-slate-900/85 border border-slate-800 p-2 text-[11px] space-y-1">
        <div className="font-bold text-amber-300 flex items-center gap-1">
          <Swords className="w-3 h-3" />
          {def.skillName}
        </div>
        <p className="text-slate-200 leading-relaxed">{def.skillDesc}</p>
      </div>

      {/* Equipped Agent Plugins */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1">
          {[0, 1, 2].map((slot) => {
            const id = selectedUnit.items[slot];
            const item = id ? ITEMS[id] : null;
            return (
              <div
                key={slot}
                title={item ? `${item.name}：${item.effectSummary}` : '空插件槽（点击下方插件即可装上）'}
                className={`w-8 h-8 rounded-lg border flex items-center justify-center text-sm ${
                  item
                    ? 'bg-slate-800 border-amber-400/60'
                    : 'bg-slate-950/70 border-slate-800 border-dashed text-slate-600'
                }`}
              >
                {item ? item.icon : <Shield className="w-3 h-3 opacity-30" />}
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          {selectedUnit.items.length > 0 && (
            <button
              onClick={() => onRemoveItems(selectedUnit.uid)}
              title={`拆下插件（剩余 ${removers} 个拆装器）`}
              className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Wrench className="w-3 h-3" />
              {removers}
            </button>
          )}
          <button
            onClick={() => onSellUnit(selectedUnit.uid)}
            title={`出售返还 ${getSellValue(selectedUnit)} 金币`}
            className="px-2 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/40 text-rose-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />+{getSellValue(selectedUnit)}金
          </button>
        </div>
      </div>

      {/* Optional On-Demand Hello-Agents Principle & Code Drawer (Closed by Default!) */}
      <div>
        <button
          onClick={() => setShowPrinciple((s) => !s)}
          className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-[11px] text-cyan-300 font-medium flex items-center justify-between cursor-pointer"
        >
          <span className="flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" />
            {showPrinciple ? '收起原理' : 'Hello-Agents 原理与源码'}
          </span>
          <span className="text-[10px] opacity-70">{showPrinciple ? '▲' : '▼'}</span>
        </button>

        {showPrinciple && (
          <div className="mt-1.5 space-y-1.5">
            <p className="text-[11px] text-slate-300 leading-relaxed bg-slate-950/80 rounded-lg p-2 border border-slate-800">
              {def.plainExplain}
            </p>
            <pre className="text-[10px] leading-relaxed bg-slate-950 rounded-lg p-2 overflow-x-auto border border-slate-800 text-cyan-200">
              {def.pythonSnippet}
            </pre>
          </div>
        )}
      </div>
    </aside>
  );
};
