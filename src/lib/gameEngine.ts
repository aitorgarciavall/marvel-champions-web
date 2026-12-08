import type {
  CardData,
  CardInstance,
  GameLogEntry,
  GameState,
  LobbyPlayer,
  PlayerAspect,
  PlayerDeckChoice,
  PlayerState,
  ResourcePool,
  ScenarioConfig,
  StatusTokens,
  VillainState,
} from "@/types/marvel";
import {
  buildAutoDeckSlots,
  getCardResources,
  getEventFormRestriction,
  getResourceValueForTarget,
  hasCrisisIcon,
  hasGuardKeyword,
  hasOverkillKeyword,
  hasPiercingKeyword,
  hasToughnessKeyword,
  hasWhenDefeatedEffect,
  hasWhenRevealedEffect,
  isShadowOfThePastCard,
  type CardCatalogIndex,
} from "@/lib/cards";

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
  return { stunned: false, confused: false, tough: false };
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
  | "encounterDiscard";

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
  | { type: "VILLAIN_ACTIVATE"; targetPlayerId: string }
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
  const code = player.isAlterEgo ? player.alterEgoCode : player.heroCode;
  const card = catalog.byCode.get(code);
  return card?.hand_size ?? (player.isAlterEgo ? 6 : 5);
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

  // 1. Villain HP <= 0 -> auto-advance stage or Victory!
  if (villain.hp <= 0) {
    if (villain.currentStageIndex < villain.villainStages.length - 1) {
      const nextIdx = villain.currentStageIndex + 1;
      const nextCard = catalog.byCode.get(villain.villainStages[nextIdx]);
      const numPlayers = Math.max(1, next.players.length);
      const nextHp =
        (nextCard?.health ?? 18) * (nextCard?.health_per_hero !== false ? numPlayers : 1);
      next = {
        ...next,
        villain: {
          ...villain,
          currentStageIndex: nextIdx,
          hp: nextHp,
          maxHp: nextHp,
        },
        log: pushLog(
          next.log,
          villain.setName,
          `ha arribat a 0 PV! Avança automàticament a la Fase ${nextCard?.stage ?? nextIdx + 1} (${nextHp} PV).`,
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

  // 2. Main Scheme reached threshold -> Defeat if final stage, else alert!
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
      next = {
        ...next,
        log: pushLog(
          next.log,
          "Pla Principal",
          `⚠️ El Pla Principal ha arribat al límit (${v2.mainSchemeThreat}/${v2.mainSchemeThreshold})! Prem «Següent Pla →» per avançar-lo.`,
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

function dealDamageToVillain(
  state: GameState,
  amount: number,
  attackerLabel: string,
  catalog: CardCatalogIndex
): GameState {
  if (!state.villain || amount <= 0) return state;
  if (state.villain.status.tough) {
    return {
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
  }
  const nextHp = Math.max(0, state.villain.hp - amount);
  const nextState: GameState = {
    ...state,
    villain: { ...state.villain, hp: nextHp },
    log: pushLog(
      state.log,
      attackerLabel,
      `fa ${amount} de dany a ${state.villain.setName} (${nextHp}/${state.villain.maxHp} PV).`
    ),
  };
  return evaluateGameOutcome(nextState, catalog);
}

function dealDamageToTarget(
  state: GameState,
  target: AttackTarget,
  amount: number,
  attackerLabel: string,
  catalog: CardCatalogIndex
): GameState {
  if (target.kind === "villain") {
    return dealDamageToVillain(state, amount, attackerLabel, catalog);
  }
  if (!state.villain || amount <= 0) return state;

  const owner = state.players.find((p) => p.id === target.ownerPlayerId);
  const minion = owner?.engagedMinions.find((m) => m.uid === target.cardUid);
  if (!owner || !minion) return state;

  const info = catalog.byCode.get(minion.code);
  const mName = info?.name ?? minion.code;

  if (minion.status.tough) {
    return {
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
  }

  const maxHp = info?.health ?? 3;
  const nextDamage = minion.damage + amount;
  const defeated = nextDamage >= maxHp;

  if (defeated) {
    const cleaned: CardInstance = {
      ...minion,
      damage: 0,
      exhausted: false,
      status: emptyStatus(),
    };
    const reminder = hasWhenDefeatedEffect(info)
      ? " ⚠️ Recorda resoldre el seu efecte «Cuando se derrote»!"
      : "";
    return {
      ...state,
      players: state.players.map((p) =>
        p.id === owner.id
          ? {
              ...p,
              engagedMinions: p.engagedMinions.filter((m) => m.uid !== minion.uid),
            }
          : p
      ),
      villain: {
        ...state.villain,
        encounterDiscard: [cleaned, ...state.villain.encounterDiscard],
      },
      log: pushLog(
        state.log,
        attackerLabel,
        `fa ${amount} de dany a "${mName}" → Sequaç derrotat (al descart d'encontres)!${reminder}`
      ),
    };
  }

  const remHp = Math.max(0, maxHp - nextDamage);
  return {
    ...state,
    players: state.players.map((p) =>
      p.id === owner.id
        ? {
            ...p,
            engagedMinions: p.engagedMinions.map((m) =>
              m.uid === minion.uid ? { ...m, damage: nextDamage } : m
            ),
          }
        : p
    ),
    log: pushLog(
      state.log,
      attackerLabel,
      `fa ${amount} de dany al sequaç "${mName}" (li queden ${remHp}/${maxHp} PV).`
    ),
  };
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
    const reminder = hasWhenDefeatedEffect(info)
      ? " ⚠️ Recorda resoldre el seu efecte «Cuando se derrote»!"
      : "";

    return {
      ...state,
      players: isPlayerScheme
        ? state.players.map((p) =>
            p.id === scheme.ownerId ? { ...p, discard: [cleaned, ...p.discard] } : p
          )
        : state.players,
      villain: {
        ...state.villain,
        sideSchemes: state.villain.sideSchemes.filter((ss) => ss.uid !== scheme.uid),
        encounterDiscard: isPlayerScheme
          ? state.villain.encounterDiscard
          : [cleaned, ...state.villain.encounterDiscard],
      },
      log: pushLog(
        state.log,
        thwarterLabel,
        `retira ${amount} d'amenaça de "${sName}" → Pla secundari derrotat i descartat!${reminder}`
      ),
    };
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

  const shouldAlert =
    info?.type_code === "treachery" ||
    info?.type_code === "obligation" ||
    isShadowOfThePastCard(info) ||
    hasWhenRevealedEffect(info);

  const alertPayload = shouldAlert
    ? {
        id: uid("rev"),
        code: card.code,
        playerId,
        playerName: actorName,
        isShadowOfThePast: isShadowOfThePastCard(info),
      }
    : state.lastRevealedEncounter;

  if (info?.type_code === "minion") {
    const players = state.players.map((p) =>
      p.id === playerId
        ? { ...p, engagedMinions: [...p.engagedMinions, revealed] }
        : p
    );
    return {
      ...state,
      players,
      lastRevealedEncounter: alertPayload,
      log: pushLog(
        state.log,
        actorName,
        `revela el sequaç "${cardName}" (entra enfrontat a ${actorName}).`
      ),
    };
  }

  if (info?.type_code === "side_scheme") {
    const startThreat =
      calcThreat(info, numPlayers, "base_threat") || info.base_threat || 2;
    const schemeInst: CardInstance = { ...revealed, threat: startThreat };
    return {
      ...state,
      villain: {
        ...state.villain,
        sideSchemes: [...state.villain.sideSchemes, schemeInst],
      },
      lastRevealedEncounter: alertPayload,
      log: pushLog(
        state.log,
        actorName,
        `revela el pla secundari "${cardName}" amb ${startThreat} d'amenaça.`
      ),
    };
  }

  if (info?.type_code === "attachment") {
    return {
      ...state,
      villain: {
        ...state.villain,
        attachments: [...state.villain.attachments, revealed],
      },
      lastRevealedEncounter: alertPayload,
      log: pushLog(
        state.log,
        actorName,
        `revela l'accessori "${cardName}" vinculat al vilà.`
      ),
    };
  }

  if (info?.type_code === "environment") {
    return {
      ...state,
      villain: {
        ...state.villain,
        environments: [...state.villain.environments, revealed],
      },
      lastRevealedEncounter: alertPayload,
      log: pushLog(state.log, actorName, `revela l'entorn "${cardName}" en joc.`),
    };
  }

  return {
    ...state,
    villain: {
      ...state.villain,
      encounterDiscard: [revealed, ...state.villain.encounterDiscard],
    },
    lastRevealedEncounter: alertPayload,
    log: pushLog(
      state.log,
      actorName,
      `revela "${cardName}" (${info?.type_name ?? "Encontre"}) → resol l'efecte i va al descart d'encontres.`
    ),
  };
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

      let stageCards = villainOpt.stages;
      if (stageCards.length >= 3) {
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
          c.type_code !== "main_scheme" &&
          !/[ab]$/i.test(c.code)
      );
      addSetCards((c) => c.card_set_code === "standard" && c.pack_code === "core");
      if (state.scenario.difficulty === "expert") {
        addSetCards((c) => c.card_set_code === "expert" && c.pack_code === "core");
      }
      const modOpt = catalog.modulars.find((m) => m.setCode === state.scenario.modularSetCode);
      if (modOpt) {
        addSetCards((c) => c.card_set_code === modOpt.setCode && !/[ab]$/i.test(c.code));
      }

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
        for (const [code, qty] of Object.entries(slots)) {
          const cardInfo = catalog.byCode.get(code);
          if (!cardInfo) continue;
          if (cardInfo.type_code === "hero" || cardInfo.type_code === "alter_ego") continue;
          for (let i = 0; i < qty; i++) {
            deckCards.push(makeCardInstance(code, { ownerId: lp.id }));
          }
        }

        const shuffledDeck = shuffle(deckCards);
        const openingHandSize = alterEgoCard?.hand_size ?? 6;
        const hand = shuffledDeck.slice(0, openingHandSize);
        const deck = shuffledDeck.slice(openingHandSize);

        return {
          id: lp.id,
          name: lp.name,
          isHost: lp.isHost,
          connected: true,
          heroCode,
          alterEgoCode,
          isAlterEgo: true,
          flippedThisRound: false,
          identityExhausted: false,
          hp: maxHp,
          maxHp,
          status: emptyStatus(),
          resourcePool: emptyResourcePool(),
          deck,
          hand,
          discard: [],
          playArea: [],
          engagedMinions: [],
          dealtEncounter: [],
          obligations: [],
          deckName: lp.deckChoice.deckName,
          aspect: lp.deckChoice.aspect,
        };
      });

      const villain: VillainState = {
        setCode: villainOpt.setCode,
        setName: villainOpt.name,
        difficulty: state.scenario.difficulty,
        modularCode: modOpt?.setCode ?? "",
        modularName: modOpt?.name ?? "Cap",
        villainStages,
        currentStageIndex: 0,
        hp: villainMaxHp,
        maxHp: villainMaxHp,
        status: emptyStatus(),
        attachments: [],
        boostCards: [],
        mainSchemeStages,
        currentMainSchemeIndex: 0,
        mainSchemeFlipped: false,
        mainSchemeThreat: startThreat,
        mainSchemeThreshold: maxThreat,
        accelerationTokens: 0,
        sideSchemes: [],
        environments: [],
        encounterDeck: shuffle(encounterCards),
        encounterDiscard: [],
      };

      return {
        ...state,
        status: "playing",
        outcome: "ongoing",
        outcomeReason: undefined,
        round: 1,
        phase: "player",
        firstPlayerIndex: 0,
        players,
        villain,
        log: pushLog(
          state.log,
          "Partida",
          `Comença la partida contra ${villain.setName} (${villain.difficulty === "expert" ? "Expert" : "Estàndard"} + ${villain.modularName})! Ronda 1 — Fase dels Jugadors.`,
          "phase"
        ),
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
      const nextAlter = !target.isAlterEgo;
      const nextCard = catalog.byCode.get(nextAlter ? target.alterEgoCode : target.heroCode);
      const players = state.players.map((p) =>
        p.id === action.playerId
          ? { ...p, isAlterEgo: nextAlter, flippedThisRound: true }
          : p
      );
      return {
        ...state,
        players,
        log: pushLog(
          state.log,
          target.name,
          `gira a ${nextAlter ? "Alter-Ego" : "Heroi"} (${nextCard?.name ?? ""}).`
        ),
        updatedAt: now,
      };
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
      const players = state.players.map((p) =>
        p.id === action.playerId
          ? { ...p, status: { ...p.status, [action.status]: !p.status[action.status] } }
          : p
      );
      const labels: Record<keyof StatusTokens, string> = {
        stunned: "Atordit",
        confused: "Confús",
        tough: "Dur",
      };
      return {
        ...state,
        players,
        log: target
          ? pushLog(
              state.log,
              target.name,
              `${!target.status[action.status] ? "guanya" : "perd"} l'estat ${labels[action.status]}.`
            )
          : state.log,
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
      }

      const uniquePayUids = Array.from(new Set(action.paymentCardUids)).filter(
        (u) => u !== action.cardUid
      );
      const paymentCards = uniquePayUids
        .map((u) => player.hand.find((c) => c.uid === u))
        .filter((c): c is CardInstance => Boolean(c));

      const effectiveCost = Math.max(0, (targetInfo.cost ?? 0) - (action.costDiscount ?? 0));
      const cardsPaymentTotal = paymentCards.reduce((sum, pc) => {
        const pInfo = catalog.byCode.get(pc.code);
        return sum + getResourceValueForTarget(pInfo, targetInfo).count;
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

      const spentSet = new Set([action.cardUid, ...paymentCards.map((c) => c.uid)]);
      const discardedPayments = paymentCards.map((c) => ({ ...c, exhausted: false }));
      const isEvent = targetInfo.type_code === "event";
      const isPlayerSideScheme = targetInfo.type_code === "player_side_scheme";

      let allyWarning = "";
      let uniqueWarning = "";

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

      const players = state.players.map((p) => {
        if (p.id !== action.playerId) return p;
        const hand = p.hand.filter((c) => !spentSet.has(c.uid));
        const nextPlayArea =
          !isEvent && !isPlayerSideScheme
            ? [...p.playArea, { ...targetCard, exhausted: false, damage: 0, counters: 0 }]
            : p.playArea;
        const nextDiscard = isEvent
          ? [{ ...targetCard, exhausted: false }, ...discardedPayments, ...p.discard]
          : [...discardedPayments, ...p.discard];

        if (targetInfo.type_code === "ally") {
          const allyCount = nextPlayArea.filter(
            (c) => catalog.byCode.get(c.code)?.type_code === "ally"
          ).length;
          if (allyCount > 3) {
            allyWarning = ` ⚠️ Límit d'aliats: tens ${allyCount}/3 aliats (descarta'n 1 llevat que tinguis una millora de límit).`;
          }
        }

        return {
          ...p,
          hand,
          playArea: nextPlayArea,
          discard: nextDiscard,
          resourcePool: emptyResourcePool(), // Unspent resources are lost after paying
        };
      });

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

      return {
        ...state,
        players,
        villain: nextVillain,
        log: pushLog(
          state.log,
          player.name,
          `${isEvent ? "juga l'esdeveniment" : "posa en joc"} "${targetInfo.name}" (${payDesc}).${allyWarning}${uniqueWarning}`
        ),
        updatedAt: now,
      };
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
      const idCard = catalog.byCode.get(
        player.isAlterEgo ? player.alterEgoCode : player.heroCode
      );
      if (!idCard) return state;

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
        const rec = idCard.recover ?? 3;
        const nextHp = Math.min(player.maxHp, player.hp + rec);
        const players = state.players.map((p) =>
          p.id === player.id
            ? { ...p, identityExhausted: true, hp: nextHp }
            : p
        );
        return {
          ...state,
          players,
          log: pushLog(
            state.log,
            player.name,
            `esgota ${idCard.name} per Recuperar +${rec} PV (${nextHp}/${player.maxHp} PV).`
          ),
          updatedAt: now,
        };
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
        const players = state.players.map((p) =>
          p.id === player.id ? { ...p, identityExhausted: true } : p
        );
        return {
          ...state,
          players,
          log: pushLog(
            state.log,
            player.name,
            `esgota ${idCard.name} per Defensar (DEF ${idCard.defense ?? 0}).`
          ),
          updatedAt: now,
        };
      }

      if (action.kind === "attack") {
        // Exhaust hero; if Stunned, remove Stunned FIRST instead of attacking!
        if (player.status.stunned) {
          const players = state.players.map((p) =>
            p.id === player.id
              ? {
                  ...p,
                  identityExhausted: true,
                  status: { ...p.status, stunned: false },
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

        // Guard ONLY blocks attacking the Villain (you can still attack the Guard minion!)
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
                `⚠️ No pots atacar el vilà mentre "${gName}" (Guàrdia) estigui enfrontat a tu! Ataca primer el sequaç.`,
                "system"
              ),
              updatedAt: now,
            };
          }
        }

        const atk = idCard.attack ?? 2;
        const exhaustedState: GameState = {
          ...state,
          players: state.players.map((p) =>
            p.id === player.id ? { ...p, identityExhausted: true } : p
          ),
          updatedAt: now,
        };
        return dealDamageToTarget(
          exhaustedState,
          attackTarget,
          atk,
          `${player.name} (${idCard.name})`,
          catalog
        );
      }

      if (action.kind === "thwart") {
        // If Confused, remove Confused FIRST instead of thwarting!
        if (player.status.confused) {
          const players = state.players.map((p) =>
            p.id === player.id
              ? {
                  ...p,
                  identityExhausted: true,
                  status: { ...p.status, confused: false },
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

        // Crisis ONLY blocks thwarting the Main Scheme (you can thwart the Crisis side scheme!)
        if (thwartTarget.kind === "mainScheme") {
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
        }

        const thw = idCard.thwart ?? 1;
        const exhaustedState: GameState = {
          ...state,
          players: state.players.map((p) =>
            p.id === player.id ? { ...p, identityExhausted: true } : p
          ),
          updatedAt: now,
        };
        return removeThreatFromTarget(
          exhaustedState,
          thwartTarget,
          thw,
          `${player.name} (${idCard.name})`,
          catalog
        );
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

        const atk = info.attack ?? 1;
        const conseq = info.attack_cost ?? 1;
        const nextDamage = ally.damage + conseq;
        const maxHp = info.health ?? 2;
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

        nextState = dealDamageToTarget(nextState, attackTarget, atk, info.name, catalog);
        if (defeated) {
          nextState = {
            ...nextState,
            log: pushLog(
              nextState.log,
              info.name,
              `rep ${conseq} de dany derivat i és derrotat (va al descart).`
            ),
          };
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

        if (thwartTarget.kind === "mainScheme") {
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
        }

        const thw = info.thwart ?? 1;
        const conseq = info.thwart_cost ?? 1;
        const nextDamage = ally.damage + conseq;
        const maxHp = info.health ?? 2;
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
        if (defeated) {
          nextState = {
            ...nextState,
            log: pushLog(
              nextState.log,
              info.name,
              `rep ${conseq} de dany derivat i és derrotat (va al descart).`
            ),
          };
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

      // Hero form -> Villain Attacks!
      if (!target.isAlterEgo) {
        if (state.villain.status.stunned) {
          return {
            ...state,
            villain: {
              ...state.villain,
              status: { ...state.villain.status, stunned: false },
            },
            log: pushLog(
              state.log,
              state.villain.setName,
              `intenta atacar ${target.name}, però està ATORDIT! Es descarta la fitxa i l'atac s'anul·la.`,
              "phase"
            ),
            updatedAt: now,
          };
        }
        const boost = drawTopEncounterCard(state.villain, state.log);
        const boostInst = boost.card ? { ...boost.card, faceDown: true } : null;
        const nextBoosts = boostInst
          ? [...boost.villain.boostCards, boostInst]
          : boost.villain.boostCards;
        const baseAtk = (vCard?.attack ?? 2) + attachAtkBonus;
        return {
          ...state,
          villain: { ...boost.villain, boostCards: nextBoosts },
          pendingActivation: {
            id: uid("act"),
            targetPlayerId: target.id,
            kind: "attack",
            baseValue: baseAtk,
            boostCardUids: boostInst ? [boostInst.uid] : [],
            defenseMode: "undefended",
            extraModifier: 0,
          },
          log: pushLog(
            boost.log,
            state.villain.setName,
            `inicia un ATAC contra ${target.name} (ATC base: ${baseAtk}) amb 1 carta d'Impuls! Tria defensa i resol l'atac.`,
            "phase"
          ),
          updatedAt: now,
        };
      }

      // Alter-Ego form -> Villain Schemes!
      if (state.villain.status.confused) {
        return {
          ...state,
          villain: {
            ...state.villain,
            status: { ...state.villain.status, confused: false },
          },
          log: pushLog(
            state.log,
            state.villain.setName,
            `intenta conspirar contra ${target.name}, però està CONFÚS! Es descarta la fitxa i la conspiració s'anul·la.`,
            "phase"
          ),
          updatedAt: now,
        };
      }
      const boost = drawTopEncounterCard(state.villain, state.log);
      const boostInst = boost.card ? { ...boost.card, faceDown: true } : null;
      const nextBoosts = boostInst
        ? [...boost.villain.boostCards, boostInst]
        : boost.villain.boostCards;
      const baseSch = (vCard?.scheme ?? 1) + attachSchBonus;
      return {
        ...state,
        villain: { ...boost.villain, boostCards: nextBoosts },
        pendingActivation: {
          id: uid("act"),
          targetPlayerId: target.id,
          kind: "scheme",
          baseValue: baseSch,
          boostCardUids: boostInst ? [boostInst.uid] : [],
          defenseMode: "undefended",
          extraModifier: 0,
        },
        log: pushLog(
          boost.log,
          state.villain.setName,
          `CONSPIRA contra ${target.name} en Alter-Ego (PLA base: ${baseSch}) amb 1 carta d'Impuls! Revela i aplica l'amenaça.`,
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

      if (action.revealBoosts) {
        nextVillain = {
          ...nextVillain,
          boostCards: nextVillain.boostCards.map((bc) =>
            boostUids.includes(bc.uid) ? { ...bc, faceDown: false } : bc
          ),
        };
      }

      return {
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
    }

    case "CANCEL_ACTIVATION": {
      return { ...state, pendingActivation: null, updatedAt: now };
    }

    case "RESOLVE_ACTIVATION": {
      if (!state.pendingActivation || !state.villain) return state;
      const act = state.pendingActivation;
      const targetPlayer = state.players.find((p) => p.id === act.targetPlayerId);
      if (!targetPlayer) return { ...state, pendingActivation: null, updatedAt: now };

      // Collect and reveal all boost cards of this activation
      const actBoostCards = state.villain.boostCards.filter((bc) =>
        act.boostCardUids.includes(bc.uid)
      );
      const boostSum = actBoostCards.reduce(
        (sum, bc) => sum + (catalog.byCode.get(bc.code)?.boost ?? 0),
        0
      );
      const totalPower = Math.max(0, act.baseValue + boostSum + act.extraModifier);

      const vCard = catalog.byCode.get(
        state.villain.villainStages[state.villain.currentStageIndex]
      );
      const hasOverkill =
        hasOverkillKeyword(vCard) ||
        state.villain.attachments.some((a) => hasOverkillKeyword(catalog.byCode.get(a.code)));
      const hasPiercing =
        hasPiercingKeyword(vCard) ||
        state.villain.attachments.some((a) => hasPiercingKeyword(catalog.byCode.get(a.code)));

      const discardedBoosts = actBoostCards.map((bc) => ({ ...bc, faceDown: false }));
      const remainingBoosts = state.villain.boostCards.filter(
        (bc) => !act.boostCardUids.includes(bc.uid)
      );
      const boostSummary =
        actBoostCards.length > 0
          ? ` (+${boostSum} ★ impuls)`
          : "";

      // SCHEME resolution
      if (act.kind === "scheme") {
        const nextThreat = state.villain.mainSchemeThreat + totalPower;
        const nextState: GameState = {
          ...state,
          pendingActivation: null,
          villain: {
            ...state.villain,
            mainSchemeThreat: nextThreat,
            boostCards: remainingBoosts,
            encounterDiscard: [...discardedBoosts, ...state.villain.encounterDiscard],
          },
          log: pushLog(
            state.log,
            state.villain.setName,
            `resol la conspiració: +${totalPower} amenaça${boostSummary} al Pla Principal (${nextThreat}/${state.villain.mainSchemeThreshold}).`,
            "phase"
          ),
          updatedAt: now,
        };
        return evaluateGameOutcome(nextState, catalog);
      }

      // ATTACK resolution
      let players = [...state.players];
      let logMsg = "";

      if (act.defenseMode === "ally" && act.defenderAllyUid) {
        const defPlayerId = act.defenderPlayerId ?? targetPlayer.id;
        const defPlayer = players.find((p) => p.id === defPlayerId);
        const ally = defPlayer?.playArea.find((c) => c.uid === act.defenderAllyUid);
        const allyInfo = ally ? catalog.byCode.get(ally.code) : undefined;

        if (defPlayer && ally && allyInfo) {
          const allyMaxHp = allyInfo.health ?? 2;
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
        const defCard = catalog.byCode.get(defPlayer.heroCode);
        const defStat = defCard?.defense ?? 2;
        const netDamage = Math.max(0, totalPower - defStat);

        if (netDamage > 0 && defPlayer.status.tough && !hasPiercing) {
          players = players.map((p) =>
            p.id === defPlayer.id
              ? { ...p, identityExhausted: true, status: { ...p.status, tough: false } }
              : p
          );
          logMsg = `ataca (${totalPower}${boostSummary} - ${defStat} DEF = ${netDamage}), però ${defPlayer.name} absorbeix el dany amb DUR!`;
        } else {
          const nextHp = Math.max(0, defPlayer.hp - netDamage);
          players = players.map((p) =>
            p.id === defPlayer.id
              ? {
                  ...p,
                  identityExhausted: true,
                  hp: nextHp,
                  status: hasPiercing ? { ...p.status, tough: false } : p.status,
                }
              : p
          );
          logMsg = `ataca (${totalPower}${boostSummary} - ${defStat} DEF = ${netDamage} dany) a ${defPlayer.name} (ara: ${nextHp}/${defPlayer.maxHp} PV).`;
        }
      } else {
        // Undefended attack on targetPlayer
        if (totalPower > 0 && targetPlayer.status.tough && !hasPiercing) {
          players = players.map((p) =>
            p.id === targetPlayer.id
              ? { ...p, status: { ...p.status, tough: false } }
              : p
          );
          logMsg = `ataca sense defensa (${totalPower}${boostSummary}), però ${targetPlayer.name} absorbeix el dany amb DUR!`;
        } else {
          const nextHp = Math.max(0, targetPlayer.hp - totalPower);
          players = players.map((p) =>
            p.id === targetPlayer.id
              ? {
                  ...p,
                  hp: nextHp,
                  status: hasPiercing ? { ...p.status, tough: false } : p.status,
                }
              : p
          );
          logMsg = `ataca sense defensa (${totalPower}${boostSummary}) a ${targetPlayer.name} (ara: ${nextHp}/${targetPlayer.maxHp} PV).`;
        }
      }

      const nextState: GameState = {
        ...state,
        pendingActivation: null,
        players,
        villain: {
          ...state.villain,
          boostCards: remainingBoosts,
          encounterDiscard: [...discardedBoosts, ...state.villain.encounterDiscard],
        },
        log: pushLog(state.log, state.villain.setName, logMsg, "phase"),
        updatedAt: now,
      };
      return evaluateGameOutcome(nextState, catalog);
    }

    case "ACTIVATE_MINION": {
      if (!state.villain) return state;
      const owner = state.players.find((p) => p.id === action.ownerPlayerId);
      const minion = owner?.engagedMinions.find((m) => m.uid === action.cardUid);
      if (!owner || !minion) return state;
      const info = catalog.byCode.get(minion.code);
      const mName = info?.name ?? minion.code;

      // Hero form -> Minion Attacks
      if (!owner.isAlterEgo) {
        if (minion.status.stunned) {
          const players = state.players.map((p) =>
            p.id === owner.id
              ? {
                  ...p,
                  engagedMinions: p.engagedMinions.map((m) =>
                    m.uid === minion.uid ? { ...m, status: { ...m.status, stunned: false } } : m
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
        const dmg = info?.attack ?? 1;
        if (dmg > 0 && owner.status.tough) {
          const players = state.players.map((p) =>
            p.id === owner.id ? { ...p, status: { ...p.status, tough: false } } : p
          );
          return {
            ...state,
            players,
            log: pushLog(state.log, mName, `ataca ${owner.name} (${dmg}), però DUR absorbeix el dany!`),
            updatedAt: now,
          };
        }
        const nextHp = Math.max(0, owner.hp - dmg);
        const nextState: GameState = {
          ...state,
          players: state.players.map((p) => (p.id === owner.id ? { ...p, hp: nextHp } : p)),
          log: pushLog(state.log, mName, `ataca ${owner.name} per ${dmg} de dany (${nextHp}/${owner.maxHp} PV).`),
          updatedAt: now,
        };
        return evaluateGameOutcome(nextState, catalog);
      }

      // Alter-Ego -> Minion Schemes
      if (minion.status.confused) {
        const players = state.players.map((p) =>
          p.id === owner.id
            ? {
                ...p,
                engagedMinions: p.engagedMinions.map((m) =>
                  m.uid === minion.uid ? { ...m, status: { ...m.status, confused: false } } : m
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
      const sch = info?.scheme ?? 1;
      const nextThreat = state.villain.mainSchemeThreat + sch;
      const nextState: GameState = {
        ...state,
        villain: { ...state.villain, mainSchemeThreat: nextThreat },
        log: pushLog(
          state.log,
          mName,
          `conspira contra ${owner.name}: +${sch} amenaça al Pla Principal (${nextThreat}/${state.villain.mainSchemeThreshold}).`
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

    case "DISMISS_REVEALED_ENCOUNTER": {
      return { ...state, lastRevealedEncounter: null, updatedAt: now };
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

      // Auto-defeat Minions when damage >= health!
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
        const withoutMinion = setZoneArray(state, "engagedMinions", remaining, action.playerId);
        return {
          ...withoutMinion,
          villain: {
            ...state.villain,
            encounterDiscard: [cleaned, ...state.villain.encounterDiscard],
          },
          log: pushLog(
            state.log,
            info.name,
            `ha arribat a ${nextVal}/${info.health} de dany → Sequaç derrotat (al descart d'encontres)!`
          ),
          updatedAt: now,
        };
      }

      // Auto-complete Side Scheme when threat reaches 0 (when decrementing)
      if (
        action.zone === "sideSchemes" &&
        action.stat === "threat" &&
        action.delta < 0 &&
        nextVal === 0 &&
        state.villain
      ) {
        const remaining = sourceArr.filter((c) => c.uid !== action.cardUid);
        const cleaned: CardInstance = { ...targetInst, threat: 0 };
        return {
          ...state,
          villain: {
            ...state.villain,
            sideSchemes: remaining,
            encounterDiscard: [cleaned, ...state.villain.encounterDiscard],
          },
          log: pushLog(
            state.log,
            info?.name ?? "Pla Secundari",
            "ha arribat a 0 d'amenaça → Pla secundari derrotat i descartat!"
          ),
          updatedAt: now,
        };
      }

      const items = sourceArr.map((c) =>
        c.uid === action.cardUid ? { ...c, [action.stat]: nextVal } : c
      );
      return { ...setZoneArray(state, action.zone, items, action.playerId), updatedAt: now };
    }

    case "TOGGLE_CARD_STATUS": {
      const items = getZoneArray(state, action.zone, action.playerId).map((c) =>
        c.uid === action.cardUid
          ? { ...c, status: { ...c.status, [action.status]: !c.status[action.status] } }
          : c
      );
      return { ...setZoneArray(state, action.zone, items, action.playerId), updatedAt: now };
    }

    case "MOVE_CARD": {
      const sourceArr = getZoneArray(state, action.fromZone, action.playerId);
      const found = sourceArr.find((c) => c.uid === action.cardUid);
      if (!found) return state;

      const without = sourceArr.filter((c) => c.uid !== action.cardUid);
      let nextState = setZoneArray(state, action.fromZone, without, action.playerId);

      const destPlayerId = action.targetPlayerId ?? action.playerId;
      const destArr = getZoneArray(nextState, action.toZone, destPlayerId);
      const moved: CardInstance = {
        ...found,
        faceDown: action.faceDown ?? false,
        exhausted:
          action.toZone === "discard" ||
          action.toZone === "encounterDiscard" ||
          action.toZone === "hand"
            ? false
            : found.exhausted,
        damage:
          action.toZone === "discard" ||
          action.toZone === "encounterDiscard" ||
          action.toZone === "hand"
            ? 0
            : found.damage,
        threat:
          action.toZone === "discard" || action.toZone === "encounterDiscard"
            ? 0
            : found.threat,
        status:
          action.toZone === "discard" || action.toZone === "encounterDiscard"
            ? emptyStatus()
            : found.status,
      };

      const isTopPile =
        action.toZone === "discard" ||
        action.toZone === "encounterDiscard" ||
        action.toZone === "deck";
      const nextDest = isTopPile ? [moved, ...destArr] : [...destArr, moved];
      nextState = setZoneArray(nextState, action.toZone, nextDest, destPlayerId);

      const cardInfo = catalog.byCode.get(found.code);
      const actor =
        state.players.find((p) => p.id === (action.playerId ?? destPlayerId))?.name ??
        "Tauler";
      return {
        ...nextState,
        log: pushLog(
          nextState.log,
          actor,
          `mou "${cardInfo?.name ?? found.code}" (${action.fromZone} → ${action.toZone}).`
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
      return {
        ...state,
        villain: {
          ...state.villain,
          currentStageIndex: nextIdx,
          hp: nextHp,
          maxHp: nextHp,
        },
        log: pushLog(
          state.log,
          state.villain.setName,
          `avança a la Fase ${nextCard?.stage ?? nextIdx + 1}! Nova vida: ${nextHp} PV.`,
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
      const nextVal = !state.villain.status[action.status];
      return {
        ...state,
        villain: {
          ...state.villain,
          status: { ...state.villain.status, [action.status]: nextVal },
        },
        log: pushLog(
          state.log,
          state.villain.setName,
          `${nextVal ? "guanya" : "perd"} l'estat ${action.status}.`
        ),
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
      const players = state.players.map((p) => {
        const res = drawTopEncounterCard(villain, log);
        villain = res.villain;
        log = res.log;
        if (!res.card) return p;
        return {
          ...p,
          dealtEncounter: [...p.dealtEncounter, { ...res.card, faceDown: true }],
        };
      });
      return {
        ...state,
        villain,
        players,
        log: pushLog(
          log,
          "Fase del Vilà",
          `Pas 3: s'ha repartit 1 carta d'encontre cap per avall a cadascun dels ${players.length} jugadors.`,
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
      const boostCards = state.villain.boostCards.map((c) => {
        if (c.uid !== action.cardUid) return c;
        const info = catalog.byCode.get(c.code);
        revealedName = info?.name ?? c.code;
        boostIcons = info?.boost ?? 0;
        return { ...c, faceDown: false };
      });
      return {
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

      const players = state.players.map((p) => {
        const readied: PlayerState = {
          ...p,
          identityExhausted: false,
          resourcePool: emptyResourcePool(),
          playArea: p.playArea.map((c) => ({ ...c, exhausted: false })),
        };
        const targetSize = getHeroHandSize(readied, catalog);
        if (readied.hand.length > targetSize) {
          trimNeeded.push(readied.id);
          return readied;
        }
        const needed = Math.max(0, targetSize - readied.hand.length);
        if (needed > 0) {
          const res = drawFromPlayerDeck(readied, needed, nextLog, nextVillain);
          nextVillain = res.villain;
          nextLog = res.log;
          return res.player;
        }
        return readied;
      });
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
      const nextState: GameState = {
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
        resourcePool: emptyResourcePool(),
      }));
      return {
        ...state,
        round: nextRound,
        phase: "player",
        firstPlayerIndex: nextFirst,
        players,
        log: pushLog(
          state.log,
          "Ronda",
          `Comença la Ronda ${nextRound}! Primer Jugador: ${firstPlayerName}.`,
          "phase"
        ),
        updatedAt: now,
      };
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
