import { performance } from 'node:perf_hooks';
import { PROMPT_COMMANDS } from '../src/data/promptCommands';
import { BoardUnitInstance, ItemId } from '../src/types/game';
import { simulateCombat } from '../src/engine/combat';

function u(
  uid: string,
  defId: string,
  row: number,
  col: number,
  star: 1 | 2 | 3 = 1,
  items: ItemId[] = [],
): BoardUnitInstance {
  return { uid, defId, star, items, location: { type: 'board', row, col }, episodicStacks: 3 };
}

interface Scenario {
  label: string;
  wave: number;
  board: BoardUnitInstance[];
  augments: string[];
  cmdWave?: number;
  cmdIdx?: number;
}

const PROGRESSION_SCENARIOS: Scenario[] = [
  {
    label: 'W1 · Ch1 起手 (3×1★)',
    wave: 1,
    board: [u('1', 'sensor', 2, 2, 1), u('2', 'react', 3, 2, 1, ['role']), u('3', 'toolreg', 3, 3, 1)],
    augments: [],
  },
  {
    label: 'W2 · Ch2 符号老兵破盾 (3×1★)',
    wave: 2,
    board: [u('1', 'symbolic', 2, 2, 1), u('2', 'react', 3, 2, 1, ['react_template']), u('3', 'toolreg', 3, 3, 1)],
    augments: [],
  },
  {
    label: 'W3 · Ch3 提示词试炼 #1 (4人口)',
    wave: 3,
    board: [
      u('1', 'symbolic', 2, 2, 1, ['guardrail']),
      u('2', 'reflection', 2, 3, 1),
      u('3', 'react', 3, 2, 2, ['react_template']),
      u('4', 'toolreg', 3, 3, 1),
    ],
    augments: [],
    cmdWave: 3,
    cmdIdx: 1,
  },
  {
    label: 'W4 · Act I BOSS 经典三范式 (4人口)',
    wave: 4,
    board: [
      u('1', 'reflection', 2, 2, 2, ['guardrail']),
      u('2', 'symbolic', 2, 3, 2),
      u('3', 'react', 3, 2, 2, ['react_template']),
      u('4', 'toolreg', 3, 3, 2, ['least_to_most']),
    ],
    augments: ['low_temp_det'],
  },
  {
    label: 'W5 · Ch5 低代码工作流 (5人口)',
    wave: 5,
    board: [
      u('1', 'symbolic', 2, 2, 2, ['guardrail']),
      u('2', 'reflection', 2, 3, 2),
      u('3', 'react', 3, 2, 2, ['react_template']),
      u('4', 'lowcode', 3, 3, 2, ['cot']),
      u('5', 'toolreg', 3, 1, 2),
    ],
    augments: ['low_temp_det'],
  },
  {
    label: 'W6 · Ch6 状态图 + 提示词 #2 (5人口)',
    wave: 6,
    board: [
      u('1', 'symbolic', 2, 2, 2, ['guardrail']),
      u('2', 'reflection', 2, 3, 2),
      u('3', 'react', 3, 2, 2, ['react_template']),
      u('4', 'lowcode', 3, 3, 2),
      u('5', 'langgraph', 3, 4, 2, ['least_to_most']),
    ],
    augments: ['low_temp_det'],
    cmdWave: 6,
    cmdIdx: 0,
  },
  {
    label: 'W7 · Ch7 胶水要塞 (5人口)',
    wave: 7,
    board: [
      u('1', 'workmem', 2, 2, 2, ['guardrail']),
      u('2', 'reflection', 2, 3, 2),
      u('3', 'rag', 3, 1, 2, ['json_schema']),
      u('4', 'lowcode', 3, 2, 2),
      u('5', 'react', 3, 3, 2, ['react_template']),
    ],
    augments: ['low_temp_det'],
  },
  {
    label: 'W8 · Act II BOSS 记忆迷宫 (6人口)',
    wave: 8,
    board: [
      u('1', 'workmem', 2, 2, 2, ['grounding_guardrail']),
      u('2', 'reflection', 2, 3, 2),
      u('3', 'rag', 3, 1, 2, ['json_schema']),
      u('4', 'lowcode', 3, 2, 2),
      u('5', 'episodic', 3, 3, 2, ['react_template']),
      u('6', 'langgraph', 3, 4, 2),
    ],
    augments: ['low_temp_det', 'memory_persist'],
  },
  {
    label: 'W9 · Ch9 上下文蠕虫 (6人口)',
    wave: 9,
    board: [
      u('1', 'workmem', 2, 2, 2, ['grounding_guardrail']),
      u('2', 'reflection', 2, 3, 2),
      u('3', 'rag', 3, 1, 2, ['json_schema']),
      u('4', 'gssc', 3, 2, 2, ['gssc_template']),
      u('5', 'lowcode', 3, 3, 2),
      u('6', 'langgraph', 3, 4, 2, ['react_template']),
    ],
    augments: ['low_temp_det', 'token_budget_ctrl'],
  },
  {
    label: 'W10 · Ch10 协议 + 提示词 #3 (6人口)',
    wave: 10,
    board: [
      u('1', 'a2a', 2, 2, 2, ['xml_firewall']),
      u('2', 'mcp', 2, 3, 2, ['protocol_contract']),
      u('3', 'gssc', 3, 1, 2, ['gssc_template']),
      u('4', 'react', 3, 2, 2, ['react_template']),
      u('5', 'rag', 3, 3, 2, ['json_schema']),
      u('6', 'langgraph', 3, 4, 2),
    ],
    augments: ['mcp_ecosystem', 'token_budget_ctrl'],
    cmdWave: 10,
    cmdIdx: 1,
  },
  {
    label: 'W11 · Ch11 GRPO 策略博弈 (7人口)',
    wave: 11,
    board: [
      u('1', 'a2a', 2, 2, 2, ['xml_firewall']),
      u('2', 'mcp', 2, 3, 2, ['protocol_contract']),
      u('3', 'gssc', 3, 1, 2, ['gssc_template']),
      u('4', 'grpo', 3, 2, 2, ['self_consistency']),
      u('5', 'langgraph', 3, 3, 2, ['react_template']),
      u('6', 'rag', 3, 4, 2, ['json_schema']),
      u('7', 'reflection', 2, 1, 2),
    ],
    augments: ['mcp_ecosystem', 'token_budget_ctrl'],
  },
  {
    label: 'W12 · Act III BOSS 评估体 (7人口)',
    wave: 12,
    board: [
      u('1', 'a2a', 2, 2, 2, ['xml_firewall']),
      u('2', 'mcp', 2, 3, 2, ['protocol_contract']),
      u('3', 'gssc', 3, 1, 2, ['gssc_template']),
      u('4', 'grpo', 3, 2, 2, ['self_consistency']),
      u('5', 'architect', 3, 3, 2, ['react_template']),
      u('6', 'judge', 3, 4, 2, ['json_schema']),
      u('7', 'reflection', 2, 1, 2),
    ],
    augments: ['mcp_ecosystem', 'token_budget_ctrl', 'gaia_benchmark'],
  },
  {
    label: 'W13 · BOSS 旅行助手 (7人口)',
    wave: 13,
    board: [
      u('1', 'a2a', 2, 2, 2, ['xml_firewall']),
      u('2', 'mcp', 2, 3, 2, ['protocol_contract']),
      u('3', 'gssc', 3, 1, 2, ['gssc_template']),
      u('4', 'grpo', 3, 2, 2, ['self_consistency', 'langgpt_persona']),
      u('5', 'architect', 3, 3, 2, ['react_template']),
      u('6', 'judge', 3, 4, 2, ['json_schema']),
      u('7', 'rag', 3, 0, 2),
    ],
    augments: ['mcp_ecosystem', 'token_budget_ctrl', 'gaia_benchmark'],
  },
  {
    label: 'W14 · BOSS 深研 + 提示词 #4 (7人口)',
    wave: 14,
    board: [
      u('1', 'a2a', 2, 2, 2, ['xml_firewall']),
      u('2', 'mcp', 2, 3, 2, ['protocol_contract']),
      u('3', 'gssc', 3, 1, 2, ['gssc_template']),
      u('4', 'grpo', 3, 2, 2, ['self_consistency', 'langgpt_persona']),
      u('5', 'architect', 3, 3, 2, ['react_template', 'json_schema']),
      u('6', 'judge', 3, 4, 2, ['reflection_critique']),
      u('7', 'rag', 3, 0, 2),
    ],
    augments: ['mcp_ecosystem', 'token_budget_ctrl', 'gaia_benchmark'],
    cmdWave: 14,
    cmdIdx: 1,
  },
  {
    label: 'W15 · BOSS 赛博小镇 (8人口成型)',
    wave: 15,
    board: [
      u('1', 'a2a', 2, 2, 2, ['xml_firewall']),
      u('2', 'mcp', 2, 3, 2, ['protocol_contract']),
      u('3', 'gssc', 3, 1, 2, ['gssc_template']),
      u('4', 'grpo', 3, 2, 2, ['self_consistency', 'langgpt_persona']),
      u('5', 'architect', 3, 3, 2, ['react_template', 'json_schema']),
      u('6', 'judge', 3, 4, 2, ['reflection_critique']),
      u('7', 'langgraph', 2, 4, 2, ['xml_firewall']),
      u('8', 'reflection', 2, 1, 2, ['grounding_guardrail']),
    ],
    augments: ['mcp_ecosystem', 'sft_cold_start', 'gaia_benchmark', 'token_budget_ctrl'],
  },
  {
    label: 'W16 · FINAL 终极奇点 (8人口顶配)',
    wave: 16,
    board: [
      u('1', 'a2a', 2, 2, 2, ['xml_firewall']),
      u('2', 'mcp', 2, 3, 2, ['protocol_contract']),
      u('3', 'gssc', 3, 1, 2, ['gssc_template']),
      u('4', 'grpo', 3, 2, 2, ['self_consistency', 'langgpt_persona']),
      u('5', 'architect', 3, 3, 2, ['react_template', 'json_schema']),
      u('6', 'judge', 3, 4, 2, ['reflection_critique']),
      u('7', 'langgraph', 2, 4, 2, ['xml_firewall']),
      u('8', 'reflection', 2, 1, 2, ['grounding_guardrail']),
    ],
    augments: ['mcp_ecosystem', 'sft_cold_start', 'gaia_benchmark', 'token_budget_ctrl'],
  },
];

// Cohort B: Naive / Un-Wired / Wrong-Counter Comps (same pop & stars, should LOSE to drive learning!)
const NAIVE_SCENARIOS: Scenario[] = [
  {
    label: 'W3 乱摆无总线 (4人口·踩坑卡)',
    wave: 3,
    board: [
      u('1', 'prompter', 2, 0, 1),
      u('2', 'prompter', 3, 5, 1),
      u('3', 'sensor', 3, 0, 1),
      u('4', 'react', 2, 5, 1),
    ],
    augments: [],
    cmdWave: 3,
    cmdIdx: 0, // trap
  },
  {
    label: 'W4 BOSS 无重伤无总线 (4人口)',
    wave: 4,
    board: [
      u('1', 'sensor', 2, 0, 2),
      u('2', 'prompter', 3, 0, 2),
      u('3', 'plansolve', 3, 5, 1),
      u('4', 'prompter', 2, 5, 1),
    ],
    augments: [],
  },
  {
    label: 'W8 BOSS 无检索无重伤 (6人口)',
    wave: 8,
    board: [
      u('1', 'sensor', 2, 0, 2),
      u('2', 'prompter', 3, 0, 2),
      u('3', 'plansolve', 3, 2, 2),
      u('4', 'lowcode', 3, 5, 2),
      u('5', 'sensor', 2, 5, 2),
      u('6', 'prompter', 3, 4, 1),
    ],
    augments: [],
  },
  {
    label: 'W9 上下文蠕虫无GSSC (6人口)',
    wave: 9,
    board: [
      u('1', 'sensor', 2, 0, 2),
      u('2', 'react', 3, 0, 2),
      u('3', 'rag', 3, 2, 2),
      u('4', 'plansolve', 3, 4, 2),
      u('5', 'prompter', 3, 5, 2),
      u('6', 'workmem', 2, 5, 2),
    ],
    augments: [],
  },
  {
    label: 'W12 BOSS 无Judge无GSSC (7人口)',
    wave: 12,
    board: [
      u('1', 'sensor', 2, 0, 2),
      u('2', 'workmem', 2, 5, 2),
      u('3', 'prompter', 3, 0, 2),
      u('4', 'plansolve', 3, 2, 2),
      u('5', 'react', 3, 4, 2),
      u('6', 'rag', 3, 5, 2),
      u('7', 'episodic', 2, 2, 2),
    ],
    augments: [],
  },
  {
    label: 'W15 赛博小镇无A2A无XML (8人口)',
    wave: 15,
    board: [
      u('1', 'sensor', 2, 0, 2),
      u('2', 'workmem', 2, 5, 2),
      u('3', 'prompter', 3, 0, 2),
      u('4', 'plansolve', 3, 1, 2),
      u('5', 'react', 3, 3, 2),
      u('6', 'rag', 3, 4, 2),
      u('7', 'grpo', 3, 5, 2),
      u('8', 'episodic', 2, 2, 2),
    ],
    augments: [],
  },
  {
    label: 'W16 终极奇点乱堆无防线 (8人口)',
    wave: 16,
    board: [
      u('1', 'sensor', 2, 0, 2),
      u('2', 'workmem', 2, 5, 2),
      u('3', 'prompter', 3, 0, 2),
      u('4', 'plansolve', 3, 1, 2),
      u('5', 'react', 3, 3, 2),
      u('6', 'rag', 3, 4, 2),
      u('7', 'grpo', 3, 5, 2),
      u('8', 'episodic', 2, 2, 2),
    ],
    augments: [],
  },
];

const RUNS_PER_SCENARIO = 150;
const timings: number[] = [];

function runSuite(title: string, list: Scenario[]) {
  console.log(`\n=== ${title} ===\n`);
  for (const sc of list) {
    let wins = 0;
    let totalDur = 0;
    let totalHalluc = 0;
    let totalPeakCtx = 0;
    let totalOverflows = 0;
    let totalHeal = 0;
    let totalInjectHit = 0;
    const cmd = sc.cmdWave && sc.cmdIdx !== undefined ? PROMPT_COMMANDS[sc.cmdWave].options[sc.cmdIdx] : null;

    for (let i = 0; i < RUNS_PER_SCENARIO; i++) {
      const t0 = performance.now();
      const rec = simulateCombat({
        boardUnits: sc.board,
        wave: sc.wave,
        augments: sc.augments,
        promptCommand: cmd,
        winsSoFar: sc.wave - 1,
        seed: sc.wave * 10000 + i,
      });
      timings.push(performance.now() - t0);

      if (rec.metrics.winner === 'player') wins++;
      totalDur += rec.metrics.durationSec;
      totalHalluc += rec.metrics.hallucinationRate;
      totalPeakCtx += rec.metrics.peakContextLoad;
      totalOverflows += rec.metrics.overflowCount;
      totalHeal += rec.metrics.enemyHealedTotal;
      totalInjectHit += rec.metrics.injectionsSucceeded;
    }

    const winRate = ((wins / RUNS_PER_SCENARIO) * 100).toFixed(1);
    const avgDur = (totalDur / RUNS_PER_SCENARIO).toFixed(1);
    const avgHalluc = ((totalHalluc / RUNS_PER_SCENARIO) * 100).toFixed(1);
    const avgCtx = (totalPeakCtx / RUNS_PER_SCENARIO).toFixed(0);
    console.log(
      `${sc.label.padEnd(36)} | 胜率 ${winRate.padStart(5)}% | 均时 ${avgDur.padStart(4)}s | 幻觉 ${avgHalluc.padStart(4)}% | Ctx ${avgCtx.padStart(3)}% | 爆窗 ${(totalOverflows / RUNS_PER_SCENARIO).toFixed(2)} | 敌回血 ${Math.round(totalHeal / RUNS_PER_SCENARIO).toString().padStart(4)} | 注入中招 ${(totalInjectHit / RUNS_PER_SCENARIO).toFixed(1)}`,
    );
  }
}

runSuite('队列 A · 双轴羁绊 + 对策总线成型阵容 (应稳胜且有博弈感)', PROGRESSION_SCENARIOS);
runSuite('队列 B · 胡乱堆怪 / 无总线 / 无对策阵容 (应真实战败触发学习!)', NAIVE_SCENARIOS);

timings.sort((a, b) => a - b);
const avgMs = timings.reduce((s, x) => s + x, 0) / timings.length;
const p95 = timings[Math.floor(timings.length * 0.95)];
console.log(`\n=== 引擎性能实测 (${timings.length} 场模拟) ===`);
console.log(`平均耗时: ${avgMs.toFixed(3)} ms | P95: ${p95.toFixed(3)} ms | 吞吐: ${Math.round(1000 / avgMs)} 场/秒`);
