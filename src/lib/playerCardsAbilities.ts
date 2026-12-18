import type {
  CardData,
  CardInstance,
  GameLogEntry,
  GameState,
  PendingEventTargetState,
  PendingIdentityModalState,
  PlayerState,
  ResourcePool,
  StatusTokens,
  VillainState,
} from "@/types/marvel";
import {
  CardCatalogIndex,
  cardGrantsAerial,
  getAllyActiveActions,
  getCardResources,
  getSupportActiveActions,
  getUsesCount,
  hasToughnessKeyword,
} from "./cards";

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function emptyStatus(): StatusTokens {
  return { stunned: false, confused: false, tough: false };
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pushLog(
  log: GameLogEntry[],
  actor: string,
  message: string,
  kind: GameLogEntry["kind"] = "action"
): GameLogEntry[] {
  return [...log, { id: uid("log"), timestamp: Date.now(), actor, message, kind }].slice(-120);
}

function enqueueModal(state: GameState, modal: PendingIdentityModalState): GameState {
  if (!state.pendingIdentityModal) {
    return { ...state, pendingIdentityModal: modal };
  }
  return {
    ...state,
    queuedIdentityModals: [...(state.queuedIdentityModals ?? []), modal],
  };
}

function popNextModal(state: GameState): GameState {
  const [next, ...rest] = state.queuedIdentityModals ?? [];
  return {
    ...state,
    pendingIdentityModal: next ?? null,
    queuedIdentityModals: rest.length > 0 ? rest : undefined,
  };
}

function drawSimple(
  player: PlayerState,
  count: number,
  log: GameLogEntry[],
  villain: VillainState | null
): { player: PlayerState; log: GameLogEntry[]; villain: VillainState | null } {
  let deck = [...player.deck];
  let discard = [...player.discard];
  let hand = [...player.hand];
  let dealtEncounter = [...player.dealtEncounter];
  let nextLog = log;
  let nextVillain = villain;

  for (let i = 0; i < count; i++) {
    if (deck.length === 0) {
      if (discard.length === 0) break;
      deck = shuffle(
        discard.map((c) => ({
          ...c,
          exhausted: false,
          damage: 0,
          threat: 0,
          counters: 0,
          faceDown: false,
          status: emptyStatus(),
        }))
      );
      discard = [];
      if (nextVillain && nextVillain.encounterDeck.length > 0) {
        const [encTop, ...encRest] = nextVillain.encounterDeck;
        nextVillain = { ...nextVillain, encounterDeck: encRest };
        dealtEncounter = [...dealtEncounter, { ...encTop, faceDown: true }];
        nextLog = pushLog(
          nextLog,
          player.name,
          "El maço de jugador s'ha esgotat! Barreja el descart i rep 1 carta d'encontre.",
          "phase"
        );
      }
      // Soul World (21033): +1 soul counter when deck runs out!
      player = {
        ...player,
        playArea: player.playArea.map((c) =>
          c.code === "21033" ? { ...c, counters: c.counters + 1 } : c
        ),
      };
    }
    const [top, ...rest] = deck;
    if (!top) break;
    hand = [...hand, { ...top, faceDown: false }];
    deck = rest;
  }

  return {
    player: { ...player, deck, discard, hand, dealtEncounter },
    log: nextLog,
    villain: nextVillain,
  };
}

function dealDirectDamageAllEnemies(
  state: GameState,
  amount: number,
  label: string,
  catalog: CardCatalogIndex,
  opts?: { piercing?: boolean; onlyEngagedOfPlayerId?: string }
): GameState {
  if (!state.villain || amount <= 0) return state;
  let nextLog = state.log;
  let nextVillain = state.villain;
  let nextPlayers = state.players;

  // Hit Villain
  if (nextVillain.status.tough && !opts?.piercing) {
    nextVillain = { ...nextVillain, status: { ...nextVillain.status, tough: false } };
    nextLog = pushLog(nextLog, label, `${nextVillain.setName} absorbeix ${amount} de dany amb DUR!`);
  } else {
    const nhp = Math.max(0, nextVillain.hp - amount);
    nextVillain = {
      ...nextVillain,
      hp: nhp,
      status: opts?.piercing ? { ...nextVillain.status, tough: false } : nextVillain.status,
    };
    nextLog = pushLog(nextLog, label, `fa ${amount} de dany a ${nextVillain.setName} (${nhp}/${nextVillain.maxHp} PV).`);
  }

  // Hit Minions
  const defeatedMinions: CardInstance[] = [];
  nextPlayers = nextPlayers.map((p) => {
    if (opts?.onlyEngagedOfPlayerId && p.id !== opts.onlyEngagedOfPlayerId) return p;
    const kept: CardInstance[] = [];
    for (const m of p.engagedMinions) {
      const mInfo = catalog.byCode.get(m.code);
      const mName = m.faceDown ? "Dron" : mInfo?.name ?? m.code;
      const maxHp = m.faceDown ? 1 : mInfo?.health ?? 3;
      if (m.status.tough && !opts?.piercing) {
        kept.push({ ...m, status: { ...m.status, tough: false } });
        nextLog = pushLog(nextLog, label, `"${mName}" absorbeix ${amount} de dany amb DUR!`);
      } else {
        const nd = m.damage + amount;
        if (nd >= maxHp) {
          defeatedMinions.push({ ...m, damage: 0, faceDown: false, status: emptyStatus() });
          nextLog = pushLog(nextLog, label, `fa ${amount} de dany a "${mName}" i el derrota!`);
        } else {
          kept.push({
            ...m,
            damage: nd,
            status: opts?.piercing ? { ...m.status, tough: false } : m.status,
          });
          nextLog = pushLog(nextLog, label, `fa ${amount} de dany a "${mName}" (${nd}/${maxHp}).`);
        }
      }
    }
    return { ...p, engagedMinions: kept };
  });

  if (defeatedMinions.length > 0) {
    nextVillain = {
      ...nextVillain,
      encounterDiscard: [...defeatedMinions, ...nextVillain.encounterDiscard],
    };
  }

  return { ...state, villain: nextVillain, players: nextPlayers, log: nextLog };
}

function dealOrPromptDamage(
  state: GameState,
  player: PlayerState,
  card: CardData,
  amount: number,
  catalog: CardCatalogIndex,
  opts?: { targetScope?: "enemy" | "minion" | "villain"; isAttack?: boolean; note?: string }
): GameState {
  if (!state.villain) return state;
  const scope = opts?.targetScope ?? "enemy";
  const allMinions = state.players.flatMap((p) =>
    p.engagedMinions.map((m) => ({ ownerPlayerId: p.id, minion: m }))
  );

  // Direct hit on villain if no minions or villain-only
  if (scope === "villain" || (scope === "enemy" && allMinions.length === 0)) {
    if (state.villain.status.tough) {
      return {
        ...state,
        villain: { ...state.villain, status: { ...state.villain.status, tough: false } },
        log: pushLog(state.log, card.name, `${state.villain.setName} absorbeix ${amount} de dany amb DUR!`),
      };
    }
    const nhp = Math.max(0, state.villain.hp - amount);
    return {
      ...state,
      villain: { ...state.villain, hp: nhp },
      log: pushLog(
        state.log,
        card.name,
        `fa ${amount} de dany a ${state.villain.setName} (${nhp}/${state.villain.maxHp} PV).`
      ),
    };
  }

  if (scope === "minion" && allMinions.length === 0) {
    return {
      ...state,
      log: pushLog(state.log, card.name, `No hi ha cap sequaç en joc.`, "system"),
    };
  }

  const spec: PendingEventTargetState = {
    id: uid("ev"),
    playerId: player.id,
    cardCode: card.code,
    cardName: card.name,
    kind: "attack",
    targetScope: scope,
    amount,
    isAttack: opts?.isAttack ?? false,
    note: opts?.note,
  };
  return { ...state, pendingEventTarget: spec };
}

function thwartOrPrompt(
  state: GameState,
  player: PlayerState,
  card: CardData,
  amount: number,
  opts?: { isThwart?: boolean; note?: string }
): GameState {
  if (!state.villain || amount <= 0) return state;
  if (state.villain.sideSchemes.length === 0) {
    const nt = Math.max(0, state.villain.mainSchemeThreat - amount);
    return {
      ...state,
      villain: { ...state.villain, mainSchemeThreat: nt },
      log: pushLog(
        state.log,
        card.name,
        `treu ${amount} d'amenaça del Pla Principal (${nt}/${state.villain.mainSchemeThreshold}).`
      ),
    };
  }
  const spec: PendingEventTargetState = {
    id: uid("ev"),
    playerId: player.id,
    cardCode: card.code,
    cardName: card.name,
    kind: "thwart",
    targetScope: "scheme",
    amount,
    isThwart: opts?.isThwart ?? false,
    note: opts?.note,
  };
  return { ...state, pendingEventTarget: spec };
}

function hasTrait(card: CardData | undefined, trait: string): boolean {
  if (!card) return false;
  return `${card.real_traits ?? ""} ${card.traits ?? ""}`.toLowerCase().includes(trait.toLowerCase());
}

function consumeOnePoolResource(
  pool: ResourcePool,
  need: "energy" | "physical" | "mental" | "any"
): ResourcePool | null {
  if (need === "any") {
    if (pool.energy > 0) return { ...pool, energy: pool.energy - 1 };
    if (pool.physical > 0) return { ...pool, physical: pool.physical - 1 };
    if (pool.mental > 0) return { ...pool, mental: pool.mental - 1 };
    if (pool.wild > 0) return { ...pool, wild: pool.wild - 1 };
    return null;
  }
  if (pool[need] > 0) return { ...pool, [need]: pool[need] - 1 };
  if (pool.wild > 0) return { ...pool, wild: pool.wild - 1 };
  return null;
}

// ============================================================================
// PILLAR C1: ALLY ENTERS PLAY, ACTIVE ACTIONS, AFTER-ACTION & LEAVES PLAY
// ============================================================================

export function applyExtendedAllyEntersPlay(
  state: GameState,
  playerId: string,
  allyInst: CardInstance,
  allyInfo: CardData,
  catalog: CardCatalogIndex
): GameState {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return state;
  const code = allyInfo.code;
  const rName = (allyInfo.real_name || "").toLowerCase();
  const en = (allyInfo.real_text || "").replace(/<\/?(?:b|i|em|strong)>/gi, "");

  // 1. Nick Fury (01084 / 08019): choose -2 threat / draw 3 / 4 dmg!
  if (code === "01084" || code === "08019") {
    return enqueueModal(state, {
      id: uid("pcm"),
      playerId,
      cardCode: code,
      cardName: allyInfo.name,
      title: `🕵️ ${allyInfo.name} entra en joc!`,
      subtitle: "Resposta obligada: tria una de les tres opcions:",
      mode: "choose_option",
      effectKey: "pc_nick_fury",
      options: [
        { id: "draw3", label: "🃏 Robar 3 cartes" },
        { id: "dmg4", label: "💥 Fer 4 de dany a un enemic" },
        { id: "thw2", label: "📋 Treure 2 d'amenaça d'un pla" },
      ],
    });
  }

  // 2. Shuri (01041): search deck for an upgrade -> hand & shuffle!
  if (code === "01041") {
    const matches = player.deck.filter((c) => catalog.byCode.get(c.code)?.type_code === "upgrade");
    if (matches.length === 0) {
      return {
        ...state,
        log: pushLog(state.log, allyInfo.name, `Cerca al maço: no queda cap millora. Maço barrejat.`),
      };
    }
    return enqueueModal(state, {
      id: uid("pcm"),
      playerId,
      cardCode: code,
      cardName: allyInfo.name,
      title: `🔧 ${allyInfo.name}: Cerca 1 Millora al maço`,
      subtitle: "Tria una millora del teu maço per afegir-la a la mà (es barrejarà el maço):",
      mode: "search_zone",
      sourceZone: "deck",
      cardUids: matches.map((c) => c.uid),
      cardOriginByUid: Object.fromEntries(matches.map((c) => [c.uid, "deck" as const])),
      sourceSummary: `Origen: Maço (${matches.length} millores) → A la mà`,
      minSelect: 1,
      maxSelect: 1,
      destination: "hand",
      effectKey: "pc_search_deck_to_hand",
    });
  }

  // 3. Kaluu (21014): search top 5 of deck for an event -> hand & shuffle!
  if (code === "21014") {
    const top5 = player.deck.slice(0, 5);
    const events = top5.filter((c) => catalog.byCode.get(c.code)?.type_code === "event");
    if (events.length === 0) {
      return {
        ...state,
        players: state.players.map((p) => (p.id === playerId ? { ...p, deck: shuffle(p.deck) } : p)),
        log: pushLog(state.log, allyInfo.name, `Mira les 5 primeres cartes: cap esdeveniment trobat. Maço barrejat.`),
      };
    }
    return enqueueModal(state, {
      id: uid("pcm"),
      playerId,
      cardCode: code,
      cardName: allyInfo.name,
      title: `🔮 ${allyInfo.name}: Top 5 → Esdeveniment`,
      subtitle: "Tria 1 esdeveniment d'entre les 5 primeres cartes per afegir-lo a la mà:",
      mode: "peek_pick_one",
      sourceZone: "deck",
      cardUids: events.map((c) => c.uid),
      cardOriginByUid: Object.fromEntries(events.map((c) => [c.uid, "deck" as const])),
      sourceSummary: `Origen: Top 5 del maço (${events.length} esdev.) → A la mà`,
      minSelect: 1,
      maxSelect: 1,
      destination: "hand",
      effectKey: "pc_search_deck_to_hand",
    });
  }

  // 4. Heimdall (06020): look at top 3 of encounter deck, discard 1, rest back!
  if (code === "06020" && state.villain && state.villain.encounterDeck.length > 0) {
    const top3 = state.villain.encounterDeck.slice(0, 3);
    return enqueueModal(state, {
      id: uid("pcm"),
      playerId,
      cardCode: code,
      cardName: allyInfo.name,
      title: `👁️ ${allyInfo.name}: Top 3 del Maço d'Encontres`,
      subtitle: "Tria 1 carta per descartar-la (les altres tornen a dalt del maço d'encontres):",
      mode: "peek_pick_one",
      sourceZone: "encounterDeck",
      cardUids: top3.map((c) => c.uid),
      cardOriginByUid: Object.fromEntries(top3.map((c) => [c.uid, "encounterDeck" as const])),
      sourceSummary: `Origen: Maço d'encontres (${top3.length}) → Descartar 1`,
      minSelect: 1,
      maxSelect: 1,
      destination: "discard",
      effectKey: "pc_heimdall_encounter",
    });
  }

  // 5. Lady Sif (06002): ready Thor/Odinson (identity)!
  if (code === "06002") {
    return {
      ...state,
      players: state.players.map((p) => (p.id === playerId ? { ...p, identityExhausted: false } : p)),
      log: pushLog(state.log, allyInfo.name, `⚡ Prepara la identitat de ${player.name}!`),
    };
  }

  // 6. The Locust (28010): add 1 Aggression event from discard to hand!
  if (code === "28010") {
    const aggEvents = player.discard.filter((c) => {
      const ci = catalog.byCode.get(c.code);
      return ci?.type_code === "event" && ci?.faction_code === "aggression";
    });
    if (aggEvents.length === 0) return state;
    return enqueueModal(state, {
      id: uid("pcm"),
      playerId,
      cardCode: code,
      cardName: allyInfo.name,
      title: `🦗 ${allyInfo.name}: Recuperar Esdeveniment d'Agressivitat`,
      subtitle: "Tria 1 esdeveniment d'Agressivitat del teu descart per afegir-lo a la mà:",
      mode: "search_zone",
      sourceZone: "discard",
      cardUids: aggEvents.map((c) => c.uid),
      cardOriginByUid: Object.fromEntries(aggEvents.map((c) => [c.uid, "discard" as const])),
      sourceSummary: `Origen: Descart (${aggEvents.length}) → A la mà`,
      minSelect: 1,
      maxSelect: 1,
      destination: "hand",
      effectKey: "pc_search_discard_to_hand",
    });
  }

  // 7. Angela (18011 / 25015): search top 10 of encounter deck for a minion -> put into play engaged, else discard Angela!
  if ((code === "18011" || code === "25015") && state.villain) {
    const top10 = state.villain.encounterDeck.slice(0, 10);
    const minions = top10.filter((c) => catalog.byCode.get(c.code)?.type_code === "minion");
    if (minions.length === 0) {
      return {
        ...state,
        villain: { ...state.villain, encounterDeck: shuffle(state.villain.encounterDeck) },
        players: state.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                playArea: p.playArea.filter((c) => c.uid !== allyInst.uid),
                discard: [{ ...allyInst, exhausted: false }, ...p.discard],
              }
            : p
        ),
        log: pushLog(state.log, allyInfo.name, `Cap sequaç a les 10 primeres cartes d'encontre → ${allyInfo.name} es descarta.`),
      };
    }
    return enqueueModal(state, {
      id: uid("pcm"),
      playerId,
      cardCode: code,
      cardName: allyInfo.name,
      title: `⚔️ ${allyInfo.name}: Cerca 1 Sequaç (Top 10 encontres)`,
      subtitle: "Tria un sequaç per posar-lo en joc enfrontat a tu (es barrejarà el maço d'encontres):",
      mode: "search_zone",
      sourceZone: "encounterDeck",
      cardUids: minions.map((c) => c.uid),
      cardOriginByUid: Object.fromEntries(minions.map((c) => [c.uid, "encounterDeck" as const])),
      sourceSummary: `Origen: Top 10 Encontres (${minions.length} sequaços) → Enfrontat`,
      minSelect: 1,
      maxSelect: 1,
      destination: "playArea",
      effectKey: "pc_angela_minion",
    });
  }

  // 8. Agent Coulson (08011 / 50047): search deck & discard for a Preparation card -> hand!
  if (code === "08011" || code === "50047") {
    const deckPreps = player.deck.filter((c) => hasTrait(catalog.byCode.get(c.code), "preparation"));
    const discPreps = player.discard.filter((c) => hasTrait(catalog.byCode.get(c.code), "preparation"));
    const all = [...deckPreps, ...discPreps];
    if (all.length === 0) return state;
    const originMap: Record<string, "deck" | "discard"> = {};
    for (const c of deckPreps) originMap[c.uid] = "deck";
    for (const c of discPreps) originMap[c.uid] = "discard";
    return enqueueModal(state, {
      id: uid("pcm"),
      playerId,
      cardCode: code,
      cardName: allyInfo.name,
      title: `🕵️ ${allyInfo.name}: Cerca 1 carta de Preparació`,
      subtitle: "Tria una carta [[Preparación]] del maço o del descart per afegir-la a la mà:",
      mode: "search_zone",
      sourceZone: "deck_and_discard",
      cardUids: all.map((c) => c.uid),
      cardOriginByUid: originMap,
      sourceSummary: `Origen: Maço (${deckPreps.length}) + Descart (${discPreps.length}) → A la mà`,
      minSelect: 1,
      maxSelect: 1,
      destination: "hand",
      effectKey: "pc_search_deck_to_hand",
    });
  }

  // 9. Falcon (03011): look at top 3 encounter cards -> remove 1 threat per treachery!
  if (code === "03011" && state.villain) {
    const top3 = state.villain.encounterDeck.slice(0, 3);
    const treachCount = top3.filter((c) => catalog.byCode.get(c.code)?.type_code === "treachery").length;
    const names = top3.map((c) => catalog.byCode.get(c.code)?.name ?? c.code).join(", ");
    const logged = {
      ...state,
      log: pushLog(
        state.log,
        allyInfo.name,
        `🦅 Mira les 3 primeres d'encontre (${names}) → ${treachCount} perfídia(es)!`
      ),
    };
    return treachCount > 0 ? thwartOrPrompt(logged, player, allyInfo, treachCount) : logged;
  }

  // 10. Maria Hill (01067 / 50036): each player draws 1 card!
  if (code === "01067" || code === "50036" || /after maria hill enters play, each player draws 1 card/i.test(en)) {
    let nextLog = state.log;
    let nextVillain = state.villain;
    const nextPlayers = state.players.map((p) => {
      const r = drawSimple(p, 1, nextLog, nextVillain);
      nextLog = r.log;
      nextVillain = r.villain;
      return r.player;
    });
    return {
      ...state,
      players: nextPlayers,
      villain: nextVillain,
      log: pushLog(nextLog, allyInfo.name, `🃏 Cada jugador roba 1 carta!`),
    };
  }

  // 11. White Tiger ally: draw cards equal to villain stage number!
  if (rName === "white tiger" && /villain's stage number/i.test(en) && state.villain) {
    const amt = (state.villain.currentStageIndex ?? 0) + 1;
    const r = drawSimple(player, amt, state.log, state.villain);
    return {
      ...state,
      players: state.players.map((p) => (p.id === playerId ? r.player : p)),
      villain: r.villain,
      log: pushLog(r.log, allyInfo.name, `🐅 Roba ${amt} carta(es) (Fase ${amt} del Vilà)!`),
    };
  }

  // 12. Generic "After <Ally> enters play, draw X card(s)" (Ironheart ally, etc.)
  const drawEnter = en.match(/after [^,]+ enters play,\s*draw (\d+) cards?/i);
  if (drawEnter) {
    const amt = parseInt(drawEnter[1], 10);
    const r = drawSimple(player, amt, state.log, state.villain);
    return {
      ...state,
      players: state.players.map((p) => (p.id === playerId ? r.player : p)),
      villain: r.villain,
      log: pushLog(r.log, allyInfo.name, `🃏 Roba ${amt} carta(es) en entrar en joc!`),
    };
  }

  return state;
}

export function triggerAllyActiveAction(
  state: GameState,
  playerId: string,
  cardUid: string,
  actionId: string,
  catalog: CardCatalogIndex
): GameState {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return state;
  const ally = player.playArea.find((c) => c.uid === cardUid);
  if (!ally) return state;
  const info = catalog.byCode.get(ally.code);
  const actions = getAllyActiveActions(info);
  const act = actions.find((a) => a.id === actionId);
  if (!info || !act) return state;

  if (act.formOnly === "hero" && player.isAlterEgo) return state;
  if (act.formOnly === "alter_ego" && !player.isAlterEgo) return state;
  if (act.requiresExhaust && ally.exhausted) return state;
  if (act.consumesCounter && ally.counters <= 0) return state;

  let nextPool = player.resourcePool;
  if (act.spendResource) {
    const paid = consumeOnePoolResource(player.resourcePool, act.spendResource);
    if (!paid) {
      return {
        ...state,
        log: pushLog(
          state.log,
          player.name,
          `⚠️ Necessites 1 recurs (${act.spendResource}) a la reserva per activar "${info.name}"!`,
          "system"
        ),
      };
    }
    nextPool = paid;
  }

  // Apply self costs (exhaust, self damage, counter, discard)
  let nextAlly: CardInstance | null = {
    ...ally,
    exhausted: act.requiresExhaust ? true : ally.exhausted,
    counters: act.consumesCounter ? Math.max(0, ally.counters - 1) : ally.counters,
    damage: ally.damage + (act.selfDamage ?? 0),
  };
  const maxHp = info.health ?? 2;
  const allyDied = act.discardsSelf || nextAlly.damage >= maxHp;

  const updateAllyInPlayers = (
    players: PlayerState[],
    overrideAlly?: Partial<CardInstance> | "remove_to_hand" | "remove_to_discard"
  ): PlayerState[] =>
    players.map((p) => {
      if (p.id !== playerId) return p;
      if (overrideAlly === "remove_to_hand") {
        return {
          ...p,
          resourcePool: nextPool,
          playArea: p.playArea.filter((c) => c.uid !== ally.uid),
          hand: [{ ...ally, exhausted: false, damage: 0, counters: 0, status: emptyStatus() }, ...p.hand],
        };
      }
      if (overrideAlly === "remove_to_discard" || allyDied) {
        return {
          ...p,
          resourcePool: nextPool,
          playArea: p.playArea.filter((c) => c.uid !== ally.uid),
          discard: [{ ...ally, exhausted: false, damage: 0, counters: 0, status: emptyStatus() }, ...p.discard],
        };
      }
      return {
        ...p,
        resourcePool: nextPool,
        playArea: p.playArea.map((c) =>
          c.uid === ally.uid ? { ...nextAlly!, ...(overrideAlly ?? {}) } : c
        ),
      };
    });

  switch (act.kind) {
    case "return_to_hand":
      return {
        ...state,
        players: updateAllyInPlayers(state.players, "remove_to_hand"),
        log: pushLog(state.log, player.name, `↩️ Retorna "${info.name}" a la mà!`),
      };

    case "aoe_damage": {
      const base: GameState = { ...state, players: updateAllyInPlayers(state.players) };
      return dealDirectDamageAllEnemies(base, act.amount ?? 1, info.name, catalog);
    }

    case "vision_boost": {
      const base: GameState = { ...state, players: updateAllyInPlayers(state.players) };
      return enqueueModal(base, {
        id: uid("pcm"),
        playerId,
        cardCode: info.code,
        cardName: info.name,
        title: `⚡ ${info.name}: +2 fins a fi de fase`,
        subtitle: "Tria quin atribut potenciar amb +2 aquesta fase:",
        mode: "choose_option",
        effectKey: `pc_vision_boost:${ally.uid}`,
        options: [
          { id: "thw", label: "📋 +2 INT (Intervenció)" },
          { id: "atk", label: "⚔️ +2 ATC (Atac)" },
        ],
      });
    }

    case "ready_self":
      return {
        ...state,
        players: updateAllyInPlayers(state.players, { exhausted: false }),
        log: pushLog(state.log, player.name, `⚡ Prepara l'aliat "${info.name}"!`),
      };

    case "heal_self": {
      const healed = Math.max(0, ally.damage - (act.amount ?? 2));
      return {
        ...state,
        players: updateAllyInPlayers(state.players, { damage: healed }),
        log: pushLog(state.log, player.name, `💚 "${info.name}" es cura ${ally.damage - healed} de dany.`),
      };
    }

    case "heal_identity": {
      const nhp = Math.min(player.maxHp, player.hp + (act.amount ?? 1));
      const basePlayers = updateAllyInPlayers(state.players).map((p) =>
        p.id === playerId ? { ...p, hp: nhp } : p
      );
      return {
        ...state,
        players: basePlayers,
        log: pushLog(
          state.log,
          player.name,
          `💚 "${info.name}" cura ${nhp - player.hp} PV a ${player.name} (${nhp}/${player.maxHp} PV).`
        ),
      };
    }

    case "goliath_boost":
      return {
        ...state,
        players: updateAllyInPlayers(state.players, {
          tempAtkBonus: (ally.tempAtkBonus ?? 0) + (act.amount ?? 4),
          discardAtEndOfPhase: true,
        }),
        log: pushLog(state.log, player.name, `💪 "${info.name}" guanya +4 ATC aquesta fase (es descartarà al final)!`),
      };

    case "damage_enemy": {
      const base: GameState = { ...state, players: updateAllyInPlayers(state.players) };
      const up = base.players.find((p) => p.id === playerId)!;
      return dealOrPromptDamage(base, up, info, act.amount ?? 2, catalog);
    }

    case "remove_threat": {
      const base: GameState = { ...state, players: updateAllyInPlayers(state.players) };
      const up = base.players.find((p) => p.id === playerId)!;
      return thwartOrPrompt(base, up, info, act.amount ?? 1);
    }

    case "draw_card": {
      const basePlayers = updateAllyInPlayers(state.players);
      const up = basePlayers.find((p) => p.id === playerId)!;
      const r = drawSimple(up, act.amount ?? 1, state.log, state.villain);
      return {
        ...state,
        players: basePlayers.map((p) => (p.id === playerId ? r.player : p)),
        villain: r.villain,
        log: pushLog(r.log, info.name, `🃏 Roba ${act.amount ?? 1} carta(es)!`),
      };
    }

    case "boom_add":
      return {
        ...state,
        players: updateAllyInPlayers(state.players, { counters: ally.counters + 1 }),
        log: pushLog(state.log, info.name, `💣 +1 comptador Boom (total: ${ally.counters + 1}).`),
      };

    case "boom_detonate": {
      const dmg = ally.counters;
      const base: GameState = { ...state, players: updateAllyInPlayers(state.players, "remove_to_discard") };
      if (dmg <= 0) return base;
      return dealDirectDamageAllEnemies(base, dmg, `${info.name} (Boom!)`, catalog);
    }

    case "annabelle_search": {
      const basePlayers = updateAllyInPlayers(state.players);
      const up = basePlayers.find((p) => p.id === playerId)!;
      const top5 = up.deck.slice(0, 5);
      const matches = top5.filter((c) => catalog.byCode.get(c.code)?.card_set_code === "valkyrie");
      if (matches.length === 0) {
        return {
          ...state,
          players: basePlayers.map((p) => (p.id === playerId ? { ...p, deck: shuffle(p.deck) } : p)),
          log: pushLog(state.log, info.name, `Top 5: cap carta de Valquíria trobada. Maço barrejat.`),
        };
      }
      return enqueueModal({ ...state, players: basePlayers }, {
        id: uid("pcm"),
        playerId,
        cardCode: info.code,
        cardName: info.name,
        title: `🔍 ${info.name}: Top 5 carta de Valquíria`,
        subtitle: "Tria 1 carta de Valquíria per afegir-la a la mà:",
        mode: "peek_pick_one",
        sourceZone: "deck",
        cardUids: matches.map((c) => c.uid),
        minSelect: 1,
        maxSelect: 1,
        destination: "hand",
        effectKey: "pc_search_deck_to_hand",
      });
    }
  }
}

export function applyAllyAfterActionTriggers(
  state: GameState,
  playerId: string,
  allyUid: string,
  allyInfo: CardData,
  kind: "attack" | "thwart",
  defeatedMinion: boolean,
  catalog: CardCatalogIndex
): GameState {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return state;
  const allyStillInPlay = player.playArea.find((c) => c.uid === allyUid);
  const code = allyInfo.code;

  // Tigra (01051): after attacking and defeating a minion -> heal 1 damage from Tigra!
  if (code === "01051" && kind === "attack" && defeatedMinion && allyStillInPlay && allyStillInPlay.damage > 0) {
    return {
      ...state,
      players: state.players.map((p) =>
        p.id === playerId
          ? {
              ...p,
              playArea: p.playArea.map((c) =>
                c.uid === allyUid ? { ...c, damage: Math.max(0, c.damage - 1) } : c
              ),
            }
          : p
      ),
      log: pushLog(state.log, allyInfo.name, `🐯 Derrota un sequaç → es cura 1 de dany!`),
    };
  }

  // Daredevil (01058 / 31014 / 60039 / 63005): after thwarting -> deal 1 damage to an enemy!
  if ((code === "01058" || code === "31014" || code === "60039" || code === "63005") && kind === "thwart") {
    return dealOrPromptDamage(state, player, allyInfo, 1, catalog);
  }

  // Brawn (10011 / 29004): after attacking -> remove 1 threat from a scheme!
  if ((code === "10011" || code === "29004") && kind === "attack") {
    return thwartOrPrompt(state, player, allyInfo, 1);
  }

  // Captain Marvel ally (04032 / 23013 / 61015): after using basic power -> draw 1 card!
  if (code === "04032" || code === "23013" || code === "61015") {
    const r = drawSimple(player, 1, state.log, state.villain);
    return {
      ...state,
      players: state.players.map((p) => (p.id === playerId ? r.player : p)),
      villain: r.villain,
      log: pushLog(r.log, allyInfo.name, `🃏 Resposta: roba 1 carta!`),
    };
  }

  // Speed (15010): after thwarting -> ready Speed (1/round)!
  if (code === "15010" && kind === "thwart" && allyStillInPlay && !player.identityPhaseFlags?.[`speed_${allyUid}`]) {
    return {
      ...state,
      players: state.players.map((p) =>
        p.id === playerId
          ? {
              ...p,
              identityPhaseFlags: { ...(p.identityPhaseFlags ?? {}), [`speed_${allyUid}`]: true },
              playArea: p.playArea.map((c) => (c.uid === allyUid ? { ...c, exhausted: false } : c)),
            }
          : p
      ),
      log: pushLog(state.log, allyInfo.name, `⚡ Velocidad: es prepara automàticament després d'intervenir!`),
    };
  }

  // Beta Ray Bill (17012): after attacking and defeating a minion -> remove 2 threat from main scheme!
  if (code === "17012" && kind === "attack" && defeatedMinion && state.villain) {
    const nt = Math.max(0, state.villain.mainSchemeThreat - 2);
    return {
      ...state,
      villain: { ...state.villain, mainSchemeThreat: nt },
      log: pushLog(
        state.log,
        allyInfo.name,
        `🔨 Derrota un sequaç → treu 2 d'amenaça del Pla Principal (${nt}/${state.villain.mainSchemeThreshold})!`
      ),
    };
  }

  // Jack Flag (20011): after thwarting -> +1 ammo counter!
  if (code === "20011" && kind === "thwart" && allyStillInPlay) {
    return {
      ...state,
      players: state.players.map((p) =>
        p.id === playerId
          ? {
              ...p,
              playArea: p.playArea.map((c) => (c.uid === allyUid ? { ...c, counters: c.counters + 1 } : c)),
            }
          : p
      ),
      log: pushLog(state.log, allyInfo.name, `🔫 +1 comptador de munició (${allyStillInPlay.counters + 1}).`),
    };
  }

  // Hulk ally (01050): after attacking -> discard top card of deck!
  if (code === "01050" && kind === "attack" && player.deck.length > 0) {
    const [top, ...rest] = player.deck;
    const tInfo = catalog.byCode.get(top.code);
    const res = getCardResources(tInfo);
    const isWild = res.wild > 0;
    let next: GameState = {
      ...state,
      players: state.players.map((p) =>
        p.id === playerId ? { ...p, deck: rest, discard: [top, ...p.discard] } : p
      ),
      log: pushLog(state.log, allyInfo.name, `💚 Hulk descarta "${tInfo?.name ?? top.code}" del maço!`),
    };
    if (res.physical > 0 || isWild) {
      const up = next.players.find((p) => p.id === playerId)!;
      next = dealOrPromptDamage(next, up, allyInfo, 2, catalog);
    }
    if (res.energy > 0 || isWild) {
      next = dealDirectDamageAllEnemies(next, 1, `${allyInfo.name} (⚡)`, catalog);
    }
    if ((res.mental > 0 || isWild) && allyStillInPlay) {
      next = {
        ...next,
        players: next.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                playArea: p.playArea.filter((c) => c.uid !== allyUid),
                discard: [{ ...allyStillInPlay, exhausted: false, damage: 0 }, ...p.discard],
              }
            : p
        ),
        log: pushLog(next.log, allyInfo.name, `🧠 Recurs Mental descartat → Hulk es descarta!`),
      };
    }
    return next;
  }

  // Wiccan (15011): after thwarting -> discard top encounter card, deal boost icons as dmg!
  if (code === "15011" && kind === "thwart" && state.villain && state.villain.encounterDeck.length > 0) {
    const [top, ...rest] = state.villain.encounterDeck;
    const tInfo = catalog.byCode.get(top.code);
    const icons = tInfo?.boost ?? 0;
    let next: GameState = {
      ...state,
      villain: {
        ...state.villain,
        encounterDeck: rest,
        encounterDiscard: [{ ...top, faceDown: false }, ...state.villain.encounterDiscard],
      },
      log: pushLog(state.log, allyInfo.name, `✨ Descarta "${tInfo?.name ?? top.code}" (${icons} ★)!`),
    };
    if (icons > 0) {
      next = dealOrPromptDamage(next, player, allyInfo, icons, catalog);
    }
    return next;
  }

  // Gamora ally (19020): after attacking/thwarting -> discard until an event, add to hand!
  if (code === "19020" && player.deck.length > 0) {
    const disc: CardInstance[] = [];
    let found: CardInstance | null = null;
    let idx = 0;
    for (; idx < player.deck.length; idx++) {
      const c = player.deck[idx];
      if (catalog.byCode.get(c.code)?.type_code === "event") {
        found = c;
        break;
      }
      disc.push(c);
    }
    const rest = player.deck.slice(found ? idx + 1 : idx);
    return {
      ...state,
      players: state.players.map((p) =>
        p.id === playerId
          ? {
              ...p,
              deck: rest,
              hand: found ? [...p.hand, { ...found, faceDown: false }] : p.hand,
              discard: [...disc.reverse(), ...p.discard],
            }
          : p
      ),
      log: pushLog(
        state.log,
        allyInfo.name,
        found
          ? `⚔️ Descarta ${disc.length} carta(es) i afegeix "${catalog.byCode.get(found.code)?.name}" a la mà!`
          : `Descarta ${disc.length} cartes sense trobar cap esdeveniment.`
      ),
    };
  }

  // Feral (40050): after thwarting -> discard top deck card, deal printed resources to villain!
  if (code === "40050" && kind === "thwart" && player.deck.length > 0 && state.villain) {
    const [top, ...rest] = player.deck;
    const tInfo = catalog.byCode.get(top.code);
    const r = getCardResources(tInfo);
    const total = r.energy + r.physical + r.mental + r.wild;
    const next: GameState = {
      ...state,
      players: state.players.map((p) =>
        p.id === playerId ? { ...p, deck: rest, discard: [top, ...p.discard] } : p
      ),
      log: pushLog(state.log, allyInfo.name, `🐾 Descarta "${tInfo?.name ?? top.code}" (${total} recursos)!`),
    };
    return total > 0 ? dealOrPromptDamage(next, player, allyInfo, total, catalog, { targetScope: "villain" }) : next;
  }

  return state;
}

export function applyAllyLeavesPlayTriggers(
  state: GameState,
  playerId: string,
  allyInst: CardInstance,
  allyInfo: CardData | undefined,
  catalog: CardCatalogIndex
): GameState {
  if (!allyInfo) return state;
  const code = allyInfo.code;
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return state;

  // Clea (09013): shuffle back into owner's deck when defeated!
  if (code === "09013") {
    return {
      ...state,
      players: state.players.map((p) =>
        p.id === playerId
          ? {
              ...p,
              discard: p.discard.filter((c) => c.uid !== allyInst.uid),
              deck: shuffle([...p.deck, { ...allyInst, exhausted: false, damage: 0, status: emptyStatus() }]),
            }
          : p
      ),
      log: pushLog(state.log, allyInfo.name, `🔮 En ser derrotada, es torna a barrejar al maço!`),
    };
  }

  // Major Victory (21053): ready friendly Guardian character!
  if (code === "21053") {
    return {
      ...state,
      players: state.players.map((p) => (p.id === playerId ? { ...p, identityExhausted: false } : p)),
      log: pushLog(state.log, allyInfo.name, `⚡ En ser derrotat, prepara el personatge Guardià!`),
    };
  }

  // Spider-Man Peter Parker (27017): discard top 3 encounter cards -> deal boost icons as dmg to villain!
  if (code === "27017" && state.villain) {
    const taken = state.villain.encounterDeck.slice(0, 3);
    const rest = state.villain.encounterDeck.slice(3);
    const icons = taken.reduce((s, c) => s + (catalog.byCode.get(c.code)?.boost ?? 0), 0);
    const next: GameState = {
      ...state,
      villain: {
        ...state.villain,
        encounterDeck: rest,
        encounterDiscard: [...taken.map((c) => ({ ...c, faceDown: false })), ...state.villain.encounterDiscard],
      },
      log: pushLog(state.log, allyInfo.name, `🕷️ Descarta ${taken.length} cartes d'encontre (${icons} ★)!`),
    };
    return icons > 0 ? dealOrPromptDamage(next, player, allyInfo, icons, catalog, { targetScope: "villain" }) : next;
  }

  // Ghost-Spider (27048): search deck for an identity-specific event -> hand!
  if (code === "27048") {
    const heroSet = catalog.byCode.get(player.heroCode)?.card_set_code;
    const matches = player.deck.filter((c) => {
      const ci = catalog.byCode.get(c.code);
      return ci?.type_code === "event" && (!heroSet || ci.card_set_code === heroSet);
    });
    if (matches.length === 0) return state;
    return enqueueModal(state, {
      id: uid("pcm"),
      playerId,
      cardCode: code,
      cardName: allyInfo.name,
      title: `🕷️ ${allyInfo.name}: Cerca 1 Esdeveniment d'Identitat`,
      subtitle: "Tria 1 esdeveniment específic d'identitat del maço per afegir-lo a la mà:",
      mode: "search_zone",
      sourceZone: "deck",
      cardUids: matches.map((c) => c.uid),
      minSelect: 1,
      maxSelect: 1,
      destination: "hand",
      effectKey: "pc_search_deck_to_hand",
    });
  }

  return state;
}

// ============================================================================
// PILLAR C2: SUPPORT ACTIVE ACTIONS & PASSIVE TRIGGERS
// ============================================================================

export function applySupportMinionDefeatTriggers(
  state: GameState,
  playerId: string | undefined
): GameState {
  if (!playerId) return state;
  let triggered = false;
  const players = state.players.map((p) => {
    if (p.id !== playerId) return p;
    const playArea = p.playArea.map((c) => {
      if (c.code === "06017") {
        triggered = true;
        return { ...c, counters: c.counters + 1 };
      }
      return c;
    });
    return { ...p, playArea };
  });
  if (!triggered) return state;
  return {
    ...state,
    players,
    log: pushLog(state.log, "Salón de los Héroes", `🏆 +1 comptador de Glòria per derrotar un sequaç!`),
  };
}

export function applySupportStartPlayerPhaseTriggers(state: GameState): GameState {
  let triggered = false;
  const players = state.players.map((p) => {
    const playArea = p.playArea.map((c) => {
      if (c.code === "03019") {
        triggered = true;
        return { ...c, counters: c.counters + 1 };
      }
      return c;
    });
    return { ...p, playArea };
  });
  if (!triggered) return state;
  return {
    ...state,
    players,
    log: pushLog(state.log, "Quinjet", `✈️ +1 comptador de Temps a Quinjet!`),
  };
}

export function triggerSupportActiveAction(
  state: GameState,
  playerId: string,
  cardUid: string,
  actionId: string,
  catalog: CardCatalogIndex
): GameState {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return state;
  const sup = player.playArea.find((c) => c.uid === cardUid);
  if (!sup) return state;
  const info = catalog.byCode.get(sup.code);
  const actions = getSupportActiveActions(info);
  const act = actions.find((a) => a.id === actionId);
  if (!info || !act) return state;

  if (act.formOnly === "hero" && player.isAlterEgo) return state;
  if (act.formOnly === "alter_ego" && !player.isAlterEgo) return state;
  if (act.requiresExhaust && sup.exhausted) return state;
  if (act.consumesCounter && sup.counters < act.consumesCounter) return state;

  const hasUsesKeyword = getUsesCount(info) > 0;
  const nextCounters = act.consumesCounter ? sup.counters - act.consumesCounter : sup.counters;
  const shouldDiscard = Boolean(act.discardsSelf || (hasUsesKeyword && act.consumesCounter && nextCounters <= 0));

  const applySelfCost = (st: GameState, extraCounterDelta = 0): GameState => ({
    ...st,
    players: st.players.map((p) => {
      if (p.id !== playerId) return p;
      if (shouldDiscard) {
        return {
          ...p,
          playArea: p.playArea.filter((c) => c.uid !== sup.uid),
          discard: [{ ...sup, exhausted: false, counters: 0 }, ...p.discard],
        };
      }
      return {
        ...p,
        playArea: p.playArea.map((c) =>
          c.uid === sup.uid
            ? {
                ...c,
                exhausted: act.requiresExhaust ? true : c.exhausted,
                counters: Math.max(0, nextCounters + extraCounterDelta),
              }
            : c
        ),
      };
    }),
  });

  switch (act.kind) {
    case "remove_threat": {
      const base = applySelfCost(state);
      const up = base.players.find((p) => p.id === playerId)!;
      return thwartOrPrompt(base, up, info, act.amount ?? 1);
    }

    case "deal_damage": {
      const base = applySelfCost(state);
      const up = base.players.find((p) => p.id === playerId)!;
      return dealOrPromptDamage(base, up, info, act.amount ?? 1, catalog);
    }

    case "heal_friendly": {
      const base = applySelfCost(state);
      const up = base.players.find((p) => p.id === playerId)!;
      const damagedAllies = up.playArea.filter(
        (c) => catalog.byCode.get(c.code)?.type_code === "ally" && c.damage > 0
      );
      if (damagedAllies.length === 0) {
        const nhp = Math.min(up.maxHp, up.hp + (act.amount ?? 2));
        return {
          ...base,
          players: base.players.map((p) => (p.id === playerId ? { ...p, hp: nhp } : p)),
          log: pushLog(base.log, info.name, `💚 Cura ${nhp - up.hp} PV a ${up.name} (${nhp}/${up.maxHp} PV)!`),
        };
      }
      return enqueueModal(base, {
        id: uid("pcm"),
        playerId,
        cardCode: info.code,
        cardName: info.name,
        title: `💚 ${info.name}: Curar ${act.amount ?? 2} de dany`,
        subtitle: "Tria quin personatge amic curar:",
        mode: "choose_option",
        effectKey: `pc_heal_friendly:${act.amount ?? 2}`,
        options: [
          { id: "identity", label: `🦸 ${up.name} (${up.hp}/${up.maxHp} PV)` },
          ...damagedAllies.map((a) => ({
            id: `ally:${a.uid}`,
            label: `🤝 ${catalog.byCode.get(a.code)?.name ?? a.code} (-${a.damage} dany)`,
          })),
        ],
      });
    }

    case "heal_and_clear_status": {
      const base = applySelfCost(state);
      const up = base.players.find((p) => p.id === playerId)!;
      const nhp = Math.min(up.maxHp, up.hp + (act.amount ?? 1));
      let nextStatus = { ...up.status };
      let cleared = "";
      if (nextStatus.stunned) {
        nextStatus.stunned = false;
        cleared = " i retira Atordit";
      } else if (nextStatus.confused) {
        nextStatus.confused = false;
        cleared = " i retira Confús";
      }
      return {
        ...base,
        players: base.players.map((p) => (p.id === playerId ? { ...p, hp: nhp, status: nextStatus } : p)),
        log: pushLog(base.log, info.name, `💚 Cura ${nhp - up.hp} PV${cleared} a ${up.name}!`),
      };
    }

    case "beat_cop_move": {
      if (!state.villain) return state;
      const base = applySelfCost(state, 1);
      const nt = Math.max(0, base.villain!.mainSchemeThreat - 1);
      return {
        ...base,
        villain: { ...base.villain!, mainSchemeThreat: nt },
        log: pushLog(
          base.log,
          info.name,
          `🚔 Mou 1 d'amenaça del Pla Principal a "${info.name}" (aquí: ${sup.counters + 1}, Pla: ${nt}/${base.villain!.mainSchemeThreshold}).`
        ),
      };
    }

    case "beat_cop_blast": {
      const dmg = sup.counters;
      const base = applySelfCost(state);
      const up = base.players.find((p) => p.id === playerId)!;
      if (dmg <= 0) return base;
      return dealOrPromptDamage(base, up, info, dmg, catalog, { targetScope: "minion" });
    }

    case "ready_ally": {
      const exhaustedAllies = player.playArea.filter(
        (c) => c.exhausted && catalog.byCode.get(c.code)?.type_code === "ally"
      );
      if (exhaustedAllies.length === 0) {
        return {
          ...state,
          log: pushLog(state.log, info.name, `⚠️ No tens cap aliat esgotat per preparar!`, "system"),
        };
      }
      const base = applySelfCost(state);
      if (exhaustedAllies.length === 1) {
        const a = exhaustedAllies[0];
        const aName = catalog.byCode.get(a.code)?.name ?? a.code;
        return {
          ...base,
          players: base.players.map((p) =>
            p.id === playerId
              ? { ...p, playArea: p.playArea.map((c) => (c.uid === a.uid ? { ...c, exhausted: false } : c)) }
              : p
          ),
          log: pushLog(base.log, info.name, `⚡ Prepara l'aliat "${aName}"!`),
        };
      }
      return enqueueModal(base, {
        id: uid("pcm"),
        playerId,
        cardCode: info.code,
        cardName: info.name,
        title: `⚡ ${info.name}: Preparar 1 Aliat`,
        subtitle: "Tria quin aliat esgotat vols preparar:",
        mode: "choose_option",
        effectKey: "pc_ready_ally",
        options: exhaustedAllies.map((a) => ({
          id: a.uid,
          label: `🤝 ${catalog.byCode.get(a.code)?.name ?? a.code}`,
        })),
      });
    }

    case "hall_of_heroes_draw": {
      const base = applySelfCost(state);
      const up = base.players.find((p) => p.id === playerId)!;
      const r = drawSimple(up, act.amount ?? 3, base.log, base.villain);
      return {
        ...base,
        players: base.players.map((p) => (p.id === playerId ? r.player : p)),
        villain: r.villain,
        log: pushLog(r.log, info.name, `🏆 Retira 3 comptadors de Glòria i roba 3 cartes!`),
      };
    }

    case "quinjet_deploy": {
      const eligible = player.hand.filter((c) => {
        const ci = catalog.byCode.get(c.code);
        return (
          ci?.type_code === "ally" &&
          hasTrait(ci, "avenger") &&
          (ci.cost ?? 0) <= sup.counters
        );
      });
      if (eligible.length === 0) {
        return {
          ...state,
          log: pushLog(
            state.log,
            info.name,
            `⚠️ No tens cap aliat Vengador a la mà amb cost ≤ ${sup.counters} comptadors de Temps!`,
            "system"
          ),
        };
      }
      return enqueueModal(state, {
        id: uid("pcm"),
        playerId,
        cardCode: info.code,
        cardName: info.name,
        title: `✈️ ${info.name}: Posar Aliat Vengador en joc`,
        subtitle: `Tria 1 aliat Vengador (cost ≤ ${sup.counters}) per posar-lo en joc de franc (descarta Quinjet):`,
        mode: "search_zone",
        sourceZone: "hand",
        cardUids: eligible.map((c) => c.uid),
        minSelect: 1,
        maxSelect: 1,
        destination: "playArea",
        effectKey: `pc_quinjet_deploy:${sup.uid}`,
      });
    }

    case "ronnie_williams": {
      const base = applySelfCost(state);
      return enqueueModal(base, {
        id: uid("pcm"),
        playerId,
        cardCode: info.code,
        cardName: info.name,
        title: `⚡ ${info.name}`,
        subtitle: "Tria una de les dues opcions:",
        mode: "choose_option",
        effectKey: "pc_ronnie_williams",
        options: [
          { id: "heal2", label: "💚 Curar 2 de dany a Riri Williams" },
          { id: "progress1", label: "⚡ +1 comptador de Progrés a Ironheart" },
        ],
      });
    }

    case "jessica_apt_search": {
      const base = applySelfCost(state);
      const up = base.players.find((p) => p.id === playerId)!;
      const top5 = up.deck.slice(0, 5);
      const aspectCards = top5.filter((c) => {
        const f = catalog.byCode.get(c.code)?.faction_code;
        return f === "aggression" || f === "justice" || f === "leadership" || f === "protection" || f === "pool";
      });
      if (aspectCards.length === 0) {
        return {
          ...base,
          players: base.players.map((p) => (p.id === playerId ? { ...p, deck: shuffle(p.deck) } : p)),
          log: pushLog(base.log, info.name, `Top 5: cap carta d'Aspecte trobada. Maço barrejat.`),
        };
      }
      return enqueueModal(base, {
        id: uid("pcm"),
        playerId,
        cardCode: info.code,
        cardName: info.name,
        title: `🔍 ${info.name}: Top 5 Carta d'Aspecte`,
        subtitle: "Tria 1 carta d'Aspecte per afegir-la a la mà (es barrejarà el maço):",
        mode: "peek_pick_one",
        sourceZone: "deck",
        cardUids: aspectCards.map((c) => c.uid),
        minSelect: 1,
        maxSelect: 1,
        destination: "hand",
        effectKey: "pc_search_deck_to_hand",
      });
    }

    case "agatha_peek": {
      const base = applySelfCost(state);
      const up = base.players.find((p) => p.id === playerId)!;
      const top3 = up.deck.slice(0, 3);
      if (top3.length === 0) return base;
      return enqueueModal(base, {
        id: uid("pcm"),
        playerId,
        cardCode: info.code,
        cardName: info.name,
        title: `🔮 ${info.name}: Top 3 del Maço`,
        subtitle: "Tria 1 carta per afegir-la a la mà (les altres van al fons del maço):",
        mode: "peek_pick_one",
        sourceZone: "deck",
        cardUids: top3.map((c) => c.uid),
        minSelect: 1,
        maxSelect: 1,
        destination: "hand",
        effectKey: "pc_peek_deck_pick_one",
      });
    }

    case "fertile_ground": {
      const base = applySelfCost(state);
      const up = base.players.find((p) => p.id === playerId)!;
      const nextGrowth = Math.min(10, (up.identityCounters ?? 0) + 1);
      const r = drawSimple({ ...up, identityCounters: nextGrowth, identityCounterLabel: "Creixement" }, 1, base.log, base.villain);
      return {
        ...base,
        players: base.players.map((p) => (p.id === playerId ? r.player : p)),
        villain: r.villain,
        log: pushLog(r.log, info.name, `🌱 +1 Creixement (${nextGrowth}/10) i roba 1 carta!`),
      };
    }

    case "project_rebirth": {
      const base = applySelfCost(state);
      return enqueueModal(base, {
        id: uid("pcm"),
        playerId,
        cardCode: info.code,
        cardName: info.name,
        title: `🧪 ${info.name}`,
        subtitle: "Tria una de les dues opcions:",
        mode: "choose_option",
        effectKey: "pc_project_rebirth",
        options: [
          { id: "draw1", label: "🃏 Robar 1 carta" },
          { id: "heal3", label: "💚 Curar 3 de dany a Flash Thompson" },
        ],
      });
    }

    case "safe_house_29": {
      const preps = player.discard.filter((c) => hasTrait(catalog.byCode.get(c.code), "preparation"));
      if (preps.length === 0) return state;
      const base = applySelfCost(state);
      return enqueueModal(base, {
        id: uid("pcm"),
        playerId,
        cardCode: info.code,
        cardName: info.name,
        title: `🕵️ ${info.name}: Recuperar Preparació`,
        subtitle: "Tria 1 carta [[Preparación]] del descart per afegir-la a la mà:",
        mode: "search_zone",
        sourceZone: "discard",
        cardUids: preps.map((c) => c.uid),
        minSelect: 1,
        maxSelect: 1,
        destination: "hand",
        effectKey: "pc_search_discard_to_hand",
      });
    }

    case "conditioning_room": {
      const base = applySelfCost(state);
      const up = base.players.find((p) => p.id === playerId)!;
      // Bottommost attack or thwart event in discard (discard[discard.length - 1] is oldest/bottom!)
      let foundIdx = -1;
      for (let i = up.discard.length - 1; i >= 0; i--) {
        const ci = catalog.byCode.get(up.discard[i].code);
        if (ci?.type_code === "event" && (hasTrait(ci, "attack") || hasTrait(ci, "thwart"))) {
          foundIdx = i;
          break;
        }
      }
      const nhp = Math.min(up.maxHp, up.hp + 1);
      if (foundIdx < 0) {
        return {
          ...base,
          players: base.players.map((p) => (p.id === playerId ? { ...p, hp: nhp } : p)),
          log: pushLog(base.log, info.name, `💚 Cura 1 PV (${nhp}/${up.maxHp}). Cap esdeveniment d'Atac/Intervenció al descart.`),
        };
      }
      const picked = up.discard[foundIdx];
      const nextDisc = up.discard.filter((_, idx) => idx !== foundIdx);
      return {
        ...base,
        players: base.players.map((p) =>
          p.id === playerId ? { ...p, hp: nhp, discard: nextDisc, hand: [...p.hand, picked] } : p
        ),
        log: pushLog(
          base.log,
          info.name,
          `♻️ Recupera "${catalog.byCode.get(picked.code)?.name}" a la mà i cura 1 PV (${nhp}/${up.maxHp})!`
        ),
      };
    }

    case "aamir_khan": {
      if (player.discard.length === 0) return state;
      const base = applySelfCost(state);
      return enqueueModal(base, {
        id: uid("pcm"),
        playerId,
        cardCode: info.code,
        cardName: info.name,
        title: `♻️ ${info.name}: 1 del Descart al fons del maço + Robar 1`,
        subtitle: "Tria 1 carta del descart per posar-la al fons del maço i robar 1 carta:",
        mode: "search_zone",
        sourceZone: "discard",
        cardUids: player.discard.map((c) => c.uid),
        minSelect: 1,
        maxSelect: 1,
        destination: "deck_top",
        effectKey: "pc_aamir_khan",
      });
    }

    case "sanctum_sanctorum": {
      const spells = player.discard.filter((c) => hasTrait(catalog.byCode.get(c.code), "spell"));
      if (spells.length === 0) return state;
      const base = applySelfCost(state);
      return enqueueModal(base, {
        id: uid("pcm"),
        playerId,
        cardCode: info.code,
        cardName: info.name,
        title: `🔮 ${info.name}: Barrejar Encanteri + Robar 1`,
        subtitle: "Tria 1 carta [[Hechizo]] del descart per barrejar-la al maço i robar 1 carta:",
        mode: "search_zone",
        sourceZone: "discard",
        cardUids: spells.map((c) => c.uid),
        minSelect: 1,
        maxSelect: 1,
        destination: "deck_shuffle",
        effectKey: "pc_shuffle_discard_to_deck:draw1",
      });
    }

    case "serval_industries": {
      const qsCards = player.discard.filter((c) => catalog.byCode.get(c.code)?.card_set_code === "quicksilver");
      if (qsCards.length === 0) return state;
      const base = applySelfCost(state);
      return enqueueModal(base, {
        id: uid("pcm"),
        playerId,
        cardCode: info.code,
        cardName: info.name,
        title: `♻️ ${info.name}: Barrejar fins a 2 cartes de Mercurio`,
        subtitle: "Tria fins a 2 cartes de Mercurio del descart per barrejar-les al maço:",
        mode: "search_zone",
        sourceZone: "discard",
        cardUids: qsCards.map((c) => c.uid),
        minSelect: 1,
        maxSelect: Math.min(2, qsCards.length),
        destination: "deck_shuffle",
        effectKey: "pc_shuffle_discard_to_deck",
      });
    }

    case "citt_ready": {
      const totalPool =
        player.resourcePool.energy +
        player.resourcePool.physical +
        player.resourcePool.mental +
        player.resourcePool.wild;
      if (totalPool < 2) {
        return {
          ...state,
          log: pushLog(state.log, info.name, `⚠️ Necessites 2 recursos a la reserva per activar C.I.T.T.!`, "system"),
        };
      }
      let p1 = consumeOnePoolResource(player.resourcePool, "any")!;
      p1 = consumeOnePoolResource(p1, "any")!;
      const base = applySelfCost(state);
      return {
        ...base,
        players: base.players.map((p) =>
          p.id === playerId ? { ...p, resourcePool: p1, identityExhausted: false } : p
        ),
        log: pushLog(base.log, info.name, `⚡ Gasta 2 recursos i prepara el personatge Guardià!`),
      };
    }

    case "munitions_load": {
      const base = applySelfCost(state, 2);
      return {
        ...base,
        log: pushLog(base.log, info.name, `🔫 +2 comptadors de munició a Búnker de municiones (total: ${sup.counters + 2}).`),
      };
    }

    case "munitions_transfer": {
      if (sup.counters <= 0) return state;
      const moved = sup.counters;
      const base: GameState = {
        ...state,
        players: state.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                identityCounters: (p.identityCounters ?? 0) + moved,
                identityCounterLabel: "Munició",
                playArea: p.playArea.map((c) =>
                  c.uid === sup.uid ? { ...c, exhausted: true, counters: 0 } : c
                ),
              }
            : p
        ),
        log: pushLog(state.log, info.name, `🔫 Transfereix ${moved} comptadors de munició a Máquina de Guerra!`),
      };
      return base;
    }

    case "soul_world_heal": {
      const base = applySelfCost(state);
      return {
        ...base,
        players: base.players.map((p) => (p.id === playerId ? { ...p, hp: p.maxHp } : p)),
        log: pushLog(base.log, info.name, `💚 Cura TOTS els punts de dany (${player.maxHp}/${player.maxHp} PV)!`),
      };
    }

    case "defensive_training": {
      const protEvents = player.discard.filter((c) => {
        const ci = catalog.byCode.get(c.code);
        return ci?.type_code === "event" && ci?.faction_code === "protection";
      });
      if (protEvents.length === 0) return state;
      const base = applySelfCost(state);
      return enqueueModal(base, {
        id: uid("pcm"),
        playerId,
        cardCode: info.code,
        cardName: info.name,
        title: `🛡️ ${info.name}: Barrejar Esdeveniment de Protecció`,
        subtitle: "Tria 1 esdeveniment de Protecció del descart per barrejar-lo al maço:",
        mode: "search_zone",
        sourceZone: "discard",
        cardUids: protEvents.map((c) => c.uid),
        minSelect: 1,
        maxSelect: 1,
        destination: "deck_shuffle",
        effectKey: "pc_shuffle_discard_to_deck",
      });
    }
  }
}

// ============================================================================
// PILLAR C3: SPECIAL / DYNAMIC / SEARCH / RECYCLE / BUFF EVENTS (PART 2A)
// ============================================================================

export function applySpecialPlayerEvent(
  state: GameState,
  playerId: string,
  eventCard: CardData,
  paidResources: ResourcePool,
  heroEffectiveStats: { thwart: number; attack: number; defense: number },
  catalog: CardCatalogIndex
): { handled: boolean; state: GameState; triggerVillainAttackForPlayerId?: string } {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return { handled: false, state };
  const code = eventCard.code;

  // 1. "Think Fast!" (19031): Take 1 damage. Confuse the villain.
  if (code === "19031" && state.villain) {
    const nhp = Math.max(0, player.hp - 1);
    return {
      handled: true,
      state: {
        ...state,
        players: state.players.map((p) => (p.id === playerId ? { ...p, hp: nhp } : p)),
        villain: { ...state.villain, status: { ...state.villain.status, confused: true } },
        log: pushLog(
          state.log,
          eventCard.name,
          `🌀 ${player.name} rep 1 de dany (${nhp}/${player.maxHp} PV) i CONFON ${state.villain.setName}!`
        ),
      },
    };
  }

  // 2. Gamma Slam (01021): Deal min(15, maxHp - hp) damage to an enemy!
  if (code === "01021" && state.villain) {
    const dmg = Math.min(15, Math.max(0, player.maxHp - player.hp));
    if (dmg <= 0) {
      return {
        handled: true,
        state: {
          ...state,
          log: pushLog(state.log, eventCard.name, `0 dany sofert → 0 de dany infligit.`),
        },
      };
    }
    return {
      handled: true,
      state: dealOrPromptDamage(state, player, eventCard, dmg, catalog, {
        isAttack: true,
        note: `Apisonadora gamma: ${dmg} dany (= dany sofert)`,
      }),
    };
  }

  // 3. Go All Out (29017): Exhaust your hero -> deal THW+ATK+DEF damage to an enemy!
  if (code === "29017" && state.villain) {
    const dmg = heroEffectiveStats.thwart + heroEffectiveStats.attack + heroEffectiveStats.defense;
    const exhState: GameState = {
      ...state,
      players: state.players.map((p) => (p.id === playerId ? { ...p, identityExhausted: true } : p)),
    };
    const up = exhState.players.find((p) => p.id === playerId)!;
    return {
      handled: true,
      state: dealOrPromptDamage(exhState, up, eventCard, dmg, catalog, {
        isAttack: true,
        note: `Atacar con todo: ${heroEffectiveStats.thwart}+${heroEffectiveStats.attack}+${heroEffectiveStats.defense} = ${dmg} dany!`,
      }),
    };
  }

  // 4. Thunderclap (10005): Choose up to 3 different enemies -> deal 3 damage to each!
  if (code === "10005" && state.villain) {
    // Auto-hit Villain + up to 2 engaged minions (most common case!)
    let next = state;
    let hitsLeft = 3;
    // Hit villain
    next = dealOrPromptDamage(next, player, eventCard, 3, catalog, { targetScope: "villain" });
    hitsLeft -= 1;
    // Hit up to 2 minions
    const defeated: CardInstance[] = [];
    let nextLog = next.log;
    const nextPlayers = next.players.map((p) => {
      const kept: CardInstance[] = [];
      for (const m of p.engagedMinions) {
        if (hitsLeft > 0) {
          hitsLeft -= 1;
          const mInfo = catalog.byCode.get(m.code);
          const mName = m.faceDown ? "Dron" : mInfo?.name ?? m.code;
          const maxHp = m.faceDown ? 1 : mInfo?.health ?? 3;
          if (m.status.tough) {
            kept.push({ ...m, status: { ...m.status, tough: false } });
            nextLog = pushLog(nextLog, eventCard.name, `"${mName}" absorbeix 3 de dany amb DUR!`);
          } else {
            const nd = m.damage + 3;
            if (nd >= maxHp) {
              defeated.push({ ...m, damage: 0, faceDown: false, status: emptyStatus() });
              nextLog = pushLog(nextLog, eventCard.name, `fa 3 de dany a "${mName}" i el derrota!`);
            } else {
              kept.push({ ...m, damage: nd });
              nextLog = pushLog(nextLog, eventCard.name, `fa 3 de dany a "${mName}" (${nd}/${maxHp}).`);
            }
          }
        } else {
          kept.push(m);
        }
      }
      return { ...p, engagedMinions: kept };
    });
    return {
      handled: true,
      state: {
        ...next,
        players: nextPlayers,
        villain: {
          ...next.villain!,
          encounterDiscard: [...defeated, ...next.villain!.encounterDiscard],
        },
        log: nextLog,
      },
    };
  }

  // 5. Lightning Strike (06006): Spend X [energy] -> deal X dmg to villain & each engaged minion (piercing if Aerial!)
  if (code === "06006" && state.villain) {
    const xEnergy = Math.max(1, paidResources.energy + paidResources.wild);
    const isAerial =
      hasTrait(catalog.byCode.get(player.heroCode), "aerial") ||
      player.playArea.some((c) => cardGrantsAerial(catalog.byCode.get(c.code)));
    return {
      handled: true,
      state: dealDirectDamageAllEnemies(state, xEnergy, `${eventCard.name} (${xEnergy} ⚡)`, catalog, {
        piercing: isAerial,
        onlyEngagedOfPlayerId: playerId,
      }),
    };
  }

  // 6. Toe to Toe (10015): Enemy attacks you + deal 5 damage to that enemy!
  if (code === "10015" && state.villain) {
    const next = dealOrPromptDamage(state, player, eventCard, 5, catalog, {
      isAttack: true,
      note: "Cara a cara: l'enemic t'ataca i rep 5 de dany!",
    });
    return { handled: true, state: next, triggerVillainAttackForPlayerId: playerId };
  }

  // 7. Magic Attack (21043): Discard up to 5 cards from top of deck -> deal 1 dmg per card!
  if (code === "21043" && state.villain) {
    const count = Math.min(5, player.deck.length);
    const milled = player.deck.slice(0, count);
    const rest = player.deck.slice(count);
    const milledState: GameState = {
      ...state,
      players: state.players.map((p) =>
        p.id === playerId ? { ...p, deck: rest, discard: [...milled.reverse(), ...p.discard] } : p
      ),
      log: pushLog(state.log, eventCard.name, `✨ Descarta ${count} cartes del maço → ${count} de dany!`),
    };
    const up = milledState.players.find((p) => p.id === playerId)!;
    return {
      handled: true,
      state: count > 0 ? dealOrPromptDamage(milledState, up, eventCard, count, catalog, { isAttack: true }) : milledState,
    };
  }

  // 8. Zone of Silence (21050): Discard up to 4 cards from top of deck -> remove 1 threat per card!
  if (code === "21050" && state.villain) {
    const count = Math.min(4, player.deck.length);
    const milled = player.deck.slice(0, count);
    const rest = player.deck.slice(count);
    const milledState: GameState = {
      ...state,
      players: state.players.map((p) =>
        p.id === playerId ? { ...p, deck: rest, discard: [...milled.reverse(), ...p.discard] } : p
      ),
      log: pushLog(state.log, eventCard.name, `✨ Descarta ${count} cartes del maço → -${count} amenaça!`),
    };
    const up = milledState.players.find((p) => p.id === playerId)!;
    return {
      handled: true,
      state: count > 0 ? thwartOrPrompt(milledState, up, eventCard, count, { isThwart: true }) : milledState,
    };
  }

  // 9. Make the Call (01071): Choose an ally in ANY player's discard pile -> put into play under your control!
  if (code === "01071") {
    const allyOpts = state.players.flatMap((p) =>
      p.discard
        .filter((c) => catalog.byCode.get(c.code)?.type_code === "ally")
        .map((c) => ({
          id: `${p.id}:${c.uid}`,
          label: `🤝 ${catalog.byCode.get(c.code)?.name ?? c.code} (Cost ${
            catalog.byCode.get(c.code)?.cost ?? 0
          }) — Descart de ${p.name}`,
        }))
    );
    if (allyOpts.length === 0) {
      return {
        handled: true,
        state: { ...state, log: pushLog(state.log, eventCard.name, `Cap aliat a cap descart!`, "system") },
      };
    }
    return {
      handled: true,
      state: enqueueModal(state, {
        id: uid("pcm"),
        playerId,
        cardCode: code,
        cardName: eventCard.name,
        title: `📞 ${eventCard.name}: Posar 1 Aliat del Descart en joc`,
        subtitle: "Tria qualsevol aliat del descart de qualsevol jugador (recorda pagar el seu cost):",
        mode: "choose_option",
        effectKey: "pc_make_the_call",
        options: allyOpts,
      }),
    };
  }

  // 10. Quantum Magic (21040): Choose ANY card in your discard pile -> add to hand!
  if (code === "21040") {
    const elig = player.discard.filter((c) => c.code !== "21040");
    if (elig.length === 0) return { handled: true, state };
    return {
      handled: true,
      state: enqueueModal(state, {
        id: uid("pcm"),
        playerId,
        cardCode: code,
        cardName: eventCard.name,
        title: `✨ ${eventCard.name}: Recuperar 1 carta del Descart`,
        subtitle: "Tria qualsevol carta del teu descart per afegir-la a la mà:",
        mode: "search_zone",
        sourceZone: "discard",
        cardUids: elig.map((c) => c.uid),
        minSelect: 1,
        maxSelect: 1,
        destination: "hand",
        effectKey: "pc_search_discard_to_hand",
      }),
    };
  }

  // 11. Plan of Attack (18013): Search top 4 (7 in AE!) for an Attack event -> hand & shuffle!
  if (code === "18013") {
    const n = player.isAlterEgo ? 7 : 4;
    const topN = player.deck.slice(0, n);
    const atkEvents = topN.filter((c) => {
      const ci = catalog.byCode.get(c.code);
      return ci?.type_code === "event" && hasTrait(ci, "attack");
    });
    if (atkEvents.length === 0) {
      return {
        handled: true,
        state: {
          ...state,
          players: state.players.map((p) => (p.id === playerId ? { ...p, deck: shuffle(p.deck) } : p)),
          log: pushLog(state.log, eventCard.name, `Top ${n}: cap esdeveniment d'Atac trobat. Maço barrejat.`),
        },
      };
    }
    return {
      handled: true,
      state: enqueueModal(state, {
        id: uid("pcm"),
        playerId,
        cardCode: code,
        cardName: eventCard.name,
        title: `📋 ${eventCard.name}: Top ${n} Esdeveniment d'Atac`,
        subtitle: "Tria 1 esdeveniment d'Atac per afegir-lo a la mà (es barrejarà el maço):",
        mode: "peek_pick_one",
        sourceZone: "deck",
        cardUids: atkEvents.map((c) => c.uid),
        minSelect: 1,
        maxSelect: 1,
        destination: "hand",
        effectKey: "pc_search_deck_to_hand",
      }),
    };
  }

  // 12. Assess the Situation (12033): +1 hand size until end of phase!
  if (code === "12033") {
    return {
      handled: true,
      state: {
        ...state,
        players: state.players.map((p) =>
          p.id === playerId ? { ...p, tempHandSizeBonus: (p.tempHandSizeBonus ?? 0) + 1 } : p
        ),
        log: pushLog(state.log, eventCard.name, `🃏 +1 mida de mà fins a final de fase per a ${player.name}!`),
      },
    };
  }

  // 13. Inspiring Presence (10030): Heal 1 damage from an ally and ready it!
  if (code === "10030") {
    const allies = player.playArea.filter((c) => catalog.byCode.get(c.code)?.type_code === "ally");
    if (allies.length === 0) return { handled: true, state };
    if (allies.length === 1) {
      const a = allies[0];
      const aName = catalog.byCode.get(a.code)?.name ?? a.code;
      return {
        handled: true,
        state: {
          ...state,
          players: state.players.map((p) =>
            p.id === playerId
              ? {
                  ...p,
                  playArea: p.playArea.map((c) =>
                    c.uid === a.uid ? { ...c, exhausted: false, damage: Math.max(0, c.damage - 1) } : c
                  ),
                }
              : p
          ),
          log: pushLog(state.log, eventCard.name, `⚡ Cura 1 de dany i prepara l'aliat "${aName}"!`),
        },
      };
    }
    return {
      handled: true,
      state: enqueueModal(state, {
        id: uid("pcm"),
        playerId,
        cardCode: code,
        cardName: eventCard.name,
        title: `⚡ ${eventCard.name}: Curar 1 i Preparar Aliat`,
        subtitle: "Tria quin aliat curar 1 de dany i preparar:",
        mode: "choose_option",
        effectKey: "pc_inspiring_presence",
        options: allies.map((a) => ({
          id: a.uid,
          label: `🤝 ${catalog.byCode.get(a.code)?.name ?? a.code} (${a.damage} dany${a.exhausted ? ", esgotat" : ""})`,
        })),
      }),
    };
  }

  // 14. Blaze of Glory (17015): Each Guardian character gets +2 THW and +2 ATK this phase!
  if (code === "17015") {
    return {
      handled: true,
      state: {
        ...state,
        players: state.players.map((p) => {
          const isGuardHero = hasTrait(catalog.byCode.get(p.heroCode), "guardian");
          return {
            ...p,
            roundHeroStatBonus: isGuardHero ? (p.roundHeroStatBonus ?? 0) + 2 : p.roundHeroStatBonus,
            playArea: p.playArea.map((c) =>
              catalog.byCode.get(c.code)?.type_code === "ally" && hasTrait(catalog.byCode.get(c.code), "guardian")
                ? { ...c, tempAtkBonus: (c.tempAtkBonus ?? 0) + 2, tempThwBonus: (c.tempThwBonus ?? 0) + 2 }
                : c
            ),
          };
        }),
        log: pushLog(state.log, eventCard.name, `🔥 Heroísmo suicida: cada personatge Guardià guanya +2 INT i +2 ATC aquesta fase!`),
      },
    };
  }

  // 15. Wakanda Forever! (01043a/b/c/d & 51005): Activate EVERY Black Panther upgrade in play in sequence!
  if ((code.startsWith("01043") || code === "51005" || (eventCard.real_name || "").toLowerCase() === "wakanda forever!") && state.villain) {
    const bpCodes = ["01046", "01047", "01048", "01049", "51011", "51013"]; // Energy Daggers, Panther Claws, Tactical Genius, Vibranium Suit
    const bpUpgrades = player.playArea.filter((c) => bpCodes.includes(c.code));
    if (bpUpgrades.length === 0) {
      return {
        handled: true,
        state: { ...state, log: pushLog(state.log, eventCard.name, `Cap millora de Pantera Negra en joc!`, "system") },
      };
    }
    let next = state;
    const lastIdx = bpUpgrades.length - 1;
    bpUpgrades.forEach((u, idx) => {
      const isLast = idx === lastIdx;
      const curP = next.players.find((p) => p.id === playerId)!;
      if (u.code === "01046") {
        // Energy Daggers: 1 dmg to each enemy (2 if last!)
        next = dealDirectDamageAllEnemies(next, isLast ? 2 : 1, `Dagas de energía (${isLast ? "última!" : "seq"})`, catalog);
      } else if (u.code === "01047" || u.code === "51011") {
        // Panther Claws: 2 dmg to enemy (4 if last!)
        next = dealOrPromptDamage(next, curP, catalog.byCode.get(u.code)!, isLast ? 4 : 2, catalog, { targetScope: "villain" });
      } else if (u.code === "01048") {
        // Tactical Genius: remove 1 threat (2 if last!)
        next = thwartOrPrompt(next, curP, catalog.byCode.get(u.code)!, isLast ? 2 : 1);
      } else if (u.code === "01049" || u.code === "51013") {
        // Vibranium Suit: move 1 dmg from BP to enemy (2 if last!)
        const amt = Math.min(isLast ? 2 : 1, curP.maxHp - curP.hp);
        if (amt > 0) {
          next = {
            ...next,
            players: next.players.map((p) => (p.id === playerId ? { ...p, hp: Math.min(p.maxHp, p.hp + amt) } : p)),
            log: pushLog(next.log, "Traje de vibránium", `💚 Absorbeix i retorna ${amt} de dany!`),
          };
          next = dealOrPromptDamage(next, curP, catalog.byCode.get(u.code)!, amt, catalog, { targetScope: "villain" });
        }
      }
    });
    return {
      handled: true,
      state: {
        ...next,
        log: pushLog(next.log, eventCard.name, `🐾 ¡Wakanda por siempre! Activades ${bpUpgrades.length} millores de Pantera Negra!`),
      },
    };
  }

  return { handled: false, state };
}

// ============================================================================
// MODAL RESOLVER FOR ALL ONADA C PLAYER CARD MODALS (pc_*)
// ============================================================================

export function isPlayerCardModalKey(effectKey?: string): boolean {
  return Boolean(effectKey && effectKey.startsWith("pc_"));
}

export function resolvePlayerCardModal(
  state: GameState,
  payload: { selectedUids?: string[]; optionId?: string },
  catalog: CardCatalogIndex
): GameState {
  const modal = state.pendingIdentityModal;
  if (!modal || !isPlayerCardModalKey(modal.effectKey)) return state;
  const player = state.players.find((p) => p.id === modal.playerId);
  const base = popNextModal(state);
  if (!player) return base;
  const key = modal.effectKey!;
  const cardInfo = catalog.byCode.get(modal.cardCode);

  // 1. Nick Fury choice
  if (key === "pc_nick_fury") {
    if (payload.optionId === "draw3") {
      const r = drawSimple(player, 3, base.log, base.villain);
      return {
        ...base,
        players: base.players.map((p) => (p.id === player.id ? r.player : p)),
        villain: r.villain,
        log: pushLog(r.log, modal.cardName, `🃏 Nick Furia: roba 3 cartes!`),
      };
    }
    if (payload.optionId === "dmg4" && cardInfo) {
      return dealOrPromptDamage(base, player, cardInfo, 4, catalog);
    }
    if (payload.optionId === "thw2" && cardInfo) {
      return thwartOrPrompt(base, player, cardInfo, 2);
    }
    return base;
  }

  // 2. Search deck (or deck+discard) -> add to hand & shuffle deck
  if (key === "pc_search_deck_to_hand") {
    const pickUid = payload.selectedUids?.[0];
    if (!pickUid) return base;
    const fromDeck = player.deck.find((c) => c.uid === pickUid);
    const fromDisc = !fromDeck ? player.discard.find((c) => c.uid === pickUid) : undefined;
    const picked = fromDeck ?? fromDisc;
    if (!picked) return base;
    const pName = catalog.byCode.get(picked.code)?.name ?? picked.code;
    return {
      ...base,
      players: base.players.map((p) =>
        p.id === player.id
          ? {
              ...p,
              deck: shuffle(p.deck.filter((c) => c.uid !== pickUid)),
              discard: p.discard.filter((c) => c.uid !== pickUid),
              hand: [...p.hand, { ...picked, faceDown: false }],
            }
          : p
      ),
      log: pushLog(base.log, modal.cardName, `🔍 Afegeix "${pName}" a la mà i barreja el maço!`),
    };
  }

  // 3. Peek deck top 3 -> pick 1 to hand, rest to bottom (Agatha Harkness)
  if (key === "pc_peek_deck_pick_one") {
    const pickUid = payload.selectedUids?.[0];
    if (!pickUid) return base;
    const topIds = new Set(modal.cardUids ?? []);
    const picked = player.deck.find((c) => c.uid === pickUid);
    if (!picked) return base;
    const restOfPeek = player.deck.filter((c) => topIds.has(c.uid) && c.uid !== pickUid);
    const remaining = player.deck.filter((c) => !topIds.has(c.uid));
    return {
      ...base,
      players: base.players.map((p) =>
        p.id === player.id
          ? { ...p, deck: [...remaining, ...restOfPeek], hand: [...p.hand, { ...picked, faceDown: false }] }
          : p
      ),
      log: pushLog(
        base.log,
        modal.cardName,
        `🔮 Afegeix "${catalog.byCode.get(picked.code)?.name}" a la mà i posa la resta al fons del maço.`
      ),
    };
  }

  // 4. Heimdall: discard 1 of top 3 encounter cards
  if (key === "pc_heimdall_encounter" && base.villain) {
    const pickUid = payload.selectedUids?.[0];
    if (!pickUid) return base;
    const picked = base.villain.encounterDeck.find((c) => c.uid === pickUid);
    if (!picked) return base;
    return {
      ...base,
      villain: {
        ...base.villain,
        encounterDeck: base.villain.encounterDeck.filter((c) => c.uid !== pickUid),
        encounterDiscard: [{ ...picked, faceDown: false }, ...base.villain.encounterDiscard],
      },
      log: pushLog(
        base.log,
        modal.cardName,
        `👁️ Descarta "${catalog.byCode.get(picked.code)?.name ?? picked.code}" del maço d'encontres!`
      ),
    };
  }

  // 5. Angela: put chosen encounter minion into play engaged with you & shuffle encounter deck
  if (key === "pc_angela_minion" && base.villain) {
    const pickUid = payload.selectedUids?.[0];
    if (!pickUid) return base;
    const picked = base.villain.encounterDeck.find((c) => c.uid === pickUid);
    if (!picked) return base;
    const mInfo = catalog.byCode.get(picked.code);
    const minionInst: CardInstance = {
      ...picked,
      faceDown: false,
      damage: 0,
      status: { ...emptyStatus(), tough: hasToughnessKeyword(mInfo) },
    };
    return {
      ...base,
      villain: {
        ...base.villain,
        encounterDeck: shuffle(base.villain.encounterDeck.filter((c) => c.uid !== pickUid)),
      },
      players: base.players.map((p) =>
        p.id === player.id ? { ...p, engagedMinions: [...p.engagedMinions, minionInst] } : p
      ),
      log: pushLog(base.log, modal.cardName, `⚔️ Posa el sequaç "${mInfo?.name ?? picked.code}" en joc enfrontat a ${player.name}!`),
    };
  }

  // 6. Search discard -> add to hand
  if (key === "pc_search_discard_to_hand") {
    const pickUid = payload.selectedUids?.[0];
    if (!pickUid) return base;
    const picked = player.discard.find((c) => c.uid === pickUid);
    if (!picked) return base;
    return {
      ...base,
      players: base.players.map((p) =>
        p.id === player.id
          ? {
              ...p,
              discard: p.discard.filter((c) => c.uid !== pickUid),
              hand: [...p.hand, { ...picked, faceDown: false }],
            }
          : p
      ),
      log: pushLog(base.log, modal.cardName, `♻️ Recupera "${catalog.byCode.get(picked.code)?.name}" del descart a la mà!`),
    };
  }

  // 7. Vision +2 THW or +2 ATK
  if (key.startsWith("pc_vision_boost:")) {
    const allyUid = key.slice("pc_vision_boost:".length);
    const isThw = payload.optionId === "thw";
    return {
      ...base,
      players: base.players.map((p) =>
        p.id === player.id
          ? {
              ...p,
              playArea: p.playArea.map((c) =>
                c.uid === allyUid
                  ? isThw
                    ? { ...c, tempThwBonus: (c.tempThwBonus ?? 0) + 2 }
                    : { ...c, tempAtkBonus: (c.tempAtkBonus ?? 0) + 2 }
                  : c
              ),
            }
          : p
      ),
      log: pushLog(base.log, modal.cardName, `⚡ Visión guanya ${isThw ? "+2 INT" : "+2 ATC"} aquesta fase!`),
    };
  }

  // 8. Ready an ally (Command Team)
  if (key === "pc_ready_ally" && payload.optionId) {
    const aUid = payload.optionId;
    const a = player.playArea.find((c) => c.uid === aUid);
    return {
      ...base,
      players: base.players.map((p) =>
        p.id === player.id
          ? { ...p, playArea: p.playArea.map((c) => (c.uid === aUid ? { ...c, exhausted: false } : c)) }
          : p
      ),
      log: pushLog(base.log, modal.cardName, `⚡ Prepara l'aliat "${a ? catalog.byCode.get(a.code)?.name : "Aliat"}"!`),
    };
  }

  // 9. Heal friendly character (Med Team)
  if (key.startsWith("pc_heal_friendly:") && payload.optionId) {
    const amt = parseInt(key.slice("pc_heal_friendly:".length), 10) || 2;
    if (payload.optionId === "identity") {
      const nhp = Math.min(player.maxHp, player.hp + amt);
      return {
        ...base,
        players: base.players.map((p) => (p.id === player.id ? { ...p, hp: nhp } : p)),
        log: pushLog(base.log, modal.cardName, `💚 Cura ${nhp - player.hp} PV a ${player.name} (${nhp}/${player.maxHp} PV)!`),
      };
    }
    if (payload.optionId.startsWith("ally:")) {
      const aUid = payload.optionId.slice(5);
      const a = player.playArea.find((c) => c.uid === aUid);
      return {
        ...base,
        players: base.players.map((p) =>
          p.id === player.id
            ? {
                ...p,
                playArea: p.playArea.map((c) =>
                  c.uid === aUid ? { ...c, damage: Math.max(0, c.damage - amt) } : c
                ),
              }
            : p
        ),
        log: pushLog(base.log, modal.cardName, `💚 Cura ${amt} de dany a "${a ? catalog.byCode.get(a.code)?.name : "Aliat"}"!`),
      };
    }
    return base;
  }

  // 10. Ronnie Williams
  if (key === "pc_ronnie_williams") {
    if (payload.optionId === "progress1") {
      const nextCnt = (player.identityCounters ?? 0) + 1;
      return {
        ...base,
        players: base.players.map((p) =>
          p.id === player.id ? { ...p, identityCounters: nextCnt, identityCounterLabel: "Progrés" } : p
        ),
        log: pushLog(base.log, modal.cardName, `⚡ +1 comptador de Progrés a Ironheart (total: ${nextCnt})!`),
      };
    }
    const nhp = Math.min(player.maxHp, player.hp + 2);
    return {
      ...base,
      players: base.players.map((p) => (p.id === player.id ? { ...p, hp: nhp } : p)),
      log: pushLog(base.log, modal.cardName, `💚 Cura ${nhp - player.hp} PV a ${player.name} (${nhp}/${player.maxHp} PV)!`),
    };
  }

  // 11. Project Rebirth 2.0
  if (key === "pc_project_rebirth") {
    if (payload.optionId === "draw1") {
      const r = drawSimple(player, 1, base.log, base.villain);
      return {
        ...base,
        players: base.players.map((p) => (p.id === player.id ? r.player : p)),
        villain: r.villain,
        log: pushLog(r.log, modal.cardName, `🃏 Roba 1 carta!`),
      };
    }
    const nhp = Math.min(player.maxHp, player.hp + 3);
    return {
      ...base,
      players: base.players.map((p) => (p.id === player.id ? { ...p, hp: nhp } : p)),
      log: pushLog(base.log, modal.cardName, `💚 Cura ${nhp - player.hp} PV (${nhp}/${player.maxHp} PV)!`),
    };
  }

  // 12. Aamir Khan (1 discard -> bottom of deck + draw 1)
  if (key === "pc_aamir_khan") {
    const pickUid = payload.selectedUids?.[0];
    if (!pickUid) return base;
    const picked = player.discard.find((c) => c.uid === pickUid);
    if (!picked) return base;
    const updatedP: PlayerState = {
      ...player,
      discard: player.discard.filter((c) => c.uid !== pickUid),
      deck: [...player.deck, { ...picked, exhausted: false }],
    };
    const r = drawSimple(updatedP, 1, base.log, base.villain);
    return {
      ...base,
      players: base.players.map((p) => (p.id === player.id ? r.player : p)),
      villain: r.villain,
      log: pushLog(r.log, modal.cardName, `♻️ Posa "${catalog.byCode.get(picked.code)?.name}" al fons del maço i roba 1 carta!`),
    };
  }

  // 13. Shuffle chosen discard card(s) into deck (+ optional draw 1)
  if (key.startsWith("pc_shuffle_discard_to_deck")) {
    const picks = new Set(payload.selectedUids ?? []);
    if (picks.size === 0) return base;
    const moved = player.discard.filter((c) => picks.has(c.uid));
    let updatedP: PlayerState = {
      ...player,
      discard: player.discard.filter((c) => !picks.has(c.uid)),
      deck: shuffle([...player.deck, ...moved.map((c) => ({ ...c, exhausted: false }))]),
    };
    let nextLog = pushLog(base.log, modal.cardName, `♻️ Barreja ${moved.length} carta(es) del descart al maço!`);
    let nextV = base.villain;
    if (key.endsWith(":draw1")) {
      const r = drawSimple(updatedP, 1, nextLog, nextV);
      updatedP = r.player;
      nextLog = pushLog(r.log, modal.cardName, `🃏 Roba 1 carta!`);
      nextV = r.villain;
    }
    return {
      ...base,
      players: base.players.map((p) => (p.id === player.id ? updatedP : p)),
      villain: nextV,
      log: nextLog,
    };
  }

  // 14. Make the Call (put ally from ANY player's discard into play under your control!)
  if (key === "pc_make_the_call" && payload.optionId) {
    const [ownerId, allyUid] = payload.optionId.split(":");
    const owner = base.players.find((p) => p.id === ownerId);
    const allyCard = owner?.discard.find((c) => c.uid === allyUid);
    if (!owner || !allyCard) return base;
    const aInfo = catalog.byCode.get(allyCard.code);
    const newInst: CardInstance = {
      ...allyCard,
      exhausted: false,
      damage: 0,
      counters: getUsesCount(aInfo),
      status: { ...emptyStatus(), tough: hasToughnessKeyword(aInfo) },
    };
    const nextSt: GameState = {
      ...base,
      players: base.players.map((p) => {
        let np = p;
        if (p.id === ownerId) np = { ...np, discard: np.discard.filter((c) => c.uid !== allyUid) };
        if (p.id === player.id) np = { ...np, playArea: [...np.playArea, newInst] };
        return np;
      }),
      log: pushLog(base.log, modal.cardName, `📞 Posa l'aliat "${aInfo?.name ?? allyCard.code}" en joc des del descart!`),
    };
    return aInfo ? applyExtendedAllyEntersPlay(nextSt, player.id, newInst, aInfo, catalog) : nextSt;
  }

  // 15. Quinjet deploy Avenger ally from hand & discard Quinjet!
  if (key.startsWith("pc_quinjet_deploy:")) {
    const qUid = key.slice("pc_quinjet_deploy:".length);
    const pickUid = payload.selectedUids?.[0];
    if (!pickUid) return base;
    const allyCard = player.hand.find((c) => c.uid === pickUid);
    const qCard = player.playArea.find((c) => c.uid === qUid);
    if (!allyCard) return base;
    const aInfo = catalog.byCode.get(allyCard.code);
    const newInst: CardInstance = {
      ...allyCard,
      exhausted: false,
      damage: 0,
      counters: getUsesCount(aInfo),
      status: { ...emptyStatus(), tough: hasToughnessKeyword(aInfo) },
    };
    const nextSt: GameState = {
      ...base,
      players: base.players.map((p) =>
        p.id === player.id
          ? {
              ...p,
              hand: p.hand.filter((c) => c.uid !== pickUid),
              playArea: [...p.playArea.filter((c) => c.uid !== qUid), newInst],
              discard: qCard ? [{ ...qCard, exhausted: false, counters: 0 }, ...p.discard] : p.discard,
            }
          : p
      ),
      log: pushLog(base.log, modal.cardName, `✈️ Descarta Quinjet i posa l'aliat Vengador "${aInfo?.name}" en joc!`),
    };
    return aInfo ? applyExtendedAllyEntersPlay(nextSt, player.id, newInst, aInfo, catalog) : nextSt;
  }

  // 16. Inspiring Presence (heal 1 + ready ally)
  if (key === "pc_inspiring_presence" && payload.optionId) {
    const aUid = payload.optionId;
    const a = player.playArea.find((c) => c.uid === aUid);
    return {
      ...base,
      players: base.players.map((p) =>
        p.id === player.id
          ? {
              ...p,
              playArea: p.playArea.map((c) =>
                c.uid === aUid ? { ...c, exhausted: false, damage: Math.max(0, c.damage - 1) } : c
              ),
            }
          : p
      ),
      log: pushLog(
        base.log,
        modal.cardName,
        `⚡ Cura 1 de dany i prepara l'aliat "${a ? catalog.byCode.get(a.code)?.name : "Aliat"}"!`
      ),
    };
  }

  return base;
}
