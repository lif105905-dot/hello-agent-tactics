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
  return { uid, defId, star, items, location: { type: 'board', row, col }, episodicStacks: 2 };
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
    label: 'Wave 1 · 新手起手 (3×1★)',
    wave: 1,
    board: [u('1', 'sensor', 2, 2, 1), u('2', 'react', 3, 2, 1, ['role']), u('3', 'toolreg', 3, 3, 1)],
    augments: [],
    cmdWave: 1,
    cmdIdx: 1,
  },
  {
    label: 'Wave 2 · ReAct+工具破幻觉 (3×1★+1件成装)',
    wave: 2,
    board: [
      u('1', 'sensor', 2, 2, 1, ['guardrail']),
      u('2', 'react', 3, 2, 2, ['react_template']),
      u('3', 'toolreg', 3, 3, 1),
    ],
    augments: [],
  },
  {
    label: 'Wave 3 · Plan+Reflection+RAG (4人口)',
    wave: 3,
    board: [
      u('1', 'reflection', 2, 2, 1, ['guardrail']),
      u('2', 'workmem', 2, 3, 2),
      u('3', 'plansolve', 3, 2, 1, ['least_to_most']),
      u('4', 'rag', 3, 3, 1, ['cot']),
    ],
    augments: ['low_temp_det'],
    cmdWave: 3,
    cmdIdx: 0,
  },
  {
    label: 'Wave 4 · RAG+GSSC 克制爆窗蠕虫 (4人口)',
    wave: 4,
    board: [
      u('1', 'workmem', 2, 2, 2, ['guardrail']),
      u('2', 'reflection', 2, 3, 1),
      u('3', 'gssc', 3, 2, 2, ['gssc_template']),
      u('4', 'rag', 3, 1, 2, ['json_schema']),
    ],
    augments: ['token_budget_ctrl'],
  },
  {
    label: 'Wave 5 · MCP+工具链破孤岛 (5人口)',
    wave: 5,
    board: [
      u('1', 'sensor', 2, 2, 2, ['grounding_guardrail']),
      u('2', 'mcp', 2, 3, 1, ['protocol_contract']),
      u('3', 'react', 3, 2, 2, ['react_template']),
      u('4', 'toolreg', 3, 3, 2),
      u('5', 'gssc', 3, 1, 2, ['gssc_template']),
    ],
    augments: ['mcp_ecosystem'],
    cmdWave: 5,
    cmdIdx: 1,
  },
  {
    label: 'Wave 6 BOSS · 旅行助手 (5人口成型)',
    wave: 6,
    board: [
      u('1', 'a2a', 2, 2, 2, ['protocol_contract']),
      u('2', 'mcp', 2, 3, 2, ['xml_firewall']),
      u('3', 'react', 3, 2, 2, ['react_template', 'langgpt_persona']),
      u('4', 'gssc', 3, 1, 2, ['gssc_template']),
      u('5', 'judge', 3, 3, 1, ['json_schema']),
    ],
    augments: ['mcp_ecosystem', 'gaia_benchmark'],
  },
  {
    label: 'Wave 7 BOSS · 深度研究 (6人口成型)',
    wave: 7,
    board: [
      u('1', 'reflection', 2, 2, 2, ['grounding_guardrail']),
      u('2', 'episodic', 2, 3, 2, ['protocol_contract']),
      u('3', 'rag', 3, 1, 2, ['self_consistency']),
      u('4', 'gssc', 3, 2, 2, ['gssc_template']),
      u('5', 'judge', 3, 3, 2, ['json_schema']),
      u('6', 'grpo', 3, 4, 1, ['langgpt_persona']),
    ],
    augments: ['low_temp_det', 'gaia_benchmark'],
    cmdWave: 7,
    cmdIdx: 1,
  },
  {
    label: 'Wave 8 FINAL · 赛博小镇 (6人口顶配防注入)',
    wave: 8,
    board: [
      u('1', 'a2a', 2, 2, 2, ['xml_firewall']),
      u('2', 'mcp', 2, 3, 2, ['protocol_contract']),
      u('3', 'gssc', 3, 1, 2, ['gssc_template']),
      u('4', 'grpo', 3, 2, 2, ['self_consistency', 'langgpt_persona']),
      u('5', 'architect', 3, 3, 2, ['react_template', 'json_schema']),
      u('6', 'judge', 3, 4, 2, ['reflection_critique']),
    ],
    augments: ['mcp_ecosystem', 'sft_cold_start', 'gaia_benchmark'],
    cmdWave: 7,
    cmdIdx: 0,
  },
];

const RUNS_PER_SCENARIO = 300;
const timings: number[] = [];

console.log('=== Hello-Agent 弈境 · 蒙特卡洛性能与平衡压测 ===\n');

for (const sc of PROGRESSION_SCENARIOS) {
  let wins = 0;
  let totalDur = 0;
  let totalHalluc = 0;
  let totalPeakCtx = 0;
  let totalOverflows = 0;
  let totalInjectBlocked = 0;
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
    totalInjectBlocked += rec.metrics.injectionsBlocked;
    totalInjectHit += rec.metrics.injectionsSucceeded;
  }

  const winRate = ((wins / RUNS_PER_SCENARIO) * 100).toFixed(1);
  const avgDur = (totalDur / RUNS_PER_SCENARIO).toFixed(1);
  const avgHalluc = ((totalHalluc / RUNS_PER_SCENARIO) * 100).toFixed(1);
  const avgCtx = (totalPeakCtx / RUNS_PER_SCENARIO).toFixed(0);
  const extra =
    sc.wave === 8
      ? ` | 注入拦截=${(totalInjectBlocked / RUNS_PER_SCENARIO).toFixed(1)} 中招=${(totalInjectHit / RUNS_PER_SCENARIO).toFixed(1)}`
      : '';
  console.log(
    `${sc.label.padEnd(42)} | 胜率 ${winRate.padStart(5)}% | 均时 ${avgDur.padStart(4)}s | 幻觉 ${avgHalluc.padStart(4)}% | 峰值Ctx ${avgCtx.padStart(3)}% | 爆窗 ${(totalOverflows / RUNS_PER_SCENARIO).toFixed(2)}${extra}`,
  );
}

// Causal A/B Check: Good Prompt vs Trap Prompt on Wave 5
console.log('\n=== 提示词因果 A/B 实测对照 (Wave 5 · 300局) ===');
const abBoard = [
  u('1', 'sensor', 2, 2, 2, ['guardrail']),
  u('2', 'react', 3, 2, 2, ['role']),
  u('3', 'rag', 3, 1, 2),
  u('4', 'mcp', 2, 3, 1),
  u('5', 'toolreg', 3, 3, 2),
];
for (const opt of PROMPT_COMMANDS[5].options) {
  let wins = 0;
  let peakCtx = 0;
  let halluc = 0;
  for (let i = 0; i < 300; i++) {
    const rec = simulateCombat({
      boardUnits: abBoard,
      wave: 5,
      augments: [],
      promptCommand: opt,
      winsSoFar: 4,
      seed: 55000 + i,
    });
    if (rec.metrics.winner === 'player') wins++;
    peakCtx += rec.metrics.peakContextLoad;
    halluc += rec.metrics.hallucinationRate;
  }
  console.log(
    `${opt.isTrap ? '[踩坑]' : '[高手]'} ${opt.id.padEnd(18)} | 胜率 ${((wins / 300) * 100).toFixed(1).padStart(5)}% | 峰值Ctx ${(peakCtx / 300).toFixed(0).padStart(3)}% | 幻觉 ${((halluc / 300) * 100).toFixed(1).padStart(4)}%`,
  );
}

timings.sort((a, b) => a - b);
const avgMs = timings.reduce((s, x) => s + x, 0) / timings.length;
const p95 = timings[Math.floor(timings.length * 0.95)];
const p99 = timings[Math.floor(timings.length * 0.99)];
console.log(`\n=== 引擎性能极限实测 (${timings.length} 场完整模拟) ===`);
console.log(
  `平均单场耗时: ${avgMs.toFixed(3)} ms | P95: ${p95.toFixed(3)} ms | P99: ${p99.toFixed(3)} ms | 吞吐: ${Math.round(1000 / avgMs)} 场/秒`,
);
