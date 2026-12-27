import { CompBlueprint } from '../types/game';

export const BLUEPRINTS: CompBlueprint[] = [
  {
    id: 'react_tool_rush',
    name: 'ReAct 工具速攻流',
    tagline: '新手首选 · 青色工具总线 100% 穿透幻觉护盾',
    chapters: 'Ch4 + Ch5 + Ch7 + Ch10',
    coreUnitIds: ['sensor', 'react', 'toolreg', 'lowcode', 'mcp', 'architect'],
    recommendedPositions: [
      { unitId: 'sensor', row: 2, col: 2 },
      { unitId: 'toolreg', row: 2, col: 3 },
      { unitId: 'react', row: 3, col: 2 },
      { unitId: 'lowcode', row: 3, col: 1 },
      { unitId: 'mcp', row: 3, col: 3 },
      { unitId: 'architect', row: 3, col: 4 },
    ],
    keyBusTip: '让 ReAct 紧贴工具注册员、低代码编排师或 MCP 网关器，拉出青色工具总线全程破盾！',
  },
  {
    id: 'rag_gssc_clean',
    name: 'RAG 极速压缩流',
    tagline: '克制上下文爆炸 · 边检索真伤边压缩永不爆窗',
    chapters: 'Ch8 + Ch9 + Ch12',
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
    name: '规则反思进化流',
    tagline: '高容错反杀 · 符号零幻觉 + 反思拦截 + GRPO 择优',
    chapters: 'Ch2 + Ch4 + Ch11 + Ch12',
    coreUnitIds: ['symbolic', 'reflection', 'plansolve', 'judge', 'grpo'],
    recommendedPositions: [
      { unitId: 'symbolic', row: 2, col: 1 },
      { unitId: 'reflection', row: 2, col: 2 },
      { unitId: 'plansolve', row: 3, col: 1 },
      { unitId: 'grpo', row: 3, col: 2 },
      { unitId: 'judge', row: 3, col: 3 },
    ],
    keyBusTip: '把 Reflection 反思官放在主 C 身旁连出翠绿反思拦截弧，任何幻觉偏斜当场转暴击！',
  },
  {
    id: 'a2a_grpo_endgame',
    name: '状态图全栈九五流',
    tagline: '终局防注入顶配 · 状态图 + A2A + GRPO 通杀 16 关',
    chapters: 'Ch6 + Ch10 + Ch11 + Ch16',
    coreUnitIds: ['a2a', 'mcp', 'langgraph', 'gssc', 'grpo', 'architect'],
    recommendedPositions: [
      { unitId: 'a2a', row: 2, col: 2 },
      { unitId: 'mcp', row: 2, col: 3 },
      { unitId: 'gssc', row: 3, col: 1 },
      { unitId: 'grpo', row: 3, col: 2 },
      { unitId: 'langgraph', row: 3, col: 3 },
      { unitId: 'architect', row: 3, col: 4 },
    ],
    keyBusTip: 'A2A 协作者站在 GRPO 与架构师中间拉出紫罗兰协同网，免疫赛博小镇与终局奇点提示注入！',
  },
];

export const ACT_DEFINITIONS = [
  { act: 1, roman: 'I', name: '基础启蒙篇', chapters: 'Ch1–4', startWave: 1, endWave: 4, color: '#0ea5e9' },
  { act: 2, roman: 'II', name: '编排框架篇', chapters: 'Ch5–8', startWave: 5, endWave: 8, color: '#f97316' },
  { act: 3, roman: 'III', name: '工程进化篇', chapters: 'Ch9–12', startWave: 9, endWave: 12, color: '#8b5cf6' },
  { act: 4, roman: 'IV', name: '实战毕业篇', chapters: 'Ch13–16', startWave: 13, endWave: 16, color: '#f43f5e' },
] as const;

export function getActForWave(wave: number) {
  return ACT_DEFINITIONS.find((a) => wave >= a.startWave && wave <= a.endWave) ?? ACT_DEFINITIONS[0];
}

export const CHAPTER_INDEX = [
  { num: 1, title: 'Ch1 初识智能体', desc: '感知-思考-行动闭环，区分大模型对话与自主环境交互智能体' },
  { num: 2, title: 'Ch2 智能体发展史', desc: '符号主义与 MYCIN 专家系统的确定性规则推理，向现代神经符号与 LLM 智能体演进' },
  { num: 3, title: 'Ch3 大语言模型基础', desc: 'Token 采样、温度控制、Role/CoT/Few-Shot/XML/反目标提示词核心基元' },
  { num: 4, title: 'Ch4 经典智能体范式', desc: 'ReAct 思考行动循环、Plan-and-Solve 先规划后执行、Reflection 自我批判修正' },
  { num: 5, title: 'Ch5 低代码平台 (Coze/Dify/n8n)', desc: '可视化节点拖拽串联触发器、LLM 与 API 插件，快速落地业务工作流' },
  { num: 6, title: 'Ch6 框架开发 (LangGraph/AutoGen/AgentScope)', desc: '有向状态图循环控制、检查点恢复与多智能体消息编排框架' },
  { num: 7, title: 'Ch7 自研框架 HelloAgents', desc: 'ToolRegistry 统一工具注册、HelloAgentsLLM 与模块化全栈框架设计' },
  { num: 8, title: 'Ch8 记忆与检索 (Memory & RAG)', desc: '工作记忆、情景记忆跨关成长、RAG 混合向量检索破除幻觉护盾' },
  { num: 9, title: 'Ch9 上下文工程 (GSSC)', desc: 'Gather-Select-Structure-Compress 流水线管理 Token 预算，根治上下文退化' },
  { num: 10, title: 'Ch10 通信协议 (MCP & A2A)', desc: 'MCP 统一工具接口、A2A 多智能体任务委派与跨系统安全契约' },
  { num: 11, title: 'Ch11 Agentic-RL (SFT -> GRPO)', desc: 'SFT 冷启动与 GRPO 群组相对策略优化，多分支并行采样择优进化' },
  { num: 12, title: 'Ch12 智能体性能评估', desc: 'GAIA / BFCL 基准与 LLM-as-a-Judge 多维 Rubric 量化评审' },
  { num: 13, title: 'Ch13 智能旅行助手实战', desc: '多工具 MCP 天气/机票/酒店协同与预算约束闭环' },
  { num: 14, title: 'Ch14 深度研究 DeepResearch', desc: 'TODO 拆解、多轮检索去重、多源交叉核验与反思合成报告' },
  { num: 15, title: 'Ch15 赛博小镇社会模拟', desc: '多智能体群体演化、权威状态机与 XML 防 Prompt Injection 注入边界' },
  { num: 16, title: 'Ch16 毕业设计 · 多智能体终极共创', desc: '融合工具链、记忆、GSSC、协议、RL 与评估安全边界的完整全栈智能体系统' },
];
