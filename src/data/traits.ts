import { TraitDefinition, TraitId } from '../types/game';

export const TRAITS: Record<TraitId, TraitDefinition> = {
  // ==================== 6 Architecture Origins (架构流派 · 高对比同色系) ====================
  paradigm: {
    id: 'paradigm',
    category: 'origin',
    name: '经典范式',
    enName: 'Classic Paradigm',
    chapter: 'Ch4 经典范式',
    color: '#2563eb', // 宝蓝
    icon: '🧠',
    plainExplain: 'ReAct、Plan-and-Solve 与 Reflection 是构建自主智能体的三大基本推理循环。',
    tiers: [
      { count: 2, summary: '全队每 3 秒获得 +18% 法强，技能可触发实证暴击' },
      { count: 4, summary: '每 3 秒 +42% 法强、幻觉率 -15%，范式棋子每 3 次施法免费触发「思维回响」连放' },
    ],
  },
  memory: {
    id: 'memory',
    category: 'origin',
    name: '记忆检索',
    enName: 'Memory & RAG',
    chapter: 'Ch8 记忆与检索',
    color: '#10b981', // 翠绿
    icon: '🗂️',
    plainExplain: '通过工作记忆、情景记忆与 RAG 向量检索打破大模型无状态与知识盲区。',
    tiers: [
      { count: 2, summary: '攻击附带 22% 无视幻觉护盾的真实知识伤害' },
      { count: 3, summary: '真伤升至 40% 且每 4 秒全队 +12% 增伤；我方首位阵亡棋子从记忆快照满蓝复活一次' },
    ],
  },
  toolchain: {
    id: 'toolchain',
    category: 'origin',
    name: '工具链',
    enName: 'Tool Registry',
    chapter: 'Ch7 & Ch10',
    color: '#06b6d4', // 亮青
    icon: '🔧',
    plainExplain: '通过 ToolRegistry 和外部工具让智能体从空谈转向真实查证与执行。',
    tiers: [
      { count: 2, summary: '普攻 35% 概率追加实证破甲工具弹（-5 护甲）' },
      { count: 3, summary: '追加升至 65% 且 100% 破盾；工具链棋子施法齐射 2 枚破盾工具导弹并挂 4 秒重伤' },
    ],
  },
  context: {
    id: 'context',
    category: 'origin',
    name: '上下文框架',
    enName: 'Context & Framework',
    chapter: 'Ch7 & Ch9',
    color: '#f59e0b', // 琥珀橙
    icon: '📐',
    plainExplain: '通过 GSSC 流水线与框架抽象管理 Token 预算，避免上下文膨胀导致退化。',
    tiers: [
      { count: 2, summary: '全队最大蓝量 -15%，全局 Context 负荷增长速率 -25%' },
      { count: 3, summary: '最大蓝量 -30% 且免疫过热减速；负荷超 55% 自动抽干 25% 噪音转全队护盾与攻速' },
    ],
  },
  protocol: {
    id: 'protocol',
    category: 'origin',
    name: '协议互联',
    enName: 'MCP & A2A',
    chapter: 'Ch10 通信协议',
    color: '#8b5cf6', // 紫罗兰
    icon: '🔌',
    plainExplain: 'MCP 统一接入外部工具与上下文，A2A 规范多智能体之间的任务委派与协作。',
    tiers: [
      { count: 2, summary: '协议单位施法时向最近队友传递 20 点法力与 100 点护盾' },
      { count: 3, summary: '传递 32 法力与 190 护盾并免疫注入；开战额外召唤 1 名 A2A 协作子代理参战' },
    ],
  },
  alignment: {
    id: 'alignment',
    category: 'origin',
    name: '评估对齐',
    enName: 'Eval & RL',
    chapter: 'Ch11 & Ch12',
    color: '#e11d48', // 玫红
    icon: '⚖️',
    plainExplain: '通过 LLM-as-a-Judge 评估与 GRPO 强化学习后训练，让智能体越打越准。',
    tiers: [
      { count: 2, summary: '敌方施法立刻反击 120 真实伤害，并叠加全队 +8% 伤害' },
      { count: 3, summary: '反击升至 220 真伤与 +14% 叠加；激活「终审处决」斩杀低于 18% 生命目标并回血' },
    ],
  },

  // ==================== 4 Functional Role Classes (智能体职能) ====================
  vanguard: {
    id: 'vanguard',
    category: 'role',
    name: '护栏先锋',
    enName: 'Guardrail Vanguard',
    chapter: 'Ch1/2/8/15 防线护栏',
    color: '#0284c7', // 钢蓝
    icon: '🛡️',
    plainExplain: '感知、规则引擎、短期缓存与安全网关构成前排护栏，吸收风险并为后排创造稳定推理窗口。',
    tiers: [
      { count: 2, summary: '先锋开战获 260 护盾、优先吸引火力，受击反弹 30 确定性真伤' },
      { count: 4, summary: '开战全队获 260 护盾（先锋 520 护盾），受击反弹 65 真伤并减免 15% 伤害' },
    ],
  },
  caster: {
    id: 'caster',
    category: 'role',
    name: '推理策士',
    enName: 'Reasoning Caster',
    chapter: 'Ch3/4/6/11 规划推理',
    color: '#4f46e5', // 靛蓝
    icon: '✨',
    plainExplain: '负责多步思维链、任务分解、状态路由与策略搜索的高爆发推理核心，击破子目标越打越快。',
    tiers: [
      { count: 2, summary: '策士技能暴击率 +15%，任意敌人阵亡时立刻回复 24 点法力' },
      { count: 4, summary: '技能暴击伤害 +40%，敌人阵亡时立刻刷新 45% 最大法力打出连环施法' },
    ],
  },
  executor: {
    id: 'executor',
    category: 'role',
    name: '实证执行官',
    enName: 'Grounded Executor',
    chapter: 'Ch4/7/8/12 查证执行',
    color: '#0d9488', // 青绿
    icon: '🎯',
    plainExplain: '依托工具调用、混合检索与客观评测将推理落地，附带重伤减疗专克高回血与强幻觉防线。',
    tiers: [
      { count: 2, summary: '攻击与技能挂 4 秒重伤（敌方回血 -50%），并附加 12% 破盾真实伤害' },
      { count: 4, summary: '重伤减疗升至 -75%，对幻觉护盾目标额外造成 +30% 穿透真实伤害' },
    ],
  },
  orchestrator: {
    id: 'orchestrator',
    category: 'role',
    name: '编排中枢',
    enName: 'Orchestrator Hub',
    chapter: 'Ch5/9/10/16 编排调度',
    color: '#d97706', // 暖金
    icon: '⚙️',
    plainExplain: '低代码工作流、GSSC 上下文管道、MCP 网关与全栈框架把孤立能力编排成倍增协同网络。',
    tiers: [
      { count: 2, summary: '场上所有「架构总线」连线收益翻倍，每 6 秒全队回蓝 +14 并净化异常状态' },
      { count: 3, summary: '总线收益翻倍，每 4.5 秒触发全队净化、回蓝 +22 与 140 护盾的编排脉冲' },
    ],
  },
};

export const TRAIT_LIST = Object.values(TRAITS);
export const ORIGIN_TRAITS = TRAIT_LIST.filter((t) => t.category === 'origin');
export const ROLE_TRAITS = TRAIT_LIST.filter((t) => t.category === 'role');

export function getPrimaryOriginTrait(traits: TraitId[]): TraitDefinition {
  const origin = traits.find((id) => TRAITS[id]?.category === 'origin');
  return TRAITS[origin ?? traits[0] ?? 'paradigm'];
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
