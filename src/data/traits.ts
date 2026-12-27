import { TraitDefinition, TraitId } from '../types/game';

export const TRAITS: Record<TraitId, TraitDefinition> = {
  paradigm: {
    id: 'paradigm',
    name: '经典范式',
    enName: 'Classic Paradigm',
    chapter: 'Ch4 经典范式',
    color: '#38bdf8',
    icon: '🧠',
    plainExplain: 'ReAct、Plan-and-Solve 与 Reflection 是构建自主智能体的三大基本推理循环。',
    tiers: [
      { count: 2, summary: '全队每 3 秒获得 +18% 法强，技能可触发实证暴击' },
      { count: 4, summary: '全队每 3 秒获得 +42% 法强，幻觉率再降 15%，技能暴击伤害 +35%' },
    ],
  },
  memory: {
    id: 'memory',
    name: '记忆检索',
    enName: 'Memory & RAG',
    chapter: 'Ch8 记忆与检索',
    color: '#34d399',
    icon: '🗂️',
    plainExplain: '通过工作记忆、情景记忆与 RAG 向量检索打破大模型无状态与知识盲区。',
    tiers: [
      { count: 2, summary: '攻击附带 20% 无视幻觉护盾的真实知识伤害' },
      { count: 3, summary: '真实知识伤害升至 40%，且战斗每过 4 秒全队伤害递增 +12%' },
    ],
  },
  toolchain: {
    id: 'toolchain',
    name: '工具链',
    enName: 'Tool Registry',
    chapter: 'Ch7 & Ch10',
    color: '#22d3ee',
    icon: '🔧',
    plainExplain: '通过 ToolRegistry 和外部工具让智能体从空谈转向真实查证与执行。',
    tiers: [
      { count: 2, summary: '普攻有 35% 概率追加一次实证工具弹道并削减目标 15% 护甲' },
      { count: 4, summary: '追加概率升至 65%，且所有工具弹道 100% 穿透幻觉护盾' },
    ],
  },
  context: {
    id: 'context',
    name: '上下文框架',
    enName: 'Context & Framework',
    chapter: 'Ch7 & Ch9',
    color: '#f59e0b',
    icon: '📐',
    plainExplain: '通过 GSSC 流水线与框架抽象管理 Token 预算，避免上下文膨胀导致退化。',
    tiers: [
      { count: 2, summary: '全队最大蓝量 -15%，全局 Context 负荷增长速率 -25%' },
      { count: 3, summary: '全队最大蓝量 -30%，Context 增长 -45% 且免疫 Context Rot 减速' },
    ],
  },
  protocol: {
    id: 'protocol',
    name: '协议互联',
    enName: 'MCP & A2A',
    chapter: 'Ch10 通信协议',
    color: '#a78bfa',
    icon: '🔌',
    plainExplain: 'MCP 统一接入外部工具与上下文，A2A 规范多智能体之间的任务委派与协作。',
    tiers: [
      { count: 2, summary: '协议单位施法时向最近队友传递 18 点法力与 90 点护盾' },
      { count: 3, summary: '传递 32 点法力与 180 点护盾，并使目标获得 25% 提示注入抗性' },
    ],
  },
  alignment: {
    id: 'alignment',
    name: '评估对齐',
    enName: 'Eval & RL',
    chapter: 'Ch11 & Ch12',
    color: '#fb7185',
    icon: '⚖️',
    plainExplain: '通过 LLM-as-a-Judge 评估与 GRPO 强化学习后训练，让智能体越打越准。',
    tiers: [
      { count: 2, summary: '敌方施法或触发干扰时立刻反击 110 真实伤害，并叠加全队 +10% 伤害' },
      { count: 3, summary: '反击伤害升至 210，叠加 +18% 伤害，全队幻觉率再降 20%' },
    ],
  },
};

export const TRAIT_LIST = Object.values(TRAITS);
