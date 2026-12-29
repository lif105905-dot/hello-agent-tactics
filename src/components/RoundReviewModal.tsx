import React, { useState } from 'react';
import { AlertTriangle, ArrowRight, BookOpen, MessageSquareCode, RotateCcw, Trophy, XCircle } from 'lucide-react';
import { getUnitSpriteUrl, retryImageElement } from '../data/sprites';
import { WAVES } from '../data/waves';
import { diagnoseCombatResult } from '../engine/diagnosis';
import { ActiveTraitStatus } from '../engine/synergy';
import {
  CombatMetrics,
  CombatRecording,
  PromptCommandOption,
  WaveDefinition,
} from '../types/game';

interface RoundReviewModalProps {
  waveDef: WaveDefinition;
  recording: CombatRecording;
  activeTraits: ActiveTraitStatus[];
  previousMetrics: CombatMetrics | null;
  activePromptCommand: PromptCommandOption | null;
  onDebugRetry: () => void;
  onContinue: () => void;
}

export const RoundReviewModal: React.FC<RoundReviewModalProps> = ({
  waveDef,
  recording,
  activeTraits,
  previousMetrics,
  activePromptCommand,
  onDebugRetry,
  onContinue,
}) => {
  const [showStudy, setShowStudy] = useState(false);
  const m = recording.metrics;
  const won = m.winner === 'player';
  const mvp = m.damageByUnit[0] ?? null;
  const defeatDmg = Math.min(30, 14 + Math.floor(waveDef.wave * 1.2));
  const diagnoses = diagnoseCombatResult(recording, waveDef, activeTraits, activePromptCommand);

  return (
    <div className="fixed inset-0 z-40 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        className={`w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl bg-gradient-to-b from-[#fffdf8] to-[#f4f7fc] border-2 shadow-2xl p-5 space-y-3 ${
          won ? 'border-amber-400 shadow-amber-500/20' : 'border-rose-400 shadow-rose-500/25'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center border ${
                won ? 'bg-amber-100 border-amber-300' : 'bg-rose-100 border-rose-300'
              }`}
            >
              {won ? (
                <Trophy className="w-7 h-7 text-amber-500" />
              ) : (
                <XCircle className="w-7 h-7 text-rose-500" />
              )}
            </div>
            <div>
              <div className="text-[11px] font-mono font-bold text-sky-600">
                第 {waveDef.wave}/{WAVES.length} 关 · {waveDef.title}
              </div>
              <h2 className={`text-2xl font-black tracking-tight ${won ? 'text-amber-900' : 'text-rose-800'}`}>
                {won ? '战斗胜利！' : '防线击穿，排查架构短板！'}
              </h2>
            </div>
          </div>

          {mvp && (
            <div className="flex flex-col items-center bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-1.5 shrink-0">
              <img
                src={getUnitSpriteUrl(mvp.defId, 'player')}
                alt={mvp.name}
                onError={(e) => retryImageElement(e.currentTarget)}
                className="w-10 h-10 object-contain"
              />
              <span className="text-[9px] font-extrabold text-amber-800">MVP {mvp.damage}</span>
            </div>
          )}
        </div>

        {/* 4 Compact Battle Telemetry Pills */}
        <div className="grid grid-cols-4 gap-1.5 text-center">
          <div className="rounded-xl bg-white border border-slate-200 py-1.5 px-1 shadow-sm">
            <div className="text-[10px] font-semibold text-slate-500">耗时</div>
            <div className="text-xs font-mono font-extrabold text-slate-800">
              {m.durationSec}s
              {previousMetrics && (
                <span className="text-[9px] text-sky-600 ml-0.5">({previousMetrics.durationSec})</span>
              )}
            </div>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 py-1.5 px-1 shadow-sm">
            <div className="text-[10px] font-semibold text-slate-500">幻觉偏斜</div>
            <div
              className={`text-xs font-mono font-extrabold ${
                m.hallucinationRate >= 0.25 ? 'text-rose-600' : 'text-purple-600'
              }`}
            >
              {Math.round(m.hallucinationRate * 100)}%
            </div>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 py-1.5 px-1 shadow-sm">
            <div className="text-[10px] font-semibold text-slate-500">上下文峰值</div>
            <div
              className={`text-xs font-mono font-extrabold ${
                m.peakContextLoad >= 85
                  ? 'text-rose-600'
                  : m.peakContextLoad >= 70
                    ? 'text-amber-600'
                    : 'text-emerald-600'
              }`}
            >
              {m.peakContextLoad}%
            </div>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 py-1.5 px-1 shadow-sm">
            <div className="text-[10px] font-semibold text-slate-500">
              {m.injectionsSucceeded + m.injectionsBlocked > 0 ? '注入中招' : '敌方回血'}
            </div>
            <div
              className={`text-xs font-mono font-extrabold ${
                m.injectionsSucceeded > 0 || m.enemyHealedTotal >= 400 ? 'text-rose-600' : 'text-emerald-600'
              }`}
            >
              {m.injectionsSucceeded + m.injectionsBlocked > 0
                ? `${m.injectionsSucceeded}次`
                : m.enemyHealedTotal}
            </div>
          </div>
        </div>

        {/* Failure-Driven Learning Diagnosis Card */}
        {!won && diagnoses.length > 0 && (
          <div className="rounded-2xl bg-rose-50/90 border-2 border-rose-300 p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-black text-rose-800">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              本局战败架构诊断（按此调阵即可翻盘）
            </div>
            {diagnoses.map((d) => (
              <div
                key={d.id}
                className="rounded-xl bg-white/95 border border-rose-200 px-2.5 py-2 text-[11px] space-y-1 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-rose-900">{d.title}</span>
                  <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 shrink-0">
                    {d.chapterRef}
                  </span>
                </div>
                <p className="text-slate-600 leading-snug">{d.cause}</p>
                <p className="text-emerald-800 font-bold leading-snug">对策：{d.fix}</p>
              </div>
            ))}
          </div>
        )}

        {/* Prompt Trial Causal Feedback (Only on the 4 Prompt Trial Waves) */}
        {activePromptCommand && (
          <div
            className={`rounded-xl border px-3 py-2 text-xs leading-relaxed ${
              activePromptCommand.isTrap
                ? 'bg-rose-50 border-rose-200 text-rose-900'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            <div className="font-extrabold flex items-center gap-1.5 mb-0.5">
              <MessageSquareCode className="w-3.5 h-3.5 shrink-0" />
              <span>
                本关提示词「{activePromptCommand.label}」 · {activePromptCommand.tacticalSummary}
              </span>
            </div>
            <p className="text-[11px] opacity-90">{activePromptCommand.postBattleLesson}</p>
          </div>
        )}

        {/* Crisp Hello-Agents Takeaway Line */}
        <div className="rounded-xl bg-sky-50 border border-sky-200 px-3 py-2 text-xs text-slate-800 leading-relaxed">
          <span className="font-extrabold text-sky-800">{waveDef.chapter}：</span>
          {waveDef.reviewSummary}
        </div>

        {/* Primary Action Buttons */}
        <div className="flex items-center gap-2.5 pt-1">
          <button
            onClick={onDebugRetry}
            className={`flex-1 px-3 py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-sm ${
              !won
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white shadow-orange-500/25'
                : 'bg-white hover:bg-amber-50 border border-amber-300 text-amber-900'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {activePromptCommand ? '换卡调阵重测' : won ? '换阵再测' : '免费调阵重打'}
          </button>

          <button
            onClick={onContinue}
            className={`flex-1 px-3 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
              won
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white font-black shadow-lg shadow-orange-500/25'
                : 'bg-white hover:bg-rose-50 border border-rose-300 text-rose-700'
            }`}
          >
            {won
              ? waveDef.wave >= WAVES.length
                ? '查看毕业荣誉'
                : `第 ${waveDef.wave + 1} 关`
              : `扣 ${defeatDmg} 血继续 (半金无掉落)`}
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </div>

        {/* Optional Collapsible Python Code Drawer */}
        <div>
          <button
            onClick={() => setShowStudy((s) => !s)}
            className="w-full py-1 text-[11px] font-semibold text-slate-500 hover:text-sky-700 flex items-center justify-center gap-1 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            {showStudy ? '收起本关源码' : '好奇原理？点此看对应 Python 源码'}
          </button>
          {showStudy && (
            <pre className="mt-1.5 p-2.5 rounded-xl bg-slate-900 text-[10px] font-mono text-cyan-200 overflow-x-auto leading-relaxed">
              {waveDef.pythonConceptCode}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
};
