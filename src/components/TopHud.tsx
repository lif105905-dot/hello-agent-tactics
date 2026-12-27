import React from 'react';
import {
  BookOpen,
  Coins,
  FastForward,
  Heart,
  Home,
  Pause,
  Play,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { WAVES } from '../data/waves';
import { computeInterest } from '../engine/shop';
import { GameMode, GamePhase } from '../types/game';

interface TopHudProps {
  phase: GamePhase;
  mode: GameMode;
  wave: number;
  playerHp: number;
  gold: number;
  level: number;
  deployedCount: number;
  contextLoad: number;
  contextOverflow: boolean;
  speed: number;
  paused: boolean;
  muted: boolean;
  hasTokenBudget: boolean;
  onToggleSpeed: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onOpenCodex: () => void;
  onRestart: () => void;
}

export const TopHud: React.FC<TopHudProps> = ({
  phase,
  wave,
  playerHp,
  gold,
  level,
  deployedCount,
  contextLoad,
  contextOverflow,
  speed,
  paused,
  muted,
  hasTokenBudget,
  onToggleSpeed,
  onTogglePause,
  onToggleMute,
  onOpenCodex,
  onRestart,
}) => {
  const interest = computeInterest(gold, hasTokenBudget ? 2 : 0);
  const currentWave = WAVES[Math.min(WAVES.length - 1, Math.max(0, wave - 1))];
  const ctxColor =
    contextOverflow || contextLoad >= 95
      ? 'bg-rose-500'
      : contextLoad >= 70
        ? 'bg-amber-400'
        : 'bg-cyan-400';

  return (
    <header className="w-full h-12 border-b border-amber-500/20 bg-[#090f20]/95 backdrop-blur-md px-3 sm:px-4 flex items-center justify-between gap-2 shrink-0 z-30">
      {/* Left: Stage Progress & Current Wave */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-400 via-amber-500 to-cyan-500 text-slate-950 font-black text-xs flex items-center justify-center shadow shadow-amber-500/30">
            弈
          </span>
          <span className="hidden md:inline text-sm font-extrabold tracking-wide bg-gradient-to-r from-amber-200 to-cyan-200 bg-clip-text text-transparent">
            Hello-Agent 弈境
          </span>
        </div>

        {/* 8-Wave Dots */}
        <div className="hidden lg:flex items-center gap-1 px-2 py-1 rounded-full bg-slate-900/90 border border-slate-800">
          {WAVES.map((w) => {
            const isCurr = w.wave === wave;
            const isPast = w.wave < wave;
            return (
              <div
                key={w.wave}
                title={`第 ${w.wave} 关：${w.title}`}
                className={`h-5 px-1.5 rounded-full text-[10px] font-mono flex items-center justify-center transition ${
                  isCurr
                    ? w.isBoss
                      ? 'bg-rose-500 text-white font-bold shadow shadow-rose-500/50'
                      : 'bg-cyan-400 text-slate-950 font-bold shadow shadow-cyan-400/50'
                    : isPast
                      ? 'bg-emerald-500/25 text-emerald-300'
                      : 'text-slate-500'
                }`}
              >
                {w.isBoss ? `B${w.wave}` : w.wave}
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0 ${
              currentWave.isBoss
                ? 'bg-rose-500/25 text-rose-200 border border-rose-500/50'
                : 'bg-amber-500/15 text-amber-200 border border-amber-400/35'
            }`}
          >
            {wave}/8 · {currentWave.title}
          </span>
        </div>
      </div>

      {/* Center: Compact Context Heat Gauge */}
      <div
        className="hidden sm:flex items-center gap-2 bg-slate-900/90 border border-slate-700/80 rounded-full px-3 py-1 min-w-[170px]"
        title="上下文负荷：超 70% 退化，满 100% 过热停顿，上阵 GSSC 压缩官可降温"
      >
        <span className="text-[10px] font-semibold text-slate-300 shrink-0">上下文</span>
        <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden relative">
          <div className="absolute left-[70%] top-0 bottom-0 w-px bg-amber-300/70 z-10" />
          <div
            className={`h-full transition-all duration-150 ${ctxColor}`}
            style={{ width: `${Math.min(100, Math.max(4, contextLoad))}%` }}
          />
        </div>
        <span
          className={`text-[11px] font-mono font-bold w-8 text-right ${
            contextOverflow
              ? 'text-rose-400 animate-pulse'
              : contextLoad >= 70
                ? 'text-amber-300'
                : 'text-cyan-300'
          }`}
        >
          {contextLoad}%
        </span>
      </div>

      {/* Right: Arcade Stats + Quick Controls */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900/90 border border-rose-500/30 text-xs">
          <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400/30" />
          <span className="font-mono font-bold text-rose-200">{playerHp}</span>
        </div>

        <div
          className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900/90 border border-amber-400/35 text-xs"
          title={`下回合利息 +${interest} 金（每满 10 金 +1 息）`}
        >
          <Coins className="w-3.5 h-3.5 text-amber-400" />
          <span className="font-mono font-bold text-amber-200">{gold}</span>
          {interest > 0 && <span className="text-[10px] text-amber-400 font-mono">+{interest}</span>}
        </div>

        <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900/90 border border-cyan-500/35 text-xs">
          <Users className="w-3.5 h-3.5 text-cyan-400" />
          <span className="font-mono font-bold text-cyan-200">
            {deployedCount}/{level}
          </span>
        </div>

        {phase === 'COMBAT' && (
          <div className="flex items-center gap-1 border-l border-slate-800 pl-1.5">
            <button
              onClick={onTogglePause}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              title="暂停 / 继续"
            >
              {paused ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={onToggleSpeed}
              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs font-mono font-bold flex items-center gap-1 cursor-pointer"
              title="切换倍速"
            >
              <FastForward className="w-3 h-3" />
              {speed}x
            </button>
          </div>
        )}

        <button
          onClick={onOpenCodex}
          className="px-2.5 py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-400/40 text-indigo-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
          title="查看 Hello-Agents 智能体图鉴与源码"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">图鉴</span>
        </button>

        <button
          onClick={onToggleMute}
          className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 cursor-pointer"
          title={muted ? '开启音效' : '静音'}
        >
          {muted ? <VolumeX className="w-3.5 h-3.5 text-slate-500" /> : <Volume2 className="w-3.5 h-3.5 text-cyan-300" />}
        </button>

        <button
          onClick={onRestart}
          className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 cursor-pointer"
          title="返回主菜单"
        >
          <Home className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
