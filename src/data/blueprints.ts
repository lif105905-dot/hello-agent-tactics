import { CompBlueprint } from '../types/game';

export const BLUEPRINTS: CompBlueprint[] = [
  {
    id: 'react_tool_rush',
    name: 'ReAct 工具速攻流',
    tagline: '新手首选 · 青色工具总线 100% 穿透幻觉护盾',
    chapters: 'Ch4 + Ch7 + Ch10',
    coreUnitIds: ['sensor', 'react', 'toolreg', 'mcp', 'architect'],
    recommendedPositions: [
      { unitId: 'sensor', row: 2, col: 2 },
      { unitId: 'toolreg', row: 2, col: 3 },
      { unitId: 'react', row: 3, col: 2 },
      { unitId: 'mcp', row: 3, col: 3 },
      { unitId: 'architect', row: 3, col: 4 },
    ],
    keyBusTip: '让 ReAct 紧贴工具注册员与 MCP 网关器，拉出青色工具总线，全程无视敌方幻觉护盾！',
  },
  {
    id: 'rag_gssc_clean',
    name: 'RAG 极速压缩流',
    tagline: '克制上下文爆炸 · 边检索真伤边压缩永不爆窗',
    chapters: 'Ch8 + Ch9',
    coreUnitIds: ['workmem', 'rag', 'gssc', 'episodic', 'judge'],
    recommendedPositions: [
      { unitId: 'workmem', row: 2, col: 2 },
      { unitId: 'episodic', row: 2, col: 3 },
      { unitId: 'gssc', row: 3, col: 2 },
      { unitId: 'rag', row: 3, col: 1 },
      { unitId: 'judge', row: 3, col: 4 },
    ],
    keyBusTip: '让 RAG 检索员紧挨 GSSC 压缩官，拉出琥珀色上下文管道，噪音直降 50% 且回蓝飞快！',
  },
  {
    id: 'reflect_align_counter',
    name: 'Plan-Reflect 稳健闭环流',
    tagline: '高容错反杀 · 幻觉拦截变暴击 + Judge 易伤秒 Boss',
    chapters: 'Ch4 + Ch11 + Ch12',
    coreUnitIds: ['reflection', 'plansolve', 'prompter', 'judge', 'grpo'],
    recommendedPositions: [
      { unitId: 'reflection', row: 2, col: 2 },
      { unitId: 'plansolve', row: 3, col: 1 },
      { unitId: 'prompter', row: 3, col: 2 },
      { unitId: 'grpo', row: 3, col: 3 },
      { unitId: 'judge', row: 3, col: 4 },
    ],
    keyBusTip: '把 Reflection 反思官放在主 C 身旁，连出翠绿反思拦截弧，任何幻觉偏斜当场转暴击！',
  },
  {
    id: 'a2a_grpo_endgame',
    name: 'A2A 协议全栈九五流',
    tagline: '终局防注入顶配 · 多核协同通杀赛博小镇 Boss',
    chapters: 'Ch10 + Ch11 + Ch15',
    coreUnitIds: ['a2a', 'mcp', 'gssc', 'grpo', 'architect'],
    recommendedPositions: [
      { unitId: 'a2a', row: 2, col: 2 },
      { unitId: 'mcp', row: 2, col: 3 },
      { unitId: 'gssc', row: 3, col: 1 },
      { unitId: 'grpo', row: 3, col: 2 },
      { unitId: 'architect', row: 3, col: 3 },
    ],
    keyBusTip: 'A2A 协作者站在 GRPO 与架构师中间拉出紫罗兰协同网，直接免疫终极 Boss 提示注入！',
  },
];

export const CHAPTER_INDEX = [
  { num: 1, title: 'Ch1–3 智能体基础与提示词工程', desc: '感知-思考-行动闭环、温度采样、Role/Few-Shot/XML/反目标四大提示词基元' },
  { num: 4, title: 'Ch4 经典智能体范式', desc: 'ReAct 思考行动循环、Plan-and-Solve 先规划后执行、Reflection 自我批判修正' },
  { num: 7, title: 'Ch7 自研框架 HelloAgents', desc: 'ToolRegistry 统一工具注册、HelloAgentsLLM 与模块化全栈架构师' },
  { num: 8, title: 'Ch8 记忆与检索 (Memory & RAG)', desc: '工作记忆、情景记忆滚雪球、RAG 混合向量检索破除幻觉护盾' },
  { num: 9, title: 'Ch9 上下文工程 (GSSC)', desc: 'Gather-Select-Structure-Compress 流水线控制 Token 预算，根治上下文退化' },
  { num: 10, title: 'Ch10 通信协议 (MCP & A2A)', desc: 'MCP 统一工具接入标准、A2A 多智能体任务委派与安全协同' },
  { num: 11, title: 'Ch11–12 Agentic-RL 与评估体系', desc: 'SFT 冷启动、GRPO 群组相对策略择优、LLM-as-a-Judge 与 GAIA 基准评估' },
  { num: 13, title: 'Ch13–15 综合实战 Boss 与安全边界', desc: '智能旅行助手、深度研究 DeepResearch、赛博小镇状态机与防 Prompt Injection' },
];
