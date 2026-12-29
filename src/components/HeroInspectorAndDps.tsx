import React, { useState } from 'react';
import { BookOpen, Flame, Shield, Swords, Trash2, Wrench, X } from 'lucide-react';
import { ITEMS } from '../data/items';
import { getUnitSpriteUrl, retryImageElement } from '../data/sprites';
import { hexToRgba, TRAITS } from '../data/traits';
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

  // COMBAT / REVIEW MODE: Crisp Bright TFT Real-Time DPS Meter
  if ((phase === 'COMBAT' || phase === 'REVIEW') && currentFrame) {
    const allies = currentFrame.units
      .filter((u) => u.team === 'player')
      .sort((a, b) => b.damageDealt - a.damageDealt);
    const maxDmg = Math.max(1, ...allies.map((u) => u.damageDealt));

    return (
      <aside className="w-full lg:w-[196px] shrink-0 rounded-2xl bg-white/88 border border-amber-300/70 backdrop-blur-md p-2.5 shadow-lg">
        <div className="flex items-center gap-1.5 text-xs font-black text-amber-800 mb-2">
          <Flame className="w-3.5 h-3.5 text-orange-500" />
          实时伤害榜
        </div>
        <div className="space-y-2">
          {allies.map((u) => {
            const pct = Math.round((u.damageDealt / maxDmg) * 100);
            return (
              <div key={u.uid} className={`flex items-center gap-2 ${u.alive ? '' : 'opacity-45'}`}>
                <img
                  src={getUnitSpriteUrl(u.defId, 'player')}
                  alt={u.name}
                  onError={(e) => retryImageElement(e.currentTarget)}
                  className="w-7 h-7 rounded-lg object-contain bg-amber-50/90 border border-amber-200 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-[10px] mb-0.5">
                    <span className="text-slate-800 font-bold truncate">{u.name.slice(0, 5)}</span>
                    <span className="font-mono font-extrabold text-amber-700">{Math.round(u.damageDealt)}</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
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

  if (!selectedUnit) {
    return null;
  }

  const def = UNITS[selectedUnit.defId];
  if (!def) return null;

  const starMult = selectedUnit.star === 3 ? 2.95 : selectedUnit.star === 2 ? 1.78 : 1;
  const atkMult = selectedUnit.star === 3 ? 2.45 : selectedUnit.star === 2 ? 1.58 : 1;

  return (
    <aside className="w-full lg:w-[236px] shrink-0 rounded-2xl bg-white/94 border-2 border-amber-300 backdrop-blur-md p-3 shadow-xl space-y-2.5">
      <div className="flex items-start gap-2.5">
        <div
          className="w-14 h-14 rounded-xl border-2 bg-gradient-to-b from-sky-50 to-amber-50 flex items-center justify-center shrink-0 overflow-hidden"
          style={{ borderColor: def.color }}
        >
          <img
            src={getUnitSpriteUrl(def.id, 'player')}
            alt={def.name}
            onError={(e) => retryImageElement(e.currentTarget)}
            className="w-14 h-14 object-contain"
          />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1">
            <div className="text-sm font-black text-slate-900 truncate">{def.name}</div>
            <button
              onClick={onCloseUnit}
              className="p-0.5 rounded text-slate-400 hover:text-slate-800 cursor-pointer"
              title="收起面板"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="text-xs text-amber-500 leading-none">{'★'.repeat(selectedUnit.star)}</span>
            <span className="text-[10px] font-mono font-bold text-amber-700">{def.cost}金</span>
            <span className="text-[10px] font-semibold text-sky-700 truncate">{def.chapter.split(' ')[0]}</span>
          </div>
          <div className="flex flex-wrap gap-1 mt-1">
            {def.traits.map((t) => {
              const tr = TRAITS[t];
              return (
                <span
                  key={t}
                  style={{
                    backgroundColor: hexToRgba(tr.color, 0.12),
                    borderColor: hexToRgba(tr.color, 0.45),
                    color: tr.color,
                  }}
                  className="px-1.5 py-0.5 rounded border text-[9px] font-extrabold"
                >
                  {tr.icon} {tr.name}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1.5 text-center text-[10px] font-mono">
        <div className="rounded-lg bg-emerald-50 py-1 border border-emerald-200">
          <div className="text-slate-500">生命</div>
          <div className="text-emerald-700 font-extrabold">{Math.round(def.maxHp * starMult)}</div>
        </div>
        <div className="rounded-lg bg-amber-50 py-1 border border-amber-200">
          <div className="text-slate-500">攻击</div>
          <div className="text-amber-800 font-extrabold">{Math.round(def.atk * atkMult)}</div>
        </div>
        <div className="rounded-lg bg-sky-50 py-1 border border-sky-200">
          <div className="text-slate-500">射程</div>
          <div className="text-sky-700 font-extrabold">{def.range} 格</div>
        </div>
      </div>

      <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-2 text-[11px] space-y-1">
        <div className="font-extrabold text-amber-900 flex items-center gap-1">
          <Swords className="w-3 h-3 text-amber-600" />
          {def.skillName}
        </div>
        <p className="text-slate-700 leading-relaxed">{def.skillDesc}</p>
      </div>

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
                    ? 'bg-amber-50 border-amber-400 shadow-sm'
                    : 'bg-slate-50 border-slate-300 border-dashed text-slate-400'
                }`}
              >
                {item ? item.icon : <Shield className="w-3 h-3 opacity-35" />}
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          {selectedUnit.items.length > 0 && (
            <button
              onClick={() => onRemoveItems(selectedUnit.uid)}
              title={`拆下插件（剩余 ${removers} 个拆装器）`}
              className="px-2 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Wrench className="w-3 h-3" />
              {removers}
            </button>
          )}
          <button
            onClick={() => onSellUnit(selectedUnit.uid)}
            title={`出售返还 ${getSellValue(selectedUnit)} 金币`}
            className="px-2 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-700 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />+{getSellValue(selectedUnit)}金
          </button>
        </div>
      </div>

      <div>
        <button
          onClick={() => setShowPrinciple((s) => !s)}
          className="w-full px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[11px] text-sky-800 font-bold flex items-center justify-between cursor-pointer"
        >
          <span className="flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" />
            {showPrinciple ? '收起原理' : 'Hello-Agents 原理与源码'}
          </span>
          <span className="text-[10px] opacity-70">{showPrinciple ? '▲' : '▼'}</span>
        </button>

        {showPrinciple && (
          <div className="mt-1.5 space-y-1.5">
            <p className="text-[11px] text-slate-700 leading-relaxed bg-slate-50 rounded-lg p-2 border border-slate-200">
              {def.plainExplain}
            </p>
            <pre className="text-[10px] leading-relaxed bg-slate-900 rounded-lg p-2 overflow-x-auto text-cyan-200">
              {def.pythonSnippet}
            </pre>
          </div>
        )}
      </div>
    </aside>
  );
};
