import React, { useEffect, useMemo, useState } from 'react';
import { BookMarked, BookOpen, Search, X } from 'lucide-react';
import { CHAPTER_INDEX } from '../data/blueprints';
import {
  GLOSSARY_CATEGORY_META,
  GLOSSARY_ENTRIES,
  GlossaryCategory,
} from '../data/glossary';
import { ALL_ITEMS, ITEMS } from '../data/items';
import { MONSTER_BESTIARY, MonsterCategory } from '../data/monsters';
import { getEnemySpriteUrlByKey, getUnitSpriteUrl, retryImageElement } from '../data/sprites';
import { hexToRgba, TRAITS } from '../data/traits';
import { UNIT_LIST, UNITS } from '../data/units';
import { WAVES } from '../data/waves';
import { CodexProgress } from '../types/game';

export type CodexTab = 'units' | 'monsters' | 'items' | 'chapters' | 'glossary';

interface CodexDrawerProps {
  open: boolean;
  initialTab?: CodexTab;
  codex: CodexProgress;
  onClose: () => void;
}

export const CodexDrawer: React.FC<CodexDrawerProps> = ({
  open,
  initialTab = 'units',
  codex,
  onClose,
}) => {
  const [tab, setTab] = useState<CodexTab>(initialTab);
  const [monsterCategory, setMonsterCategory] = useState<MonsterCategory | 'all'>('all');
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [glossaryCategory, setGlossaryCategory] = useState<GlossaryCategory | 'all'>('all');

  const defeatedMonsterCount = useMemo(
    () =>
      MONSTER_BESTIARY.filter((m) =>
        m.appearWaves.some((w) => codex.clearedWaves.includes(w)),
      ).length,
    [codex.clearedWaves],
  );

  const filteredMonsters = useMemo(
    () =>
      monsterCategory === 'all'
        ? MONSTER_BESTIARY
        : MONSTER_BESTIARY.filter((m) => m.category === monsterCategory),
    [monsterCategory],
  );

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  const filteredGlossary = useMemo(() => {
    const q = glossaryQuery.trim().toLowerCase();
    return GLOSSARY_ENTRIES.filter((entry) => {
      if (glossaryCategory !== 'all' && entry.category !== glossaryCategory) return false;
      if (!q) return true;
      return (
        entry.term.toLowerCase().includes(q) ||
        entry.enTerm.toLowerCase().includes(q) ||
        entry.plainExplain.toLowerCase().includes(q) ||
        entry.inGame.toLowerCase().includes(q) ||
        entry.chapter.toLowerCase().includes(q)
      );
    });
  }, [glossaryQuery, glossaryCategory]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex justify-end">
      <div className="w-full max-w-2xl h-full bg-[#fffdf8] border-l-2 border-amber-300 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-amber-200 bg-gradient-to-r from-amber-50 to-sky-50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {tab === 'glossary' ? (
              <BookMarked className="w-5 h-5 text-sky-600" />
            ) : (
              <BookOpen className="w-5 h-5 text-amber-600" />
            )}
            <div>
              <h2 className="text-base font-black text-slate-900">
                {tab === 'glossary' ? '智能体与提示词专业术语表' : 'Hello-Agents 智能体图鉴'}
              </h2>
              <div className="text-[11px] font-semibold text-slate-600">
                已解锁英雄 {codex.unlockedUnitIds.length}/{UNIT_LIST.length} · 已击败野怪{' '}
                {defeatedMonsterCount}/{MONSTER_BESTIARY.length} · 已合成插件{' '}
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

        {/* 5 Focused Tabs */}
        <div className="px-5 py-2.5 border-b border-slate-200 flex flex-wrap gap-2 bg-white">
          {(
            [
              ['units', `智能体英雄 (${UNIT_LIST.length})`],
              ['monsters', `野怪图鉴 (${MONSTER_BESTIARY.length})`],
              ['items', `插件合成表 (${ALL_ITEMS.length})`],
              ['glossary', `专业术语表 (${GLOSSARY_ENTRIES.length})`],
              ['chapters', `全书 16 章脉络 (${CHAPTER_INDEX.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                tab === key
                  ? key === 'glossary'
                    ? 'bg-sky-100 text-sky-900 border border-sky-400'
                    : key === 'monsters'
                      ? 'bg-rose-100 text-rose-900 border border-rose-400'
                      : 'bg-amber-100 text-amber-900 border border-amber-400'
                  : 'bg-slate-100 text-slate-600 hover:text-slate-900 border border-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Monster Bestiary Sticky Filter Bar */}
        {tab === 'monsters' && (
          <div className="px-5 py-2.5 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', `全部野怪 (${MONSTER_BESTIARY.length})`],
                  ['mob', `故障小怪 (${MONSTER_BESTIARY.filter((m) => m.category === 'mob').length})`],
                  ['boss', `生产 Boss (${MONSTER_BESTIARY.filter((m) => m.category === 'boss').length})`],
                ] as const
              ).map(([cat, label]) => (
                <button
                  key={cat}
                  onClick={() => setMonsterCategory(cat)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition ${
                    monsterCategory === cat
                      ? cat === 'boss'
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-slate-800 text-white border-slate-800'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-400'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <span className="text-[11px] font-bold text-rose-700">
              游戏里的怪 = 现实 AI 项目的典型 Bug
            </span>
          </div>
        )}

        {/* Glossary Sticky Search & Category Filter Bar */}
        {tab === 'glossary' && (
          <div className="px-5 py-3 border-b border-slate-200 bg-white space-y-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={glossaryQuery}
                onChange={(e) => setGlossaryQuery(e.target.value)}
                placeholder="搜索中文或英文术语，例如 ReAct、RAG、GSSC、MCP、幻觉、GRPO..."
                className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-300 focus:border-sky-500 focus:outline-none text-xs text-slate-800 bg-slate-50/70"
              />
              {glossaryQuery && (
                <button
                  onClick={() => setGlossaryQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  title="清空搜索"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setGlossaryCategory('all')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition ${
                  glossaryCategory === 'all'
                    ? 'bg-slate-800 text-white border-slate-800'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-400'
                }`}
              >
                全部 ({GLOSSARY_ENTRIES.length})
              </button>
              {(Object.keys(GLOSSARY_CATEGORY_META) as GlossaryCategory[]).map((cat) => {
                const meta = GLOSSARY_CATEGORY_META[cat];
                const active = glossaryCategory === cat;
                return (
                  <button
                    key={cat}
                    onClick={() => setGlossaryCategory(cat)}
                    style={
                      active
                        ? { backgroundColor: meta.color, borderColor: meta.color, color: '#ffffff' }
                        : {
                            backgroundColor: hexToRgba(meta.color, 0.08),
                            borderColor: hexToRgba(meta.color, 0.35),
                            color: meta.color,
                          }
                    }
                    className="px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition"
                  >
                    {meta.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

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
                      onError={(e) => retryImageElement(e.currentTarget)}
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
                    <div className="flex flex-wrap gap-1 mb-1.5">
                      {u.traits.map((tid) => {
                        const tr = TRAITS[tid];
                        return (
                          <span
                            key={tid}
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
                    <p className="text-xs text-slate-700 mb-2 leading-relaxed">{u.plainExplain}</p>
                    <pre className="text-[10px] bg-slate-900 rounded-lg p-2 text-cyan-200 overflow-x-auto">
                      {u.pythonSnippet}
                    </pre>
                  </div>
                </div>
              );
            })}

          {tab === 'monsters' &&
            filteredMonsters.map((m) => {
              const defeated = m.appearWaves.some((w) => codex.clearedWaves.includes(w));
              const isBoss = m.category === 'boss';
              return (
                <div
                  key={m.id}
                  className={`rounded-2xl border p-3.5 flex gap-3.5 shadow-sm ${
                    isBoss
                      ? 'bg-gradient-to-br from-white via-rose-50/40 to-amber-50/50 border-rose-300'
                      : 'bg-white border-amber-200/90'
                  }`}
                >
                  <div
                    className={`w-16 h-16 rounded-xl border-2 flex items-center justify-center shrink-0 overflow-hidden ${
                      isBoss
                        ? 'border-rose-400 bg-gradient-to-b from-rose-50 to-amber-50'
                        : 'border-amber-300 bg-gradient-to-b from-amber-50 to-rose-50/50'
                    }`}
                  >
                    <img
                      src={getEnemySpriteUrlByKey(m.spriteKey)}
                      alt={m.name}
                      onError={(e) => retryImageElement(e.currentTarget)}
                      className="w-16 h-16 object-contain"
                    />
                  </div>
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-black text-slate-900">{m.name}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                            isBoss
                              ? 'bg-rose-600 text-white'
                              : 'bg-amber-100 text-amber-900 border border-amber-300'
                          }`}
                        >
                          {isBoss ? '生产 BOSS' : '故障小怪'}
                        </span>
                        <span className="px-1.5 py-0.5 rounded-full bg-amber-50 border border-amber-300 text-amber-900 text-[10px] font-extrabold">
                          现实 Bug · {m.bugTag}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded shrink-0 ${
                          defeated
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {defeated ? '已击败' : m.signatureLabel}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-slate-500 font-semibold">
                      <span className="font-mono">{m.enTag}</span>
                      <span>·</span>
                      <span>代表波次：{m.signatureLabel}</span>
                      {m.aliases.length > 0 && (
                        <>
                          <span>·</span>
                          <span>同类变体：{m.aliases.join(' / ')}</span>
                        </>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] leading-relaxed">
                      <div className="rounded-lg bg-rose-50/80 border border-rose-200/80 px-2.5 py-1.5 text-rose-950">
                        <span className="font-extrabold text-rose-800">游戏招式：</span>
                        {m.inGameMechanic}
                      </div>
                      <div className="rounded-lg bg-amber-50/85 border border-amber-200/85 px-2.5 py-1.5 text-amber-950">
                        <span className="font-extrabold text-amber-800">现实 AI Bug：</span>
                        {m.realWorldBug}
                      </div>
                    </div>

                    <div className="rounded-lg bg-emerald-50/80 border border-emerald-200/90 px-2.5 py-1.5 text-[11px] text-emerald-950 space-y-1.5">
                      <div>
                        <span className="font-extrabold text-emerald-800">工程破局：</span>
                        {m.counterStrategy}
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="text-[10px] font-extrabold text-emerald-700">推荐克制：</span>
                        {m.counterUnitIds.map((uid) => {
                          const u = UNITS[uid];
                          if (!u) return null;
                          return (
                            <span
                              key={uid}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white border border-emerald-200 text-[10px] font-bold text-emerald-900"
                            >
                              <img
                                src={getUnitSpriteUrl(u.id, 'player')}
                                alt={u.name}
                                onError={(e) => retryImageElement(e.currentTarget)}
                                className="w-4 h-4 object-contain"
                              />
                              {u.name}
                            </span>
                          );
                        })}
                      </div>
                    </div>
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
                  <div className="mt-2 flex flex-wrap items-center gap-1">
                    <span className="text-[10px] font-extrabold text-emerald-700">
                      推荐穿戴（{item.bestForRole}）：
                    </span>
                    {item.recommendedUnitIds.map((uid) => {
                      const u = UNITS[uid];
                      if (!u) return null;
                      return (
                        <span
                          key={uid}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-900"
                        >
                          <img
                            src={getUnitSpriteUrl(u.id, 'player')}
                            alt={u.name}
                            onError={(e) => retryImageElement(e.currentTarget)}
                            className="w-4 h-4 object-contain"
                          />
                          {u.name}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
            ))}

          {tab === 'glossary' &&
            (filteredGlossary.length === 0 ? (
              <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-xs text-slate-500">
                没有找到包含“{glossaryQuery}”的术语，试试搜索英文缩写（如 RAG、MCP、CoT、GRPO）或切换分类。
              </div>
            ) : (
              filteredGlossary.map((entry) => {
                const catMeta = GLOSSARY_CATEGORY_META[entry.category];
                return (
                  <div
                    key={entry.id}
                    className="rounded-2xl bg-white border border-slate-200/90 p-3.5 shadow-sm space-y-1.5"
                    style={{ borderLeftWidth: 4, borderLeftColor: catMeta.color }}
                  >
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div>
                        <span className="text-sm font-black text-slate-900">{entry.term}</span>
                        <span className="ml-2 text-xs font-mono font-semibold text-slate-500">
                          {entry.enTerm}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          style={{
                            backgroundColor: hexToRgba(catMeta.color, 0.12),
                            color: catMeta.color,
                          }}
                          className="px-2 py-0.5 rounded-full text-[10px] font-extrabold"
                        >
                          {catMeta.label}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                          {entry.chapter}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-800 leading-relaxed">{entry.plainExplain}</p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 text-[11px]">
                      <div className="rounded-lg bg-amber-50/75 border border-amber-200/80 px-2.5 py-1.5 text-amber-950">
                        <span className="font-extrabold text-amber-800">游戏映射：</span>
                        {entry.inGame}
                      </div>
                      <div className="rounded-lg bg-sky-50/75 border border-sky-200/80 px-2.5 py-1.5 text-sky-950">
                        <span className="font-extrabold text-sky-800">工程实战：</span>
                        {entry.engineeringTip}
                      </div>
                    </div>
                  </div>
                );
              })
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
