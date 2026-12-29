import React from 'react';
import {
  BookMarked,
  BookOpen,
  Coins,
  FastForward,
  Heart,
  Home,
  MessageSquareCode,
  Music,
  Pause,
  Play,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getActForWave } from '../data/blueprints';
import { PROMPT_COMMANDS } from '../data/promptCommands';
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
  bgmMuted: boolean;
  hasTokenBudget: boolean;
  onToggleSpeed: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleBgm: () => void;
  onOpenCodex: () => void;
  onOpenGlossary: () => void;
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
  bgmMuted,
  hasTokenBudget,
  onToggleSpeed,
  onTogglePause,
  onToggleMute,
  onToggleBgm,
  onOpenCodex,
  onOpenGlossary,
  onRestart,
}) => {
  const interest = computeInterest(gold, hasTokenBudget ? 2 : 0);
  const currentWave = WAVES[Math.min(WAVES.length - 1, Math.max(0, wave - 1))];
  const act = getActForWave(wave);
  const actWaves = WAVES.filter((w) => w.wave >= act.startWave && w.wave <= act.endWave);
  const isPromptWave = Boolean(PROMPT_COMMANDS[wave]);

  const ctxColor =
    contextOverflow || contextLoad >= 95
      ? 'bg-rose-500'
      : contextLoad >= 70
        ? 'bg-amber-500'
        : 'bg-sky-500';

  return (
    <header className="w-full h-12 border-b border-amber-300/70 bg-white/88 backdrop-blur-md px-3 sm:px-4 flex items-center justify-between gap-2 shrink-0 z-30 shadow-sm">
      {/* Left: Brand + Act & 4-Wave Strip */}
      <div className="flex items-center gap-2 min-w-0">
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-400 via-orange-400 to-sky-500 text-white font-black text-xs flex items-center justify-center shadow shadow-amber-400/40">
            弈
          </span>
          <span className="hidden md:inline text-sm font-black tracking-tight text-slate-800">
            Hello-Agent 弈境
          </span>
        </div>

        {/* Compact Act + 4-Wave Progress Pills */}
        <div className="hidden lg:flex items-center gap-1 px-2 py-1 rounded-full bg-amber-50/90 border border-amber-200">
          <span
            className="px-1.5 py-0.5 rounded-full text-[10px] font-black text-white"
            style={{ backgroundColor: act.color }}
          >
            第{act.roman}篇
          </span>
          {actWaves.map((w) => {
            const isCurr = w.wave === wave;
            const isPast = w.wave < wave;
            const hasPrompt = Boolean(PROMPT_COMMANDS[w.wave]);
            return (
              <div
                key={w.wave}
                title={`第 ${w.wave} 关：${w.title}${hasPrompt ? '（含提示词试炼卡）' : ''}`}
                className={`h-5 px-1.5 rounded-full text-[10px] font-mono flex items-center justify-center transition ${
                  isCurr
                    ? w.isBoss
                      ? 'bg-rose-500 text-white font-bold shadow'
                      : 'bg-sky-500 text-white font-bold shadow'
                    : isPast
                      ? 'bg-emerald-100 text-emerald-700 font-bold'
                      : 'text-slate-400'
                }`}
              >
                {w.isBoss ? `B${w.wave}` : hasPrompt ? `P${w.wave}` : w.wave}
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`px-2 py-0.5 rounded-lg text-[11px] font-extrabold shrink-0 border ${
              currentWave.isBoss
                ? 'bg-rose-50 text-rose-700 border-rose-300'
                : 'bg-amber-50 text-amber-900 border-amber-300'
            }`}
          >
            {wave}/{WAVES.length} · {currentWave.title}
          </span>
          {isPromptWave && (
            <span
              className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-100 border border-sky-300 text-sky-800 text-[10px] font-bold shrink-0"
              title="本关开战触发轻量提示词卡牌三选一"
            >
              <MessageSquareCode className="w-3 h-3" />
              提示词试炼
            </span>
          )}
        </div>
      </div>

      {/* Center: Compact Context Heat Gauge */}
      <div
        className="hidden sm:flex items-center gap-2 bg-slate-100/90 border border-slate-200 rounded-full px-3 py-1 min-w-[164px]"
        title="上下文负荷：超 70% 退化，满 100% 过热停顿，上阵 GSSC 压缩官可降温"
      >
        <span className="text-[10px] font-bold text-slate-600 shrink-0">上下文</span>
        <div className="flex-1 h-2 rounded-full bg-slate-200 overflow-hidden relative">
          <div className="absolute left-[70%] top-0 bottom-0 w-px bg-amber-500 z-10" />
          <div
            className={`h-full transition-all duration-150 ${ctxColor}`}
            style={{ width: `${Math.min(100, Math.max(4, contextLoad))}%` }}
          />
        </div>
        <span
          className={`text-[11px] font-mono font-extrabold w-8 text-right ${
            contextOverflow
              ? 'text-rose-600 animate-pulse'
              : contextLoad >= 70
                ? 'text-amber-600'
                : 'text-sky-600'
          }`}
        >
          {contextLoad}%
        </span>
      </div>

      {/* Right: Arcade Stats + Quick Controls */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 border border-rose-200 text-xs">
          <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500/25" />
          <span className="font-mono font-extrabold text-rose-700">{playerHp}</span>
        </div>

        <div
          className="flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 border border-amber-300 text-xs"
          title={`下回合利息 +${interest} 金（每满 10 金 +1 息）`}
        >
          <Coins className="w-3.5 h-3.5 text-amber-500" />
          <span className="font-mono font-extrabold text-amber-900">{gold}</span>
          {interest > 0 && <span className="text-[10px] text-amber-600 font-mono font-bold">+{interest}</span>}
        </div>

        <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-50 border border-sky-200 text-xs">
          <Users className="w-3.5 h-3.5 text-sky-500" />
          <span className="font-mono font-extrabold text-sky-800">
            {deployedCount}/{level}
          </span>
        </div>

        {phase === 'COMBAT' && (
          <div className="flex items-center gap-1 border-l border-slate-200 pl-1.5">
            <button
              onClick={onTogglePause}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              title="暂停 / 继续"
            >
              {paused ? <Play className="w-3.5 h-3.5 text-emerald-600" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={onToggleSpeed}
              className="px-2 py-1 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-800 text-xs font-mono font-bold flex items-center gap-1 cursor-pointer"
              title="切换倍速"
            >
              <FastForward className="w-3 h-3" />
              {speed}x
            </button>
          </div>
        )}

        <button
          onClick={onOpenGlossary}
          className="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
          title="查询游戏内智能体与提示词专业术语"
        >
          <BookMarked className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">术语表</span>
        </button>

        <button
          onClick={onOpenCodex}
          className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
          title="查看 Hello-Agents 智能体图鉴与源码"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">图鉴</span>
        </button>

        <button
          onClick={onToggleBgm}
          className={`p-1.5 rounded-lg cursor-pointer transition ${
            bgmMuted
              ? 'bg-slate-100 hover:bg-slate-200 text-slate-400'
              : 'bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-600'
          }`}
          title={bgmMuted ? '开启背景音乐' : '关闭背景音乐'}
        >
          <Music className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onToggleMute}
          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
          title={muted ? '开启操作音效' : '关闭操作音效'}
        >
          {muted ? <VolumeX className="w-3.5 h-3.5 text-slate-400" /> : <Volume2 className="w-3.5 h-3.5 text-sky-600" />}
        </button>

        <button
          onClick={onRestart}
          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
          title="返回主菜单（当前进度自动保存）"
        >
          <Home className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
