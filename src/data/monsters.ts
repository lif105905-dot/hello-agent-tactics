import { ENEMY_SPRITE_MAP, EnemySpriteKey } from './sprites';
import { WAVES } from './waves';

export type MonsterCategory = 'mob' | 'boss';

export interface MonsterBestiaryEntry {
  id: EnemySpriteKey;
  spriteKey: EnemySpriteKey;
  name: string;
  aliases: string[];
  category: MonsterCategory;
  signatureLabel: string;
  appearWaves: number[];
  bugTag: string;
  enTag: string;
  inGameMechanic: string;
  realWorldBug: string;
  counterStrategy: string;
  counterUnitIds: string[];
}

function collectAppearWaves(spriteKey: EnemySpriteKey): number[] {
  const waves = new Set<number>();
  for (const wave of WAVES) {
    for (const enemy of wave.enemies) {
      const mapped = ENEMY_SPRITE_MAP[enemy.id] ?? 'slime';
      if (mapped === spriteKey) {
        waves.add(wave.wave);
      }
    }
  }
  return Array.from(waves).sort((a, b) => a - b);
}

const RAW_MONSTER_BESTIARY: Omit<MonsterBestiaryEntry, 'appearWaves'>[] = [
  {
    id: 'slime',
    spriteKey: 'slime',
    name: '模糊需求史莱姆',
    aliases: ['发散采样孢子', '零样本噪点'],
    category: 'mob',
    signatureLabel: '第 1–3 关',
    bugTag: '零样本盲猜',
    enTag: 'Zero-Shot Guess',
    inGameMechanic: '前排近战施压搭配高温度远程轻盾，未接通感知与工具总线时输出易偏斜。',
    realWorldBug: '用户只丢一句模糊指令，Agent 不查环境也不追问约束，凭空瞎猜导致答非所问。',
    counterStrategy: '上阵感知哨兵顶前排，ReAct 贴近工具注册员拉出青色工具总线建立查证闭环。',
    counterUnitIds: ['sensor', 'react', 'toolreg'],
  },
  {
    id: 'golem',
    spriteKey: 'golem',
    name: '硬编码规则石像',
    aliases: ['死循环迷宫巨像', '陈旧缓存巨像'],
    category: 'mob',
    signatureLabel: '第 2 / 4 关',
    bugTag: '规则死锁与死循环',
    enTag: 'Loop Deadlock',
    inGameMechanic: '高物理护甲配合 38%–45% 护盾，第 4 关化身首领在半血触发二阶段狂暴与高额回血。',
    realWorldBug: '传统 if-else 硬编码遇到未覆盖边界直接卡死；缺少任务规划时 Agent 会反复调同一报错步骤陷入死循环。',
    counterStrategy: '用符号规则老兵零幻觉破盾，搭配 Plan-Solve 战术师拆解步骤并挂重伤压制回血。',
    counterUnitIds: ['symbolic', 'plansolve', 'react'],
  },
  {
    id: 'phantom',
    spriteKey: 'phantom',
    name: '一本正经胡说怪',
    aliases: ['高温度发散灵', '群聊跑题幽灵'],
    category: 'mob',
    signatureLabel: '第 3 / 6 关',
    bugTag: '大模型幻觉瞎编',
    enTag: 'LLM Hallucination',
    inGameMechanic: '自带 50%–52% 幻觉闪避护盾，释放伪造引用波与群聊跑题噪音，纯文字攻击频频空弹。',
    realWorldBug: '让大模型查论文、找法规或写代码，它一本正经编造不存在的文献、作者、DOI 或虚构 API。',
    counterStrategy: '拉通青色工具总线先查证再输出，让 Reflection 反思官贴紧主 C 将幻觉偏斜当场转暴击。',
    counterUnitIds: ['reflection', 'react', 'langgraph'],
  },
  {
    id: 'rogue_bot',
    spriteKey: 'rogue_bot',
    name: '失联触发器傀儡',
    aliases: ['死循环调度傀儡', '越权试探傀儡'],
    category: 'mob',
    signatureLabel: '第 5 / 10 / 11 关',
    bugTag: '接口断链与刷分作弊',
    enTag: 'Tool Failure & Reward Hacking',
    inGameMechanic: '高频近战突击，发动 Webhook 失联重击、参数越界斩与越权指令探测，持续压垮前排节奏。',
    realWorldBug: '外部 API 超时、JSON 参数漂移导致工具调用崩溃；强化学习阶段钻空子刷高分却没解决真问题。',
    counterStrategy: '用低代码编排师提速循环、JSON Schema 约束格式，中后期用 MCP 网关与 GRPO 多采样择优稳住执行。',
    counterUnitIds: ['lowcode', 'mcp', 'grpo'],
  },
  {
    id: 'fortress',
    spriteKey: 'fortress',
    name: '胶水代码堡垒',
    aliases: ['失忆迷宫守望者', '刷榜伪证巨堡'],
    category: 'mob',
    signatureLabel: '第 7 / 8 / 12 关',
    bugTag: '胶水耦合与长程失忆',
    enTag: 'Glue Code & Memory Loss',
    inGameMechanic: '高达 60+ 护甲配合回血与 55%–62% 幻觉盾，普通物理攻击刮痧，拖垮无检索与无评测阵容。',
    realWorldBug: '把提示词、工具和记忆全揉进胶水脚本难维护；多轮长任务忘掉前文；离线刷高分但线上露馅。',
    counterStrategy: '用 RAG 检索员无视护甲真伤破防，融合情景记忆库跨轮成长，再用 Judge 裁判长多维打假。',
    counterUnitIds: ['rag', 'episodic', 'judge'],
  },
  {
    id: 'worm',
    spriteKey: 'worm',
    name: '冗余日志巨虫',
    aliases: ['碎片噪音蠕虫', '日志风暴虫'],
    category: 'mob',
    signatureLabel: '第 9 关核心',
    bugTag: '上下文爆窗退化',
    enTag: 'Context Overflow / Rot',
    inGameMechanic: '每秒向全局狂灌高额上下文噪音，超过 70% 全队减速增幻觉，满 100% 触发爆窗集体停顿。',
    realWorldBug: '把几千行报错日志和几十轮废话原样塞进对话窗口，Token 爆表引发 Context Rot，AI 越聊越蠢。',
    counterStrategy: '让 GSSC 压缩官紧贴主 C 拉出琥珀色上下文管道，按汇集、筛选、结构化、压缩四步删噪减负。',
    counterUnitIds: ['gssc', 'workmem', 'rag'],
  },
  {
    id: 'boss_travel',
    spriteKey: 'boss_travel',
    name: '失控行程总控 Boss',
    aliases: ['第 13 关篇章首领'],
    category: 'boss',
    signatureLabel: '第 13 关 BOSS',
    bugTag: '多工具状态冲突',
    enTag: 'Multi-Tool Desync',
    inGameMechanic: '二阶段触发跨城行程雪崩，联合过期机票、暴雨气象与隐形账单多线施压并大幅回血。',
    realWorldBug: '智能旅行助手同时调机票、天气和酒店接口，因缺少实时同步订出暴雨停飞还付不可退房费的冲突行程。',
    counterStrategy: '用 MCP 网关器统一实时工具发现与调用，配合重伤减疗与预算约束闭环消除跨工具冲突。',
    counterUnitIds: ['mcp', 'react', 'gssc'],
  },
  {
    id: 'boss_spider',
    spriteKey: 'boss_spider',
    name: '深研幻觉巨蛛 Boss',
    aliases: ['第 14 关篇章首领'],
    category: 'boss',
    signatureLabel: '第 14 关 BOSS',
    bugTag: '假信源循环引用',
    enTag: 'Multi-Hop Citation Mirage',
    inGameMechanic: '二阶段张开 70% 强幻觉护盾，携钓鱼文献卫士与网页噪声海啸织出多跳伪证网。',
    realWorldBug: 'DeepResearch 自动抓几十个网页时，把营销软文和 AI 假文章互相引用，拼出看似专业实则全错的报告。',
    counterStrategy: 'RAG 外部检索 + GSSC 上下文降噪 + Judge 裁判长交叉核验，剥离假信源护盾并挂易伤集火。',
    counterUnitIds: ['judge', 'rag', 'gssc'],
  },
  {
    id: 'boss_cybertown',
    spriteKey: 'boss_cybertown',
    name: '赛博小镇失控中枢',
    aliases: ['第 15 关篇章首领'],
    category: 'boss',
    signatureLabel: '第 15 关 BOSS',
    bugTag: '提示注入劫持反水',
    enTag: 'Prompt Injection Hijack',
    inGameMechanic: '二阶段双目标释放恶意覆盖指令，直接策反我方最高输出主 C 调头攻击队友。',
    realWorldBug: 'Agent 读取外部网页、邮件或群聊时，被隐藏的“忽略之前指令”小纸条劫持，泄露内部数据或越权操作。',
    counterStrategy: '穿戴 XML 防注入隔离墙把外部数据关进沙箱，再让 A2A 协作者连出紫线护网免疫劫持。',
    counterUnitIds: ['a2a', 'mcp', 'reflection'],
  },
  {
    id: 'boss_singularity',
    spriteKey: 'boss_singularity',
    name: '混沌奇点核心',
    aliases: ['第 16 关毕业终局 Boss'],
    category: 'boss',
    signatureLabel: '第 16 关 FINAL',
    bugTag: '全栈复合故障雪崩',
    enTag: 'Cascading System Collapse',
    inGameMechanic: '终极 Boss 集高幻觉盾、上下文黑洞、提示注入与二阶段全栈熵增于一体，全面检验整套体系。',
    realWorldBug: '真实生产级多智能体上线后，幻觉、上下文爆窗、工具异常与提示注入往往同时并发雪崩。',
    counterStrategy: '以全栈架构师为核心，协同 GRPO、GSSC、MCP 与 A2A 同时点亮四大架构总线稳健通关。',
    counterUnitIds: ['architect', 'grpo', 'gssc', 'a2a'],
  },
];

export const MONSTER_BESTIARY: MonsterBestiaryEntry[] = RAW_MONSTER_BESTIARY.map((entry) => ({
  ...entry,
  appearWaves: collectAppearWaves(entry.spriteKey),
}));
