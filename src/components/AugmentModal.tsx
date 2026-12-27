import React from 'react';
import { Sparkles } from 'lucide-react';
import { AugmentDefinition } from '../types/game';

interface AugmentModalProps {
  wave: number;
  options: AugmentDefinition[];
  onSelect: (augId: string) => void;
}

const TIER_STYLE: Record<AugmentDefinition['tier'], string> = {
  silver: 'border-slate-300 hover:border-sky-400',
  gold: 'border-amber-300 hover:border-amber-500',
  prism: 'border-fuchsia-300 hover:border-violet-500',
};

export const AugmentModal: React.FC<AugmentModalProps> = ({ wave, options, onSelect }) => {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-4xl rounded-3xl bg-gradient-to-b from-[#fffdf8] to-[#f4f7fc] border-2 border-amber-300 shadow-2xl p-5 sm:p-6">
        <div className="flex items-center gap-2 text-amber-600 text-xs font-extrabold mb-1">
          <Sparkles className="w-4 h-4" />
          第 {wave} 关海克斯强化 · 3 选 1
        </div>
        <h2 className="text-xl font-black text-slate-900 mb-4">选择一项架构海克斯强化你的智能体军团</h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {options.map((aug) => (
            <button
              key={aug.id}
              onClick={() => onSelect(aug.id)}
              className={`text-left rounded-2xl bg-white hover:bg-amber-50/40 border-2 p-4 flex flex-col justify-between transition hover:-translate-y-0.5 shadow-sm hover:shadow-lg cursor-pointer ${TIER_STYLE[aug.tier]}`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-2xl">{aug.icon}</span>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-sky-700">
                    {aug.chapter}
                  </span>
                </div>
                <div className="text-base font-black text-slate-900 mb-2">{aug.name}</div>
                <div className="text-xs text-amber-800 font-bold leading-relaxed mb-3">{aug.summary}</div>
              </div>
              <div className="pt-2.5 border-t border-slate-100 text-[11px] text-slate-600 leading-relaxed">
                原理：{aug.plainExplain}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
