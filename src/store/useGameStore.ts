import { useCallback, useEffect, useMemo, useState } from 'react';
import { sfx } from '../audio/sfx';
import { AUGMENTS } from '../data/augments';
import { BASE_ITEM_IDS, ITEMS } from '../data/items';
import { UNIT_LIST, UNITS } from '../data/units';
import { WAVES } from '../data/waves';
import { simulateCombat } from '../engine/combat';
import { PLAYER_MIN_ROW } from '../engine/hex';
import {
  canPurchaseUnit,
  computeInterest,
  getFreeBenchSlot,
  getSellValue,
  LEVEL_XP_CURVE,
  resolveStarUps,
  ROLL_COST,
  rollShop,
  XP_COST,
  XP_GAIN,
} from '../engine/shop';
import { computeActiveTraits, equipItemOnUnit } from '../engine/synergy';
import { computeArchitectureBuses } from '../engine/wiring';
import {
  AugmentDefinition,
  BaseItemId,
  BoardUnitInstance,
  CodexProgress,
  CombatMetrics,
  CombatRecording,
  GameMode,
  GamePhase,
  ItemId,
  PromptCommandOption,
  ShopSlot,
} from '../types/game';

const CODEX_STORAGE_KEY = 'hello_agent_tactics_codex_v1';
const ONBOARDING_STORAGE_KEY = 'hello_agent_tactics_onboarding_v1';

let uidCounter = 1;
function nextUid(prefix = 'u'): string {
  uidCounter += 1;
  return `${prefix}_${uidCounter}_${Math.random().toString(36).slice(2, 6)}`;
}

function loadCodex(): CodexProgress {
  try {
    const raw = localStorage.getItem(CODEX_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as CodexProgress;
  } catch {
    // ignore storage errors
  }
  return {
    unlockedUnitIds: ['sensor', 'react'],
    craftedItemIds: [],
    seenPromptCommandIds: [],
    clearedWaves: [],
    bestClearMode: null,
    totalRuns: 0,
  };
}

function saveCodex(c: CodexProgress) {
  try {
    localStorage.setItem(CODEX_STORAGE_KEY, JSON.stringify(c));
  } catch {
    // ignore storage errors
  }
}

function pickRandomBaseItem(): BaseItemId {
  return BASE_ITEM_IDS[Math.floor(Math.random() * BASE_ITEM_IDS.length)];
}

interface PrepSnapshot {
  units: BoardUnitInstance[];
  itemBag: ItemId[];
  gold: number;
  level: number;
  xp: number;
  removers: number;
  activePromptCommand: PromptCommandOption | null;
}

export function useGameStore() {
  const [phase, setPhase] = useState<GamePhase>('TITLE');
  const [mode, setMode] = useState<GameMode>('campaign');
  const [wave, setWave] = useState(1);
  const [winsSoFar, setWinsSoFar] = useState(0);
  const [playerHp, setPlayerHp] = useState(100);
  const [gold, setGold] = useState(10);
  const [level, setLevel] = useState(3);
  const [xp, setXp] = useState(0);
  const [freeRolls, setFreeRolls] = useState(0);
  const [units, setUnits] = useState<BoardUnitInstance[]>([]);
  const [shop, setShop] = useState<ShopSlot[]>([]);
  const [itemBag, setItemBag] = useState<ItemId[]>([]);
  const [removers, setRemovers] = useState(1);
  const [augments, setAugments] = useState<string[]>([]);
  const [pendingAugments, setPendingAugments] = useState<AugmentDefinition[]>([]);
  const [activePromptCommand, setActivePromptCommand] = useState<PromptCommandOption | null>(null);
  const [activeBlueprintId, setActiveBlueprintId] = useState<string | null>('react_tool_rush');
  const [combatRecording, setCombatRecording] = useState<CombatRecording | null>(null);
  const [previousAttemptMetrics, setPreviousAttemptMetrics] = useState<CombatMetrics | null>(null);
  const [prepSnapshot, setPrepSnapshot] = useState<PrepSnapshot | null>(null);
  const [selectedUnitUid, setSelectedUnitUid] = useState<string | null>(null);
  const [starUpToast, setStarUpToast] = useState<{ text: string; star: 2 | 3; uid: string; ts: number; id: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [codex, setCodex] = useState<CodexProgress>(() => loadCodex());
  const [muted, setMuted] = useState(false);
  const [onboardingStep, setOnboardingStep] = useState<number>(() => {
    try {
      return localStorage.getItem(ONBOARDING_STORAGE_KEY) === 'done' ? 3 : 0;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    sfx.muted = muted;
  }, [muted]);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 2600);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    if (!starUpToast) return;
    const t = setTimeout(() => setStarUpToast(null), 2200);
    return () => clearTimeout(t);
  }, [starUpToast]);

  const updateCodex = useCallback((updater: (prev: CodexProgress) => CodexProgress) => {
    setCodex((prev) => {
      const next = updater(prev);
      saveCodex(next);
      return next;
    });
  }, []);

  const advanceOnboarding = useCallback((step: number) => {
    setOnboardingStep((prev) => {
      const next = Math.max(prev, step);
      if (next >= 3) {
        try {
          localStorage.setItem(ONBOARDING_STORAGE_KEY, 'done');
        } catch {
          // ignore
        }
      }
      return next;
    });
  }, []);

  const deployedUnits = useMemo(
    () => units.filter((u) => u.location.type === 'board'),
    [units],
  );

  const benchUnits = useMemo(
    () => units.filter((u) => u.location.type === 'bench'),
    [units],
  );

  const activeTraits = useMemo(() => computeActiveTraits(units), [units]);
  const busTopology = useMemo(() => computeArchitectureBuses(units), [units]);
  const currentWaveDef = WAVES[Math.min(WAVES.length - 1, Math.max(0, wave - 1))];

  const startNewRun = useCallback(
    (selectedMode: GameMode) => {
      const starterUnits: BoardUnitInstance[] = [
        {
          uid: nextUid('u'),
          defId: 'sensor',
          star: 1,
          items: [],
          location: { type: 'board', row: 2, col: 2 },
          episodicStacks: 0,
        },
        {
          uid: nextUid('u'),
          defId: 'react',
          star: 1,
          items: [],
          location: { type: 'board', row: 3, col: 2 },
          episodicStacks: 0,
        },
      ];

      const initialShop = rollShop({
        wave: 1,
        level: 3,
        mode: selectedMode,
        ownedUnits: starterUnits,
      });
      // Guarantee at least one ToolReg in opening shop so Wave 1 bus wiring is immediately discoverable!
      if (selectedMode === 'campaign' && !initialShop.some((s) => s.defId === 'toolreg')) {
        initialShop[0] = { slotIndex: 0, defId: 'toolreg', purchased: false };
      }

      setMode(selectedMode);
      setWave(1);
      setWinsSoFar(0);
      setPlayerHp(100);
      setGold(selectedMode === 'sandbox' ? 16 : 10);
      setLevel(3);
      setXp(0);
      setFreeRolls(0);
      setUnits(starterUnits);
      setShop(initialShop);
      setItemBag(['role', 'cot']);
      setRemovers(1);
      setAugments([]);
      setPendingAugments([]);
      setActivePromptCommand(null);
      setActiveBlueprintId(selectedMode === 'campaign' ? 'react_tool_rush' : null);
      setCombatRecording(null);
      setPreviousAttemptMetrics(null);
      setPrepSnapshot(null);
      setSelectedUnitUid(null);

      updateCodex((prev) => ({ ...prev, totalRuns: prev.totalRuns + 1 }));
      setPhase('PREP');
      sfx.playStartBattle();
    },
    [updateCodex],
  );

  const buyUnit = useCallback(
    (slotIndex: number) => {
      if (phase !== 'PREP') return;
      const slot = shop[slotIndex];
      if (!slot || slot.purchased || !slot.defId) return;
      const def = UNITS[slot.defId];
      if (!def) return;

      const check = canPurchaseUnit(slot.defId, units, gold);
      if (!check.canBuy) {
        showNotice(check.reason ?? '无法购买');
        return;
      }

      const benchSlot = getFreeBenchSlot(units);
      const newInst: BoardUnitInstance = {
        uid: nextUid('u'),
        defId: slot.defId,
        star: 1,
        items: [],
        location: { type: 'bench', slot: benchSlot === -1 ? 99 : benchSlot },
        episodicStacks: 0,
      };

      const merged = resolveStarUps([...units, newInst]);
      setUnits(merged.units);
      if (merged.overflowItems.length > 0) {
        setItemBag((prev) => [...prev, ...merged.overflowItems]);
      }

      setGold((g) => g - def.cost);
      setShop((prev) => prev.map((s) => (s.slotIndex === slotIndex ? { ...s, purchased: true } : s)));
      updateCodex((prev) =>
        prev.unlockedUnitIds.includes(def.id)
          ? prev
          : { ...prev, unlockedUnitIds: [...prev.unlockedUnitIds, def.id] },
      );

      if (merged.starUpEvents.length > 0) {
        const last = merged.starUpEvents[merged.starUpEvents.length - 1];
        const upDef = UNITS[last.defId];
        setStarUpToast({
          text: `★ 升星突破！${upDef?.name ?? last.defId} 晋升 ${last.newStar}★`,
          star: last.newStar,
          uid: last.targetUid,
          ts: performance.now(),
          id: Date.now(),
        });
        setSelectedUnitUid(last.targetUid);
        sfx.playStarUp(last.newStar);
      } else {
        setSelectedUnitUid(newInst.uid);
        sfx.playBuy();
      }
      if (onboardingStep === 0) advanceOnboarding(1);
    },
    [phase, shop, units, gold, showNotice, updateCodex, onboardingStep, advanceOnboarding],
  );

  const rerollShop = useCallback(() => {
    if (phase !== 'PREP') return;
    if (freeRolls > 0) {
      setFreeRolls((f) => f - 1);
    } else {
      if (gold < ROLL_COST) {
        showNotice('金币不足（刷新需要 2 金币）');
        return;
      }
      setGold((g) => g - ROLL_COST);
    }
    setShop(
      rollShop({
        wave,
        level,
        mode,
        ownedUnits: units,
        hasFewShotAugment: augments.includes('few_shot_library'),
      }),
    );
    sfx.playRoll();
  }, [phase, freeRolls, gold, wave, level, mode, units, augments, showNotice]);

  const buyXp = useCallback(() => {
    if (phase !== 'PREP') return;
    if (level >= 7) {
      showNotice('已达最高 7 级人口上限');
      return;
    }
    if (gold < XP_COST) {
      showNotice('金币不足（升级经验需要 4 金币）');
      return;
    }
    setGold((g) => g - XP_COST);
    const needed = LEVEL_XP_CURVE[level] ?? 999;
    if (xp + XP_GAIN >= needed) {
      setLevel((l) => Math.min(7, l + 1));
      setXp(xp + XP_GAIN - needed);
      showNotice(`人口升级至 ${level + 1} 级！可上阵 ${level + 1} 枚智能体`);
      sfx.playStarUp(2);
    } else {
      setXp((x) => x + XP_GAIN);
      sfx.playBuy();
    }
  }, [phase, level, gold, xp, showNotice]);

  const moveUnit = useCallback(
    (uid: string, target: { type: 'board'; row: number; col: number } | { type: 'bench'; slot: number }) => {
      if (phase !== 'PREP') return;
      const moving = units.find((u) => u.uid === uid);
      if (!moving) return;

      if (target.type === 'board' && target.row < PLAYER_MIN_ROW) {
        showNotice('己方智能体只能部署在下方 2 行阵区');
        return;
      }

      // Check if target is occupied (swap!)
      const occupant = units.find((u) => {
        if (u.uid === uid) return false;
        if (target.type === 'board' && u.location.type === 'board') {
          return u.location.row === target.row && u.location.col === target.col;
        }
        if (target.type === 'bench' && u.location.type === 'bench') {
          return u.location.slot === target.slot;
        }
        return false;
      });

      // Enforce population limit when moving bench -> empty board hex
      if (moving.location.type === 'bench' && target.type === 'board' && !occupant) {
        const currentBoardCount = units.filter((u) => u.location.type === 'board').length;
        if (currentBoardCount >= level) {
          showNotice(`当前人口上限 ${level}（可点击“升人口”或与场上棋子互换位置）`);
          return;
        }
      }

      const prevBusCount = busTopology.links.length;
      const nextUnits = units.map((u) => {
        if (u.uid === uid) return { ...u, location: target };
        if (occupant && u.uid === occupant.uid) return { ...u, location: moving.location };
        return u;
      });

      setUnits(nextUnits);
      setSelectedUnitUid(uid);

      const nextBusCount = computeArchitectureBuses(nextUnits).links.length;
      if (nextBusCount > prevBusCount) {
        sfx.playBusWire();
        if (onboardingStep <= 1) advanceOnboarding(2);
      } else {
        sfx.playPlace();
      }
    },
    [phase, units, level, showNotice, busTopology.links.length, onboardingStep, advanceOnboarding],
  );

  const quickDeployOrBench = useCallback(
    (uid: string) => {
      if (phase !== 'PREP') return;
      const u = units.find((x) => x.uid === uid);
      if (!u) return;
      if (u.location.type === 'bench') {
        const currentBoardCount = units.filter((x) => x.location.type === 'board').length;
        if (currentBoardCount >= level) {
          showNotice(`人口已满 (${level}/${level})，请先升人口或拖拽互换`);
          return;
        }
        const occupied = new Set(
          units
            .filter((x): x is BoardUnitInstance & { location: { type: 'board'; row: number; col: number } } => x.location.type === 'board')
            .map((x) => `${x.location.row},${x.location.col}`),
        );
        const preferredRows = UNITS[u.defId]?.range === 1 ? [2, 3] : [3, 2];
        for (const r of preferredRows) {
          for (const c of [2, 3, 1, 4, 0, 5]) {
            if (!occupied.has(`${r},${c}`)) {
              moveUnit(uid, { type: 'board', row: r, col: c });
              return;
            }
          }
        }
      } else {
        const slot = getFreeBenchSlot(units);
        if (slot === -1) {
          showNotice('备战席已满');
          return;
        }
        moveUnit(uid, { type: 'bench', slot });
      }
    },
    [phase, units, level, showNotice, moveUnit],
  );

  const sellUnit = useCallback(
    (uid: string) => {
      if (phase !== 'PREP') return;
      const target = units.find((u) => u.uid === uid);
      if (!target) return;
      const refund = getSellValue(target);
      setUnits((prev) => prev.filter((u) => u.uid !== uid));
      setGold((g) => g + refund);
      if (target.items.length > 0) {
        setItemBag((prev) => [...prev, ...target.items]);
      }
      if (selectedUnitUid === uid) setSelectedUnitUid(null);
      sfx.playRoll();
    },
    [phase, units, selectedUnitUid],
  );

  const equipItem = useCallback(
    (bagIndex: number, targetUid: string) => {
      if (phase !== 'PREP') return;
      const itemId = itemBag[bagIndex];
      if (!itemId) return;
      const target = units.find((u) => u.uid === targetUid);
      if (!target) return;

      const res = equipItemOnUnit(target.items, itemId);
      if (!res.ok) {
        showNotice('该智能体装备槽已满（最多 3 件），可使用免费拆装器卸下');
        return;
      }

      setUnits((prev) => prev.map((u) => (u.uid === targetUid ? { ...u, items: res.nextItems } : u)));
      setItemBag((prev) => prev.filter((_, idx) => idx !== bagIndex));
      setSelectedUnitUid(targetUid);

      if (res.craftedItem) {
        sfx.playCraft();
        updateCodex((prev) =>
          prev.craftedItemIds.includes(res.craftedItem!)
            ? prev
            : { ...prev, craftedItemIds: [...prev.craftedItemIds, res.craftedItem!] },
        );
        showNotice(`✨ 合成成功！${ITEMS[res.craftedItem].icon} ${ITEMS[res.craftedItem].name}`);
      } else {
        sfx.playPlace();
      }
      if (onboardingStep <= 1) advanceOnboarding(2);
    },
    [phase, itemBag, units, showNotice, updateCodex, onboardingStep, advanceOnboarding],
  );

  const removeItemsFromUnit = useCallback(
    (targetUid: string) => {
      if (phase !== 'PREP') return;
      if (removers <= 0) {
        showNotice('拆装器不足（每通关 2 关自动补充 1 个）');
        return;
      }
      const target = units.find((u) => u.uid === targetUid);
      if (!target || target.items.length === 0) {
        showNotice('该棋子当前没有装备');
        return;
      }
      setRemovers((r) => r - 1);
      setItemBag((prev) => [...prev, ...target.items]);
      setUnits((prev) => prev.map((u) => (u.uid === targetUid ? { ...u, items: [] } : u)));
      sfx.playRoll();
      showNotice('已无损拆下全部智能体插件，放回背包');
    },
    [phase, removers, units, showNotice],
  );

  const selectPromptCommand = useCallback(
    (opt: PromptCommandOption) => {
      setActivePromptCommand(opt);
      updateCodex((prev) =>
        prev.seenPromptCommandIds.includes(opt.id)
          ? prev
          : { ...prev, seenPromptCommandIds: [...prev.seenPromptCommandIds, opt.id] },
      );
      setPhase('PREP');
      sfx.playCraft();
      // Launch battle right after choosing prompt command
      const deployed = units.filter((u) => u.location.type === 'board');
      if (deployed.length > 0) {
        setPrepSnapshot({
          units: units.map((u) => ({ ...u, items: [...u.items] })),
          itemBag: [...itemBag],
          gold,
          level,
          xp,
          removers,
          activePromptCommand: opt,
        });
        const rec = simulateCombat({
          boardUnits: units,
          wave,
          augments,
          promptCommand: opt,
          winsSoFar,
          seed: wave * 7919 + Date.now() % 997,
        });
        setCombatRecording(rec);
        setPhase('COMBAT');
        sfx.playStartBattle();
        advanceOnboarding(3);
      }
    },
    [updateCodex, units, itemBag, gold, level, xp, removers, wave, augments, winsSoFar, advanceOnboarding],
  );

  const startCombat = useCallback(() => {
    if (phase !== 'PREP') return;
    const deployed = units.filter((u) => u.location.type === 'board');
    if (deployed.length === 0) {
      showNotice('请至少拖拽 1 枚智能体上阵后再开战！');
      return;
    }

    setPrepSnapshot({
      units: units.map((u) => ({ ...u, items: [...u.items] })),
      itemBag: [...itemBag],
      gold,
      level,
      xp,
      removers,
      activePromptCommand: null,
    });

    const rec = simulateCombat({
      boardUnits: units,
      wave,
      augments,
      promptCommand: null,
      winsSoFar,
      seed: wave * 7919 + (Date.now() % 997),
    });
    setCombatRecording(rec);
    setPhase('COMBAT');
    sfx.playStartBattle();
    advanceOnboarding(3);
  }, [
    phase,
    units,
    wave,
    activePromptCommand,
    itemBag,
    gold,
    level,
    xp,
    removers,
    augments,
    winsSoFar,
    showNotice,
    advanceOnboarding,
  ]);

  const finishCombatPlayback = useCallback(() => {
    if (!combatRecording) return;
    if (combatRecording.metrics.winner === 'player') {
      sfx.playVictory();
    } else {
      sfx.playDefeat();
    }
    setPhase('REVIEW');
  }, [combatRecording]);

  /**
   * Zero-penalty Debug Retry: restores exact pre-battle state so the player can
   * re-wire Architecture Buses, swap items, or pick a better Prompt Command and compare A/B metrics!
   */
  const debugRetryWave = useCallback(() => {
    if (!prepSnapshot || !combatRecording) return;
    setPreviousAttemptMetrics(combatRecording.metrics);
    setUnits(prepSnapshot.units);
    setItemBag(prepSnapshot.itemBag);
    setGold(prepSnapshot.gold);
    setLevel(prepSnapshot.level);
    setXp(prepSnapshot.xp);
    setRemovers(prepSnapshot.removers);
    // Allow re-picking the Prompt Command if this wave has one!
    setActivePromptCommand(null);
    setCombatRecording(null);
    setPhase('PREP');
    showNotice('已恢复战前状态（0 扣血）！重新调整站位或装备再打一次');
  }, [prepSnapshot, combatRecording, showNotice]);

  const selectAugment = useCallback(
    (augId: string) => {
      setAugments((prev) => [...prev, augId]);
      if (augId === 'few_shot_library') {
        setGold((g) => g + 7);
        setItemBag((b) => [...b, pickRandomBaseItem()]);
      } else if (augId === 'hello_open_source') {
        setGold((g) => g + 4);
        setFreeRolls((f) => f + 1);
        const threeCosts = UNIT_LIST.filter((u) => u.cost === 3);
        const gift = threeCosts[Math.floor(Math.random() * threeCosts.length)];
        const slot = getFreeBenchSlot(units);
        if (gift && slot !== -1) {
          const merged = resolveStarUps([
            ...units,
            { uid: nextUid('u'), defId: gift.id, star: 1, items: [], location: { type: 'bench', slot }, episodicStacks: 0 },
          ]);
          setUnits(merged.units);
        }
      } else if (augId === 'mcp_ecosystem') {
        setItemBag((b) => [...b, pickRandomBaseItem(), pickRandomBaseItem()]);
      } else if (augId === 'sft_cold_start') {
        setLevel((l) => Math.min(7, l + 1));
      }
      setPendingAugments([]);
      setPhase('PREP');
      sfx.playStarUp(2);
    },
    [units],
  );

  const continueAfterReview = useCallback(() => {
    if (!combatRecording) return;
    const won = combatRecording.metrics.winner === 'player';

    if (won) {
      updateCodex((prev) => ({
        ...prev,
        clearedWaves: prev.clearedWaves.includes(wave) ? prev.clearedWaves : [...prev.clearedWaves, wave],
        bestClearMode: wave === WAVES.length ? mode : prev.bestClearMode,
      }));
    }

    let nextHp = playerHp;
    if (!won) {
      const dmg = 18 + wave * 2;
      nextHp = Math.max(0, playerHp - dmg);
      setPlayerHp(nextHp);
      if (nextHp <= 0) {
        setPhase('DEFEAT');
        return;
      }
    }

    if (won && wave >= WAVES.length) {
      setPhase('VICTORY');
      return;
    }

    const nextWave = won ? wave + 1 : wave;
    const nextWins = won ? winsSoFar + 1 : winsSoFar;
    setWinsSoFar(nextWins);

    // Rewards: base wave gold + interest + token budget bonus
    const interest = computeInterest(gold, augments.includes('token_budget_ctrl') ? 2 : 0);
    const waveReward = currentWaveDef.rewardGold + (augments.includes('token_budget_ctrl') ? 3 : 0);
    const nextGold = gold + waveReward + interest;
    setGold(nextGold);

    // Passive +2 XP per round
    let nextLevel = level;
    let nextXp = xp + 2;
    const needed = LEVEL_XP_CURVE[nextLevel] ?? 999;
    if (nextLevel < 7 && nextXp >= needed) {
      nextLevel += 1;
      nextXp -= needed;
    }
    setLevel(nextLevel);
    setXp(nextXp);

    // Episodic Memory permanent stack growth on win
    let nextUnits = units;
    if (won) {
      nextUnits = units.map((u) =>
        u.defId === 'episodic' ? { ...u, episodicStacks: u.episodicStacks + 1 } : u,
      );
      setUnits(nextUnits);
    }

    // Item drops + periodic free remover every 2 cleared waves
    const dropCount = currentWaveDef.dropItems + (won && augments.includes('gaia_benchmark') ? 1 : 0);
    if (dropCount > 0) {
      const drops: ItemId[] = Array.from({ length: dropCount }, () => pickRandomBaseItem());
      setItemBag((prev) => [...prev, ...drops]);
    }
    if (won && nextWave % 2 === 1) {
      setRemovers((r) => r + 1);
    }

    if (augments.includes('hello_open_source')) {
      setFreeRolls(1);
    }

    setWave(nextWave);
    setActivePromptCommand(null);
    setPreviousAttemptMetrics(null);
    setCombatRecording(null);

    // Roll fresh shop for next wave
    setShop(
      rollShop({
        wave: nextWave,
        level: nextLevel,
        mode,
        ownedUnits: nextUnits,
        hasFewShotAugment: augments.includes('few_shot_library'),
      }),
    );

    // Trigger Augment 3-choice before Wave 3, 5, 8!
    if (won && (nextWave === 3 || nextWave === 5 || nextWave === 8)) {
      const pool = AUGMENTS.filter((a) => !augments.includes(a.id));
      const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
      if (shuffled.length === 3) {
        setPendingAugments(shuffled);
        setPhase('AUGMENT');
        return;
      }
    }

    setPhase('PREP');
  }, [
    combatRecording,
    playerHp,
    wave,
    winsSoFar,
    gold,
    augments,
    currentWaveDef,
    level,
    xp,
    units,
    mode,
    updateCodex,
  ]);

  return {
    phase,
    setPhase,
    mode,
    wave,
    winsSoFar,
    playerHp,
    gold,
    level,
    xp,
    freeRolls,
    units,
    deployedUnits,
    benchUnits,
    shop,
    itemBag,
    removers,
    augments,
    pendingAugments,
    activePromptCommand,
    activeBlueprintId,
    setActiveBlueprintId,
    combatRecording,
    previousAttemptMetrics,
    selectedUnitUid,
    setSelectedUnitUid,
    starUpToast,
    notice,
    codex,
    muted,
    setMuted,
    onboardingStep,
    advanceOnboarding,
    activeTraits,
    busTopology,
    currentWaveDef,
    startNewRun,
    buyUnit,
    rerollShop,
    buyXp,
    moveUnit,
    quickDeployOrBench,
    sellUnit,
    equipItem,
    removeItemsFromUnit,
    selectPromptCommand,
    startCombat,
    finishCombatPlayback,
    debugRetryWave,
    selectAugment,
    continueAfterReview,
  };
}
