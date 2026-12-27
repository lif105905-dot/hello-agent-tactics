import { ITEMS } from '../data/items';
import { UNITS } from '../data/units';
import { WAVES } from '../data/waves';
import {
  BoardUnitInstance,
  CombatFrame,
  CombatMetrics,
  CombatRecording,
  CombatUnitSnapshot,
  ItemId,
  MilestoneTraceEvent,
  PromptCommandOption,
  VisualEffectEvent,
} from '../types/game';
import { findNextStep, hexDistance, hexKey } from './hex';
import { createMulberry32 } from './shop';
import { getActiveTraitMap } from './synergy';
import { computeArchitectureBuses, UnitBusBuffs } from './wiring';

export const COMBAT_DT = 0.05; // 20Hz fixed logic step
export const MAX_COMBAT_TICKS = 600; // 30s hard cap (zero deadlock guarantee)

interface SimUnit {
  uid: string;
  defId: string;
  name: string;
  icon: string;
  color: string;
  team: 'player' | 'enemy';
  star: 1 | 2 | 3;
  isBoss: boolean;
  isSummon: boolean;
  phase2Triggered: boolean;
  row: number;
  col: number;
  x: number;
  y: number;
  moveFromRow: number;
  moveFromCol: number;
  moveProgress: number; // 1 = arrived
  hp: number;
  maxHp: number;
  shield: number;
  atk: number;
  ap: number;
  armor: number;
  attackSpeed: number;
  range: number;
  mana: number;
  maxMana: number;
  critChance: number;
  baseHallucination: number;
  hallucinationShield: number;
  contextNoisePerSec: number;
  promptInjectInterval: number;
  promptInjectCooldown: number;
  regenPerSec: number;
  attackCooldown: number;
  alive: boolean;
  vulnerableTicks: number;
  hijackedTicks: number;
  stunTicks: number;
  grievousTicks: number;
  castingTicks: number;
  reactPhase: 0 | 1 | 2 | 3;
  items: ItemId[];
  bus: UnitBusBuffs;
  antiInject: boolean;
  groundingSaveUsed: boolean;
  leastToMostStacks: number;
  episodicStacks: number;
  castCount: number;
  damageDealt: number;
  skillName: string;
}

export interface CombatSimulationInput {
  boardUnits: BoardUnitInstance[];
  wave: number;
  augments: string[];
  promptCommand: PromptCommandOption | null;
  winsSoFar: number;
  seed?: number;
}

const STAR_HP_MULT: Record<1 | 2 | 3, number> = { 1: 1.0, 2: 1.72, 3: 2.85 };
const STAR_DMG_MULT: Record<1 | 2 | 3, number> = { 1: 1.0, 2: 1.52, 3: 2.35 };

function unitHasTrait(u: SimUnit, trait: string): boolean {
  if (u.isSummon) return trait === 'protocol' || trait === 'vanguard';
  return Boolean(UNITS[u.defId]?.traits.includes(trait as never));
}

export function simulateCombat(input: CombatSimulationInput): CombatRecording {
  const { boardUnits, wave, augments, promptCommand, winsSoFar } = input;
  const seed = input.seed ?? (wave * 7919 + boardUnits.length * 131 + 42);
  const rng = createMulberry32(seed);

  const waveDef = WAVES[Math.min(WAVES.length - 1, Math.max(0, wave - 1))];
  const traitTiers = getActiveTraitMap(boardUnits);
  const { links: busLinks, buffsByUid } = computeArchitectureBuses(boardUnits);

  const augSet = new Set(augments);
  const hasLowTemp = augSet.has('low_temp_det');
  const hasReactOverclock = augSet.has('react_overclock');
  const hasMemPersist = augSet.has('memory_persist');
  const hasTokenBudget = augSet.has('token_budget_ctrl');
  const hasMcpEco = augSet.has('mcp_ecosystem');
  const hasSftStart = augSet.has('sft_cold_start');
  const hasGaia = augSet.has('gaia_benchmark');

  const activeTraitCount = Object.values(traitTiers).filter((t) => t > 0).length;
  const busAmp = traitTiers.orchestrator >= 1 ? 1.65 : 1;

  const units: SimUnit[] = [];

  // Build Player SimUnits
  const deployed = boardUnits.filter(
    (u): u is BoardUnitInstance & { location: { type: 'board'; row: number; col: number } } =>
      u.location.type === 'board',
  );

  let teamContextReduction = 0;
  if (traitTiers.context === 1) teamContextReduction += 0.25;
  if (traitTiers.context >= 2) teamContextReduction += 0.45;
  if (hasTokenBudget) teamContextReduction += 0.3;

  for (const inst of deployed) {
    const def = UNITS[inst.defId];
    if (!def) continue;

    const bus = buffsByUid[inst.uid] ?? {
      hasToolBus: false,
      hasGsscPipe: false,
      reflectorUid: null,
      hasA2AMesh: false,
      busCount: 0,
    };

    let maxHp = Math.round(def.maxHp * STAR_HP_MULT[inst.star]);
    let atk = Math.round(def.atk * STAR_DMG_MULT[inst.star]);
    let ap = def.ap;
    let armor = def.armor;
    let attackSpeed = def.attackSpeed;
    let maxMana = def.maxMana;
    let startMana = def.startMana;
    let critChance = 0.12;
    let baseHalluc = def.baseHallucination;
    let shield = 0;
    let antiInject = bus.hasA2AMesh || Boolean(promptCommand?.modifiers.antiInject);

    // Persistent bonuses
    if (inst.defId === 'episodic' && inst.episodicStacks > 0) {
      maxHp += inst.episodicStacks * 105;
      atk += inst.episodicStacks * 13;
    }
    if (hasMemPersist && winsSoFar > 0) {
      maxHp += winsSoFar * 75;
      atk += winsSoFar * 9;
    }

    // Item stats
    let maxManaPct = 0;
    for (const itemId of inst.items) {
      const st = ITEMS[itemId]?.stats;
      if (!st) continue;
      if (st.hp) maxHp += st.hp;
      if (st.atk) atk += st.atk;
      if (st.ap) ap += st.ap;
      if (st.armor) armor += st.armor;
      if (st.attackSpeed) attackSpeed *= 1 + st.attackSpeed;
      if (st.startMana) startMana += st.startMana;
      if (st.maxManaPct) maxManaPct += st.maxManaPct;
      if (st.critChance) critChance += st.critChance;
      if (st.hallucinationDelta) baseHalluc += st.hallucinationDelta;
      if (st.contextReduction) teamContextReduction += st.contextReduction * 0.5;
      if (st.antiInject) antiInject = true;
      if (itemId === 'xml_firewall') shield += 320;
    }

    // Dual-axis Traits, Augments, Buses & Prompt Command
    if (traitTiers.context === 1) maxManaPct -= 0.15;
    if (traitTiers.context >= 2) maxManaPct -= 0.3;
    if (traitTiers.paradigm >= 2) baseHalluc -= 0.15;
    if (traitTiers.alignment >= 2) baseHalluc -= 0.2;

    if (traitTiers.vanguard >= 1 && def.traits.includes('vanguard')) {
      shield += traitTiers.vanguard >= 2 ? 520 : 260;
    } else if (traitTiers.vanguard >= 2) {
      shield += 260;
    }

    if (traitTiers.caster >= 1 && def.traits.includes('caster')) {
      critChance += traitTiers.caster >= 2 ? 0.25 : 0.15;
    }

    if (hasLowTemp) {
      baseHalluc -= 0.15;
      critChance += 0.15;
    }
    if (hasReactOverclock && def.traits.includes('paradigm')) {
      attackSpeed *= 1.12;
    }
    if (hasSftStart) startMana += 25;
    if (bus.hasGsscPipe) attackSpeed *= 1 + 0.18 * busAmp;
    if (bus.hasA2AMesh) shield += 160 * busAmp;
    if (promptCommand) {
      baseHalluc += promptCommand.modifiers.hallucinationDelta;
      startMana += promptCommand.modifiers.startManaBonus;
    }

    maxMana = Math.max(35, Math.round(maxMana * (1 + Math.max(-0.45, maxManaPct))));
    const cappedStartMana = Math.min(Math.floor(maxMana * 0.62), startMana);

    units.push({
      uid: inst.uid,
      defId: inst.defId,
      name: def.name,
      icon: def.icon,
      color: def.color,
      team: 'player',
      star: inst.star,
      isBoss: false,
      isSummon: false,
      phase2Triggered: false,
      row: inst.location.row,
      col: inst.location.col,
      x: inst.location.col,
      y: inst.location.row,
      moveFromRow: inst.location.row,
      moveFromCol: inst.location.col,
      moveProgress: 1,
      hp: maxHp,
      maxHp,
      shield,
      atk,
      ap,
      armor,
      attackSpeed,
      range: def.range,
      mana: cappedStartMana,
      maxMana,
      critChance: Math.min(0.95, critChance),
      baseHallucination: Math.min(0.7, Math.max(0, baseHalluc)),
      hallucinationShield: 0,
      contextNoisePerSec: 0,
      promptInjectInterval: 0,
      promptInjectCooldown: 999,
      regenPerSec: 0,
      attackCooldown: 0.2 + rng() * 0.25,
      alive: true,
      vulnerableTicks: 0,
      hijackedTicks: 0,
      stunTicks: 0,
      grievousTicks: 0,
      castingTicks: 0,
      reactPhase: 0,
      items: [...inst.items],
      bus,
      antiInject,
      groundingSaveUsed: false,
      leastToMostStacks: 0,
      episodicStacks: inst.episodicStacks,
      castCount: 0,
      damageDealt: 0,
      skillName: def.skillName,
    });
  }

  // Protocol 4: Summon an A2A Collaborative Sub-Agent on an open player hex!
  let summonedDrone: SimUnit | null = null;
  if (traitTiers.protocol >= 2 && deployed.length > 0) {
    const occupiedPlayerHexes = new Set(units.map((u) => hexKey(u.row, u.col)));
    let spawnCoord: { row: number; col: number } | null = null;
    for (const r of [2, 3]) {
      for (const c of [2, 3, 1, 4, 0, 5]) {
        if (!occupiedPlayerHexes.has(hexKey(r, c))) {
          spawnCoord = { row: r, col: c };
          break;
        }
      }
      if (spawnCoord) break;
    }
    if (spawnCoord) {
      const droneHp = 820 + wave * 120;
      summonedDrone = {
        uid: 'summon_a2a',
        defId: 'a2a_drone',
        name: 'A2A 协作子代理',
        icon: '🤖',
        color: '#a78bfa',
        team: 'player',
        star: 2,
        isBoss: false,
        isSummon: true,
        phase2Triggered: false,
        row: spawnCoord.row,
        col: spawnCoord.col,
        x: spawnCoord.col,
        y: spawnCoord.row,
        moveFromRow: spawnCoord.row,
        moveFromCol: spawnCoord.col,
        moveProgress: 1,
        hp: droneHp,
        maxHp: droneHp,
        shield: 260,
        atk: 62 + wave * 6,
        ap: 100,
        armor: 36,
        attackSpeed: 0.92,
        range: 2,
        mana: 20,
        maxMana: 70,
        critChance: 0.18,
        baseHallucination: 0.02,
        hallucinationShield: 0,
        contextNoisePerSec: 0,
        promptInjectInterval: 0,
        promptInjectCooldown: 999,
        regenPerSec: 0,
        attackCooldown: 0.3,
        alive: true,
        vulnerableTicks: 0,
        hijackedTicks: 0,
        stunTicks: 0,
        grievousTicks: 0,
        castingTicks: 0,
        reactPhase: 0,
        items: [],
        bus: { hasToolBus: true, hasGsscPipe: false, reflectorUid: null, hasA2AMesh: true, busCount: 1 },
        antiInject: true,
        groundingSaveUsed: false,
        leastToMostStacks: 0,
        episodicStacks: 0,
        castCount: 0,
        damageDealt: 0,
        skillName: '子代理协同护盾',
      };
      // Share anti-inject & shield with adjacent allies
      for (const ally of units) {
        if (ally.team === 'player' && hexDistance(summonedDrone, ally) === 1) {
          ally.antiInject = true;
          ally.shield += 150;
        }
      }
      units.push(summonedDrone);
    }
  }

  // Protocol contract item adjacency shield/mitigation bonus
  for (const u of units) {
    if (u.team === 'player' && u.items.includes('protocol_contract')) {
      for (const ally of units) {
        if (ally.team === 'player' && ally.uid !== u.uid && hexDistance(u, ally) === 1) {
          ally.shield += 180;
          ally.antiInject = true;
        }
      }
    }
  }

  // Build Enemy SimUnits
  for (const spec of waveDef.enemies) {
    units.push({
      uid: spec.id,
      defId: spec.id,
      name: spec.name,
      icon: spec.icon,
      color: spec.color,
      team: 'enemy',
      star: spec.isBoss ? 3 : 1,
      isBoss: Boolean(spec.isBoss),
      isSummon: false,
      phase2Triggered: false,
      row: spec.row,
      col: spec.col,
      x: spec.col,
      y: spec.row,
      moveFromRow: spec.row,
      moveFromCol: spec.col,
      moveProgress: 1,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      shield: 0,
      atk: spec.atk,
      ap: 100,
      armor: spec.armor,
      attackSpeed: spec.attackSpeed,
      range: spec.range,
      mana: 15,
      maxMana: spec.maxMana,
      critChance: 0.08,
      baseHallucination: 0,
      hallucinationShield: spec.hallucinationShield ?? 0,
      contextNoisePerSec: spec.contextNoisePerSec ?? 0,
      promptInjectInterval: spec.promptInjectInterval ?? 0,
      promptInjectCooldown: spec.promptInjectInterval ? Math.min(1.6, spec.promptInjectInterval * 0.35) : 999,
      regenPerSec: spec.regenPerSec ?? 0,
      attackCooldown: 0.3 + rng() * 0.22,
      alive: true,
      vulnerableTicks: 0,
      hijackedTicks: 0,
      stunTicks: 0,
      grievousTicks: 0,
      castingTicks: 0,
      reactPhase: 0,
      items: [],
      bus: { hasToolBus: false, hasGsscPipe: false, reflectorUid: null, hasA2AMesh: false, busCount: 0 },
      antiInject: false,
      groundingSaveUsed: false,
      leastToMostStacks: 0,
      episodicStacks: 0,
      castCount: 0,
      damageDealt: 0,
      skillName: spec.skillName,
    });
  }

  const frames: CombatFrame[] = [];
  const traces: MilestoneTraceEvent[] = [];
  let vfxSeq = 0;
  let traceSeq = 0;
  let contextLoad = 12; // starts clean at 12%
  let contextOverflowTicks = 0;
  let contextScavengeCd = 0;
  let contextHasteTicks = 0;
  let alignmentStacks = 0;
  let paradigmApBonus = 0;
  let memoryTimeBonus = 0;
  let memoryReviveUsed = false;

  // Metrics
  let totalAttacks = 0;
  let hallucinatedCount = 0;
  let groundedCrits = 0;
  let peakContextLoad = contextLoad;
  let overflowCount = 0;
  let reflectionsTriggered = 0;
  let injectionsBlocked = 0;
  let injectionsSucceeded = 0;
  let enemyHealedTotal = 0;
  let bossPhase2Count = 0;
  let traitProcs = summonedDrone ? 1 : 0;
  let frontlineDeathSec: number | null = null;

  const contextRateMult = Math.max(
    0.25,
    (1 - Math.min(0.68, teamContextReduction)) * (promptCommand?.modifiers.contextRateMult ?? 1),
  );
  const promptDmgMult = promptCommand?.modifiers.damageMult ?? 1;

  const pushTrace = (
    tick: number,
    category: MilestoneTraceEvent['category'],
    actor: SimUnit,
    summary: string,
    detail: string,
  ) => {
    if (traces.length >= 30) return;
    traces.push({
      id: `tr_${++traceSeq}`,
      tick,
      timeSec: Number((tick * COMBAT_DT).toFixed(1)),
      category,
      actorUid: actor.uid,
      actorName: actor.name,
      unitDefId: actor.team === 'player' && !actor.isSummon ? actor.defId : undefined,
      summary,
      detail,
    });
  };

  const addContext = (delta: number, tick: number, frameVfx: VisualEffectEvent[], source?: SimUnit) => {
    const adjusted = delta > 0 ? delta * contextRateMult : delta;
    contextLoad = Math.max(0, Math.min(100, contextLoad + adjusted));
    if (contextLoad > peakContextLoad) peakContextLoad = contextLoad;

    if (contextLoad >= 100 && contextOverflowTicks <= 0) {
      overflowCount += 1;
      contextOverflowTicks = 52; // 2.6s stall
      contextLoad = 68;
      for (const p of units) {
        if (p.team === 'player' && p.alive) {
          p.mana = Math.max(0, Math.round(p.mana * 0.5));
          const burn = Math.round(p.maxHp * 0.08);
          p.hp = Math.max(1, p.hp - burn);
        }
      }
      const victim = units.find((u) => u.team === 'player' && u.alive);
      if (victim) {
        pushTrace(
          tick,
          'Context',
          source ?? victim,
          'CONTEXT OVERFLOW 爆窗！全队停顿 2.6s 并灼烧血量与法力',
          '上下文负荷冲破 100%，触发窗口截断卡顿；上阵 GSSC 压缩官、拉琥珀色管道或凑 4 上下文框架可根治。',
        );
        frameVfx.push({
          id: `vfx_${++vfxSeq}`,
          tick,
          kind: 'float_text',
          fromX: 2.5,
          fromY: 2.2,
          toX: 2.5,
          toY: 1.7,
          color: '#fb7185',
          text: 'CONTEXT OVERFLOW!',
        });
      }
    }
  };

  const attemptPromptInjection = (
    caster: SimUnit,
    tick: number,
    frameVfx: VisualEffectEvent[],
    maxTargets = 1,
  ) => {
    const candidates = units
      .filter((p) => p.alive && p.team === 'player' && p.hijackedTicks <= 0)
      .sort((a, b) => (a.antiInject ? 1 : 0) - (b.antiInject ? 1 : 0) || b.atk - a.atk)
      .slice(0, maxTargets);

    for (const victim of candidates) {
      if (victim.antiInject) {
        injectionsBlocked += 1;
        frameVfx.push({
          id: `vfx_${++vfxSeq}`,
          tick,
          kind: 'inject_blocked',
          fromX: caster.x,
          fromY: caster.y,
          toX: victim.x,
          toY: victim.y,
          color: '#34d399',
          text: '🛡️ 注入已拦截',
        });
        pushTrace(
          tick,
          'Security',
          victim,
          `成功拦截 ${caster.name} 的 Prompt Injection 劫持！`,
          'XML 防注入墙 / A2A 协同网守住了系统指令优先级，防止核心反水。',
        );
      } else {
        injectionsSucceeded += 1;
        victim.hijackedTicks = 56; // 2.8s friendly fire!
        frameVfx.push({
          id: `vfx_${++vfxSeq}`,
          tick,
          kind: 'inject_hijack',
          fromX: caster.x,
          fromY: caster.y,
          toX: victim.x,
          toY: victim.y,
          color: '#f43f5e',
          text: '⚠️ 提示注入反水!',
        });
        pushTrace(
          tick,
          'Security',
          victim,
          `${victim.name} 遭到 Prompt Injection 劫持反水 2.8 秒！`,
          '未配置 XML 防注入墙或 A2A 协同网，外部恶意文本覆写了系统规则。',
        );
      }
    }
  };

  const triggerBossPhase2 = (boss: SimUnit, tick: number, frameVfx: VisualEffectEvent[]) => {
    boss.phase2Triggered = true;
    bossPhase2Count += 1;
    const barrier = Math.round(boss.maxHp * 0.18);
    boss.shield += barrier;
    boss.attackSpeed *= 1.18;

    let phaseMsg = 'Boss 狂暴护盾激活！';
    if (wave <= 4) {
      boss.hallucinationShield = Math.max(boss.hallucinationShield, 0.55);
      boss.regenPerSec += 55;
      phaseMsg = '二阶段：幻觉迷宫重启 + 高额回血！';
    } else if (wave <= 8) {
      boss.hallucinationShield = Math.max(boss.hallucinationShield, 0.58);
      boss.regenPerSec += 45;
      addContext(18, tick, frameVfx, boss);
      phaseMsg = '二阶段：记忆抹除盾 58% + 噪音涌入！';
    } else if (wave <= 12) {
      boss.hallucinationShield = Math.max(boss.hallucinationShield, 0.65);
      addContext(24, tick, frameVfx, boss);
      phaseMsg = '二阶段：刷榜伪证壁垒 + 上下文冲击！';
    } else if (wave === 13) {
      boss.hallucinationShield = Math.max(boss.hallucinationShield, 0.58);
      addContext(22, tick, frameVfx, boss);
      phaseMsg = '二阶段：行程雪崩冲突！';
    } else if (wave === 14) {
      boss.hallucinationShield = Math.max(boss.hallucinationShield, 0.7);
      addContext(28, tick, frameVfx, boss);
      phaseMsg = '二阶段：70% 深研伪证网 + 文献海啸！';
    } else if (wave === 15) {
      addContext(24, tick, frameVfx, boss);
      attemptPromptInjection(boss, tick, frameVfx, 2);
      phaseMsg = '二阶段：双目标提示注入劫持！';
    } else {
      boss.hallucinationShield = Math.max(boss.hallucinationShield, 0.65);
      boss.regenPerSec += 110;
      addContext(30, tick, frameVfx, boss);
      attemptPromptInjection(boss, tick, frameVfx, 2);
      phaseMsg = '终局二阶段：全栈熵增狂暴！';
    }

    frameVfx.push({
      id: `vfx_${++vfxSeq}`,
      tick,
      kind: 'boss_phase2',
      fromX: boss.x,
      fromY: boss.y,
      toX: boss.x,
      toY: boss.y,
      color: '#f43f5e',
      text: `🔥 ${phaseMsg}`,
    });
    pushTrace(
      tick,
      'Align',
      boss,
      `${boss.name} 血量跌破 50% -> ${phaseMsg}`,
      'Boss 二阶段强化该章节核心难题，检验阵容羁绊、总线与克制手段是否扎实。',
    );
  };

  const applyDamage = (
    attacker: SimUnit,
    target: SimUnit,
    rawDmg: number,
    isTrueDamage: boolean,
    isGrounded: boolean,
    tick: number,
    frameVfx: VisualEffectEvent[],
    labelPrefix = '',
    isSecondary = false,
  ): number => {
    if (!target.alive) return 0;

    let dmg = rawDmg;

    // Player global damage modifiers
    if (attacker.team === 'player') {
      dmg *= promptDmgMult;
      if (attacker.bus.hasToolBus) dmg *= 1 + 0.15 * busAmp;
      if (hasMcpEco && attacker.bus.busCount > 0) dmg *= 1.15;
      if (hasGaia && target.isBoss) dmg *= 1.22;
      if (alignmentStacks > 0) {
        const perStack = traitTiers.alignment >= 2 ? 0.14 : 0.08;
        dmg *= 1 + Math.min(0.65, alignmentStacks * perStack);
      }
      if (memoryTimeBonus > 0) dmg *= 1 + memoryTimeBonus;
      if (attacker.leastToMostStacks > 0) dmg *= 1 + attacker.leastToMostStacks * 0.15;

      // Ungrounded attack grazing a Hallucination Shield deals 25% less damage
      if (!isGrounded && target.hallucinationShield > 0) {
        dmg *= 0.75;
      }

      // Grounded Executor trait: Grievous Wounds + bonus pierce true damage
      if (traitTiers.executor >= 1 && unitHasTrait(attacker, 'executor')) {
        target.grievousTicks = Math.max(target.grievousTicks, 80);
        if (!isSecondary) {
          const bonusPct =
            traitTiers.executor >= 2
              ? target.hallucinationShield > 0
                ? 0.3
                : 0.18
              : 0.12;
          dmg *= 1 + bonusPct;
        }
      }
    }

    // Vulnerability & mitigation
    if (target.vulnerableTicks > 0) dmg *= 1.3;
    if (target.bus.hasA2AMesh) dmg *= traitTiers.orchestrator >= 1 ? 0.78 : 0.88;
    if (target.team === 'player' && traitTiers.vanguard >= 2 && unitHasTrait(target, 'vanguard')) {
      dmg *= 0.85;
    }
    if (!isTrueDamage) {
      const mitigation = 100 / (100 + Math.max(0, target.armor));
      dmg *= mitigation;
    }

    // Crit roll
    const isCrit =
      !isSecondary &&
      isGrounded &&
      (rng() < attacker.critChance || attacker.items.includes('self_consistency'));
    if (isCrit) {
      let critMult = traitTiers.paradigm >= 2 ? 1.5 : 1.32;
      if (attacker.team === 'player' && traitTiers.caster >= 2 && unitHasTrait(attacker, 'caster')) {
        critMult += 0.35;
      }
      dmg *= critMult;
      if (attacker.team === 'player') groundedCrits += 1;
    }

    const finalDmg = Math.max(1, Math.round(dmg));
    let remaining = finalDmg;

    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, remaining);
      target.shield -= absorbed;
      remaining -= absorbed;
    }
    target.hp = Math.max(0, target.hp - remaining);
    attacker.damageDealt += finalDmg;

    // Target gains mana on taking damage
    target.mana = Math.min(target.maxMana, target.mana + 3);

    // Floating damage text
    frameVfx.push({
      id: `vfx_${++vfxSeq}`,
      tick,
      kind: 'float_text',
      fromX: target.x,
      fromY: target.y,
      toX: target.x,
      toY: target.y - 0.35,
      color: isTrueDamage ? '#22d3ee' : isCrit ? '#fbbf24' : '#f8fafc',
      text: `${labelPrefix}${isCrit ? '⚡' : ''}${finalDmg}`,
    });

    // Vanguard 2/4 deterministic thorns reflect!
    if (
      !isSecondary &&
      target.team === 'player' &&
      attacker.team === 'enemy' &&
      attacker.alive &&
      traitTiers.vanguard >= 1 &&
      unitHasTrait(target, 'vanguard')
    ) {
      const thorns = traitTiers.vanguard >= 2 ? 65 : 30;
      applyDamage(target, attacker, thorns, true, true, tick, frameVfx, '🛡️', true);
    }

    // Grounding Guardrail emergency save (<40% HP)
    if (
      target.alive &&
      target.hp > 0 &&
      target.hp / target.maxHp < 0.4 &&
      target.items.includes('grounding_guardrail') &&
      !target.groundingSaveUsed
    ) {
      target.groundingSaveUsed = true;
      const heal = Math.round(target.maxHp * 0.35);
      target.hp = Math.min(target.maxHp, target.hp + heal);
      target.vulnerableTicks = 0;
      target.hijackedTicks = 0;
      frameVfx.push({
        id: `vfx_${++vfxSeq}`,
        tick,
        kind: 'heal',
        fromX: target.x,
        fromY: target.y,
        toX: target.x,
        toY: target.y,
        color: '#34d399',
        text: `+${heal} 护栏净化`,
      });
    }

    // Boss Phase 2 Enrage check at <= 50% HP
    if (
      target.isBoss &&
      target.alive &&
      target.hp > 0 &&
      !target.phase2Triggered &&
      target.hp / target.maxHp <= 0.5
    ) {
      triggerBossPhase2(target, tick, frameVfx);
    }

    // Alignment 4: Rubric Execution below 18% (22% unshielded; Boss capped at 10%)
    if (
      !isSecondary &&
      attacker.team === 'player' &&
      target.team === 'enemy' &&
      target.alive &&
      target.hp > 0 &&
      traitTiers.alignment >= 2 &&
      unitHasTrait(attacker, 'alignment')
    ) {
      const execThreshold = target.isBoss ? 0.1 : target.hallucinationShield <= 0 ? 0.22 : 0.18;
      if (target.hp / target.maxHp <= execThreshold) {
        const execDmg = target.hp;
        target.hp = 0;
        attacker.damageDealt += execDmg;
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + 160);
        traitProcs += 1;
        frameVfx.push({
          id: `vfx_${++vfxSeq}`,
          tick,
          kind: 'trait_proc',
          fromX: target.x,
          fromY: target.y,
          toX: target.x,
          toY: target.y,
          color: '#fb7185',
          text: '⚖️ 终审处决!',
        });
        pushTrace(
          tick,
          'Align',
          attacker,
          `4 评估对齐触发终审处决，直接斩杀 ${target.name}！`,
          'LLM-as-a-Judge 配合 GRPO 对齐机制在终审线果断收敛收尾。',
        );
      }
    }

    if (target.hp <= 0) {
      // Memory 4: Episodic Revive for the first fallen player unit!
      if (
        target.team === 'player' &&
        !target.isSummon &&
        traitTiers.memory >= 2 &&
        !memoryReviveUsed
      ) {
        memoryReviveUsed = true;
        traitProcs += 1;
        target.hp = Math.round(target.maxHp * 0.45);
        target.shield += 220;
        target.mana = target.maxMana;
        target.vulnerableTicks = 0;
        target.hijackedTicks = 0;
        frameVfx.push({
          id: `vfx_${++vfxSeq}`,
          tick,
          kind: 'revive',
          fromX: target.x,
          fromY: target.y,
          toX: target.x,
          toY: target.y,
          color: '#34d399',
          text: '🗂️ 记忆复现!',
        });
        pushTrace(
          tick,
          'Reflect',
          target,
          `4 记忆检索激活「情景记忆复现」，${target.name} 满蓝带盾复活！`,
          '长期情景记忆持久化保留核心状态快照，避免单点故障彻底归零。',
        );
        return finalDmg;
      }

      target.alive = false;
      if (target.team === 'player' && frontlineDeathSec === null) {
        frontlineDeathSec = Number((tick * COMBAT_DT).toFixed(1));
      }

      if (attacker.items.includes('least_to_most')) {
        attacker.leastToMostStacks += 1;
        attacker.attackSpeed *= 1.15;
      }

      // Caster 2/4 mana surge on any enemy takedown!
      if (target.team === 'enemy' && traitTiers.caster >= 1) {
        for (const ally of units) {
          if (ally.alive && ally.team === 'player' && unitHasTrait(ally, 'caster')) {
            const gain = traitTiers.caster >= 2 ? Math.round(ally.maxMana * 0.45) : 24;
            ally.mana = Math.min(ally.maxMana, ally.mana + gain);
          }
        }
        traitProcs += 1;
      }
    }

    return finalDmg;
  };

  const getHostiles = (u: SimUnit): SimUnit[] => {
    const enemyTeam = u.hijackedTicks > 0 ? u.team : u.team === 'player' ? 'enemy' : 'player';
    return units.filter((other) => other.alive && other.uid !== u.uid && other.team === enemyTeam);
  };

  const pickTarget = (u: SimUnit): SimUnit | null => {
    const hostiles = getHostiles(u);
    if (hostiles.length === 0) return null;

    // Vanguard 2/4 taunt: enemies prioritize nearby living Vanguards inside range
    if (u.team === 'enemy' && traitTiers.vanguard >= 1) {
      const vanguardsInRange = hostiles.filter(
        (h) => unitHasTrait(h, 'vanguard') && hexDistance(u, h) <= Math.max(u.range, 2),
      );
      if (vanguardsInRange.length > 0) {
        vanguardsInRange.sort((a, b) => hexDistance(u, a) - hexDistance(u, b));
        return vanguardsInRange[0];
      }
    }

    // Least-to-Most or Focus Low HP command prefers low-HP targets within reach
    if (
      u.team === 'player' &&
      (u.items.includes('least_to_most') || promptCommand?.modifiers.focusLowHp)
    ) {
      const inRange = hostiles.filter((h) => hexDistance(u, h) <= u.range);
      if (inRange.length > 0) {
        inRange.sort((a, b) => a.hp - b.hp);
        return inRange[0];
      }
    }

    // Default: nearest hostile (tie-break lowest HP)
    hostiles.sort((a, b) => {
      const d = hexDistance(u, a) - hexDistance(u, b);
      if (d !== 0) return d;
      return a.hp - b.hp;
    });
    return hostiles[0];
  };

  const castPlayerSkill = (
    u: SimUnit,
    target: SimUnit,
    tick: number,
    frameVfx: VisualEffectEvent[],
    isEcho = false,
  ) => {
    const apMult = (u.ap + paradigmApBonus) / 100;
    const starMult = 1 + (STAR_DMG_MULT[u.star] - 1) * 0.7;
    const hasLangGpt = u.items.includes('langgpt_persona');
    const echoScale = isEcho ? 0.65 : 1.0;
    const skillAmp = apMult * starMult * (hasLangGpt ? 1.28 : 1.0) * 0.72 * echoScale;
    const enemies = units.filter((e) => e.alive && e.team === 'enemy');
    const allies = units.filter((a) => a.alive && a.team === 'player');

    if (enemies.length === 0) return;
    u.castingTicks = 8;

    switch (u.defId) {
      case 'a2a_drone': {
        const lowAlly = [...allies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        if (lowAlly) {
          lowAlly.shield += 180;
          lowAlly.antiInject = true;
        }
        applyDamage(u, target, 145 * skillAmp, true, true, tick, frameVfx, '🤖');
        break;
      }
      case 'sensor': {
        const shieldAmt = Math.round(230 * skillAmp);
        u.shield += shieldAmt;
        target.vulnerableTicks = Math.max(target.vulnerableTicks, 85);
        frameVfx.push({
          id: `vfx_${++vfxSeq}`,
          tick,
          kind: 'shield',
          fromX: u.x,
          fromY: u.y,
          toX: u.x,
          toY: u.y,
          color: '#38bdf8',
          text: `+${shieldAmt} 感知盾`,
        });
        pushTrace(tick, 'Thought', u, `环境感知护盾 +${shieldAmt}，标记 ${target.name} 弱点`, 'Perceive -> 暴露敌方脆弱状态使全队集火增伤。');
        break;
      }
      case 'symbolic': {
        const shieldAmt = Math.round(220 * skillAmp);
        u.shield += shieldAmt;
        target.hallucinationShield = Math.max(0, target.hallucinationShield - 0.25);
        applyDamage(u, target, 155 * skillAmp, true, true, tick, frameVfx, '📐');
        frameVfx.push({
          id: `vfx_${++vfxSeq}`,
          tick,
          kind: 'grounded_crit',
          fromX: u.x,
          fromY: u.y,
          toX: target.x,
          toY: target.y,
          color: '#ef4444',
          text: '规则破盾',
        });
        pushTrace(tick, 'Align', u, `专家规则裁决对 ${target.name} 造成零幻觉真伤并削减 25% 幻觉盾`, 'Ch2 符号主义：确定性逻辑推理零幻觉，稳健破除虚幻防线。');
        break;
      }
      case 'lowcode': {
        applyDamage(u, target, 175 * skillAmp, true, true, tick, frameVfx, '🧩');
        for (const a of allies) {
          if (a.uid !== u.uid && hexDistance(u, a) === 1) {
            a.mana = Math.min(a.maxMana, a.mana + 24);
            a.shield += Math.round(135 * skillAmp);
          }
        }
        frameVfx.push({
          id: `vfx_${++vfxSeq}`,
          tick,
          kind: 'grounded_crit',
          fromX: u.x,
          fromY: u.y,
          toX: target.x,
          toY: target.y,
          color: '#f97316',
          text: '节点充蓝',
        });
        pushTrace(tick, 'ToolCall', u, `低代码工作流串联节点打击 ${target.name}，并为相邻队友充蓝 +24`, 'Ch5 低代码平台：可视化节点快速编排模型与插件协同。');
        break;
      }
      case 'langgraph': {
        const chainTargets = [...enemies]
          .sort((a, b) => hexDistance(u, a) - hexDistance(u, b))
          .slice(0, 3);
        for (const ct of chainTargets) {
          applyDamage(u, ct, 178 * skillAmp, true, true, tick, frameVfx, '🕸️');
          frameVfx.push({
            id: `vfx_${++vfxSeq}`,
            tick,
            kind: 'grounded_crit',
            fromX: u.x,
            fromY: u.y,
            toX: ct.x,
            toY: ct.y,
            color: '#6366f1',
          });
        }
        const lowAlly = [...allies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        if (lowAlly) {
          lowAlly.mana = Math.min(lowAlly.maxMana, lowAlly.mana + 28);
          lowAlly.vulnerableTicks = 0;
          lowAlly.hijackedTicks = 0;
        }
        pushTrace(tick, 'Protocol', u, `状态图有向路由电击 ${chainTargets.length} 名敌人并净化回蓝`, 'Ch6 LangGraph：有向状态图实现确定性多节点循环与检查点恢复。');
        break;
      }
      case 'prompter': {
        const dmg = 148 * skillAmp;
        applyDamage(u, target, dmg, false, true, tick, frameVfx);
        frameVfx.push({
          id: `vfx_${++vfxSeq}`,
          tick,
          kind: 'grounded_crit',
          fromX: u.x,
          fromY: u.y,
          toX: target.x,
          toY: target.y,
          color: '#60a5fa',
        });
        for (const a of allies) {
          if (a.uid !== u.uid && hexDistance(u, a) === 1) {
            a.mana = Math.min(a.maxMana, a.mana + 22);
          }
        }
        break;
      }
      case 'toolreg': {
        const carry = allies.sort((a, b) => b.atk - a.atk)[0] ?? u;
        carry.shield += Math.round(185 * skillAmp);
        applyDamage(u, target, 140 * skillAmp, true, true, tick, frameVfx, '🔧');
        target.armor = Math.max(0, target.armor - 8);
        frameVfx.push({
          id: `vfx_${++vfxSeq}`,
          tick,
          kind: 'grounded_crit',
          fromX: u.x,
          fromY: u.y,
          toX: target.x,
          toY: target.y,
          color: '#22d3ee',
        });
        pushTrace(tick, 'ToolCall', u, `ToolRegistry 派发破甲工具 -> ${target.name}`, '通过统一工具注册表执行实证查证并削减护甲。');
        break;
      }
      case 'workmem': {
        const heal = Math.round(180 * skillAmp);
        u.hp = Math.min(u.maxHp, u.hp + heal);
        for (const e of enemies) {
          if (hexDistance(u, e) <= 2) {
            applyDamage(u, e, 155 * skillAmp, false, true, tick, frameVfx);
          }
        }
        frameVfx.push({
          id: `vfx_${++vfxSeq}`,
          tick,
          kind: 'aoe_wave',
          fromX: u.x,
          fromY: u.y,
          toX: u.x,
          toY: u.y,
          color: '#34d399',
        });
        break;
      }
      case 'react': {
        u.reactPhase = 3;
        const hits = 3;
        const perHit = (225 / hits) * skillAmp;
        const pierce = u.bus.hasToolBus || traitTiers.toolchain >= 2;
        for (let k = 0; k < hits; k++) {
          if (!target.alive) break;
          applyDamage(u, target, perHit, pierce, true, tick, frameVfx, k === 1 ? '🔧' : '');
        }
        target.armor = Math.max(0, target.armor - 6);
        frameVfx.push({
          id: `vfx_${++vfxSeq}`,
          tick,
          kind: 'grounded_crit',
          fromX: u.x,
          fromY: u.y,
          toX: target.x,
          toY: target.y,
          color: '#06b6d4',
        });
        pushTrace(
          tick,
          'ToolCall',
          u,
          `[Thought→Action→Obs] 三连打击 ${target.name}${pierce ? '（工具总线破盾！）' : ''}`,
          'ReAct 交替推理与调用工具获取真实 Observation，穿透幻觉护盾。',
        );
        break;
      }
      case 'plansolve': {
        const bossOrTop =
          [...enemies].sort((a, b) => (b.isBoss ? 1 : 0) - (a.isBoss ? 1 : 0) || b.hp - a.hp)[0] ?? target;
        applyDamage(u, bossOrTop, 250 * skillAmp, u.bus.hasToolBus, true, tick, frameVfx, '🗺️');
        for (const e of enemies) {
          if (e.uid !== bossOrTop.uid && hexDistance(bossOrTop, e) <= 1) {
            applyDamage(u, e, 125 * skillAmp, false, true, tick, frameVfx);
          }
        }
        frameVfx.push({
          id: `vfx_${++vfxSeq}`,
          tick,
          kind: 'grounded_crit',
          fromX: u.x,
          fromY: u.y,
          toX: bossOrTop.x,
          toY: bossOrTop.y,
          color: '#3b82f6',
        });
        pushTrace(tick, 'Thought', u, `Plan-and-Solve 锁定高威胁 ${bossOrTop.name} 分段轰炸`, '先规划子步骤锁定核心瓶颈，再有序集火突破。');
        break;
      }
      case 'reflection': {
        const heal = Math.round(235 * skillAmp);
        u.hp = Math.min(u.maxHp, u.hp + heal);
        u.vulnerableTicks = 0;
        u.hijackedTicks = 0;
        for (const e of enemies) {
          if (hexDistance(u, e) <= 2) {
            applyDamage(u, e, 180 * skillAmp, true, true, tick, frameVfx, '🪞');
          }
        }
        frameVfx.push({
          id: `vfx_${++vfxSeq}`,
          tick,
          kind: 'aoe_wave',
          fromX: u.x,
          fromY: u.y,
          toX: u.x,
          toY: u.y,
          color: '#10b981',
        });
        pushTrace(tick, 'Reflect', u, `自我批判净化并反击周围敌人 +${heal}HP`, 'Reflection 独立评审修正错误状态，化劣势为真实反击。');
        break;
      }
      case 'rag': {
        applyDamage(u, target, 240 * skillAmp, true, true, tick, frameVfx, '🔎');
        const ragNoise = u.bus.hasGsscPipe ? 4.5 : 9.5;
        addContext(ragNoise, tick, frameVfx, u);
        frameVfx.push({
          id: `vfx_${++vfxSeq}`,
          tick,
          kind: 'grounded_crit',
          fromX: u.x,
          fromY: u.y,
          toX: target.x,
          toY: target.y,
          color: '#14b8a6',
        });
        pushTrace(
          tick,
          'ToolCall',
          u,
          `RAG 混合检索穿透 ${target.name} 幻觉盾（Context +${Math.round(ragNoise * contextRateMult)}%）`,
          u.bus.hasGsscPipe ? '已连 GSSC 管道，检索噪音减半！' : '高频检索会拉高 Context 负荷，建议相邻摆放 GSSC 压缩官。',
        );
        break;
      }
      case 'gssc': {
        const before = Math.round(contextLoad);
        addContext(-38, tick, frameVfx, u);
        const after = Math.round(contextLoad);
        applyDamage(u, target, 170 * skillAmp, true, true, tick, frameVfx, '🗜️');
        for (const a of allies) {
          a.mana = Math.min(a.maxMana, a.mana + 15);
        }
        frameVfx.push({
          id: `vfx_${++vfxSeq}`,
          tick,
          kind: 'gssc_suck',
          fromX: 2.5,
          fromY: 1.0,
          toX: u.x,
          toY: u.y,
          color: '#f59e0b',
          text: `GSSC ${before}%→${after}%`,
        });
        pushTrace(
          tick,
          'Context',
          u,
          `GSSC 流水线压缩上下文 ${before}% → ${after}%，全队回蓝 +15`,
          '执行 Gather-Select-Structure-Compress，清除冗余噪音并把 Token 预算返还给主 C。',
        );
        break;
      }
      case 'mcp': {
        for (const e of enemies) {
          if (hexDistance(u, e) <= 2) {
            applyDamage(u, e, 190 * skillAmp, true, true, tick, frameVfx);
          }
        }
        const toolAllies = allies.filter((a) => unitHasTrait(a, 'toolchain') && a.uid !== u.uid);
        for (const ta of toolAllies) {
          const t2 = pickTarget(ta);
          if (t2) {
            applyDamage(ta, t2, ta.atk * 1.45, true, true, tick, frameVfx, '🔌');
            frameVfx.push({
              id: `vfx_${++vfxSeq}`,
              tick,
              kind: 'grounded_crit',
              fromX: ta.x,
              fromY: ta.y,
              toX: t2.x,
              toY: t2.y,
              color: '#8b5cf6',
            });
          }
        }
        pushTrace(
          tick,
          'Protocol',
          u,
          `MCP 协议广播触发 ${toolAllies.length} 名工具链队友齐射破盾`,
          '统一 MCP 接口让全队即插即用共享工具能力，打出爆发联动。',
        );
        break;
      }
      case 'a2a': {
        const lowAlly = [...allies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        const carryAlly = [...allies].sort((a, b) => b.atk - a.atk)[0];
        const chosen = Array.from(new Set([lowAlly, carryAlly].filter(Boolean)));
        for (const a of chosen) {
          a.shield += Math.round(270 * skillAmp);
          a.mana = Math.min(a.maxMana, a.mana + 25);
          a.hijackedTicks = 0;
          a.antiInject = true;
          frameVfx.push({
            id: `vfx_${++vfxSeq}`,
            tick,
            kind: 'shield',
            fromX: u.x,
            fromY: u.y,
            toX: a.x,
            toY: a.y,
            color: '#a78bfa',
            text: 'A2A 护盾+防注入',
          });
        }
        pushTrace(
          tick,
          'Protocol',
          u,
          `A2A 协作为 ${chosen.map((c) => c.name).join(' & ')} 提供护盾、回蓝与防注入`,
          '通过标准化 A2A 协议安全交接任务与保护核心状态。',
        );
        break;
      }
      case 'episodic': {
        const dmg = (235 + u.episodicStacks * 48) * skillAmp;
        const targets = enemies.slice(0, 2);
        for (const t of targets) {
          applyDamage(u, t, dmg, true, true, tick, frameVfx, '🎞️');
          frameVfx.push({
            id: `vfx_${++vfxSeq}`,
            tick,
            kind: 'grounded_crit',
            fromX: u.x,
            fromY: u.y,
            toX: t.x,
            toY: t.y,
            color: '#2dd4bf',
          });
        }
        u.hp = Math.min(u.maxHp, u.hp + Math.round(185 * skillAmp));
        break;
      }
      case 'judge': {
        const judgeTargets = [...enemies]
          .sort((a, b) => (b.isBoss ? 1 : 0) - (a.isBoss ? 1 : 0) || b.hallucinationShield - a.hallucinationShield)
          .slice(0, 2);
        for (const jt of judgeTargets) {
          jt.hallucinationShield = 0;
          jt.vulnerableTicks = Math.max(jt.vulnerableTicks, 105);
          jt.grievousTicks = Math.max(jt.grievousTicks, 100);
          applyDamage(u, jt, 220 * skillAmp, true, true, tick, frameVfx, '⚖️');
          frameVfx.push({
            id: `vfx_${++vfxSeq}`,
            tick,
            kind: 'grounded_crit',
            fromX: u.x,
            fromY: u.y,
            toX: jt.x,
            toY: jt.y,
            color: '#fb7185',
          });
        }
        pushTrace(
          tick,
          'Align',
          u,
          `LLM-as-a-Judge 剥离 ${judgeTargets[0]?.name ?? '敌方'} 幻觉盾并挂易伤+重伤`,
          '用明确 Rubric 评分基准戳穿虚假输出，全队集火伤害剧增。',
        );
        break;
      }
      case 'grpo': {
        const candidates = [...enemies].slice(0, 3);
        const best =
          [...candidates].sort((a, b) => {
            const scoreA = (a.hp < 550 ? 300 : 0) + (a.isBoss ? 200 : 0) + a.atk;
            const scoreB = (b.hp < 550 ? 300 : 0) + (b.isBoss ? 200 : 0) + b.atk;
            return scoreB - scoreA;
          })[0] ?? target;

        frameVfx.push({
          id: `vfx_${++vfxSeq}`,
          tick,
          kind: 'grpo_branches',
          fromX: u.x,
          fromY: u.y,
          toX: best.x,
          toY: best.y,
          color: '#f59e0b',
          altTargets: candidates.map((c) => ({ x: c.x, y: c.y, chosen: c.uid === best.uid })),
        });

        applyDamage(u, best, 290 * skillAmp, true, true, tick, frameVfx, '🧬');
        for (const e of enemies) {
          if (e.uid !== best.uid && hexDistance(best, e) <= 1) {
            applyDamage(u, e, 125 * skillAmp, true, true, tick, frameVfx);
          }
        }
        pushTrace(
          tick,
          'Align',
          u,
          `GRPO 并行采样 ${candidates.length} 条策略轨迹 -> 择优斩杀 ${best.name}`,
          '群组相对策略优化对比多条候选轨迹的相对优势，自动执行最优动作！',
        );
        break;
      }
      case 'architect': {
        const dmg = (140 + activeTraitCount * 36) * skillAmp;
        for (const e of enemies) {
          applyDamage(u, e, dmg, true, true, tick, frameVfx, '🏛️');
        }
        addContext(-28, tick, frameVfx, u);
        frameVfx.push({
          id: `vfx_${++vfxSeq}`,
          tick,
          kind: 'aoe_wave',
          fromX: u.x,
          fromY: u.y,
          toX: 2.5,
          toY: 0.8,
          color: '#eab308',
          text: `全栈闭环 ×${activeTraitCount}羁绊`,
        });
        pushTrace(
          tick,
          'Protocol',
          u,
          `HelloAgent 架构师聚合 ${activeTraitCount} 大羁绊释放全屏脉冲并压缩 28% Context`,
          '统一 LLM、ToolRegistry、Memory、ContextBuilder 与协议层实现全栈清场。',
        );
        break;
      }
    }

    if (isEcho) return;

    // Post-cast bonuses: JSON Schema vuln, ReAct template refund, Protocol trait share, ReAct Overclock
    if (u.items.includes('json_schema')) {
      target.vulnerableTicks = Math.max(target.vulnerableTicks, 75);
    }
    if (u.items.includes('react_template')) {
      u.mana = Math.min(u.maxMana, Math.round(u.maxMana * 0.3));
    }
    if (hasReactOverclock && unitHasTrait(u, 'paradigm')) {
      u.mana = Math.min(u.maxMana, u.mana + 25);
    }
    if (traitTiers.protocol >= 1 && unitHasTrait(u, 'protocol')) {
      const nearestAlly = allies
        .filter((a) => a.uid !== u.uid)
        .sort((a, b) => hexDistance(u, a) - hexDistance(u, b))[0];
      if (nearestAlly) {
        nearestAlly.mana = Math.min(nearestAlly.maxMana, nearestAlly.mana + (traitTiers.protocol >= 2 ? 32 : 20));
        nearestAlly.shield += traitTiers.protocol >= 2 ? 190 : 100;
        if (traitTiers.protocol >= 2) nearestAlly.antiInject = true;
      }
    }

    // Toolchain 4: 2 piercing tool missiles + Grievous Wounds on every Toolchain cast!
    if (traitTiers.toolchain >= 2 && unitHasTrait(u, 'toolchain')) {
      const missileTargets = units
        .filter((e) => e.alive && e.team === 'enemy')
        .slice(0, 2);
      for (const mt of missileTargets) {
        mt.armor = Math.max(0, mt.armor - 6);
        mt.grievousTicks = Math.max(mt.grievousTicks, 80);
        applyDamage(u, mt, u.atk * 0.85, true, true, tick, frameVfx, '🔧', true);
        frameVfx.push({
          id: `vfx_${++vfxSeq}`,
          tick,
          kind: 'grounded_crit',
          fromX: u.x,
          fromY: u.y,
          toX: mt.x,
          toY: mt.y,
          color: '#22d3ee',
        });
      }
      traitProcs += 1;
    }

    // Paradigm 4: Think->Act Echo free recast every 3rd cast!
    if (traitTiers.paradigm >= 2 && unitHasTrait(u, 'paradigm')) {
      u.castCount += 1;
      if (u.castCount % 3 === 0) {
        const echoTarget = pickTarget(u);
        if (echoTarget) {
          traitProcs += 1;
          frameVfx.push({
            id: `vfx_${++vfxSeq}`,
            tick,
            kind: 'trait_proc',
            fromX: u.x,
            fromY: u.y,
            toX: echoTarget.x,
            toY: echoTarget.y,
            color: '#38bdf8',
            text: '🧠 思维回响!',
          });
          castPlayerSkill(u, echoTarget, tick, frameVfx, true);
        }
      }
    }
  };

  // Initial snapshot at tick 0
  const captureFrame = (tick: number, frameVfx: VisualEffectEvent[]): CombatFrame => ({
    tick,
    timeSec: Number((tick * COMBAT_DT).toFixed(2)),
    contextLoad: Math.round(contextLoad),
    contextOverflowTicks,
    vfx: frameVfx,
    units: units.map(
      (u): CombatUnitSnapshot => ({
        uid: u.uid,
        defId: u.defId,
        name: u.name,
        icon: u.icon,
        color: u.color,
        team: u.team,
        star: u.star,
        isBoss: u.isBoss,
        isSummon: u.isSummon,
        phase2: u.phase2Triggered,
        x: Number(u.x.toFixed(3)),
        y: Number(u.y.toFixed(3)),
        row: u.row,
        col: u.col,
        hp: Math.round(u.hp),
        maxHp: u.maxHp,
        shield: Math.round(u.shield),
        mana: Math.round(u.mana),
        maxMana: u.maxMana,
        alive: u.alive,
        hallucinationShield: u.hallucinationShield,
        vulnerableTicks: u.vulnerableTicks,
        hijackedTicks: u.hijackedTicks,
        stunTicks: u.stunTicks,
        grievousTicks: u.grievousTicks,
        castingTicks: u.castingTicks,
        reactPhase: u.reactPhase,
        items: u.items,
        damageDealt: u.damageDealt,
      }),
    ),
  });

  const initVfx: VisualEffectEvent[] = [];
  if (summonedDrone) {
    initVfx.push({
      id: `vfx_${++vfxSeq}`,
      tick: 0,
      kind: 'summon',
      fromX: summonedDrone.x,
      fromY: summonedDrone.y,
      toX: summonedDrone.x,
      toY: summonedDrone.y,
      color: '#a78bfa',
      text: '🔌 A2A 子代理降临!',
    });
    pushTrace(
      0,
      'Protocol',
      summonedDrone,
      '4 协议互联开战召唤「A2A 协作子代理」参战并扩展防注入网！',
      '多智能体协议委派子任务给协作者代理，分摊火力并加固安全边界。',
    );
  }
  frames.push(captureFrame(0, initVfx));

  let winner: 'player' | 'enemy' = 'enemy';
  let finalTick = 0;
  let timedOut = false;

  for (let tick = 1; tick <= MAX_COMBAT_TICKS; tick++) {
    finalTick = tick;
    const frameVfx: VisualEffectEvent[] = [];

    const alivePlayers = units.filter((u) => u.alive && u.team === 'player');
    const aliveEnemies = units.filter((u) => u.alive && u.team === 'enemy');
    if (alivePlayers.length === 0 || aliveEnemies.length === 0) {
      winner = alivePlayers.length > 0 ? 'player' : 'enemy';
      frames.push(captureFrame(tick, frameVfx));
      break;
    }

    // Periodic trait scaling
    if (tick % 60 === 0 && traitTiers.paradigm >= 1) {
      paradigmApBonus += traitTiers.paradigm >= 2 ? 42 : 18;
    }
    if (tick % 80 === 0 && traitTiers.memory >= 2) {
      memoryTimeBonus += 0.12;
    }

    // Orchestrator 2/3 periodic global sync pulse (cleanse + mana + shield)
    const orchPeriod = traitTiers.orchestrator >= 2 ? 90 : 120;
    if (traitTiers.orchestrator >= 1 && tick % orchPeriod === 0) {
      const hub = alivePlayers.find((p) => unitHasTrait(p, 'orchestrator')) ?? alivePlayers[0];
      const manaBoost = traitTiers.orchestrator >= 2 ? 22 : 14;
      const shieldBoost = traitTiers.orchestrator >= 2 ? 140 : 0;
      for (const p of alivePlayers) {
        p.mana = Math.min(p.maxMana, p.mana + manaBoost);
        p.vulnerableTicks = 0;
        p.hijackedTicks = 0;
        if (shieldBoost > 0) p.shield += shieldBoost;
      }
      traitProcs += 1;
      frameVfx.push({
        id: `vfx_${++vfxSeq}`,
        tick,
        kind: 'aoe_wave',
        fromX: hub.x,
        fromY: hub.y,
        toX: hub.x,
        toY: hub.y,
        color: '#f59e0b',
        text: '⚙️ 编排同步脉冲!',
      });
    }

    if (contextOverflowTicks > 0) contextOverflowTicks -= 1;
    if (contextScavengeCd > 0) contextScavengeCd -= 1;
    if (contextHasteTicks > 0) contextHasteTicks -= 1;

    // Context 4: GSSC Scavenger drains noise above 55% into team shield + haste!
    if (traitTiers.context >= 2 && contextLoad >= 55 && contextScavengeCd <= 0) {
      contextScavengeCd = 120; // 6s cooldown
      contextHasteTicks = 80; // 4s +20% attack speed
      const before = Math.round(contextLoad);
      addContext(-25, tick, frameVfx);
      for (const p of alivePlayers) {
        p.shield += 180;
      }
      traitProcs += 1;
      const ctxHero = alivePlayers.find((p) => unitHasTrait(p, 'context')) ?? alivePlayers[0];
      frameVfx.push({
        id: `vfx_${++vfxSeq}`,
        tick,
        kind: 'gssc_suck',
        fromX: 2.5,
        fromY: 1.0,
        toX: ctxHero.x,
        toY: ctxHero.y,
        color: '#f59e0b',
        text: `🗜️ 清道夫 ${before}%→${Math.round(contextLoad)}%`,
      });
    }

    // Context passive noise & enemy regen (reduced by Grievous Wounds!)
    let tickNoise = 0;
    for (const e of aliveEnemies) {
      if (e.contextNoisePerSec > 0) tickNoise += e.contextNoisePerSec * COMBAT_DT;
      if (e.regenPerSec > 0 && e.hp < e.maxHp) {
        const healFactor =
          e.grievousTicks > 0 ? (traitTiers.executor >= 2 ? 0.25 : 0.5) : 1.0;
        const healAmt = e.regenPerSec * COMBAT_DT * healFactor;
        const actualHeal = Math.min(e.maxHp - e.hp, healAmt);
        e.hp += actualHeal;
        enemyHealedTotal += actualHeal;
      }
    }
    if (tickNoise > 0) {
      addContext(tickNoise, tick, frameVfx, aliveEnemies[0]);
    }

    const inContextRot = contextLoad >= 70 && traitTiers.context < 2;

    // Build occupied hex set for movement
    const occupied = new Set<string>();
    for (const u of units) {
      if (u.alive) occupied.add(hexKey(u.row, u.col));
    }

    for (const u of units) {
      if (!u.alive) continue;

      if (u.vulnerableTicks > 0) u.vulnerableTicks -= 1;
      if (u.hijackedTicks > 0) u.hijackedTicks -= 1;
      if (u.stunTicks > 0) u.stunTicks -= 1;
      if (u.grievousTicks > 0) u.grievousTicks -= 1;
      if (u.castingTicks > 0) {
        u.castingTicks -= 1;
        if (u.castingTicks === 0) u.reactPhase = 0;
      }

      // Smooth movement interpolation
      if (u.moveProgress < 1) {
        u.moveProgress = Math.min(1, u.moveProgress + COMBAT_DT * 2.6);
        u.x = u.moveFromCol + (u.col - u.moveFromCol) * u.moveProgress;
        u.y = u.moveFromRow + (u.row - u.moveFromRow) * u.moveProgress;
        continue;
      }

      // Context Overflow stalls player units
      if (u.team === 'player' && contextOverflowTicks > 0) continue;
      if (u.stunTicks > 0) continue;

      // Enemy Prompt Injection mechanic
      if (u.team === 'enemy' && u.promptInjectInterval > 0) {
        u.promptInjectCooldown -= COMBAT_DT;
        if (u.promptInjectCooldown <= 0) {
          u.promptInjectCooldown = u.promptInjectInterval;
          attemptPromptInjection(u, tick, frameVfx, 1);
        }
      }

      const target = pickTarget(u);
      if (!target) continue;

      const dist = hexDistance(u, target);
      if (dist > u.range) {
        const nextStep = findNextStep({ row: u.row, col: u.col }, { row: target.row, col: target.col }, occupied);
        if (nextStep) {
          occupied.delete(hexKey(u.row, u.col));
          u.moveFromRow = u.row;
          u.moveFromCol = u.col;
          u.row = nextStep.row;
          u.col = nextStep.col;
          u.moveProgress = 0.05;
          occupied.add(hexKey(u.row, u.col));
        }
        continue;
      }

      // Ready to cast or attack
      let effectiveSpeed = u.attackSpeed;
      if (u.team === 'player') {
        if (inContextRot) effectiveSpeed *= 0.65; // Real -35% Context Rot penalty!
        if (contextHasteTicks > 0) effectiveSpeed *= 1.2;
      }
      u.attackCooldown -= COMBAT_DT * effectiveSpeed;

      if (u.mana >= u.maxMana) {
        u.mana = 0;
        if (u.team === 'player' && u.hijackedTicks <= 0) {
          castPlayerSkill(u, target, tick, frameVfx);
        } else {
          // Enemy cast: diverse tactical threat!
          const enemySkillDmg = u.atk * (u.isBoss ? 1.9 : 1.5);
          applyDamage(u, target, enemySkillDmg, false, true, tick, frameVfx);
          frameVfx.push({
            id: `vfx_${++vfxSeq}`,
            tick,
            kind: 'projectile',
            fromX: u.x,
            fromY: u.y,
            toX: target.x,
            toY: target.y,
            color: u.color,
          });

          // Boss AoE cleave hits up to 2 additional allies
          if (u.isBoss) {
            const extraAllies = alivePlayers
              .filter((p) => p.uid !== target.uid)
              .sort((a, b) => hexDistance(target, a) - hexDistance(target, b))
              .slice(0, 2);
            for (const ea of extraAllies) {
              applyDamage(u, ea, u.atk * 0.85, false, true, tick, frameVfx, '', true);
            }
          }

          if (u.contextNoisePerSec > 0) {
            addContext(14, tick, frameVfx, u);
          }
          if (u.hallucinationShield > 0) {
            u.hallucinationShield = Math.min(0.68, u.hallucinationShield + 0.08);
          }
          if (u.regenPerSec > 0 && u.hp < u.maxHp) {
            const healFactor = u.grievousTicks > 0 ? (traitTiers.executor >= 2 ? 0.25 : 0.5) : 1.0;
            const burstHeal = Math.min(1400, Math.round((u.maxHp - u.hp) * 0.08 * healFactor));
            if (burstHeal > 0) {
              u.hp = Math.min(u.maxHp, u.hp + burstHeal);
              enemyHealedTotal += burstHeal;
              frameVfx.push({
                id: `vfx_${++vfxSeq}`,
                tick,
                kind: 'heal',
                fromX: u.x,
                fromY: u.y,
                toX: u.x,
                toY: u.y,
                color: '#34d399',
                text: `+${burstHeal}`,
              });
            }
          }

          // Alignment trait counter-strike when enemy casts!
          if (u.team === 'enemy' && traitTiers.alignment >= 1) {
            alignmentStacks += 1;
            const counterDmg = traitTiers.alignment >= 2 ? 220 : 120;
            const judgeOrAlign = alivePlayers.find((p) => unitHasTrait(p, 'alignment'));
            if (judgeOrAlign) {
              applyDamage(judgeOrAlign, u, counterDmg, true, true, tick, frameVfx, '⚖️', true);
              frameVfx.push({
                id: `vfx_${++vfxSeq}`,
                tick,
                kind: 'grounded_crit',
                fromX: judgeOrAlign.x,
                fromY: judgeOrAlign.y,
                toX: u.x,
                toY: u.y,
                color: '#fb7185',
              });
            }
          }
        }
        u.attackCooldown = 0.45;
        continue;
      }

      if (u.attackCooldown <= 0) {
        u.attackCooldown = 1.0;

        if (u.team === 'player') {
          totalAttacks += 1;
          const manaGain = u.hijackedTicks > 0 ? 0 : inContextRot ? 7 : 14;
          u.mana = Math.min(u.maxMana, u.mana + manaGain);

          // Check Hallucination vs Grounding
          const isGroundedAttack =
            u.bus.hasToolBus ||
            traitTiers.toolchain >= 2 ||
            (traitTiers.executor >= 1 && unitHasTrait(u, 'executor')) ||
            u.defId === 'rag' ||
            u.defId === 'symbolic' ||
            u.isSummon ||
            u.items.includes('grounding_guardrail');

          let hallucProb = u.baseHallucination + (inContextRot ? 0.22 : 0);
          if (!isGroundedAttack && target.hallucinationShield > 0) {
            hallucProb = Math.min(0.85, hallucProb + target.hallucinationShield);
          }
          if (isGroundedAttack) {
            hallucProb = Math.max(0, hallucProb * 0.12);
          }

          const didHallucinate = rng() < hallucProb;

          if (didHallucinate) {
            hallucinatedCount += 1;

            const reflector = u.bus.reflectorUid
              ? units.find((r) => r.uid === u.bus.reflectorUid && r.alive)
              : null;
            const hasReflectItem = u.items.includes('reflection_critique');

            if (reflector || hasReflectItem) {
              reflectionsTriggered += 1;
              const interceptOrigin = reflector ?? u;
              frameVfx.push({
                id: `vfx_${++vfxSeq}`,
                tick,
                kind: 'reflect_arc',
                fromX: interceptOrigin.x,
                fromY: interceptOrigin.y,
                toX: target.x,
                toY: target.y,
                color: '#10b981',
                text: '🪞 反思纠错!',
              });
              applyDamage(u, target, u.atk * 1.55, true, true, tick, frameVfx, '🪞');
              if (reflectionsTriggered <= 3) {
                pushTrace(
                  tick,
                  'Reflect',
                  interceptOrigin,
                  `拦截 ${u.name} 的幻觉偏斜 -> [Critique→Refine] 转为实证暴击`,
                  'Reflection 反思弧捕获幻觉废弹并修正为必定命中的真实伤害！',
                );
              }
            } else {
              frameVfx.push({
                id: `vfx_${++vfxSeq}`,
                tick,
                kind: 'hallucinate',
                fromX: u.x,
                fromY: u.y,
                toX: target.x + (rng() - 0.5) * 0.6,
                toY: target.y - 0.35,
                color: '#c084fc',
                text: 'HALLUCINATED',
              });
              if (hallucinatedCount === 1 || hallucinatedCount === 5) {
                pushTrace(
                  tick,
                  'Hallucinate',
                  u,
                  `${u.name} 攻击触发幻觉偏斜（未命中 ${target.name}）`,
                  '裸奔生成或撞上敌方幻觉护盾！接入工具总线、RAG、反思官或凑实证执行官即可根治。',
                );
              }
            }
          } else {
            const memoryTruePct = traitTiers.memory >= 2 ? 0.4 : traitTiers.memory === 1 ? 0.22 : 0;
            const physDmg = u.atk * (1 - memoryTruePct);
            applyDamage(u, target, physDmg, false, isGroundedAttack, tick, frameVfx);
            if (memoryTruePct > 0) {
              applyDamage(u, target, u.atk * memoryTruePct, true, true, tick, frameVfx, '', true);
            }
            frameVfx.push({
              id: `vfx_${++vfxSeq}`,
              tick,
              kind: isGroundedAttack ? 'grounded_crit' : 'projectile',
              fromX: u.x,
              fromY: u.y,
              toX: target.x,
              toY: target.y,
              color: isGroundedAttack ? '#22d3ee' : u.color,
            });

            // Toolchain extra tool bolt proc
            if (traitTiers.toolchain >= 1 && unitHasTrait(u, 'toolchain')) {
              const procChance = traitTiers.toolchain >= 2 ? 0.65 : 0.35;
              if (rng() < procChance) {
                const extraTarget = aliveEnemies[Math.floor(rng() * aliveEnemies.length)] ?? target;
                applyDamage(u, extraTarget, u.atk * 0.65, traitTiers.toolchain >= 2, true, tick, frameVfx, '🔧', true);
                extraTarget.armor = Math.max(0, extraTarget.armor - 5);
              }
            }
          }
        } else {
          // Enemy basic attack
          u.mana = Math.min(u.maxMana, u.mana + 13);
          applyDamage(u, target, u.atk, false, false, tick, frameVfx);
          frameVfx.push({
            id: `vfx_${++vfxSeq}`,
            tick,
            kind: 'projectile',
            fromX: u.x,
            fromY: u.y,
            toX: target.x,
            toY: target.y,
            color: u.color,
          });
        }
      }
    }

    frames.push(captureFrame(tick, frameVfx));
  }

  // On 30s timeout: enemy wins (no more free stall victories when failing to break regen/shields!)
  const finalPlayers = units.filter((u) => u.alive && u.team === 'player');
  const finalEnemies = units.filter((u) => u.alive && u.team === 'enemy');
  if (finalPlayers.length > 0 && finalEnemies.length > 0) {
    timedOut = true;
    winner = 'enemy';
  } else {
    winner = finalPlayers.length > 0 ? 'player' : 'enemy';
  }

  const damageByUnit = units
    .filter((u) => u.team === 'player')
    .map((u) => ({ uid: u.uid, defId: u.defId, name: u.name, damage: u.damageDealt }))
    .sort((a, b) => b.damage - a.damage);

  const metrics: CombatMetrics = {
    winner,
    durationSec: Number((finalTick * COMBAT_DT).toFixed(1)),
    totalTicks: finalTick,
    totalAttacks,
    hallucinatedCount,
    hallucinationRate: totalAttacks > 0 ? hallucinatedCount / totalAttacks : 0,
    groundedCrits,
    peakContextLoad: Math.round(peakContextLoad),
    overflowCount,
    reflectionsTriggered,
    injectionsBlocked,
    injectionsSucceeded,
    enemyHealedTotal: Math.round(enemyHealedTotal),
    bossPhase2Count,
    traitProcs,
    busCount: busLinks.length,
    frontlineDeathSec,
    timedOut,
    playerSurvivors: finalPlayers.length,
    enemySurvivors: finalEnemies.length,
    damageByUnit,
  };

  return {
    seed,
    wave,
    busLinks,
    frames,
    traces,
    metrics,
  };
}
