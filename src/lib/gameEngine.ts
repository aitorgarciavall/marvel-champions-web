import type {
  CampaignState,
  CardData,
  CardInstance,
  ExtraVillainUnit,
  GameLogEntry,
  GamePromptAlert,
  GamePromptOption,
  GameState,
  LobbyPlayer,
  PendingEventTargetState,
  PlayerAspect,
  PlayerDeckChoice,
  PlayerState,
  ResourcePool,
  ScenarioConfig,
  SpecialHeroDeck,
  StatusTokens,
  VillainActivationState,
  VillainState,
} from "@/types/marvel";
import {
  buildAutoDeckSlots,
  canCardCancelBoost,
  canCardCancelRevealedEncounter,
  canPlayUnderAnyPlayersControl,
  cleanCardText,
  getAllyEntersPlayAutoEffect,
  getAmplifyIconCount,
  getCardCostReductionAbility,
  getCardDrawAbility,
  getCardHealAbility,
  getCardReadyHeroAbility,
  getCardResourceAbility,
  getCardResourceRequirement,
  getCardResources,
  getCardStatModifiers,
  getCardTraitRequirement,
  getDamagePreventionInfo,
  getEncounterAutoEffect,
  getEncounterTriggeredActivation,
  getEventAutoEffect,
  getEventCostReductionInfo,
  getEventFormRestriction,
  getEventHealInfo,
  getEventReadyHeroInfo,
  getFormChangeResponseEffect,
  getHazardIconCount,
  getHinderAmount,
  getInciteValue,
  getPlayerAoeDamageInfo,
  getResourceSpendEffect,
  getResourceValueForTarget,
  getRetaliateValue,
  getSchemePreventionInfo,
  getStatusCount,
  getTeamUpRequirements,
  getUpgradeAttachmentTargetKind,
  getUsesCount,
  getVictoryPoints,
  hasCrisisIcon,
  hasGuardKeyword,
  hasOverkillKeyword,
  hasPatrolKeyword,
  hasPerilKeyword,
  hasPiercingKeyword,
  hasQuickstrikeKeyword,
  hasRangedKeyword,
  hasRestrictedKeyword,
  hasSetupKeyword,
  hasStalwartKeyword,
  hasSteadyKeyword,
  hasSurgeKeyword,
  hasToughnessKeyword,
  hasVictoryKeyword,
  hasVillainousKeyword,
  hasWhenDefeatedEffect,
  hasWhenRevealedEffect,
  isPermanentCard,
  isShadowOfThePastCard,
  isStatusEffective,
  shouldDiscardOnFlipToAlterEgo,
  type CardCatalogIndex,
  type ResourceEvalContext,
} from "@/lib/cards";
import {
  applyBasicActionIdentityTriggers,
  applyCardPlayedIdentityTriggers,
  applyDefeatIdentityTriggers,
  applyExtendedFormChangeResponses,
  applyGrootDamageAbsorption,
  applyIdentitySetupRules,
  applyPlayerTookDamageIdentityTriggers,
  applyPreEndPlayerPhaseIdentityTriggers,
  applyStartPlayerPhaseIdentityTriggers,
  resolveIdentityModal,
  triggerIdentityActiveAbility,
} from "@/lib/identityAbilities";
import {
  applyBoostCardStarEffect,
  applyMainSchemeStep1Triggers,
  applyVillainFlipToHeroTrigger,
  applyVillainPostActivationTriggers,
  applyVillainPreActivationTriggers,
  getVillainDynamicAttackBonus,
  getVillainExtraBoostCount,
  hasVillainConditionalPiercing,
  interceptVillainDamageWithAttachments,
  isVillainModalKey,
  resolveRevealedEncounterEffect,
  resolveVillainModal,
  triggerRemoveVillainAttachment,
} from "@/lib/villainAbilities";
import {
  applyAllyAfterActionTriggers,
  applyAllyLeavesPlayTriggers,
  applyExtendedAllyEntersPlay,
  applySpecialPlayerEvent,
  applySupportStartPlayerPhaseTriggers,
  isPlayerCardModalKey,
  resolvePlayerCardModal,
  triggerAllyActiveAction,
  triggerSupportActiveAction,
} from "@/lib/playerCardsAbilities";
import {
  applyCheatDeathUpgrades,
  applyUpgradeStartPlayerPhaseTriggers,
  applyUpgradeTriggersOnCardPlayed,
  applyUpgradeTriggersOnDefeat,
  applyUpgradeTriggersOnDefendOrDamage,
  applyUpgradeTriggersOnFlip,
  autoFlipShadowcatMassForm,
  getAttachedAllyBonuses,
  getEnemyAttachmentModifiers,
  getPlayerRestrictedLimit,
  isShadowcatPhased,
  triggerUpgradeActiveAction,
  tryInterceptEnemyAttackWithUpgrade,
} from "@/lib/upgradeAbilities";
import { applySideSchemeWhenDefeated } from "@/lib/sideSchemeRewards";

export function uid(prefix = "c"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

export function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function emptyStatus(): StatusTokens {
  return { stunned: false, confused: false, tough: false, stunnedCount: 0, confusedCount: 0 };
}

export function clearStatusKind(
  status: StatusTokens,
  kind: "stunned" | "confused"
): StatusTokens {
  if (kind === "stunned") {
    return { ...status, stunned: false, stunnedCount: 0 };
  }
  return { ...status, confused: false, confusedCount: 0 };
}

export function toggleStatusSmart(
  status: StatusTokens,
  kind: keyof StatusTokens,
  opts: { isStalwart?: boolean; isSteady?: boolean }
): { next: StatusTokens; blockedByStalwart?: boolean; labelDelta: string } {
  if (kind === "tough") {
    const nextTough = !status.tough;
    return {
      next: { ...status, tough: nextTough },
      labelDelta: nextTough ? "guanya Dur" : "perd Dur",
    };
  }
  if (kind !== "stunned" && kind !== "confused") {
    return { next: status, labelDelta: "" };
  }
  const name = kind === "stunned" ? "Atordit" : "Confús";
  const cur = getStatusCount(status, kind);
  if (opts.isStalwart && cur === 0) {
    return { next: status, blockedByStalwart: true, labelDelta: "" };
  }
  const max = opts.isSteady ? 2 : 1;
  const nextCount = cur >= max ? 0 : cur + 1;
  const next: StatusTokens =
    kind === "stunned"
      ? { ...status, stunned: nextCount > 0, stunnedCount: nextCount }
      : { ...status, confused: nextCount > 0, confusedCount: nextCount };
  const labelDelta =
    nextCount === 0
      ? `perd ${name}`
      : opts.isSteady
      ? `té ${name} (${nextCount}/2 — Tesón)`
      : `guanya ${name}`;
  return { next, labelDelta };
}

export function getVillainKeywords(villain: VillainState, catalog: CardCatalogIndex) {
  const cards = [
    catalog.byCode.get(villain.villainStages[villain.currentStageIndex]),
    ...villain.attachments.map((a) => catalog.byCode.get(a.code)),
    ...villain.environments.map((e) => catalog.byCode.get(e.code)),
  ];
  return {
    stalwart: cards.some((c) => hasStalwartKeyword(c)),
    steady: cards.some((c) => hasSteadyKeyword(c)),
    retaliate: cards.reduce((s, c) => s + getRetaliateValue(c), 0),
    overkill: cards.some((c) => hasOverkillKeyword(c)),
    piercing: cards.some((c) => hasPiercingKeyword(c)) || hasVillainConditionalPiercing(villain, catalog),
    ranged: cards.some((c) => hasRangedKeyword(c)),
  };
}

export function getHeroKeywords(player: PlayerState, catalog: CardCatalogIndex) {
  const activeCode =
    player.identityForms && player.identityForms.length > 2
      ? player.identityForms[player.currentFormIndex ?? 0] ??
        (player.isAlterEgo ? player.alterEgoCode : player.heroCode)
      : player.isAlterEgo
      ? player.alterEgoCode
      : player.heroCode;
  const idCard = catalog.byCode.get(activeCode);
  const upgrades = player.playArea
    .map((c) => catalog.byCode.get(c.code))
    .filter((c) => c && c.type_code !== "ally");
  const cards = [idCard, ...upgrades];
  return {
    stalwart: cards.some((c) => hasStalwartKeyword(c)),
    steady: cards.some((c) => hasSteadyKeyword(c)),
    retaliate: player.isAlterEgo ? 0 : cards.reduce((s, c) => s + getRetaliateValue(c), 0),
    ranged: cards.some((c) => hasRangedKeyword(c)),
    overkill: cards.some((c) => hasOverkillKeyword(c)),
    piercing: cards.some((c) => hasPiercingKeyword(c)),
  };
}

export interface EffectiveHeroStats {
  baseThwart: number;
  baseAttack: number;
  baseDefense: number;
  baseRecover: number;
  baseHandSize: number;
  thwart: number;
  attack: number;
  defense: number;
  recover: number;
  handSize: number;
  bonusThwart: number;
  bonusAttack: number;
  bonusDefense: number;
  bonusRecover: number;
  bonusMaxHp: number;
  bonusHandSize: number;
  allyThwartBonus: number;
  allyAttackBonus: number;
  allyMaxHpBonus: number;
  allyLimit: number;
}

export function getActiveIdentityCode(player: PlayerState): string {
  if (player.identityForms && player.identityForms.length > 2) {
    return (
      player.identityForms[player.currentFormIndex ?? 0] ??
      (player.isAlterEgo ? player.alterEgoCode : player.heroCode)
    );
  }
  return player.isAlterEgo ? player.alterEgoCode : player.heroCode;
}

/**
 * Computes real effective Hero/Alter-Ego stats including all passive in-play upgrades/supports
 * (Armored Vest, Combat Training, Heroic Intuition, Down Time, Endurance, Symbiote Suit,
 * Asgard, Iron Man Tech hand size, Boot Camp, Team Training, Triskelion, Storm Weather, etc.).
 */
export function getEffectiveHeroStats(
  player: PlayerState,
  catalog: CardCatalogIndex
): EffectiveHeroStats {
  const idCard = catalog.byCode.get(getActiveIdentityCode(player));
  const heroCard = catalog.byCode.get(player.heroCode);
  const aeCard = catalog.byCode.get(player.alterEgoCode);

  const baseThwart = (player.isAlterEgo ? heroCard?.thwart : idCard?.thwart) ?? 1;
  const baseAttack = (player.isAlterEgo ? heroCard?.attack : idCard?.attack) ?? 2;
  const baseDefense = (player.isAlterEgo ? heroCard?.defense : idCard?.defense) ?? 2;
  const baseRecover = (player.isAlterEgo ? idCard?.recover : aeCard?.recover) ?? 3;
  const baseHandSize = idCard?.hand_size ?? (player.isAlterEgo ? 6 : 5);

  let bonusThwart = 0;
  let bonusAttack = 0;
  let bonusDefense = 0;
  let bonusRecover = 0;
  let bonusMaxHp = 0;
  let bonusHandSize = 0;
  let allyThwartBonus = 0;
  let allyAttackBonus = 0;
  let allyMaxHpBonus = 0;
  let allyLimitBonus = 0;

  const inPlayCards: (CardData | undefined)[] = player.playArea.map((c) =>
    catalog.byCode.get(c.code)
  );
  if (player.specialDeck?.mode === "weather" && player.specialDeck.activeCard) {
    inPlayCards.push(catalog.byCode.get(player.specialDeck.activeCard.code));
  }

  for (const card of inPlayCards) {
    if (!card) continue;
    const m = getCardStatModifiers(card);
    bonusThwart += m.thwart;
    bonusAttack += m.attack;
    bonusDefense += m.defense;
    bonusRecover += m.recover;
    bonusMaxHp += m.maxHp;
    if (m.handSize !== 0 && (!m.handSizeHeroOnly || !player.isAlterEgo)) {
      bonusHandSize += m.handSize;
    }
    allyThwartBonus += m.allyThwart;
    allyAttackBonus += m.allyAttack;
    allyMaxHpBonus += m.allyMaxHp;
    allyLimitBonus += m.allyLimit;
  }

  // Special identity rule: Iron Man (Hero) gets +1 hand size per Tech upgrade (max hand size 7)
  if (
    !player.isAlterEgo &&
    (idCard?.card_set_code === "iron_man" || idCard?.code === "01029a")
  ) {
    const techUpgrades = player.playArea.filter((c) => {
      const ci = catalog.byCode.get(c.code);
      return (
        ci?.type_code === "upgrade" &&
        /\b(?:tech|tecnolog)/i.test(`${ci.real_traits ?? ""} ${ci.traits ?? ""}`)
      );
    }).length;
    const cappedAdd = Math.max(0, Math.min(7, baseHandSize + techUpgrades) - baseHandSize);
    bonusHandSize += cappedAdd;
  }

  // Spider-Woman Hero (04031a): Superhuman Agility (+1 THW/ATK/DEF per unique aspect played this round)
  if (!player.isAlterEgo && idCard?.code === "04031a" && (player.roundAspectBonuses?.length ?? 0) > 0) {
    const n = player.roundAspectBonuses!.length;
    bonusThwart += n;
    bonusAttack += n;
    bonusDefense += n;
  }

  // Adam Warlock Leadership / round Hero stat bonus
  if (!player.isAlterEgo && (player.roundHeroStatBonus ?? 0) > 0) {
    bonusThwart += player.roundHeroStatBonus!;
    bonusAttack += player.roundHeroStatBonus!;
    bonusDefense += player.roundHeroStatBonus!;
  }

  // Fluid Motion phase attack bonus & Hand Cannon / Godslayer / Sharp Claws next basic attack bonus
  if (!player.isAlterEgo && (player.phaseAttackBonus ?? 0) > 0) {
    bonusAttack += player.phaseAttackBonus!;
  }
  if (!player.isAlterEgo && (player.nextBasicAttackBonus?.atk ?? 0) > 0) {
    bonusAttack += player.nextBasicAttackBonus!.atk;
  }

  // Drax Hero (19001a): +1 ATK per vengeance counter
  if (!player.isAlterEgo && idCard?.code === "19001a" && (player.identityCounters ?? 0) > 0) {
    bonusAttack += player.identityCounters!;
  }

  // Wonder Man Hero (58001a): +1 ATK per card tucked under Ionic Physiology (tracked via counters)
  if (!player.isAlterEgo && idCard?.code === "58001a") {
    const ionic = player.playArea.find((c) => c.code === "58002");
    if (ionic && ionic.counters > 0) {
      bonusAttack += ionic.counters;
    }
  }

  // Vision AE (26001b): Dense (+2 REC), Intangible (+1 hand size)
  if (player.isAlterEgo && idCard?.code === "26001b") {
    const massForm = player.playArea.find((c) => catalog.byCode.get(c.code)?.card_set_code === "vision" && catalog.byCode.get(c.code)?.permanent);
    if (massForm) {
      if (massForm.faceDown) {
        bonusRecover += 2; // Dense side
      } else {
        bonusHandSize += 1; // Intangible side
      }
    }
  }

  return {
    baseThwart,
    baseAttack,
    baseDefense,
    baseRecover,
    baseHandSize,
    thwart: Math.max(0, baseThwart + bonusThwart),
    attack: Math.max(0, baseAttack + bonusAttack),
    defense: Math.max(0, baseDefense + bonusDefense),
    recover: Math.max(0, baseRecover + bonusRecover),
    handSize: Math.max(1, baseHandSize + bonusHandSize),
    bonusThwart,
    bonusAttack,
    bonusDefense,
    bonusRecover,
    bonusMaxHp,
    bonusHandSize,
    allyThwartBonus,
    allyAttackBonus,
    allyMaxHpBonus,
    allyLimit: 3 + allyLimitBonus,
  };
}

export function countGlobalHazardIcons(state: GameState, catalog: CardCatalogIndex): number {
  if (!state.villain) return 0;
  const allEncounterInPlay = [
    ...state.villain.sideSchemes,
    ...state.villain.environments,
    ...state.villain.attachments,
    ...state.players.flatMap((p) => p.engagedMinions),
  ];
  return allEncounterInPlay.reduce(
    (sum, inst) => sum + getHazardIconCount(catalog.byCode.get(inst.code)),
    0
  );
}

export function countGlobalAmplifyIcons(state: GameState, catalog: CardCatalogIndex): number {
  if (!state.villain) return 0;
  const allEncounterInPlay = [
    ...state.villain.sideSchemes,
    ...state.villain.environments,
    ...state.villain.attachments,
    ...state.players.flatMap((p) => p.engagedMinions),
  ];
  return allEncounterInPlay.reduce(
    (sum, inst) => sum + getAmplifyIconCount(catalog.byCode.get(inst.code)),
    0
  );
}

export function buildResourceEvalContext(
  state: GameState,
  player: PlayerState,
  catalog: CardCatalogIndex
): ResourceEvalContext {
  const allyCount = player.playArea.filter(
    (c) => catalog.byCode.get(c.code)?.type_code === "ally"
  ).length;
  const idCard = catalog.byCode.get(getActiveIdentityCode(player));
  let defenderCharacterCount = /\bdefender\b/i.test(
    `${idCard?.real_traits ?? ""} ${idCard?.traits ?? ""}`
  )
    ? 1
    : 0;
  for (const c of player.playArea) {
    const ci = catalog.byCode.get(c.code);
    if (
      ci?.type_code === "ally" &&
      /\bdefender\b/i.test(`${ci.real_traits ?? ""} ${ci.traits ?? ""}`)
    ) {
      defenderCharacterCount++;
    }
  }
  return {
    allyCount,
    accelerationTokens: state.villain?.accelerationTokens ?? 0,
    heroDamageTaken: Math.max(0, player.maxHp - player.hp),
    defenderCharacterCount,
    isAlterEgo: player.isAlterEgo,
  };
}

export interface MinionLabelInfo {
  fullName: string;
  baseName: string;
  tag: string | null;
  ownerPlayerId: string;
  ownerName: string;
}

/**
 * Assigns stable, unambiguous identifiers (#1, #2, #3...) to any duplicated minions on the table
 * (whether engaged with the same player or spread across multiple players) so both the board
 * and target-selection prompts clearly distinguish identical minions!
 */
export function buildMinionLabels(
  players: PlayerState[],
  catalog: CardCatalogIndex
): Map<string, MinionLabelInfo> {
  const countsByName = new Map<string, number>();
  for (const p of players) {
    for (const m of p.engagedMinions) {
      const baseName = catalog.byCode.get(m.code)?.name ?? m.code;
      const key = baseName.toLowerCase();
      countsByName.set(key, (countsByName.get(key) ?? 0) + 1);
    }
  }

  const seenByName = new Map<string, number>();
  const result = new Map<string, MinionLabelInfo>();
  for (const p of players) {
    for (const m of p.engagedMinions) {
      const baseName = catalog.byCode.get(m.code)?.name ?? m.code;
      const key = baseName.toLowerCase();
      const total = countsByName.get(key) ?? 1;
      const idx = (seenByName.get(key) ?? 0) + 1;
      seenByName.set(key, idx);
      const tag = total > 1 ? `#${idx}` : null;
      result.set(m.uid, {
        fullName: tag ? `${baseName} ${tag}` : baseName,
        baseName,
        tag,
        ownerPlayerId: p.id,
        ownerName: p.name,
      });
    }
  }
  return result;
}

export function isNamedCharacterInPlay(
  state: GameState,
  characterName: string,
  catalog: CardCatalogIndex
): boolean {
  const needle = characterName.toLowerCase();
  for (const p of state.players) {
    const hc = catalog.byCode.get(p.heroCode);
    const ac = catalog.byCode.get(p.alterEgoCode);
    if (
      (hc?.real_name || "").toLowerCase().includes(needle) ||
      (ac?.real_name || "").toLowerCase().includes(needle) ||
      (hc?.name || "").toLowerCase().includes(needle)
    ) {
      return true;
    }
    for (const c of p.playArea) {
      const ci = catalog.byCode.get(c.code);
      if (
        ci?.type_code === "ally" &&
        ((ci.real_name || "").toLowerCase().includes(needle) ||
          (ci.name || "").toLowerCase().includes(needle))
      ) {
        return true;
      }
    }
  }
  return false;
}

export function getMissingTeamUpCharacters(
  state: GameState,
  card: CardData | undefined,
  catalog: CardCatalogIndex
): string[] {
  const reqs = getTeamUpRequirements(card);
  if (!reqs) return [];
  const inPlayNames = new Set<string>();
  for (const p of state.players) {
    const hc = catalog.byCode.get(p.heroCode);
    const ac = catalog.byCode.get(p.alterEgoCode);
    if (hc?.real_name) inPlayNames.add(hc.real_name.toLowerCase());
    if (hc?.name) inPlayNames.add(hc.name.toLowerCase());
    if (ac?.real_name) inPlayNames.add(ac.real_name.toLowerCase());
    for (const c of p.playArea) {
      const ci = catalog.byCode.get(c.code);
      if (ci?.type_code === "ally") {
        if (ci.real_name) inPlayNames.add(ci.real_name.toLowerCase());
        if (ci.name) inPlayNames.add(ci.name.toLowerCase());
      }
    }
  }
  return reqs.filter((r) => !inPlayNames.has(r.toLowerCase()));
}

export function emptyResourcePool(): ResourcePool {
  return { energy: 0, physical: 0, mental: 0, wild: 0 };
}

export function poolTotal(pool?: ResourcePool): number {
  if (!pool) return 0;
  return pool.energy + pool.physical + pool.mental + pool.wild;
}

export function makeCardInstance(code: string, extra?: Partial<CardInstance>): CardInstance {
  return {
    uid: uid("card"),
    code,
    exhausted: false,
    faceDown: false,
    damage: 0,
    threat: 0,
    counters: 0,
    status: emptyStatus(),
    ...extra,
  };
}

export function createInitialGameState(
  roomId: string,
  hostId: string,
  hostName: string
): GameState {
  return {
    roomId,
    status: "lobby",
    outcome: "ongoing",
    round: 1,
    phase: "player",
    firstPlayerIndex: 0,
    scenario: {
      villainSetCode: "rhino",
      difficulty: "standard",
      standardSetCode: "standard",
      expertSetCode: "none",
      modularSetCode: "bomb_scare",
    },
    lobbyPlayers: [
      {
        id: hostId,
        name: hostName || "Jugador 1",
        isHost: true,
        ready: true,
        deckChoice: {
          heroCode: "01001a",
          aspect: "justice",
          deckName: "Spider-Man (Justícia)",
        },
      },
    ],
    players: [],
    villain: null,
    log: [
      {
        id: uid("log"),
        timestamp: Date.now(),
        actor: "Sistema",
        message: `Sala ${roomId} creada. Tria heroi, vilà i conjunt modular per començar!`,
        kind: "system",
      },
    ],
    updatedAt: Date.now(),
  };
}

export type AttackTarget =
  | { kind: "villain" }
  | { kind: "minion"; ownerPlayerId: string; cardUid: string };

export type ThwartTarget =
  | { kind: "mainScheme" }
  | { kind: "sideScheme"; cardUid: string };

export type CardZone =
  | "hand"
  | "deck"
  | "discard"
  | "playArea"
  | "engagedMinions"
  | "dealtEncounter"
  | "sideSchemes"
  | "attachments"
  | "environments"
  | "boostCards"
  | "encounterDeck"
  | "encounterDiscard"
  | "victoryDisplay";

export type GameAction =
  | { type: "JOIN_LOBBY"; playerId: string; name: string }
  | { type: "ADD_LOCAL_PLAYER"; name?: string }
  | { type: "REMOVE_LOBBY_PLAYER"; playerId: string }
  | {
      type: "UPDATE_LOBBY_PLAYER";
      playerId: string;
      name?: string;
      ready?: boolean;
      deckChoice?: Partial<PlayerDeckChoice>;
    }
  | { type: "UPDATE_SCENARIO"; scenario: Partial<ScenarioConfig> }
  | { type: "START_GAME" }
  | { type: "RETURN_TO_LOBBY" }
  | { type: "DRAW_CARD"; playerId: string; count?: number }
  | { type: "DRAW_TO_HAND_SIZE"; playerId: string }
  | { type: "SHUFFLE_DECK"; playerId: string }
  | { type: "MULLIGAN_CARD"; playerId: string; cardUid: string }
  | { type: "FLIP_IDENTITY"; playerId: string; force?: boolean }
  | { type: "SET_IDENTITY_FORM"; playerId: string; formIndex: number; force?: boolean }
  | { type: "FLIP_PLAY_CARD"; playerId: string; cardUid: string }
  | { type: "CAST_SPECIAL_DECK_CARD"; playerId: string }
  | { type: "SELECT_SPECIAL_CARD"; playerId: string; cardUid: string }
  | { type: "ADJUST_PURSUED"; delta: number }
  | { type: "ADJUST_EXTRA_VILLAIN_HP"; villainId: string; delta: number }
  | { type: "TOGGLE_EXTRA_VILLAIN_STATUS"; villainId: string; status: keyof StatusTokens }
  | { type: "SET_ACTIVE_EXTRA_VILLAIN"; villainId: string }
  | { type: "UPDATE_CAMPAIGN"; patch: Partial<CampaignState> }
  | { type: "TOGGLE_EPIC_AREAS" }
  | { type: "SET_PLAYER_AREA"; playerId: string; areaLabel: string }
  | {
      type: "USE_RESOURCE_ABILITY";
      playerId: string;
      source: "identity" | "playArea";
      cardUid?: string;
      targetPlayerId?: string;
    }
  | {
      type: "USE_COST_REDUCTION";
      playerId: string;
      source: "identity" | "playArea";
      cardUid?: string;
      targetPlayerId?: string;
    }
  | {
      type: "USE_DRAW_ABILITY";
      playerId: string;
      source: "identity" | "playArea";
      cardUid?: string;
      targetPlayerId?: string;
    }
  | {
      type: "USE_HEAL_ABILITY";
      playerId: string;
      cardUid: string;
      targetKind: "player" | "ally";
      targetPlayerId: string;
      targetAllyUid?: string;
    }
  | {
      type: "USE_PLAYER_AOE_ABILITY";
      playerId: string;
      cardUid: string;
      targetPlayerId: string;
    }
  | {
      type: "USE_READY_ABILITY";
      playerId: string;
      cardUid: string;
    }
  | {
      type: "RESOLVE_FRIENDLY_TARGET";
      targetKind: "player" | "ally";
      targetPlayerId: string;
      targetAllyUid?: string;
    }
  | { type: "CANCEL_FRIENDLY_TARGET" }
  | { type: "TOGGLE_EXHAUST_IDENTITY"; playerId: string }
  | { type: "ADJUST_PLAYER_HP"; playerId: string; delta: number }
  | { type: "TOGGLE_PLAYER_STATUS"; playerId: string; status: keyof StatusTokens }
  | {
      type: "ADD_POOL_RESOURCE";
      playerId: string;
      resource: keyof ResourcePool;
      delta: number;
    }
  | { type: "CLEAR_RESOURCE_POOL"; playerId: string }
  | {
      type: "PLAY_CARD_FROM_HAND";
      playerId: string;
      cardUid: string;
      mode: "play" | "event" | "resource" | "discard";
    }
  | {
      type: "PAY_AND_PLAY_CARD";
      playerId: string;
      cardUid: string;
      paymentCardUids: string[];
      bonusResources?: number;
      costDiscount?: number;
      freePlay?: boolean;
      targetControlPlayerId?: string;
    }
  | {
      type: "HERO_BASIC_ACTION";
      playerId: string;
      kind: "attack" | "thwart" | "recover" | "defend";
      attackTarget?: AttackTarget;
      thwartTarget?: ThwartTarget;
    }
  | {
      type: "ALLY_ACTION";
      playerId: string;
      cardUid: string;
      kind: "attack" | "thwart";
      attackTarget?: AttackTarget;
      thwartTarget?: ThwartTarget;
    }
  | {
      type: "VILLAIN_ACTIVATE";
      targetPlayerId: string;
      forceKind?: "attack" | "scheme";
      extraModifier?: number;
      noBoostCard?: boolean;
      postActivationEffects?: VillainActivationState["postActivationEffects"];
    }
  | { type: "REMOVE_VILLAIN_ATTACHMENT"; playerId: string; cardUid: string }
  | { type: "RESOLVE_REVEALED_ENCOUNTER_EFFECT" }
  | { type: "USE_ALLY_ACTIVE_ACTION"; playerId: string; cardUid: string; actionId: string }
  | { type: "USE_SUPPORT_ACTION"; playerId: string; cardUid: string; actionId: string }
  | {
      type: "USE_COMBAT_INTERRUPT";
      actorPlayerId: string;
      kind: "attack_draw" | "prevent_damage" | "cancel_boost" | "reduce_threat";
      source: "identity" | "hand" | "playArea";
      cardUid?: string;
      boostCardUid?: string;
      paymentCardUids?: string[];
      bonusResources?: number;
    }
  | {
      type: "CANCEL_REVEALED_ENCOUNTER";
      actorPlayerId: string;
      source?: "hand" | "playArea";
      interruptCardUid: string;
      paymentCardUids: string[];
      bonusResources?: number;
      costDiscount?: number;
      freePlay?: boolean;
    }
  | {
      type: "ATTACH_PLAY_CARD";
      playerId: string;
      cardUid: string;
      targetKind: "villain" | "minion" | "sideScheme" | "mainScheme" | "ally";
      targetUid?: string;
    }
  | { type: "TRIGGER_PROMPT_OPTION"; optionId: string }
  | { type: "DISMISS_PROMPT" }
  | {
      type: "RESOLVE_EVENT_TARGET";
      attackTarget?: AttackTarget;
      thwartTarget?: ThwartTarget;
    }
  | { type: "CANCEL_EVENT_TARGET" }
  | {
      type: "UPDATE_ACTIVATION";
      defenseMode?: "undefended" | "hero" | "ally";
      defenderPlayerId?: string;
      defenderAllyUid?: string;
      extraModifierDelta?: number;
      addBoost?: boolean;
      revealBoosts?: boolean;
    }
  | { type: "RESOLVE_ACTIVATION" }
  | { type: "CANCEL_ACTIVATION" }
  | { type: "ACTIVATE_MINION"; ownerPlayerId: string; cardUid: string }
  | { type: "ACTIVATE_ALL_MINIONS"; ownerPlayerId: string }
  | { type: "DEPLOY_NEMESIS"; playerId: string }
  | { type: "DISMISS_REVEALED_ENCOUNTER" }
  | { type: "DISMISS_OUTCOME" }
  | { type: "TOGGLE_EXHAUST_CARD"; zone: CardZone; playerId?: string; cardUid: string }
  | {
      type: "ADJUST_CARD_STAT";
      zone: CardZone;
      playerId?: string;
      cardUid: string;
      stat: "damage" | "threat" | "counters";
      delta: number;
    }
  | {
      type: "TOGGLE_CARD_STATUS";
      zone: CardZone;
      playerId?: string;
      cardUid: string;
      status: keyof StatusTokens;
    }
  | {
      type: "MOVE_CARD";
      fromZone: CardZone;
      toZone: CardZone;
      playerId?: string;
      targetPlayerId?: string;
      cardUid: string;
      faceDown?: boolean;
    }
  | { type: "ADJUST_VILLAIN_HP"; delta: number }
  | { type: "ADVANCE_VILLAIN_STAGE" }
  | { type: "PREV_VILLAIN_STAGE" }
  | { type: "TOGGLE_VILLAIN_STATUS"; status: keyof StatusTokens }
  | { type: "ADJUST_MAIN_SCHEME_THREAT"; delta: number }
  | { type: "ADJUST_ACCELERATION"; delta: number }
  | { type: "FLIP_MAIN_SCHEME" }
  | { type: "ADVANCE_MAIN_SCHEME" }
  | { type: "DEAL_ENCOUNTER_TO_PLAYER"; targetPlayerId: string; count?: number }
  | { type: "DEAL_ENCOUNTER_TO_ALL" }
  | { type: "DEAL_BOOST_TO_VILLAIN" }
  | { type: "REVEAL_BOOST_CARD"; cardUid: string }
  | { type: "DISCARD_ALL_BOOSTS" }
  | { type: "REVEAL_ENCOUNTER_CARD"; playerId: string; cardUid: string }
  | { type: "DRAW_AND_REVEAL_ENCOUNTER"; actorPlayerId: string }
  | { type: "SHUFFLE_ENCOUNTER_DISCARD" }
  | { type: "END_PLAYER_PHASE" }
  | { type: "ADD_ESCALATION_THREAT" }
  | { type: "NEXT_ROUND" }
  | { type: "PASS_FIRST_PLAYER" }
  | { type: "USE_IDENTITY_ABILITY"; playerId: string; abilityId: string }
  | { type: "RESOLVE_IDENTITY_MODAL"; selectedUids?: string[]; optionId?: string }
  | { type: "CANCEL_IDENTITY_MODAL" }
  | { type: "ADJUST_IDENTITY_COUNTER"; playerId: string; delta: number }
  | { type: "USE_CHAOS_CONTROL"; playerId: string; boostCardUid: string }
  | { type: "PLAY_TOP_DECK_CARD"; playerId: string }
  | { type: "USE_UPGRADE_ACTION"; playerId: string; cardUid: string; actionId: string }
  | { type: "DISCARD_OBLIGATION"; playerId: string; cardUid: string; removeFromGame?: boolean }
  | { type: "SEND_CHAT"; actor: string; message: string };

function pushLog(
  log: GameLogEntry[],
  actor: string,
  message: string,
  kind: GameLogEntry["kind"] = "action"
): GameLogEntry[] {
  const next = [
    ...log,
    { id: uid("log"), timestamp: Date.now(), actor, message, kind },
  ];
  return next.slice(-120);
}

function getHeroHandSize(player: PlayerState, catalog: CardCatalogIndex): number {
  return getEffectiveHeroStats(player, catalog).handSize + (player.tempHandSizeBonus ?? 0);
}

function calcThreat(
  card: CardData | undefined,
  numPlayers: number,
  field: "base_threat" | "threat" | "escalation_threat"
): number {
  if (!card) return 0;
  const base = card[field] ?? 0;
  if (field === "base_threat") {
    return card.base_threat_fixed ? base : base * numPlayers;
  }
  if (field === "escalation_threat") {
    return card.escalation_threat_fixed ? base : base * numPlayers;
  }
  return base * numPlayers;
}

function drawTopEncounterCard(
  villain: VillainState,
  log: GameLogEntry[]
): { card: CardInstance | null; villain: VillainState; log: GameLogEntry[] } {
  let deck = [...villain.encounterDeck];
  let discard = [...villain.encounterDiscard];
  let accelerationTokens = villain.accelerationTokens;
  let nextLog = log;

  if (deck.length === 0) {
    if (discard.length === 0) {
      return { card: null, villain, log };
    }
    deck = shuffle(
      discard.map((c) => ({
        ...c,
        exhausted: false,
        damage: 0,
        threat: 0,
        counters: 0,
        status: emptyStatus(),
      }))
    );
    discard = [];
    accelerationTokens += 1;
    nextLog = pushLog(
      nextLog,
      "Encontre",
      `El maço d'encontres s'ha acabat! S'ha barrejat el descart i s'ha afegit +1 fitxa d'Acceleració (total: ${accelerationTokens}).`,
      "phase"
    );
  }

  const card = deck.shift() ?? null;
  return {
    card,
    villain: {
      ...villain,
      encounterDeck: deck,
      encounterDiscard: discard,
      accelerationTokens,
    },
    log: nextLog,
  };
}

function drawFromPlayerDeck(
  player: PlayerState,
  count: number,
  log: GameLogEntry[],
  villain: VillainState | null
): { player: PlayerState; villain: VillainState | null; log: GameLogEntry[] } {
  let deck = [...player.deck];
  let hand = [...player.hand];
  let discard = [...player.discard];
  let dealtEncounter = [...player.dealtEncounter];
  let nextVillain = villain;
  let nextLog = log;

  for (let i = 0; i < count; i++) {
    if (deck.length === 0) {
      if (discard.length === 0) break;
      deck = shuffle(
        discard.map((c) => ({
          ...c,
          exhausted: false,
          damage: 0,
          counters: 0,
          status: emptyStatus(),
        }))
      );
      discard = [];
      // Official rule: when a player's deck runs out and reshuffles, deal 1 facedown encounter card to them!
      if (nextVillain) {
        const enc = drawTopEncounterCard(nextVillain, nextLog);
        nextVillain = enc.villain;
        nextLog = enc.log;
        if (enc.card) {
          dealtEncounter.push({ ...enc.card, faceDown: true });
        }
      }
      nextLog = pushLog(
        nextLog,
        player.name,
        `ha acabat el seu maço! S'ha barrejat el descart i ha rebut automàticament 1 carta d'Encontre cap per avall.`,
        "phase"
      );
    }
    const top = deck.shift();
    if (top) hand.push({ ...top, faceDown: false, exhausted: false });
  }

  return {
    player: { ...player, deck, hand, discard, dealtEncounter },
    villain: nextVillain,
    log: nextLog,
  };
}

/**
 * Evaluates win/loss conditions and auto-advances Villain Stage when HP reaches 0!
 */
function evaluateGameOutcome(state: GameState, catalog: CardCatalogIndex): GameState {
  if (state.status !== "playing" || !state.villain) return state;

  let next = state;
  const villain = next.villain!;

  // 1. Villain HP <= 0 -> auto-advance stage (with Toughness, Stalwart cleanup & When Revealed alert!) or Victory!
  if (villain.hp <= 0) {
    if (villain.currentStageIndex < villain.villainStages.length - 1) {
      const nextIdx = villain.currentStageIndex + 1;
      const nextCard = catalog.byCode.get(villain.villainStages[nextIdx]);
      const numPlayers = Math.max(1, next.players.length);
      const nextHp =
        (nextCard?.health ?? 18) * (nextCard?.health_per_hero !== false ? numPlayers : 1);
      const gainsTough = hasToughnessKeyword(nextCard);
      const gainsStalwart = hasStalwartKeyword(nextCard);
      const nextStatus: StatusTokens = {
        ...villain.status,
        tough: gainsTough ? true : villain.status.tough,
        stunned: gainsStalwart ? false : villain.status.stunned,
        stunnedCount: gainsStalwart ? 0 : villain.status.stunnedCount,
        confused: gainsStalwart ? false : villain.status.confused,
        confusedCount: gainsStalwart ? 0 : villain.status.confusedCount,
      };
      const hasWR = hasWhenRevealedEffect(nextCard);
      const firstP = next.players[next.firstPlayerIndex % Math.max(1, next.players.length)];
      next = {
        ...next,
        villain: {
          ...villain,
          currentStageIndex: nextIdx,
          hp: nextHp,
          maxHp: nextHp,
          status: nextStatus,
        },
        lastRevealedEncounter:
          hasWR && nextCard && firstP
            ? {
                id: uid("rev"),
                code: nextCard.code,
                playerId: firstP.id,
                playerName: firstP.name,
                playerWasAlterEgo: firstP.isAlterEgo,
                isShadowOfThePast: false,
                hasSurge: false,
                hasPeril: false,
              }
            : next.lastRevealedEncounter,
        log: pushLog(
          next.log,
          villain.setName,
          `ha arribat a 0 PV! Avança automàticament a la Fase ${nextCard?.stage ?? nextIdx + 1} (${nextHp} PV)${
            gainsTough ? " · 🛡️ Entra amb DUR!" : ""
          }${gainsStalwart ? " · Fermesa neteja estats!" : ""}${
            hasWR ? " · ⚠️ Resol el seu «Cuando se revele»!" : ""
          }`,
          "phase"
        ),
      };
    } else if (next.outcome === "ongoing") {
      next = {
        ...next,
        outcome: "victory",
        outcomeReason: `Heu derrotat ${villain.setName} en la seva fase final!`,
        log: pushLog(
          next.log,
          "VICTÒRIA",
          `🏆 ${villain.setName} ha estat derrotat! Els herois guanyen la partida!`,
          "phase"
        ),
      };
    }
  }

  // 2. Main Scheme reached threshold -> Defeat if final stage, else AUTO-ADVANCE to next Main Scheme stage!
  const v2 = next.villain!;
  if (
    v2.mainSchemeThreshold > 0 &&
    v2.mainSchemeThreat >= v2.mainSchemeThreshold &&
    next.outcome === "ongoing"
  ) {
    if (v2.currentMainSchemeIndex >= v2.mainSchemeStages.length - 1) {
      next = {
        ...next,
        outcome: "defeat",
        outcomeReason: `El Pla Principal ha arribat al límit d'amenaça (${v2.mainSchemeThreat}/${v2.mainSchemeThreshold}).`,
        log: pushLog(
          next.log,
          "DERROTA",
          `💀 El Pla Principal s'ha completat (${v2.mainSchemeThreat}/${v2.mainSchemeThreshold})! El vilà guanya la partida.`,
          "phase"
        ),
      };
    } else {
      const nextMsIdx = v2.currentMainSchemeIndex + 1;
      const nextScheme = catalog.byCode.get(v2.mainSchemeStages[nextMsIdx]);
      const numPlayers = Math.max(1, next.players.length);
      const startThreat = calcThreat(nextScheme, numPlayers, "base_threat");
      const maxThreat = calcThreat(nextScheme, numPlayers, "threat") || 7 * numPlayers;
      const hasWR = hasWhenRevealedEffect(nextScheme);
      const firstP = next.players[next.firstPlayerIndex % numPlayers];
      next = {
        ...next,
        villain: {
          ...v2,
          currentMainSchemeIndex: nextMsIdx,
          mainSchemeThreat: startThreat,
          mainSchemeThreshold: maxThreat,
          mainSchemeFlipped: false,
        },
        lastRevealedEncounter:
          hasWR && nextScheme && firstP
            ? {
                id: uid("rev"),
                code: nextScheme.code,
                playerId: firstP.id,
                playerName: firstP.name,
                playerWasAlterEgo: firstP.isAlterEgo,
                isShadowOfThePast: false,
                hasSurge: false,
                hasPeril: false,
              }
            : next.lastRevealedEncounter,
        log: pushLog(
          next.log,
          "Pla Principal",
          `🚨 Pla completat! Avança automàticament a "${nextScheme?.name ?? `Fase ${nextMsIdx + 1}`}" (${startThreat}/${maxThreat} amenaça)${
            hasWR ? " · ⚠️ Resol el seu «Cuando se revele»!" : ""
          }`,
          "phase"
        ),
      };
    }
  }

  // 3. All players at 0 HP -> Defeat!
  if (
    next.players.length > 0 &&
    next.players.every((p) => p.hp <= 0) &&
    next.outcome === "ongoing"
  ) {
    next = {
      ...next,
      outcome: "defeat",
      outcomeReason: "Tots els herois han caigut a 0 PV.",
      log: pushLog(
        next.log,
        "DERROTA",
        "💀 Tots els herois han estat derrotats! El vilà guanya la partida.",
        "phase"
      ),
    };
  }

  return next;
}

interface AttackOptions {
  piercing?: boolean;
  overkill?: boolean;
  ranged?: boolean;
  attacker?:
    | { kind: "hero"; playerId: string }
    | { kind: "ally"; playerId: string; cardUid: string };
}

function applyRetaliateDamage(
  state: GameState,
  retaliateAmount: number,
  defenderName: string,
  opts: AttackOptions | undefined,
  catalog: CardCatalogIndex
): GameState {
  if (retaliateAmount <= 0 || opts?.ranged || !opts?.attacker) return state;

  if (opts.attacker.kind === "hero") {
    const heroPlayer = state.players.find((p) => p.id === opts.attacker!.playerId);
    if (!heroPlayer) return state;
    if (heroPlayer.status.tough) {
      return {
        ...state,
        players: state.players.map((p) =>
          p.id === heroPlayer.id ? { ...p, status: { ...p.status, tough: false } } : p
        ),
        log: pushLog(
          state.log,
          defenderName,
          `activa Represàlia ${retaliateAmount}, però ${heroPlayer.name} l'absorbeix amb DUR!`
        ),
      };
    }
    const nextHp = Math.max(0, heroPlayer.hp - retaliateAmount);
    const nextState: GameState = {
      ...state,
      players: state.players.map((p) =>
        p.id === heroPlayer.id ? { ...p, hp: nextHp } : p
      ),
      log: pushLog(
        state.log,
        defenderName,
        `activa Represàlia ${retaliateAmount} → ${heroPlayer.name} rep ${retaliateAmount} de dany (${nextHp}/${heroPlayer.maxHp} PV).`
      ),
    };
    return evaluateGameOutcome(nextState, catalog);
  }

  // Ally attacker takes Retaliate damage
  const { playerId, cardUid } = opts.attacker;
  const owner = state.players.find((p) => p.id === playerId);
  const ally = owner?.playArea.find((c) => c.uid === cardUid);
  if (!owner || !ally) return state;
  const allyInfo = catalog.byCode.get(ally.code);
  const aName = allyInfo?.name ?? "Aliat";

  if (ally.status.tough) {
    return {
      ...state,
      players: state.players.map((p) =>
        p.id === owner.id
          ? {
              ...p,
              playArea: p.playArea.map((c) =>
                c.uid === ally.uid ? { ...c, status: { ...c.status, tough: false } } : c
              ),
            }
          : p
      ),
      log: pushLog(
        state.log,
        defenderName,
        `activa Represàlia ${retaliateAmount}, però "${aName}" l'absorbeix amb DUR!`
      ),
    };
  }

  const maxHp = allyInfo?.health ?? 2;
  const nextDmg = ally.damage + retaliateAmount;
  const defeated = nextDmg >= maxHp;

  return {
    ...state,
    players: state.players.map((p) => {
      if (p.id !== owner.id) return p;
      if (defeated) {
        return {
          ...p,
          playArea: p.playArea.filter((c) => c.uid !== ally.uid),
          discard: [
            { ...ally, exhausted: false, damage: 0, status: emptyStatus() },
            ...p.discard,
          ],
        };
      }
      return {
        ...p,
        playArea: p.playArea.map((c) =>
          c.uid === ally.uid ? { ...c, damage: nextDmg } : c
        ),
      };
    }),
    log: pushLog(
      state.log,
      defenderName,
      `activa Represàlia ${retaliateAmount} → "${aName}" rep ${retaliateAmount} de dany${
        defeated ? " i és derrotat!" : "."
      }`
    ),
  };
}

function dealDamageToVillain(
  state: GameState,
  amount: number,
  attackerLabel: string,
  catalog: CardCatalogIndex,
  opts?: AttackOptions
): GameState {
  if (!state.villain || amount <= 0) return state;

  // Onada B1: Intercept damage with Ultron III Drones, Photographic Reflexes, Crossbones' Armor!
  const attIntercept = interceptVillainDamageWithAttachments(
    state,
    amount,
    opts?.attacker?.playerId,
    attackerLabel,
    Boolean(opts?.attacker),
    catalog
  );
  if (attIntercept.intercepted) {
    return evaluateGameOutcome(attIntercept.state, catalog);
  }

  const vKw = getVillainKeywords(state.villain, catalog);

  if (state.villain.status.tough && !opts?.piercing) {
    const afterTough: GameState = {
      ...state,
      villain: {
        ...state.villain,
        status: { ...state.villain.status, tough: false },
      },
      log: pushLog(
        state.log,
        attackerLabel,
        `ataca ${state.villain.setName}, però la fitxa de DUR absorbeix tot el dany i es descarta!`
      ),
    };
    return applyRetaliateDamage(afterTough, vKw.retaliate, state.villain.setName, opts, catalog);
  }

  const vAttMods = getEnemyAttachmentModifiers(state, "villain", undefined, catalog);
  const finalAmount = amount + vAttMods.extraDamageTaken;
  const pierced = state.villain.status.tough && opts?.piercing;
  const nextHp = Math.max(0, state.villain.hp - finalAmount);
  const survived = nextHp > 0;
  let nextState: GameState = {
    ...state,
    villain: {
      ...state.villain,
      hp: nextHp,
      status: pierced ? { ...state.villain.status, tough: false } : state.villain.status,
    },
    log: pushLog(
      state.log,
      attackerLabel,
      `fa ${finalAmount} de dany${
        vAttMods.extraDamageTaken > 0 ? ` (+${vAttMods.extraDamageTaken} millora)` : ""
      } a ${state.villain.setName}${
        pierced ? " (Penetrant retira DUR!)" : ""
      } (${nextHp}/${state.villain.maxHp} PV).`
    ),
  };
  nextState = evaluateGameOutcome(nextState, catalog);
  if (survived) {
    nextState = applyRetaliateDamage(nextState, vKw.retaliate, state.villain.setName, opts, catalog);
  }
  return nextState;
}

function dealDamageToTarget(
  state: GameState,
  target: AttackTarget,
  amount: number,
  attackerLabel: string,
  catalog: CardCatalogIndex,
  opts?: AttackOptions
): GameState {
  if (target.kind === "villain") {
    return dealDamageToVillain(state, amount, attackerLabel, catalog, opts);
  }
  if (!state.villain || amount <= 0) return state;

  const owner = state.players.find((p) => p.id === target.ownerPlayerId);
  const minion = owner?.engagedMinions.find((m) => m.uid === target.cardUid);
  if (!owner || !minion) return state;

  const info = catalog.byCode.get(minion.code);
  const mLabels = buildMinionLabels(state.players, catalog);
  const mLabel = mLabels.get(minion.uid);
  const mName = mLabel?.fullName ?? info?.name ?? minion.code;
  const mRetaliate = getRetaliateValue(info);

  if (minion.status.tough && !opts?.piercing) {
    const afterTough: GameState = {
      ...state,
      players: state.players.map((p) =>
        p.id === owner.id
          ? {
              ...p,
              engagedMinions: p.engagedMinions.map((m) =>
                m.uid === minion.uid
                  ? { ...m, status: { ...m.status, tough: false } }
                  : m
              ),
            }
          : p
      ),
      log: pushLog(
        state.log,
        attackerLabel,
        `ataca el sequaç "${mName}", però la fitxa de DUR absorbeix el dany i es descarta!`
      ),
    };
    return applyRetaliateDamage(afterTough, mRetaliate, mName, opts, catalog);
  }

  const mAttMods = getEnemyAttachmentModifiers(state, "minion", minion.uid, catalog);
  const effDmg = amount + mAttMods.extraDamageTaken;
  const pierced = minion.status.tough && opts?.piercing;
  const maxHp = (info?.health ?? 3) + mAttMods.extraHp;
  const remHpBefore = Math.max(1, maxHp - minion.damage);
  const nextDamage = minion.damage + effDmg;
  const defeated = nextDamage >= maxHp;

  if (defeated) {
    const cleaned: CardInstance = {
      ...minion,
      damage: 0,
      exhausted: false,
      status: emptyStatus(),
    };
    const vp = getVictoryPoints(info);
    const reminder = hasWhenDefeatedEffect(info)
      ? " ⚠️ Recorda resoldre el seu efecte «Cuando se derrote»!"
      : "";
    const hasOverkill = Boolean(opts?.overkill || mAttMods.grantsOverkill);
    const overkillExcess = hasOverkill ? Math.max(0, effDmg - remHpBefore) : 0;

    // E7 + E8: Check attached upgrades on defeated minion (Spider-Tracer!) and defeat responses (Interrogation Room, Hall of Heroes)
    const defeatOpts: GamePromptOption[] = [];

    const playersAfterDefeat = state.players.map((p) => {
      let nextP =
        p.id === owner.id
          ? { ...p, engagedMinions: p.engagedMinions.filter((m) => m.uid !== minion.uid) }
          : p;

      const attachedHere = nextP.playArea.filter(
        (c) => c.attachedToKind === "minion" && c.attachedToUid === minion.uid
      );
      if (attachedHere.length > 0) {
        for (const att of attachedHere) {
          const attInfo = catalog.byCode.get(att.code);
          if ((attInfo?.real_name || "").toLowerCase().includes("spider-tracer")) {
            defeatOpts.push({
              id: uid("opt"),
              label: `🕷️ ${attInfo?.name ?? "Rastreador arácnido"}: Treure 3 d'amenaça del Pla Principal`,
              cardCode: att.code,
              playerId: nextP.id,
              effect: "remove_threat_3",
            });
          }
        }
        const attUids = new Set(attachedHere.map((a) => a.uid));
        nextP = {
          ...nextP,
          playArea: nextP.playArea.filter((c) => !attUids.has(c.uid)),
          discard: [
            ...attachedHere.map((a) => ({
              ...a,
              exhausted: false,
              attachedToKind: undefined,
              attachedToUid: undefined,
            })),
            ...nextP.discard,
          ],
        };
      }

      // Hall of Heroes (06017): auto +1 glory counter on minion defeat!
      nextP = {
        ...nextP,
        playArea: nextP.playArea.map((c) => {
          const ci = catalog.byCode.get(c.code);
          if ((ci?.real_name || "").toLowerCase() === "hall of heroes") {
            return { ...c, counters: c.counters + 1 };
          }
          return c;
        }),
      };

      // Interrogation Room (01063): ready support -> exhaust to remove 1 threat!
      for (const c of nextP.playArea) {
        if (c.exhausted) continue;
        const ci = catalog.byCode.get(c.code);
        if ((ci?.real_name || "").toLowerCase() === "interrogation room") {
          defeatOpts.push({
            id: uid("opt"),
            label: `📋 ${ci?.name ?? "Sala de interrogatorios"}: Esgotar → -1 amenaça`,
            cardCode: c.code,
            cardUid: c.uid,
            playerId: nextP.id,
            source: "playArea",
            effect: "exhaust_and_thwart_1",
          });
        }
      }

      // Battle Fury (06018): after defeating a minion, discard Battle Fury -> ready hero!
      if (nextP.identityExhausted) {
        const battleFury = nextP.playArea.find(
          (c) => (catalog.byCode.get(c.code)?.real_name || "").toLowerCase() === "battle fury"
        );
        if (battleFury) {
          defeatOpts.push({
            id: uid("opt"),
            label: "⚡ Furia de combate: Descartar → Preparar l'Heroi (recorda -1 PV)",
            cardCode: battleFury.code,
            cardUid: battleFury.uid,
            playerId: nextP.id,
            source: "playArea",
            effect: "ready_hero",
          });
        }
      }

      return nextP;
    });

    const minionDefeatPrompt: GamePromptAlert | null =
      defeatOpts.length > 0
        ? {
            id: uid("pr"),
            title: `Sequaç derrotat: ${mName}`,
            subtitle: "Tens respostes disponibles per activar!",
            tone: "defeat",
            options: defeatOpts,
          }
        : state.pendingPrompt ?? null;

    let nextState: GameState = {
      ...state,
      players: playersAfterDefeat,
      pendingPrompt: minionDefeatPrompt,
      villain: {
        ...state.villain,
        victoryDisplay:
          vp > 0
            ? [...(state.villain.victoryDisplay ?? []), cleaned]
            : state.villain.victoryDisplay ?? [],
        encounterDiscard:
          vp > 0
            ? state.villain.encounterDiscard
            : [cleaned, ...state.villain.encounterDiscard],
      },
      log: pushLog(
        state.log,
        attackerLabel,
        `fa ${amount} de dany a "${mName}"${
          pierced ? " (Penetrant retira DUR!)" : ""
        } → Sequaç derrotat${
          vp > 0 ? ` (🏆 +${vp} pts a la Zona de Victòria!)` : " (al descart d'encontres)"
        }!${reminder}`
      ),
    };

    if (overkillExcess > 0) {
      nextState = dealDamageToVillain(
        nextState,
        overkillExcess,
        `${attackerLabel} (Brutalitat)`,
        catalog,
        { ranged: true } // Overkill excess damage does not trigger Villain Retaliate
      );
    }
    const excessDmg = Math.max(0, nextDamage - maxHp);
    const attackerPlayerId = opts?.attacker?.playerId ?? owner.id;
    nextState = applyDefeatIdentityTriggers(
      nextState,
      attackerPlayerId,
      "minion",
      cleaned,
      excessDmg,
      Boolean(opts?.attacker),
      catalog
    );
    nextState = applyUpgradeTriggersOnDefeat(
      nextState,
      attackerPlayerId,
      "minion",
      minion.uid,
      cleaned,
      catalog
    );
    return nextState;
  }

  const remHp = Math.max(0, maxHp - nextDamage);
  const afterHit: GameState = {
    ...state,
    players: state.players.map((p) =>
      p.id === owner.id
        ? {
            ...p,
            engagedMinions: p.engagedMinions.map((m) =>
              m.uid === minion.uid
                ? {
                    ...m,
                    damage: nextDamage,
                    status: pierced ? { ...m.status, tough: false } : m.status,
                  }
                : m
            ),
          }
        : p
    ),
    log: pushLog(
      state.log,
      attackerLabel,
      `fa ${amount} de dany al sequaç "${mName}"${
        pierced ? " (Penetrant retira DUR!)" : ""
      } (li queden ${remHp}/${maxHp} PV).`
    ),
  };
  return applyRetaliateDamage(afterHit, mRetaliate, mName, opts, catalog);
}

function removeThreatFromTarget(
  state: GameState,
  target: ThwartTarget,
  amount: number,
  thwarterLabel: string,
  catalog: CardCatalogIndex
): GameState {
  if (!state.villain || amount <= 0) return state;

  if (target.kind === "mainScheme") {
    const nextThreat = Math.max(0, state.villain.mainSchemeThreat - amount);
    return {
      ...state,
      villain: { ...state.villain, mainSchemeThreat: nextThreat },
      log: pushLog(
        state.log,
        thwarterLabel,
        `intervé al Pla Principal (-${amount} amenaça → ${nextThreat}/${state.villain.mainSchemeThreshold}).`
      ),
    };
  }

  const scheme = state.villain.sideSchemes.find((ss) => ss.uid === target.cardUid);
  if (!scheme) return state;
  const info = catalog.byCode.get(scheme.code);
  const sName = info?.name ?? scheme.code;
  const nextThreat = Math.max(0, scheme.threat - amount);

  if (nextThreat === 0) {
    const cleaned: CardInstance = { ...scheme, threat: 0, exhausted: false };
    const isPlayerScheme = info?.type_code === "player_side_scheme" && scheme.ownerId;
    const vp = getVictoryPoints(info);
    const reminder = hasWhenDefeatedEffect(info)
      ? " ⚠️ Recorda resoldre el seu efecte «Cuando se derrote»!"
      : "";

    // E7 + E8: Side scheme defeat responses (Followed / Skilled Investigator / Graymalkin auto-ready!)
    const ssOpts: GamePromptOption[] = [];
    const playersAfterSs = state.players.map((p) => {
      let nextP =
        isPlayerScheme && vp === 0 && p.id === scheme.ownerId
          ? { ...p, discard: [cleaned, ...p.discard] }
          : p;

      const attachedSs = nextP.playArea.filter(
        (c) => c.attachedToKind === "sideScheme" && c.attachedToUid === scheme.uid
      );
      if (attachedSs.length > 0) {
        for (const att of attachedSs) {
          const attInfo = catalog.byCode.get(att.code);
          const rn = (attInfo?.real_name || "").toLowerCase();
          if (rn.includes("follow") || rn.includes("seguimiento")) {
            ssOpts.push({
              id: uid("opt"),
              label: `🎯 ${attInfo?.name ?? "Seguimiento"}: Fer 4 de dany al Vilà`,
              cardCode: att.code,
              playerId: nextP.id,
              effect: "damage_villain_4",
            });
          }
        }
        const attSet = new Set(attachedSs.map((a) => a.uid));
        nextP = {
          ...nextP,
          playArea: nextP.playArea.filter((c) => !attSet.has(c.uid)),
          discard: [
            ...attachedSs.map((a) => ({
              ...a,
              exhausted: false,
              attachedToKind: undefined,
              attachedToUid: undefined,
            })),
            ...nextP.discard,
          ],
        };
      }

      // Graymalkin (40007): auto-ready on side scheme defeat!
      nextP = {
        ...nextP,
        playArea: nextP.playArea.map((c) => {
          const ci = catalog.byCode.get(c.code);
          if (c.exhausted && (ci?.real_name || "").toLowerCase() === "graymalkin") {
            return { ...c, exhausted: false };
          }
          return c;
        }),
      };

      // Skilled Investigator (04047) / Improved Thwart Upgrade: ready -> exhaust to draw 1 card!
      for (const c of nextP.playArea) {
        if (c.exhausted) continue;
        const ci = catalog.byCode.get(c.code);
        const rn = (ci?.real_name || "").toLowerCase();
        if (rn === "skilled investigator" || rn === "improved thwart upgrade") {
          ssOpts.push({
            id: uid("opt"),
            label: `🔍 ${ci?.name}: Esgotar → Robar 1 carta`,
            cardCode: c.code,
            cardUid: c.uid,
            playerId: nextP.id,
            source: "playArea",
            effect: "exhaust_and_draw",
          });
        }
      }

      // Justice Served (22014): after removing last threat from a scheme, discard -> ready hero!
      if (nextP.identityExhausted) {
        const justiceServed = nextP.playArea.find(
          (c) => (catalog.byCode.get(c.code)?.real_name || "").toLowerCase() === "justice served"
        );
        if (justiceServed) {
          ssOpts.push({
            id: uid("opt"),
            label: "⚡ Se ha hecho justicia: Descartar → Preparar l'Heroi",
            cardCode: justiceServed.code,
            cardUid: justiceServed.uid,
            playerId: nextP.id,
            source: "playArea",
            effect: "ready_hero",
          });
        }
      }

      return nextP;
    });

    let nextStateAfterSs: GameState = {
      ...state,
      players: playersAfterSs,
      pendingPrompt:
        ssOpts.length > 0
          ? {
              id: uid("pr"),
              title: `Pla secundari derrotat: ${sName}`,
              subtitle: "Respostes disponibles en derrotar un Pla Secundari!",
              tone: "defeat",
              options: ssOpts,
            }
          : state.pendingPrompt,
      villain: {
        ...state.villain,
        sideSchemes: state.villain.sideSchemes.filter((ss) => ss.uid !== scheme.uid),
        victoryDisplay:
          vp > 0 || hasVictoryKeyword(info)
            ? [...(state.villain.victoryDisplay ?? []), cleaned]
            : state.villain.victoryDisplay ?? [],
        encounterDiscard:
          isPlayerScheme || vp > 0 || hasVictoryKeyword(info)
            ? state.villain.encounterDiscard
            : [cleaned, ...state.villain.encounterDiscard],
      },
      log: pushLog(
        state.log,
        thwarterLabel,
        `retira ${amount} d'amenaça de "${sName}" → Pla secundari derrotat${
          vp > 0
            ? ` (🏆 +${vp} pts a la Zona de Victòria!)`
            : hasVictoryKeyword(info)
            ? " (🏆 Zona de Victòria!)"
            : " i descartat"
        }!${reminder}`
      ),
    };
    // Identify thwarter player by label prefix or active hero matching
    const actorP = state.players.find((p) => thwarterLabel.startsWith(p.name));
    nextStateAfterSs = applyDefeatIdentityTriggers(
      nextStateAfterSs,
      actorP?.id,
      "side_scheme",
      cleaned,
      0,
      false,
      catalog
    );
    nextStateAfterSs = applyUpgradeTriggersOnDefeat(
      nextStateAfterSs,
      actorP?.id,
      "side_scheme",
      scheme.uid,
      cleaned,
      catalog
    );
    nextStateAfterSs = applySideSchemeWhenDefeated(
      nextStateAfterSs,
      info,
      actorP?.id,
      catalog,
      Array.from(catalog.byCode.values())
    );
    return nextStateAfterSs;
  }

  return {
    ...state,
    villain: {
      ...state.villain,
      sideSchemes: state.villain.sideSchemes.map((ss) =>
        ss.uid === scheme.uid ? { ...ss, threat: nextThreat } : ss
      ),
    },
    log: pushLog(
      state.log,
      thwarterLabel,
      `retira ${amount} d'amenaça del pla secundari "${sName}" (queden ${nextThreat}).`
    ),
  };
}

function routeRevealedEncounter(
  state: GameState,
  card: CardInstance,
  playerId: string,
  catalog: CardCatalogIndex
): GameState {
  if (!state.villain) return state;
  const info = catalog.byCode.get(card.code);
  const player = state.players.find((p) => p.id === playerId);
  const actorName = player?.name ?? "Jugador";
  const cardName = info?.name ?? card.code;
  const numPlayers = Math.max(1, state.players.length);

  const revealed: CardInstance = {
    ...card,
    faceDown: false,
    exhausted: false,
    damage: 0,
    threat: 0,
    counters: 0,
    status: {
      ...emptyStatus(),
      tough: info?.type_code === "minion" && hasToughnessKeyword(info),
    },
  };

  const isAlterEgo = Boolean(player?.isAlterEgo);
  const inciteVal = getInciteValue(info);
  const hasSurge = hasSurgeKeyword(info, isAlterEgo);
  const hasPeril = hasPerilKeyword(info);
  const triggered = getEncounterTriggeredActivation(info, isAlterEgo);
  const isQuickstrikeHero =
    info?.type_code === "minion" &&
    hasQuickstrikeKeyword(info) &&
    Boolean(player && !player.isAlterEgo);

  // Apply Incite X automatically to Main Scheme when revealed!
  let baseState = state;
  if (inciteVal > 0 && baseState.villain) {
    const incThreat = baseState.villain.mainSchemeThreat + inciteVal;
    baseState = evaluateGameOutcome(
      {
        ...baseState,
        villain: { ...baseState.villain, mainSchemeThreat: incThreat },
        log: pushLog(
          baseState.log,
          cardName,
          `Incitar ${inciteVal}: +${inciteVal} amenaça al Pla Principal (${incThreat}/${baseState.villain.mainSchemeThreshold}).`,
          "phase"
        ),
      },
      catalog
    );
  }

  const autoEff = getEncounterAutoEffect(info, isAlterEgo);
  const shouldAlert =
    info?.type_code === "treachery" ||
    info?.type_code === "obligation" ||
    isShadowOfThePastCard(info) ||
    hasWhenRevealedEffect(info) ||
    Boolean(autoEff) ||
    hasSurge ||
    hasPeril ||
    isQuickstrikeHero;

  const alertPayload = shouldAlert
    ? {
        id: uid("rev"),
        code: card.code,
        cardUid: revealed.uid,
        playerId,
        playerName: actorName,
        playerWasAlterEgo: isAlterEgo,
        isShadowOfThePast: isShadowOfThePastCard(info),
        hasSurge,
        hasPeril,
        triggersVillainAttack: triggered.villainAttack,
        triggersVillainScheme: triggered.villainScheme,
        quickstrikeMinionUid: isQuickstrikeHero ? revealed.uid : undefined,
        hasAutoEffect: Boolean(autoEff),
        autoEffectSummary: autoEff?.summary,
      }
    : baseState.lastRevealedEncounter;

  if (info?.type_code === "minion") {
    let nextLog = pushLog(
      baseState.log,
      actorName,
      `revela el sequaç "${cardName}" (entra enfrontat a ${actorName})${
        isQuickstrikeHero ? " · ⚡ ASSALT RÀPID!" : ""
      }${hasSurge ? " · 🌊 ONADA!" : ""}.`
    );
    let nextVillain = baseState.villain;
    const players = baseState.players.map((p) => {
      if (p.id !== playerId) return p;
      const engagedP: PlayerState = { ...p, engagedMinions: [...p.engagedMinions, revealed] };
      // Thor Hero (06001a): "Have at thee!" -> after you engage a minion, draw 2 cards (1/phase)!
      if (
        !engagedP.isAlterEgo &&
        getActiveIdentityCode(engagedP) === "06001a" &&
        !engagedP.identityPhaseFlags?.thor_engage
      ) {
        const res = drawFromPlayerDeck(
          {
            ...engagedP,
            identityPhaseFlags: { ...(engagedP.identityPhaseFlags ?? {}), thor_engage: true },
          },
          2,
          nextLog,
          nextVillain
        );
        nextVillain = res.villain;
        nextLog = pushLog(
          res.log,
          engagedP.name,
          `⚡ "Have at thee!" (Thor): s'enfronta a un sequaç i roba 2 cartes!`
        );
        return res.player;
      }
      return engagedP;
    });
    return {
      ...baseState,
      players,
      villain: nextVillain,
      lastRevealedEncounter: alertPayload,
      log: nextLog,
    };
  }

  if (info?.type_code === "side_scheme") {
    const baseThreat =
      calcThreat(info, numPlayers, "base_threat") || info.base_threat || 2;
    const hinderExtra = getHinderAmount(info, numPlayers);
    const startThreat = baseThreat + hinderExtra;
    const schemeInst: CardInstance = { ...revealed, threat: startThreat };
    return {
      ...baseState,
      villain: {
        ...baseState.villain!,
        sideSchemes: [...baseState.villain!.sideSchemes, schemeInst],
      },
      lastRevealedEncounter: alertPayload,
      log: pushLog(
        baseState.log,
        actorName,
        `revela el pla secundari "${cardName}" amb ${startThreat} d'amenaça${
          hinderExtra > 0 ? ` (inclou +${hinderExtra} de Complicació)` : ""
        }${hasSurge ? " · 🌊 ONADA!" : ""}.`
      ),
    };
  }

  if (info?.type_code === "attachment") {
    return {
      ...baseState,
      villain: {
        ...baseState.villain!,
        attachments: [...baseState.villain!.attachments, revealed],
      },
      lastRevealedEncounter: alertPayload,
      log: pushLog(
        baseState.log,
        actorName,
        `revela l'accessori "${cardName}" vinculat al vilà${hasSurge ? " · 🌊 ONADA!" : ""}.`
      ),
    };
  }

  if (info?.type_code === "environment") {
    return {
      ...baseState,
      villain: {
        ...baseState.villain!,
        environments: [...baseState.villain!.environments, revealed],
      },
      lastRevealedEncounter: alertPayload,
      log: pushLog(baseState.log, actorName, `revela l'entorn "${cardName}" en joc.`),
    };
  }

  // BUG #1: Obligations -> give to matching owner player's obligations zone & prompt the 2 official choices!
  if (info?.type_code === "obligation") {
    const enText = (info.real_text || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const esText = cleanCardText(info.text || info.real_text || "");
    const ownerPlayer =
      baseState.players.find((p) => {
        const aeName = (catalog.byCode.get(p.alterEgoCode)?.real_name || "").toLowerCase();
        const heroSet = catalog.byCode.get(p.heroCode)?.card_set_code;
        return (
          (heroSet && info.card_set_code === heroSet) ||
          (aeName && enText.toLowerCase().includes(`give to the ${aeName} player`))
        );
      }) ??
      baseState.players.find((p) => p.id === playerId) ??
      baseState.players[0];

    const isChoiceObligation = /exhaust .*remove .* from the game/i.test(enText);
    const bullets = esText.split("•").map((s) => s.trim()).filter(Boolean);
    const opt2Desc = bullets.length >= 2 ? bullets[bullets.length - 1] : esText;

    const obModal = ownerPlayer
      ? {
          id: uid("obm"),
          playerId: ownerPlayer.id,
          cardCode: info.code,
          cardName: info.name,
          title: `📋 Obligació: ${info.name}`,
          subtitle: isChoiceObligation
            ? "Tria com resoldre aquesta Obligació:"
            : "Aquesta Obligació entra activa a la teva zona d'obligacions:",
          mode: "choose_option" as const,
          effectKey: `obligation:${revealed.uid}`,
          options: isChoiceObligation
            ? [
                {
                  id: "exhaust_ae_remove",
                  label: "🔄 Girar a Alter-Ego i esgotar → Retirar del joc",
                  description: ownerPlayer.identityExhausted
                    ? "La identitat ja està esgotada (no disponible)"
                    : "Retira aquesta obligació de la partida permanentment",
                  disabled: ownerPlayer.identityExhausted,
                },
                {
                  id: "accept_penalty",
                  label: "⚠️ Acceptar la 2a opció (penalització)",
                  description: opt2Desc.slice(0, 160),
                },
              ]
            : [
                {
                  id: "accept_penalty",
                  label: "📋 Mantenir activa a la zona d'obligacions",
                  description: esText.slice(0, 160),
                },
              ],
        }
      : null;

    const nextPlayers = baseState.players.map((p) =>
      p.id === ownerPlayer?.id ? { ...p, obligations: [...p.obligations, revealed] } : p
    );

    return {
      ...baseState,
      players: nextPlayers,
      pendingIdentityModal: baseState.pendingIdentityModal ?? obModal,
      queuedIdentityModals:
        baseState.pendingIdentityModal && obModal
          ? [...(baseState.queuedIdentityModals ?? []), obModal]
          : baseState.queuedIdentityModals,
      log: pushLog(
        baseState.log,
        ownerPlayer?.name ?? actorName,
        `📋 revela l'Obligació "${cardName}" → lliurada a ${ownerPlayer?.name ?? actorName} per triar opció!`,
        "phase"
      ),
    };
  }

  const formEffectTag = triggered.villainAttack
    ? " · ⚔️ El vilà t'ataca!"
    : triggered.villainScheme
    ? " · 📋 El vilà conspira!"
    : hasSurge
    ? " · 🌊 ONADA!"
    : "";

  let afterEnc: GameState = {
    ...baseState,
    villain: {
      ...baseState.villain!,
      encounterDiscard: [revealed, ...baseState.villain!.encounterDiscard],
    },
    lastRevealedEncounter: alertPayload,
    log: pushLog(
      baseState.log,
      actorName,
      `revela "${cardName}" (${info?.type_name ?? "Encontre"} · en ${
        isAlterEgo ? "Alter-Ego" : "Heroi"
      })${formEffectTag} → resol l'efecte i va al descart d'encontres.`
    ),
  };
  if (info?.type_code === "treachery") {
    afterEnc = applyDefeatIdentityTriggers(afterEnc, playerId, "treachery", revealed, 0, false, catalog);
  }
  return afterEnc;
}

function getZoneArray(state: GameState, zone: CardZone, playerId?: string): CardInstance[] {
  const player = playerId ? state.players.find((p) => p.id === playerId) : undefined;
  switch (zone) {
    case "hand":
      return player?.hand ?? [];
    case "deck":
      return player?.deck ?? [];
    case "discard":
      return player?.discard ?? [];
    case "playArea":
      return player?.playArea ?? [];
    case "engagedMinions":
      return player?.engagedMinions ?? [];
    case "dealtEncounter":
      return player?.dealtEncounter ?? [];
    case "sideSchemes":
      return state.villain?.sideSchemes ?? [];
    case "attachments":
      return state.villain?.attachments ?? [];
    case "environments":
      return state.villain?.environments ?? [];
    case "boostCards":
      return state.villain?.boostCards ?? [];
    case "encounterDeck":
      return state.villain?.encounterDeck ?? [];
    case "encounterDiscard":
      return state.villain?.encounterDiscard ?? [];
    case "victoryDisplay":
      return state.villain?.victoryDisplay ?? [];
  }
}

function setZoneArray(
  state: GameState,
  zone: CardZone,
  items: CardInstance[],
  playerId?: string
): GameState {
  if (
    zone === "hand" ||
    zone === "deck" ||
    zone === "discard" ||
    zone === "playArea" ||
    zone === "engagedMinions" ||
    zone === "dealtEncounter"
  ) {
    return {
      ...state,
      players: state.players.map((p) => (p.id === playerId ? { ...p, [zone]: items } : p)),
    };
  }
  if (!state.villain) return state;
  return {
    ...state,
    villain: {
      ...state.villain,
      [zone]: items,
    },
  };
}

export function applyGameAction(
  state: GameState,
  action: GameAction,
  catalog: CardCatalogIndex,
  allCards: CardData[]
): GameState {
  const now = Date.now();

  switch (action.type) {
    case "JOIN_LOBBY": {
      if (state.lobbyPlayers.some((p) => p.id === action.playerId)) {
        return {
          ...state,
          players: state.players.map((p) =>
            p.id === action.playerId ? { ...p, connected: true } : p
          ),
          updatedAt: now,
        };
      }
      if (state.lobbyPlayers.length >= 4 || state.status !== "lobby") {
        return state;
      }
      const usedHeroes = new Set(state.lobbyPlayers.map((p) => p.deckChoice.heroCode));
      const defaults: { heroCode: string; aspect: PlayerAspect; name: string }[] = [
        { heroCode: "01001a", aspect: "justice", name: "Spider-Man (Justícia)" },
        { heroCode: "01010a", aspect: "leadership", name: "Captain Marvel (Lideratge)" },
        { heroCode: "01019a", aspect: "aggression", name: "She-Hulk (Agressivitat)" },
        { heroCode: "01029a", aspect: "aggression", name: "Iron Man (Agressivitat)" },
        { heroCode: "01040a", aspect: "protection", name: "Black Panther (Protecció)" },
      ];
      const pick = defaults.find((d) => !usedHeroes.has(d.heroCode)) ?? defaults[0];

      const newPlayer: LobbyPlayer = {
        id: action.playerId,
        name: action.name || `Jugador ${state.lobbyPlayers.length + 1}`,
        isHost: false,
        ready: true,
        deckChoice: {
          heroCode: pick.heroCode,
          aspect: pick.aspect,
          deckName: pick.name,
        },
      };
      return {
        ...state,
        lobbyPlayers: [...state.lobbyPlayers, newPlayer],
        log: pushLog(state.log, newPlayer.name, "s'ha unit a la sala.", "system"),
        updatedAt: now,
      };
    }

    case "ADD_LOCAL_PLAYER": {
      if (state.lobbyPlayers.length >= 4 || state.status !== "lobby") return state;
      const localId = uid("local");
      const usedHeroes = new Set(state.lobbyPlayers.map((p) => p.deckChoice.heroCode));
      const defaults: { heroCode: string; aspect: PlayerAspect; name: string }[] = [
        { heroCode: "01010a", aspect: "leadership", name: "Captain Marvel (Lideratge)" },
        { heroCode: "01019a", aspect: "aggression", name: "She-Hulk (Agressivitat)" },
        { heroCode: "01029a", aspect: "aggression", name: "Iron Man (Agressivitat)" },
        { heroCode: "01040a", aspect: "protection", name: "Black Panther (Protecció)" },
      ];
      const pick = defaults.find((d) => !usedHeroes.has(d.heroCode)) ?? defaults[0];
      const newPlayer: LobbyPlayer = {
        id: localId,
        name: action.name || `Heroi Local ${state.lobbyPlayers.length + 1}`,
        isHost: false,
        ready: true,
        deckChoice: {
          heroCode: pick.heroCode,
          aspect: pick.aspect,
          deckName: pick.name,
        },
      };
      return {
        ...state,
        lobbyPlayers: [...state.lobbyPlayers, newPlayer],
        log: pushLog(
          state.log,
          "Sistema",
          `Afegit ${newPlayer.name} (mode multihand local).`,
          "system"
        ),
        updatedAt: now,
      };
    }

    case "REMOVE_LOBBY_PLAYER": {
      if (state.lobbyPlayers.length <= 1) return state;
      const target = state.lobbyPlayers.find((p) => p.id === action.playerId);
      if (!target || target.isHost) return state;
      return {
        ...state,
        lobbyPlayers: state.lobbyPlayers.filter((p) => p.id !== action.playerId),
        log: pushLog(state.log, target.name, "ha sortit de la sala.", "system"),
        updatedAt: now,
      };
    }

    case "UPDATE_LOBBY_PLAYER": {
      return {
        ...state,
        lobbyPlayers: state.lobbyPlayers.map((p) =>
          p.id === action.playerId
            ? {
                ...p,
                name: action.name ?? p.name,
                ready: action.ready ?? p.ready,
                deckChoice: action.deckChoice
                  ? { ...p.deckChoice, ...action.deckChoice }
                  : p.deckChoice,
              }
            : p
        ),
        updatedAt: now,
      };
    }

    case "UPDATE_SCENARIO": {
      return {
        ...state,
        scenario: { ...state.scenario, ...action.scenario },
        updatedAt: now,
      };
    }

    case "START_GAME": {
      const villainOpt =
        catalog.villains.find((v) => v.setCode === state.scenario.villainSetCode) ??
        catalog.villains[0];
      if (!villainOpt) return state;

      const numPlayers = state.lobbyPlayers.length;

      // D2. Multi-Villain simultaneous scenarios vs standard single-villain stages
      let stageCards = villainOpt.stages;
      let extraVillains: ExtraVillainUnit[] | undefined = undefined;

      if (villainOpt.isMultiVillain) {
        const byVillainName = new Map<string, CardData[]>();
        for (const sc of villainOpt.stages) {
          const key = (sc.real_name || sc.name).toLowerCase();
          const arr = byVillainName.get(key) ?? [];
          arr.push(sc);
          byVillainName.set(key, arr);
        }
        const chosenPerVillain: CardData[] = [];
        for (const group of byVillainName.values()) {
          const picked =
            state.scenario.difficulty === "expert" && group.length >= 2
              ? group[1]
              : group[0];
          chosenPerVillain.push(picked);
        }
        stageCards = chosenPerVillain;
        extraVillains = chosenPerVillain.map((vc, idx) => {
          const vHp = (vc.health ?? 10) * (vc.health_per_hero !== false ? numPlayers : 1);
          return {
            id: uid("ev"),
            code: vc.code,
            hp: vHp,
            maxHp: vHp,
            status: hasToughnessKeyword(vc) ? { ...emptyStatus(), tough: true } : emptyStatus(),
            active: idx === 0,
          };
        });
      } else if (stageCards.length >= 3) {
        stageCards =
          state.scenario.difficulty === "expert"
            ? stageCards.slice(1, 3)
            : stageCards.slice(0, 2);
      }

      const villainStages = stageCards.map((c) => c.code);
      const firstVillain = stageCards[0];
      const villainMaxHp =
        (firstVillain.health ?? 14) * (firstVillain.health_per_hero !== false ? numPlayers : 1);

      const mainSchemeStages = villainOpt.mainSchemes.map((c) => c.code);
      const firstScheme = villainOpt.mainSchemes[0];
      const startThreat = calcThreat(firstScheme, numPlayers, "base_threat");
      const maxThreat = calcThreat(firstScheme, numPlayers, "threat") || 7 * numPlayers;

      const encounterCards: CardInstance[] = [];
      const addSetCards = (filterFn: (c: CardData) => boolean) => {
        for (const c of allCards) {
          if (filterFn(c)) {
            const qty = Math.max(1, c.quantity || 1);
            for (let i = 0; i < qty; i++) {
              encounterCards.push(makeCardInstance(c.code, { faceDown: true }));
            }
          }
        }
      };

      addSetCards(
        (c) =>
          c.card_set_code === villainOpt.setCode &&
          c.type_code !== "villain" &&
          c.type_code !== "leader" &&
          c.type_code !== "main_scheme" &&
          !/[ab]$/i.test(c.code)
      );

      // D1. Standard I / II / III / PvP + Expert I / II selection!
      const stdCode = state.scenario.standardSetCode ?? "standard";
      const expCode =
        state.scenario.expertSetCode && state.scenario.expertSetCode !== "none"
          ? state.scenario.expertSetCode
          : state.scenario.difficulty === "expert"
          ? "expert"
          : "none";

      addSetCards((c) =>
        stdCode === "standard"
          ? c.card_set_code === "standard" && c.pack_code === "core"
          : c.card_set_code === stdCode
      );
      if (expCode !== "none") {
        addSetCards((c) =>
          expCode === "expert"
            ? c.card_set_code === "expert" && c.pack_code === "core"
            : c.card_set_code === expCode
        );
      }

      const modOpt = catalog.modulars.find((m) => m.setCode === state.scenario.modularSetCode);
      if (modOpt) {
        addSetCards((c) => c.card_set_code === modOpt.setCode && !/[ab]$/i.test(c.code));
      }

      const setupSideSchemes: CardInstance[] = [];
      const setupLogs: string[] = [];

      const players: PlayerState[] = state.lobbyPlayers.map((lp) => {
        const heroCard = catalog.byCode.get(lp.deckChoice.heroCode) ?? catalog.byCode.get("01001a");
        const heroCode = heroCard?.code ?? "01001a";
        const alterEgoCode = heroCard?.linked_to_code ?? heroCode;
        const alterEgoCard = catalog.byCode.get(alterEgoCode);
        const maxHp = heroCard?.health ?? alterEgoCard?.health ?? 10;

        if (heroCard?.card_set_code) {
          const obligations = allCards.filter(
            (c) =>
              c.type_code === "obligation" &&
              (c.card_set_code === heroCard.card_set_code ||
                c.card_set_code === `${heroCard.card_set_code}_nemesis`)
          );
          for (const ob of obligations) {
            encounterCards.push(makeCardInstance(ob.code, { faceDown: true }));
          }
        }

        const slots =
          lp.deckChoice.slots && Object.keys(lp.deckChoice.slots).length > 0
            ? lp.deckChoice.slots
            : buildAutoDeckSlots(allCards, catalog.byCode, heroCode, lp.deckChoice.aspect);

        const deckCards: CardInstance[] = [];
        const setupPlayArea: CardInstance[] = [];
        for (const [code, qty] of Object.entries(slots)) {
          const cardInfo = catalog.byCode.get(code);
          if (!cardInfo) continue;
          if (cardInfo.type_code === "hero" || cardInfo.type_code === "alter_ego") continue;
          // B4. Permanent & Setup cards start directly in playArea with their Uses counters!
          if (isPermanentCard(cardInfo) || hasSetupKeyword(cardInfo)) {
            for (let i = 0; i < qty; i++) {
              setupPlayArea.push(
                makeCardInstance(code, {
                  ownerId: lp.id,
                  counters: getUsesCount(cardInfo),
                })
              );
            }
          } else {
            for (let i = 0; i < qty; i++) {
              deckCards.push(makeCardInstance(code, { ownerId: lp.id }));
            }
          }
        }

        let shuffledDeck = shuffle(deckCards);

        // Cable (40001a): Setup -> Search deck for a player side scheme and put it into play!
        if (heroCode === "40001a") {
          const pssIdx = shuffledDeck.findIndex(
            (c) => catalog.byCode.get(c.code)?.type_code === "player_side_scheme"
          );
          if (pssIdx !== -1) {
            const [pss] = shuffledDeck.splice(pssIdx, 1);
            const pssInfo = catalog.byCode.get(pss.code);
            const pssThreat =
              calcThreat(pssInfo, numPlayers, "base_threat") || pssInfo?.base_threat || 3;
            setupSideSchemes.push({ ...pss, threat: pssThreat });
            shuffledDeck = shuffle(shuffledDeck);
            setupLogs.push(
              `${lp.name}: Setup Soldier X → "${pssInfo?.name ?? pss.code}" entra en joc (${pssThreat} amenaça)!`
            );
          }
        }

        const openingHandSize = alterEgoCard?.hand_size ?? 6;
        const hand = shuffledDeck.slice(0, openingHandSize);
        const deck = shuffledDeck.slice(openingHandSize);

        // C2. Detect multi-form hero identities (Ant-Man, Wasp, Angel, Ironheart v1/v2/v3)
        let identityForms: string[] | undefined = undefined;
        if (heroCard?.card_set_code) {
          const allForms = allCards
            .filter(
              (c) =>
                c.card_set_code === heroCard.card_set_code &&
                (c.type_code === "hero" || c.type_code === "alter_ego")
            )
            .sort((a, b) => a.code.localeCompare(b.code));
          if (allForms.length > 2) {
            // Put initial Alter-Ego first!
            const startAe = allForms.find((f) => f.code === alterEgoCode) ?? allForms[0];
            identityForms = [
              startAe.code,
              ...allForms.filter((f) => f.code !== startAe.code).map((f) => f.code),
            ];
          }
        }

        // C3. Detect hero_special secondary decks (Doctor Strange Invocation, Storm Weather)
        let specialDeck: SpecialHeroDeck | null = null;
        if (heroCard?.card_set_code) {
          const specialCards = allCards
            .filter(
              (c) =>
                c.card_set_type_name_code === "hero_special" &&
                c.card_set_code &&
                c.card_set_code.startsWith(`${heroCard.card_set_code}_`)
            )
            .sort((a, b) => a.code.localeCompare(b.code));
          if (specialCards.length > 0) {
            const setName = specialCards[0].card_set_name || "Maço Especial";
            const isWeather = (specialCards[0].card_set_code ?? "").includes("weather");
            const instances = specialCards.map((sc) =>
              makeCardInstance(sc.code, { ownerId: lp.id })
            );
            if (isWeather) {
              specialDeck = {
                title: setName,
                mode: "weather",
                activeCard: instances[0],
                cards: instances.slice(1),
                discard: [],
              };
            } else {
              const shuf = shuffle(instances);
              specialDeck = {
                title: setName,
                mode: "deck",
                activeCard: shuf[0],
                cards: shuf.slice(1),
                discard: [],
              };
            }
          }
        }

        const setupHpBonus = setupPlayArea.reduce(
          (sum, c) => sum + getCardStatModifiers(catalog.byCode.get(c.code)).maxHp,
          0
        );
        const startMaxHp = maxHp + setupHpBonus;

        const basePlayer: PlayerState = {
          id: lp.id,
          name: lp.name,
          isHost: lp.isHost,
          connected: true,
          heroCode,
          alterEgoCode,
          isAlterEgo: true,
          identityForms,
          currentFormIndex: 0,
          specialDeck,
          flippedThisRound: false,
          identityAbilityUsedThisRound: false,
          nextCardCostDiscount: 0,
          identityExhausted: false,
          hp: startMaxHp,
          maxHp: startMaxHp,
          status: emptyStatus(),
          resourcePool: emptyResourcePool(),
          deck,
          hand,
          discard: [],
          playArea: setupPlayArea,
          engagedMinions: [],
          dealtEncounter: [],
          obligations: [],
          deckName: lp.deckChoice.deckName,
          aspect: lp.deckChoice.aspect,
        };

        // GROUP 1: Run automatic identity Setup rules (Cap's Shield, Element Gun, Organic Steel, Venom weapon mill, Spectrum facedown, Phoenix 4 counters, Set-aside cards...)
        const setupRes = applyIdentitySetupRules(basePlayer, allCards, catalog);
        for (const note of setupRes.setupNotes) {
          setupLogs.push(`${lp.name}: ${note}`);
        }
        return setupRes.player;
      });

      const villain: VillainState = {
        setCode: villainOpt.setCode,
        setName: villainOpt.name,
        isLeaderScenario: Boolean(villainOpt.isLeader),
        difficulty: state.scenario.difficulty,
        standardSetCode: stdCode,
        expertSetCode: expCode,
        pursuedCounters: stdCode === "standard_iii" ? 0 : undefined,
        modularCode: modOpt?.setCode ?? "",
        modularName: modOpt?.name ?? "Cap",
        villainStages,
        currentStageIndex: 0,
        hp: villainMaxHp,
        maxHp: villainMaxHp,
        status: hasToughnessKeyword(firstVillain) ? { ...emptyStatus(), tough: true } : emptyStatus(),
        extraVillains,
        attachments: [],
        boostCards: [],
        mainSchemeStages,
        currentMainSchemeIndex: 0,
        mainSchemeFlipped: false,
        mainSchemeThreat: startThreat,
        mainSchemeThreshold: maxThreat,
        accelerationTokens: 0,
        sideSchemes: setupSideSchemes,
        environments: [],
        encounterDeck: shuffle(encounterCards),
        encounterDiscard: [],
        victoryDisplay: [],
      };

      let startLog = pushLog(
        state.log,
        "Partida",
        `Comença la partida contra ${villain.setName} (${villain.difficulty === "expert" ? "Expert" : "Estàndard"} + ${villain.modularName})! Ronda 1 — Fase dels Jugadors.`,
        "phase"
      );
      for (const sl of setupLogs) {
        startLog = pushLog(startLog, "Preparació", sl, "system");
      }

      return {
        ...state,
        status: "playing",
        outcome: "ongoing",
        outcomeReason: undefined,
        round: 1,
        phase: "player",
        firstPlayerIndex: 0,
        playerSideSchemePlayedThisRound: false,
        epicAreasEnabled: false,
        players,
        villain,
        log: startLog,
        updatedAt: now,
      };
    }

    case "RETURN_TO_LOBBY": {
      return {
        ...state,
        status: "lobby",
        outcome: "ongoing",
        outcomeReason: undefined,
        villain: null,
        players: [],
        log: pushLog(state.log, "Sistema", "S'ha tornat al vestíbul de la sala.", "system"),
        updatedAt: now,
      };
    }

    case "DISMISS_OUTCOME": {
      return { ...state, outcome: "ongoing", outcomeReason: undefined, updatedAt: now };
    }

    case "DRAW_CARD": {
      const count = action.count ?? 1;
      let nextLog = state.log;
      let nextVillain = state.villain;
      const players = state.players.map((p) => {
        if (p.id !== action.playerId) return p;
        const res = drawFromPlayerDeck(p, count, nextLog, nextVillain);
        nextVillain = res.villain;
        nextLog = pushLog(res.log, p.name, `roba ${count} ${count === 1 ? "carta" : "cartes"}.`);
        return res.player;
      });
      return { ...state, players, villain: nextVillain, log: nextLog, updatedAt: now };
    }

    case "DRAW_TO_HAND_SIZE": {
      let nextLog = state.log;
      let nextVillain = state.villain;
      const players = state.players.map((p) => {
        if (p.id !== action.playerId) return p;
        const targetSize = getHeroHandSize(p, catalog);
        const needed = Math.max(0, targetSize - p.hand.length);
        if (needed === 0) return p;
        const res = drawFromPlayerDeck(p, needed, nextLog, nextVillain);
        nextVillain = res.villain;
        nextLog = pushLog(
          res.log,
          p.name,
          `roba ${needed} cartes fins a la mida de mà (${targetSize}).`
        );
        return res.player;
      });
      return { ...state, players, villain: nextVillain, log: nextLog, updatedAt: now };
    }

    case "SHUFFLE_DECK": {
      const target = state.players.find((p) => p.id === action.playerId);
      const players = state.players.map((p) =>
        p.id === action.playerId ? { ...p, deck: shuffle(p.deck) } : p
      );
      return {
        ...state,
        players,
        log: pushLog(state.log, target?.name ?? "Jugador", "barreja el seu maço."),
        updatedAt: now,
      };
    }

    case "MULLIGAN_CARD": {
      let nextLog = state.log;
      let nextVillain = state.villain;
      const players = state.players.map((p) => {
        if (p.id !== action.playerId) return p;
        const card = p.hand.find((c) => c.uid === action.cardUid);
        if (!card) return p;
        const without = {
          ...p,
          hand: p.hand.filter((c) => c.uid !== action.cardUid),
          discard: [card, ...p.discard],
        };
        const res = drawFromPlayerDeck(without, 1, nextLog, nextVillain);
        nextVillain = res.villain;
        nextLog = pushLog(res.log, p.name, "fa mulligan d'1 carta i en roba una de nova.");
        return res.player;
      });
      return { ...state, players, villain: nextVillain, log: nextLog, updatedAt: now };
    }

    case "FLIP_IDENTITY": {
      const target = state.players.find((p) => p.id === action.playerId);
      if (!target) return state;
      if (target.flippedThisRound && !action.force) {
        return {
          ...state,
          log: pushLog(
            state.log,
            target.name,
            "⚠️ Ja has girat d'identitat aquesta ronda (límit d'1 canvi de forma per ronda).",
            "system"
          ),
          updatedAt: now,
        };
      }
      if (!target.isAlterEgo && target.identityPhaseFlags?.jj_incognito_locked && !action.force) {
        return {
          ...state,
          log: pushLog(
            state.log,
            target.name,
            "⚠️ Mode Incògnit (Jessica Jones): no pots tornar a Alter-Ego aquesta fase!",
            "system"
          ),
          updatedAt: now,
        };
      }
      const nextAlter = !target.isAlterEgo;
      const nextCard = catalog.byCode.get(nextAlter ? target.alterEgoCode : target.heroCode);

      // E11: Forced discard on flip to Alter-Ego (Boundless Rage, History with the Hand, Ice Slide)
      const forcedDiscards: CardInstance[] = [];
      let flipPrompt: GamePromptAlert | null = state.pendingPrompt ?? null;

      const players = state.players.map((p) => {
        if (p.id !== action.playerId) return p;
        let nextPlay = p.playArea;
        let nextDiscard = p.discard;
        if (nextAlter) {
          const toDiscard = p.playArea.filter((c) =>
            shouldDiscardOnFlipToAlterEgo(catalog.byCode.get(c.code))
          );
          if (toDiscard.length > 0) {
            const ids = new Set(toDiscard.map((c) => c.uid));
            forcedDiscards.push(...toDiscard);
            nextPlay = p.playArea.filter((c) => !ids.has(c.uid));
            nextDiscard = [
              ...toDiscard.map((c) => ({ ...c, exhausted: false })),
              ...p.discard,
            ];
          }
        } else {
          const flipOpts: GamePromptOption[] = [];
          const persev = p.hand.find(
            (c) => (catalog.byCode.get(c.code)?.real_name || "").toLowerCase() === "perseverance"
          );
          if (persev) {
            flipOpts.push({
              id: uid("opt"),
              label: "🛡️ Guanyar estat DUR (Perseverancia)",
              cardCode: persev.code,
              cardUid: persev.uid,
              playerId: p.id,
              effect: "tough_hero",
            });
          }
          const readyToRumble = p.playArea.find(
            (c) => (catalog.byCode.get(c.code)?.real_name || "").toLowerCase() === "ready to rumble"
          );
          if (readyToRumble && p.identityExhausted) {
            flipOpts.push({
              id: uid("opt"),
              label: "⚡ En pie de guerra: Descartar → Preparar l'Heroi",
              cardCode: readyToRumble.code,
              cardUid: readyToRumble.uid,
              playerId: p.id,
              source: "playArea",
              effect: "ready_hero",
            });
          }
          if (flipOpts.length > 0) {
            flipPrompt = {
              id: uid("pr"),
              title: "Canvi a forma d'Heroi",
              subtitle: "Tens respostes disponibles en canviar de forma:",
              tone: "flip",
              options: flipOpts,
            };
          }
        }
        return {
          ...p,
          isAlterEgo: nextAlter,
          flippedThisRound: true,
          playArea: nextPlay,
          discard: nextDiscard,
        };
      });

      const discNote =
        forcedDiscards.length > 0
          ? ` (descart obligatori: ${forcedDiscards
              .map((c) => catalog.byCode.get(c.code)?.name ?? c.code)
              .join(", ")})`
          : "";

      let afterFlip: GameState = {
        ...state,
        players,
        pendingPrompt: flipPrompt,
        log: pushLog(
          state.log,
          target.name,
          `gira a ${nextAlter ? "Alter-Ego" : "Heroi"} (${nextCard?.name ?? ""})${discNote}.`
        ),
        updatedAt: now,
      };

      // Identity "After you change to this form" responses (She-Hulk 2 dmg, Ant-Man, Scott Lang, Colossus!)
      const flipEff = getFormChangeResponseEffect(nextCard);
      const flippedP = afterFlip.players.find((p) => p.id === target.id);
      if (flipEff && flippedP && nextCard) {
        if (flipEff.kind === "heal_self") {
          const nextHp = Math.min(flippedP.maxHp, flippedP.hp + flipEff.amount);
          afterFlip = {
            ...afterFlip,
            players: afterFlip.players.map((p) =>
              p.id === flippedP.id ? { ...p, hp: nextHp } : p
            ),
            log: pushLog(
              afterFlip.log,
              nextCard.name,
              `💚 Resposta de canvi de forma: cura +${flipEff.amount} PV (${nextHp}/${flippedP.maxHp} PV).`
            ),
          };
        } else if (flipEff.kind === "tough_self") {
          afterFlip = {
            ...afterFlip,
            players: afterFlip.players.map((p) =>
              p.id === flippedP.id ? { ...p, status: { ...p.status, tough: true } } : p
            ),
            log: pushLog(
              afterFlip.log,
              nextCard.name,
              `🛡️ Resposta de canvi de forma: guanya estat DUR!`
            ),
          };
        } else if (flipEff.kind === "damage_enemy" && afterFlip.villain) {
          const attackableMinions = afterFlip.players
            .filter(
              (p) =>
                !afterFlip.epicAreasEnabled ||
                (p.areaLabel ?? "Àrea A") === (flippedP.areaLabel ?? "Àrea A")
            )
            .flatMap((p) => p.engagedMinions);
          const spec: PendingEventTargetState = {
            id: uid("ev"),
            playerId: flippedP.id,
            cardCode: nextCard.code,
            cardName: nextCard.name,
            kind: "attack",
            targetScope: "enemy",
            amount: flipEff.amount,
            isAttack: false, // Form-change response is NOT an (attack), ignores Stun/Guard!
          };
          if (attackableMinions.length === 0) {
            afterFlip = applyGameAction(
              { ...afterFlip, pendingEventTarget: spec },
              { type: "RESOLVE_EVENT_TARGET", attackTarget: { kind: "villain" } },
              catalog,
              allCards
            );
          } else {
            afterFlip = { ...afterFlip, pendingEventTarget: spec };
          }
        } else if (flipEff.kind === "remove_threat" && afterFlip.villain) {
          const spec: PendingEventTargetState = {
            id: uid("ev"),
            playerId: flippedP.id,
            cardCode: nextCard.code,
            cardName: nextCard.name,
            kind: "thwart",
            targetScope: "scheme",
            amount: flipEff.amount,
            isThwart: false,
          };
          if (afterFlip.villain.sideSchemes.length === 0) {
            afterFlip = applyGameAction(
              { ...afterFlip, pendingEventTarget: spec },
              { type: "RESOLVE_EVENT_TARGET", thwartTarget: { kind: "mainScheme" } },
              catalog,
              allCards
            );
          } else {
            afterFlip = { ...afterFlip, pendingEventTarget: spec };
          }
        }
      }

      // GROUP 5: Extended form-change responses (Drax, Spectrum, War Machine, Miles, Colossus AE, Rogue, Bishop, Magik, Iceman, Magneto, Echo, Elektra)
      afterFlip = applyExtendedFormChangeResponses(afterFlip, target.id, nextCard, catalog);
      // GROUP M9: Upgrade flip triggers (Upgraded Chassis Tough, Ice Slide shuffle into deck)
      afterFlip = applyUpgradeTriggersOnFlip(afterFlip, target.id, nextAlter, catalog);
      // Onada B1: Villain flip-to-hero trigger (Taskmaster!)
      if (!nextAlter) {
        afterFlip = evaluateGameOutcome(
          applyVillainFlipToHeroTrigger(afterFlip, target.id, catalog),
          catalog
        );
      }

      return afterFlip;
    }

    case "TOGGLE_EXHAUST_IDENTITY": {
      const target = state.players.find((p) => p.id === action.playerId);
      const nextExhausted = !target?.identityExhausted;
      const players = state.players.map((p) =>
        p.id === action.playerId ? { ...p, identityExhausted: !p.identityExhausted } : p
      );
      return {
        ...state,
        players,
        log: target
          ? pushLog(
              state.log,
              target.name,
              nextExhausted ? "esgota la seva identitat." : "prepara la seva identitat."
            )
          : state.log,
        updatedAt: now,
      };
    }

    case "ADJUST_PLAYER_HP": {
      let actor = "";
      let nextVal = 0;
      const players = state.players.map((p) => {
        if (p.id !== action.playerId) return p;
        actor = p.name;
        nextVal = Math.max(0, Math.min(p.maxHp + 10, p.hp + action.delta));
        return { ...p, hp: nextVal };
      });
      const nextState: GameState = {
        ...state,
        players,
        log: actor
          ? pushLog(
              state.log,
              actor,
              `${action.delta > 0 ? `+${action.delta}` : action.delta} PV (ara: ${nextVal}).`
            )
          : state.log,
        updatedAt: now,
      };
      return evaluateGameOutcome(nextState, catalog);
    }

    case "TOGGLE_PLAYER_STATUS": {
      const target = state.players.find((p) => p.id === action.playerId);
      if (!target) return state;
      const kw = getHeroKeywords(target, catalog);
      const res = toggleStatusSmart(target.status, action.status, {
        isStalwart: kw.stalwart,
        isSteady: kw.steady,
      });
      if (res.blockedByStalwart) {
        return {
          ...state,
          log: pushLog(
            state.log,
            target.name,
            "🛡️ Té Fermesa (Stalwart) i no pot quedar Atordit ni Confús!",
            "system"
          ),
          updatedAt: now,
        };
      }
      const players = state.players.map((p) =>
        p.id === action.playerId ? { ...p, status: res.next } : p
      );
      return {
        ...state,
        players,
        log: pushLog(state.log, target.name, `${res.labelDelta}.`),
        updatedAt: now,
      };
    }

    case "ADD_POOL_RESOURCE": {
      const players = state.players.map((p) => {
        if (p.id !== action.playerId) return p;
        const pool = p.resourcePool ?? emptyResourcePool();
        return {
          ...p,
          resourcePool: {
            ...pool,
            [action.resource]: Math.max(0, pool[action.resource] + action.delta),
          },
        };
      });
      return { ...state, players, updatedAt: now };
    }

    case "CLEAR_RESOURCE_POOL": {
      const players = state.players.map((p) =>
        p.id === action.playerId ? { ...p, resourcePool: emptyResourcePool() } : p
      );
      return { ...state, players, updatedAt: now };
    }

    case "PAY_AND_PLAY_CARD": {
      const player = state.players.find((p) => p.id === action.playerId);
      if (!player) return state;
      const targetCard = player.hand.find((c) => c.uid === action.cardUid);
      if (!targetCard) return state;
      const targetInfo = catalog.byCode.get(targetCard.code);
      if (!targetInfo) return state;

      // Cannot "play" a pure resource card directly onto the table
      if (targetInfo.type_code === "resource") {
        return state;
      }

      // Form restriction check for Hero-only / Alter-Ego-only events (unless freePlay override)
      if (!action.freePlay) {
        const formReq = getEventFormRestriction(targetInfo);
        if (formReq === "hero" && player.isAlterEgo) {
          return {
            ...state,
            log: pushLog(
              state.log,
              player.name,
              `⚠️ "${targetInfo.name}" és una carta d'Heroi! Gira a Heroi abans de jugar-la.`,
              "system"
            ),
            updatedAt: now,
          };
        }
        if (formReq === "alter_ego" && !player.isAlterEgo) {
          return {
            ...state,
            log: pushLog(
              state.log,
              player.name,
              `⚠️ "${targetInfo.name}" és una carta d'Alter-Ego! Gira a Alter-Ego abans de jugar-la.`,
              "system"
            ),
            updatedAt: now,
          };
        }

        // B5. Team-Up requirement check!
        const missingTeam = getMissingTeamUpCharacters(state, targetInfo, catalog);
        if (missingTeam.length > 0) {
          return {
            ...state,
            log: pushLog(
              state.log,
              player.name,
              `⚠️ Carta d'Aliança ("${targetInfo.name}"): falten en joc ${missingTeam.join(", ")}!`,
              "system"
            ),
            updatedAt: now,
          };
        }

        // D3. Player Side Scheme limit: max 1 per round across the whole group!
        if (
          targetInfo.type_code === "player_side_scheme" &&
          state.playerSideSchemePlayedThisRound
        ) {
          return {
            ...state,
            log: pushLog(
              state.log,
              player.name,
              "⚠️ Límit de Plans Secundaris de Jugador: ja s'ha jugat 1 aquesta ronda!",
              "system"
            ),
            updatedAt: now,
          };
        }

        // BUG #8: Identity trait prerequisite check (e.g. "Play only if your identity has the [[Avenger]] trait")
        const reqTraits = getCardTraitRequirement(targetInfo);
        if (reqTraits && reqTraits.length > 0) {
          const activeId = catalog.byCode.get(getActiveIdentityCode(player));
          const allIdentityTraits = [
            activeId?.real_traits ?? "",
            activeId?.traits ?? "",
            ...player.playArea
              .filter((c) => !c.faceDown && !c.attachedToUid)
              .map((c) => {
                const ci = catalog.byCode.get(c.code);
                return `${ci?.real_text ?? ""} ${ci?.real_traits ?? ""}`;
              }),
          ]
            .join(" ")
            .toLowerCase();
          const hasAnyReqTrait = reqTraits.some((t) => allIdentityTraits.includes(t.toLowerCase()));
          if (!hasAnyReqTrait) {
            return {
              ...state,
              log: pushLog(
                state.log,
                player.name,
                `⚠️ "${targetInfo.name}" requereix el tret [[${reqTraits.join(" / ")}]] a la teva identitat!`,
                "system"
              ),
              updatedAt: now,
            };
          }
        }

        // BUG #4 & #5: Pre-play validation for Event mandatory exhaust card (Hawkeye's Bow!) & mandatory target (minion/sideScheme)!
        if (targetInfo.type_code === "event") {
          const preEv = getEventAutoEffect(targetInfo);
          if (preEv?.requiresExhaustCardName) {
            const reqName = preEv.requiresExhaustCardName.toLowerCase();
            const readyCard = player.playArea.find(
              (c) =>
                !c.exhausted &&
                (catalog.byCode.get(c.code)?.real_name || "").toLowerCase() === reqName
            );
            if (!readyCard) {
              return {
                ...state,
                log: pushLog(
                  state.log,
                  player.name,
                  `⚠️ Per jugar "${targetInfo.name}" necessites "${preEv.requiresExhaustCardName}" preparat en joc!`,
                  "system"
                ),
                updatedAt: now,
              };
            }
          }
          if (preEv?.targetScope === "minion") {
            const hasMinion = state.players.some((p) => p.engagedMinions.length > 0);
            if (!hasMinion) {
              return {
                ...state,
                log: pushLog(
                  state.log,
                  player.name,
                  `⚠️ No pots jugar "${targetInfo.name}": no hi ha cap sequaç en joc!`,
                  "system"
                ),
                updatedAt: now,
              };
            }
          }
          if (preEv?.targetScope === "sideScheme" && (state.villain?.sideSchemes.length ?? 0) === 0) {
            return {
              ...state,
              log: pushLog(
                state.log,
                player.name,
                `⚠️ No pots jugar "${targetInfo.name}": no hi ha cap pla secundari en joc!`,
                "system"
              ),
              updatedAt: now,
            };
          }
        }
      }

      const uniquePayUids = Array.from(new Set(action.paymentCardUids)).filter(
        (u) => u !== action.cardUid
      );
      const paymentCards = uniquePayUids
        .map((u) => player.hand.find((c) => c.uid === u))
        .filter((c): c is CardInstance => Boolean(c));

      const resCtx = buildResourceEvalContext(state, player, catalog);
      const pendingDiscount = player.nextCardCostDiscount ?? 0;
      const totalDiscount = (action.costDiscount ?? 0) + pendingDiscount;
      const effectiveCost = Math.max(0, (targetInfo.cost ?? 0) - totalDiscount);
      const cardsPaymentTotal = paymentCards.reduce((sum, pc) => {
        const pInfo = catalog.byCode.get(pc.code);
        return sum + getResourceValueForTarget(pInfo, targetInfo, resCtx).count;
      }, 0);
      const existingPool = poolTotal(player.resourcePool);
      const totalPaid = existingPool + cardsPaymentTotal + (action.bonusResources ?? 0);

      // STRICT RESOURCE CHECK!
      if (!action.freePlay && totalPaid < effectiveCost) {
        return {
          ...state,
          log: pushLog(
            state.log,
            player.name,
            `⚠️ No pots jugar "${targetInfo.name}" (cost ${effectiveCost}): només has pagat ${totalPaid} recurs(os).`,
            "system"
          ),
          updatedAt: now,
        };
      }

      // BUG #8: Validate explicit resource Requirement ([energy], [mental][mental], [physical]...)
      if (!action.freePlay) {
        const resReq = getCardResourceRequirement(targetInfo);
        if (resReq) {
          const paidE =
            player.resourcePool.energy +
            paymentCards.reduce((s, c) => s + getCardResources(catalog.byCode.get(c.code)).energy, 0);
          const paidP =
            player.resourcePool.physical +
            paymentCards.reduce((s, c) => s + getCardResources(catalog.byCode.get(c.code)).physical, 0);
          const paidM =
            player.resourcePool.mental +
            paymentCards.reduce((s, c) => s + getCardResources(catalog.byCode.get(c.code)).mental, 0);
          const paidW =
            player.resourcePool.wild +
            paymentCards.reduce((s, c) => s + getCardResources(catalog.byCode.get(c.code)).wild, 0) +
            (action.bonusResources ?? 0);
          const deficit =
            Math.max(0, resReq.energy - paidE) +
            Math.max(0, resReq.physical - paidP) +
            Math.max(0, resReq.mental - paidM);
          if (deficit > paidW) {
            const reqLabel = `${"⚡".repeat(resReq.energy)}${"✊".repeat(resReq.physical)}${"🧠".repeat(resReq.mental)}`;
            return {
              ...state,
              log: pushLog(
                state.log,
                player.name,
                `⚠️ "${targetInfo.name}" exigeix pagar el requisit de recurs ${reqLabel}!`,
                "system"
              ),
              updatedAt: now,
            };
          }
        }
      }

      // BUG #4: Track named in-play card that must be exhausted as cost (e.g., Hawkeye's Bow for arrows)
      const preEvCost = targetInfo.type_code === "event" ? getEventAutoEffect(targetInfo) : null;
      const exhaustCostCardUid = preEvCost?.requiresExhaustCardName
        ? player.playArea.find(
            (c) =>
              !c.exhausted &&
              (catalog.byCode.get(c.code)?.real_name || "").toLowerCase() ===
                preEvCost.requiresExhaustCardName!.toLowerCase()
          )?.uid
        : undefined;

      const spentSet = new Set([action.cardUid, ...paymentCards.map((c) => c.uid)]);
      const discardedPayments = paymentCards.map((c) => ({ ...c, exhausted: false }));
      const isEvent = targetInfo.type_code === "event";
      const isPlayerSideScheme = targetInfo.type_code === "player_side_scheme";

      let allyWarning = "";
      let uniqueWarning = "";
      let restrictedWarning = "";

      if (targetInfo.is_unique && !isEvent) {
        const alreadyInPlay = state.players.some(
          (p) =>
            p.playArea.some((c) => catalog.byCode.get(c.code)?.real_name === targetInfo.real_name) ||
            catalog.byCode.get(p.heroCode)?.real_name === targetInfo.real_name
        );
        if (alreadyInPlay) {
          uniqueWarning = ` ⚠️ Avís: "${targetInfo.name}" és única (✦) i ja és en joc!`;
        }
      }

      const initialUses = getUsesCount(targetInfo);
      const allyStartsTough =
        targetInfo.type_code === "ally" && hasToughnessKeyword(targetInfo);
      const cardMods =
        !isEvent && !isPlayerSideScheme ? getCardStatModifiers(targetInfo) : null;
      const hpBonusOnEnter = cardMods ? cardMods.maxHp : 0;

      const controlRecipient =
        !isEvent &&
        !isPlayerSideScheme &&
        canPlayUnderAnyPlayersControl(targetInfo) &&
        action.targetControlPlayerId
          ? state.players.find((p) => p.id === action.targetControlPlayerId) ?? player
          : player;
      const enteredCardInst: CardInstance = {
        ...targetCard,
        exhausted: false,
        damage: 0,
        counters: initialUses,
        status: { ...emptyStatus(), tough: allyStartsTough },
      };

      const players = state.players.map((p) => {
        let nextP = p;

        // 1. Payer removes played card + payment cards, clears pool & discount
        if (p.id === action.playerId) {
          const hand = p.hand.filter((c) => !spentSet.has(c.uid));
          const nextDiscard = isEvent
            ? [{ ...targetCard, exhausted: false }, ...discardedPayments, ...p.discard]
            : [...discardedPayments, ...p.discard];
          nextP = {
            ...nextP,
            hand,
            discard: nextDiscard,
            resourcePool: emptyResourcePool(), // Unspent resources are lost after paying
            nextCardCostDiscount: 0,
          };
        }

        // 2. Recipient receives the card in playArea (and any +maxHp bonus like Endurance!)
        if (!isEvent && !isPlayerSideScheme && p.id === controlRecipient.id) {
          const nextPlayArea = [...nextP.playArea, enteredCardInst];
          nextP = {
            ...nextP,
            playArea: nextPlayArea,
            maxHp: nextP.maxHp + hpBonusOnEnter,
            hp: nextP.hp + hpBonusOnEnter,
          };

          if (targetInfo.type_code === "ally") {
            const effLimit = getEffectiveHeroStats(nextP, catalog).allyLimit;
            const allyCount = nextPlayArea.filter(
              (c) => catalog.byCode.get(c.code)?.type_code === "ally"
            ).length;
            if (allyCount > effLimit) {
              allyWarning = ` ⚠️ Límit d'aliats: tens ${allyCount}/${effLimit} aliats (descarta'n 1).`;
            }
          }

          if (hasRestrictedKeyword(targetInfo)) {
            const restLimit = getPlayerRestrictedLimit(nextP, catalog);
            const restCount = nextPlayArea.filter((c) =>
              hasRestrictedKeyword(catalog.byCode.get(c.code))
            ).length;
            if (restCount > restLimit) {
              restrictedWarning = ` ⚠️ Límit de Restringides (${restCount}/${restLimit}): descarta 1 millora Restringida!`;
            }
          }
        }

        return nextP;
      });
      const controlNote =
        controlRecipient.id !== player.id
          ? ` sota el control de ${controlRecipient.name}`
          : "";

      let nextVillain = state.villain;
      if (isPlayerSideScheme && nextVillain) {
        const threat =
          calcThreat(targetInfo, state.players.length, "base_threat") ||
          targetInfo.base_threat ||
          3;
        nextVillain = {
          ...nextVillain,
          sideSchemes: [...nextVillain.sideSchemes, { ...targetCard, threat }],
        };
      }

      // E7: Auto-attach mainScheme upgrades like Under Surveillance (+4 threat threshold!)
      let autoAttachNote = "";
      if (
        !isEvent &&
        !isPlayerSideScheme &&
        getUpgradeAttachmentTargetKind(targetInfo) === "mainScheme" &&
        nextVillain
      ) {
        const isUnderSurv = (targetInfo.real_name || "").toLowerCase() === "under surveillance";
        if (isUnderSurv) {
          nextVillain = {
            ...nextVillain,
            mainSchemeThreshold: nextVillain.mainSchemeThreshold + 4,
          };
          autoAttachNote = " (vinculada al Pla Principal: +4 llindar d'amenaça!)";
        }
        const attachedPlayers = players.map((p) =>
          p.id === action.playerId
            ? {
                ...p,
                playArea: p.playArea.map((c) =>
                  c.uid === targetCard.uid
                    ? { ...c, attachedToKind: "mainScheme" as const }
                    : c
                ),
              }
            : p
        );
        players.splice(0, players.length, ...attachedPlayers);
      }

      // E9: Ally enters play quick prompt (Spider-Woman 01011, etc.; Onada C auto-handles Nick Fury, Maria Hill, Shuri, Kaluu, Heimdall, Lady Sif, Locust, Angela, Coulson, Falcon, White Tiger, Ironheart!)
      const onadaCAllyCodes = new Set([
        "01084", "08019", "01067", "50036", "01041", "21014", "06020", "06002", "28010", "18011", "25015", "08011", "50047", "03011",
      ]);
      let nextPrompt: GamePromptAlert | null = state.pendingPrompt ?? null;
      const allyAutoTargetCheck =
        targetInfo.type_code === "ally" ? getAllyEntersPlayAutoEffect(targetInfo) : null;
      if (targetInfo.type_code === "ally" && !allyAutoTargetCheck && !onadaCAllyCodes.has(targetInfo.code)) {
        const arn = (targetInfo.real_name || "").toLowerCase();
        const opts: GamePromptOption[] = [];
        if (arn === "spider-woman") {
          opts.push({
            id: uid("opt"),
            label: "😵 Spiderwoman: Confondre el Vilà",
            cardCode: targetInfo.code,
            playerId: player.id,
            effect: "confuse_villain",
          });
        } else if (/after .* enters play/i.test(targetInfo.real_text || "") && !/after [^,]+ enters play,\s*draw \d+/i.test(targetInfo.real_text || "")) {
          opts.push({
            id: uid("opt"),
            label: `✓ Entesos (${targetInfo.name})`,
            cardCode: targetInfo.code,
            playerId: player.id,
            effect: "info_only",
          });
        }
        if (opts.length > 0) {
          nextPrompt = {
            id: uid("pr"),
            title: `Aliat en joc: ${targetInfo.name}`,
            subtitle: cleanCardText(targetInfo.text || targetInfo.real_text || "").slice(0, 180),
            tone: "ally",
            options: opts,
          };
        }
      }

      // E13: Automatic bonus effects from spent special resource cards (Audacity, Determination, Preservation, Stroke of Genius...)
      let spendEffectNote = "";
      const spendOpts: GamePromptOption[] = [];
      for (const pc of paymentCards) {
        const pInfo = catalog.byCode.get(pc.code);
        const effSpend = getResourceSpendEffect(pInfo);
        if (!effSpend) continue;
        spendEffectNote += ` · ✨ ${effSpend.label}`;
        if (effSpend.kind === "damage_villain_1") {
          spendOpts.push({
            id: uid("opt"),
            label: `🔥 ${effSpend.label}`,
            cardCode: pc.code,
            playerId: player.id,
            effect: "damage_villain_1",
          });
        } else if (effSpend.kind === "remove_threat_1") {
          spendOpts.push({
            id: uid("opt"),
            label: `📋 ${effSpend.label}`,
            cardCode: pc.code,
            playerId: player.id,
            effect: "remove_threat_1",
          });
        } else if (effSpend.kind === "heal_hero_1") {
          spendOpts.push({
            id: uid("opt"),
            label: `💚 ${effSpend.label}`,
            cardCode: pc.code,
            playerId: player.id,
            effect: "heal_hero_1",
          });
        } else if (effSpend.kind === "draw_1") {
          spendOpts.push({
            id: uid("opt"),
            label: `🃏 ${effSpend.label}`,
            cardCode: pc.code,
            playerId: player.id,
            effect: "draw_1",
          });
        }
      }
      if (spendOpts.length > 0 && !nextPrompt) {
        nextPrompt = {
          id: uid("pr"),
          title: "Efecte de carta de Recurs gastada",
          subtitle: "Pots aplicar automàticament la resposta del recurs especial:",
          tone: "resource",
          options: spendOpts,
        };
      }

      const payNames = paymentCards.map((c) => catalog.byCode.get(c.code)?.name ?? c.code);
      const payDesc = action.freePlay
        ? "gratis (per efecte de carta)"
        : effectiveCost === 0
        ? "cost 0"
        : `pagant ${totalPaid}/${effectiveCost}${
            payNames.length > 0 ? ` amb ${payNames.join(" + ")}` : ""
          }${existingPool > 0 ? ` + ${existingPool} de reserva` : ""}${
            (action.bonusResources ?? 0) > 0 ? ` + ${action.bonusResources} habilitat` : ""
          }`;

      // Compute paid resource types (from discarded payment cards + consumed pool) for conditional event bonuses
      const paidRes = {
        energy: (player.resourcePool?.energy ?? 0),
        physical: (player.resourcePool?.physical ?? 0),
        mental: (player.resourcePool?.mental ?? 0),
        wild: (player.resourcePool?.wild ?? 0),
      };
      for (const pc of paymentCards) {
        const pr = getCardResources(catalog.byCode.get(pc.code));
        paidRes.energy += pr.energy;
        paidRes.physical += pr.physical;
        paidRes.mental += pr.mental;
        paidRes.wild += pr.wild;
      }

      let afterPlayState: GameState = {
        ...state,
        players,
        villain: nextVillain,
        pendingPrompt: nextPrompt,
        playerSideSchemePlayedThisRound:
          isPlayerSideScheme || state.playerSideSchemePlayedThisRound,
        log: pushLog(
          state.log,
          player.name,
          `${isEvent ? "juga l'esdeveniment" : "posa en joc"} "${targetInfo.name}"${controlNote} (${payDesc}${
            pendingDiscount > 0 ? `, -${pendingDiscount} descompte` : ""
          })${initialUses > 0 ? ` amb ${initialUses} usos` : ""}${
            hpBonusOnEnter > 0 ? ` (+${hpBonusOnEnter} PV màx.!)` : ""
          }${autoAttachNote}${spendEffectNote}.${allyWarning}${uniqueWarning}${restrictedWarning}`
        ),
        updatedAt: now,
      };

      // Automatic safety net: if a combat/scheme defense interrupt event (e.g. Backflip, Side Step, Wiggle Room, Expert Defense, Emergency...)
      // is played directly from hand while a Villain Activation is active, apply its prevention to pendingActivation!
      if (isEvent && afterPlayState.pendingActivation) {
        const actNow = afterPlayState.pendingActivation;
        if (actNow.kind === "attack") {
          const prevInfo = getDamagePreventionInfo(targetInfo, "hand", player.isAlterEgo);
          if (prevInfo) {
            const nextAct = {
              ...actNow,
              preventAllDamage: prevInfo.preventAll ? true : actNow.preventAllDamage,
              damageReduction: prevInfo.preventAll
                ? actNow.damageReduction
                : (actNow.damageReduction ?? 0) + prevInfo.amount,
            };
            let afterPrev: GameState = {
              ...afterPlayState,
              pendingActivation: nextAct,
              log: pushLog(
                afterPlayState.log,
                targetInfo.name,
                prevInfo.preventAll
                  ? "🛡️ Interrupció de defensa: evita TOT el dany d'aquest atac!"
                  : prevInfo.isDefenseBonus
                  ? `🛡️ Interrupció de defensa: +${prevInfo.amount} DEF (-${prevInfo.amount} dany en aquest atac)!`
                  : `🛡️ Interrupció de defensa: redueix el dany d'aquest atac en -${prevInfo.amount}!`,
                "phase"
              ),
            };
            if (prevInfo.bonusDraw) {
              const pDraw = afterPrev.players.find((p) => p.id === player.id);
              if (pDraw) {
                const dr = drawFromPlayerDeck(pDraw, prevInfo.bonusDraw, afterPrev.log, afterPrev.villain);
                afterPrev = {
                  ...afterPrev,
                  players: afterPrev.players.map((p) => (p.id === player.id ? dr.player : p)),
                  villain: dr.villain,
                  log: dr.log,
                };
              }
            }
            afterPlayState = afterPrev;
          }
        } else if (actNow.kind === "scheme") {
          const schInfo = getSchemePreventionInfo(targetInfo, "hand", player.isAlterEgo);
          if (schInfo) {
            afterPlayState = {
              ...afterPlayState,
              pendingActivation: {
                ...actNow,
                preventAllDamage: schInfo.preventAll ? true : actNow.preventAllDamage,
                threatReduction: schInfo.preventAll
                  ? actNow.threatReduction
                  : (actNow.threatReduction ?? 0) + schInfo.amount,
              },
              log: pushLog(
                afterPlayState.log,
                targetInfo.name,
                schInfo.preventAll
                  ? "🛡️ evita tota l'amenaça d'aquesta conspiració!"
                  : `📋 redueix l'amenaça de la conspiració en -${schInfo.amount}!`,
                "phase"
              ),
            };
          }
        }
      }

      // Automatic targeted resolution for Allies entering play (Mockingbird stun enemy, Dazzler confuse enemy, Agent 13, Valkyrie, Marrow...)
      if (targetInfo.type_code === "ally" && afterPlayState.villain) {
        const allyEff = getAllyEntersPlayAutoEffect(targetInfo, paidRes);
        const updatedPlayer = afterPlayState.players.find((p) => p.id === player.id);
        if (allyEff && updatedPlayer) {
          const spec: PendingEventTargetState = {
            id: uid("ev"),
            playerId: updatedPlayer.id,
            cardCode: targetInfo.code,
            cardName: targetInfo.name,
            kind: allyEff.kind,
            targetScope: allyEff.targetScope,
            amount: allyEff.amount,
            isAttack: false, // Ally enters-play responses ignore Hero Stun/Guard!
            isThwart: false,
            stunTarget: allyEff.stunTarget,
            confuseTarget: allyEff.confuseTarget,
            note: allyEff.note,
          };

          if (allyEff.kind === "attack") {
            const attackableMinions = afterPlayState.players
              .filter(
                (p) =>
                  !afterPlayState.epicAreasEnabled ||
                  (p.areaLabel ?? "Àrea A") === (updatedPlayer.areaLabel ?? "Àrea A")
              )
              .flatMap((p) => p.engagedMinions.map((m) => ({ ownerPlayerId: p.id, minion: m })));

            if (allyEff.targetScope === "enemy") {
              if (attackableMinions.length === 0) {
                afterPlayState = applyGameAction(
                  { ...afterPlayState, pendingEventTarget: spec },
                  { type: "RESOLVE_EVENT_TARGET", attackTarget: { kind: "villain" } },
                  catalog,
                  allCards
                );
              } else {
                afterPlayState = { ...afterPlayState, pendingEventTarget: spec };
              }
            } else if (allyEff.targetScope === "minion") {
              if (attackableMinions.length === 1) {
                afterPlayState = applyGameAction(
                  { ...afterPlayState, pendingEventTarget: spec },
                  {
                    type: "RESOLVE_EVENT_TARGET",
                    attackTarget: {
                      kind: "minion",
                      ownerPlayerId: attackableMinions[0].ownerPlayerId,
                      cardUid: attackableMinions[0].minion.uid,
                    },
                  },
                  catalog,
                  allCards
                );
              } else if (attackableMinions.length > 1) {
                afterPlayState = { ...afterPlayState, pendingEventTarget: spec };
              }
            }
          } else if (allyEff.kind === "thwart") {
            if (afterPlayState.villain.sideSchemes.length === 0) {
              afterPlayState = applyGameAction(
                { ...afterPlayState, pendingEventTarget: spec },
                { type: "RESOLVE_EVENT_TARGET", thwartTarget: { kind: "mainScheme" } },
                catalog,
                allCards
              );
            } else {
              afterPlayState = { ...afterPlayState, pendingEventTarget: spec };
            }
          }
        }
        // Onada C1: Extended Ally Enters-Play triggers (Nick Fury, Shuri, Kaluu, Heimdall, Lady Sif, Locust, Angela, Coulson, Falcon, Maria Hill, White Tiger, Ironheart...)
        const ownerP = afterPlayState.players.find((p) => p.id === controlRecipient.id);
        const enteredAlly = ownerP?.playArea.find((c) => c.uid === targetCard.uid);
        if (ownerP && enteredAlly) {
          afterPlayState = evaluateGameOutcome(
            applyExtendedAllyEntersPlay(afterPlayState, ownerP.id, enteredAlly, targetInfo, catalog),
            catalog
          );
        }
      }

      // Automatic resolution for cost-reduction events ("Welcome Aboard", Sure Gamble...)
      if (isEvent) {
        const evCost = getEventCostReductionInfo(targetInfo);
        if (evCost) {
          if (afterPlayState.players.length === 1) {
            afterPlayState = {
              ...afterPlayState,
              players: afterPlayState.players.map((p) =>
                p.id === player.id
                  ? { ...p, nextCardCostDiscount: (p.nextCardCostDiscount ?? 0) + evCost.amount }
                  : p
              ),
              log: pushLog(
                afterPlayState.log,
                player.name,
                `🏷️ "${targetInfo.name}" → -${evCost.amount} cost (${evCost.hint}) aplicat!`
              ),
            };
          } else {
            afterPlayState = {
              ...afterPlayState,
              pendingPrompt: {
                id: uid("pr"),
                title: `🏷️ ${targetInfo.name} (-${evCost.amount} Cost)`,
                subtitle: `Tria quin jugador rep -${evCost.amount} al cost de la següent carta (${evCost.hint}):`,
                tone: "resource",
                options: afterPlayState.players.map((p) => ({
                  id: uid("opt"),
                  label: `👤 ${p.name} (-${evCost.amount} Cost)`,
                  cardCode: targetInfo.code,
                  playerId: p.id,
                  effect: "grant_discount",
                  amount: evCost.amount,
                })),
              },
            };
          }
        }
      }

      // Automatic resolution for Ready-Hero events (One-Two Punch, Always Be Running, Unstoppable Force, Ever Vigilant, Run and Gun, What Doesn't Kill Me, Limitless Stamina, Shadowcat Surprise...)
      if (isEvent) {
        const readyInfo = getEventReadyHeroInfo(targetInfo, paidRes);
        if (readyInfo?.readiesHero) {
          const extras: string[] = [];
          let nextPlayers = afterPlayState.players.map((p) => {
            if (p.id !== player.id) return p;
            const nextHp = readyInfo.healSelf
              ? Math.min(p.maxHp, p.hp + readyInfo.healSelf)
              : p.hp;
            if (readyInfo.healSelf) extras.push(`+${readyInfo.healSelf} PV`);
            const nextPlayArea = p.playArea.map((c) => {
              const ci = catalog.byCode.get(c.code);
              const rn = (ci?.real_name || "").toLowerCase();
              const isFriction = rn === "friction resistance";
              const isWeapon =
                readyInfo.readiesWeaponUpgrades &&
                ci?.type_code === "upgrade" &&
                /\bweapon\b/i.test(`${ci.real_traits ?? ""} ${ci.traits ?? ""}`);
              if (c.exhausted && (isFriction || isWeapon)) {
                return { ...c, exhausted: false };
              }
              return c;
            });
            return {
              ...p,
              identityExhausted: false,
              hp: nextHp,
              playArea: nextPlayArea,
            };
          });

          let readyLog = pushLog(
            afterPlayState.log,
            targetInfo.name,
            `⚡ prepara ${catalog.byCode.get(getActiveIdentityCode(player))?.name ?? player.name}${
              readyInfo.readiesWeaponUpgrades ? " i totes les seves millores d'Arma" : ""
            }${extras.length > 0 ? ` (${extras.join(", ")})` : ""}!`
          );
          let readyVillain = afterPlayState.villain;

          if (readyInfo.bonusDraw) {
            const pNow = nextPlayers.find((p) => p.id === player.id);
            if (pNow) {
              const dr = drawFromPlayerDeck(pNow, readyInfo.bonusDraw, readyLog, readyVillain);
              nextPlayers = nextPlayers.map((p) => (p.id === player.id ? dr.player : p));
              readyVillain = dr.villain;
              readyLog = pushLog(
                dr.log,
                targetInfo.name,
                `🃏 ${player.name} roba ${readyInfo.bonusDraw} carta!`
              );
            }
          }

          afterPlayState = {
            ...afterPlayState,
            players: nextPlayers,
            villain: readyVillain,
            log: readyLog,
          };
        }
      }

      // Automatic resolution for Heal events (e.g. First Aid, Second Wind with [mental] bonus!)
      if (isEvent) {
        const evHeal = getEventHealInfo(targetInfo, paidRes);
        if (evHeal) {
          const damagedAllies = evHeal.allowAllies
            ? afterPlayState.players.flatMap((p) =>
                p.playArea.filter(
                  (c) => catalog.byCode.get(c.code)?.type_code === "ally" && c.damage > 0
                )
              )
            : [];
          if (afterPlayState.players.length === 1 && damagedAllies.length === 0) {
            // Solo and no wounded allies -> heal self directly!
            const p0 = afterPlayState.players[0];
            const nextHp = Math.min(p0.maxHp, p0.hp + evHeal.amount);
            afterPlayState = {
              ...afterPlayState,
              players: afterPlayState.players.map((p) =>
                p.id === p0.id ? { ...p, hp: nextHp } : p
              ),
              log: pushLog(
                afterPlayState.log,
                targetInfo.name,
                `💚 cura +${evHeal.amount} PV a ${p0.name} (${nextHp}/${p0.maxHp} PV).`
              ),
            };
          } else {
            afterPlayState = {
              ...afterPlayState,
              pendingFriendlyTarget: {
                id: uid("ft"),
                actorPlayerId: player.id,
                cardCode: targetInfo.code,
                cardName: targetInfo.name,
                kind: "heal",
                amount: evHeal.amount,
                allowAllies: evHeal.allowAllies,
              },
            };
          }
        }
      }

      // Automatic resolution for Player-targeted AoE events (Explosive Arrow, Spray Fire, Blast of Wind, Bombs Away...)
      if (isEvent && afterPlayState.villain) {
        const evAoe = getPlayerAoeDamageInfo(targetInfo);
        if (evAoe) {
          if (afterPlayState.players.length === 1) {
            afterPlayState = applyGameAction(
              {
                ...afterPlayState,
                pendingFriendlyTarget: {
                  id: uid("ft"),
                  actorPlayerId: player.id,
                  cardCode: targetInfo.code,
                  cardName: targetInfo.name,
                  kind: "player_aoe",
                  amount: evAoe.amount,
                  ranged: evAoe.ranged,
                  discardToughFirst: evAoe.discardToughFirst,
                },
              },
              {
                type: "RESOLVE_FRIENDLY_TARGET",
                targetKind: "player",
                targetPlayerId: afterPlayState.players[0].id,
              },
              catalog,
              allCards
            );
          } else {
            afterPlayState = {
              ...afterPlayState,
              pendingFriendlyTarget: {
                id: uid("ft"),
                actorPlayerId: player.id,
                cardCode: targetInfo.code,
                cardName: targetInfo.name,
                kind: "player_aoe",
                amount: evAoe.amount,
                ranged: evAoe.ranged,
                discardToughFirst: evAoe.discardToughFirst,
              },
            };
          }
        }
      }

      // Onada C3: Special / Dynamic / Search / Recycle / Buff Events (Part 2A: Gamma Slam, Go All Out, Thunderclap, Lightning Strike, Toe to Toe, Magic Attack, Zone of Silence, Make the Call, Quantum Magic, Plan of Attack, Assess the Situation, Inspiring Presence, Blaze of Glory, Think Fast!, Wakanda Forever!)
      let specialEventHandled = false;
      if (isEvent) {
        const updatedPForSpecial = afterPlayState.players.find((p) => p.id === player.id);
        if (updatedPForSpecial) {
          const spRes = applySpecialPlayerEvent(
            afterPlayState,
            player.id,
            targetInfo,
            paidRes,
            getEffectiveHeroStats(updatedPForSpecial, catalog),
            catalog
          );
          if (spRes.handled) {
            specialEventHandled = true;
            afterPlayState = evaluateGameOutcome(spRes.state, catalog);
            if (spRes.triggerVillainAttackForPlayerId && afterPlayState.villain) {
              afterPlayState = applyGameAction(
                afterPlayState,
                {
                  type: "VILLAIN_ACTIVATE",
                  targetPlayerId: spRes.triggerVillainAttackForPlayerId,
                  forceKind: "attack",
                },
                catalog,
                allCards
              );
            }
          }
        }
      }

      // Automatic resolution for targeted Attack / Thwart Events (e.g. Swinging Web Kick 8 dmg, Uppercut, For Justice!...)
      if (isEvent && !specialEventHandled && afterPlayState.villain) {
        const evEff = getEventAutoEffect(targetInfo, paidRes);
        const updatedPlayer = afterPlayState.players.find((p) => p.id === player.id);
        if (evEff && updatedPlayer) {
          const heroKw = getHeroKeywords(updatedPlayer, catalog);

          if (evEff.kind === "attack") {
            // Official rule: Stunned cancels an (attack) event and discards Stunned!
            if (evEff.isAttack && isStatusEffective(updatedPlayer.status, "stunned", heroKw.steady)) {
              afterPlayState = {
                ...afterPlayState,
                players: afterPlayState.players.map((p) =>
                  p.id === updatedPlayer.id
                    ? { ...p, status: clearStatusKind(p.status, "stunned") }
                    : p
                ),
                log: pushLog(
                  afterPlayState.log,
                  updatedPlayer.name,
                  `estava ATORDIT! Es descarta la fitxa i l'atac de "${targetInfo.name}" queda anul·lat.`
                ),
              };
            } else {
              const attackableMinions = afterPlayState.players
                .filter(
                  (p) =>
                    !afterPlayState.epicAreasEnabled ||
                    (p.areaLabel ?? "Àrea A") === (updatedPlayer.areaLabel ?? "Àrea A")
                )
                .flatMap((p) =>
                  p.engagedMinions.map((m) => ({ ownerPlayerId: p.id, minion: m }))
                );
              const guardMinion = updatedPlayer.engagedMinions.find((m) =>
                hasGuardKeyword(catalog.byCode.get(m.code))
              );

              const pendingSpec: PendingEventTargetState = {
                id: uid("ev"),
                playerId: updatedPlayer.id,
                cardCode: targetInfo.code,
                cardName: targetInfo.name,
                kind: "attack",
                targetScope: evEff.targetScope,
                amount: evEff.amount,
                isAttack: evEff.isAttack,
                overkill: evEff.overkill,
                piercing: evEff.piercing,
                ranged: evEff.ranged,
                stunTarget: evEff.stunTarget,
                confuseTarget: evEff.confuseTarget,
                bonusDraw: evEff.bonusDraw,
                onDefeatRemoveThreat: evEff.onDefeatRemoveThreat,
                onDefeatDraw: evEff.onDefeatDraw,
                note: evEff.note,
              };

              // BUG #4: Exhaust mandatory named card (e.g., Hawkeye's Bow) when playing the arrow!
              if (exhaustCostCardUid) {
                afterPlayState = {
                  ...afterPlayState,
                  players: afterPlayState.players.map((p) =>
                    p.id === updatedPlayer.id
                      ? {
                          ...p,
                          playArea: p.playArea.map((c) =>
                            c.uid === exhaustCostCardUid ? { ...c, exhausted: true } : c
                          ),
                        }
                      : p
                  ),
                };
              }

              if (evEff.targetScope === "villain") {
                if (evEff.isAttack && guardMinion) {
                  const gName = catalog.byCode.get(guardMinion.code)?.name ?? "Sequaç";
                  afterPlayState = {
                    ...afterPlayState,
                    log: pushLog(
                      afterPlayState.log,
                      updatedPlayer.name,
                      `⚠️ No pots atacar el Vilà amb "${targetInfo.name}" mentre "${gName}" (Guàrdia) estigui enfrontat a tu!`,
                      "system"
                    ),
                  };
                } else {
                  afterPlayState = applyGameAction(
                    { ...afterPlayState, pendingEventTarget: pendingSpec },
                    { type: "RESOLVE_EVENT_TARGET", attackTarget: { kind: "villain" } },
                    catalog,
                    allCards
                  );
                }
              } else if (evEff.targetScope === "enemy") {
                if (attackableMinions.length === 0) {
                  // No other enemies on table -> deal damage directly to the main Villain!
                  afterPlayState = applyGameAction(
                    { ...afterPlayState, pendingEventTarget: pendingSpec },
                    { type: "RESOLVE_EVENT_TARGET", attackTarget: { kind: "villain" } },
                    catalog,
                    allCards
                  );
                } else {
                  // Multiple enemies (or minions in play) -> ask the user which legal enemy to hit!
                  afterPlayState = {
                    ...afterPlayState,
                    pendingEventTarget: pendingSpec,
                  };
                }
              } else if (evEff.targetScope === "minion") {
                if (attackableMinions.length === 1) {
                  const only = attackableMinions[0];
                  afterPlayState = applyGameAction(
                    { ...afterPlayState, pendingEventTarget: pendingSpec },
                    {
                      type: "RESOLVE_EVENT_TARGET",
                      attackTarget: {
                        kind: "minion",
                        ownerPlayerId: only.ownerPlayerId,
                        cardUid: only.minion.uid,
                      },
                    },
                    catalog,
                    allCards
                  );
                } else if (attackableMinions.length > 1) {
                  afterPlayState = {
                    ...afterPlayState,
                    pendingEventTarget: pendingSpec,
                  };
                } else {
                  afterPlayState = {
                    ...afterPlayState,
                    log: pushLog(
                      afterPlayState.log,
                      updatedPlayer.name,
                      `ℹ️ "${targetInfo.name}" només pot fer objectiu a un sequaç i no n'hi ha cap en joc.`,
                      "system"
                    ),
                  };
                }
              }
            }
          } else if (evEff.kind === "thwart") {
            if (evEff.isThwart && isStatusEffective(updatedPlayer.status, "confused", heroKw.steady)) {
              afterPlayState = {
                ...afterPlayState,
                players: afterPlayState.players.map((p) =>
                  p.id === updatedPlayer.id
                    ? { ...p, status: clearStatusKind(p.status, "confused") }
                    : p
                ),
                log: pushLog(
                  afterPlayState.log,
                  updatedPlayer.name,
                  `estava CONFÚS! Es descarta la fitxa i la intervenció de "${targetInfo.name}" queda anul·lada.`
                ),
              };
            } else {
              const sideSchemes = afterPlayState.villain.sideSchemes;
              const patrolMinion = updatedPlayer.engagedMinions.find((m) =>
                hasPatrolKeyword(catalog.byCode.get(m.code))
              );
              const crisisScheme = sideSchemes.find((ss) =>
                hasCrisisIcon(catalog.byCode.get(ss.code))
              );

              const pendingSpec: PendingEventTargetState = {
                id: uid("ev"),
                playerId: updatedPlayer.id,
                cardCode: targetInfo.code,
                cardName: targetInfo.name,
                kind: "thwart",
                targetScope: evEff.targetScope,
                amount: evEff.amount,
                isThwart: evEff.isThwart,
                ignoresCrisis: evEff.ignoresCrisis,
                note: evEff.note,
              };

              if (evEff.targetScope === "scheme") {
                if (sideSchemes.length === 0 && !(evEff.isThwart && patrolMinion)) {
                  afterPlayState = applyGameAction(
                    { ...afterPlayState, pendingEventTarget: pendingSpec },
                    { type: "RESOLVE_EVENT_TARGET", thwartTarget: { kind: "mainScheme" } },
                    catalog,
                    allCards
                  );
                } else if (sideSchemes.length > 0) {
                  afterPlayState = {
                    ...afterPlayState,
                    pendingEventTarget: pendingSpec,
                  };
                } else if (patrolMinion) {
                  const pName = catalog.byCode.get(patrolMinion.code)?.name ?? "Sequaç";
                  afterPlayState = {
                    ...afterPlayState,
                    log: pushLog(
                      afterPlayState.log,
                      updatedPlayer.name,
                      `⚠️ No pots intervenir al Pla Principal mentre "${pName}" (Patrulla) estigui enfrontat a tu!`,
                      "system"
                    ),
                  };
                }
              } else if (evEff.targetScope === "mainScheme") {
                if ((!evEff.ignoresCrisis && crisisScheme) || (evEff.isThwart && patrolMinion)) {
                  afterPlayState = {
                    ...afterPlayState,
                    log: pushLog(
                      afterPlayState.log,
                      updatedPlayer.name,
                      "⚠️ El Pla Principal està bloquejat per Crisi o Patrulla!",
                      "system"
                    ),
                  };
                } else {
                  afterPlayState = applyGameAction(
                    { ...afterPlayState, pendingEventTarget: pendingSpec },
                    { type: "RESOLVE_EVENT_TARGET", thwartTarget: { kind: "mainScheme" } },
                    catalog,
                    allCards
                  );
                }
              } else if (evEff.targetScope === "sideScheme") {
                if (sideSchemes.length === 1) {
                  afterPlayState = applyGameAction(
                    { ...afterPlayState, pendingEventTarget: pendingSpec },
                    {
                      type: "RESOLVE_EVENT_TARGET",
                      thwartTarget: { kind: "sideScheme", cardUid: sideSchemes[0].uid },
                    },
                    catalog,
                    allCards
                  );
                } else if (sideSchemes.length > 1) {
                  afterPlayState = {
                    ...afterPlayState,
                    pendingEventTarget: pendingSpec,
                  };
                }
              }
            }
          }
        }
      }

      // GROUP 6: Card-played identity triggers (Spider-Woman, Natasha, Ms. Marvel, Gamora, Nebula AE, Angel/Archangel, Falcon, Hulkling, Iron Fist!)
      afterPlayState = applyCardPlayedIdentityTriggers(
        afterPlayState,
        player.id,
        targetCard,
        targetInfo,
        catalog
      );
      // GROUP M6: Card-played upgrade triggers (Embiggen!, Shrink, Honed Technique, Gamora's Sword, Fluid Motion, Pain Tolerance, Ionic Physiology, Move in Shadow, No Time to Bleed, Death by a Thousand Cuts, Test the Defense, Jubilee, Flow Like Water, Hulkling Shapes!)
      const paidResSummary = {
        energy: player.resourcePool.energy + paymentCards.reduce((s, c) => s + getCardResources(catalog.byCode.get(c.code)).energy, 0),
        physical: player.resourcePool.physical + paymentCards.reduce((s, c) => s + getCardResources(catalog.byCode.get(c.code)).physical, 0),
        mental: player.resourcePool.mental + paymentCards.reduce((s, c) => s + getCardResources(catalog.byCode.get(c.code)).mental, 0),
        wild: player.resourcePool.wild + paymentCards.reduce((s, c) => s + getCardResources(catalog.byCode.get(c.code)).wild, 0),
      };
      afterPlayState = applyUpgradeTriggersOnCardPlayed(
        afterPlayState,
        player.id,
        targetInfo,
        paidResSummary,
        catalog
      );

      return afterPlayState;
    }

    case "PLAY_CARD_FROM_HAND": {
      const player = state.players.find((p) => p.id === action.playerId);
      if (!player) return state;
      const card = player.hand.find((c) => c.uid === action.cardUid);
      if (!card) return state;
      const info = catalog.byCode.get(card.code);
      const cardName = info?.name ?? card.code;

      // Spending a card as a resource adds its printed icons into player.resourcePool!
      if (action.mode === "resource") {
        const res = getCardResources(info);
        const players = state.players.map((p) => {
          if (p.id !== action.playerId) return p;
          const pool = p.resourcePool ?? emptyResourcePool();
          return {
            ...p,
            hand: p.hand.filter((c) => c.uid !== action.cardUid),
            discard: [{ ...card, exhausted: false }, ...p.discard],
            resourcePool: {
              energy: pool.energy + res.energy,
              physical: pool.physical + res.physical,
              mental: pool.mental + res.mental,
              wild: pool.wild + res.wild,
            },
          };
        });
        const iconsStr = `${"⚡".repeat(res.energy)}${"✊".repeat(res.physical)}${"🧠".repeat(res.mental)}${"✨".repeat(res.wild)}`;
        return {
          ...state,
          players,
          log: pushLog(
            state.log,
            player.name,
            `gasta "${cardName}" com a recurs (${iconsStr || "+0"} afegit a la reserva).`
          ),
          updatedAt: now,
        };
      }

      if (action.mode === "discard") {
        const players = state.players.map((p) =>
          p.id === action.playerId
            ? {
                ...p,
                hand: p.hand.filter((c) => c.uid !== action.cardUid),
                discard: [{ ...card, exhausted: false }, ...p.discard],
              }
            : p
        );
        const updatedPlayer = players.find((p) => p.id === action.playerId);
        const maxHand = updatedPlayer ? getHeroHandSize(updatedPlayer, catalog) : 5;
        const nextTrim = (state.pendingHandTrim ?? []).filter(
          (pid) => pid !== action.playerId || (updatedPlayer && updatedPlayer.hand.length > maxHand)
        );
        return {
          ...state,
          players,
          pendingHandTrim: nextTrim,
          log: pushLog(state.log, player.name, `descarta "${cardName}".`),
          updatedAt: now,
        };
      }

      // Direct play only allowed for cost 0 cards; otherwise route through PAY_AND_PLAY_CARD
      if ((info?.cost ?? 0) > 0 && poolTotal(player.resourcePool) < (info?.cost ?? 0)) {
        return {
          ...state,
          log: pushLog(
            state.log,
            player.name,
            `⚠️ "${cardName}" costa ${info?.cost} recursos — selecciona cartes de la mà per pagar-la.`,
            "system"
          ),
          updatedAt: now,
        };
      }

      return applyGameAction(
        state,
        {
          type: "PAY_AND_PLAY_CARD",
          playerId: action.playerId,
          cardUid: action.cardUid,
          paymentCardUids: [],
        },
        catalog,
        allCards
      );
    }

    case "HERO_BASIC_ACTION": {
      const player = state.players.find((p) => p.id === action.playerId);
      if (!player || !state.villain) return state;
      const idCard = catalog.byCode.get(getActiveIdentityCode(player));
      if (!idCard) return state;
      const eff = getEffectiveHeroStats(player, catalog);

      if (player.identityExhausted) {
        return {
          ...state,
          log: pushLog(
            state.log,
            player.name,
            "⚠️ La teva identitat ja està esgotada!",
            "system"
          ),
          updatedAt: now,
        };
      }

      if (action.kind === "recover") {
        if (!player.isAlterEgo) {
          return {
            ...state,
            log: pushLog(
              state.log,
              player.name,
              "⚠️ Només pots Recuperar (REC) en forma d'Alter-Ego.",
              "system"
            ),
            updatedAt: now,
          };
        }
        const rec = eff.recover;
        const nextHp = Math.min(player.maxHp, player.hp + rec);
        const players = state.players.map((p) =>
          p.id === player.id
            ? { ...p, identityExhausted: true, hp: nextHp }
            : p
        );
        const afterRec: GameState = {
          ...state,
          players,
          log: pushLog(
            state.log,
            player.name,
            `esgota ${idCard.name} per Recuperar +${rec} PV${
              eff.bonusRecover > 0 ? ` (${eff.baseRecover}+${eff.bonusRecover})` : ""
            } (${nextHp}/${player.maxHp} PV).`
          ),
          updatedAt: now,
        };
        return applyBasicActionIdentityTriggers(afterRec, player.id, "recover", catalog, allCards);
      }

      // Attack / Thwart / Defend require Hero form!
      if (player.isAlterEgo) {
        return {
          ...state,
          log: pushLog(
            state.log,
            player.name,
            "⚠️ Has d'estar en forma d'Heroi per Atacar, Intervenir o Defensar!",
            "system"
          ),
          updatedAt: now,
        };
      }

      if (action.kind === "defend") {
        const isQuicksilverReady =
          (idCard.real_name || "").toLowerCase() === "quicksilver" &&
          !player.basicReadyUsedThisPhase;
        const players = state.players.map((p) =>
          p.id === player.id
            ? {
                ...p,
                identityExhausted: isQuicksilverReady ? false : true,
                basicReadyUsedThisPhase: isQuicksilverReady ? true : p.basicReadyUsedThisPhase,
              }
            : p
        );
        return {
          ...state,
          players,
          log: pushLog(
            state.log,
            player.name,
            `esgota ${idCard.name} per Defensar (DEF ${eff.defense}${
              eff.bonusDefense !== 0
                ? ` [${eff.baseDefense}${eff.bonusDefense > 0 ? "+" : ""}${eff.bonusDefense}]`
                : ""
            })${isQuicksilverReady ? " · ⚡ Supervelocitat: es prepara!" : ""}.`
          ),
          updatedAt: now,
        };
      }

      if (action.kind === "attack") {
        const heroKw = getHeroKeywords(player, catalog);
        // Exhaust hero; if effectively Stunned (1, or 2 if Steady), remove Stunned FIRST!
        if (isStatusEffective(player.status, "stunned", heroKw.steady)) {
          const players = state.players.map((p) =>
            p.id === player.id
              ? {
                  ...p,
                  identityExhausted: true,
                  status: clearStatusKind(p.status, "stunned"),
                }
              : p
          );
          return {
            ...state,
            players,
            log: pushLog(
              state.log,
              player.name,
              `esgota ${idCard.name} per retirar l'estat ATORDIT (l'atac queda anul·lat).`
            ),
            updatedAt: now,
          };
        }

        const attackTarget: AttackTarget = action.attackTarget ?? { kind: "villain" };

        if (attackTarget.kind === "villain" && !isShadowcatPhased(player)) {
          const guardMinion = player.engagedMinions.find(
            (m) =>
              hasGuardKeyword(catalog.byCode.get(m.code)) &&
              !getEnemyAttachmentModifiers(state, "minion", m.uid, catalog).losesGuard
          );
          if (guardMinion) {
            const gName = catalog.byCode.get(guardMinion.code)?.name ?? "Sequaç";
            return {
              ...state,
              log: pushLog(
                state.log,
                player.name,
                `⚠️ No pots atacar el vilà mentre "${gName}" (Guàrdia) estigui enfrontat a tu! Ataca primer el sequaç.`,
                "system"
              ),
              updatedAt: now,
            };
          }
        }

        const atk = eff.attack;
        const atkBonus = player.nextBasicAttackBonus;
        const isQuicksilverReady =
          (idCard.real_name || "").toLowerCase() === "quicksilver" &&
          !player.basicReadyUsedThisPhase;
        const superhuman = player.playArea.find(
          (c) => (catalog.byCode.get(c.code)?.real_name || "").toLowerCase() === "superhuman strength"
        );
        const bruteForce = player.playArea.find(
          (c) => (catalog.byCode.get(c.code)?.real_name || "").toLowerCase() === "brute force"
        );
        const postAttackDiscards = [superhuman, bruteForce].filter(
          (x): x is CardInstance => Boolean(x)
        );
        const postDiscUids = new Set(postAttackDiscards.map((x) => x.uid));

        const exhaustedState: GameState = {
          ...state,
          players: state.players.map((p) =>
            p.id === player.id
              ? {
                  ...p,
                  identityExhausted: isQuicksilverReady ? false : true,
                  basicReadyUsedThisPhase: isQuicksilverReady ? true : p.basicReadyUsedThisPhase,
                  nextBasicAttackBonus: null,
                  playArea:
                    postDiscUids.size > 0
                      ? p.playArea.filter((c) => !postDiscUids.has(c.uid))
                      : p.playArea,
                  discard:
                    postAttackDiscards.length > 0
                      ? [...postAttackDiscards.map((c) => ({ ...c, exhausted: false })), ...p.discard]
                      : p.discard,
                }
              : p
          ),
          updatedAt: now,
        };
        let afterAtk = dealDamageToTarget(
          exhaustedState,
          attackTarget,
          atk,
          `${player.name} (${idCard.name})`,
          catalog,
          {
            piercing: heroKw.piercing || Boolean(bruteForce) || Boolean(atkBonus?.piercing),
            overkill: heroKw.overkill || Boolean(atkBonus?.overkill),
            ranged: heroKw.ranged,
            attacker: { kind: "hero", playerId: player.id },
          }
        );
        if (superhuman && afterAtk.villain && attackTarget.kind === "villain") {
          const vKw2 = getVillainKeywords(afterAtk.villain, catalog);
          const st = toggleStatusSmart(afterAtk.villain.status, "stunned", {
            isStalwart: vKw2.stalwart,
            isSteady: vKw2.steady,
          });
          afterAtk = {
            ...afterAtk,
            villain: { ...afterAtk.villain, status: st.next },
            log: pushLog(
              afterAtk.log,
              player.name,
              `descarta "Fuerza sobrehumana" → ${afterAtk.villain.setName} ${st.labelDelta || "queda Atordit"}!`
            ),
          };
        }
        if (isQuicksilverReady) {
          afterAtk = {
            ...afterAtk,
            log: pushLog(
              afterAtk.log,
              idCard.name,
              "⚡ Supervelocitat: es prepara automàticament (1/fase)!"
            ),
          };
        }
        afterAtk = autoFlipShadowcatMassForm(afterAtk, player.id, catalog);
        return applyBasicActionIdentityTriggers(afterAtk, player.id, "attack", catalog, allCards);
      }

      if (action.kind === "thwart") {
        const heroKw = getHeroKeywords(player, catalog);
        if (isStatusEffective(player.status, "confused", heroKw.steady)) {
          const players = state.players.map((p) =>
            p.id === player.id
              ? {
                  ...p,
                  identityExhausted: true,
                  status: clearStatusKind(p.status, "confused"),
                }
              : p
          );
          return {
            ...state,
            players,
            log: pushLog(
              state.log,
              player.name,
              `esgota ${idCard.name} per retirar l'estat CONFÚS (la intervenció queda anul·lada).`
            ),
            updatedAt: now,
          };
        }

        const thwartTarget: ThwartTarget = action.thwartTarget ?? { kind: "mainScheme" };

        if (thwartTarget.kind === "mainScheme" && !isShadowcatPhased(player)) {
          const crisisScheme = state.villain.sideSchemes.find((ss) =>
            hasCrisisIcon(catalog.byCode.get(ss.code))
          );
          if (crisisScheme) {
            const sName = catalog.byCode.get(crisisScheme.code)?.name ?? "Pla Secundari";
            return {
              ...state,
              log: pushLog(
                state.log,
                player.name,
                `⚠️ Hi ha un Pla Secundari amb Crisi ("${sName}")! Primer intervé en aquest pla secundari.`,
                "system"
              ),
              updatedAt: now,
            };
          }
          // A1. Patrol minion blocks thwarting the Main Scheme!
          const patrolMinion = player.engagedMinions.find((m) =>
            hasPatrolKeyword(catalog.byCode.get(m.code))
          );
          if (patrolMinion) {
            const pName = catalog.byCode.get(patrolMinion.code)?.name ?? "Sequaç";
            return {
              ...state,
              log: pushLog(
                state.log,
                player.name,
                `⚠️ No pots intervenir al Pla Principal mentre "${pName}" (Patrulla) estigui enfrontat a tu!`,
                "system"
              ),
              updatedAt: now,
            };
          }
        }

        const thw = eff.thwart;
        const isQuicksilverReady =
          (idCard.real_name || "").toLowerCase() === "quicksilver" &&
          !player.basicReadyUsedThisPhase;
        const exhaustedState: GameState = {
          ...state,
          players: state.players.map((p) =>
            p.id === player.id
              ? {
                  ...p,
                  identityExhausted: isQuicksilverReady ? false : true,
                  basicReadyUsedThisPhase: isQuicksilverReady ? true : p.basicReadyUsedThisPhase,
                }
              : p
          ),
          updatedAt: now,
        };
        let afterThw = removeThreatFromTarget(
          exhaustedState,
          thwartTarget,
          thw,
          `${player.name} (${idCard.name})`,
          catalog
        );
        if (isQuicksilverReady) {
          afterThw = {
            ...afterThw,
            log: pushLog(
              afterThw.log,
              idCard.name,
              "⚡ Supervelocitat: es prepara automàticament (1/fase)!"
            ),
          };
        }
        return applyBasicActionIdentityTriggers(afterThw, player.id, "thwart", catalog, allCards);
      }

      return state;
    }

    case "ALLY_ACTION": {
      const player = state.players.find((p) => p.id === action.playerId);
      if (!player || !state.villain) return state;
      const ally = player.playArea.find((c) => c.uid === action.cardUid);
      if (!ally) return state;
      const info = catalog.byCode.get(ally.code);
      if (!info || info.type_code !== "ally") return state;

      if (ally.exhausted) {
        return {
          ...state,
          log: pushLog(state.log, player.name, `⚠️ L'aliat "${info.name}" ja està esgotat!`, "system"),
          updatedAt: now,
        };
      }

      if (action.kind === "attack") {
        if (ally.status.stunned) {
          const players = state.players.map((p) =>
            p.id === player.id
              ? {
                  ...p,
                  playArea: p.playArea.map((c) =>
                    c.uid === ally.uid
                      ? { ...c, exhausted: true, status: { ...c.status, stunned: false } }
                      : c
                  ),
                }
              : p
          );
          return {
            ...state,
            players,
            log: pushLog(state.log, player.name, `"${info.name}" s'esgota per retirar ATORDIT.`),
            updatedAt: now,
          };
        }

        const attackTarget: AttackTarget = action.attackTarget ?? { kind: "villain" };

        if (attackTarget.kind === "villain") {
          const guardMinion = player.engagedMinions.find((m) =>
            hasGuardKeyword(catalog.byCode.get(m.code))
          );
          if (guardMinion) {
            const gName = catalog.byCode.get(guardMinion.code)?.name ?? "Sequaç";
            return {
              ...state,
              log: pushLog(
                state.log,
                player.name,
                `⚠️ "${info.name}" no pot atacar el vilà mentre "${gName}" (Guàrdia) estigui enfrontat!`,
                "system"
              ),
              updatedAt: now,
            };
          }
        }

        const effAlly = getEffectiveHeroStats(player, catalog);
        const attAlly = getAttachedAllyBonuses(state, ally.uid, catalog);
        const atk = Math.max(
          0,
          (info.attack ?? 1) + effAlly.allyAttackBonus + attAlly.attack + (ally.tempAtkBonus ?? 0)
        );
        const conseq = (info.attack_cost ?? 1) + attAlly.consequentialExtra;
        const nextDamage = ally.damage + conseq;
        const maxHp = (info.health ?? 2) + effAlly.allyMaxHpBonus + attAlly.maxHp;
        const defeated = nextDamage >= maxHp;

        const targetMinionCountBefore =
          attackTarget.kind === "minion"
            ? state.players.reduce((s, p) => s + p.engagedMinions.length, 0)
            : 0;

        let nextState: GameState = {
          ...state,
          players: state.players.map((p) => {
            if (p.id !== player.id) return p;
            if (defeated) {
              return {
                ...p,
                playArea: p.playArea.filter((c) => c.uid !== ally.uid),
                discard: [{ ...ally, exhausted: false, damage: 0, status: emptyStatus() }, ...p.discard],
              };
            }
            return {
              ...p,
              playArea: p.playArea.map((c) =>
                c.uid === ally.uid ? { ...c, exhausted: true, damage: nextDamage } : c
              ),
            };
          }),
          updatedAt: now,
        };

        nextState = dealDamageToTarget(nextState, attackTarget, atk, info.name, catalog, {
          piercing: hasPiercingKeyword(info) || attAlly.piercing || ally.code === "04012",
          overkill: hasOverkillKeyword(info) || attAlly.overkill,
          ranged: hasRangedKeyword(info) || attAlly.ranged,
          attacker: defeated
            ? undefined
            : { kind: "ally", playerId: player.id, cardUid: ally.uid },
        });
        const targetMinionDefeated =
          attackTarget.kind === "minion" &&
          nextState.players.reduce((s, p) => s + p.engagedMinions.length, 0) < targetMinionCountBefore;
        // Onada C1: Ally after-attack triggers (Tigra, Brawn, Captain Marvel, Beta Ray Bill, Hulk, Gamora...)
        nextState = evaluateGameOutcome(
          applyAllyAfterActionTriggers(
            nextState,
            player.id,
            ally.uid,
            info,
            "attack",
            targetMinionDefeated,
            catalog
          ),
          catalog
        );
        if (defeated) {
          nextState = {
            ...nextState,
            log: pushLog(
              nextState.log,
              info.name,
              `rep ${conseq} de dany derivat i és derrotat (va al descart).`
            ),
          };
          nextState = applyUpgradeTriggersOnDefeat(
            nextState,
            player.id,
            "ally",
            ally.uid,
            ally,
            catalog
          );
          nextState = evaluateGameOutcome(
            applyAllyLeavesPlayTriggers(nextState, player.id, ally, info, catalog),
            catalog
          );
        }
        return nextState;
      }

      if (action.kind === "thwart") {
        if (ally.status.confused) {
          const players = state.players.map((p) =>
            p.id === player.id
              ? {
                  ...p,
                  playArea: p.playArea.map((c) =>
                    c.uid === ally.uid
                      ? { ...c, exhausted: true, status: { ...c.status, confused: false } }
                      : c
                  ),
                }
              : p
          );
          return {
            ...state,
            players,
            log: pushLog(state.log, player.name, `"${info.name}" s'esgota per retirar CONFÚS.`),
            updatedAt: now,
          };
        }

        const thwartTarget: ThwartTarget = action.thwartTarget ?? { kind: "mainScheme" };

        if (thwartTarget.kind === "mainScheme" && !isShadowcatPhased(player)) {
          const crisisScheme = state.villain.sideSchemes.find((ss) =>
            hasCrisisIcon(catalog.byCode.get(ss.code))
          );
          if (crisisScheme) {
            const sName = catalog.byCode.get(crisisScheme.code)?.name ?? "Pla Secundari";
            return {
              ...state,
              log: pushLog(
                state.log,
                player.name,
                `⚠️ "${info.name}" no pot treure amenaça del Pla Principal mentre hi hagi Crisi ("${sName}")!`,
                "system"
              ),
              updatedAt: now,
            };
          }
          const patrolMinion = player.engagedMinions.find((m) =>
            hasPatrolKeyword(catalog.byCode.get(m.code))
          );
          if (patrolMinion) {
            const pName = catalog.byCode.get(patrolMinion.code)?.name ?? "Sequaç";
            return {
              ...state,
              log: pushLog(
                state.log,
                player.name,
                `⚠️ "${info.name}" no pot intervenir al Pla Principal mentre "${pName}" (Patrulla) estigui enfrontat!`,
                "system"
              ),
              updatedAt: now,
            };
          }
        }

        const effAlly = getEffectiveHeroStats(player, catalog);
        const attAlly = getAttachedAllyBonuses(state, ally.uid, catalog);
        const thw = Math.max(
          0,
          (info.thwart ?? 1) + effAlly.allyThwartBonus + attAlly.thwart + (ally.tempThwBonus ?? 0)
        );
        const conseq = info.thwart_cost ?? 1;
        const nextDamage = ally.damage + conseq;
        const maxHp = (info.health ?? 2) + effAlly.allyMaxHpBonus + attAlly.maxHp;
        const defeated = nextDamage >= maxHp;

        let nextState: GameState = {
          ...state,
          players: state.players.map((p) => {
            if (p.id !== player.id) return p;
            if (defeated) {
              return {
                ...p,
                playArea: p.playArea.filter((c) => c.uid !== ally.uid),
                discard: [{ ...ally, exhausted: false, damage: 0, status: emptyStatus() }, ...p.discard],
              };
            }
            return {
              ...p,
              playArea: p.playArea.map((c) =>
                c.uid === ally.uid ? { ...c, exhausted: true, damage: nextDamage } : c
              ),
            };
          }),
          updatedAt: now,
        };

        nextState = removeThreatFromTarget(nextState, thwartTarget, thw, info.name, catalog);
        // Onada C1: Ally after-thwart triggers (Daredevil, Captain Marvel, Speed, Jack Flag, Wiccan, Gamora, Feral...)
        nextState = evaluateGameOutcome(
          applyAllyAfterActionTriggers(nextState, player.id, ally.uid, info, "thwart", false, catalog),
          catalog
        );
        if (defeated) {
          nextState = {
            ...nextState,
            log: pushLog(
              nextState.log,
              info.name,
              `rep ${conseq} de dany derivat i és derrotat (va al descart).`
            ),
          };
          nextState = applyUpgradeTriggersOnDefeat(
            nextState,
            player.id,
            "ally",
            ally.uid,
            ally,
            catalog
          );
          nextState = evaluateGameOutcome(
            applyAllyLeavesPlayTriggers(nextState, player.id, ally, info, catalog),
            catalog
          );
        }
        return nextState;
      }

      return state;
    }

    case "VILLAIN_ACTIVATE": {
      if (!state.villain) return state;
      const target = state.players.find((p) => p.id === action.targetPlayerId);
      if (!target) return state;
      const vCard = catalog.byCode.get(
        state.villain.villainStages[state.villain.currentStageIndex]
      );

      // Sum attachment stat modifiers (e.g. Armored Rhino Suit / Charge / Ivory Horn)
      const attachAtkBonus = state.villain.attachments.reduce(
        (sum, att) => sum + (catalog.byCode.get(att.code)?.attack ?? 0),
        0
      );
      const attachSchBonus = state.villain.attachments.reduce(
        (sum, att) => sum + (catalog.byCode.get(att.code)?.scheme ?? 0),
        0
      );

      const vKw = getVillainKeywords(state.villain, catalog);
      const shouldAttack = action.forceKind ? action.forceKind === "attack" : !target.isAlterEgo;

      // Hero form (or forced attack) -> Villain Attacks!
      if (shouldAttack) {
        // E7 + M9: Check if Villain has Webbed Up / Phased and Confused / Frozen Solid attached!
        const intercepted = tryInterceptEnemyAttackWithUpgrade(
          state,
          "villain",
          undefined,
          undefined,
          catalog
        );
        if (intercepted.intercepted) {
          return intercepted.state;
        }

        if (isStatusEffective(state.villain.status, "stunned", vKw.steady)) {
          return {
            ...state,
            villain: {
              ...state.villain,
              status: clearStatusKind(state.villain.status, "stunned"),
            },
            log: pushLog(
              state.log,
              state.villain.setName,
              `intenta atacar ${target.name}, però està ATORDIT! Es descarten les fitxes i l'atac s'anul·la.`,
              "phase"
            ),
            updatedAt: now,
          };
        }
        const extraBoostMeta = getVillainExtraBoostCount(state, "attack");
        const preState = applyVillainPreActivationTriggers(
          state,
          target.id,
          "attack",
          extraBoostMeta.consumesMasterStrategistUid
        );
        const totalBoostCount = action.noBoostCard ? 0 : 1 + extraBoostMeta.extraCount;
        let curVillain = preState.villain!;
        let curLog = preState.log;
        const drawnBoosts: CardInstance[] = [];
        for (let i = 0; i < totalBoostCount; i++) {
          const b = drawTopEncounterCard(curVillain, curLog);
          curVillain = b.villain;
          curLog = b.log;
          if (b.card) {
            drawnBoosts.push({ ...b.card, faceDown: true });
          }
        }
        const nextBoosts = [...curVillain.boostCards, ...drawnBoosts];
        const vUpgradeMods = getEnemyAttachmentModifiers(preState, "villain", undefined, catalog);
        const dynAtk = getVillainDynamicAttackBonus(preState, target.id, catalog);
        const baseAtk = Math.max(
          0,
          (vCard?.attack ?? 2) + attachAtkBonus + vUpgradeMods.attackMod + dynAtk.bonus
        );
        const boostNote =
          extraBoostMeta.notes.length > 0 ? ` (${extraBoostMeta.notes.join(", ")})` : "";
        const atkNote = dynAtk.note ? ` (${dynAtk.note})` : "";
        return {
          ...preState,
          villain: { ...curVillain, boostCards: nextBoosts },
          pendingActivation: {
            id: uid("act"),
            targetPlayerId: target.id,
            kind: "attack",
            baseValue: baseAtk,
            boostCardUids: drawnBoosts.map((b) => b.uid),
            defenseMode: "undefended",
            extraModifier: action.extraModifier ?? 0,
            postActivationEffects: action.postActivationEffects,
          },
          log: pushLog(
            curLog,
            curVillain.setName,
            `inicia un ATAC contra ${target.name} (ATC base: ${baseAtk}${atkNote}) amb ${drawnBoosts.length} carta(es) d'Impuls${boostNote}! Tria defensa i resol l'atac.`,
            "phase"
          ),
          updatedAt: now,
        };
      }

      // Alter-Ego form -> Villain Schemes!
      if (isStatusEffective(state.villain.status, "confused", vKw.steady)) {
        return {
          ...state,
          villain: {
            ...state.villain,
            status: clearStatusKind(state.villain.status, "confused"),
          },
          log: pushLog(
            state.log,
            state.villain.setName,
            `intenta conspirar contra ${target.name}, però està CONFÚS! Es descarten les fitxes i la conspiració s'anul·la.`,
            "phase"
          ),
          updatedAt: now,
        };
      }
      const extraBoostMetaSch = getVillainExtraBoostCount(state, "scheme");
      const preSchState = applyVillainPreActivationTriggers(
        state,
        target.id,
        "scheme",
        extraBoostMetaSch.consumesMasterStrategistUid
      );
      const totalSchBoosts = action.noBoostCard ? 0 : 1 + extraBoostMetaSch.extraCount;
      let curSchVillain = preSchState.villain!;
      let curSchLog = preSchState.log;
      const drawnSchBoosts: CardInstance[] = [];
      for (let i = 0; i < totalSchBoosts; i++) {
        const b = drawTopEncounterCard(curSchVillain, curSchLog);
        curSchVillain = b.villain;
        curSchLog = b.log;
        if (b.card) {
          drawnSchBoosts.push({ ...b.card, faceDown: true });
        }
      }
      const nextSchBoosts = [...curSchVillain.boostCards, ...drawnSchBoosts];
      const baseSch = (vCard?.scheme ?? 1) + attachSchBonus;
      const schBoostNote =
        extraBoostMetaSch.notes.length > 0 ? ` (${extraBoostMetaSch.notes.join(", ")})` : "";
      return {
        ...preSchState,
        villain: { ...curSchVillain, boostCards: nextSchBoosts },
        pendingActivation: {
          id: uid("act"),
          targetPlayerId: target.id,
          kind: "scheme",
          baseValue: baseSch,
          boostCardUids: drawnSchBoosts.map((b) => b.uid),
          defenseMode: "undefended",
          extraModifier: action.extraModifier ?? 0,
          postActivationEffects: action.postActivationEffects,
        },
        log: pushLog(
          curSchLog,
          curSchVillain.setName,
          `CONSPIRA contra ${target.name} en Alter-Ego (PLA base: ${baseSch}) amb ${drawnSchBoosts.length} carta(es) d'Impuls${schBoostNote}! Revela i aplica l'amenaça.`,
          "phase"
        ),
        updatedAt: now,
      };
    }

    case "UPDATE_ACTIVATION": {
      if (!state.pendingActivation || !state.villain) return state;
      let nextVillain = state.villain;
      let nextLog = state.log;
      let boostUids = [...state.pendingActivation.boostCardUids];

      if (action.addBoost) {
        const res = drawTopEncounterCard(nextVillain, nextLog);
        nextVillain = res.villain;
        nextLog = res.log;
        if (res.card) {
          const inst = { ...res.card, faceDown: true };
          nextVillain = {
            ...nextVillain,
            boostCards: [...nextVillain.boostCards, inst],
          };
          boostUids.push(inst.uid);
        }
      }

      const newlyRevealedUids: string[] = [];
      if (action.revealBoosts) {
        nextVillain = {
          ...nextVillain,
          boostCards: nextVillain.boostCards.map((bc) => {
            if (boostUids.includes(bc.uid) && bc.faceDown) {
              newlyRevealedUids.push(bc.uid);
              return { ...bc, faceDown: false };
            }
            return bc;
          }),
        };
      }

      let updatedActState: GameState = {
        ...state,
        villain: nextVillain,
        pendingActivation: {
          ...state.pendingActivation,
          defenseMode: action.defenseMode ?? state.pendingActivation.defenseMode,
          defenderPlayerId:
            action.defenderPlayerId !== undefined
              ? action.defenderPlayerId
              : state.pendingActivation.defenderPlayerId,
          defenderAllyUid:
            action.defenderAllyUid !== undefined
              ? action.defenderAllyUid
              : state.pendingActivation.defenderAllyUid,
          extraModifier:
            state.pendingActivation.extraModifier + (action.extraModifierDelta ?? 0),
          boostCardUids: boostUids,
        },
        log: nextLog,
        updatedAt: now,
      };
      // Onada B3: Execute ★ Boost: effects on newly flipped boost cards!
      for (const bUid of newlyRevealedUids) {
        updatedActState = applyBoostCardStarEffect(updatedActState, bUid, catalog);
      }
      return evaluateGameOutcome(updatedActState, catalog);
    }

    case "CANCEL_ACTIVATION": {
      return { ...state, pendingActivation: null, updatedAt: now };
    }

    case "RESOLVE_ACTIVATION": {
      if (!state.pendingActivation || !state.villain) return state;

      // Onada B3: If any boost cards were still face-down, reveal & apply their ★ Boost: effects first!
      let workingState = state;
      const unrevealedIds = workingState.villain!.boostCards
        .filter((bc) => workingState.pendingActivation!.boostCardUids.includes(bc.uid) && bc.faceDown)
        .map((bc) => bc.uid);
      if (unrevealedIds.length > 0) {
        workingState = {
          ...workingState,
          villain: {
            ...workingState.villain!,
            boostCards: workingState.villain!.boostCards.map((bc) =>
              unrevealedIds.includes(bc.uid) ? { ...bc, faceDown: false } : bc
            ),
          },
        };
        for (const bUid of unrevealedIds) {
          workingState = applyBoostCardStarEffect(workingState, bUid, catalog);
        }
      }

      const act = workingState.pendingActivation!;
      const curVillain = workingState.villain!;
      const targetPlayer = workingState.players.find((p) => p.id === act.targetPlayerId);
      if (!targetPlayer) return { ...workingState, pendingActivation: null, updatedAt: now };

      // Collect and reveal all boost cards of this activation (+ A7. Amplify, excluding E4 cancelled boosts!)
      const actBoostCards = curVillain.boostCards.filter((bc) =>
        act.boostCardUids.includes(bc.uid)
      );
      const cancelledBoosts = new Set(act.boostCancelledUids ?? []);
      const putInPlaySet = new Set(act.boostPutInPlayUids ?? []);
      const shuffledSet = new Set(act.boostShuffledUids ?? []);
      const amplifyPerBoost = countGlobalAmplifyIcons(workingState, catalog);
      const boostSum = actBoostCards.reduce(
        (sum, bc) =>
          cancelledBoosts.has(bc.uid)
            ? sum
            : sum + (catalog.byCode.get(bc.code)?.boost ?? 0) + amplifyPerBoost,
        0
      );
      const totalPower = Math.max(0, act.baseValue + boostSum + act.extraModifier);

      const vKw = getVillainKeywords(curVillain, catalog);
      const hasOverkill = vKw.overkill;
      const hasPiercing = vKw.piercing;

      const discardedBoosts = actBoostCards
        .filter((bc) => !putInPlaySet.has(bc.uid) && !shuffledSet.has(bc.uid))
        .map((bc) => ({ ...bc, faceDown: false }));
      const shuffledBackBoosts = actBoostCards
        .filter((bc) => shuffledSet.has(bc.uid))
        .map((bc) => ({ ...bc, faceDown: true }));
      const nextEncounterDeck =
        shuffledBackBoosts.length > 0
          ? shuffle([...curVillain.encounterDeck, ...shuffledBackBoosts])
          : curVillain.encounterDeck;
      const remainingBoosts = curVillain.boostCards.filter(
        (bc) => !act.boostCardUids.includes(bc.uid)
      );
      const boostSummary =
        actBoostCards.length > 0
          ? ` (+${boostSum} ★ impuls${amplifyPerBoost > 0 ? ` incl. Amplificació` : ""}${
              cancelledBoosts.size > 0 ? `, ${cancelledBoosts.size} anul·lat` : ""
            })`
          : "";

      // SCHEME resolution (with E5 threatReduction + Onada B post-activation triggers!)
      if (act.kind === "scheme") {
        const netThreat = act.preventAllDamage
          ? 0
          : Math.max(0, totalPower - (act.threatReduction ?? 0));
        const nextThreat = curVillain.mainSchemeThreat + netThreat;
        let nextState: GameState = {
          ...workingState,
          pendingActivation: null,
          villain: {
            ...curVillain,
            mainSchemeThreat: nextThreat,
            boostCards: remainingBoosts,
            encounterDeck: nextEncounterDeck,
            encounterDiscard: [...discardedBoosts, ...curVillain.encounterDiscard],
          },
          log: pushLog(
            workingState.log,
            curVillain.setName,
            `resol la conspiració: +${netThreat} amenaça${boostSummary}${
              (act.threatReduction ?? 0) > 0 ? ` (-${act.threatReduction} reduïda)` : ""
            } al Pla Principal (${nextThreat}/${curVillain.mainSchemeThreshold}).`,
            "phase"
          ),
          updatedAt: now,
        };
        const postSch = applyVillainPostActivationTriggers(
          nextState,
          act,
          act.targetPlayerId,
          0,
          netThreat,
          false,
          catalog
        );
        nextState = evaluateGameOutcome(postSch.state, catalog);
        if (postSch.triggerSurgeForPlayerId && nextState.villain) {
          const sDrawn = drawTopEncounterCard(nextState.villain, nextState.log);
          if (sDrawn.card) {
            nextState = routeRevealedEncounter(
              { ...nextState, villain: sDrawn.villain, log: sDrawn.log },
              sDrawn.card,
              postSch.triggerSurgeForPlayerId,
              catalog
            );
          }
        }
        return nextState;
      }

      // ATTACK resolution (with E2 preventAllDamage & damageReduction!)
      let players = [...workingState.players];
      let logMsg = "";
      let defenderTookZeroDamage = false;
      let allyWasDefeated = false;
      const effectiveAttackPower = act.preventAllDamage
        ? 0
        : Math.max(0, totalPower - (act.damageReduction ?? 0));

      if (act.defenseMode === "ally" && act.defenderAllyUid) {
        const defPlayerId = act.defenderPlayerId ?? targetPlayer.id;
        const defPlayer = players.find((p) => p.id === defPlayerId);
        const ally = defPlayer?.playArea.find((c) => c.uid === act.defenderAllyUid);
        const allyInfo = ally ? catalog.byCode.get(ally.code) : undefined;

        if (defPlayer && ally && allyInfo) {
          const defAllyBonus = getEffectiveHeroStats(defPlayer, catalog).allyMaxHpBonus;
          const allyMaxHp = (allyInfo.health ?? 2) + defAllyBonus;
          const allyRemHp = Math.max(1, allyMaxHp - ally.damage);
          if (ally.status.tough && !hasPiercing) {
            players = players.map((p) =>
              p.id === defPlayer.id
                ? {
                    ...p,
                    playArea: p.playArea.map((c) =>
                      c.uid === ally.uid
                        ? { ...c, exhausted: true, status: { ...c.status, tough: false } }
                        : c
                    ),
                  }
                : p
            );
            logMsg = `ataca (${totalPower}${boostSummary}) però l'aliat "${allyInfo.name}" bloqueja i perd DUR!`;
          } else {
            const nextDmg = ally.damage + totalPower;
            const defeated = nextDmg >= allyMaxHp;
            if (defeated) allyWasDefeated = true;
            const overkillExcess = hasOverkill && defeated ? Math.max(0, totalPower - allyRemHp) : 0;

            players = players.map((p) => {
              let nextP = p;
              if (p.id === defPlayer.id) {
                nextP = defeated
                  ? {
                      ...p,
                      playArea: p.playArea.filter((c) => c.uid !== ally.uid),
                      discard: [
                        { ...ally, exhausted: false, damage: 0, status: emptyStatus() },
                        ...p.discard,
                      ],
                    }
                  : {
                      ...p,
                      playArea: p.playArea.map((c) =>
                        c.uid === ally.uid
                          ? {
                              ...c,
                              exhausted: true,
                              damage: nextDmg,
                              status: hasPiercing ? { ...c.status, tough: false } : c.status,
                            }
                          : c
                      ),
                    };
              }
              if (overkillExcess > 0 && p.id === targetPlayer.id) {
                nextP = { ...nextP, hp: Math.max(0, nextP.hp - overkillExcess) };
              }
              return nextP;
            });

            logMsg = `ataca (${totalPower}${boostSummary}) contra l'aliat "${allyInfo.name}"${
              defeated ? " (derrotat → descart)" : ""
            }${overkillExcess > 0 ? ` + Brutalidad: -${overkillExcess} PV a ${targetPlayer.name}!` : "."}`;
          }
        }
      } else if (act.defenseMode === "hero") {
        const defPlayerId = act.defenderPlayerId ?? targetPlayer.id;
        const defPlayer = players.find((p) => p.id === defPlayerId) ?? targetPlayer;
        const defStat = getEffectiveHeroStats(defPlayer, catalog).defense;
        const shadowcatImmune = isShadowcatPhased(defPlayer);
        const rawNetDamage =
          act.preventAllDamage || shadowcatImmune
            ? 0
            : Math.max(0, effectiveAttackPower - defStat);
        const grootAbs = applyGrootDamageAbsorption(defPlayer, rawNetDamage);
        const netDamage = grootAbs.remainingDamage;
        const isLukeCage = getActiveIdentityCode(defPlayer) === "62001a" || getActiveIdentityCode(defPlayer) === "62001b";
        const effectivePiercing = hasPiercing && !isLukeCage;
        defenderTookZeroDamage = netDamage === 0;

        if (netDamage > 0 && defPlayer.status.tough && !effectivePiercing) {
          defenderTookZeroDamage = true;
          const lukeRecoil = isLukeCage ? 1 : 0;
          const afterToughHp = Math.max(0, defPlayer.hp - lukeRecoil);
          players = players.map((p) =>
            p.id === defPlayer.id
              ? {
                  ...grootAbs.nextPlayer,
                  identityExhausted: true,
                  hp: afterToughHp,
                  status: { ...p.status, tough: false },
                }
              : p
          );
          logMsg = `ataca (${totalPower}${boostSummary} - ${defStat} DEF = ${rawNetDamage}), però ${defPlayer.name} absorbeix el dany amb DUR${
            isLukeCage ? ` (Pell Irrompible: -1 PV → ${afterToughHp}/${defPlayer.maxHp})` : ""
          }!`;
        } else {
          const nextHp = Math.max(0, defPlayer.hp - netDamage);
          players = players.map((p) =>
            p.id === defPlayer.id
              ? {
                  ...grootAbs.nextPlayer,
                  identityExhausted: true,
                  hp: nextHp,
                  status: effectivePiercing ? { ...p.status, tough: false } : p.status,
                }
              : p
          );
          logMsg = `ataca (${totalPower}${boostSummary}${
            act.preventAllDamage
              ? " → DANY EVITAT!"
              : (act.damageReduction ?? 0) > 0
              ? ` - ${act.damageReduction} prevenció`
              : ""
          } - ${defStat} DEF${
            grootAbs.absorbed > 0 ? ` - ${grootAbs.absorbed} Creixement` : ""
          } = ${netDamage} dany) a ${defPlayer.name} (ara: ${nextHp}/${defPlayer.maxHp} PV).`;
        }
      } else {
        const grootAbs = applyGrootDamageAbsorption(targetPlayer, effectiveAttackPower);
        const netUndefDamage = grootAbs.remainingDamage;
        const isLukeCage = getActiveIdentityCode(targetPlayer) === "62001a" || getActiveIdentityCode(targetPlayer) === "62001b";
        const effectivePiercing = hasPiercing && !isLukeCage;
        if (netUndefDamage > 0 && targetPlayer.status.tough && !effectivePiercing) {
          const lukeRecoil = isLukeCage ? 1 : 0;
          const afterToughHp = Math.max(0, targetPlayer.hp - lukeRecoil);
          players = players.map((p) =>
            p.id === targetPlayer.id
              ? {
                  ...grootAbs.nextPlayer,
                  hp: afterToughHp,
                  status: { ...p.status, tough: false },
                }
              : p
          );
          logMsg = `ataca sense defensa (${totalPower}${boostSummary}), però ${targetPlayer.name} absorbeix el dany amb DUR${
            isLukeCage ? ` (Pell Irrompible: -1 PV → ${afterToughHp}/${targetPlayer.maxHp})` : ""
          }!`;
        } else {
          const nextHp = Math.max(0, targetPlayer.hp - netUndefDamage);
          players = players.map((p) =>
            p.id === targetPlayer.id
              ? {
                  ...grootAbs.nextPlayer,
                  hp: nextHp,
                  status: effectivePiercing ? { ...p.status, tough: false } : p.status,
                }
              : p
          );
          logMsg = `ataca sense defensa (${totalPower}${boostSummary}${
            act.preventAllDamage
              ? " → DANY EVITAT!"
              : (act.damageReduction ?? 0) > 0
              ? ` - ${act.damageReduction} prevenció = ${effectiveAttackPower}`
              : ""
          }${grootAbs.absorbed > 0 ? ` - ${grootAbs.absorbed} Creixement = ${netUndefDamage}` : ""}) a ${targetPlayer.name} (ara: ${nextHp}/${targetPlayer.maxHp} PV).`;
        }
      }

      let nextState: GameState = {
        ...workingState,
        pendingActivation: null,
        players,
        villain: {
          ...curVillain,
          boostCards: remainingBoosts,
          encounterDeck: nextEncounterDeck,
          encounterDiscard: [...discardedBoosts, ...curVillain.encounterDiscard],
        },
        log: pushLog(workingState.log, curVillain.setName, logMsg, "phase"),
        updatedAt: now,
      };

      const resolvedHitPlayerId =
        act.defenseMode === "hero" ? act.defenderPlayerId ?? targetPlayer.id : targetPlayer.id;
      let resolvedActualDmg = 0;

      // GROUP 6: Post-attack & post-damage identity triggers (Deadpool, X-23, Spider-Ham, Bishop, Drax!)
      if (act.defenseMode !== "ally") {
        const hitPlayerId = resolvedHitPlayerId;
        const beforeP = workingState.players.find((p) => p.id === hitPlayerId);
        const afterP = nextState.players.find((p) => p.id === hitPlayerId);
        const actualDmg = beforeP && afterP ? Math.max(0, beforeP.hp - afterP.hp) : 0;
        resolvedActualDmg = actualDmg;
        if (actualDmg > 0) {
          nextState = applyCheatDeathUpgrades(nextState, hitPlayerId, true, catalog);
          nextState = applyPlayerTookDamageIdentityTriggers(
            nextState,
            hitPlayerId,
            actualDmg,
            true,
            catalog
          );
        }
        nextState = applyUpgradeTriggersOnDefendOrDamage(
          nextState,
          hitPlayerId,
          actualDmg,
          true,
          act.defenseMode === "hero",
          catalog
        );
        // Drax Hero (19001a): After villain attacks Drax -> +1 vengeance counter (max 3), else draw 1!
        const draxP = nextState.players.find((p) => p.id === hitPlayerId);
        if (draxP && !draxP.isAlterEgo && getActiveIdentityCode(draxP) === "19001a" && draxP.hp > 0) {
          const curV = draxP.identityCounters ?? 0;
          if (curV < 3) {
            nextState = {
              ...nextState,
              players: nextState.players.map((p) =>
                p.id === hitPlayerId
                  ? { ...p, identityCounters: curV + 1, identityCounterLabel: "Venjança" }
                  : p
              ),
              log: pushLog(
                nextState.log,
                draxP.name,
                `💢 Venjança (Drax): +1 comptador de Venjança (${curV + 1}/3)!`
              ),
            };
          } else {
            const res = drawFromPlayerDeck(draxP, 1, nextState.log, nextState.villain);
            nextState = {
              ...nextState,
              players: nextState.players.map((p) => (p.id === hitPlayerId ? res.player : p)),
              villain: res.villain,
              log: pushLog(res.log, draxP.name, `💢 Venjança (Drax al màxim 3/3): roba 1 carta!`),
            };
          }
        }
      }

      nextState = evaluateGameOutcome(nextState, catalog);

      // A2. Hero Retaliate X against Villain attack (if attacked Hero survived & Villain is not Ranged!)
      if (act.defenseMode !== "ally" && !vKw.ranged) {
        const retPlayerId =
          act.defenseMode === "hero"
            ? act.defenderPlayerId ?? targetPlayer.id
            : targetPlayer.id;
        const retPlayer = nextState.players.find((p) => p.id === retPlayerId);
        if (retPlayer && retPlayer.hp > 0) {
          const heroRet = getHeroKeywords(retPlayer, catalog).retaliate;
          if (heroRet > 0) {
            nextState = dealDamageToVillain(
              nextState,
              heroRet,
              `${retPlayer.name} (Represàlia ${heroRet})`,
              catalog,
              { ranged: true }
            );
          }
        }
      }

      // E6: After-Defending quick responses (Counter-Punch, Indomitable, Unflappable, Electrostatic Armor!)
      if (act.defenseMode === "hero") {
        const defPlayerId = act.defenderPlayerId ?? targetPlayer.id;
        const defP = nextState.players.find((p) => p.id === defPlayerId);
        if (defP && defP.hp > 0) {
          const defOpts: GamePromptOption[] = [];
          const counterPunch = defP.hand.find(
            (c) => (catalog.byCode.get(c.code)?.real_name || "").toLowerCase() === "counter-punch"
          );
          if (counterPunch) {
            const cpAtk = getEffectiveHeroStats(defP, catalog).attack;
            defOpts.push({
              id: uid("opt"),
              label: `🥊 Contragolpe (0): Fer ${cpAtk} de dany al Vilà`,
              cardCode: counterPunch.code,
              cardUid: counterPunch.uid,
              playerId: defP.id,
              source: "hand",
              effect: "counter_punch",
            });
          }
          const indomitable = defP.playArea.find(
            (c) => (catalog.byCode.get(c.code)?.real_name || "").toLowerCase() === "indomitable"
          );
          if (indomitable) {
            defOpts.push({
              id: uid("opt"),
              label: "⚡ Indómito: Descartar → Preparar l'Heroi",
              cardCode: indomitable.code,
              cardUid: indomitable.uid,
              playerId: defP.id,
              source: "playArea",
              effect: "ready_hero",
            });
          }
          const unflappable = defP.playArea.find(
            (c) =>
              !c.exhausted &&
              (catalog.byCode.get(c.code)?.real_name || "").toLowerCase() === "unflappable"
          );
          if (unflappable && defenderTookZeroDamage) {
            defOpts.push({
              id: uid("opt"),
              label: "🃏 Imperturbable: Esgotar → Robar 1 carta (0 dany rebut!)",
              cardCode: unflappable.code,
              cardUid: unflappable.uid,
              playerId: defP.id,
              source: "playArea",
              effect: "exhaust_and_draw",
            });
          }
          const elecArmor = defP.playArea.find(
            (c) => (catalog.byCode.get(c.code)?.real_name || "").toLowerCase() === "electrostatic armor"
          );
          if (elecArmor) {
            defOpts.push({
              id: uid("opt"),
              label: "⚡ Armadura electrostática: Fer 1 de dany al Vilà",
              cardCode: elecArmor.code,
              cardUid: elecArmor.uid,
              playerId: defP.id,
              source: "playArea",
              effect: "damage_villain_1",
            });
          }
          if (defOpts.length > 0) {
            nextState = {
              ...nextState,
              pendingPrompt: {
                id: uid("pr"),
                title: `Després de defensar (${defP.name})`,
                subtitle: "Tens respostes de defensa disponibles:",
                tone: "defense",
                options: defOpts,
              },
            };
          }
        }
      }

      // Onada B1/B3/B4: Post-attack Villain & Boost/Treachery triggers (Ultron I, Green Goblin, Sabretooth, Stampede, Sonic Boom, Klaw's Vengeance...)
      const postAtk = applyVillainPostActivationTriggers(
        nextState,
        act,
        resolvedHitPlayerId,
        resolvedActualDmg,
        0,
        allyWasDefeated,
        catalog
      );
      nextState = evaluateGameOutcome(postAtk.state, catalog);
      if (postAtk.triggerSurgeForPlayerId && nextState.villain) {
        const sDrawn = drawTopEncounterCard(nextState.villain, nextState.log);
        if (sDrawn.card) {
          nextState = routeRevealedEncounter(
            { ...nextState, villain: sDrawn.villain, log: sDrawn.log },
            sDrawn.card,
            postAtk.triggerSurgeForPlayerId,
            catalog
          );
        }
      }

      return nextState;
    }

    case "ACTIVATE_MINION": {
      if (!state.villain) return state;
      const owner = state.players.find((p) => p.id === action.ownerPlayerId);
      const minion = owner?.engagedMinions.find((m) => m.uid === action.cardUid);
      if (!owner || !minion) return state;
      const info = catalog.byCode.get(minion.code);
      const mName = info?.name ?? minion.code;
      const mSteady = hasSteadyKeyword(info);
      const mVillainous = hasVillainousKeyword(info);

      // Helper for A5. Villainous minion boost draw!
      let workingVillain = state.villain;
      let workingLog = state.log;
      let villainousBoost = 0;
      let villainousNote = "";
      const drawVillainousBoost = () => {
        if (!mVillainous) return;
        const res = drawTopEncounterCard(workingVillain, workingLog);
        workingVillain = res.villain;
        workingLog = res.log;
        if (res.card) {
          const bInfo = catalog.byCode.get(res.card.code);
          const amp = countGlobalAmplifyIcons(state, catalog);
          villainousBoost = (bInfo?.boost ?? 0) + amp;
          workingVillain = {
            ...workingVillain,
            encounterDiscard: [{ ...res.card, faceDown: false }, ...workingVillain.encounterDiscard],
          };
          villainousNote = ` (+${villainousBoost} ★ Infame: ${bInfo?.name ?? res.card.code})`;
        }
      };

      // Hero form -> Minion Attacks
      if (!owner.isAlterEgo) {
        if (isStatusEffective(minion.status, "stunned", mSteady)) {
          const players = state.players.map((p) =>
            p.id === owner.id
              ? {
                  ...p,
                  engagedMinions: p.engagedMinions.map((m) =>
                    m.uid === minion.uid ? { ...m, status: clearStatusKind(m.status, "stunned") } : m
                  ),
                }
              : p
          );
          return {
            ...state,
            players,
            log: pushLog(state.log, mName, "estava ATORDIT! Es descarta la fitxa i no ataca."),
            updatedAt: now,
          };
        }
        drawVillainousBoost();
        const mIntercept = tryInterceptEnemyAttackWithUpgrade(
          state,
          "minion",
          minion.uid,
          owner.id,
          catalog
        );
        if (mIntercept.intercepted) {
          return mIntercept.state;
        }
        const mMods = getEnemyAttachmentModifiers(state, "minion", minion.uid, catalog);
        const rawDmg = Math.max(0, (info?.attack ?? 1) + villainousBoost + mMods.attackMod);
        const grootAbs = applyGrootDamageAbsorption(owner, rawDmg);
        const dmg = grootAbs.remainingDamage;
        const isLukeCage = getActiveIdentityCode(owner) === "62001a" || getActiveIdentityCode(owner) === "62001b";
        const mPiercing = hasPiercingKeyword(info) && !isLukeCage;
        let nextState: GameState;
        let actualMinionDmg = 0;
        if (dmg > 0 && owner.status.tough && !mPiercing) {
          const lukeRecoil = isLukeCage ? 1 : 0;
          actualMinionDmg = lukeRecoil;
          const afterToughHp = Math.max(0, owner.hp - lukeRecoil);
          const players = state.players.map((p) =>
            p.id === owner.id
              ? { ...grootAbs.nextPlayer, hp: afterToughHp, status: { ...p.status, tough: false } }
              : p
          );
          nextState = {
            ...state,
            villain: workingVillain,
            players,
            log: pushLog(
              workingLog,
              mName,
              `ataca ${owner.name} (${rawDmg}${villainousNote}), però DUR absorbeix el dany${
                isLukeCage ? ` (Pell Irrompible: -1 PV)` : ""
              }!`
            ),
            updatedAt: now,
          };
        } else {
          const nextHp = Math.max(0, owner.hp - dmg);
          actualMinionDmg = Math.max(0, owner.hp - nextHp);
          nextState = {
            ...state,
            villain: workingVillain,
            players: state.players.map((p) =>
              p.id === owner.id
                ? {
                    ...grootAbs.nextPlayer,
                    hp: nextHp,
                    status: mPiercing ? { ...p.status, tough: false } : p.status,
                  }
                : p
            ),
            log: pushLog(
              workingLog,
              mName,
              `ataca ${owner.name} per ${dmg} de dany${villainousNote}${
                grootAbs.absorbed > 0 ? ` (-${grootAbs.absorbed} Creixement)` : ""
              } (${nextHp}/${owner.maxHp} PV).`
            ),
            updatedAt: now,
          };
        }
        if (actualMinionDmg > 0) {
          nextState = applyCheatDeathUpgrades(nextState, owner.id, true, catalog);
          nextState = applyPlayerTookDamageIdentityTriggers(
            nextState,
            owner.id,
            actualMinionDmg,
            true,
            catalog
          );
          nextState = applyUpgradeTriggersOnDefendOrDamage(
            nextState,
            owner.id,
            actualMinionDmg,
            true,
            false,
            catalog
          );
        }
        nextState = evaluateGameOutcome(nextState, catalog);

        // A2. Hero Retaliate against Minion!
        const updatedOwner = nextState.players.find((p) => p.id === owner.id);
        if (updatedOwner && updatedOwner.hp > 0 && !hasRangedKeyword(info)) {
          const heroRet = getHeroKeywords(updatedOwner, catalog).retaliate;
          if (heroRet > 0) {
            nextState = dealDamageToTarget(
              nextState,
              { kind: "minion", ownerPlayerId: owner.id, cardUid: minion.uid },
              heroRet,
              `${updatedOwner.name} (Represàlia ${heroRet})`,
              catalog,
              { ranged: true }
            );
          }
        }
        return nextState;
      }

      // Alter-Ego -> Minion Schemes
      if (isStatusEffective(minion.status, "confused", mSteady)) {
        const players = state.players.map((p) =>
          p.id === owner.id
            ? {
                ...p,
                engagedMinions: p.engagedMinions.map((m) =>
                  m.uid === minion.uid ? { ...m, status: clearStatusKind(m.status, "confused") } : m
                ),
              }
            : p
        );
        return {
          ...state,
          players,
          log: pushLog(state.log, mName, "estava CONFÚS! Es descarta la fitxa i no conspira."),
          updatedAt: now,
        };
      }
      drawVillainousBoost();
      const sch = (info?.scheme ?? 1) + villainousBoost;
      const nextThreat = workingVillain.mainSchemeThreat + sch;
      const nextState: GameState = {
        ...state,
        villain: { ...workingVillain, mainSchemeThreat: nextThreat },
        log: pushLog(
          workingLog,
          mName,
          `conspira contra ${owner.name}: +${sch} amenaça${villainousNote} al Pla Principal (${nextThreat}/${workingVillain.mainSchemeThreshold}).`
        ),
        updatedAt: now,
      };
      return evaluateGameOutcome(nextState, catalog);
    }

    case "ACTIVATE_ALL_MINIONS": {
      const owner = state.players.find((p) => p.id === action.ownerPlayerId);
      if (!owner || owner.engagedMinions.length === 0) return state;
      let nextState = state;
      for (const m of owner.engagedMinions) {
        nextState = applyGameAction(
          nextState,
          { type: "ACTIVATE_MINION", ownerPlayerId: owner.id, cardUid: m.uid },
          catalog,
          allCards
        );
      }
      return nextState;
    }

    case "DEPLOY_NEMESIS": {
      if (!state.villain) return state;
      const player = state.players.find((p) => p.id === action.playerId);
      if (!player) return state;
      if (player.nemesisTriggered) {
        return {
          ...state,
          log: pushLog(
            state.log,
            player.name,
            "L'Arxienemic d'aquest heroi ja ha entrat en joc en aquesta partida.",
            "system"
          ),
          updatedAt: now,
        };
      }
      const heroCard = catalog.byCode.get(player.heroCode);
      const heroSet = heroCard?.card_set_code;
      if (!heroSet) return state;

      const nemesisCards = allCards.filter(
        (c) =>
          c.card_set_code === `${heroSet}_nemesis` &&
          c.type_code !== "obligation" &&
          !/[ab]$/i.test(c.code)
      );

      if (nemesisCards.length === 0) {
        return {
          ...state,
          log: pushLog(
            state.log,
            player.name,
            `No s'ha trobat conjunt d'Arxienemic (${heroSet}_nemesis) a la base de dades.`,
            "system"
          ),
          updatedAt: now,
        };
      }

      const numPlayers = Math.max(1, state.players.length);
      const nemesisMinions: CardInstance[] = [];
      const nemesisSchemes: CardInstance[] = [];
      const nemesisShuffle: CardInstance[] = [];

      for (const nc of nemesisCards) {
        const qty = Math.max(1, nc.quantity || 1);
        if (nc.type_code === "minion" && nemesisMinions.length === 0) {
          nemesisMinions.push(
            makeCardInstance(nc.code, {
              status: { ...emptyStatus(), tough: hasToughnessKeyword(nc) },
            })
          );
          for (let i = 1; i < qty; i++) {
            nemesisShuffle.push(makeCardInstance(nc.code, { faceDown: true }));
          }
        } else if (nc.type_code === "side_scheme" && nemesisSchemes.length === 0) {
          const startThreat = calcThreat(nc, numPlayers, "base_threat") || nc.base_threat || 3;
          nemesisSchemes.push(makeCardInstance(nc.code, { threat: startThreat }));
          for (let i = 1; i < qty; i++) {
            nemesisShuffle.push(makeCardInstance(nc.code, { faceDown: true }));
          }
        } else {
          for (let i = 0; i < qty; i++) {
            nemesisShuffle.push(makeCardInstance(nc.code, { faceDown: true }));
          }
        }
      }

      const minionName = nemesisMinions[0]
        ? catalog.byCode.get(nemesisMinions[0].code)?.name
        : "Arxienemic";
      const schemeName = nemesisSchemes[0]
        ? catalog.byCode.get(nemesisSchemes[0].code)?.name
        : null;

      return {
        ...state,
        lastRevealedEncounter: null,
        players: state.players.map((p) =>
          p.id === player.id
            ? {
                ...p,
                nemesisTriggered: true,
                engagedMinions: [...p.engagedMinions, ...nemesisMinions],
              }
            : p
        ),
        villain: {
          ...state.villain,
          sideSchemes: [...state.villain.sideSchemes, ...nemesisSchemes],
          encounterDeck: shuffle([...state.villain.encounterDeck, ...nemesisShuffle]),
        },
        log: pushLog(
          state.log,
          "Arxienemic",
          `⚡ Sombras del pasado! Entra en joc "${minionName}" enfrontat a ${player.name}${
            schemeName ? `, el pla secundari "${schemeName}"` : ""
          } i es barregen ${nemesisShuffle.length} cartes al maço d'encontres!`,
          "phase"
        ),
        updatedAt: now,
      };
    }

    case "USE_COMBAT_INTERRUPT": {
      if (!state.pendingActivation || !state.villain) return state;
      const act = state.pendingActivation;
      const actor = state.players.find((p) => p.id === action.actorPlayerId);
      if (!actor) return state;

      // E1: Villain attack initiated draw (e.g. Spider-Man Spider-Sense -> draw 1 card!)
      if (action.kind === "attack_draw") {
        if (act.attackInterruptUsed) return state;
        const idCard = catalog.byCode.get(getActiveIdentityCode(actor));
        const res = drawFromPlayerDeck(actor, 1, state.log, state.villain);
        return {
          ...state,
          players: state.players.map((p) => (p.id === actor.id ? res.player : p)),
          villain: res.villain,
          pendingActivation: { ...act, attackInterruptUsed: true },
          log: pushLog(
            res.log,
            actor.name,
            `🕷️ activa «${idCard?.name ?? "Interrupció"}» en iniciar-se l'atac → roba 1 carta!`
          ),
          updatedAt: now,
        };
      }

      let cardInst: CardInstance | undefined;
      let cardInfo: CardData | undefined;
      if (action.source === "identity") {
        cardInfo = catalog.byCode.get(getActiveIdentityCode(actor));
      } else if (action.source === "hand") {
        cardInst = actor.hand.find((c) => c.uid === action.cardUid);
        cardInfo = cardInst ? catalog.byCode.get(cardInst.code) : undefined;
      } else {
        cardInst = actor.playArea.find((c) => c.uid === action.cardUid);
        cardInfo = cardInst ? catalog.byCode.get(cardInst.code) : undefined;
      }
      if (!cardInfo) return state;

      const payUids = Array.from(new Set(action.paymentCardUids ?? [])).filter(
        (u) => u !== action.cardUid
      );
      const payCards = payUids
        .map((u) => actor.hand.find((c) => c.uid === u))
        .filter((c): c is CardInstance => Boolean(c));
      const resCtx = buildResourceEvalContext(state, actor, catalog);
      const effectiveCost =
        action.source === "hand"
          ? Math.max(0, (cardInfo.cost ?? 0) - (actor.nextCardCostDiscount ?? 0))
          : 0;
      const paidSum =
        poolTotal(actor.resourcePool) +
        payCards.reduce(
          (s, pc) => s + getResourceValueForTarget(catalog.byCode.get(pc.code), cardInfo, resCtx).count,
          0
        ) +
        (action.bonusResources ?? 0);

      if (effectiveCost > 0 && paidSum < effectiveCost) {
        return {
          ...state,
          log: pushLog(
            state.log,
            actor.name,
            `⚠️ No pots pagar "${cardInfo.name}" (cost ${effectiveCost}, pagat ${paidSum}).`,
            "system"
          ),
          updatedAt: now,
        };
      }

      const spentHandSet = new Set([
        ...(action.source === "hand" && cardInst ? [cardInst.uid] : []),
        ...payCards.map((c) => c.uid),
      ]);

      const nextAct = { ...act };
      let effectLog = "";
      let bonusVillainDmg = 0;
      let bonusDrawCount = 0;

      if (action.kind === "prevent_damage") {
        const prevInfo = getDamagePreventionInfo(
          cardInfo,
          action.source === "playArea" ? "playArea" : "hand",
          actor.isAlterEgo
        );
        if (!prevInfo) return state;
        if (prevInfo.preventAll) {
          nextAct.preventAllDamage = true;
          effectLog = `🛡️ evita TOT el dany d'aquest atac!`;
        } else if (prevInfo.isDefenseBonus) {
          nextAct.damageReduction = (nextAct.damageReduction ?? 0) + prevInfo.amount;
          effectLog = `🛡️ +${prevInfo.amount} DEF (-${prevInfo.amount} dany en aquest atac)!`;
        } else {
          nextAct.damageReduction = (nextAct.damageReduction ?? 0) + prevInfo.amount;
          effectLog = `🛡️ redueix el dany en -${prevInfo.amount}!`;
        }
        if (prevInfo.bonusDraw) bonusDrawCount = prevInfo.bonusDraw;
      } else if (action.kind === "cancel_boost" && action.boostCardUid) {
        const boostInfo = canCardCancelBoost(
          cardInfo,
          action.source === "playArea" ? "playArea" : "hand",
          actor.isAlterEgo
        );
        if (!boostInfo) return state;
        const bc = state.villain.boostCards.find((b) => b.uid === action.boostCardUid);
        const bcData = bc ? catalog.byCode.get(bc.code) : undefined;
        const icons = bcData?.boost ?? 0;
        nextAct.boostCancelledUids = [...(nextAct.boostCancelledUids ?? []), action.boostCardUid];
        if (boostInfo.dealsBackDamage && icons > 0) {
          bonusVillainDmg = icons;
        }
        effectLog = `❌ anul·la la carta d'Impuls (${icons} ★)${
          bonusVillainDmg > 0 ? ` i torna ${bonusVillainDmg} de dany al Vilà!` : "!"
        }`;
      } else if (action.kind === "reduce_threat") {
        const schInfo = getSchemePreventionInfo(cardInfo, action.source, actor.isAlterEgo);
        if (!schInfo) return state;
        if (schInfo.preventAll) {
          nextAct.preventAllDamage = true;
          effectLog = schInfo.takeDamageInstead
            ? `🛡️ evita tota l'amenaça (recorda aplicar-te el dany equivalent)!`
            : `🛡️ anul·la l'amenaça d'aquesta conspiració!`;
        } else {
          nextAct.threatReduction = (nextAct.threatReduction ?? 0) + schInfo.amount;
          effectLog = `📋 redueix l'amenaça en -${schInfo.amount}!`;
        }
      }

      const players = state.players.map((p) => {
        if (p.id !== actor.id) return p;
        const nextHand = p.hand.filter((c) => !spentHandSet.has(c.uid));
        let nextPlay = p.playArea;
        let nextDiscard = [...payCards.map((c) => ({ ...c, exhausted: false })), ...p.discard];
        let nextIdUsed = p.identityAbilityUsedThisRound;

        if (action.source === "hand" && cardInst) {
          nextDiscard = [{ ...cardInst, exhausted: false }, ...nextDiscard];
        } else if (action.source === "identity") {
          nextIdUsed = true;
        } else if (action.source === "playArea" && cardInst) {
          const prevInfo =
            action.kind === "prevent_damage"
              ? getDamagePreventionInfo(cardInfo, "playArea", p.isAlterEgo)
              : null;
          const boostInfo =
            action.kind === "cancel_boost"
              ? canCardCancelBoost(cardInfo, "playArea", p.isAlterEgo)
              : null;
          const schInfo =
            action.kind === "reduce_threat"
              ? getSchemePreventionInfo(cardInfo, "playArea", p.isAlterEgo)
              : null;

          const consumesUse = Boolean(prevInfo?.consumesUse);
          const discardsSelf = Boolean(
            prevInfo?.discardsSelf || boostInfo?.discardsSelf || schInfo?.discardsSelf
          );
          const requiresExhaust = Boolean(
            prevInfo?.requiresExhaust || boostInfo?.requiresExhaust
          );

          if (discardsSelf) {
            nextPlay = p.playArea.filter((c) => c.uid !== cardInst!.uid);
            nextDiscard = [{ ...cardInst, exhausted: false }, ...nextDiscard];
          } else if (consumesUse) {
            const nextCnt = Math.max(0, cardInst.counters - 1);
            if (nextCnt === 0) {
              nextPlay = p.playArea.filter((c) => c.uid !== cardInst!.uid);
              nextDiscard = [{ ...cardInst, exhausted: false, counters: 0 }, ...nextDiscard];
            } else {
              nextPlay = p.playArea.map((c) =>
                c.uid === cardInst!.uid
                  ? { ...c, counters: nextCnt, exhausted: requiresExhaust ? true : c.exhausted }
                  : c
              );
            }
          } else if (requiresExhaust) {
            nextPlay = p.playArea.map((c) =>
              c.uid === cardInst!.uid ? { ...c, exhausted: true } : c
            );
          }
        }

        return {
          ...p,
          hand: nextHand,
          playArea: nextPlay,
          discard: nextDiscard,
          identityAbilityUsedThisRound: nextIdUsed,
          resourcePool: effectiveCost > 0 ? emptyResourcePool() : p.resourcePool,
          nextCardCostDiscount: effectiveCost > 0 ? 0 : p.nextCardCostDiscount,
        };
      });

      let nextState: GameState = {
        ...state,
        players,
        pendingActivation: nextAct,
        log: pushLog(state.log, actor.name, `usa "${cardInfo.name}" → ${effectLog}`, "phase"),
        updatedAt: now,
      };
      if (bonusDrawCount > 0) {
        const actorNow = nextState.players.find((p) => p.id === actor.id);
        if (actorNow) {
          const dr = drawFromPlayerDeck(actorNow, bonusDrawCount, nextState.log, nextState.villain);
          nextState = {
            ...nextState,
            players: nextState.players.map((p) => (p.id === actor.id ? dr.player : p)),
            villain: dr.villain,
            log: pushLog(dr.log, cardInfo.name, `${actor.name} roba ${bonusDrawCount} carta!`),
          };
        }
      }
      if (bonusVillainDmg > 0) {
        nextState = dealDamageToVillain(
          nextState,
          bonusVillainDmg,
          `${actor.name} (${cardInfo.name})`,
          catalog,
          { ranged: true }
        );
      }
      return nextState;
    }

    case "ATTACH_PLAY_CARD": {
      const player = state.players.find((p) => p.id === action.playerId);
      if (!player) return state;
      const card = player.playArea.find((c) => c.uid === action.cardUid);
      if (!card) return state;
      const info = catalog.byCode.get(card.code);
      const isUnderSurv = (info?.real_name || "").toLowerCase() === "under surveillance";
      let nextVillain = state.villain;
      if (
        isUnderSurv &&
        nextVillain &&
        action.targetKind === "mainScheme" &&
        card.attachedToKind !== "mainScheme"
      ) {
        nextVillain = {
          ...nextVillain,
          mainSchemeThreshold: nextVillain.mainSchemeThreshold + 4,
        };
      }
      return {
        ...state,
        villain: nextVillain,
        players: state.players.map((p) =>
          p.id === player.id
            ? {
                ...p,
                playArea: p.playArea.map((c) =>
                  c.uid === card.uid
                    ? { ...c, attachedToKind: action.targetKind, attachedToUid: action.targetUid }
                    : c
                ),
              }
            : p
        ),
        log: pushLog(
          state.log,
          player.name,
          `vincula "${info?.name ?? card.code}" a ${
            action.targetKind === "villain"
              ? state.villain?.setName ?? "Vilà"
              : action.targetKind === "mainScheme"
              ? "Pla Principal"
              : action.targetKind === "sideScheme"
              ? "Pla Secundari"
              : action.targetKind === "ally"
              ? "Aliat"
              : "Sequaç"
          }.`
        ),
        updatedAt: now,
      };
    }

    case "DISMISS_PROMPT": {
      return { ...state, pendingPrompt: null, updatedAt: now };
    }

    case "CANCEL_EVENT_TARGET": {
      return { ...state, pendingEventTarget: null, updatedAt: now };
    }

    case "RESOLVE_EVENT_TARGET": {
      const ev = state.pendingEventTarget;
      if (!ev || !state.villain) return state;
      const actor = state.players.find((p) => p.id === ev.playerId);
      if (!actor) return { ...state, pendingEventTarget: null, updatedAt: now };

      const actorLabel = `${actor.name} (${ev.cardName})`;

      if (ev.kind === "attack" && action.attackTarget) {
        const target = action.attackTarget;
        // Official Guard check for villain targets on (attack) events
        if (target.kind === "villain" && ev.isAttack) {
          const guardMinion = actor.engagedMinions.find((m) =>
            hasGuardKeyword(catalog.byCode.get(m.code))
          );
          if (guardMinion) {
            const gLabels = buildMinionLabels(state.players, catalog);
            const gName =
              gLabels.get(guardMinion.uid)?.fullName ??
              catalog.byCode.get(guardMinion.code)?.name ??
              "Sequaç";
            return {
              ...state,
              log: pushLog(
                state.log,
                actor.name,
                `⚠️ No pots atacar el Vilà mentre "${gName}" (Guàrdia) estigui enfrontat a tu!`,
                "system"
              ),
              updatedAt: now,
            };
          }
        }

        const stageBefore = state.villain.currentStageIndex;
        const outcomeBefore = state.outcome;
        let nextState: GameState = {
          ...state,
          pendingEventTarget: null,
          updatedAt: now,
        };
        // Electric Arrow (04007): 5 damage instead of 3 if target enemy is ALREADY stunned!
        let resolvedDmgAmount = ev.amount;
        if (ev.cardCode === "04007") {
          const alreadyStunned =
            target.kind === "villain"
              ? Boolean(state.villain.status.stunned)
              : Boolean(
                  state.players
                    .find((p) => p.id === target.ownerPlayerId)
                    ?.engagedMinions.find((m) => m.uid === target.cardUid)?.status.stunned
                );
          if (alreadyStunned) resolvedDmgAmount = 5;
        }
        nextState = dealDamageToTarget(nextState, target, resolvedDmgAmount, actorLabel, catalog, {
          piercing: ev.piercing,
          overkill: ev.overkill,
          ranged: ev.ranged,
          attacker: ev.isAttack ? { kind: "hero", playerId: actor.id } : undefined,
        });

        // BUG #7: Check if target enemy was defeated to trigger conditional onDefeat effects (Stealth Strike -2 threat, etc.)!
        const targetWasDefeated =
          target.kind === "minion"
            ? !nextState.players
                .find((p) => p.id === target.ownerPlayerId)
                ?.engagedMinions.some((m) => m.uid === target.cardUid)
            : Boolean(
                nextState.villain &&
                  (nextState.villain.currentStageIndex > stageBefore ||
                    (outcomeBefore === "ongoing" && nextState.outcome === "victory"))
              );

        if (targetWasDefeated && ev.onDefeatDraw && ev.onDefeatDraw > 0) {
          const actP = nextState.players.find((p) => p.id === actor.id);
          if (actP) {
            const dr = drawFromPlayerDeck(actP, ev.onDefeatDraw, nextState.log, nextState.villain);
            nextState = {
              ...nextState,
              players: nextState.players.map((p) => (p.id === actor.id ? dr.player : p)),
              villain: dr.villain,
              log: pushLog(dr.log, ev.cardName, `🃏 Enemic derrotat → ${actor.name} roba ${ev.onDefeatDraw} carta(es)!`),
            };
          }
        }
        if (targetWasDefeated && ev.onDefeatRemoveThreat && ev.onDefeatRemoveThreat > 0 && nextState.villain) {
          if (nextState.villain.sideSchemes.length === 0) {
            nextState = removeThreatFromTarget(
              nextState,
              { kind: "mainScheme" },
              ev.onDefeatRemoveThreat,
              `${actor.name} (${ev.cardName})`,
              catalog
            );
          } else {
            nextState = {
              ...nextState,
              pendingEventTarget: {
                id: uid("ev"),
                playerId: actor.id,
                cardCode: ev.cardCode,
                cardName: ev.cardName,
                kind: "thwart",
                targetScope: "scheme",
                amount: ev.onDefeatRemoveThreat,
                isThwart: false,
                note: `${ev.cardName} (Enemic derrotat → -${ev.onDefeatRemoveThreat} amenaça)`,
              },
            };
          }
        }

        // Apply optional Stun / Confuse status to surviving enemy
        if ((ev.stunTarget || ev.confuseTarget) && nextState.villain) {
          const statusKinds: Array<"stunned" | "confused"> = [];
          if (ev.stunTarget) statusKinds.push("stunned");
          if (ev.confuseTarget) statusKinds.push("confused");

          if (target.kind === "villain") {
            const vKw = getVillainKeywords(nextState.villain, catalog);
            let vStatus = nextState.villain.status;
            const appliedLabels: string[] = [];
            for (const sk of statusKinds) {
              const res = toggleStatusSmart(vStatus, sk, {
                isStalwart: vKw.stalwart,
                isSteady: vKw.steady,
              });
              if (!res.blockedByStalwart) {
                vStatus = res.next;
                appliedLabels.push(res.labelDelta);
              }
            }
            if (appliedLabels.length > 0) {
              nextState = {
                ...nextState,
                villain: { ...nextState.villain, status: vStatus },
                log: pushLog(
                  nextState.log,
                  ev.cardName,
                  `${nextState.villain.setName} ${appliedLabels.join(" i ")}!`
                ),
              };
            }
          } else {
            const ownerAfter = nextState.players.find((p) => p.id === target.ownerPlayerId);
            const minionAfter = ownerAfter?.engagedMinions.find((m) => m.uid === target.cardUid);
            if (ownerAfter && minionAfter) {
              const mInfo = catalog.byCode.get(minionAfter.code);
              let mStatus = minionAfter.status;
              const appliedLabels: string[] = [];
              for (const sk of statusKinds) {
                const res = toggleStatusSmart(mStatus, sk, {
                  isStalwart: hasStalwartKeyword(mInfo),
                  isSteady: hasSteadyKeyword(mInfo),
                });
                if (!res.blockedByStalwart) {
                  mStatus = res.next;
                  appliedLabels.push(res.labelDelta);
                }
              }
              if (appliedLabels.length > 0) {
                const mLabels = buildMinionLabels(nextState.players, catalog);
                const mName = mLabels.get(minionAfter.uid)?.fullName ?? mInfo?.name ?? "Sequaç";
                nextState = {
                  ...nextState,
                  players: nextState.players.map((p) =>
                    p.id === ownerAfter.id
                      ? {
                          ...p,
                          engagedMinions: p.engagedMinions.map((m) =>
                            m.uid === minionAfter.uid ? { ...m, status: mStatus } : m
                          ),
                        }
                      : p
                  ),
                  log: pushLog(nextState.log, ev.cardName, `"${mName}" ${appliedLabels.join(" i ")}!`),
                };
              }
            }
          }
        }

        // Apply optional bonus draw (e.g. Photonic Blast paid with [energy])
        if (ev.bonusDraw && ev.bonusDraw > 0) {
          const pNow = nextState.players.find((p) => p.id === actor.id);
          if (pNow) {
            const drawn = drawFromPlayerDeck(pNow, ev.bonusDraw, nextState.log, nextState.villain);
            nextState = {
              ...nextState,
              players: nextState.players.map((p) => (p.id === actor.id ? drawn.player : p)),
              villain: drawn.villain,
              log: pushLog(
                drawn.log,
                ev.cardName,
                `bonificació de recurs → ${actor.name} roba ${ev.bonusDraw} carta!`
              ),
            };
          }
        }

        return nextState;
      }

      if (ev.kind === "thwart" && action.thwartTarget) {
        const target = action.thwartTarget;
        if (target.kind === "mainScheme") {
          const crisisScheme =
            !ev.ignoresCrisis &&
            state.villain.sideSchemes.find((ss) => hasCrisisIcon(catalog.byCode.get(ss.code)));
          if (crisisScheme) {
            const sName = catalog.byCode.get(crisisScheme.code)?.name ?? "Pla Secundari";
            return {
              ...state,
              log: pushLog(
                state.log,
                actor.name,
                `⚠️ Hi ha un Pla Secundari amb Crisi ("${sName}")! Primer intervé en aquest pla secundari.`,
                "system"
              ),
              updatedAt: now,
            };
          }
          if (ev.isThwart) {
            const patrolMinion = actor.engagedMinions.find((m) =>
              hasPatrolKeyword(catalog.byCode.get(m.code))
            );
            if (patrolMinion) {
              const pLabels = buildMinionLabels(state.players, catalog);
              const pName =
                pLabels.get(patrolMinion.uid)?.fullName ??
                catalog.byCode.get(patrolMinion.code)?.name ??
                "Sequaç";
              return {
                ...state,
                log: pushLog(
                  state.log,
                  actor.name,
                  `⚠️ No pots intervenir al Pla Principal mentre "${pName}" (Patrulla) estigui enfrontat a tu!`,
                  "system"
                ),
                updatedAt: now,
              };
            }
          }
        }

        let nextState: GameState = {
          ...state,
          pendingEventTarget: null,
          updatedAt: now,
        };
        nextState = removeThreatFromTarget(nextState, target, ev.amount, actorLabel, catalog);
        return nextState;
      }

      return { ...state, pendingEventTarget: null, updatedAt: now };
    }

    case "TRIGGER_PROMPT_OPTION": {
      const prompt = state.pendingPrompt;
      if (!prompt) return state;
      const opt = prompt.options.find((o) => o.id === action.optionId);
      if (!opt) return state;
      const player = state.players.find((p) => p.id === opt.playerId);
      if (!player) return { ...state, pendingPrompt: null, updatedAt: now };

      const baseCleared: GameState = { ...state, pendingPrompt: null, updatedAt: now };
      if (opt.effect === "info_only") return baseCleared;

      if (opt.effect === "grant_discount") {
        const amt = opt.amount ?? 1;
        return {
          ...baseCleared,
          players: baseCleared.players.map((p) =>
            p.id === player.id
              ? { ...p, nextCardCostDiscount: (p.nextCardCostDiscount ?? 0) + amt }
              : p
          ),
          log: pushLog(
            baseCleared.log,
            player.name,
            `🏷️ rep -${amt} cost a la següent carta (${opt.label})!`
          ),
        };
      }

      if (opt.effect === "draw_1" || opt.effect === "draw_3") {
        const cnt = opt.effect === "draw_3" ? 3 : 1;
        const res = drawFromPlayerDeck(player, cnt, baseCleared.log, baseCleared.villain);
        return {
          ...baseCleared,
          players: baseCleared.players.map((p) => (p.id === player.id ? res.player : p)),
          villain: res.villain,
          log: pushLog(res.log, player.name, `${opt.label} → roba ${cnt} carta(es).`),
        };
      }

      if (opt.effect === "draw_all_1") {
        let logAcc = baseCleared.log;
        let vAcc = baseCleared.villain;
        const nextPlayers = baseCleared.players.map((p) => {
          const r = drawFromPlayerDeck(p, 1, logAcc, vAcc);
          logAcc = r.log;
          vAcc = r.villain;
          return r.player;
        });
        return {
          ...baseCleared,
          players: nextPlayers,
          villain: vAcc,
          log: pushLog(logAcc, player.name, `🃏 ${opt.label}!`),
        };
      }

      if (opt.effect === "ready_hero") {
        return {
          ...baseCleared,
          players: baseCleared.players.map((p) =>
            p.id === player.id
              ? {
                  ...p,
                  identityExhausted: false,
                  playArea: opt.cardUid ? p.playArea.filter((c) => c.uid !== opt.cardUid) : p.playArea,
                  discard:
                    opt.cardUid && p.playArea.find((c) => c.uid === opt.cardUid)
                      ? [
                          { ...p.playArea.find((c) => c.uid === opt.cardUid)!, exhausted: false },
                          ...p.discard,
                        ]
                      : p.discard,
                }
              : p
          ),
          log: pushLog(baseCleared.log, player.name, `⚡ ${opt.label}!`),
        };
      }

      if (opt.effect === "stun_villain" || opt.effect === "confuse_villain") {
        if (!baseCleared.villain) return baseCleared;
        const vKw = getVillainKeywords(baseCleared.villain, catalog);
        const stKind = opt.effect === "stun_villain" ? "stunned" : "confused";
        const res = toggleStatusSmart(baseCleared.villain.status, stKind, {
          isStalwart: vKw.stalwart,
          isSteady: vKw.steady,
        });
        return {
          ...baseCleared,
          villain: { ...baseCleared.villain, status: res.next },
          log: pushLog(
            baseCleared.log,
            player.name,
            `${opt.label} → ${baseCleared.villain.setName} ${res.labelDelta}!`
          ),
        };
      }

      if (opt.effect === "damage_villain_1" || opt.effect === "damage_villain_4") {
        const dmg = opt.effect === "damage_villain_4" ? 4 : 1;
        const cInfo = opt.cardCode ? catalog.byCode.get(opt.cardCode) : undefined;
        const minions = baseCleared.players.flatMap((p) => p.engagedMinions);
        if (dmg === 4 && minions.length > 0 && baseCleared.villain) {
          return {
            ...baseCleared,
            pendingEventTarget: {
              id: uid("ev"),
              playerId: player.id,
              cardCode: opt.cardCode ?? "",
              cardName: cInfo?.name ?? opt.label,
              kind: "attack",
              targetScope: "enemy",
              amount: dmg,
              isAttack: false,
            },
          };
        }
        return dealDamageToVillain(baseCleared, dmg, `${player.name} (${cInfo?.name ?? opt.label})`, catalog, {
          ranged: true,
        });
      }

      if (opt.effect === "counter_punch") {
        const cpAtk = getEffectiveHeroStats(player, catalog).attack;
        const cpCard = opt.cardUid ? player.hand.find((c) => c.uid === opt.cardUid) : undefined;
        const afterDiscard: GameState = {
          ...baseCleared,
          players: baseCleared.players.map((p) =>
            p.id === player.id && cpCard
              ? {
                  ...p,
                  hand: p.hand.filter((c) => c.uid !== cpCard.uid),
                  discard: [{ ...cpCard, exhausted: false }, ...p.discard],
                }
              : p
          ),
        };
        return dealDamageToVillain(
          afterDiscard,
          cpAtk,
          `${player.name} (Contragolpe)`,
          catalog,
          { ranged: true }
        );
      }

      if (
        opt.effect === "remove_threat_1" ||
        opt.effect === "remove_threat_2" ||
        opt.effect === "remove_threat_3"
      ) {
        const amt = opt.effect === "remove_threat_3" ? 3 : opt.effect === "remove_threat_2" ? 2 : 1;
        const cInfo = opt.cardCode ? catalog.byCode.get(opt.cardCode) : undefined;
        if (baseCleared.villain && baseCleared.villain.sideSchemes.length > 0) {
          return {
            ...baseCleared,
            pendingEventTarget: {
              id: uid("ev"),
              playerId: player.id,
              cardCode: opt.cardCode ?? "",
              cardName: cInfo?.name ?? opt.label,
              kind: "thwart",
              targetScope: "scheme",
              amount: amt,
              isThwart: false,
            },
          };
        }
        return removeThreatFromTarget(
          baseCleared,
          { kind: "mainScheme" },
          amt,
          `${player.name} (${cInfo?.name ?? opt.label})`,
          catalog
        );
      }

      if (opt.effect === "heal_hero_1") {
        return {
          ...baseCleared,
          players: baseCleared.players.map((p) =>
            p.id === player.id ? { ...p, hp: Math.min(p.maxHp, p.hp + 1) } : p
          ),
          log: pushLog(baseCleared.log, player.name, `💚 ${opt.label}!`),
        };
      }

      if (opt.effect === "tough_hero") {
        const cardInHand = opt.cardUid ? player.hand.find((c) => c.uid === opt.cardUid) : undefined;
        return {
          ...baseCleared,
          players: baseCleared.players.map((p) =>
            p.id === player.id
              ? {
                  ...p,
                  status: { ...p.status, tough: true },
                  hand: cardInHand ? p.hand.filter((c) => c.uid !== cardInHand.uid) : p.hand,
                  discard: cardInHand
                    ? [{ ...cardInHand, exhausted: false }, ...p.discard]
                    : p.discard,
                }
              : p
          ),
          log: pushLog(baseCleared.log, player.name, `🛡️ ${opt.label}!`),
        };
      }

      if (opt.effect === "exhaust_and_draw" && opt.cardUid) {
        const exhaustedP: PlayerState = {
          ...player,
          playArea: player.playArea.map((c) =>
            c.uid === opt.cardUid ? { ...c, exhausted: true } : c
          ),
        };
        const res = drawFromPlayerDeck(exhaustedP, 1, baseCleared.log, baseCleared.villain);
        return {
          ...baseCleared,
          players: baseCleared.players.map((p) => (p.id === player.id ? res.player : p)),
          villain: res.villain,
          log: pushLog(res.log, player.name, `🃏 ${opt.label}!`),
        };
      }

      if (opt.effect === "exhaust_and_thwart_1" && opt.cardUid) {
        const nextSt: GameState = {
          ...baseCleared,
          players: baseCleared.players.map((p) =>
            p.id === player.id
              ? {
                  ...p,
                  playArea: p.playArea.map((c) =>
                    c.uid === opt.cardUid ? { ...c, exhausted: true } : c
                  ),
                }
              : p
          ),
        };
        return removeThreatFromTarget(
          nextSt,
          { kind: "mainScheme" },
          1,
          `${player.name} (${opt.label})`,
          catalog
        );
      }

      if (opt.effect === "return_event_to_hand" && opt.cardUid) {
        const discCard = player.discard.find((c) => c.uid === opt.cardUid);
        if (!discCard) return baseCleared;
        const ci = catalog.byCode.get(discCard.code);
        return {
          ...baseCleared,
          players: baseCleared.players.map((p) =>
            p.id === player.id
              ? {
                  ...p,
                  identityExhausted: true,
                  discard: p.discard.filter((c) => c.uid !== discCard.uid),
                  hand: [...p.hand, { ...discCard, faceDown: false }],
                }
              : p
          ),
          log: pushLog(
            baseCleared.log,
            player.name,
            `⚡ Morfogenètica (Ms. Marvel): esgota l'heroi i retorna "${ci?.name ?? discCard.code}" a la mà!`
          ),
        };
      }

      if (opt.effect === "flip_psi_energy" && opt.cardUid) {
        const psi = player.playArea.find((c) => c.uid === opt.cardUid);
        if (!psi) return baseCleared;
        const curInfo = catalog.byCode.get(psi.code);
        const nextCode =
          curInfo?.linked_to_code ??
          allCards.find(
            (c) =>
              c.card_set_code === "psylocke" &&
              c.type_code === "upgrade" &&
              c.permanent &&
              c.code !== psi.code
          )?.code ??
          psi.code;
        const nextInfo = catalog.byCode.get(nextCode);
        return {
          ...baseCleared,
          players: baseCleared.players.map((p) =>
            p.id === player.id
              ? {
                  ...p,
                  playArea: p.playArea.map((c) =>
                    c.uid === psi.uid ? { ...c, code: nextCode } : c
                  ),
                }
              : p
          ),
          log: pushLog(
            baseCleared.log,
            player.name,
            `🔮 Control d'Energia Psíquica: gira la millora a "${nextInfo?.name ?? nextCode}"!`
          ),
        };
      }

      if (opt.effect === "rapid_response_ally" && opt.cardUid) {
        const [rrUid, allyUid] = opt.cardUid.split("|");
        const rrCard = player.playArea.find((c) => c.uid === rrUid);
        const allyCard = player.discard.find((c) => c.uid === allyUid);
        if (!rrCard || !allyCard) return baseCleared;
        const aName = catalog.byCode.get(allyCard.code)?.name ?? "Aliat";
        return {
          ...baseCleared,
          players: baseCleared.players.map((p) =>
            p.id === player.id
              ? {
                  ...p,
                  playArea: [
                    ...p.playArea.filter((c) => c.uid !== rrCard.uid),
                    { ...allyCard, exhausted: false, damage: 1, status: emptyStatus() },
                  ],
                  discard: [
                    { ...rrCard, exhausted: false },
                    ...p.discard.filter((c) => c.uid !== allyCard.uid),
                  ],
                }
              : p
          ),
          log: pushLog(
            baseCleared.log,
            player.name,
            `⚡ Resposta Ràpida: descarta la millora i retorna "${aName}" en joc amb 1 de dany!`
          ),
        };
      }

      if (opt.effect === "counterattack_villain" && opt.cardUid) {
        const caCard = player.playArea.find((c) => c.uid === opt.cardUid);
        const dmg = opt.amount ?? 1;
        const nextSt: GameState = {
          ...baseCleared,
          players: baseCleared.players.map((p) =>
            p.id === player.id && caCard
              ? {
                  ...p,
                  playArea: p.playArea.filter((c) => c.uid !== caCard.uid),
                  discard: [{ ...caCard, exhausted: false }, ...p.discard],
                }
              : p
          ),
        };
        return dealDamageToVillain(
          nextSt,
          dmg,
          `${player.name} (Contraatac)`,
          catalog,
          { ranged: true }
        );
      }

      if (opt.effect === "exhaust_and_draw_all_1" && opt.cardUid) {
        let nextLog = baseCleared.log;
        let nextVillain = baseCleared.villain;
        const players = baseCleared.players.map((p) => {
          const baseP =
            p.id === player.id
              ? {
                  ...p,
                  playArea: p.playArea.map((c) =>
                    c.uid === opt.cardUid ? { ...c, exhausted: true } : c
                  ),
                }
              : p;
          const res = drawFromPlayerDeck(baseP, 1, nextLog, nextVillain);
          nextLog = res.log;
          nextVillain = res.villain;
          return res.player;
        });
        return {
          ...baseCleared,
          players,
          villain: nextVillain,
          log: pushLog(nextLog, player.name, `📋 ${opt.label}!`),
        };
      }

      if (opt.effect === "exhaust_and_tough" && opt.cardUid) {
        return {
          ...baseCleared,
          players: baseCleared.players.map((p) =>
            p.id === player.id
              ? {
                  ...p,
                  status: { ...p.status, tough: true },
                  playArea: p.playArea.map((c) =>
                    c.uid === opt.cardUid ? { ...c, exhausted: true } : c
                  ),
                }
              : p
          ),
          log: pushLog(baseCleared.log, player.name, `🛡️ ${opt.label}!`),
        };
      }

      return baseCleared;
    }

    case "DISMISS_REVEALED_ENCOUNTER": {
      return { ...state, lastRevealedEncounter: null, updatedAt: now };
    }

    case "RESOLVE_REVEALED_ENCOUNTER_EFFECT": {
      const res = resolveRevealedEncounterEffect(state, catalog);
      let nextSt = evaluateGameOutcome(res.state, catalog);
      if (res.startVillainActivation) {
        nextSt = applyGameAction(
          nextSt,
          {
            type: "VILLAIN_ACTIVATE",
            targetPlayerId: res.startVillainActivation.targetPlayerId,
            forceKind: res.startVillainActivation.kind,
            extraModifier: res.startVillainActivation.extraModifier,
            noBoostCard: res.startVillainActivation.noBoostCard,
            postActivationEffects: res.startVillainActivation.postActivationEffects,
          },
          catalog,
          allCards
        );
      }
      if (res.triggerSurgeForPlayerId && nextSt.villain) {
        const drawn = drawTopEncounterCard(nextSt.villain, nextSt.log);
        if (drawn.card) {
          nextSt = routeRevealedEncounter(
            { ...nextSt, villain: drawn.villain, log: drawn.log },
            drawn.card,
            res.triggerSurgeForPlayerId,
            catalog
          );
        }
      }
      return { ...nextSt, updatedAt: now };
    }

    case "REMOVE_VILLAIN_ATTACHMENT": {
      const nextSt = triggerRemoveVillainAttachment(state, action.playerId, action.cardUid, catalog);
      return { ...evaluateGameOutcome(nextSt, catalog), updatedAt: now };
    }

    case "CANCEL_REVEALED_ENCOUNTER": {
      const alert = state.lastRevealedEncounter;
      if (!alert) return state;
      const actor = state.players.find((p) => p.id === action.actorPlayerId);
      if (!actor) return state;
      const src = action.source ?? "hand";
      const interruptCard =
        src === "hand"
          ? actor.hand.find((c) => c.uid === action.interruptCardUid)
          : actor.playArea.find((c) => c.uid === action.interruptCardUid);
      if (!interruptCard) return state;
      const interruptInfo = catalog.byCode.get(interruptCard.code);
      if (!interruptInfo) return state;

      const revealedInfo = catalog.byCode.get(alert.code);
      const cancelMeta = canCardCancelRevealedEncounter(
        interruptInfo,
        revealedInfo,
        actor.isAlterEgo,
        src
      );
      const uniquePayUids = Array.from(new Set(action.paymentCardUids)).filter(
        (u) => u !== action.interruptCardUid
      );
      const paymentCards = uniquePayUids
        .map((u) => actor.hand.find((c) => c.uid === u))
        .filter((c): c is CardInstance => Boolean(c));

      const resCtx = buildResourceEvalContext(state, actor, catalog);
      const pendingDiscount = src === "hand" ? actor.nextCardCostDiscount ?? 0 : 0;
      const baseCost = src === "hand" ? interruptInfo.cost ?? 0 : cancelMeta.extraCost ?? 0;
      const effectiveCost = Math.max(0, baseCost - pendingDiscount - (action.costDiscount ?? 0));
      const cardsPaymentTotal = paymentCards.reduce((sum, pc) => {
        const pInfo = catalog.byCode.get(pc.code);
        return sum + getResourceValueForTarget(pInfo, interruptInfo, resCtx).count;
      }, 0);
      const existingPool = poolTotal(actor.resourcePool);
      const totalPaid = existingPool + cardsPaymentTotal + (action.bonusResources ?? 0);

      if (!action.freePlay && totalPaid < effectiveCost) {
        return {
          ...state,
          log: pushLog(
            state.log,
            actor.name,
            `⚠️ No pots activar "${interruptInfo.name}" (cost ${effectiveCost}): només has pagat ${totalPaid}.`,
            "system"
          ),
          updatedAt: now,
        };
      }

      const spentHandSet = new Set([
        ...(src === "hand" ? [action.interruptCardUid] : []),
        ...paymentCards.map((c) => c.uid),
      ]);
      const discardedPayments = paymentCards.map((c) => ({ ...c, exhausted: false }));

      const cancelsWholeCard =
        Boolean(cancelMeta.cancelsWholeCard) ||
        /cancel all of its effects and discard it/i.test(interruptInfo.real_text || "");
      let nextVillain = state.villain;
      let removedCard: CardInstance | undefined;

      const players = state.players.map((p) => {
        let nextP = p;
        if (p.id === actor.id) {
          let nextPlay = p.playArea;
          let nextDiscard = [...discardedPayments, ...p.discard];
          if (src === "hand") {
            nextDiscard = [{ ...interruptCard, exhausted: false }, ...nextDiscard];
          } else {
            if (cancelMeta.discardsSelf) {
              nextPlay = p.playArea.filter((c) => c.uid !== interruptCard.uid);
              nextDiscard = [{ ...interruptCard, exhausted: false }, ...nextDiscard];
            } else if (cancelMeta.requiresExhaust) {
              nextPlay = p.playArea.map((c) =>
                c.uid === interruptCard.uid ? { ...c, exhausted: true } : c
              );
            }
          }
          nextP = {
            ...p,
            hand: p.hand.filter((c) => !spentHandSet.has(c.uid)),
            playArea: nextPlay,
            discard: nextDiscard,
            resourcePool: effectiveCost > 0 ? emptyResourcePool() : p.resourcePool,
            nextCardCostDiscount: src === "hand" ? 0 : p.nextCardCostDiscount,
          };
        }
        if (cancelsWholeCard && alert.cardUid) {
          const m = nextP.engagedMinions.find((x) => x.uid === alert.cardUid);
          if (m) {
            removedCard = m;
            nextP = {
              ...nextP,
              engagedMinions: nextP.engagedMinions.filter((x) => x.uid !== alert.cardUid),
            };
          }
        }
        return nextP;
      });

      if (cancelsWholeCard && alert.cardUid && nextVillain) {
        const ss = nextVillain.sideSchemes.find((x) => x.uid === alert.cardUid);
        const att = nextVillain.attachments.find((x) => x.uid === alert.cardUid);
        const env = nextVillain.environments.find((x) => x.uid === alert.cardUid);
        const found = ss || att || env || removedCard;
        if (found) {
          nextVillain = {
            ...nextVillain,
            sideSchemes: nextVillain.sideSchemes.filter((x) => x.uid !== alert.cardUid),
            attachments: nextVillain.attachments.filter((x) => x.uid !== alert.cardUid),
            environments: nextVillain.environments.filter((x) => x.uid !== alert.cardUid),
            encounterDiscard: [
              { ...found, exhausted: false, damage: 0, threat: 0, status: emptyStatus() },
              ...nextVillain.encounterDiscard,
            ],
          };
        }
      }

      const payNames = paymentCards.map((c) => catalog.byCode.get(c.code)?.name ?? c.code);
      const payDesc =
        effectiveCost === 0
          ? src === "playArea"
            ? cancelMeta.discardsSelf
              ? "descartant-la"
              : "esgotant-la"
            : "cost 0"
          : `pagant ${totalPaid}/${effectiveCost}${
              payNames.length > 0 ? ` amb ${payNames.join(" + ")}` : ""
            }`;
      const getBehindMeHint = /the villain attacks you instead/i.test(interruptInfo.real_text || "")
        ? " ⚠️ Recorda: el vilà t'ataca a tu en lloc de la perfídia!"
        : "";

      return {
        ...state,
        players,
        villain: nextVillain,
        lastRevealedEncounter: null,
        log: pushLog(
          state.log,
          actor.name,
          `🛡️ activa la Interrupció "${interruptInfo.name}" (${payDesc}) → ANUL·LA "${
            revealedInfo?.name ?? alert.code
          }"!${getBehindMeHint}`,
          "phase"
        ),
        updatedAt: now,
      };
    }

    case "TOGGLE_EXHAUST_CARD": {
      const items = getZoneArray(state, action.zone, action.playerId).map((c) =>
        c.uid === action.cardUid ? { ...c, exhausted: !c.exhausted } : c
      );
      return { ...setZoneArray(state, action.zone, items, action.playerId), updatedAt: now };
    }

    case "ADJUST_CARD_STAT": {
      const sourceArr = getZoneArray(state, action.zone, action.playerId);
      const targetInst = sourceArr.find((c) => c.uid === action.cardUid);
      if (!targetInst) return state;

      const nextVal = Math.max(0, targetInst[action.stat] + action.delta);
      const info = catalog.byCode.get(targetInst.code);

      // B1. Uses X auto-discard when last use counter hits 0!
      if (
        action.zone === "playArea" &&
        action.stat === "counters" &&
        action.delta < 0 &&
        nextVal === 0 &&
        getUsesCount(info) > 0 &&
        !isPermanentCard(info) &&
        action.playerId
      ) {
        const remaining = sourceArr.filter((c) => c.uid !== action.cardUid);
        const cleaned: CardInstance = {
          ...targetInst,
          counters: 0,
          exhausted: false,
          damage: 0,
          status: emptyStatus(),
        };
        return {
          ...state,
          players: state.players.map((p) =>
            p.id === action.playerId
              ? { ...p, playArea: remaining, discard: [cleaned, ...p.discard] }
              : p
          ),
          log: pushLog(
            state.log,
            info?.name ?? "Carta",
            "s'ha quedat sense usos (0) i es descarta automàticament."
          ),
          updatedAt: now,
        };
      }

      // Auto-defeat Minions when damage >= health! (with B3. Victory Display!)
      if (
        action.zone === "engagedMinions" &&
        action.stat === "damage" &&
        info?.health != null &&
        nextVal >= info.health &&
        state.villain
      ) {
        const remaining = sourceArr.filter((c) => c.uid !== action.cardUid);
        const cleaned: CardInstance = {
          ...targetInst,
          damage: 0,
          exhausted: false,
          status: emptyStatus(),
        };
        const vp = getVictoryPoints(info);
        const withoutMinion = setZoneArray(state, "engagedMinions", remaining, action.playerId);
        return {
          ...withoutMinion,
          villain: {
            ...state.villain,
            victoryDisplay:
              vp > 0
                ? [...(state.villain.victoryDisplay ?? []), cleaned]
                : state.villain.victoryDisplay ?? [],
            encounterDiscard:
              vp > 0
                ? state.villain.encounterDiscard
                : [cleaned, ...state.villain.encounterDiscard],
          },
          log: pushLog(
            state.log,
            info.name,
            `ha arribat a ${nextVal}/${info.health} de dany → Sequaç derrotat${
              vp > 0 ? ` (🏆 +${vp} pts a la Zona de Victòria!)` : " (al descart d'encontres)!"
            }`
          ),
          updatedAt: now,
        };
      }

      // Auto-complete Side Scheme when threat reaches 0 (with B3. Victory Display & When Defeated rewards!)
      if (
        action.zone === "sideSchemes" &&
        action.stat === "threat" &&
        action.delta < 0 &&
        nextVal === 0 &&
        state.villain
      ) {
        const remaining = sourceArr.filter((c) => c.uid !== action.cardUid);
        const cleaned: CardInstance = { ...targetInst, threat: 0 };
        const vp = getVictoryPoints(info);
        const toVictory = vp > 0 || hasVictoryKeyword(info);
        const isPlayerScheme = info?.type_code === "player_side_scheme";
        const baseAfterSs: GameState = {
          ...state,
          villain: {
            ...state.villain,
            sideSchemes: remaining,
            victoryDisplay: toVictory
              ? [...(state.villain.victoryDisplay ?? []), cleaned]
              : state.villain.victoryDisplay ?? [],
            encounterDiscard:
              isPlayerScheme || toVictory
                ? state.villain.encounterDiscard
                : [cleaned, ...state.villain.encounterDiscard],
          },
          log: pushLog(
            state.log,
            info?.name ?? "Pla Secundari",
            `ha arribat a 0 d'amenaça → Pla secundari derrotat${
              vp > 0
                ? ` (🏆 +${vp} pts a la Zona de Victòria!)`
                : toVictory
                ? " (🏆 Zona de Victòria!)"
                : " i descartat!"
            }`
          ),
          updatedAt: now,
        };
        const afterUp = applyUpgradeTriggersOnDefeat(
          baseAfterSs,
          action.playerId,
          "side_scheme",
          targetInst.uid,
          cleaned,
          catalog
        );
        return applySideSchemeWhenDefeated(
          afterUp,
          info,
          action.playerId,
          catalog,
          allCards
        );
      }

      const items = sourceArr.map((c) =>
        c.uid === action.cardUid ? { ...c, [action.stat]: nextVal } : c
      );
      return { ...setZoneArray(state, action.zone, items, action.playerId), updatedAt: now };
    }

    case "TOGGLE_CARD_STATUS": {
      const source = getZoneArray(state, action.zone, action.playerId);
      const target = source.find((c) => c.uid === action.cardUid);
      if (!target) return state;
      const info = catalog.byCode.get(target.code);
      const res = toggleStatusSmart(target.status, action.status, {
        isStalwart: hasStalwartKeyword(info),
        isSteady: hasSteadyKeyword(info),
      });
      if (res.blockedByStalwart) {
        return {
          ...state,
          log: pushLog(
            state.log,
            info?.name ?? "Carta",
            "🛡️ Té Fermesa (Stalwart) i no pot quedar Atordit ni Confús!",
            "system"
          ),
          updatedAt: now,
        };
      }
      const items = source.map((c) =>
        c.uid === action.cardUid ? { ...c, status: res.next } : c
      );
      return { ...setZoneArray(state, action.zone, items, action.playerId), updatedAt: now };
    }

    case "MOVE_CARD": {
      const sourceArr = getZoneArray(state, action.fromZone, action.playerId);
      const found = sourceArr.find((c) => c.uid === action.cardUid);
      if (!found) return state;
      const foundInfo = catalog.byCode.get(found.code);

      // B4. Protect Permanent cards from accidental discard!
      if (
        action.fromZone === "playArea" &&
        action.toZone === "discard" &&
        isPermanentCard(foundInfo)
      ) {
        return {
          ...state,
          log: pushLog(
            state.log,
            foundInfo?.name ?? "Carta",
            "∞ Aquesta carta és Permanent i no pot abandonar el joc.",
            "system"
          ),
          updatedAt: now,
        };
      }

      const without = sourceArr.filter((c) => c.uid !== action.cardUid);
      let nextState = setZoneArray(state, action.fromZone, without, action.playerId);

      const destPlayerId = action.targetPlayerId ?? action.playerId;
      const destArr = getZoneArray(nextState, action.toZone, destPlayerId);
      const isResetPile =
        action.toZone === "discard" ||
        action.toZone === "encounterDiscard" ||
        action.toZone === "deck" ||
        action.toZone === "encounterDeck";
      const moved: CardInstance = {
        ...found,
        faceDown:
          action.toZone === "encounterDeck" || action.toZone === "deck"
            ? true
            : action.faceDown ?? false,
        exhausted: isResetPile || action.toZone === "hand" ? false : found.exhausted,
        damage: isResetPile || action.toZone === "hand" ? 0 : found.damage,
        threat: isResetPile ? 0 : found.threat,
        status: isResetPile ? emptyStatus() : found.status,
      };

      const isTopPile =
        action.toZone === "discard" ||
        action.toZone === "encounterDiscard" ||
        action.toZone === "deck" ||
        action.toZone === "encounterDeck";
      const nextDest = isTopPile ? [moved, ...destArr] : [...destArr, moved];
      nextState = setZoneArray(nextState, action.toZone, nextDest, destPlayerId);

      const cardInfo = catalog.byCode.get(found.code);
      const movedMods = getCardStatModifiers(cardInfo);
      if (movedMods.maxHp !== 0) {
        if (action.fromZone === "playArea" && action.toZone !== "playArea" && action.playerId) {
          nextState = {
            ...nextState,
            players: nextState.players.map((p) => {
              if (p.id !== action.playerId) return p;
              const nextMax = Math.max(1, p.maxHp - movedMods.maxHp);
              return { ...p, maxHp: nextMax, hp: Math.min(p.hp, nextMax) };
            }),
          };
        } else if (action.fromZone !== "playArea" && action.toZone === "playArea" && destPlayerId) {
          nextState = {
            ...nextState,
            players: nextState.players.map((p) =>
              p.id === destPlayerId
                ? { ...p, maxHp: p.maxHp + movedMods.maxHp, hp: p.hp + movedMods.maxHp }
                : p
            ),
          };
        }
      }
      const actor =
        state.players.find((p) => p.id === (action.playerId ?? destPlayerId))?.name ??
        "Tauler";
      const keepSecret = action.fromZone === "dealtEncounter" && found.faceDown;
      return {
        ...nextState,
        log: pushLog(
          nextState.log,
          actor,
          keepSecret && action.toZone === "encounterDeck"
            ? "retorna 1 carta d'encontre cap per avall al cim del maço d'encontres."
            : `mou "${cardInfo?.name ?? found.code}" (${action.fromZone} → ${action.toZone}).`
        ),
        updatedAt: now,
      };
    }

    case "ADJUST_VILLAIN_HP": {
      if (!state.villain) return state;
      const hp = Math.max(0, state.villain.hp + action.delta);
      const nextState: GameState = {
        ...state,
        villain: { ...state.villain, hp },
        log: pushLog(
          state.log,
          state.villain.setName,
          `${action.delta > 0 ? `+${action.delta}` : action.delta} PV (ara: ${hp}/${state.villain.maxHp}).`
        ),
        updatedAt: now,
      };
      return evaluateGameOutcome(nextState, catalog);
    }

    case "ADVANCE_VILLAIN_STAGE": {
      if (!state.villain) return state;
      const nextIdx = Math.min(
        state.villain.villainStages.length - 1,
        state.villain.currentStageIndex + 1
      );
      if (nextIdx === state.villain.currentStageIndex) return state;
      const nextCard = catalog.byCode.get(state.villain.villainStages[nextIdx]);
      const numPlayers = Math.max(1, state.players.length);
      const nextHp =
        (nextCard?.health ?? 18) * (nextCard?.health_per_hero !== false ? numPlayers : 1);
      const gainsTough = hasToughnessKeyword(nextCard);
      const gainsStalwart = hasStalwartKeyword(nextCard);
      const nextStatus: StatusTokens = {
        ...state.villain.status,
        tough: gainsTough ? true : state.villain.status.tough,
        stunned: gainsStalwart ? false : state.villain.status.stunned,
        stunnedCount: gainsStalwart ? 0 : state.villain.status.stunnedCount,
        confused: gainsStalwart ? false : state.villain.status.confused,
        confusedCount: gainsStalwart ? 0 : state.villain.status.confusedCount,
      };
      const hasWR = hasWhenRevealedEffect(nextCard);
      const firstP = state.players[state.firstPlayerIndex % Math.max(1, state.players.length)];
      return {
        ...state,
        villain: {
          ...state.villain,
          currentStageIndex: nextIdx,
          hp: nextHp,
          maxHp: nextHp,
          status: nextStatus,
        },
        lastRevealedEncounter:
          hasWR && nextCard && firstP
            ? {
                id: uid("rev"),
                code: nextCard.code,
                playerId: firstP.id,
                playerName: firstP.name,
                playerWasAlterEgo: firstP.isAlterEgo,
                isShadowOfThePast: false,
                hasSurge: false,
                hasPeril: false,
              }
            : state.lastRevealedEncounter,
        log: pushLog(
          state.log,
          state.villain.setName,
          `avança a la Fase ${nextCard?.stage ?? nextIdx + 1}! Nova vida: ${nextHp} PV${
            gainsTough ? " · 🛡️ Entra amb DUR!" : ""
          }${hasWR ? " · ⚠️ Resol el seu «Cuando se revele»!" : ""}.`,
          "phase"
        ),
        updatedAt: now,
      };
    }

    case "PREV_VILLAIN_STAGE": {
      if (!state.villain || state.villain.currentStageIndex <= 0) return state;
      const prevIdx = state.villain.currentStageIndex - 1;
      const prevCard = catalog.byCode.get(state.villain.villainStages[prevIdx]);
      const numPlayers = Math.max(1, state.players.length);
      const prevHp =
        (prevCard?.health ?? 14) * (prevCard?.health_per_hero !== false ? numPlayers : 1);
      return {
        ...state,
        villain: {
          ...state.villain,
          currentStageIndex: prevIdx,
          hp: prevHp,
          maxHp: prevHp,
        },
        updatedAt: now,
      };
    }

    case "TOGGLE_VILLAIN_STATUS": {
      if (!state.villain) return state;
      const vKw = getVillainKeywords(state.villain, catalog);
      const res = toggleStatusSmart(state.villain.status, action.status, {
        isStalwart: vKw.stalwart,
        isSteady: vKw.steady,
      });
      if (res.blockedByStalwart) {
        return {
          ...state,
          log: pushLog(
            state.log,
            state.villain.setName,
            "🛡️ El vilà té Fermesa (Stalwart) i no pot quedar Atordit ni Confús!",
            "system"
          ),
          updatedAt: now,
        };
      }
      return {
        ...state,
        villain: {
          ...state.villain,
          status: res.next,
        },
        log: pushLog(state.log, state.villain.setName, `${res.labelDelta}.`),
        updatedAt: now,
      };
    }

    case "ADJUST_MAIN_SCHEME_THREAT": {
      if (!state.villain) return state;
      const threat = Math.max(0, state.villain.mainSchemeThreat + action.delta);
      const nextState: GameState = {
        ...state,
        villain: { ...state.villain, mainSchemeThreat: threat },
        log: pushLog(
          state.log,
          "Pla Principal",
          `${action.delta > 0 ? `+${action.delta}` : action.delta} amenaça (${threat}/${state.villain.mainSchemeThreshold}).`
        ),
        updatedAt: now,
      };
      return evaluateGameOutcome(nextState, catalog);
    }

    case "ADJUST_ACCELERATION": {
      if (!state.villain) return state;
      const acc = Math.max(0, state.villain.accelerationTokens + action.delta);
      return {
        ...state,
        villain: { ...state.villain, accelerationTokens: acc },
        updatedAt: now,
      };
    }

    case "FLIP_MAIN_SCHEME": {
      if (!state.villain) return state;
      return {
        ...state,
        villain: { ...state.villain, mainSchemeFlipped: !state.villain.mainSchemeFlipped },
        updatedAt: now,
      };
    }

    case "ADVANCE_MAIN_SCHEME": {
      if (!state.villain) return state;
      const nextIdx =
        (state.villain.currentMainSchemeIndex + 1) % state.villain.mainSchemeStages.length;
      const nextScheme = catalog.byCode.get(state.villain.mainSchemeStages[nextIdx]);
      const numPlayers = Math.max(1, state.players.length);
      const startThreat = calcThreat(nextScheme, numPlayers, "base_threat");
      const maxThreat = calcThreat(nextScheme, numPlayers, "threat") || 7 * numPlayers;
      return {
        ...state,
        villain: {
          ...state.villain,
          currentMainSchemeIndex: nextIdx,
          mainSchemeThreat: startThreat,
          mainSchemeThreshold: maxThreat,
          mainSchemeFlipped: false,
        },
        log: pushLog(
          state.log,
          "Pla Principal",
          `avança a "${nextScheme?.name ?? `Fase ${nextIdx + 1}`}" (límit: ${maxThreat}).`,
          "phase"
        ),
        updatedAt: now,
      };
    }

    case "DEAL_ENCOUNTER_TO_PLAYER": {
      if (!state.villain) return state;
      const count = action.count ?? 1;
      let villain = state.villain;
      let log = state.log;
      const dealt: CardInstance[] = [];
      for (let i = 0; i < count; i++) {
        const res = drawTopEncounterCard(villain, log);
        villain = res.villain;
        log = res.log;
        if (res.card) dealt.push({ ...res.card, faceDown: true });
      }
      const target = state.players.find((p) => p.id === action.targetPlayerId);
      const players = state.players.map((p) =>
        p.id === action.targetPlayerId
          ? { ...p, dealtEncounter: [...p.dealtEncounter, ...dealt] }
          : p
      );
      return {
        ...state,
        villain,
        players,
        log: pushLog(
          log,
          "Encontre",
          `reparteix ${dealt.length} carta(es) d'encontre cap per avall a ${target?.name ?? "jugador"}.`
        ),
        updatedAt: now,
      };
    }

    case "DEAL_ENCOUNTER_TO_ALL": {
      if (!state.villain) return state;
      let villain = state.villain;
      let log = state.log;
      const hazardExtra = countGlobalHazardIcons(state, catalog);
      const numPlayers = Math.max(1, state.players.length);
      const firstIdx = state.firstPlayerIndex % numPlayers;
      const firstPlayerName = state.players[firstIdx]?.name ?? "Jugador 1";

      // Official Marvel Champions rule: deal 1 card to each player in player order
      // starting with the First Player, THEN deal 1 extra card per Hazard icon starting with the First Player!
      const dealtByIndex: CardInstance[][] = Array.from({ length: numPlayers }, () => []);

      for (let i = 0; i < numPlayers; i++) {
        const idx = (firstIdx + i) % numPlayers;
        const res = drawTopEncounterCard(villain, log);
        villain = res.villain;
        log = res.log;
        if (res.card) dealtByIndex[idx].push({ ...res.card, faceDown: true });
      }
      for (let h = 0; h < hazardExtra; h++) {
        const idx = (firstIdx + h) % numPlayers;
        const res = drawTopEncounterCard(villain, log);
        villain = res.villain;
        log = res.log;
        if (res.card) dealtByIndex[idx].push({ ...res.card, faceDown: true });
      }

      const players = state.players.map((p, idx) => ({
        ...p,
        dealtEncounter: [...p.dealtEncounter, ...dealtByIndex[idx]],
      }));

      return {
        ...state,
        villain,
        players,
        log: pushLog(
          log,
          "Fase del Vilà",
          `Pas 3: repartida 1 carta d'encontre a cada jugador començant pel 1r Jugador (${firstPlayerName})${
            hazardExtra > 0 ? ` + ${hazardExtra} extra per icona de Risc (☢️)!` : "."
          }`,
          "phase"
        ),
        updatedAt: now,
      };
    }

    case "DEAL_BOOST_TO_VILLAIN": {
      if (!state.villain) return state;
      const res = drawTopEncounterCard(state.villain, state.log);
      if (!res.card) return state;
      return {
        ...state,
        villain: {
          ...res.villain,
          boostCards: [...res.villain.boostCards, { ...res.card, faceDown: true }],
        },
        log: pushLog(
          res.log,
          state.villain.setName,
          "rep 1 carta d'Impuls (Boost) cap per avall."
        ),
        updatedAt: now,
      };
    }

    case "REVEAL_BOOST_CARD": {
      if (!state.villain) return state;
      let revealedName = "";
      let boostIcons = 0;
      let wasFaceDown = false;
      const boostCards = state.villain.boostCards.map((c) => {
        if (c.uid !== action.cardUid) return c;
        const info = catalog.byCode.get(c.code);
        revealedName = info?.name ?? c.code;
        boostIcons = info?.boost ?? 0;
        wasFaceDown = c.faceDown;
        return { ...c, faceDown: false };
      });
      let nextSt: GameState = {
        ...state,
        villain: { ...state.villain, boostCards },
        log: revealedName
          ? pushLog(
              state.log,
              "Impuls",
              `es revela "${revealedName}" → +${boostIcons} icona(es) d'impuls.`
            )
          : state.log,
        updatedAt: now,
      };
      if (wasFaceDown) {
        nextSt = evaluateGameOutcome(
          applyBoostCardStarEffect(nextSt, action.cardUid, catalog),
          catalog
        );
      }
      return nextSt;
    }

    case "DISCARD_ALL_BOOSTS": {
      if (!state.villain || state.villain.boostCards.length === 0) return state;
      const moved = state.villain.boostCards.map((c) => ({ ...c, faceDown: false }));
      return {
        ...state,
        villain: {
          ...state.villain,
          boostCards: [],
          encounterDiscard: [...moved, ...state.villain.encounterDiscard],
        },
        updatedAt: now,
      };
    }

    case "REVEAL_ENCOUNTER_CARD": {
      const player = state.players.find((p) => p.id === action.playerId);
      if (!player) return state;
      const card = player.dealtEncounter.find((c) => c.uid === action.cardUid);
      if (!card) return state;
      const without: GameState = {
        ...state,
        players: state.players.map((p) =>
          p.id === action.playerId
            ? { ...p, dealtEncounter: p.dealtEncounter.filter((c) => c.uid !== action.cardUid) }
            : p
        ),
      };
      return { ...routeRevealedEncounter(without, card, action.playerId, catalog), updatedAt: now };
    }

    case "DRAW_AND_REVEAL_ENCOUNTER": {
      if (!state.villain) return state;
      const res = drawTopEncounterCard(state.villain, state.log);
      if (!res.card) return state;
      const nextState: GameState = { ...state, villain: res.villain, log: res.log };
      return {
        ...routeRevealedEncounter(nextState, res.card, action.actorPlayerId, catalog),
        updatedAt: now,
      };
    }

    case "SHUFFLE_ENCOUNTER_DISCARD": {
      if (!state.villain) return state;
      const combined = shuffle([
        ...state.villain.encounterDeck,
        ...state.villain.encounterDiscard.map((c) => ({
          ...c,
          faceDown: true,
          exhausted: false,
          damage: 0,
          threat: 0,
          counters: 0,
          status: emptyStatus(),
        })),
      ]);
      const acc = state.villain.accelerationTokens + 1;
      return {
        ...state,
        villain: {
          ...state.villain,
          encounterDeck: combined,
          encounterDiscard: [],
          accelerationTokens: acc,
        },
        log: pushLog(
          state.log,
          "Encontre",
          `Descart d'encontres barrejat al maço (+1 fitxa d'Acceleració, total: ${acc}).`,
          "phase"
        ),
        updatedAt: now,
      };
    }

    case "END_PLAYER_PHASE": {
      let nextLog = state.log;
      let nextVillain = state.villain;
      const trimNeeded: string[] = [];
      const numPlayers = Math.max(1, state.players.length);
      const firstIdx = state.firstPlayerIndex % numPlayers;

      // Official rule: ready & refill hands in player order starting from First Player!
      const updatedPlayers = [...state.players];
      for (let i = 0; i < numPlayers; i++) {
        const idx = (firstIdx + i) % numPlayers;
        const p = updatedPlayers[idx];
        if (!p) continue;
        // GROUP 4: Hulk Enraged (discard hand before refill) & Iron Fist chi heal
        const preRes = applyPreEndPlayerPhaseIdentityTriggers(p, nextLog);
        nextLog = preRes.log;
        const discardedEndOfPhase = preRes.player.playArea.filter((c) => c.discardAtEndOfPhase);
        const keptPlayArea = preRes.player.playArea
          .filter((c) => !c.discardAtEndOfPhase)
          .map((c) => ({
            ...c,
            exhausted: false,
            tempAtkBonus: 0,
            tempThwBonus: 0,
          }));
        const readied: PlayerState = {
          ...preRes.player,
          identityExhausted: false,
          basicReadyUsedThisPhase: false,
          identityPhaseFlags: {},
          phaseAttackBonus: 0,
          nextBasicAttackBonus: null,
          resourcePool: emptyResourcePool(),
          nextCardCostDiscount: 0,
          playArea: keptPlayArea,
          discard: [
            ...discardedEndOfPhase.map((c) => ({ ...c, exhausted: false, damage: 0, discardAtEndOfPhase: false })),
            ...preRes.player.discard,
          ],
        };
        const targetSize = getHeroHandSize(readied, catalog);
        const readiedPostHand = { ...readied, tempHandSizeBonus: 0 };
        if (readiedPostHand.hand.length > targetSize) {
          trimNeeded.push(readiedPostHand.id);
          updatedPlayers[idx] = readiedPostHand;
          continue;
        }
        const needed = Math.max(0, targetSize - readiedPostHand.hand.length);
        if (needed > 0) {
          const res = drawFromPlayerDeck(readiedPostHand, needed, nextLog, nextVillain);
          nextVillain = res.villain;
          nextLog = res.log;
          updatedPlayers[idx] = res.player;
        } else {
          updatedPlayers[idx] = readiedPostHand;
        }
      }
      const players = updatedPlayers;
      return {
        ...state,
        phase: "villain",
        players,
        villain: nextVillain,
        pendingHandTrim: trimNeeded,
        log: pushLog(
          nextLog,
          "Fase",
          trimNeeded.length > 0
            ? "Fi de la Fase dels Jugadors: cartes preparades! ⚠️ Algun jugador supera la mida màxima de mà i ha de descartar les cartes sobrants."
            : "Fi de la Fase dels Jugadors: cartes preparades, reserva netejada i mans reposades. Comença la Fase del Vilà!",
          "phase"
        ),
        updatedAt: now,
      };
    }

    case "ADD_ESCALATION_THREAT": {
      if (!state.villain) return state;
      const scheme = catalog.byCode.get(
        state.villain.mainSchemeStages[state.villain.currentMainSchemeIndex]
      );
      const numPlayers = Math.max(1, state.players.length);
      const perRound = calcThreat(scheme, numPlayers, "escalation_threat");
      const totalAdd = perRound + state.villain.accelerationTokens;
      const nextThreat = state.villain.mainSchemeThreat + totalAdd;
      let nextState: GameState = {
        ...state,
        villain: { ...state.villain, mainSchemeThreat: nextThreat },
        log: pushLog(
          state.log,
          "Fase del Vilà",
          `Pas 1: +${totalAdd} amenaça al Pla Principal (${perRound} base + ${state.villain.accelerationTokens} acceleració → ${nextThreat}/${state.villain.mainSchemeThreshold}).`,
          "phase"
        ),
        updatedAt: now,
      };
      // Onada B1: Main Scheme Step 1 Forced Responses (Taskmaster, Zola, Red Skull!)
      nextState = applyMainSchemeStep1Triggers(nextState, catalog);
      return evaluateGameOutcome(nextState, catalog);
    }

    case "NEXT_ROUND": {
      const nextRound = state.round + 1;
      const nextFirst =
        state.players.length > 0 ? (state.firstPlayerIndex + 1) % state.players.length : 0;
      const firstPlayerName = state.players[nextFirst]?.name ?? "Jugador 1";
      const players = state.players.map((p) => ({
        ...p,
        flippedThisRound: false,
        identityAbilityUsedThisRound: false,
        identityPhaseFlags: {},
        roundAspectBonuses: [],
        roundHeroStatBonus: 0,
        phaseAttackBonus: 0,
        nextBasicAttackBonus: null,
        basicReadyUsedThisPhase: false,
        nextCardCostDiscount: 0,
        resourcePool: emptyResourcePool(),
      }));
      const baseNextRound: GameState = {
        ...state,
        round: nextRound,
        phase: "player",
        firstPlayerIndex: nextFirst,
        playerSideSchemePlayedThisRound: false,
        players,
        log: pushLog(
          state.log,
          "Ronda",
          `Comença la Ronda ${nextRound}! Primer Jugador: ${firstPlayerName}.`,
          "phase"
        ),
        updatedAt: now,
      };
      // GROUP 4 + M9 + Onada C2: Start-of-player-phase triggers (Wolverine, Tigra, Rogue, Nebula, Puncture Wound, Quinjet!)
      const afterIdStart = applyStartPlayerPhaseIdentityTriggers(baseNextRound, catalog);
      const afterUpgStart = applyUpgradeStartPlayerPhaseTriggers(afterIdStart, catalog);
      return applySupportStartPlayerPhaseTriggers(afterUpgStart);
    }

    case "PASS_FIRST_PLAYER": {
      if (state.players.length === 0) return state;
      const nextFirst = (state.firstPlayerIndex + 1) % state.players.length;
      return {
        ...state,
        firstPlayerIndex: nextFirst,
        log: pushLog(
          state.log,
          "Tauler",
          `Fitxa de Primer Jugador passada a ${state.players[nextFirst]?.name}.`
        ),
        updatedAt: now,
      };
    }

    case "SET_IDENTITY_FORM": {
      const target = state.players.find((p) => p.id === action.playerId);
      if (!target || !target.identityForms || target.identityForms.length === 0) return state;
      const idx = Math.max(0, Math.min(target.identityForms.length - 1, action.formIndex));
      const newCode = target.identityForms[idx];
      const newCard = catalog.byCode.get(newCode);
      if (!newCard) return state;

      if (target.flippedThisRound && !action.force) {
        return {
          ...state,
          log: pushLog(
            state.log,
            target.name,
            "⚠️ Ja has canviat de forma aquesta ronda (Shift+clic per forçar si una carta ho permet).",
            "system"
          ),
          updatedAt: now,
        };
      }

      const isAe = newCard.type_code === "alter_ego";
      const nextMaxHp = Math.max(target.maxHp, newCard.health ?? target.maxHp);
      const hpBoost = Math.max(0, nextMaxHp - target.maxHp);

      const players = state.players.map((p) =>
        p.id === target.id
          ? {
              ...p,
              currentFormIndex: idx,
              isAlterEgo: isAe,
              heroCode: isAe ? p.heroCode : newCode,
              alterEgoCode: isAe ? newCode : p.alterEgoCode,
              maxHp: nextMaxHp,
              hp: p.hp + hpBoost,
              flippedThisRound: true,
            }
          : p
      );
      let afterForm: GameState = {
        ...state,
        players,
        log: pushLog(
          state.log,
          target.name,
          `canvia de forma a "${newCard.name}" (${isAe ? "Alter-Ego" : "Heroi"}${
            newCard.code.endsWith("c") ? " — Forma 3" : ""
          }).`
        ),
        updatedAt: now,
      };

      // Multi-form identity responses (Ant-Man Tiny -1 threat, Ant-Man Giant 1 dmg, Scott Lang heal 1!)
      const formEff = getFormChangeResponseEffect(newCard);
      const formP = afterForm.players.find((p) => p.id === target.id);
      if (formEff && formP) {
        if (formEff.kind === "heal_self") {
          const nextHp = Math.min(formP.maxHp, formP.hp + formEff.amount);
          afterForm = {
            ...afterForm,
            players: afterForm.players.map((p) =>
              p.id === formP.id ? { ...p, hp: nextHp } : p
            ),
            log: pushLog(
              afterForm.log,
              newCard.name,
              `💚 Resposta de canvi de forma: cura +${formEff.amount} PV (${nextHp}/${formP.maxHp} PV).`
            ),
          };
        } else if (formEff.kind === "tough_self") {
          afterForm = {
            ...afterForm,
            players: afterForm.players.map((p) =>
              p.id === formP.id ? { ...p, status: { ...p.status, tough: true } } : p
            ),
            log: pushLog(afterForm.log, newCard.name, "🛡️ Resposta de canvi de forma: guanya DUR!"),
          };
        } else if (formEff.kind === "damage_enemy" && afterForm.villain) {
          const minions = afterForm.players.flatMap((p) => p.engagedMinions);
          const spec: PendingEventTargetState = {
            id: uid("ev"),
            playerId: formP.id,
            cardCode: newCard.code,
            cardName: newCard.name,
            kind: "attack",
            targetScope: "enemy",
            amount: formEff.amount,
            isAttack: false,
          };
          afterForm =
            minions.length === 0
              ? applyGameAction(
                  { ...afterForm, pendingEventTarget: spec },
                  { type: "RESOLVE_EVENT_TARGET", attackTarget: { kind: "villain" } },
                  catalog,
                  allCards
                )
              : { ...afterForm, pendingEventTarget: spec };
        } else if (formEff.kind === "remove_threat" && afterForm.villain) {
          const spec: PendingEventTargetState = {
            id: uid("ev"),
            playerId: formP.id,
            cardCode: newCard.code,
            cardName: newCard.name,
            kind: "thwart",
            targetScope: "scheme",
            amount: formEff.amount,
            isThwart: false,
          };
          afterForm =
            afterForm.villain.sideSchemes.length === 0
              ? applyGameAction(
                  { ...afterForm, pendingEventTarget: spec },
                  { type: "RESOLVE_EVENT_TARGET", thwartTarget: { kind: "mainScheme" } },
                  catalog,
                  allCards
                )
              : { ...afterForm, pendingEventTarget: spec };
        }
      }

      afterForm = applyExtendedFormChangeResponses(afterForm, target.id, newCard, catalog);
      return afterForm;
    }

    case "FLIP_PLAY_CARD": {
      const player = state.players.find((p) => p.id === action.playerId);
      const card = player?.playArea.find((c) => c.uid === action.cardUid);
      if (!player || !card) return state;
      const curInfo = catalog.byCode.get(card.code);
      if (!curInfo) return state;

      // Find linked counterpart (either linked_to_code or reverse-linked!)
      let nextCode = curInfo.linked_to_code || null;
      if (!nextCode) {
        const rev = allCards.find((c) => c.linked_to_code === card.code);
        if (rev) nextCode = rev.code;
      }
      if (!nextCode) return state;
      const nextInfo = catalog.byCode.get(nextCode);

      const players = state.players.map((p) =>
        p.id === player.id
          ? {
              ...p,
              playArea: p.playArea.map((c) =>
                c.uid === card.uid ? { ...c, code: nextCode! } : c
              ),
            }
          : p
      );
      return {
        ...state,
        players,
        log: pushLog(
          state.log,
          player.name,
          `gira "${curInfo.name}" → "${nextInfo?.name ?? nextCode}".`
        ),
        updatedAt: now,
      };
    }

    case "CAST_SPECIAL_DECK_CARD": {
      const player = state.players.find((p) => p.id === action.playerId);
      const sd = player?.specialDeck;
      if (!player || !sd || !sd.activeCard) return state;
      const castInfo = catalog.byCode.get(sd.activeCard.code);
      let nextDeck = [...sd.cards];
      let nextDiscard = [sd.activeCard, ...sd.discard];
      if (nextDeck.length === 0 && nextDiscard.length > 0) {
        nextDeck = shuffle(nextDiscard);
        nextDiscard = [];
      }
      const nextActive = nextDeck.shift() ?? null;
      const players = state.players.map((p) =>
        p.id === player.id
          ? {
              ...p,
              specialDeck: {
                ...sd,
                activeCard: nextActive,
                cards: nextDeck,
                discard: nextDiscard,
              },
            }
          : p
      );
      return {
        ...state,
        players,
        log: pushLog(
          state.log,
          player.name,
          `llança "${castInfo?.name ?? sd.activeCard.code}" del ${sd.title}!`
        ),
        updatedAt: now,
      };
    }

    case "SELECT_SPECIAL_CARD": {
      const player = state.players.find((p) => p.id === action.playerId);
      const sd = player?.specialDeck;
      if (!player || !sd) return state;
      const picked = sd.cards.find((c) => c.uid === action.cardUid);
      if (!picked) return state;
      const pickedInfo = catalog.byCode.get(picked.code);
      const remaining = sd.cards.filter((c) => c.uid !== picked.uid);
      if (sd.activeCard) remaining.push(sd.activeCard);

      const players = state.players.map((p) =>
        p.id === player.id
          ? {
              ...p,
              specialDeck: {
                ...sd,
                activeCard: picked,
                cards: remaining,
              },
            }
          : p
      );
      return {
        ...state,
        players,
        log: pushLog(
          state.log,
          player.name,
          `canvia el clima/carta activa del ${sd.title} a "${pickedInfo?.name ?? picked.code}".`
        ),
        updatedAt: now,
      };
    }

    case "ADJUST_PURSUED": {
      if (!state.villain) return state;
      const cur = state.villain.pursuedCounters ?? 0;
      const nextVal = Math.max(0, cur + action.delta);
      return {
        ...state,
        villain: { ...state.villain, pursuedCounters: nextVal },
        log: pushLog(
          state.log,
          "Estàndard III (Perseguit)",
          `${action.delta > 0 ? `+${action.delta}` : action.delta} comptador(s) de Perseguit (total: ${nextVal}${
            nextVal >= 4 ? " — ⚠️ Llest per desencadenar l'Arxienemic!" : ""
          }).`
        ),
        updatedAt: now,
      };
    }

    case "ADJUST_EXTRA_VILLAIN_HP": {
      if (!state.villain?.extraVillains) return state;
      const nextExtras = state.villain.extraVillains.map((ev) =>
        ev.id === action.villainId
          ? { ...ev, hp: Math.max(0, ev.hp + action.delta) }
          : ev
      );
      const targetEv = nextExtras.find((ev) => ev.id === action.villainId);
      const targetName = targetEv ? catalog.byCode.get(targetEv.code)?.name ?? "Vilà" : "Vilà";
      const allDefeated = nextExtras.every((ev) => ev.hp <= 0);
      const activeEv = nextExtras.find((ev) => ev.active) ?? nextExtras[0];

      return {
        ...state,
        outcome: allDefeated ? "victory" : state.outcome,
        outcomeReason: allDefeated
          ? `Heu derrotat tots els vilans de ${state.villain.setName}!`
          : state.outcomeReason,
        villain: {
          ...state.villain,
          hp: activeEv ? activeEv.hp : state.villain.hp,
          maxHp: activeEv ? activeEv.maxHp : state.villain.maxHp,
          extraVillains: nextExtras,
        },
        log: pushLog(
          state.log,
          targetName,
          `${action.delta > 0 ? `+${action.delta}` : action.delta} PV (${targetEv?.hp ?? 0}/${
            targetEv?.maxHp ?? 0
          } PV).${allDefeated ? " 🏆 Tots els vilans derrotats!" : ""}`,
          allDefeated ? "phase" : "action"
        ),
        updatedAt: now,
      };
    }

    case "TOGGLE_EXTRA_VILLAIN_STATUS": {
      if (!state.villain?.extraVillains) return state;
      const targetEv = state.villain.extraVillains.find((ev) => ev.id === action.villainId);
      if (!targetEv) return state;
      const info = catalog.byCode.get(targetEv.code);
      const res = toggleStatusSmart(targetEv.status, action.status, {
        isStalwart: hasStalwartKeyword(info),
        isSteady: hasSteadyKeyword(info),
      });
      if (res.blockedByStalwart) return state;
      return {
        ...state,
        villain: {
          ...state.villain,
          extraVillains: state.villain.extraVillains.map((ev) =>
            ev.id === action.villainId ? { ...ev, status: res.next } : ev
          ),
        },
        updatedAt: now,
      };
    }

    case "SET_ACTIVE_EXTRA_VILLAIN": {
      if (!state.villain?.extraVillains) return state;
      const idx = state.villain.extraVillains.findIndex((ev) => ev.id === action.villainId);
      if (idx < 0) return state;
      const nextExtras = state.villain.extraVillains.map((ev, i) => ({
        ...ev,
        active: i === idx,
      }));
      const chosen = nextExtras[idx];
      const cName = catalog.byCode.get(chosen.code)?.name ?? "Vilà";
      return {
        ...state,
        villain: {
          ...state.villain,
          currentStageIndex: idx,
          hp: chosen.hp,
          maxHp: chosen.maxHp,
          status: chosen.status,
          extraVillains: nextExtras,
        },
        log: pushLog(state.log, "Multi-Vilà", `Vilà actiu canviat a "${cName}".`, "phase"),
        updatedAt: now,
      };
    }

    case "UPDATE_CAMPAIGN": {
      const current: CampaignState = state.campaign ?? {
        enabled: true,
        campaignName: "Campanya personalitzada",
        scenarioNumber: 1,
        creditsOrReputation: 0,
        notes: "",
        selectedEvidenceCodes: [],
      };
      return {
        ...state,
        campaign: { ...current, ...action.patch },
        updatedAt: now,
      };
    }

    case "TOGGLE_EPIC_AREAS": {
      const nextEnabled = !state.epicAreasEnabled;
      const areaLetters = ["Àrea A", "Àrea B", "Àrea C", "Àrea D"];
      const players = state.players.map((p, idx) => ({
        ...p,
        areaLabel: nextEnabled ? areaLetters[idx % areaLetters.length] : undefined,
      }));
      return {
        ...state,
        epicAreasEnabled: nextEnabled,
        players,
        log: pushLog(
          state.log,
          "Mode Èpic",
          nextEnabled
            ? "Jugadors dividits en àrees separades (Àrea A / B / C / D)."
            : "Tots els jugadors reunits de nou a la mateixa àrea.",
          "phase"
        ),
        updatedAt: now,
      };
    }

    case "SET_PLAYER_AREA": {
      return {
        ...state,
        players: state.players.map((p) =>
          p.id === action.playerId ? { ...p, areaLabel: action.areaLabel } : p
        ),
        updatedAt: now,
      };
    }

    case "USE_RESOURCE_ABILITY": {
      const player = state.players.find((p) => p.id === action.playerId);
      if (!player) return state;

      let cardInfo: CardData | undefined;
      let playCardInst: CardInstance | undefined;

      if (action.source === "identity") {
        cardInfo = catalog.byCode.get(getActiveIdentityCode(player));
      } else {
        playCardInst = player.playArea.find((c) => c.uid === action.cardUid);
        if (!playCardInst) return state;
        cardInfo = catalog.byCode.get(playCardInst.code);
      }
      if (!cardInfo) return state;

      const ability = getCardResourceAbility(cardInfo);
      if (!ability) return state;

      // Form validation
      if (ability.formOnly === "hero" && player.isAlterEgo) {
        return {
          ...state,
          log: pushLog(
            state.log,
            player.name,
            `⚠️ "${cardInfo.name}" només pot generar recurs en forma d'Heroi!`,
            "system"
          ),
          updatedAt: now,
        };
      }
      if (ability.formOnly === "alter_ego" && !player.isAlterEgo) {
        return {
          ...state,
          log: pushLog(
            state.log,
            player.name,
            `⚠️ "${cardInfo.name}" només pot generar recurs en forma d'Alter-Ego!`,
            "system"
          ),
          updatedAt: now,
        };
      }

      // Limit / Exhaust / Uses checks
      if (action.source === "identity") {
        if (ability.oncePerRound && player.identityAbilityUsedThisRound) {
          return {
            ...state,
            log: pushLog(
              state.log,
              player.name,
              `⚠️ Ja has usat l'habilitat de recurs de ${cardInfo.name} aquesta ronda.`,
              "system"
            ),
            updatedAt: now,
          };
        }
        if (ability.requiresExhaust && player.identityExhausted) {
          return {
            ...state,
            log: pushLog(state.log, player.name, `⚠️ ${cardInfo.name} ja està esgotat!`, "system"),
            updatedAt: now,
          };
        }
        if (ability.consumesIdentityCounter && (player.identityCounters ?? 0) <= 0) {
          return {
            ...state,
            log: pushLog(state.log, player.name, `⚠️ ${cardInfo.name} no té comptadors disponibles.`, "system"),
            updatedAt: now,
          };
        }
      } else if (playCardInst) {
        if (ability.requiresExhaust && playCardInst.exhausted) {
          return {
            ...state,
            log: pushLog(state.log, player.name, `⚠️ "${cardInfo.name}" ja està esgotada!`, "system"),
            updatedAt: now,
          };
        }
        if (ability.consumesUse && playCardInst.counters <= 0) {
          return {
            ...state,
            log: pushLog(state.log, player.name, `⚠️ "${cardInfo.name}" no té usos restants.`, "system"),
            updatedAt: now,
          };
        }
      }

      // Compute resources to add to pool (including Pepper Potts top discard & Storm's Crown weather deck!)
      const addedPool = emptyResourcePool();
      let genDesc = "";
      const iconMap: Record<keyof ResourcePool, string> = {
        energy: "⚡",
        physical: "✊",
        mental: "🧠",
        wild: "✨",
      };

      if (ability.specialMode === "top_discard") {
        const topDiscard = player.discard[0];
        const topInfo = topDiscard ? catalog.byCode.get(topDiscard.code) : undefined;
        const r = getCardResources(topInfo);
        if (!topInfo || r.total === 0) {
          return {
            ...state,
            log: pushLog(
              state.log,
              player.name,
              `⚠️ "${cardInfo.name}": la carta superior del descart no té recursos impresos.`,
              "system"
            ),
            updatedAt: now,
          };
        }
        addedPool.energy += r.energy;
        addedPool.physical += r.physical;
        addedPool.mental += r.mental;
        addedPool.wild += r.wild;
        genDesc = `${"⚡".repeat(r.energy)}${"✊".repeat(r.physical)}${"🧠".repeat(r.mental)}${"✨".repeat(r.wild)} (de "${topInfo.name}")`;
      } else if (ability.specialMode === "weather_deck") {
        const activeW = player.specialDeck?.activeCard;
        const wInfo = activeW ? catalog.byCode.get(activeW.code) : undefined;
        const r = getCardResources(wInfo);
        if (r.total > 0) {
          addedPool.energy += r.energy;
          addedPool.physical += r.physical;
          addedPool.mental += r.mental;
          addedPool.wild += r.wild;
          genDesc = `${"⚡".repeat(r.energy)}${"✊".repeat(r.physical)}${"🧠".repeat(r.mental)}${"✨".repeat(r.wild)} (Clima)`;
        } else {
          addedPool.wild += 1;
          genDesc = "✨";
        }
      } else {
        addedPool[ability.resource] += ability.amount;
        genDesc = iconMap[ability.resource].repeat(ability.amount);
      }

      const recipient =
        ability.canTargetAnyPlayer && action.targetPlayerId
          ? state.players.find((p) => p.id === action.targetPlayerId) ?? player
          : player;

      let discardedEmptyNote = "";
      const players = state.players.map((p) => {
        let nextP = p;

        // 1. Owner pays exhaust / uses / self-damage / discard
        if (p.id === player.id) {
          const nextHp =
            ability.selfDamage > 0 ? Math.max(0, p.hp - ability.selfDamage) : p.hp;

          if (action.source === "identity") {
            nextP = {
              ...nextP,
              hp: nextHp,
              identityExhausted: ability.requiresExhaust ? true : p.identityExhausted,
              identityAbilityUsedThisRound: ability.oncePerRound
                ? true
                : p.identityAbilityUsedThisRound,
              identityCounters: ability.consumesIdentityCounter
                ? Math.max(0, (p.identityCounters ?? 0) - 1)
                : p.identityCounters,
            };
          } else if (playCardInst) {
            let nextPlayArea = p.playArea;
            let nextDiscard = p.discard;
            if (ability.discardsSelf) {
              nextPlayArea = p.playArea.filter((c) => c.uid !== playCardInst!.uid);
              nextDiscard = [{ ...playCardInst, exhausted: false }, ...p.discard];
              discardedEmptyNote = " (descartada)";
            } else {
              const nextCounters = ability.consumesUse
                ? Math.max(0, playCardInst.counters - 1)
                : playCardInst.counters;
              if (ability.consumesUse && nextCounters === 0 && !isPermanentCard(cardInfo)) {
                nextPlayArea = p.playArea.filter((c) => c.uid !== playCardInst!.uid);
                nextDiscard = [
                  { ...playCardInst, exhausted: false, counters: 0 },
                  ...p.discard,
                ];
                discardedEmptyNote = " (últim ús → descartada)";
              } else {
                nextPlayArea = p.playArea.map((c) =>
                  c.uid === playCardInst!.uid
                    ? {
                        ...c,
                        exhausted: ability.requiresExhaust ? true : c.exhausted,
                        counters: nextCounters,
                      }
                    : c
                );
              }
            }
            nextP = {
              ...nextP,
              hp: nextHp,
              playArea: nextPlayArea,
              discard: nextDiscard,
            };
          }
        }

        // 2. Recipient receives generated resources into their pool
        if (p.id === recipient.id) {
          const curPool = nextP.resourcePool ?? emptyResourcePool();
          nextP = {
            ...nextP,
            resourcePool: {
              energy: curPool.energy + addedPool.energy,
              physical: curPool.physical + addedPool.physical,
              mental: curPool.mental + addedPool.mental,
              wild: curPool.wild + addedPool.wild,
            },
          };
        }

        return nextP;
      });

      const recipientNote =
        recipient.id !== player.id ? ` per a ${recipient.name}` : " a la reserva";

      const nextState: GameState = {
        ...state,
        players,
        log: pushLog(
          state.log,
          player.name,
          `usa "${cardInfo.name}" → genera ${genDesc}${recipientNote}${
            ability.selfDamage > 0 ? ` (-${ability.selfDamage} PV)` : ""
          }${ability.restrictionHint ? ` [${ability.restrictionHint}]` : ""}${discardedEmptyNote}.`
        ),
        updatedAt: now,
      };
      return evaluateGameOutcome(nextState, catalog);
    }

    case "USE_COST_REDUCTION": {
      const player = state.players.find((p) => p.id === action.playerId);
      if (!player) return state;

      let cardInfo: CardData | undefined;
      let playCardInst: CardInstance | undefined;

      if (action.source === "identity") {
        cardInfo = catalog.byCode.get(getActiveIdentityCode(player));
      } else {
        playCardInst = player.playArea.find((c) => c.uid === action.cardUid);
        if (!playCardInst) return state;
        cardInfo = catalog.byCode.get(playCardInst.code);
      }
      if (!cardInfo) return state;

      const ability = getCardCostReductionAbility(cardInfo);
      if (!ability) return state;

      if (ability.formOnly === "hero" && player.isAlterEgo) {
        return {
          ...state,
          log: pushLog(
            state.log,
            player.name,
            `⚠️ "${cardInfo.name}" requereix forma d'Heroi.`,
            "system"
          ),
          updatedAt: now,
        };
      }
      if (ability.formOnly === "alter_ego" && !player.isAlterEgo) {
        return {
          ...state,
          log: pushLog(
            state.log,
            player.name,
            `⚠️ "${cardInfo.name}" requereix forma d'Alter-Ego.`,
            "system"
          ),
          updatedAt: now,
        };
      }

      if (action.source === "identity") {
        if (ability.oncePerRound && player.identityAbilityUsedThisRound) {
          return {
            ...state,
            log: pushLog(
              state.log,
              player.name,
              `⚠️ Ja has usat la reducció de cost de ${cardInfo.name} aquesta ronda.`,
              "system"
            ),
            updatedAt: now,
          };
        }
        if (ability.requiresExhaust && player.identityExhausted) {
          return {
            ...state,
            log: pushLog(state.log, player.name, `⚠️ ${cardInfo.name} ja està esgotat!`, "system"),
            updatedAt: now,
          };
        }
      } else if (playCardInst && ability.requiresExhaust && playCardInst.exhausted) {
        return {
          ...state,
          log: pushLog(state.log, player.name, `⚠️ "${cardInfo.name}" ja està esgotada!`, "system"),
          updatedAt: now,
        };
      }

      const recipient =
        ability.canTargetAnyPlayer && action.targetPlayerId
          ? state.players.find((p) => p.id === action.targetPlayerId) ?? player
          : player;

      let nextVillainForCost = state.villain;
      let dealtEncCard: CardInstance | null = null;
      if (ability.dealsEncounterCard && nextVillainForCost) {
        const encRes = drawTopEncounterCard(nextVillainForCost, state.log);
        nextVillainForCost = encRes.villain;
        dealtEncCard = encRes.card;
      }

      const players = state.players.map((p) => {
        let nextP = p;

        // 1. Owner pays exhaust / discard / once-per-round / facedown encounter card (Star-Lord)
        if (p.id === player.id) {
          if (action.source === "identity") {
            nextP = {
              ...nextP,
              identityExhausted: ability.requiresExhaust ? true : p.identityExhausted,
              identityAbilityUsedThisRound: ability.oncePerRound
                ? true
                : p.identityAbilityUsedThisRound,
              dealtEncounter: dealtEncCard
                ? [...p.dealtEncounter, { ...dealtEncCard, faceDown: true }]
                : p.dealtEncounter,
            };
          } else if (playCardInst) {
            let nextPlayArea = p.playArea;
            let nextDiscard = p.discard;
            if (ability.discardsSelf) {
              nextPlayArea = p.playArea.filter((c) => c.uid !== playCardInst!.uid);
              nextDiscard = [{ ...playCardInst, exhausted: false }, ...p.discard];
            } else if (ability.requiresExhaust) {
              nextPlayArea = p.playArea.map((c) =>
                c.uid === playCardInst!.uid ? { ...c, exhausted: true } : c
              );
            }
            nextP = {
              ...nextP,
              playArea: nextPlayArea,
              discard: nextDiscard,
            };
          }
        }

        // 2. Recipient receives cost reduction
        if (p.id === recipient.id) {
          nextP = {
            ...nextP,
            nextCardCostDiscount: (nextP.nextCardCostDiscount ?? 0) + ability.amount,
          };
        }

        return nextP;
      });

      const costText = ability.reducesToZero ? "cost 0" : `-${ability.amount} cost`;
      const recipientText =
        recipient.id !== player.id
          ? `dona ${costText} a la següent carta de ${recipient.name}`
          : `${costText} a la següent carta`;

      return {
        ...state,
        players,
        villain: nextVillainForCost,
        log: pushLog(
          state.log,
          player.name,
          `usa "${cardInfo.name}" → ${recipientText} (${ability.hint ?? "descompte actiu"})!`
        ),
        updatedAt: now,
      };
    }

    case "USE_DRAW_ABILITY": {
      const player = state.players.find((p) => p.id === action.playerId);
      if (!player) return state;

      let cardInfo: CardData | undefined;
      let playCardInst: CardInstance | undefined;
      if (action.source === "identity") {
        cardInfo = catalog.byCode.get(getActiveIdentityCode(player));
      } else {
        playCardInst = player.playArea.find((c) => c.uid === action.cardUid);
        if (!playCardInst) return state;
        cardInfo = catalog.byCode.get(playCardInst.code);
      }
      if (!cardInfo) return state;

      const ability = getCardDrawAbility(cardInfo);
      if (!ability) return state;

      if (ability.formOnly === "hero" && player.isAlterEgo) {
        return {
          ...state,
          log: pushLog(state.log, player.name, `⚠️ "${cardInfo.name}" requereix forma d'Heroi.`, "system"),
          updatedAt: now,
        };
      }
      if (ability.formOnly === "alter_ego" && !player.isAlterEgo) {
        return {
          ...state,
          log: pushLog(state.log, player.name, `⚠️ "${cardInfo.name}" requereix forma d'Alter-Ego.`, "system"),
          updatedAt: now,
        };
      }
      if (action.source === "identity") {
        if (ability.oncePerRound && player.identityAbilityUsedThisRound) {
          return {
            ...state,
            log: pushLog(state.log, player.name, `⚠️ Ja has usat l'habilitat de ${cardInfo.name} aquesta ronda.`, "system"),
            updatedAt: now,
          };
        }
        if (ability.requiresExhaust && player.identityExhausted) return state;
      } else if (playCardInst && ability.requiresExhaust && playCardInst.exhausted) {
        return state;
      }

      const recipient =
        ability.canTargetAnyPlayer && action.targetPlayerId
          ? state.players.find((p) => p.id === action.targetPlayerId) ?? player
          : player;

      // 1. Owner pays exhaust / once-per-round
      let workingPlayers = state.players.map((p) => {
        if (p.id !== player.id) return p;
        if (action.source === "identity") {
          return {
            ...p,
            identityExhausted: ability.requiresExhaust ? true : p.identityExhausted,
            identityAbilityUsedThisRound: ability.oncePerRound ? true : p.identityAbilityUsedThisRound,
          };
        }
        return {
          ...p,
          playArea: p.playArea.map((c) =>
            c.uid === playCardInst?.uid && ability.requiresExhaust ? { ...c, exhausted: true } : c
          ),
        };
      });

      // 2. Recipient draws card(s) (and optional self-heal like Steve's Apartment!)
      const recNow = workingPlayers.find((p) => p.id === recipient.id)!;
      const drawn = drawFromPlayerDeck(recNow, ability.amount, state.log, state.villain);
      const finalRec = ability.healSelf
        ? { ...drawn.player, hp: Math.min(drawn.player.maxHp, drawn.player.hp + ability.healSelf) }
        : drawn.player;
      workingPlayers = workingPlayers.map((p) => (p.id === recipient.id ? finalRec : p));

      return {
        ...state,
        players: workingPlayers,
        villain: drawn.villain,
        log: pushLog(
          drawn.log,
          player.name,
          `usa "${cardInfo.name}" → ${
            recipient.id !== player.id ? `${recipient.name} roba` : "roba"
          } ${ability.amount} ${ability.amount === 1 ? "carta" : "cartes"}${
            ability.healSelf ? ` i cura +${ability.healSelf} PV` : ""
          }!`
        ),
        updatedAt: now,
      };
    }

    case "USE_HEAL_ABILITY": {
      const player = state.players.find((p) => p.id === action.playerId);
      const cardInst = player?.playArea.find((c) => c.uid === action.cardUid);
      if (!player || !cardInst) return state;
      const cardInfo = catalog.byCode.get(cardInst.code);
      const ability = getCardHealAbility(cardInfo);
      if (!cardInfo || !ability) return state;

      if (ability.formOnly === "hero" && player.isAlterEgo) return state;
      if (ability.formOnly === "alter_ego" && !player.isAlterEgo) return state;
      if (ability.requiresExhaust && cardInst.exhausted) return state;
      if (ability.consumesUse && cardInst.counters <= 0) return state;

      let discardedNote = "";
      let healLogMsg = "";

      const players = state.players.map((p) => {
        let nextP = p;

        // 1. Owner pays exhaust / counter
        if (p.id === player.id) {
          const nextCounters = ability.consumesUse
            ? Math.max(0, cardInst.counters - 1)
            : cardInst.counters;
          if (ability.consumesUse && nextCounters === 0 && !isPermanentCard(cardInfo)) {
            nextP = {
              ...nextP,
              playArea: nextP.playArea.filter((c) => c.uid !== cardInst.uid),
              discard: [{ ...cardInst, exhausted: false, counters: 0 }, ...nextP.discard],
            };
            discardedNote = " (últim ús → descartada)";
          } else {
            nextP = {
              ...nextP,
              playArea: nextP.playArea.map((c) =>
                c.uid === cardInst.uid
                  ? {
                      ...c,
                      exhausted: ability.requiresExhaust ? true : c.exhausted,
                      counters: nextCounters,
                    }
                  : c
              ),
            };
          }
        }

        // 2. Target receives heal
        if (p.id === action.targetPlayerId) {
          if (action.targetKind === "player") {
            const nextHp = Math.min(nextP.maxHp, nextP.hp + ability.amount);
            nextP = { ...nextP, hp: nextHp };
            healLogMsg = `💚 cura +${ability.amount} PV a ${nextP.name} (${nextHp}/${nextP.maxHp} PV)`;
          } else if (action.targetAllyUid) {
            const allyInst = nextP.playArea.find((c) => c.uid === action.targetAllyUid);
            if (allyInst) {
              const aInfo = catalog.byCode.get(allyInst.code);
              const nextDmg = Math.max(0, allyInst.damage - ability.amount);
              nextP = {
                ...nextP,
                playArea: nextP.playArea.map((c) =>
                  c.uid === allyInst.uid ? { ...c, damage: nextDmg } : c
                ),
              };
              healLogMsg = `💚 cura ${ability.amount} de dany a l'aliat "${aInfo?.name ?? allyInst.code}" (dany restant: ${nextDmg})`;
            }
          }
        }

        return nextP;
      });

      return {
        ...state,
        players,
        log: pushLog(
          state.log,
          player.name,
          `usa "${cardInfo.name}" → ${healLogMsg || `cura ${ability.amount}`}${discardedNote}.`
        ),
        updatedAt: now,
      };
    }

    case "USE_PLAYER_AOE_ABILITY": {
      const player = state.players.find((p) => p.id === action.playerId);
      const cardInst = player?.playArea.find((c) => c.uid === action.cardUid);
      if (!player || !cardInst || !state.villain) return state;
      const cardInfo = catalog.byCode.get(cardInst.code);
      const aoe = getPlayerAoeDamageInfo(cardInfo);
      if (!cardInfo || !aoe) return state;

      if (aoe.formOnly === "hero" && player.isAlterEgo) return state;
      if (aoe.formOnly === "alter_ego" && !player.isAlterEgo) return state;
      if (aoe.requiresExhaust && cardInst.exhausted) return state;
      if (aoe.consumesUse && cardInst.counters <= 0) return state;

      const nextPlayers = state.players.map((p) => {
        if (p.id !== player.id) return p;
        const nextCounters = aoe.consumesUse ? Math.max(0, cardInst.counters - 1) : cardInst.counters;
        if (aoe.consumesUse && nextCounters === 0 && !isPermanentCard(cardInfo)) {
          return {
            ...p,
            playArea: p.playArea.filter((c) => c.uid !== cardInst.uid),
            discard: [{ ...cardInst, exhausted: false, counters: 0 }, ...p.discard],
          };
        }
        return {
          ...p,
          playArea: p.playArea.map((c) =>
            c.uid === cardInst.uid
              ? { ...c, exhausted: aoe.requiresExhaust ? true : c.exhausted, counters: nextCounters }
              : c
          ),
        };
      });

      return applyGameAction(
        {
          ...state,
          players: nextPlayers,
          pendingFriendlyTarget: {
            id: uid("ft"),
            actorPlayerId: player.id,
            cardCode: cardInfo.code,
            cardName: cardInfo.name,
            kind: "player_aoe",
            amount: aoe.amount,
            ranged: aoe.ranged,
            discardToughFirst: aoe.discardToughFirst,
          },
          updatedAt: now,
        },
        {
          type: "RESOLVE_FRIENDLY_TARGET",
          targetKind: "player",
          targetPlayerId: action.targetPlayerId,
        },
        catalog,
        allCards
      );
    }

    case "USE_READY_ABILITY": {
      const player = state.players.find((p) => p.id === action.playerId);
      const cardInst = player?.playArea.find((c) => c.uid === action.cardUid);
      if (!player || !cardInst) return state;
      const cardInfo = catalog.byCode.get(cardInst.code);
      const ability = getCardReadyHeroAbility(cardInfo);
      if (!cardInfo || !ability) return state;

      if (ability.formOnly === "hero" && player.isAlterEgo) return state;
      if (ability.requiresExhaust && cardInst.exhausted) return state;

      const idName = catalog.byCode.get(getActiveIdentityCode(player))?.name ?? player.name;
      const players = state.players.map((p) => {
        if (p.id !== player.id) return p;
        let nextPlay = p.playArea;
        let nextDiscard = p.discard;
        if (ability.discardsSelf) {
          nextPlay = p.playArea.filter((c) => c.uid !== cardInst.uid);
          nextDiscard = [{ ...cardInst, exhausted: false }, ...p.discard];
        } else if (ability.requiresExhaust) {
          nextPlay = p.playArea.map((c) =>
            c.uid === cardInst.uid ? { ...c, exhausted: true } : c
          );
        }
        // Friction Resistance auto-readies whenever hero readies!
        nextPlay = nextPlay.map((c) =>
          c.exhausted &&
          (catalog.byCode.get(c.code)?.real_name || "").toLowerCase() === "friction resistance"
            ? { ...c, exhausted: false }
            : c
        );
        const nextHp = Math.min(
          p.maxHp,
          Math.max(0, p.hp - ability.selfDamage + ability.healSelf)
        );
        return {
          ...p,
          identityExhausted: false,
          hp: nextHp,
          playArea: nextPlay,
          discard: nextDiscard,
        };
      });

      const nextState: GameState = {
        ...state,
        players,
        log: pushLog(
          state.log,
          player.name,
          `usa "${cardInfo.name}" → ⚡ prepara ${idName}${
            ability.healSelf > 0 ? ` (+${ability.healSelf} PV)` : ""
          }${ability.selfDamage > 0 ? ` (-${ability.selfDamage} PV)` : ""}${
            ability.discardsSelf ? " (descartada)" : ""
          }!`
        ),
        updatedAt: now,
      };
      return evaluateGameOutcome(nextState, catalog);
    }

    case "CANCEL_FRIENDLY_TARGET": {
      return { ...state, pendingFriendlyTarget: null, updatedAt: now };
    }

    case "RESOLVE_FRIENDLY_TARGET": {
      const ft = state.pendingFriendlyTarget;
      if (!ft) return state;
      const baseState: GameState = { ...state, pendingFriendlyTarget: null, updatedAt: now };

      if (ft.kind === "heal") {
        const targetP = baseState.players.find((p) => p.id === action.targetPlayerId);
        if (!targetP) return baseState;
        if (action.targetKind === "player") {
          const nextHp = Math.min(targetP.maxHp, targetP.hp + ft.amount);
          return {
            ...baseState,
            players: baseState.players.map((p) =>
              p.id === targetP.id ? { ...p, hp: nextHp } : p
            ),
            log: pushLog(
              baseState.log,
              ft.cardName,
              `💚 cura +${ft.amount} PV a ${targetP.name} (${nextHp}/${targetP.maxHp} PV).`
            ),
          };
        }
        if (action.targetAllyUid) {
          const ally = targetP.playArea.find((c) => c.uid === action.targetAllyUid);
          if (!ally) return baseState;
          const aInfo = catalog.byCode.get(ally.code);
          const nextDmg = Math.max(0, ally.damage - ft.amount);
          return {
            ...baseState,
            players: baseState.players.map((p) =>
              p.id === targetP.id
                ? {
                    ...p,
                    playArea: p.playArea.map((c) =>
                      c.uid === ally.uid ? { ...c, damage: nextDmg } : c
                    ),
                  }
                : p
            ),
            log: pushLog(
              baseState.log,
              ft.cardName,
              `💚 cura ${ft.amount} de dany a "${aInfo?.name ?? ally.code}" (dany restant: ${nextDmg}).`
            ),
          };
        }
        return baseState;
      }

      if (ft.kind === "player_aoe" && baseState.villain) {
        const chosenP = baseState.players.find((p) => p.id === action.targetPlayerId);
        if (!chosenP) return baseState;
        const actor = baseState.players.find((p) => p.id === ft.actorPlayerId);
        const label = `${actor?.name ?? "Jugador"} (${ft.cardName})`;
        const minionUids = chosenP.engagedMinions.map((m) => m.uid);

        let nextState = baseState;
        // Hit the Villain
        nextState = dealDamageToTarget(
          nextState,
          { kind: "villain" },
          ft.amount,
          label,
          catalog,
          { piercing: ft.discardToughFirst, ranged: ft.ranged }
        );
        // Hit each minion engaged with chosen player
        for (const mUid of minionUids) {
          nextState = dealDamageToTarget(
            nextState,
            { kind: "minion", ownerPlayerId: chosenP.id, cardUid: mUid },
            ft.amount,
            label,
            catalog,
            { piercing: ft.discardToughFirst, ranged: ft.ranged }
          );
        }
        return nextState;
      }

      return baseState;
    }

    case "USE_IDENTITY_ABILITY": {
      return triggerIdentityActiveAbility(
        state,
        action.playerId,
        action.abilityId,
        catalog,
        allCards
      );
    }

    case "USE_ALLY_ACTIVE_ACTION": {
      const nextSt = triggerAllyActiveAction(
        state,
        action.playerId,
        action.cardUid,
        action.actionId,
        catalog
      );
      return { ...evaluateGameOutcome(nextSt, catalog), updatedAt: now };
    }

    case "USE_SUPPORT_ACTION": {
      const nextSt = triggerSupportActiveAction(
        state,
        action.playerId,
        action.cardUid,
        action.actionId,
        catalog
      );
      return { ...evaluateGameOutcome(nextSt, catalog), updatedAt: now };
    }

    case "RESOLVE_IDENTITY_MODAL": {
      if (isVillainModalKey(state.pendingIdentityModal?.effectKey)) {
        return evaluateGameOutcome(
          resolveVillainModal(
            state,
            { selectedUids: action.selectedUids, optionId: action.optionId },
            catalog
          ),
          catalog
        );
      }
      if (isPlayerCardModalKey(state.pendingIdentityModal?.effectKey)) {
        return evaluateGameOutcome(
          resolvePlayerCardModal(
            state,
            { selectedUids: action.selectedUids, optionId: action.optionId },
            catalog
          ),
          catalog
        );
      }
      return resolveIdentityModal(
        state,
        { selectedUids: action.selectedUids, optionId: action.optionId },
        catalog,
        allCards
      );
    }

    case "CANCEL_IDENTITY_MODAL": {
      const [nextQueued, ...restQueued] = state.queuedIdentityModals ?? [];
      return {
        ...state,
        pendingIdentityModal: nextQueued ?? null,
        queuedIdentityModals: restQueued.length > 0 ? restQueued : undefined,
        updatedAt: now,
      };
    }

    case "ADJUST_IDENTITY_COUNTER": {
      const players = state.players.map((p) =>
        p.id === action.playerId
          ? { ...p, identityCounters: Math.max(0, (p.identityCounters ?? 0) + action.delta) }
          : p
      );
      return { ...state, players, updatedAt: now };
    }

    case "USE_CHAOS_CONTROL": {
      // Scarlet Witch Hero (15001a): Replace boost icons on a boost card with top of encounter deck (1/phase)
      if (!state.villain || !state.pendingActivation) return state;
      const player = state.players.find((p) => p.id === action.playerId);
      if (!player || player.isAlterEgo || player.identityPhaseFlags?.scarlet_chaos) return state;
      const oldBoost = state.villain.boostCards.find((b) => b.uid === action.boostCardUid);
      if (!oldBoost) return state;
      const drawn = drawTopEncounterCard(state.villain, state.log);
      if (!drawn.card) return state;
      const newBoost: CardInstance = { ...drawn.card, faceDown: false };
      const oldInfo = catalog.byCode.get(oldBoost.code);
      const newInfo = catalog.byCode.get(newBoost.code);
      return {
        ...state,
        players: state.players.map((p) =>
          p.id === player.id
            ? { ...p, identityPhaseFlags: { ...(p.identityPhaseFlags ?? {}), scarlet_chaos: true } }
            : p
        ),
        villain: {
          ...drawn.villain,
          boostCards: drawn.villain.boostCards.map((b) =>
            b.uid === oldBoost.uid ? newBoost : b
          ),
          encounterDiscard: [{ ...oldBoost, faceDown: false }, ...drawn.villain.encounterDiscard],
        },
        pendingActivation: {
          ...state.pendingActivation,
          boostCardUids: state.pendingActivation.boostCardUids.map((id) =>
            id === oldBoost.uid ? newBoost.uid : id
          ),
        },
        log: pushLog(
          drawn.log,
          player.name,
          `🔮 Control del Caos (Bruja Escarlata): substitueix l'impuls "${oldInfo?.name}" (${
            oldInfo?.boost ?? 0
          } ★) per "${newInfo?.name}" (${newInfo?.boost ?? 0} ★)!`
        ),
        updatedAt: now,
      };
    }

    case "PLAY_TOP_DECK_CARD": {
      // Magik Hero (45030a): Once per phase, add top card of deck to hand with -1 cost discount to play immediately!
      const player = state.players.find((p) => p.id === action.playerId);
      if (!player || player.isAlterEgo || player.deck.length === 0) return state;
      if (player.identityPhaseFlags?.magik_top_play) return state;
      const [top, ...rest] = player.deck;
      const ti = catalog.byCode.get(top.code);
      return {
        ...state,
        players: state.players.map((p) =>
          p.id === player.id
            ? {
                ...p,
                deck: rest,
                hand: [...p.hand, { ...top, faceDown: false }],
                nextCardCostDiscount: (p.nextCardCostDiscount ?? 0) + 1,
                identityPhaseFlags: { ...(p.identityPhaseFlags ?? {}), magik_top_play: true },
              }
            : p
        ),
        log: pushLog(
          state.log,
          player.name,
          `✨ Magik: prepara "${ti?.name ?? top.code}" des del top del maço amb -1 cost!`
        ),
        updatedAt: now,
      };
    }

    case "USE_UPGRADE_ACTION": {
      const nextSt = triggerUpgradeActiveAction(
        state,
        action.playerId,
        action.cardUid,
        action.actionId,
        catalog
      );
      // Zero Soroll: if pendingEventTarget was opened with only 1 legal enemy/scheme in solo, resolve immediately!
      const pt = nextSt.pendingEventTarget;
      if (pt && nextSt.villain) {
        if (pt.kind === "attack" && pt.targetScope === "enemy") {
          const anyMinions = nextSt.players.some((p) => p.engagedMinions.length > 0);
          if (!anyMinions) {
            return applyGameAction(
              nextSt,
              { type: "RESOLVE_EVENT_TARGET", attackTarget: { kind: "villain" } },
              catalog,
              allCards
            );
          }
        } else if (pt.kind === "thwart" && pt.targetScope === "scheme") {
          if (nextSt.villain.sideSchemes.length === 0) {
            return applyGameAction(
              nextSt,
              { type: "RESOLVE_EVENT_TARGET", thwartTarget: { kind: "mainScheme" } },
              catalog,
              allCards
            );
          }
        }
      }
      return evaluateGameOutcome(nextSt, catalog);
    }

    case "DISCARD_OBLIGATION": {
      const target = state.players.find((p) => p.id === action.playerId);
      const ob = target?.obligations.find((c) => c.uid === action.cardUid);
      if (!target || !ob) return state;
      const obInfo = catalog.byCode.get(ob.code);
      return {
        ...state,
        players: state.players.map((p) =>
          p.id === target.id
            ? { ...p, obligations: p.obligations.filter((c) => c.uid !== ob.uid) }
            : p
        ),
        villain:
          state.villain && !action.removeFromGame
            ? {
                ...state.villain,
                encounterDiscard: [{ ...ob, faceDown: false }, ...state.villain.encounterDiscard],
              }
            : state.villain,
        log: pushLog(
          state.log,
          target.name,
          action.removeFromGame
            ? `retira l'obligació "${obInfo?.name ?? ob.code}" de la partida.`
            : `descarta l'obligació "${obInfo?.name ?? ob.code}" al descart d'encontres.`
        ),
        updatedAt: now,
      };
    }

    case "SEND_CHAT": {
      const text = action.message.trim();
      if (!text) return state;
      return {
        ...state,
        log: pushLog(state.log, action.actor, text, "chat"),
        updatedAt: now,
      };
    }

    default:
      return state;
  }
}
