import React, { useState } from 'react';
import { ArrowRight, BookOpen, RotateCcw, Trophy, XCircle } from 'lucide-react';
import { getUnitSpriteUrl } from '../data/sprites';
import {
  CombatMetrics,
  CombatRecording,
  WaveDefinition,
} from '../types/game';

interface RoundReviewModalProps {
  waveDef: WaveDefinition;
  recording: CombatRecording;
  previousMetrics: CombatMetrics | null;
  onDebugRetry: () => void;
  onContinue: () => void;
}

export const RoundReviewModal: React.FC<RoundReviewModalProps> = ({
  waveDef,
  recording,
  previousMetrics,
  onDebugRetry,
  onContinue,
}) => {
  const [showStudy, setShowStudy] = useState(false);
  const m = recording.metrics;
  const won = m.winner === 'player';
  const mvp = m.damageByUnit[0] ?? null;

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        className={`w-full max-w-md rounded-2xl bg-[#0b1326]/98 border-2 shadow-2xl p-5 space-y-4 ${
          won ? 'border-amber-400/70 shadow-amber-500/20' : 'border-rose-500/70 shadow-rose-500/20'
        }`}
      >
        {/* Crisp Arcade Victory / Defeat Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center border ${
                won
                  ? 'bg-amber-400/20 border-amber-300/60'
                  : 'bg-rose-500/20 border-rose-400/60'
              }`}
            >
              {won ? (
                <Trophy className="w-7 h-7 text-amber-300" />
              ) : (
                <XCircle className="w-7 h-7 text-rose-400" />
              )}
            </div>
            <div>
              <div className="text-[11px] font-mono text-cyan-300">
                第 {waveDef.wave}/8 关 · {waveDef.title}
              </div>
              <h2 className={`text-2xl font-black tracking-tight ${won ? 'text-amber-200' : 'text-rose-200'}`}>
                {won ? '战斗胜利！' : '惜败，换阵再战！'}
              </h2>
            </div>
          </div>

          {mvp && (
            <div className="flex flex-col items-center bg-slate-900/90 border border-slate-700/80 rounded-xl px-2.5 py-1.5">
              <img
                src={getUnitSpriteUrl(mvp.defId, 'player')}
                alt={mvp.name}
                className="w-10 h-10 object-contain"
              />
              <span className="text-[9px] font-bold text-amber-300">MVP {mvp.damage}</span>
            </div>
          )}
        </div>

        {/* 3 Compact Battle Telemetry Pills */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-slate-900/90 border border-slate-800 py-2 px-1.5">
            <div className="text-[10px] text-slate-400">战斗耗时</div>
            <div className="text-sm font-mono font-bold text-slate-100">
              {m.durationSec}s
              {previousMetrics && (
                <span className="text-[9px] text-cyan-300 ml-1">({previousMetrics.durationSec}s)</span>
              )}
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/90 border border-slate-800 py-2 px-1.5">
            <div className="text-[10px] text-slate-400">幻觉偏斜</div>
            <div className="text-sm font-mono font-bold text-fuchsia-300">
              {Math.round(m.hallucinationRate * 100)}%
              {previousMetrics && (
                <span className="text-[9px] text-emerald-300 ml-1">
                  ({Math.round(previousMetrics.hallucinationRate * 100)}%)
                </span>
              )}
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/90 border border-slate-800 py-2 px-1.5">
            <div className="text-[10px] text-slate-400">上下文峰值</div>
            <div
              className={`text-sm font-mono font-bold ${
                m.peakContextLoad >= 85
                  ? 'text-rose-300'
                  : m.peakContextLoad >= 70
                    ? 'text-amber-300'
                    : 'text-emerald-300'
              }`}
            >
              {m.peakContextLoad}%
            </div>
          </div>
        </div>

        {/* Single Crisp Hello-Agents Takeaway Line */}
        <div className="rounded-xl bg-cyan-950/35 border border-cyan-500/30 px-3 py-2 text-xs text-cyan-100 leading-relaxed">
          <span className="font-bold text-cyan-300">{waveDef.chapter}：</span>
          {waveDef.reviewSummary}
        </div>

        {/* Primary Action Buttons */}
        <div className="flex items-center gap-2.5 pt-1">
          <button
            onClick={onDebugRetry}
            className="flex-1 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-amber-400/45 text-amber-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {won ? '换阵再测' : '免费调阵重打'}
          </button>

          <button
            onClick={onContinue}
            className="flex-1 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 shadow-lg shadow-amber-500/25 cursor-pointer"
          >
            {won
              ? waveDef.wave >= 8
                ? '查看通关荣誉'
                : `第 ${waveDef.wave + 1} 关`
              : `扣 ${18 + waveDef.wave * 2} 血继续`}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Optional Collapsible Python Code Drawer (Zero clutter unless clicked!) */}
        <div>
          <button
            onClick={() => setShowStudy((s) => !s)}
            className="w-full py-1.5 text-[11px] text-slate-400 hover:text-cyan-300 flex items-center justify-center gap-1 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            {showStudy ? '收起本关源码' : '好奇原理？点此看 5 行对应 Python 源码'}
          </button>
          {showStudy && (
            <pre className="mt-1.5 p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-[10px] font-mono text-cyan-100 overflow-x-auto leading-relaxed">
              {waveDef.pythonConceptCode}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
};
