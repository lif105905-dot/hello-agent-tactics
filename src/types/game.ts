export type TraitCategory = 'origin' | 'role';

export type TraitId =
  | 'paradigm'
  | 'memory'
  | 'toolchain'
  | 'context'
  | 'protocol'
  | 'alignment'
  | 'vanguard'
  | 'caster'
  | 'executor'
  | 'orchestrator';

export type BaseItemId = 'role' | 'cot' | 'xml' | 'guardrail';

export type CombinedItemId =
  | 'langgpt_persona'
  | 'self_consistency'
  | 'xml_firewall'
  | 'grounding_guardrail'
  | 'react_template'
  | 'json_schema'
  | 'least_to_most'
  | 'gssc_template'
  | 'reflection_critique'
  | 'protocol_contract';

export type ItemId = BaseItemId | CombinedItemId;

export type BusType = 'tool_bus' | 'gssc_pipe' | 'reflect_arc' | 'a2a_mesh';

export type GamePhase =
  | 'TITLE'
  | 'PREP'
  | 'PROMPT_CMD'
  | 'AUGMENT'
  | 'COMBAT'
  | 'REVIEW'
  | 'VICTORY'
  | 'DEFEAT';

export type GameMode = 'campaign' | 'sandbox';

export interface HexCoord {
  row: number; // 0..3 (0-1 enemy, 2-3 player)
  col: number; // 0..5
}

export interface UnitDefinition {
  id: string;
  name: string;
  enName: string;
  cost: 1 | 2 | 3 | 4;
  unlockWave: number;
  traits: TraitId[];
  roleLabel: string;
  chapter: string;
  chapterNum: number;
  icon: string;
  color: string;
  maxHp: number;
  atk: number;
  ap: number;
  armor: number;
  attackSpeed: number; // attacks per second
  range: number; // hexes
  maxMana: number;
  startMana: number;
  baseHallucination: number; // 0..1 base chance to hallucinate (miss) without grounding
  skillName: string;
  skillDesc: string;
  plainExplain: string;
  counterTip: string;
  pythonSnippet: string;
  highlightLines: [number, number]; // 1-indexed inclusive lines highlighted on Trace click
  weakPrompt: string;
}

export interface TraitTier {
  count: number;
  summary: string;
}

export interface TraitDefinition {
  id: TraitId;
  category: TraitCategory;
  name: string;
  enName: string;
  chapter: string;
  color: string;
  icon: string;
  plainExplain: string;
  tiers: TraitTier[];
}

export interface ItemStats {
  hp?: number;
  atk?: number;
  ap?: number;
  armor?: number;
  attackSpeed?: number;
  startMana?: number;
  maxManaPct?: number; // negative reduces max mana
  critChance?: number;
  hallucinationDelta?: number; // negative reduces hallucination
  contextReduction?: number; // passive context pressure reduction
  antiInject?: boolean;
}

export interface ItemDefinition {
  id: ItemId;
  name: string;
  isBase: boolean;
  recipe?: [BaseItemId, BaseItemId];
  sourceRepo: string;
  icon: string;
  color: string;
  effectSummary: string;
  plainExplain: string;
  promptBlockTitle: string;
  promptSnippet: string;
  badVsGood: {
    bad: string;
    good: string;
  };
  bestForRole: string;
  recommendedUnitIds: string[];
  stats: ItemStats;
}

export interface AugmentDefinition {
  id: string;
  name: string;
  chapter: string;
  sourceTag: string;
  tier: 'silver' | 'gold' | 'prism';
  icon: string;
  summary: string;
  plainExplain: string;
}

export interface PromptCommandOption {
  id: string;
  label: string;
  isTrap: boolean;
  sourceRef: string;
  promptText: string;
  tacticalSummary: string;
  postBattleLesson: string;
  modifiers: {
    hallucinationDelta: number;
    contextRateMult: number;
    damageMult: number;
    startManaBonus: number;
    antiInject?: boolean;
    focusLowHp?: boolean;
  };
}

export interface PromptCommandEvent {
  wave: number;
  scenarioTitle: string;
  scenarioContext: string;
  options: [PromptCommandOption, PromptCommandOption, PromptCommandOption];
}

export interface EnemyUnitSpec {
  id: string;
  name: string;
  icon: string;
  color: string;
  row: number;
  col: number;
  isBoss?: boolean;
  maxHp: number;
  atk: number;
  armor: number;
  attackSpeed: number;
  range: number;
  maxMana: number;
  hallucinationShield?: number; // 0..0.75 evasion vs ungrounded attacks
  contextNoisePerSec?: number; // pushes player global Context Meter
  promptInjectInterval?: number; // seconds between Prompt Injection hijack attempts
  regenPerSec?: number;
  intentTag: string;
  intentExplain: string;
  skillName: string;
}

export interface WaveDefinition {
  wave: number;
  title: string;
  chapter: string;
  isBoss: boolean;
  unlockNote: string;
  problemTag: string;
  problemExplain: string;
  recommendedCounters: string[];
  enemies: EnemyUnitSpec[];
  reviewSummary: string;
  keyTakeaway: string;
  pythonConceptTitle: string;
  pythonConceptCode: string;
  rewardGold: number;
  dropItems: number;
}

export interface CompBlueprint {
  id: string;
  name: string;
  tagline: string;
  chapters: string;
  coreUnitIds: string[];
  recommendedPositions: { unitId: string; row: number; col: number }[];
  keyBusTip: string;
}

export interface BoardUnitInstance {
  uid: string;
  defId: string;
  star: 1 | 2 | 3;
  items: ItemId[];
  location: { type: 'board'; row: number; col: number } | { type: 'bench'; slot: number };
  episodicStacks: number; // persistent stacks for Episodic Memory unit
}

export interface ArchitectureBusLink {
  id: string;
  type: BusType;
  fromUid: string;
  toUid: string;
  fromPos: HexCoord;
  toPos: HexCoord;
  label: string;
  effectText: string;
}

export interface ShopSlot {
  slotIndex: number;
  defId: string | null;
  purchased: boolean;
}

export interface CombatUnitSnapshot {
  uid: string;
  defId: string;
  name: string;
  icon: string;
  color: string;
  team: 'player' | 'enemy';
  star: 1 | 2 | 3;
  isBoss?: boolean;
  x: number; // continuous hex col for smooth movement interpolation
  y: number; // continuous hex row
  row: number;
  col: number;
  hp: number;
  maxHp: number;
  shield: number;
  mana: number;
  maxMana: number;
  alive: boolean;
  hallucinationShield: number;
  vulnerableTicks: number;
  hijackedTicks: number;
  stunTicks: number;
  grievousTicks?: number;
  castingTicks: number;
  phase2?: boolean;
  isSummon?: boolean;
  reactPhase: 0 | 1 | 2 | 3; // 0 none, 1 Thought, 2 Action, 3 Observation
  items: ItemId[];
  damageDealt: number;
}

export interface VisualEffectEvent {
  id: string;
  tick: number;
  kind:
    | 'projectile'
    | 'hallucinate'
    | 'grounded_crit'
    | 'reflect_arc'
    | 'gssc_suck'
    | 'grpo_branches'
    | 'heal'
    | 'shield'
    | 'inject_hijack'
    | 'inject_blocked'
    | 'aoe_wave'
    | 'trait_proc'
    | 'boss_phase2'
    | 'revive'
    | 'summon'
    | 'float_text';
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
  text?: string;
  altTargets?: { x: number; y: number; chosen: boolean }[];
}

export interface MilestoneTraceEvent {
  id: string;
  tick: number;
  timeSec: number;
  category: 'Thought' | 'ToolCall' | 'Context' | 'Reflect' | 'Protocol' | 'Hallucinate' | 'Align' | 'Security';
  actorUid: string;
  actorName: string;
  unitDefId?: string;
  summary: string;
  detail: string;
}

export interface CombatFrame {
  tick: number;
  timeSec: number;
  contextLoad: number; // 0..100
  contextOverflowTicks: number;
  units: CombatUnitSnapshot[];
  vfx: VisualEffectEvent[];
}

export interface CombatMetrics {
  winner: 'player' | 'enemy';
  durationSec: number;
  totalTicks: number;
  totalAttacks: number;
  hallucinatedCount: number;
  hallucinationRate: number; // 0..1
  groundedCrits: number;
  peakContextLoad: number;
  overflowCount: number;
  reflectionsTriggered: number;
  injectionsBlocked: number;
  injectionsSucceeded: number;
  enemyHealedTotal: number;
  bossPhase2Count: number;
  traitProcs: number;
  busCount: number;
  frontlineDeathSec: number | null;
  timedOut: boolean;
  playerSurvivors: number;
  enemySurvivors: number;
  damageByUnit: { uid: string; defId: string; name: string; damage: number }[];
}

export interface CombatRecording {
  seed: number;
  wave: number;
  busLinks: ArchitectureBusLink[];
  frames: CombatFrame[];
  traces: MilestoneTraceEvent[];
  metrics: CombatMetrics;
}

export interface CodexProgress {
  unlockedUnitIds: string[];
  craftedItemIds: string[];
  seenPromptCommandIds: string[];
  clearedWaves: number[];
  bestClearMode: GameMode | null;
  totalRuns: number;
}
