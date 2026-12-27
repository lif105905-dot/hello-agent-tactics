import { ArchitectureBusLink, BoardUnitInstance } from '../types/game';
import { areHexesAdjacent } from './hex';

export interface UnitBusBuffs {
  hasToolBus: boolean;
  hasGsscPipe: boolean;
  reflectorUid: string | null;
  hasA2AMesh: boolean;
  busCount: number;
}

const TOOL_PROVIDERS = new Set(['toolreg', 'lowcode', 'mcp', 'architect']);
const TOOL_CONSUMERS = new Set(['react', 'plansolve', 'rag', 'grpo', 'prompter', 'langgraph']);
const GSSC_PROVIDERS = new Set(['gssc', 'architect']);
const GSSC_CONSUMERS = new Set(['rag', 'workmem', 'episodic', 'plansolve', 'grpo', 'react', 'langgraph']);
const REFLECT_PROVIDERS = new Set(['reflection']);
const A2A_PROVIDERS = new Set(['a2a']);

/**
 * Pure topology analyzer: inspects hex adjacency on the player's board
 * to auto-wire live Architecture Buses (Tool Bus, GSSC Pipe, Reflect Arc, A2A Mesh).
 */
export function computeArchitectureBuses(boardUnits: BoardUnitInstance[]): {
  links: ArchitectureBusLink[];
  buffsByUid: Record<string, UnitBusBuffs>;
} {
  const onBoard = boardUnits.filter(
    (u): u is BoardUnitInstance & { location: { type: 'board'; row: number; col: number } } =>
      u.location.type === 'board',
  );

  const buffsByUid: Record<string, UnitBusBuffs> = {};
  for (const u of onBoard) {
    buffsByUid[u.uid] = {
      hasToolBus: false,
      hasGsscPipe: false,
      reflectorUid: null,
      hasA2AMesh: false,
      busCount: 0,
    };
  }

  const links: ArchitectureBusLink[] = [];
  const seenPairs = new Set<string>();

  for (let i = 0; i < onBoard.length; i++) {
    for (let j = i + 1; j < onBoard.length; j++) {
      const a = onBoard[i];
      const b = onBoard[j];
      const posA = { row: a.location.row, col: a.location.col };
      const posB = { row: b.location.row, col: b.location.col };
      if (!areHexesAdjacent(posA, posB)) continue;

      const pairKey = [a.uid, b.uid].sort().join(':');

      // 1. Tool Bus (Cyan): ToolReg/MCP/Architect <-> ReAct/PlanSolve/RAG/GRPO/Prompter
      if (
        (TOOL_PROVIDERS.has(a.defId) && TOOL_CONSUMERS.has(b.defId)) ||
        (TOOL_PROVIDERS.has(b.defId) && TOOL_CONSUMERS.has(a.defId))
      ) {
        const provider = TOOL_PROVIDERS.has(a.defId) ? a : b;
        const consumer = provider === a ? b : a;
        links.push({
          id: `tool_${pairKey}`,
          type: 'tool_bus',
          fromUid: provider.uid,
          toUid: consumer.uid,
          fromPos: { row: provider.location.row, col: provider.location.col },
          toPos: { row: consumer.location.row, col: consumer.location.col },
          label: '工具总线',
          effectText: '技能强制实证命中、100% 穿透幻觉护盾并 +15% 破甲伤',
        });
        buffsByUid[consumer.uid].hasToolBus = true;
        buffsByUid[consumer.uid].busCount += 1;
        buffsByUid[provider.uid].busCount += 1;
      }

      // 2. GSSC Context Pipe (Amber): GSSC/Architect <-> Memory/Carry
      if (
        (GSSC_PROVIDERS.has(a.defId) && GSSC_CONSUMERS.has(b.defId)) ||
        (GSSC_PROVIDERS.has(b.defId) && GSSC_CONSUMERS.has(a.defId))
      ) {
        const provider = GSSC_PROVIDERS.has(a.defId) ? a : b;
        const consumer = provider === a ? b : a;
        if (!seenPairs.has(`gssc_${pairKey}`)) {
          seenPairs.add(`gssc_${pairKey}`);
          links.push({
            id: `gssc_${pairKey}`,
            type: 'gssc_pipe',
            fromUid: consumer.uid,
            toUid: provider.uid,
            fromPos: { row: consumer.location.row, col: consumer.location.col },
            toPos: { row: provider.location.row, col: provider.location.col },
            label: 'GSSC 管道',
            effectText: '检索与技能噪音压缩 50%，并持续给相连核心 +18% 攻速',
          });
          buffsByUid[consumer.uid].hasGsscPipe = true;
          buffsByUid[consumer.uid].busCount += 1;
          buffsByUid[provider.uid].hasGsscPipe = true;
          buffsByUid[provider.uid].busCount += 1;
        }
      }

      // 3. Reflection Intercept Arc (Emerald): Reflection <-> Any non-Reflection ally
      if (
        (REFLECT_PROVIDERS.has(a.defId) && !REFLECT_PROVIDERS.has(b.defId)) ||
        (REFLECT_PROVIDERS.has(b.defId) && !REFLECT_PROVIDERS.has(a.defId))
      ) {
        const refUnit = REFLECT_PROVIDERS.has(a.defId) ? a : b;
        const ally = refUnit === a ? b : a;
        links.push({
          id: `reflect_${pairKey}`,
          type: 'reflect_arc',
          fromUid: refUnit.uid,
          toUid: ally.uid,
          fromPos: { row: refUnit.location.row, col: refUnit.location.col },
          toPos: { row: ally.location.row, col: ally.location.col },
          label: '反思拦截弧',
          effectText: '相邻队友触发幻觉偏斜时，空中拦截转为 150% 实证暴击！',
        });
        buffsByUid[ally.uid].reflectorUid = refUnit.uid;
        buffsByUid[ally.uid].busCount += 1;
        buffsByUid[refUnit.uid].busCount += 1;
      }

      // 4. A2A Collaboration Mesh (Violet): A2A <-> Any ally
      if (
        (A2A_PROVIDERS.has(a.defId) && !A2A_PROVIDERS.has(b.defId)) ||
        (A2A_PROVIDERS.has(b.defId) && !A2A_PROVIDERS.has(a.defId))
      ) {
        const a2aUnit = A2A_PROVIDERS.has(a.defId) ? a : b;
        const ally = a2aUnit === a ? b : a;
        links.push({
          id: `a2a_${pairKey}`,
          type: 'a2a_mesh',
          fromUid: a2aUnit.uid,
          toUid: ally.uid,
          fromPos: { row: a2aUnit.location.row, col: a2aUnit.location.col },
          toPos: { row: ally.location.row, col: ally.location.col },
          label: 'A2A 协同网',
          effectText: '共享护盾、+12% 伤害减免，且 100% 免疫提示注入劫持',
        });
        buffsByUid[ally.uid].hasA2AMesh = true;
        buffsByUid[ally.uid].busCount += 1;
        buffsByUid[a2aUnit.uid].hasA2AMesh = true;
        buffsByUid[a2aUnit.uid].busCount += 1;
      }
    }
  }

  return { links, buffsByUid };
}
