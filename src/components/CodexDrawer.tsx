import React, { useState } from 'react';
import { BookOpen, X } from 'lucide-react';
import { CHAPTER_INDEX } from '../data/blueprints';
import { ALL_ITEMS, ITEMS } from '../data/items';
import { getUnitSpriteUrl } from '../data/sprites';
import { UNIT_LIST } from '../data/units';
import { WAVES } from '../data/waves';
import { CodexProgress } from '../types/game';

interface CodexDrawerProps {
  open: boolean;
  codex: CodexProgress;
  onClose: () => void;
}

export const CodexDrawer: React.FC<CodexDrawerProps> = ({ open, codex, onClose }) => {
  const [tab, setTab] = useState<'units' | 'items' | 'chapters'>('units');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex justify-end">
      <div className="w-full max-w-2xl h-full bg-[#fffdf8] border-l-2 border-amber-300 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-amber-200 bg-gradient-to-r from-amber-50 to-sky-50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-amber-600" />
            <div>
              <h2 className="text-base font-black text-slate-900">Hello-Agents 智能体图鉴</h2>
              <div className="text-[11px] font-semibold text-slate-600">
                已解锁英雄 {codex.unlockedUnitIds.length}/{UNIT_LIST.length} · 已合成插件{' '}
                {codex.craftedItemIds.length}/10 · 通关 {codex.clearedWaves.length}/{WAVES.length}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3 Focused Tabs */}
        <div className="px-5 py-2.5 border-b border-slate-200 flex gap-2 bg-white">
          {(
            [
              ['units', `智能体英雄 (${UNIT_LIST.length})`],
              ['items', `插件合成表 (${ALL_ITEMS.length})`],
              ['chapters', `全书 16 章脉络 (${CHAPTER_INDEX.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                tab === key
                  ? 'bg-amber-100 text-amber-900 border border-amber-400'
                  : 'bg-slate-100 text-slate-600 hover:text-slate-900 border border-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-[#faf8f2]">
          {tab === 'units' &&
            UNIT_LIST.map((u) => {
              const unlocked = codex.unlockedUnitIds.includes(u.id);
              return (
                <div
                  key={u.id}
                  className={`rounded-2xl border p-3.5 flex gap-3.5 shadow-sm ${
                    unlocked ? 'bg-white border-amber-200' : 'bg-slate-50 border-slate-200 opacity-80'
                  }`}
                >
                  <div
                    className="w-16 h-16 rounded-xl border-2 bg-gradient-to-b from-sky-50 to-amber-50 flex items-center justify-center shrink-0 overflow-hidden"
                    style={{ borderColor: u.color }}
                  >
                    <img
                      src={getUnitSpriteUrl(u.id, 'player')}
                      alt={u.name}
                      className="w-16 h-16 object-contain"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-black text-slate-900">{u.name}</span>
                        <span className="text-xs font-mono font-bold text-amber-700">{u.cost}金</span>
                        <span className="text-[11px] font-bold text-sky-700">{u.chapter}</span>
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                        {unlocked ? '已解锁' : `第 ${u.unlockWave} 关`}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 mb-2 leading-relaxed">{u.plainExplain}</p>
                    <pre className="text-[10px] bg-slate-900 rounded-lg p-2 text-cyan-200 overflow-x-auto">
                      {u.pythonSnippet}
                    </pre>
                  </div>
                </div>
              );
            })}

          {tab === 'items' &&
            ALL_ITEMS.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border bg-white border-amber-200 p-3 flex items-start gap-3 shadow-sm"
              >
                <div
                  className="w-10 h-10 rounded-xl border bg-amber-50 flex items-center justify-center text-xl shrink-0"
                  style={{ borderColor: item.color }}
                >
                  {item.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center flex-wrap gap-2">
                    <span className="text-sm font-black text-slate-900">{item.name}</span>
                    {item.recipe && (
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                        {ITEMS[item.recipe[0]].icon} {ITEMS[item.recipe[0]].name} +{' '}
                        {ITEMS[item.recipe[1]].icon} {ITEMS[item.recipe[1]].name}
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-bold text-amber-800 mt-1">{item.effectSummary}</div>
                  <div className="text-[11px] text-slate-600 mt-0.5">{item.plainExplain}</div>
                </div>
              </div>
            ))}

          {tab === 'chapters' &&
            CHAPTER_INDEX.map((ch) => (
              <div key={ch.num} className="rounded-2xl bg-white border border-sky-200 p-3.5 shadow-sm">
                <div className="text-sm font-black text-sky-900">{ch.title}</div>
                <p className="text-xs text-slate-700 mt-1 leading-relaxed">{ch.desc}</p>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
};
