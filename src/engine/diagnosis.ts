import { CombatRecording, PromptCommandOption, WaveDefinition } from '../types/game';
import { ActiveTraitStatus } from './synergy';

export interface DiagnosisItem {
  id: string;
  severity: 'critical' | 'warning';
  title: string;
  cause: string;
  fix: string;
  chapterRef: string;
}

/**
 * Pure telemetry analyzer: derives concrete Hello-Agents failure root causes
 * from real combat metrics so every defeat drives targeted architecture learning.
 */
export function diagnoseCombatResult(
  recording: CombatRecording,
  waveDef: WaveDefinition,
  activeTraits: ActiveTraitStatus[],
  activePromptCommand: PromptCommandOption | null,
): DiagnosisItem[] {
  const m = recording.metrics;
  const items: DiagnosisItem[] = [];

  if (activePromptCommand?.isTrap) {
    items.push({
      id: 'trap_prompt',
      severity: 'critical',
      title: `提示词踩坑：「${activePromptCommand.label}」拖垮全局`,
      cause: activePromptCommand.tacticalSummary,
      fix: '点「换卡调阵重测」，换选带结构边界、分步拆解或 GSSC 精选的提示词卡即可立刻改观。',
      chapterRef: 'Ch3 & Prompt 工程',
    });
  }

  if (m.overflowCount > 0 || m.peakContextLoad >= 75) {
    items.push({
      id: 'context_rot',
      severity: m.overflowCount > 0 ? 'critical' : 'warning',
      title:
        m.overflowCount > 0
          ? `上下文爆窗 ${m.overflowCount} 次，全队停顿掉蓝`
          : `上下文峰值达 ${m.peakContextLoad}%，触发 Context Rot 减速`,
      cause: '高噪音环境下未及时压缩窗口，导致全队攻速下降 35%、回蓝减半且幻觉飙升。',
      fix: '上阵 GSSC 压缩官并与主 C/RAG 相邻拉出琥珀色 GSSC 管道，或凑 2/4 上下文框架羁绊。',
      chapterRef: 'Ch9 上下文工程 (GSSC)',
    });
  }

  if (m.injectionsSucceeded > 0) {
    items.push({
      id: 'prompt_injection',
      severity: 'critical',
      title: `主 C 被提示注入劫持 ${m.injectionsSucceeded} 次倒戈`,
      cause: '输出核心缺少安全边界，被敌方恶意指令覆写系统规则并反打队友。',
      fix: '让 A2A 协作者紧贴主 C 拉出紫罗兰协同网，或合成「XML 隔离防注入墙 / 协议契约」。',
      chapterRef: 'Ch10 & Ch15 防提示注入',
    });
  }

  if (m.hallucinationRate >= 0.24) {
    items.push({
      id: 'hallucination',
      severity: m.hallucinationRate >= 0.36 ? 'critical' : 'warning',
      title: `幻觉偏斜高达 ${Math.round(m.hallucinationRate * 100)}%（有效输出严重流失）`,
      cause: '纯生成攻击撞上敌方幻觉护盾频繁空弹且降伤，缺少实证查证闭环。',
      fix: '将 ReAct/主 C 紧贴工具注册员、低代码编排师或 MCP 拉出青色工具总线，或上阵符号老兵/RAG/Judge 破盾。',
      chapterRef: 'Ch2/Ch4/Ch7/Ch8 实证查证',
    });
  }

  if (m.enemyHealedTotal >= 350 || m.timedOut) {
    items.push({
      id: 'enemy_regen',
      severity: m.timedOut ? 'critical' : 'warning',
      title: m.timedOut
        ? `超时未击溃（敌方累计回血 ${m.enemyHealedTotal}）`
        : `敌方持续回血 ${m.enemyHealedTotal} 拖垮输出`,
      cause: '缺少重伤减疗与定点集火，伤害被敌方回复与二阶段护盾抵消。',
      fix: '凑 2/4「实证执行官」挂 50%~75% 重伤减疗，并配 Plan-Solve 或 GRPO 集火秒核。',
      chapterRef: 'Ch4 Plan-Solve & Ch12 评估执行',
    });
  }

  if (m.frontlineDeathSec !== null && m.frontlineDeathSec <= 4.5 && m.winner === 'enemy') {
    items.push({
      id: 'weak_frontline',
      severity: 'warning',
      title: `前排仅坚持 ${m.frontlineDeathSec}s 即崩盘`,
      cause: '缺少高坦度护栏前排吸收敌方首轮与 Boss 溅射伤害，后排直接暴露。',
      fix: '凑 2/4「护栏先锋」获得开战护盾与嘲讽反伤，并给前排装「实证护盾 / 拒答护栏」。',
      chapterRef: 'Ch1 感知护栏 & Ch8 短期缓冲',
    });
  }

  const activeCount = activeTraits.filter((t) => t.activeTierIndex >= 0).length;
  if (items.length === 0 && m.winner === 'enemy') {
    if (m.busCount === 0 || activeCount < 2) {
      items.push({
        id: 'no_synergy_bus',
        severity: 'critical',
        title: `架构连线不足（总线 ${m.busCount} 条 · 激活羁绊 ${activeCount} 个）`,
        cause: '散兵游勇纯靠基础攻防无法对抗中高难波次与 Boss 二阶段。',
        fix: `按本关对策（${waveDef.recommendedCounters[0] ?? '凑双轴羁绊并相邻拉总线'}）重排站位并优先合出 2★ 核心。`,
        chapterRef: waveDef.chapter,
      });
    } else {
      items.push({
        id: 'power_gap',
        severity: 'warning',
        title: '核心星级或高阶羁绊尚未成型',
        cause: m.bossPhase2Count > 0 ? '敌方 Boss 进入二阶段后坦度与输出陡增，我方爆发不足。' : '整体星级与装备协同略逊于本波强度。',
        fix: '利用免费重打调整站位总线，优先合出 2★ 主 C 与 4 阶流派/职能羁绊再挑战。',
        chapterRef: waveDef.chapter,
      });
    }
  }

  return items.slice(0, 2);
}
