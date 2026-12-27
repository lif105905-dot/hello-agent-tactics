import React from 'react';
import { Sparkles } from 'lucide-react';
import { AugmentDefinition } from '../types/game';

interface AugmentModalProps {
  wave: number;
  options: AugmentDefinition[];
  onSelect: (augId: string) => void;
}

const TIER_STYLE: Record<AugmentDefinition['tier'], string> = {
  silver: 'border-slate-500/70 hover:border-slate-300',
  gold: 'border-amber-500/70 hover:border-amber-300',
  prism: 'border-fuchsia-500/80 hover:border-cyan-300',
};

export const AugmentModal: React.FC<AugmentModalProps> = ({ wave, options, onSelect }) => {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-4xl rounded-2xl bg-[#0e172c] border border-amber-400/40 shadow-2xl p-5 sm:p-6">
        <div className="flex items-center gap-2 text-amber-300 text-xs font-mono mb-1">
          <Sparkles className="w-4 h-4" />
          第 {wave} 关海克斯强化 · 3 选 1
        </div>
        <h2 className="text-xl font-bold text-slate-100 mb-4">选择一项架构海克斯强化你的智能体军团</h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {options.map((aug) => (
            <button
              key={aug.id}
              onClick={() => onSelect(aug.id)}
              className={`text-left rounded-xl bg-slate-900/95 hover:bg-slate-800/95 border-2 p-4 flex flex-col justify-between transition cursor-pointer ${TIER_STYLE[aug.tier]}`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-2xl">{aug.icon}</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-cyan-300">
                    {aug.chapter}
                  </span>
                </div>
                <div className="text-base font-bold text-slate-100 mb-2">{aug.name}</div>
                <div className="text-xs text-amber-200 font-medium leading-relaxed mb-3">{aug.summary}</div>
              </div>
              <div className="pt-2.5 border-t border-slate-800 text-[11px] text-slate-400 leading-relaxed">
                原理：{aug.plainExplain}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
