import {
  CardData,
  CardInstance,
  GameLogEntry,
  GameState,
  PendingIdentityModalState,
  PlayerState,
} from "@/types/marvel";
import {
  CardCatalogIndex,
  getCardStatModifiers,
  getUsesCount,
} from "./cards";

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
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

function hasTrait(card: CardData | undefined, trait: string): boolean {
  if (!card) return false;
  return `${card.real_traits ?? ""} ${card.traits ?? ""}`.toLowerCase().includes(trait.toLowerCase());
}

function hasTraitOrText(card: CardData | undefined, term: string): boolean {
  if (!card) return false;
  return `${card.real_traits ?? ""} ${card.traits ?? ""} ${card.real_text ?? ""}`
    .toLowerCase()
    .includes(term.toLowerCase());
}

function drawSimple(
  player: PlayerState,
  count: number,
  log: GameLogEntry[],
  villain: GameState["villain"]
): { player: PlayerState; log: GameLogEntry[]; villain: GameState["villain"] } {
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
          status: { stunned: false, confused: false, tough: false },
        }))
      );
      discard = [];
      nextLog = pushLog(
        nextLog,
        player.name,
        "s'ha quedat sense maço! Es barreja el descart i rep 1 carta d'encontre boca avall."
      );
      if (nextVillain && nextVillain.encounterDeck.length > 0) {
        const [enc, ...restEnc] = nextVillain.encounterDeck;
        dealtEncounter = [...dealtEncounter, { ...enc, faceDown: true }];
        nextVillain = { ...nextVillain, encounterDeck: restEnc };
      }
    }
    const [top, ...rest] = deck;
    if (top) {
      hand = [...hand, { ...top, faceDown: false }];
      deck = rest;
    }
  }
  return {
    player: { ...player, deck, discard, hand, dealtEncounter },
    log: nextLog,
    villain: nextVillain,
  };
}

/**
 * Helper to build a search modal for a specific player with explicit deck vs discard origin badges!
 */
function buildSearchRewardModal(opts: {
  player: PlayerState;
  schemeCard: CardData;
  title: string;
  subtitle: string;
  sourceZone: "deck" | "discard" | "deck_and_discard";
  destination: "hand" | "playArea";
  filter: (ci: CardData, p: PlayerState) => boolean;
  effectKey: string;
  catalog: CardCatalogIndex;
}): { modal: PendingIdentityModalState | null; deckCount: number; discardCount: number } {
  const { player, schemeCard, title, subtitle, sourceZone, destination, filter, effectKey, catalog } = opts;
  const originMap: Record<string, "deck" | "discard"> = {};
  const eligibleUids: string[] = [];
  let deckCount = 0;
  let discardCount = 0;

  if (sourceZone === "deck" || sourceZone === "deck_and_discard") {
    for (const c of player.deck) {
      const ci = catalog.byCode.get(c.code);
      if (ci && filter(ci, player)) {
        eligibleUids.push(c.uid);
        originMap[c.uid] = "deck";
        deckCount++;
      }
    }
  }
  if (sourceZone === "discard" || sourceZone === "deck_and_discard") {
    for (const c of player.discard) {
      const ci = catalog.byCode.get(c.code);
      if (ci && filter(ci, player)) {
        eligibleUids.push(c.uid);
        originMap[c.uid] = "discard";
        discardCount++;
      }
    }
  }

  if (eligibleUids.length === 0) {
    return { modal: null, deckCount: 0, discardCount: 0 };
  }

  const originParts: string[] = [];
  if (sourceZone === "deck" || sourceZone === "deck_and_discard") {
    originParts.push(`📦 Maço (${deckCount})`);
  }
  if (sourceZone === "discard" || sourceZone === "deck_and_discard") {
    originParts.push(`🗑️ Descart (${discardCount})`);
  }
  const destLabel = destination === "playArea" ? "⚔️ Posa EN JOC (gratis)" : "✋ Afegeix A LA MÀ";

  return {
    modal: {
      id: uid("pss"),
      playerId: player.id,
      cardCode: schemeCard.code,
      cardName: schemeCard.name,
      title,
      subtitle,
      mode: "search_zone",
      sourceZone,
      cardUids: eligibleUids,
      cardOriginByUid: originMap,
      sourceSummary: `Origen: ${originParts.join(" + ")} · Destí: ${destLabel}`,
      minSelect: 1,
      maxSelect: 1,
      destination,
      effectKey,
    },
    deckCount,
    discardCount,
  };
}

function enqueueModals(
  state: GameState,
  modals: PendingIdentityModalState[]
): GameState {
  if (modals.length === 0) return state;
  if (!state.pendingIdentityModal) {
    const [first, ...rest] = modals;
    return {
      ...state,
      pendingIdentityModal: first,
      queuedIdentityModals: [...(state.queuedIdentityModals ?? []), ...rest],
    };
  }
  return {
    ...state,
    queuedIdentityModals: [...(state.queuedIdentityModals ?? []), ...modals],
  };
}

/**
 * Resolves all Player Side Scheme and Encounter Side Scheme "When Defeated" rewards!
 * Supports single-player direct popup and multi-player sequential modal queue!
 */
export function applySideSchemeWhenDefeated(
  state: GameState,
  schemeInfo: CardData | undefined,
  defeatingPlayerId: string | undefined,
  catalog: CardCatalogIndex,
  allCards: CardData[]
): GameState {
  if (!schemeInfo || !state.villain) return state;
  const rn = (schemeInfo.real_name || "").toLowerCase();
  const numPlayers = Math.max(1, state.players.length);
  const firstIdx = state.firstPlayerIndex % numPlayers;
  const orderedPlayers: PlayerState[] = [];
  for (let i = 0; i < numPlayers; i++) {
    const p = state.players[(firstIdx + i) % numPlayers];
    if (p) orderedPlayers.push(p);
  }
  const defeater =
    state.players.find((p) => p.id === defeatingPlayerId) ??
    orderedPlayers[0] ??
    state.players[0];

  // Helper for "Each player searches deck & discard..." OR "Defeating player searches..."
  const runSearchReward = (opts: {
    scope: "all" | "defeater";
    sourceZone: "deck" | "discard" | "deck_and_discard";
    destination: "hand" | "playArea";
    title: string;
    subtitle: string;
    filter: (ci: CardData, p: PlayerState) => boolean;
    effectKey: string;
    notFoundLabel: string;
  }): GameState => {
    const targets = opts.scope === "all" ? orderedPlayers : defeater ? [defeater] : [];
    const modals: PendingIdentityModalState[] = [];
    let nextState = state;
    for (const p of targets) {
      const built = buildSearchRewardModal({
        player: p,
        schemeCard: schemeInfo,
        title: `${opts.title}${opts.scope === "all" && targets.length > 1 ? ` — ${p.name}` : ""}`,
        subtitle: opts.subtitle,
        sourceZone: opts.sourceZone,
        destination: opts.destination,
        filter: opts.filter,
        effectKey: opts.effectKey,
        catalog,
      });
      if (built.modal) {
        modals.push(built.modal);
      } else {
        // Still shuffle deck if searched deck
        nextState = {
          ...nextState,
          players: nextState.players.map((pl) =>
            pl.id === p.id && opts.sourceZone !== "discard"
              ? { ...pl, deck: shuffle(pl.deck) }
              : pl
          ),
          log: pushLog(
            nextState.log,
            schemeInfo.name,
            `ℹ️ ${p.name}: no s'ha trobat cap ${opts.notFoundLabel} al maço ni al descart.`
          ),
        };
      }
    }
    return enqueueModals(nextState, modals);
  };

  // =========================================================================
  // GROUP P1: SEARCH DECK / DISCARD REWARDS (Player & Encounter Side Schemes)
  // =========================================================================

  // 1. Armados hasta los dientes (Lock and Load - 40019): Weapon upgrade cost <= 3 -> playArea!
  if (rn === "lock and load") {
    return runSearchReward({
      scope: "all",
      sourceZone: "deck_and_discard",
      destination: "playArea",
      title: "🔫 Armados hasta los dientes",
      subtitle: "Tria una millora ARMA (Weapon) de cost 3 o menys del teu maço o descart per posar-la EN JOC!",
      filter: (ci) =>
        ci.type_code === "upgrade" &&
        hasTrait(ci, "weapon") &&
        (ci.cost ?? 0) <= 3,
      effectKey: "pss_lock_and_load",
      notFoundLabel: "millora Arma (cost ≤ 3)",
    });
  }

  // 2. Pedir refuerzos (Call for Backup - 40018): Ally -> playArea!
  if (rn === "call for backup") {
    return runSearchReward({
      scope: "all",
      sourceZone: "deck_and_discard",
      destination: "playArea",
      title: "🤝 Pedir refuerzos",
      subtitle: "Tria un ALIAT del teu maço o descart per posar-lo directament EN JOC!",
      filter: (ci) => ci.type_code === "ally",
      effectKey: "pss_call_for_backup",
      notFoundLabel: "aliat",
    });
  }

  // 3. Conseguir apoyo (Build Support - 40027): Support cost <= 3 -> playArea!
  if (rn === "build support") {
    return runSearchReward({
      scope: "all",
      sourceZone: "deck_and_discard",
      destination: "playArea",
      title: "🏗️ Conseguir apoyo",
      subtitle: "Tria un SUPORT de cost 3 o menys del teu maço o descart per posar-lo EN JOC!",
      filter: (ci) => ci.type_code === "support" && (ci.cost ?? 0) <= 3,
      effectKey: "pss_build_support",
      notFoundLabel: "suport (cost ≤ 3)",
    });
  }

  // 4. Entrenamiento de superpoderes (Superpower Training - 40059): Identity-specific upgrade -> playArea!
  if (rn === "superpower training") {
    return runSearchReward({
      scope: "all",
      sourceZone: "deck_and_discard",
      destination: "playArea",
      title: "⚡ Entrenamiento de superpoderes",
      subtitle: "Tria una MILLORA específica de la teva identitat del maço o descart per posar-la EN JOC!",
      filter: (ci, p) => {
        const heroSet = catalog.byCode.get(p.heroCode)?.card_set_code;
        return ci.type_code === "upgrade" && (ci.faction_code === "hero" || (Boolean(heroSet) && ci.card_set_code === heroSet));
      },
      effectKey: "pss_superpower_training",
      notFoundLabel: "millora específica d'identitat",
    });
  }

  // 5. Ejercer más presión (Keep Up the Pressure - 46018): Attack event -> hand!
  if (rn === "keep up the pressure") {
    return runSearchReward({
      scope: "all",
      sourceZone: "deck_and_discard",
      destination: "hand",
      title: "🔥 Ejercer más presión",
      subtitle: "Tria un esdeveniment d'ATAC del maço o descart per afegir-lo a la mà! (Recorda: +1 dany a esdeveniments d'atac aquesta fase.)",
      filter: (ci) => ci.type_code === "event" && hasTrait(ci, "attack"),
      effectKey: "pss_keep_up_pressure",
      notFoundLabel: "esdeveniment d'Atac",
    });
  }

  // 6. De compras (Shopping Spree - 47003): Defeating player searches deck & discard for Item -> playArea!
  if (rn === "shopping spree") {
    return runSearchReward({
      scope: "defeater",
      sourceZone: "deck_and_discard",
      destination: "playArea",
      title: "🛍️ De compras (Shopping Spree)",
      subtitle: "Tria una carta ITEM del teu maço o descart per posar-la directament EN JOC!",
      filter: (ci) => hasTrait(ci, "item"),
      effectKey: "pss_shopping_spree",
      notFoundLabel: "carta Item",
    });
  }

  // 7. Generación X (Generation X - 47016): Identity-specific event -> hand!
  if (rn === "generation x") {
    return runSearchReward({
      scope: "all",
      sourceZone: "deck_and_discard",
      destination: "hand",
      title: "🧬 Generación X",
      subtitle: "Tria un esdeveniment específic de la teva identitat del maço o descart per afegir-lo a la mà!",
      filter: (ci, p) => {
        const heroSet = catalog.byCode.get(p.heroCode)?.card_set_code;
        return ci.type_code === "event" && (ci.faction_code === "hero" || (Boolean(heroSet) && ci.card_set_code === heroSet));
      },
      effectKey: "pss_generation_x",
      notFoundLabel: "esdeveniment específic d'identitat",
    });
  }

  // 8. Evaluación de amenazas (Evaluate Threat - 59028): Avenger or S.H.I.E.L.D. card -> hand (-2 cost)!
  if (rn === "evaluate threat") {
    return runSearchReward({
      scope: "all",
      sourceZone: "deck_and_discard",
      destination: "hand",
      title: "🛡️ Evaluación de amenazas",
      subtitle: "Tria una carta Vengador o S.H.I.E.L.D. del maço o descart → a la mà amb -2 de cost!",
      filter: (ci) => hasTrait(ci, "avenger") || hasTrait(ci, "s.h.i.e.l.d."),
      effectKey: "pss_evaluate_threat",
      notFoundLabel: "carta Vengador o S.H.I.E.L.D.",
    });
  }

  // 9. Defender nuestra ciudad (Defend Our City - 61029): Team-Up card -> hand (-1 cost)!
  if (rn === "defend our city") {
    return runSearchReward({
      scope: "all",
      sourceZone: "deck_and_discard",
      destination: "hand",
      title: "🏙️ Defender nuestra ciudad",
      subtitle: "Tria una carta d'Aliança (Team-Up) del maço o descart → a la mà amb -1 de cost!",
      filter: (ci) => hasTraitOrText(ci, "team-up"),
      effectKey: "pss_defend_our_city",
      notFoundLabel: "carta Team-Up",
    });
  }

  // 10. Entrenamiento especializado (Specialized Training - 43021): Choose 1 set-aside [[Specialization]] upgrade -> playArea!
  if (rn === "specialized training") {
    const specCodes = allCards
      .filter((c) => c.type_code === "upgrade" && hasTrait(c, "specialization"))
      .map((c) => c.code);
    if (specCodes.length > 0) {
      const modals: PendingIdentityModalState[] = orderedPlayers
        .filter((p) => !p.playArea.some((c) => hasTrait(catalog.byCode.get(c.code), "specialization")))
        .map((p) => ({
          id: uid("pss"),
          playerId: p.id,
          cardCode: schemeInfo.code,
          cardName: schemeInfo.name,
          title: `🎯 Entrenamiento especializado${orderedPlayers.length > 1 ? ` — ${p.name}` : ""}`,
          subtitle: "Tria 1 de les 4 millores d'Especialització apartades per posar-la EN JOC sota el teu control!",
          mode: "search_zone",
          sourceZone: "catalog",
          catalogCodes: specCodes,
          sourceSummary: "Origen: ✨ Cartes d'Especialització apartades · Destí: ⚔️ En joc",
          minSelect: 1,
          maxSelect: 1,
          destination: "playArea",
          effectKey: "pss_specialized_training",
        }));
      return enqueueModals(state, modals);
    }
  }

  // 11. Encounter Side Schemes with Deck/Discard Search Rewards!
  if (rn === "prison camps" || schemeInfo.code === "04141") {
    return runSearchReward({
      scope: "defeater",
      sourceZone: "deck_and_discard",
      destination: "playArea",
      title: `⛓️ ${schemeInfo.name}`,
      subtitle: "Cerca un ALIAT al teu maço o descart i posa'l EN JOC!",
      filter: (ci) => ci.type_code === "ally",
      effectKey: "ess_ally_to_play",
      notFoundLabel: "aliat",
    });
  }

  if (rn === "protect the students" || schemeInfo.code === "32136") {
    return runSearchReward({
      scope: "defeater",
      sourceZone: "deck_and_discard",
      destination: "hand",
      title: `🎓 ${schemeInfo.name}`,
      subtitle: "Cerca un ALIAT al teu maço o descart i afegeix-lo a la mà!",
      filter: (ci) => ci.type_code === "ally",
      effectKey: "ess_ally_to_hand",
      notFoundLabel: "aliat",
    });
  }

  if (rn === "hack sanctuary's systems" || schemeInfo.code === "21184a") {
    return runSearchReward({
      scope: "all",
      sourceZone: "deck_and_discard",
      destination: "hand",
      title: `💻 ${schemeInfo.name}`,
      subtitle: "Cerca 1 carta qualsevol al teu maço o descart i afegeix-la a la mà!",
      filter: () => true,
      effectKey: "ess_any_to_hand",
      notFoundLabel: "carta",
    });
  }

  if (rn === "fetch quest" || schemeInfo.code === "39045") {
    return runSearchReward({
      scope: "all",
      sourceZone: "deck",
      destination: "playArea",
      title: `📦 ${schemeInfo.name}`,
      subtitle: "Cerca 1 carta al teu maço i posa-la en joc sense pagar el seu cost!",
      filter: (ci) => ci.type_code !== "event" && ci.type_code !== "resource",
      effectKey: "ess_fetch_quest",
      notFoundLabel: "carta jugable",
    });
  }

  // 12. Going Undercover (51016): Look at top 5 of encounter deck -> pick 1 to send to Victory Display
  if (rn === "going undercover" && defeater && state.villain.encounterDeck.length > 0) {
    const top5 = state.villain.encounterDeck.slice(0, 5);
    const originMap: Record<string, "encounterDeck"> = {};
    top5.forEach((c) => (originMap[c.uid] = "encounterDeck"));
    return enqueueModals(state, [
      {
        id: uid("pss"),
        playerId: defeater.id,
        cardCode: schemeInfo.code,
        cardName: schemeInfo.name,
        title: "🕵️ Disfrazarse como el enemigo",
        subtitle: "Mira les 5 cartes superiors del Maço d'Encontres. Pots triar-ne 1 per enviar-la a la Zona de Victòria!",
        mode: "search_zone",
        sourceZone: "encounterDeck",
        cardUids: top5.map((c) => c.uid),
        cardOriginByUid: originMap,
        sourceSummary: `Origen: 💀 Top 5 Maço d'Encontres · Destí: 🏆 Zona de Victòria`,
        minSelect: 1,
        maxSelect: 1,
        destination: "effect",
        effectKey: "pss_going_undercover",
      },
    ]);
  }

  // 13. Get the Scoop (52005): Cindy Moon looks at top 2 of encounter deck -> tuck 1 under Silk!
  if (rn === "get the scoop" && state.villain.encounterDeck.length > 0) {
    const silkP = state.players.find((p) => p.heroCode === "52001a") ?? defeater;
    if (silkP) {
      const top2 = state.villain.encounterDeck.slice(0, 2);
      const originMap: Record<string, "encounterDeck"> = {};
      top2.forEach((c) => (originMap[c.uid] = "encounterDeck"));
      return enqueueModals(state, [
        {
          id: uid("pss"),
          playerId: silkP.id,
          cardCode: schemeInfo.code,
          cardName: schemeInfo.name,
          title: "📰 Conseguir la exclusiva",
          subtitle: "Tria 1 de les 2 cartes superiors del Maço d'Encontres per ficar-la sota Seda!",
          mode: "search_zone",
          sourceZone: "encounterDeck",
          cardUids: top2.map((c) => c.uid),
          cardOriginByUid: originMap,
          sourceSummary: "Origen: 💀 Top 2 Maço d'Encontres · Destí: 🕷️ Sota Seda",
          minSelect: 1,
          maxSelect: 1,
          destination: "effect",
          effectKey: "pss_get_the_scoop",
        },
      ]);
    }
  }

  // =========================================================================
  // GROUP P2: DIRECT AUTOMATIC REWARDS (Heal, Tough, Damage, Threat, Draw...)
  // =========================================================================

  // Establish Perimeter (40020): Give each identity a tough status card!
  if (rn === "establish perimeter") {
    return {
      ...state,
      players: state.players.map((p) => ({ ...p, status: { ...p.status, tough: true } })),
      log: pushLog(state.log, schemeInfo.name, `🛡️ Recompensa: cada identitat guanya una carta d'estat DUR!`),
    };
  }

  // Render Medical Aid (42017): Each player heals up to 5 damage!
  if (rn === "render medical aid") {
    return {
      ...state,
      players: state.players.map((p) => ({ ...p, hp: Math.min(p.maxHp, p.hp + 5) })),
      log: pushLog(state.log, schemeInfo.name, `💚 Recompensa: cada jugador cura fins a +5 PV!`),
    };
  }

  // Lay the Trap (41016): Deal 5 * numPlayers damage to the villain!
  if (rn === "lay the trap") {
    const dmg = 5 * numPlayers;
    const nhp = Math.max(0, state.villain.hp - dmg);
    return {
      ...state,
      villain: { ...state.villain, hp: nhp },
      log: pushLog(
        state.log,
        schemeInfo.name,
        `💥 Recompensa: Tender una trampa fa ${dmg} de dany a ${state.villain.setName} (${nhp}/${state.villain.maxHp} PV)!`
      ),
    };
  }

  // Keep Them Busy (43018): Remove 5 * numPlayers threat from main scheme!
  if (rn === "keep them busy") {
    const rem = 5 * numPlayers;
    const nt = Math.max(0, state.villain.mainSchemeThreat - rem);
    return {
      ...state,
      villain: { ...state.villain, mainSchemeThreat: nt },
      log: pushLog(
        state.log,
        schemeInfo.name,
        `📋 Recompensa: Mantenerlos ocupados retira ${rem} d'amenaça del Pla Principal (${nt}/${state.villain.mainSchemeThreshold})!`
      ),
    };
  }

  // Rally the Troops (43039): Heal 2 damage from each ally!
  if (rn === "rally the troops") {
    return {
      ...state,
      players: state.players.map((p) => ({
        ...p,
        playArea: p.playArea.map((c) =>
          catalog.byCode.get(c.code)?.type_code === "ally"
            ? { ...c, damage: Math.max(0, c.damage - 2) }
            : c
        ),
      })),
      log: pushLog(state.log, schemeInfo.name, `💚 Recompensa: cada aliat en joc cura 2 de dany!`),
    };
  }

  // Astonishing X-Men (48020): Stun and confuse each enemy in play!
  if (rn === "astonishing x-men") {
    return {
      ...state,
      villain: {
        ...state.villain,
        status: {
          ...state.villain.status,
          stunned: true,
          confused: true,
          stunnedCount: Math.max(1, (state.villain.status.stunnedCount ?? 0) + 1),
          confusedCount: Math.max(1, (state.villain.status.confusedCount ?? 0) + 1),
        },
      },
      players: state.players.map((p) => ({
        ...p,
        engagedMinions: p.engagedMinions.map((m) => ({
          ...m,
          status: { ...m.status, stunned: true, confused: true },
        })),
      })),
      log: pushLog(state.log, schemeInfo.name, `⚡ Recompensa: TOTS els enemics en joc queden ATORDITS i CONFOSOS!`),
    };
  }

  // De-escalation (60024): Remove 1 acceleration token from play!
  if (rn === "de-escalation") {
    const nextAcc = Math.max(0, state.villain.accelerationTokens - 1);
    return {
      ...state,
      villain: { ...state.villain, accelerationTokens: nextAcc },
      log: pushLog(
        state.log,
        schemeInfo.name,
        `🕊️ Recompensa: es retira 1 fitxa d'acceleració (ara: ${nextAcc})!`
      ),
    };
  }

  // Piecing It All Together (61007): Defeating player draws 3 cards!
  if (rn === "piecing it all together" && defeater) {
    const res = drawSimple(defeater, 3, state.log, state.villain);
    return {
      ...state,
      players: state.players.map((p) => (p.id === defeater.id ? res.player : p)),
      villain: res.villain,
      log: pushLog(res.log, schemeInfo.name, `🃏 Recompensa: ${defeater.name} roba 3 cartes!`),
    };
  }

  // Second Chance (61028): Each player shuffles all identity-specific cards from discard into deck!
  if (rn === "second chance") {
    let totalShuffled = 0;
    const nextPlayers = state.players.map((p) => {
      const heroSet = catalog.byCode.get(p.heroCode)?.card_set_code;
      const toMove = p.discard.filter((c) => {
        const ci = catalog.byCode.get(c.code);
        return ci && (ci.faction_code === "hero" || (Boolean(heroSet) && ci.card_set_code === heroSet));
      });
      if (toMove.length === 0) return p;
      totalShuffled += toMove.length;
      const ids = new Set(toMove.map((c) => c.uid));
      return {
        ...p,
        discard: p.discard.filter((c) => !ids.has(c.uid)),
        deck: shuffle([...p.deck, ...toMove.map((c) => ({ ...c, faceDown: false }))]),
      };
    });
    return {
      ...state,
      players: nextPlayers,
      log: pushLog(
        state.log,
        schemeInfo.name,
        `🔄 Recompensa: barrejades ${totalShuffled} cartes d'identitat del descart al maço!`
      ),
    };
  }

  // Lay Low (61039): Heal each alter-ego equal to its REC!
  if (rn === "lay low") {
    return {
      ...state,
      players: state.players.map((p) => {
        if (!p.isAlterEgo) return p;
        const rec = catalog.byCode.get(p.alterEgoCode)?.recover ?? 3;
        return { ...p, hp: Math.min(p.maxHp, p.hp + rec) };
      }),
      log: pushLog(state.log, schemeInfo.name, `💚 Recompensa: cada Alter-Ego cura dany igual a la seva REC!`),
    };
  }

  // Take Out the Guards (40054): Discard 1 non-Elite minion if present (auto if 1 per player!)
  if (rn === "take out the guards") {
    const nonElites = state.players.flatMap((p) =>
      p.engagedMinions
        .filter((m) => !hasTrait(catalog.byCode.get(m.code), "elite"))
        .map((m) => ({ ownerId: p.id, minion: m }))
    );
    if (nonElites.length > 0) {
      const toDiscard = nonElites.slice(0, numPlayers);
      const discSet = new Set(toDiscard.map((x) => x.minion.uid));
      const names = toDiscard.map((x) => catalog.byCode.get(x.minion.code)?.name ?? "Sequaç").join(", ");
      return {
        ...state,
        players: state.players.map((p) => ({
          ...p,
          engagedMinions: p.engagedMinions.filter((m) => !discSet.has(m.uid)),
        })),
        villain: {
          ...state.villain,
          encounterDiscard: [
            ...toDiscard.map((x) => ({ ...x.minion, damage: 0, exhausted: false })),
            ...state.villain.encounterDiscard,
          ],
        },
        log: pushLog(state.log, schemeInfo.name, `💥 Recompensa: descarta sequaç(os) no-Èlit: ${names}!`),
      };
    }
  }

  // Encounter side schemes direct rewards:
  if (schemeInfo.code === "21110" && defeater) {
    // Atacan la ciudad -> draw 1
    const res = drawSimple(defeater, 1, state.log, state.villain);
    return {
      ...state,
      players: state.players.map((p) => (p.id === defeater.id ? res.player : p)),
      villain: res.villain,
      log: pushLog(res.log, schemeInfo.name, `🃏 Recompensa: ${defeater.name} roba 1 carta!`),
    };
  }
  if (schemeInfo.code === "16129" && defeater) {
    // Piedra filosofal -> draw 2
    const res = drawSimple(defeater, 2, state.log, state.villain);
    return {
      ...state,
      players: state.players.map((p) => (p.id === defeater.id ? res.player : p)),
      villain: res.villain,
      log: pushLog(res.log, schemeInfo.name, `🃏 Recompensa: ${defeater.name} roba 2 cartes!`),
    };
  }
  if (schemeInfo.code === "16128" && defeater) {
    // Tetera mágica -> heal 4
    const nhp = Math.min(defeater.maxHp, defeater.hp + 4);
    return {
      ...state,
      players: state.players.map((p) => (p.id === defeater.id ? { ...p, hp: nhp } : p)),
      log: pushLog(state.log, schemeInfo.name, `💚 Recompensa: ${defeater.name} cura +4 PV (${nhp}/${defeater.maxHp})!`),
    };
  }
  if (schemeInfo.code === "16127" && defeater) {
    // Huevo del monarca -> ready identity
    return {
      ...state,
      players: state.players.map((p) => (p.id === defeater.id ? { ...p, identityExhausted: false } : p)),
      log: pushLog(state.log, schemeInfo.name, `⚡ Recompensa: ${defeater.name} prepara la seva identitat!`),
    };
  }

  return state;
}

/**
 * Helper used when putting a searched card directly into playArea (sets Uses counters & maxHp bonus!).
 */
export function buildPutIntoPlayInstance(
  inst: CardInstance,
  ci: CardData | undefined
): { card: CardInstance; maxHpBonus: number } {
  const uses = getUsesCount(ci);
  const maxHpBonus = getCardStatModifiers(ci).maxHp;
  return {
    card: {
      ...inst,
      faceDown: false,
      exhausted: false,
      damage: 0,
      counters: uses > 0 ? uses : inst.counters,
      status: { stunned: false, confused: false, tough: false },
    },
    maxHpBonus,
  };
}
