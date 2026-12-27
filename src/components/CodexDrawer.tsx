import React, { useState } from 'react';
import { BookOpen, X } from 'lucide-react';
import { CHAPTER_INDEX } from '../data/blueprints';
import { ALL_ITEMS, ITEMS } from '../data/items';
import { getUnitSpriteUrl } from '../data/sprites';
import { UNIT_LIST } from '../data/units';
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
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex justify-end">
      <div className="w-full max-w-2xl h-full bg-[#0a1224] border-l border-amber-500/25 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-base font-extrabold text-slate-100">Hello-Agents 智能体图鉴</h2>
              <div className="text-[11px] text-slate-400">
                已解锁英雄 {codex.unlockedUnitIds.length}/{UNIT_LIST.length} · 已合成插件{' '}
                {codex.craftedItemIds.length}/10 · 通关 {codex.clearedWaves.length}/8
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3 Focused Tabs */}
        <div className="px-5 py-2.5 border-b border-slate-800 flex gap-2">
          {(
            [
              ['units', '智能体英雄 (15)'],
              ['items', '插件合成表 (14)'],
              ['chapters', 'Hello-Agents 章节脉络'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
                tab === key
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                  : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {tab === 'units' &&
            UNIT_LIST.map((u) => {
              const unlocked = codex.unlockedUnitIds.includes(u.id);
              return (
                <div
                  key={u.id}
                  className={`rounded-xl border p-3.5 flex gap-3.5 ${
                    unlocked ? 'bg-slate-900/90 border-slate-700' : 'bg-slate-950/60 border-slate-800/70 opacity-75'
                  }`}
                >
                  <div
                    className="w-16 h-16 rounded-xl border-2 bg-slate-950 flex items-center justify-center shrink-0 overflow-hidden"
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
                        <span className="text-sm font-bold text-slate-100">{u.name}</span>
                        <span className="text-xs font-mono text-amber-300">{u.cost}金</span>
                        <span className="text-[11px] text-cyan-300">{u.chapter}</span>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 shrink-0">
                        {unlocked ? '已解锁' : `第 ${u.unlockWave} 关`}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mb-2 leading-relaxed">{u.plainExplain}</p>
                    <pre className="text-[10px] bg-slate-950 rounded-lg p-2 border border-slate-800 text-cyan-100 overflow-x-auto">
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
                className="rounded-xl border bg-slate-900/90 border-slate-700/90 p-3 flex items-start gap-3"
              >
                <div
                  className="w-10 h-10 rounded-lg border bg-slate-950 flex items-center justify-center text-xl shrink-0"
                  style={{ borderColor: item.color }}
                >
                  {item.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center flex-wrap gap-2">
                    <span className="text-sm font-bold text-slate-100">{item.name}</span>
                    {item.recipe && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/15 text-amber-200">
                        {ITEMS[item.recipe[0]].icon} {ITEMS[item.recipe[0]].name} +{' '}
                        {ITEMS[item.recipe[1]].icon} {ITEMS[item.recipe[1]].name}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-amber-200/90 mt-1">{item.effectSummary}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{item.plainExplain}</div>
                </div>
              </div>
            ))}

          {tab === 'chapters' &&
            CHAPTER_INDEX.map((ch) => (
              <div key={ch.num} className="rounded-xl bg-slate-900/90 border border-slate-800 p-3.5">
                <div className="text-sm font-bold text-cyan-200">{ch.title}</div>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">{ch.desc}</p>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
};
