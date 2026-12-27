import React, { useState } from 'react';
import { Compass, Cpu, Sparkles } from 'lucide-react';
import { AUGMENTS } from '../data/augments';
import { BLUEPRINTS } from '../data/blueprints';
import { TRAITS } from '../data/traits';
import { ActiveTraitStatus } from '../engine/synergy';
import { ArchitectureBusLink } from '../types/game';

interface TraitSidebarProps {
  activeTraits: ActiveTraitStatus[];
  busLinks: ArchitectureBusLink[];
  augments: string[];
  activeBlueprintId: string | null;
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
  busLinks,
  augments,
  activeBlueprintId,
  onSelectBlueprint,
}) => {
  const [bpOpen, setBpOpen] = useState(false);

  const busCounts = busLinks.reduce<Record<string, number>>((acc, l) => {
    acc[l.type] = (acc[l.type] ?? 0) + 1;
    return acc;
  }, {});

  const visibleTraits = activeTraits.filter((t) => t.count > 0);
  const originTraits = visibleTraits.filter((t) => TRAITS[t.id].category === 'origin');
  const roleTraits = visibleTraits.filter((t) => TRAITS[t.id].category === 'role');

  const renderTraitPill = (st: ActiveTraitStatus) => {
    const def = TRAITS[st.id];
    const isPrism = st.activeTierIndex >= 1;
    const isActive = st.activeTierIndex >= 0;
    const tierText = def.tiers.map((t) => t.count).join('/');
    const tooltip = `${def.name} · ${def.category === 'role' ? '职能职业' : '架构流派'} (${def.chapter})\n${def.tiers
      .map((t, i) => `${i === st.activeTierIndex ? '▶ ' : ''}[${t.count}] ${t.summary}`)
      .join('\n')}\n原理：${def.plainExplain}`;

    return (
      <div
        key={st.id}
        title={tooltip}
        className={`flex items-center justify-between gap-1.5 px-2 py-1 rounded-xl border backdrop-blur-md transition cursor-help min-w-[132px] lg:min-w-0 shadow-sm ${
          isPrism
            ? 'bg-gradient-to-r from-amber-100 via-yellow-50 to-orange-50 border-amber-500 shadow-amber-400/35'
            : isActive
              ? def.category === 'role'
                ? 'bg-gradient-to-r from-sky-50 to-white border-sky-400 shadow-sky-300/20'
                : 'bg-gradient-to-r from-amber-50 to-white border-amber-400 shadow-amber-300/25'
              : 'bg-white/78 border-slate-200 opacity-85'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`w-5 h-5 rounded-md flex items-center justify-center text-xs shrink-0 ${
              isPrism ? 'bg-amber-400/30' : isActive ? 'bg-amber-100' : 'bg-slate-100'
            }`}
          >
            {def.icon}
          </span>
          <span className={`text-[11px] font-extrabold truncate ${isActive ? 'text-slate-900' : 'text-slate-600'}`}>
            {def.name}
          </span>
        </div>
        <span
          className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md shrink-0 ${
            isPrism
              ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white font-black'
              : isActive
                ? def.category === 'role'
                  ? 'bg-sky-500 text-white font-extrabold'
                  : 'bg-amber-400 text-white font-extrabold'
                : 'bg-slate-100 text-slate-500 font-semibold'
          }`}
        >
          {st.count}/{tierText}
        </span>
      </div>
    );
  };

  return (
    <aside className="w-full lg:w-[172px] shrink-0 flex flex-row lg:flex-col gap-2 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
      {visibleTraits.length === 0 ? (
        <div className="px-2.5 py-2 rounded-xl bg-white/80 border border-amber-200 text-[11px] text-slate-500 shadow-sm shrink-0">
          上阵棋子激活流派与职能羁绊
        </div>
      ) : (
        <>
          {originTraits.length > 0 && (
            <div className="flex lg:flex-col gap-1 shrink-0">
              <div className="hidden lg:block text-[9px] font-black uppercase tracking-wider text-amber-800/75 px-1">
                架构流派 (Origin)
              </div>
              {originTraits.map(renderTraitPill)}
            </div>
          )}

          {roleTraits.length > 0 && (
            <div className="flex lg:flex-col gap-1 shrink-0">
              <div className="hidden lg:block text-[9px] font-black uppercase tracking-wider text-sky-800/75 px-1">
                智能体职能 (Class)
              </div>
              {roleTraits.map(renderTraitPill)}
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
