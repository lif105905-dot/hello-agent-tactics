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
    badge: 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200',
    tip: '相邻激活：100% 穿透幻觉盾 +15% 破甲',
  },
  gssc_pipe: {
    label: 'GSSC 管道',
    badge: 'bg-amber-500/20 border-amber-400/50 text-amber-200',
    tip: '相邻激活：噪音减半 +18% 攻速',
  },
  reflect_arc: {
    label: '反思弧',
    badge: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200',
    tip: '相邻激活：幻觉偏斜当场弹反 150% 暴击',
  },
  a2a_mesh: {
    label: 'A2A 护网',
    badge: 'bg-violet-500/20 border-violet-400/50 text-violet-200',
    tip: '相邻激活：共享护盾 + 免疫提示注入',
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

  // Show active or partially active traits first, keep UI ultra-clean like TFT
  const visibleTraits = activeTraits.filter((t) => t.count > 0);

  return (
    <aside className="w-full lg:w-[168px] shrink-0 flex flex-row lg:flex-col gap-2 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
      {/* Compact TFT Trait Pills */}
      <div className="flex lg:flex-col gap-1.5 shrink-0">
        {visibleTraits.length === 0 ? (
          <div className="px-2.5 py-2 rounded-xl bg-slate-950/75 border border-slate-800/80 text-[11px] text-slate-400">
            上阵棋子激活羁绊
          </div>
        ) : (
          visibleTraits.map((st) => {
            const def = TRAITS[st.id];
            const isActive = st.activeTierIndex >= 0;
            const tierText = def.tiers.map((t) => t.count).join('/');
            const tooltip = `${def.name} (${def.chapter})\n${def.tiers
              .map((t) => `[${t.count}] ${t.summary}`)
              .join('\n')}\n原理：${def.plainExplain}`;

            return (
              <div
                key={st.id}
                title={tooltip}
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border backdrop-blur-md transition cursor-help min-w-[138px] lg:min-w-0 ${
                  isActive
                    ? 'bg-slate-900/92 border-amber-400/60 shadow-md shadow-amber-500/10'
                    : 'bg-slate-950/75 border-slate-800/90 opacity-85'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`w-6 h-6 rounded-lg flex items-center justify-center text-sm shrink-0 ${
                      isActive ? 'bg-amber-400/20' : 'bg-slate-800/80'
                    }`}
                  >
                    {def.icon}
                  </span>
                  <span
                    className="text-xs font-bold truncate"
                    style={{ color: isActive ? def.color : '#cbd5e1' }}
                  >
                    {def.name}
                  </span>
                </div>
                <span
                  className={`text-[11px] font-mono px-1.5 py-0.5 rounded-md shrink-0 ${
                    isActive
                      ? 'bg-amber-400/20 text-amber-200 font-bold'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {st.count}/{tierText}
                </span>
              </div>
            );
          })
        )}
      </div>

      {/* Live Adjacent Architecture Bus Pills */}
      {busLinks.length > 0 && (
        <div className="flex lg:flex-col gap-1 shrink-0">
          {(Object.keys(busCounts) as ArchitectureBusLink['type'][]).map((type) => {
            const meta = BUS_META[type];
            return (
              <div
                key={type}
                title={meta.tip}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center justify-between gap-1.5 cursor-help backdrop-blur-md ${meta.badge}`}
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
                className="px-2 py-1 rounded-lg bg-violet-500/20 border border-violet-400/45 text-[11px] text-violet-100 font-medium flex items-center gap-1 cursor-help"
              >
                <Sparkles className="w-3 h-3 text-violet-300 shrink-0" />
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
          className={`w-full px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-1.5 transition cursor-pointer ${
            activeBlueprintId
              ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
              : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-700'
          }`}
        >
          <span className="flex items-center gap-1.5 truncate">
            <Compass className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            {activeBlueprintId
              ? BLUEPRINTS.find((b) => b.id === activeBlueprintId)?.name.slice(0, 6)
              : '阵容指引'}
          </span>
          <span className="text-[10px] opacity-70">{bpOpen ? '▲' : '▼'}</span>
        </button>

        {bpOpen && (
          <div className="mt-1.5 p-1.5 rounded-xl bg-slate-950/95 border border-slate-700 shadow-2xl space-y-1 z-30">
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
                      ? 'bg-amber-500/25 text-amber-200 font-bold'
                      : 'text-slate-300 hover:bg-slate-800'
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
                className="w-full text-center py-1 text-[10px] text-slate-400 hover:text-slate-200 cursor-pointer"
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
