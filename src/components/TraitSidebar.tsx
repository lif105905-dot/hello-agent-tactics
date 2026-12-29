import React, { useMemo, useState } from 'react';
import { Compass, Cpu, Sparkles } from 'lucide-react';
import { AUGMENTS } from '../data/augments';
import { BLUEPRINTS } from '../data/blueprints';
import { hexToRgba, TRAITS } from '../data/traits';
import { UNIT_LIST } from '../data/units';
import { ActiveTraitStatus } from '../engine/synergy';
import { ArchitectureBusLink, TraitId } from '../types/game';

interface TraitSidebarProps {
  activeTraits: ActiveTraitStatus[];
  deployedUnitDefIds: string[];
  busLinks: ArchitectureBusLink[];
  augments: string[];
  activeBlueprintId: string | null;
  highlightedTraitId: TraitId | null;
  onHighlightTrait: (id: TraitId | null) => void;
  onSelectBlueprint: (id: string | null) => void;
}

const BUS_META: Record<
  ArchitectureBusLink['type'],
  { label: string; badge: string; tip: string }
> = {
  tool_bus: {
    label: '工具总线',
    badge: 'bg-cyan-50 border-cyan-300 text-cyan-800',
    tip: '相邻激活：100% 穿透幻觉盾 +15% 破甲（编排中枢放大）',
  },
  gssc_pipe: {
    label: 'GSSC 管道',
    badge: 'bg-amber-50 border-amber-300 text-amber-800',
    tip: '相邻激活：噪音减半 +18% 攻速（编排中枢放大）',
  },
  reflect_arc: {
    label: '反思弧',
    badge: 'bg-emerald-50 border-emerald-300 text-emerald-800',
    tip: '相邻激活：幻觉偏斜当场弹反 155% 真伤暴击',
  },
  a2a_mesh: {
    label: 'A2A 护网',
    badge: 'bg-violet-50 border-violet-300 text-violet-800',
    tip: '相邻激活：共享护盾减伤 + 100% 免疫提示注入',
  },
};

export const TraitSidebar: React.FC<TraitSidebarProps> = ({
  activeTraits,
  deployedUnitDefIds,
  busLinks,
  augments,
  activeBlueprintId,
  highlightedTraitId,
  onHighlightTrait,
  onSelectBlueprint,
}) => {
  const [bpOpen, setBpOpen] = useState(false);
  const [inactiveExpanded, setInactiveExpanded] = useState(false);
  const [pinnedTraitId, setPinnedTraitId] = useState<TraitId | null>(null);

  const deployedSet = useMemo(() => new Set(deployedUnitDefIds), [deployedUnitDefIds]);

  const membersByTrait = useMemo(() => {
    const map = new Map<TraitId, { id: string; name: string }[]>();
    for (const u of UNIT_LIST) {
      for (const t of u.traits) {
        const list = map.get(t) ?? [];
        list.push({ id: u.id, name: u.name });
        map.set(t, list);
      }
    }
    return map;
  }, []);

  const busCounts = busLinks.reduce<Record<string, number>>((acc, l) => {
    acc[l.type] = (acc[l.type] ?? 0) + 1;
    return acc;
  }, {});

  const visibleTraits = activeTraits.filter((t) => t.count > 0);
  const litTraits = visibleTraits.filter((t) => t.activeTierIndex >= 0);
  const partialTraits = visibleTraits.filter((t) => t.activeTierIndex < 0);

  const buildTooltip = (st: ActiveTraitStatus) => {
    const def = TRAITS[st.id];
    const members = membersByTrait.get(st.id) ?? [];
    const rosterLine = members
      .map((m) => `${deployedSet.has(m.id) ? '✓' : '○'}${m.name}`)
      .join(' · ');
    return `${def.name} · ${def.category === 'role' ? '职能' : '流派'} (${def.chapter})\n${def.tiers
      .map((t, i) => `${i === st.activeTierIndex ? '▶ ' : ''}[${t.count}] ${t.summary}`)
      .join('\n')}\n成员：${rosterLine}\n原理：${def.plainExplain}\n提示：悬停或点击高亮场上与商店同羁绊英雄`;
  };

  const handleTogglePin = (id: TraitId) => {
    if (pinnedTraitId === id) {
      setPinnedTraitId(null);
      onHighlightTrait(null);
    } else {
      setPinnedTraitId(id);
      onHighlightTrait(id);
    }
  };

  const renderTraitPill = (st: ActiveTraitStatus) => {
    const def = TRAITS[st.id];
    const isPrism = st.activeTierIndex >= 1;
    const isActive = st.activeTierIndex >= 0;
    const isHighlighted = highlightedTraitId === st.id;
    const isDimmed = Boolean(highlightedTraitId && highlightedTraitId !== st.id);
    const tierText = def.tiers.map((t) => t.count).join('/');
    const isOrigin = def.category === 'origin';

    return (
      <div
        key={st.id}
        title={buildTooltip(st)}
        onMouseEnter={() => {
          if (!pinnedTraitId) onHighlightTrait(st.id);
        }}
        onMouseLeave={() => {
          if (!pinnedTraitId) onHighlightTrait(null);
        }}
        onClick={() => handleTogglePin(st.id)}
        style={{
          borderColor: isHighlighted
            ? def.color
            : isActive
              ? hexToRgba(def.color, isPrism ? 0.95 : 0.65)
              : hexToRgba(def.color, 0.28),
          background: isHighlighted
            ? `linear-gradient(90deg, ${hexToRgba(def.color, 0.24)}, ${hexToRgba(def.color, 0.08)})`
            : isActive
              ? `linear-gradient(90deg, ${hexToRgba(def.color, isPrism ? 0.2 : 0.13)}, #ffffff)`
              : `linear-gradient(90deg, ${hexToRgba(def.color, 0.05)}, rgba(255,255,255,0.88))`,
          boxShadow: isHighlighted
            ? `0 0 0 2px ${hexToRgba(def.color, 0.35)}, 0 4px 12px ${hexToRgba(def.color, 0.22)}`
            : isPrism
              ? `0 3px 10px ${hexToRgba(def.color, 0.24)}`
              : undefined,
        }}
        className={`relative overflow-hidden flex items-center justify-between gap-1.5 pl-2.5 pr-2 py-1.5 rounded-xl border backdrop-blur-md transition cursor-pointer min-w-[140px] lg:min-w-0 shadow-sm ${
          isDimmed ? 'opacity-50' : ''
        }`}
      >
        <span
          className="absolute left-0 top-0 bottom-0 w-1.5"
          style={{ backgroundColor: def.color, opacity: isActive || isHighlighted ? 1 : 0.45 }}
        />
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className="w-5 h-5 rounded-md flex items-center justify-center text-xs shrink-0"
            style={{
              backgroundColor: hexToRgba(def.color, isActive ? 0.22 : 0.12),
            }}
          >
            {def.icon}
          </span>
          <div className="min-w-0">
            <div className={`text-[11px] font-extrabold truncate leading-tight ${isActive || isHighlighted ? 'text-slate-900' : 'text-slate-600'}`}>
              {def.name}
            </div>
            <div className="text-[8px] font-bold text-slate-400 leading-tight">
              {isOrigin ? '架构流派' : '智能体职能'}
            </div>
          </div>
        </div>
        <span
          className="text-[10px] font-mono px-1.5 py-0.5 rounded-md shrink-0 font-extrabold"
          style={
            isActive
              ? { backgroundColor: def.color, color: '#ffffff' }
              : { backgroundColor: hexToRgba(def.color, 0.12), color: def.color }
          }
        >
          {st.count}/{tierText}
        </span>
      </div>
    );
  };

  return (
    <aside className="w-full lg:w-[176px] shrink-0 flex flex-row lg:flex-col gap-2 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
      {visibleTraits.length === 0 ? (
        <div className="px-2.5 py-2 rounded-xl bg-white/80 border border-amber-200 text-[11px] text-slate-500 shadow-sm shrink-0">
          上阵棋子激活流派与职能羁绊
        </div>
      ) : (
        <>
          {/* Active Traits pinned prominently at the top */}
          {litTraits.length > 0 && (
            <div className="flex lg:flex-col gap-1 shrink-0">
              <div className="hidden lg:flex items-center justify-between text-[9px] font-black uppercase tracking-wider text-amber-800/80 px-1">
                <span>已激活羁绊</span>
                <span className="font-mono text-amber-700">{litTraits.length}</span>
              </div>
              {litTraits.map(renderTraitPill)}
            </div>
          )}

          {/* Unactivated 1/2 partial traits collapsed into clean compact chips to avoid clutter */}
          {partialTraits.length > 0 && (
            <div className="flex lg:flex-col gap-1 shrink-0">
              <button
                onClick={() => setInactiveExpanded((e) => !e)}
                className="hidden lg:flex items-center justify-between text-[9px] font-bold text-slate-500 hover:text-slate-800 px-1 cursor-pointer"
                title="展开或收起未凑齐的羁绊详情"
              >
                <span>差 1 人凑齐 ({partialTraits.length})</span>
                <span>{inactiveExpanded ? '收起 ▲' : '展开 ▼'}</span>
              </button>

              {inactiveExpanded ? (
                partialTraits.map(renderTraitPill)
              ) : (
                <div className="flex flex-row lg:flex-wrap gap-1">
                  {partialTraits.map((st) => {
                    const def = TRAITS[st.id];
                    const isHighlighted = highlightedTraitId === st.id;
                    const firstTier = def.tiers[0]?.count ?? 2;
                    return (
                      <button
                        key={st.id}
                        title={buildTooltip(st)}
                        onMouseEnter={() => {
                          if (!pinnedTraitId) onHighlightTrait(st.id);
                        }}
                        onMouseLeave={() => {
                          if (!pinnedTraitId) onHighlightTrait(null);
                        }}
                        onClick={() => handleTogglePin(st.id)}
                        style={{
                          borderColor: isHighlighted ? def.color : hexToRgba(def.color, 0.35),
                          backgroundColor: isHighlighted ? hexToRgba(def.color, 0.2) : 'rgba(255,255,255,0.82)',
                          color: isHighlighted ? '#0f172a' : '#475569',
                        }}
                        className="px-1.5 py-1 rounded-lg border text-[10px] font-bold flex items-center gap-1 transition cursor-pointer shadow-xs shrink-0"
                      >
                        <span className="text-xs leading-none">{def.icon}</span>
                        <span className="truncate max-w-[54px]">{def.name.slice(0, 4)}</span>
                        <span className="font-mono text-[9px] font-extrabold" style={{ color: def.color }}>
                          {st.count}/{firstTier}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Live Adjacent Architecture Bus Pills */}
      {busLinks.length > 0 && (
        <div className="flex lg:flex-col gap-1 shrink-0">
          <div className="hidden lg:block text-[9px] font-black uppercase tracking-wider text-slate-500 px-1">
            相邻能量总线
          </div>
          {(Object.keys(busCounts) as ArchitectureBusLink['type'][]).map((type) => {
            const meta = BUS_META[type];
            return (
              <div
                key={type}
                title={meta.tip}
                className={`px-2 py-1 rounded-lg border text-[10px] font-bold flex items-center justify-between gap-1.5 cursor-help shadow-sm ${meta.badge}`}
              >
                <span className="flex items-center gap-1 truncate">
                  <Cpu className="w-3 h-3 shrink-0" />
                  {meta.label}
                </span>
                <span className="font-mono">×{busCounts[type]}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Compact Augment Icons */}
      {augments.length > 0 && (
        <div className="flex flex-wrap gap-1 shrink-0">
          {augments.map((id) => {
            const aug = AUGMENTS.find((a) => a.id === id);
            if (!aug) return null;
            return (
              <div
                key={id}
                title={`海克斯 · ${aug.name}\n${aug.summary}\n${aug.plainExplain}`}
                className="px-2 py-1 rounded-lg bg-violet-50 border border-violet-300 text-[10px] text-violet-800 font-bold flex items-center gap-1 cursor-help shadow-sm"
              >
                <Sparkles className="w-3 h-3 text-violet-500 shrink-0" />
                <span className="truncate max-w-[110px]">{aug.name}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Optional Blueprint Ghost-Guide Toggle */}
      <div className="relative shrink-0">
        <button
          onClick={() => setBpOpen((o) => !o)}
          className={`w-full px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-1.5 transition cursor-pointer shadow-sm ${
            activeBlueprintId
              ? 'bg-sky-50 border-sky-300 text-sky-800'
              : 'bg-white/85 border-slate-200 text-slate-600 hover:border-amber-300'
          }`}
        >
          <span className="flex items-center gap-1.5 truncate">
            <Compass className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            {activeBlueprintId
              ? BLUEPRINTS.find((b) => b.id === activeBlueprintId)?.name.slice(0, 6)
              : '阵容指引'}
          </span>
          <span className="text-[10px] opacity-70">{bpOpen ? '▲' : '▼'}</span>
        </button>

        {bpOpen && (
          <div className="mt-1.5 p-1.5 rounded-xl bg-white border border-amber-200 shadow-xl space-y-1 z-30">
            {BLUEPRINTS.map((bp) => {
              const active = bp.id === activeBlueprintId;
              return (
                <button
                  key={bp.id}
                  onClick={() => {
                    onSelectBlueprint(active ? null : bp.id);
                    setBpOpen(false);
                  }}
                  title={bp.keyBusTip}
                  className={`w-full text-left px-2 py-1.5 rounded-lg text-[11px] transition cursor-pointer ${
                    active
                      ? 'bg-amber-100 text-amber-900 font-extrabold'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {bp.name}
                </button>
              );
            })}
            {activeBlueprintId && (
              <button
                onClick={() => {
                  onSelectBlueprint(null);
                  setBpOpen(false);
                }}
                className="w-full text-center py-1 text-[10px] text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                关闭站位提示
              </button>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
