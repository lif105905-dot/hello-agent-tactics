import React from 'react';
import { MessageSquareCode, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { PromptCommandEvent, PromptCommandOption } from '../types/game';

interface PromptCardModalProps {
  event: PromptCommandEvent;
  onSelect: (opt: PromptCommandOption) => void;
  onCancel: () => void;
}

const CARD_ACCENTS = [
  {
    ring: 'border-sky-300 hover:border-sky-500',
    badge: 'bg-sky-100 text-sky-800 border-sky-200',
    iconBg: 'from-sky-400 to-cyan-500',
    Icon: Zap,
  },
  {
    ring: 'border-amber-300 hover:border-amber-500',
    badge: 'bg-amber-100 text-amber-900 border-amber-200',
    iconBg: 'from-amber-400 to-orange-500',
    Icon: Sparkles,
  },
  {
    ring: 'border-emerald-300 hover:border-emerald-500',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    iconBg: 'from-emerald-400 to-teal-500',
    Icon: ShieldCheck,
  },
] as const;

export const PromptCardModal: React.FC<PromptCardModalProps> = ({
  event,
  onSelect,
  onCancel,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl rounded-3xl bg-gradient-to-b from-[#fffdf7] to-[#f4f7fc] border-2 border-amber-300 shadow-[0_24px_70px_rgba(15,23,42,0.35)] p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-sky-500/25 shrink-0">
              <MessageSquareCode className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wide text-sky-600">
                第 {event.wave} 关 · 战前提示词试炼（3 选 1）
              </div>
              <h2 className="text-lg sm:text-xl font-black text-slate-900">
                {event.scenarioTitle}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">{event.scenarioContext}</p>
            </div>
          </div>
          <button
            onClick={onCancel}
            className="px-2.5 py-1 rounded-xl bg-slate-200/80 hover:bg-slate-300/80 text-slate-700 text-xs font-bold cursor-pointer shrink-0"
          >
            返回调阵
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {event.options.map((opt, idx) => {
            const accent = CARD_ACCENTS[idx % CARD_ACCENTS.length];
            const Icon = accent.Icon;
            return (
              <button
                key={opt.id}
                onClick={() => onSelect(opt)}
                className={`group rounded-2xl border-2 ${accent.ring} bg-white hover:bg-amber-50/40 p-4 text-left flex flex-col justify-between gap-3 shadow-sm hover:shadow-xl transition-all hover:-translate-y-1 cursor-pointer`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`w-10 h-10 rounded-xl bg-gradient-to-br ${accent.iconBg} text-white flex items-center justify-center shadow-md`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${accent.badge}`}
                    >
                      {opt.sourceRef}
                    </span>
                  </div>

                  <div className="text-sm font-black text-slate-900 leading-snug">
                    {opt.label}
                  </div>

                  <div className="rounded-xl bg-slate-50 border border-slate-200/90 px-2.5 py-2 text-[11px] text-slate-700 leading-relaxed">
                    “{opt.promptText}”
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-indigo-700">
                    选此指令开战
                  </span>
                  <span className="text-[10px] text-slate-400 group-hover:text-amber-600 font-semibold">
                    战后可免费换卡重测 →
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
