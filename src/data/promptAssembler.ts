import { ITEMS } from './items';
import { ItemId, UnitDefinition } from '../types/game';

export interface AssembledPrompt {
  qualityTier: 'weak' | 'structured' | 'production';
  qualityLabel: string;
  hallucinationRiskText: string;
  fullPrompt: string;
  sections: { title: string; body: string; source: string }[];
}

/**
 * Dynamically turns a unit's equipped prompt items into a real, copyable
 * System Prompt (LangGPT + Anthropic XML style) so the player literally watches
 * a weak zero-shot prompt evolve into a production prompt as they equip items.
 */
export function assembleUnitPrompt(unit: UnitDefinition, items: ItemId[]): AssembledPrompt {
  if (items.length === 0) {
    return {
      qualityTier: 'weak',
      qualityLabel: '裸奔 Zero-Shot（易幻觉）',
      hallucinationRiskText: `基础幻觉偏斜 ${Math.round(unit.baseHallucination * 100)}%`,
      fullPrompt: `【未配置提示词模块 · 反面示例】\n${unit.weakPrompt}\n\n# 诊断：缺少角色边界、推理步骤、XML 数据隔离与反目标护栏，实战中极易触发幻觉偏斜或被注入劫持。`,
      sections: [
        {
          title: '裸奔提示词（建议拖入装备升级）',
          body: unit.weakPrompt,
          source: 'Zero-Shot Baseline',
        },
      ],
    };
  }

  const hasCombined = items.some((id) => !ITEMS[id].isBase);
  const sections = items.map((id) => {
    const def = ITEMS[id];
    return {
      title: def.promptBlockTitle,
      body: def.promptSnippet,
      source: def.sourceRepo,
    };
  });

  const header = `# Agent: ${unit.name} (${unit.enName}) — ${unit.chapter}`;
  const bodyLines = sections.map((s) => `${s.title}\n${s.body}`).join('\n\n');
  const footer = `<execution_contract>\n核心机制：${unit.skillName} — ${unit.skillDesc}\n</execution_contract>`;

  const qualityTier = hasCombined || items.length >= 2 ? 'production' : 'structured';
  const qualityLabel =
    qualityTier === 'production'
      ? '工业级结构化 Prompt（可一键复制复用）'
      : '进阶结构化 Prompt（再合一件成装质变）';

  const totalDelta = items.reduce((acc, id) => acc + (ITEMS[id].stats.hallucinationDelta ?? 0), 0);
  const effectiveHalluc = Math.max(0, Math.round((unit.baseHallucination + totalDelta) * 100));

  return {
    qualityTier,
    qualityLabel,
    hallucinationRiskText:
      effectiveHalluc === 0 ? '实证锁定 · 0% 幻觉偏斜' : `当前幻觉偏斜 ${effectiveHalluc}%`,
    fullPrompt: `${header}\n\n${bodyLines}\n\n${footer}`,
    sections,
  };
}
