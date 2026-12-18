import {
  CardData,
  CardInstance,
  GameLogEntry,
  GamePromptOption,
  GameState,
  PendingEventTargetState,
  PendingIdentityModalState,
  PlayerState,
  VillainState,
} from "@/types/marvel";
import {
  CardCatalogIndex,
  getCardResources,
  getCardStatModifiers,
  getIdentityCounterMeta,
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

function makeInst(code: string, opts?: Partial<CardInstance>): CardInstance {
  return {
    uid: uid("c"),
    code,
    exhausted: false,
    faceDown: false,
    damage: 0,
    threat: 0,
    counters: 0,
    status: { stunned: false, confused: false, tough: false },
    ...opts,
  };
}

function hasTrait(card: CardData | undefined, trait: string): boolean {
  if (!card) return false;
  const hay = `${card.real_traits ?? ""} ${card.traits ?? ""}`.toLowerCase();
  return hay.includes(trait.toLowerCase());
}

function isNamed(card: CardData | undefined, exactEnName: string): boolean {
  if (!card) return false;
  return (card.real_name || "").toLowerCase() === exactEnName.toLowerCase();
}

function getActiveIdCode(p: PlayerState): string {
  if (p.identityForms && p.identityForms.length > 0) {
    return p.identityForms[p.currentFormIndex ?? 0] ?? (p.isAlterEgo ? p.alterEgoCode : p.heroCode);
  }
  return p.isAlterEgo ? p.alterEgoCode : p.heroCode;
}

function drawCardsSimple(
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
 * GROUP 1: Automatic Setup rules for Hero/Alter-Ego identities at START_GAME.
 * Runs right before opening hand is drawn (or adjusts setupPlayArea / hand / deck / setAsideCards).
 */
export function applyIdentitySetupRules(
  player: PlayerState,
  allCards: CardData[],
  catalog: CardCatalogIndex
): { player: PlayerState; setupNotes: string[] } {
  const notes: string[] = [];
  let deck = [...player.deck];
  let hand = [...player.hand];
  let discard = [...player.discard];
  let playArea = [...player.playArea];
  let setAsideCards = [...(player.setAsideCards ?? [])];
  const heroCode = player.heroCode;

  // Helper: pull a card matching predicate from deck or hand (if already dealt) -> hand, shuffle deck
  const searchDeckToHand = (pred: (c: CardData) => boolean, label: string) => {
    // Check if already in opening hand
    const inHand = hand.find((inst) => {
      const ci = catalog.byCode.get(inst.code);
      return ci ? pred(ci) : false;
    });
    if (inHand) {
      notes.push(`${label} ja a la mà inicial`);
      return;
    }
    const idx = deck.findIndex((inst) => {
      const ci = catalog.byCode.get(inst.code);
      return ci ? pred(ci) : false;
    });
    if (idx !== -1) {
      const [found] = deck.splice(idx, 1);
      hand.push({ ...found, faceDown: false });
      deck = shuffle(deck);
      const fi = catalog.byCode.get(found.code);
      notes.push(`Setup: ${fi?.name ?? label} afegida a la mà`);
    }
  };

  // Helper: move card matching predicate from hand/deck into setAsideCards
  const moveToSetAside = (pred: (c: CardData) => boolean, label: string) => {
    const hIdx = hand.findIndex((inst) => {
      const ci = catalog.byCode.get(inst.code);
      return ci ? pred(ci) : false;
    });
    if (hIdx !== -1) {
      const [found] = hand.splice(hIdx, 1);
      setAsideCards.push(found);
      // Refill 1 card from deck since setup happens before opening hand
      if (deck.length > 0) hand.push(deck.shift()!);
      notes.push(`Setup: ${label} apartada fora de joc`);
      return;
    }
    const dIdx = deck.findIndex((inst) => {
      const ci = catalog.byCode.get(inst.code);
      return ci ? pred(ci) : false;
    });
    if (dIdx !== -1) {
      const [found] = deck.splice(dIdx, 1);
      setAsideCards.push(found);
      notes.push(`Setup: ${label} apartada fora de joc`);
    }
  };

  // 1. T'Challa (01040a): Setup search deck for a Black Panther upgrade -> hand
  if (heroCode === "01040a") {
    searchDeckToHand(
      (c) => c.type_code === "upgrade" && hasTrait(c, "black panther"),
      "millora Black Panther"
    );
  }

  // 2. Steve Rogers (03001a): Setup search deck for Captain America's Shield -> hand
  if (heroCode === "03001a") {
    searchDeckToHand((c) => isNamed(c, "Captain America's Shield"), "Escut del Capità Amèrica");
  }

  // 3. Peter Quill (17001a): Setup search deck for Element Gun -> hand
  if (heroCode === "17001a") {
    searchDeckToHand((c) => isNamed(c, "Element Gun"), "Element Gun");
  }

  // 4. Flash Thompson / Venom (20001a): Setup discard from top of deck until a Weapon upgrade -> hand
  if (heroCode === "20001a") {
    let milled = 0;
    while (deck.length > 0) {
      const top = deck.shift()!;
      milled++;
      const ci = catalog.byCode.get(top.code);
      if (ci && ci.type_code === "upgrade" && hasTrait(ci, "weapon")) {
        hand.push({ ...top, faceDown: false });
        notes.push(`Setup: descartades ${milled - 1} cartes → ${ci.name} afegida a la mà`);
        break;
      } else {
        discard.unshift(top);
      }
    }
  }

  // 5. Monica Rambeau / Spectrum (21001a): Put all 3 energy form upgrades into play, facedown
  if (heroCode === "21001a") {
    playArea = playArea.map((c) => {
      if (["21002", "21003", "21004"].includes(c.code)) {
        return { ...c, faceDown: true };
      }
      return c;
    });
    notes.push("Setup: 3 formes d'energia col·locades boca avall");
  }

  // 6. Brunilda / Valkyrie (25001a): Set Death-Glow aside
  if (heroCode === "25001a") {
    moveToSetAside((c) => isNamed(c, "Death-Glow"), "Death-Glow");
  }

  // 7. Piotr Rasputin / Colossus (32001a): Search deck for Organic Steel -> hand
  if (heroCode === "32001a") {
    searchDeckToHand((c) => isNamed(c, "Organic Steel"), "Organic Steel");
  }

  // 8. Jean Grey / Phoenix (34001a): Phoenix Force starts with 4 power counters
  if (heroCode === "34001a") {
    playArea = playArea.map((c) =>
      c.code === "34002a" || isNamed(catalog.byCode.get(c.code), "Phoenix Force")
        ? { ...c, counters: 4 }
        : c
    );
    notes.push("Setup: Phoenix Force amb 4 comptadors de poder");
  }

  // 9. Anna Marie / Rogue (38001a): Set Touched aside
  if (heroCode === "38001a") {
    moveToSetAside((c) => isNamed(c, "Touched"), "Touched");
  }

  // 10. Bobby Drake / Iceman (46001a): 6 Frostbite upgrades set aside
  if (heroCode === "46001a") {
    const fb = allCards.find((c) => c.code === "46002" || isNamed(c, "Frostbite"));
    if (fb) {
      for (let i = 0; i < 6; i++) {
        setAsideCards.push(makeInst(fb.code, { ownerId: player.id }));
      }
      notes.push("Setup: 6 còpies de Frostbite apartades");
    }
  }

  // 11. Cable (40001a): Note — Cable's player side scheme is placed into villain.sideSchemes by caller if available!
  // Counter label initialization
  const meta = getIdentityCounterMeta(heroCode);

  return {
    player: {
      ...player,
      deck,
      hand,
      discard,
      playArea,
      setAsideCards: setAsideCards.length > 0 ? setAsideCards : undefined,
      identityCounters: meta ? 0 : undefined,
      identityCounterLabel: meta?.label,
    },
    setupNotes: notes,
  };
}

/**
 * Helper to check if a player has already used a round/phase limited active ability.
 */
export function isIdentityActiveAbilityDisabled(
  player: PlayerState,
  abilityId: string,
  limit: "round" | "phase" | "none",
  requiresExhaust?: boolean
): boolean {
  if (requiresExhaust && player.identityExhausted) return true;
  if (limit === "round" && player.identityAbilityUsedThisRound) return true;
  if (limit === "phase" && player.identityPhaseFlags?.[abilityId]) return true;
  if (abilityId === "ironheart_level_up_2" || abilityId === "ironheart_level_up_3") {
    return (player.identityCounters ?? 0) < 6;
  }
  if (abilityId === "ironheart_v3_blast") {
    return (player.identityCounters ?? 0) < 1;
  }
  if (abilityId === "silk_discard_tucked") {
    return (player.tuckedCards?.length ?? 0) === 0;
  }
  return false;
}

/**
 * Mark an identity ability as used (round or phase).
 */
function markAbilityUsed(
  p: PlayerState,
  abilityId: string,
  limit: "round" | "phase" | "none",
  exhaust = false
): PlayerState {
  return {
    ...p,
    identityExhausted: exhaust ? true : p.identityExhausted,
    identityAbilityUsedThisRound: limit === "round" ? true : p.identityAbilityUsedThisRound,
    identityPhaseFlags:
      limit === "phase"
        ? { ...(p.identityPhaseFlags ?? {}), [abilityId]: true }
        : p.identityPhaseFlags,
  };
}

/**
 * Helper to spend 1 resource from player's pool (preferring exact type if specified, then wild, then any).
 * Returns null if pool doesn't have enough.
 */
function trySpendPoolResource(
  p: PlayerState,
  req: "any" | "energy" | "mental"
): { nextPlayer: PlayerState; spentType: "energy" | "physical" | "mental" | "wild" } | null {
  const pool = { ...p.resourcePool };
  if (req === "energy") {
    if (pool.energy > 0) {
      pool.energy--;
      return { nextPlayer: { ...p, resourcePool: pool }, spentType: "energy" };
    }
    if (pool.wild > 0) {
      pool.wild--;
      return { nextPlayer: { ...p, resourcePool: pool }, spentType: "wild" };
    }
    return null;
  }
  if (req === "mental") {
    if (pool.mental > 0) {
      pool.mental--;
      return { nextPlayer: { ...p, resourcePool: pool }, spentType: "mental" };
    }
    if (pool.wild > 0) {
      pool.wild--;
      return { nextPlayer: { ...p, resourcePool: pool }, spentType: "wild" };
    }
    return null;
  }
  // Any resource
  for (const k of ["physical", "energy", "mental", "wild"] as const) {
    if (pool[k] > 0) {
      pool[k]--;
      return { nextPlayer: { ...p, resourcePool: pool }, spentType: k };
    }
  }
  return null;
}

/**
 * Opens an enemy or scheme target picker (or resolves immediately if only 1 legal target in solo!).
 */
function createDirectTargetSpec(
  state: GameState,
  player: PlayerState,
  card: CardData,
  spec: Omit<PendingEventTargetState, "id" | "playerId" | "cardCode" | "cardName">
): PendingEventTargetState {
  return {
    id: uid("ev"),
    playerId: player.id,
    cardCode: card.code,
    cardName: card.name,
    ...spec,
  };
}

/**
 * GROUPS 2 & 3: Main dispatcher for USE_IDENTITY_ABILITY!
 */
export function triggerIdentityActiveAbility(
  state: GameState,
  playerId: string,
  abilityId: string,
  catalog: CardCatalogIndex,
  allCards: CardData[]
): GameState {
  const now = Date.now();
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return state;
  const activeCode = getActiveIdCode(player);
  const idCard = catalog.byCode.get(activeCode);
  if (!idCard) return state;

  const updatePlayer = (fn: (p: PlayerState) => PlayerState) =>
    state.players.map((p) => (p.id === playerId ? fn(p) : p));

  // Helper to open a search modal over deck / discard / both
  const openSearchModal = (opts: {
    title: string;
    subtitle: string;
    sourceZone: "deck" | "discard" | "deck_and_discard";
    filter: (ci: CardData) => boolean;
    destination: "hand" | "playArea" | "deck_shuffle" | "deck_top";
    limit: "round" | "phase" | "none";
    exhaust?: boolean;
    maxSelect?: number;
    effectKey?: string;
    autoIfSingle?: boolean;
  }): GameState => {
    const poolCards: CardInstance[] =
      opts.sourceZone === "deck"
        ? player.deck
        : opts.sourceZone === "discard"
        ? player.discard
        : [...player.deck, ...player.discard];
    const eligible = poolCards.filter((inst) => {
      const ci = catalog.byCode.get(inst.code);
      return ci ? opts.filter(ci) : false;
    });

    if (eligible.length === 0) {
      return {
        ...state,
        players: updatePlayer((p) => {
          const marked = markAbilityUsed(p, abilityId, opts.limit, opts.exhaust);
          return opts.sourceZone !== "discard" ? { ...marked, deck: shuffle(marked.deck) } : marked;
        }),
        log: pushLog(
          state.log,
          player.name,
          `usa "${idCard.name}" (${opts.title}), però no s'ha trobat cap carta vàlida${
            opts.sourceZone !== "discard" ? " (maço barrejat)" : ""
          }.`
        ),
        updatedAt: now,
      };
    }

    // Auto-resolve if only 1 unique card code & autoIfSingle is true (Zero Soroll!)
    const uniqueCodes = new Set(eligible.map((c) => c.code));
    if (opts.autoIfSingle && uniqueCodes.size === 1 && (opts.maxSelect ?? 1) === 1) {
      const picked = eligible[0];
      const pi = catalog.byCode.get(picked.code);
      const fromDeck = player.deck.some((c) => c.uid === picked.uid);
      const nextPlayers = updatePlayer((p) => {
        let nextP = markAbilityUsed(p, abilityId, opts.limit, opts.exhaust);
        nextP = {
          ...nextP,
          deck: fromDeck ? shuffle(nextP.deck.filter((c) => c.uid !== picked.uid)) : opts.sourceZone !== "discard" ? shuffle(nextP.deck) : nextP.deck,
          discard: fromDeck ? nextP.discard : nextP.discard.filter((c) => c.uid !== picked.uid),
        };
        if (opts.destination === "hand") {
          nextP = { ...nextP, hand: [...nextP.hand, { ...picked, faceDown: false }] };
        } else if (opts.destination === "playArea") {
          nextP = { ...nextP, playArea: [...nextP.playArea, { ...picked, faceDown: false, exhausted: false }] };
        } else if (opts.destination === "deck_shuffle") {
          nextP = { ...nextP, deck: shuffle([...nextP.deck, { ...picked, faceDown: false }]) };
        } else if (opts.destination === "deck_top") {
          nextP = { ...nextP, deck: [{ ...picked, faceDown: false }, ...nextP.deck] };
        }
        return nextP;
      });

      // Handle special player side scheme (Jubilee Shopping Spree)
      let nextVillain = state.villain;
      if (opts.destination === "playArea" && pi?.type_code === "player_side_scheme" && nextVillain) {
        const threat = (pi.base_threat ?? 3) * (pi.base_threat_fixed ? 1 : Math.max(1, state.players.length));
        nextVillain = {
          ...nextVillain,
          sideSchemes: [...nextVillain.sideSchemes, { ...picked, threat }],
        };
        // Remove from playArea since it lives in villain.sideSchemes
        const fixedPlayers = nextPlayers.map((p) =>
          p.id === playerId ? { ...p, playArea: p.playArea.filter((c) => c.uid !== picked.uid) } : p
        );
        return {
          ...state,
          players: fixedPlayers,
          villain: nextVillain,
          log: pushLog(
            state.log,
            player.name,
            `usa "${idCard.name}" → posa "${pi.name}" en joc (${threat} amenaça) i barreja el maço!`
          ),
          updatedAt: now,
        };
      }

      return {
        ...state,
        players: nextPlayers,
        villain: nextVillain,
        log: pushLog(
          state.log,
          player.name,
          `usa "${idCard.name}" → "${pi?.name ?? picked.code}" ${
            opts.destination === "hand"
              ? "afegida a la mà"
              : opts.destination === "playArea"
              ? "posada en joc"
              : opts.destination === "deck_top"
              ? "col·locada al top del maço"
              : "barrejada al maço"
          }${opts.sourceZone !== "discard" ? " (maço barrejat)" : ""}!`
        ),
        updatedAt: now,
      };
    }

    // Open interactive search modal with explicit deck/discard origin badges!
    const originMap: Record<string, "deck" | "discard"> = {};
    let dCount = 0;
    let discCount = 0;
    const deckSet = new Set(player.deck.map((c) => c.uid));
    for (const c of eligible) {
      if (deckSet.has(c.uid)) {
        originMap[c.uid] = "deck";
        dCount++;
      } else {
        originMap[c.uid] = "discard";
        discCount++;
      }
    }
    const originParts: string[] = [];
    if (opts.sourceZone === "deck" || opts.sourceZone === "deck_and_discard") originParts.push(`📦 Maço (${dCount})`);
    if (opts.sourceZone === "discard" || opts.sourceZone === "deck_and_discard") originParts.push(`🗑️ Descart (${discCount})`);
    const destText =
      opts.destination === "playArea"
        ? "⚔️ En joc"
        : opts.destination === "hand"
        ? "✋ A la mà"
        : opts.destination === "deck_top"
        ? "⬆️ Top del maço"
        : "🔄 Barrejar al maço";

    const modal: PendingIdentityModalState = {
      id: uid("idm"),
      playerId,
      cardCode: idCard.code,
      cardName: idCard.name,
      title: opts.title,
      subtitle: opts.subtitle,
      mode: "search_zone",
      sourceZone: opts.sourceZone,
      cardUids: eligible.map((c) => c.uid),
      cardOriginByUid: originMap,
      sourceSummary: `Origen: ${originParts.join(" + ")} · Destí: ${destText}`,
      minSelect: 1,
      maxSelect: opts.maxSelect ?? 1,
      destination: opts.destination,
      effectKey: opts.effectKey ?? abilityId,
    };

    return {
      ...state,
      players: updatePlayer((p) => markAbilityUsed(p, abilityId, opts.limit, opts.exhaust)),
      pendingIdentityModal: modal,
      updatedAt: now,
    };
  };

  // Helper: open discard-from-hand modal (also usable for spending a card as 1 resource!)
  const openHandSelectModal = (opts: {
    title: string;
    subtitle: string;
    effectKey: string;
    minSelect?: number;
    maxSelect?: number;
    destination?: PendingIdentityModalState["destination"];
    eligibleUids?: string[];
  }): GameState => {
    const eligible = opts.eligibleUids ?? player.hand.map((c) => c.uid);
    if (eligible.length < (opts.minSelect ?? 1)) {
      return {
        ...state,
        log: pushLog(state.log, player.name, `no té prou cartes vàlides a la mà per "${opts.title}".`),
        updatedAt: now,
      };
    }
    return {
      ...state,
      pendingIdentityModal: {
        id: uid("idm"),
        playerId,
        cardCode: idCard.code,
        cardName: idCard.name,
        title: opts.title,
        subtitle: opts.subtitle,
        mode: "discard_hand_for_effect",
        sourceZone: "hand",
        cardUids: eligible,
        minSelect: opts.minSelect ?? 1,
        maxSelect: opts.maxSelect ?? 1,
        destination: opts.destination ?? "effect",
        effectKey: opts.effectKey,
      },
      updatedAt: now,
    };
  };

  switch (abilityId) {
    // ================= GROUP 2A: PEEK TOP =================
    case "jessica_drew_peek": {
      // Jessica Drew (04031b): Look at the top card of ANY deck (1/round)
      const deckOptions: { id: string; label: string; description?: string; disabled?: boolean }[] = [];
      for (const p of state.players) {
        deckOptions.push({
          id: `player:${p.id}`,
          label: `🃏 Maço de ${p.name} (${p.deck.length} cartes)`,
          description: p.id === playerId ? "El teu propi maço d'heroi" : "Maço d'un company",
          disabled: p.deck.length === 0,
        });
      }
      if (state.villain) {
        deckOptions.push({
          id: "encounter",
          label: `💀 Maço d'Encontres (${state.villain.encounterDeck.length} cartes)`,
          description: `Maço del vilà ${state.villain.setName}`,
          disabled: state.villain.encounterDeck.length === 0,
        });
      }
      return {
        ...state,
        pendingIdentityModal: {
          id: uid("idm"),
          playerId,
          cardCode: idCard.code,
          cardName: idCard.name,
          title: "🕵️‍♀️ Jessica Drew — Mirar Carta Superior",
          subtitle: "Tria de quin maço vols mirar la carta superior (1/ronda).",
          mode: "peek_choose_deck",
          effectKey: "jessica_drew_peek",
          options: deckOptions,
        },
        updatedAt: now,
      };
    }

    case "tony_stark_futurist": {
      // Tony Stark (01029b): Look at top 3 cards of your deck. Add 1 to hand and discard the others.
      const top3 = player.deck.slice(0, 3);
      if (top3.length === 0) {
        return {
          ...state,
          log: pushLog(state.log, player.name, "no té cartes al maço per usar Futurista."),
          updatedAt: now,
        };
      }
      return {
        ...state,
        players: updatePlayer((p) => markAbilityUsed(p, abilityId, "round")),
        pendingIdentityModal: {
          id: uid("idm"),
          playerId,
          cardCode: idCard.code,
          cardName: idCard.name,
          title: "🔧 Tony Stark — Futurista (3 → 1)",
          subtitle: "Tria 1 carta per afegir a la teva mà. Les altres aniran al descart.",
          mode: "peek_pick_one",
          sourceZone: "deck",
          cardUids: top3.map((c) => c.uid),
          minSelect: 1,
          maxSelect: 1,
          destination: "hand",
          effectKey: "tony_stark_futurist",
        },
        updatedAt: now,
      };
    }

    case "gamora_ae_peek": {
      // Gamora AE (18001b): Look at top card of your deck. If Attack or Thwart event, draw it!
      const top = player.deck[0];
      if (!top) {
        return {
          ...state,
          log: pushLog(state.log, player.name, "no té cartes al maço per mirar."),
          updatedAt: now,
        };
      }
      const topInfo = catalog.byCode.get(top.code);
      const isAtkOrThwEvent =
        topInfo?.type_code === "event" &&
        (hasTrait(topInfo, "attack") || hasTrait(topInfo, "thwart"));

      if (isAtkOrThwEvent) {
        return {
          ...state,
          players: updatePlayer((p) => {
            const marked = markAbilityUsed(p, abilityId, "round");
            return {
              ...marked,
              deck: marked.deck.slice(1),
              hand: [...marked.hand, { ...top, faceDown: false }],
            };
          }),
          log: pushLog(
            state.log,
            player.name,
            `usa "Gamora" → mira el top del maço: és "${topInfo?.name}" (Esdeveniment Atac/Intervenció) i la roba automàticament!`
          ),
          updatedAt: now,
        };
      }
      return {
        ...state,
        players: updatePlayer((p) => markAbilityUsed(p, abilityId, "round")),
        pendingIdentityModal: {
          id: uid("idm"),
          playerId,
          cardCode: idCard.code,
          cardName: idCard.name,
          title: "👁️ Gamora — Carta Superior del Maço",
          subtitle: `"${topInfo?.name ?? top.code}" NO és un esdeveniment d'Atac ni Intervenció; es queda al top del maço.`,
          mode: "peek_view",
          sourceZone: "deck",
          cardUids: [top.uid],
          effectKey: "gamora_ae_peek",
        },
        log: pushLog(
          state.log,
          player.name,
          `usa "Gamora" → mira la carta superior del seu maço (no és Atac/Intervenció, es queda al top).`
        ),
        updatedAt: now,
      };
    }

    case "gambit_ae_thief": {
      // Remy LeBeau (37001b): Exhaust -> look at top 2 of encounter deck, discard 1 -> remove threat = boost icons!
      if (!state.villain || state.villain.encounterDeck.length === 0) {
        return {
          ...state,
          log: pushLog(state.log, player.name, "no hi ha cartes al maço d'encontres."),
          updatedAt: now,
        };
      }
      const top2 = state.villain.encounterDeck.slice(0, 2);
      return {
        ...state,
        players: updatePlayer((p) => markAbilityUsed(p, abilityId, "none", true)),
        pendingIdentityModal: {
          id: uid("idm"),
          playerId,
          cardCode: idCard.code,
          cardName: idCard.name,
          title: "🃏 Remy LeBeau — Lladre Extraordinari",
          subtitle: "Tria quina carta d'encontre descartar → trauràs tanta amenaça com les seves icones d'impuls (★).",
          mode: "peek_encounter_thwart",
          sourceZone: "encounterDeck",
          cardUids: top2.map((c) => c.uid),
          minSelect: 1,
          maxSelect: 1,
          effectKey: "gambit_ae_thief",
        },
        updatedAt: now,
      };
    }

    // ================= GROUP 2B: SEARCH DECK / DISCARD =================
    case "odinson_search_mjolnir":
      return openSearchModal({
        title: "🔨 Odinson — Cercar Mjolnir",
        subtitle: "Tria Mjolnir del maço o del descart.",
        sourceZone: "deck_and_discard",
        filter: (c) => isNamed(c, "Mjolnir"),
        destination: "hand",
        limit: "round",
        autoIfSingle: true,
      });

    case "clint_search_bow": {
      const paid = trySpendPoolResource(player, "any");
      if (paid) {
        const s2: GameState = { ...state, players: updatePlayer(() => paid.nextPlayer) };
        return triggerIdentityActiveAbility(s2, playerId, "_clint_search_bow_exec", catalog, allCards);
      }
      return openHandSelectModal({
        title: "🏹 Clint Barton — Gasta 1 recurs",
        subtitle: "Descarta 1 carta de la mà (com a recurs) per cercar l'Arc d'Ojo de Halcón al maço/descart.",
        effectKey: "clint_search_bow_pay",
      });
    }
    case "_clint_search_bow_exec":
      return openSearchModal({
        title: "🏹 Clint Barton — Cercar Arc",
        subtitle: "Cerca Hawkeye's Bow al maço o descart.",
        sourceZone: "deck_and_discard",
        filter: (c) => isNamed(c, "Hawkeye's Bow"),
        destination: "hand",
        limit: "phase",
        autoIfSingle: true,
      });

    case "sam_search_helmet": {
      const paid = trySpendPoolResource(player, "any");
      if (paid) {
        const s2: GameState = { ...state, players: updatePlayer(() => paid.nextPlayer) };
        return triggerIdentityActiveAbility(
          s2,
          playerId,
          paid.spentType === "wild" ? "_sam_search_helmet_play" : "_sam_search_helmet_hand",
          catalog,
          allCards
        );
      }
      return openHandSelectModal({
        title: "🪖 Sam Alexander — Gasta 1 recurs",
        subtitle: "Descarta 1 carta de la mà com a recurs (si té comodí [wild], el Casc entra directament en joc!).",
        effectKey: "sam_search_helmet_pay",
      });
    }
    case "_sam_search_helmet_hand":
      return openSearchModal({
        title: "🪖 Sam Alexander — Cercar Casc",
        subtitle: "Afegeix Supernova Helmet a la mà.",
        sourceZone: "deck_and_discard",
        filter: (c) => isNamed(c, "Supernova Helmet"),
        destination: "hand",
        limit: "none",
        autoIfSingle: true,
      });
    case "_sam_search_helmet_play":
      return openSearchModal({
        title: "🪖 Sam Alexander — Casc en Joc (Comodí!)",
        subtitle: "Pagat amb comodí: posa Supernova Helmet directament en joc!",
        sourceZone: "deck_and_discard",
        filter: (c) => isNamed(c, "Supernova Helmet"),
        destination: "playArea",
        limit: "none",
        autoIfSingle: true,
      });

    case "scott_search_tactic":
      return openSearchModal({
        title: "📋 Scott Summers — Cercar Millora Tàctica",
        subtitle: "Tria una millora Tàctica del teu maço per afegir a la mà.",
        sourceZone: "deck",
        filter: (c) => c.type_code === "upgrade" && hasTrait(c, "tactic"),
        destination: "hand",
        limit: "round",
      });

    case "wade_search_event":
      return openHandSelectModal({
        title: "🌮 Wade Wilson — Descarta 1 carta",
        subtitle: "Descarta 1 carta de la mà per cercar un esdeveniment de Deadpool al maço.",
        effectKey: "wade_search_event_pay",
      });

    case "jubilee_search_shopping":
      return openSearchModal({
        title: "🛍️ Jubilation Lee — Shopping Spree",
        subtitle: "Cerca Shopping Spree al maço i posa'l en joc.",
        sourceZone: "deck",
        filter: (c) => isNamed(c, "Shopping Spree"),
        destination: "playArea",
        limit: "phase",
        autoIfSingle: true,
      });

    case "kurt_search_bamf":
      return openSearchModal({
        title: "💨 Kurt Wagner — Cercar Bamf!",
        subtitle: "Cerca una còpia de Bamf! al maço i afegeix-la a la mà.",
        sourceZone: "deck",
        filter: (c) => isNamed(c, "Bamf!"),
        destination: "hand",
        limit: "round",
        autoIfSingle: true,
      });

    case "nightcrawler_return_bamf": {
      const paid = trySpendPoolResource(player, "any");
      if (paid) {
        const s2: GameState = { ...state, players: updatePlayer(() => paid.nextPlayer) };
        return triggerIdentityActiveAbility(s2, playerId, "_nightcrawler_return_bamf_exec", catalog, allCards);
      }
      return openHandSelectModal({
        title: "💨 Rondador Nocturno — Gasta 1 recurs",
        subtitle: "Descarta 1 carta de la mà com a recurs per recuperar Bamf! del descart.",
        effectKey: "nightcrawler_return_bamf_pay",
      });
    }
    case "_nightcrawler_return_bamf_exec":
      return openSearchModal({
        title: "💨 Recuperar Bamf!",
        subtitle: "Retorna Bamf! del descart a la mà.",
        sourceZone: "discard",
        filter: (c) => isNamed(c, "Bamf!"),
        destination: "hand",
        limit: "phase",
        autoIfSingle: true,
      });

    case "maria_hill_search_shield":
      return openSearchModal({
        title: "🔍 Maria Hill — Cercar Suport S.H.I.E.L.D.",
        subtitle: "Tria un suport S.H.I.E.L.D. del teu maço per afegir a la mà.",
        sourceZone: "deck",
        filter: (c) => c.type_code === "support" && hasTrait(c, "s.h.i.e.l.d."),
        destination: "hand",
        limit: "none",
        exhaust: true,
      });

    case "shuri_search_upgrade":
      return openSearchModal({
        title: "🔬 Shuri — Cercar Millora (-2 cost)",
        subtitle: "Tria una millora Black Panther o Tech del maço. S'afegeix a la mà amb -2 descompte per jugar-la!",
        sourceZone: "deck",
        filter: (c) => c.type_code === "upgrade" && (hasTrait(c, "black panther") || hasTrait(c, "tech")),
        destination: "hand",
        limit: "round",
        exhaust: true,
        effectKey: "shuri_search_upgrade",
      });

    case "sam_wilson_search_bird":
      return openHandSelectModal({
        title: "🦅 Sam Wilson — Descarta 1 carta",
        subtitle: "Descarta 1 carta de la mà per cercar una carta Bird al maço o descart.",
        effectKey: "sam_wilson_search_bird_pay",
      });

    case "bucky_search_arm": {
      const paid = trySpendPoolResource(player, "any");
      if (paid) {
        const s2: GameState = { ...state, players: updatePlayer(() => paid.nextPlayer) };
        return triggerIdentityActiveAbility(s2, playerId, "_bucky_search_arm_exec", catalog, allCards);
      }
      return openHandSelectModal({
        title: "🦾 Bucky Barnes — Gasta 1 recurs",
        subtitle: "Descarta 1 carta de la mà com a recurs per cercar Cybernetic Arm i posar-lo en joc.",
        effectKey: "bucky_search_arm_pay",
      });
    }
    case "_bucky_search_arm_exec":
      return openSearchModal({
        title: "🦾 Cybernetic Arm → En joc",
        subtitle: "Cerca Cybernetic Arm al maço o descart i posa'l en joc.",
        sourceZone: "deck_and_discard",
        filter: (c) => isNamed(c, "Cybernetic Arm"),
        destination: "playArea",
        limit: "none",
        autoIfSingle: true,
      });

    case "tigra_search_hunted":
      return openSearchModal({
        title: "🐯 Greer Nelson — Cercar Hunted",
        subtitle: "Cerca una còpia de Hunted al maço o descart.",
        sourceZone: "deck_and_discard",
        filter: (c) => isNamed(c, "Hunted") && c.type_code === "upgrade",
        destination: "hand",
        limit: "round",
        autoIfSingle: true,
      });

    case "hulkling_search_shapeshift":
      return openSearchModal({
        title: "🟢 Teddy Altman — Cercar Shapeshift",
        subtitle: "Tria una millora Shapeshift del maço o descart.",
        sourceZone: "deck_and_discard",
        filter: (c) => c.type_code === "upgrade" && hasTrait(c, "shapeshift"),
        destination: "hand",
        limit: "round",
      });

    case "luke_search_burstein":
      return openSearchModal({
        title: "💪 Luke Cage — Cercar Burstein Process",
        subtitle: "Cerca Burstein Process al maço o descart.",
        sourceZone: "deck_and_discard",
        filter: (c) => isNamed(c, "Burstein Process"),
        destination: "hand",
        limit: "phase",
        autoIfSingle: true,
      });

    case "danny_search_technique":
      return openSearchModal({
        title: "🐉 Danny Rand — Cercar Tècnica → En joc",
        subtitle: "Tria una carta Technique del maço o descart per posar-la directament en joc.",
        sourceZone: "deck_and_discard",
        filter: (c) => hasTrait(c, "technique"),
        destination: "playArea",
        limit: "phase",
      });

    // ================= GROUP 2C: MILL UNTIL FIND =================
    case "kamala_teen_spirit":
    case "magneto_magnetic_pull": {
      const isKamala = abilityId === "kamala_teen_spirit";
      const deck = [...player.deck];
      const discard = [...player.discard];
      let found: CardInstance | null = null;
      let milled = 0;
      while (deck.length > 0) {
        const top = deck.shift()!;
        milled++;
        const ci = catalog.byCode.get(top.code);
        const matches = isKamala
          ? ci?.card_set_code === "ms_marvel"
          : hasTrait(ci, "magnetic");
        if (matches) {
          found = top;
          break;
        } else {
          discard.unshift(top);
        }
      }
      const foundInfo = found ? catalog.byCode.get(found.code) : undefined;
      return {
        ...state,
        players: updatePlayer((p) => {
          const marked = markAbilityUsed(p, abilityId, "round");
          return {
            ...marked,
            deck,
            discard,
            hand: found ? [...marked.hand, { ...found, faceDown: false }] : marked.hand,
          };
        }),
        log: pushLog(
          state.log,
          player.name,
          found
            ? `usa "${idCard.name}" → descarta ${milled - 1} cartes del maço i afegeix "${foundInfo?.name}" a la mà!`
            : `usa "${idCard.name}" → descarta ${milled} cartes però no troba cap coincidència al maço.`
        ),
        updatedAt: now,
      };
    }

    // ================= GROUP 2D: RECYCLE DISCARD =================
    case "nadia_recycle_mental":
      return openSearchModal({
        title: "🧠 Nadia Van Dyne — Reciclar [mental]",
        subtitle: "Tria fins a 2 cartes amb recurs [mental] del descart per barrejar al maço.",
        sourceZone: "discard",
        filter: (c) => getCardResources(c).mental > 0,
        destination: "deck_shuffle",
        limit: "round",
        maxSelect: 2,
      });

    case "rhodes_recycle_wm":
      return openSearchModal({
        title: "🔄 James Rhodes — Reciclar War Machine",
        subtitle: "Tria 1 carta de War Machine del descart per barrejar al maço.",
        sourceZone: "discard",
        filter: (c) => c.card_set_code === "war_machine",
        destination: "deck_shuffle",
        limit: "phase",
      });

    case "gwen_ticket_or_george": {
      const hasTicket = player.discard.some((c) => isNamed(catalog.byCode.get(c.code), "Ticket to the Multiverse"));
      const george = player.playArea.find((c) => isNamed(catalog.byCode.get(c.code), "George Stacy") && c.exhausted);
      return {
        ...state,
        pendingIdentityModal: {
          id: uid("idm"),
          playerId,
          cardCode: idCard.code,
          cardName: idCard.name,
          title: "🕸️ Gwen Stacy — Acció (1/ronda)",
          subtitle: "Tria una de les dues opcions:",
          mode: "choose_option",
          effectKey: "gwen_ticket_or_george",
          options: [
            {
              id: "shuffle_ticket",
              label: "🔄 Barrejar Ticket to the Multiverse al maço",
              description: hasTicket ? "Disponible al descart" : "No és al descart",
              disabled: !hasTicket,
            },
            {
              id: "ready_george",
              label: "⚡ Preparar George Stacy",
              description: george ? "George Stacy està esgotat" : "George Stacy no està esgotat en joc",
              disabled: !george,
            },
          ],
        },
        updatedAt: now,
      };
    }

    case "betsy_recycle_psionic": {
      const readyPsi = player.playArea.find(
        (c) => !c.exhausted && hasTrait(catalog.byCode.get(c.code), "psi-energy")
      );
      if (!readyPsi) {
        return {
          ...state,
          log: pushLog(state.log, player.name, "no té cap millora Psi-Energy preparada per esgotar."),
          updatedAt: now,
        };
      }
      const nextState = openSearchModal({
        title: "🔮 Betsy Braddock — Reciclar carta Psionic",
        subtitle: "S'esgota 1 millora Psi-Energy. Tria 1 carta Psionic del descart per barrejar al maço.",
        sourceZone: "discard",
        filter: (c) => hasTrait(c, "psionic"),
        destination: "deck_shuffle",
        limit: "none",
      });
      return {
        ...nextState,
        players: nextState.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                playArea: p.playArea.map((c) =>
                  c.uid === readyPsi.uid ? { ...c, exhausted: true } : c
                ),
              }
            : p
        ),
      };
    }

    case "laura_recycle_draw":
      return openSearchModal({
        title: "🐾 Laura Kinney — Reciclar + Robar 1",
        subtitle: "Tria Honey Badger o Sisterly Bond del descart per barrejar al maço i robar 1 carta.",
        sourceZone: "discard",
        filter: (c) => isNamed(c, "Honey Badger") || isNamed(c, "Sisterly Bond"),
        destination: "deck_shuffle",
        limit: "round",
        effectKey: "laura_recycle_draw",
      });

    // ================= GROUP 2E: HAND CYCLE / SWAP / DRAW =================
    case "bruce_research": {
      const drawn = drawCardsSimple(
        markAbilityUsed(player, abilityId, "round"),
        1,
        state.log,
        state.villain
      );
      const nextPlayers = state.players.map((p) => (p.id === playerId ? drawn.player : p));
      return {
        ...state,
        players: nextPlayers,
        villain: drawn.villain,
        pendingIdentityModal: {
          id: uid("idm"),
          playerId,
          cardCode: idCard.code,
          cardName: idCard.name,
          title: "🧪 Bruce Banner — Descarta 1 carta",
          subtitle: "Has robat 1 carta. Ara tria 1 carta de la teva mà per descartar.",
          mode: "discard_hand_for_effect",
          sourceZone: "hand",
          cardUids: drawn.player.hand.map((c) => c.uid),
          minSelect: 1,
          maxSelect: 1,
          destination: "discard",
          effectKey: "bruce_research_discard",
        },
        log: pushLog(drawn.log, player.name, `usa "Bruce Banner" → roba 1 carta (ara descarta'n 1).`),
        updatedAt: now,
      };
    }

    case "maximoff_siblings":
      return openHandSelectModal({
        title: "👯 Germans Maximoff — Descarta 2 cartes",
        subtitle: "Tria 2 cartes de la mà per descartar → robaràs 2 cartes (o 3 si el teu germà/na és en joc!).",
        effectKey: "maximoff_siblings",
        minSelect: 2,
        maxSelect: 2,
      });

    case "rocket_tinkering": {
      const techUpgrades = player.playArea.filter((c) => {
        const ci = catalog.byCode.get(c.code);
        return ci?.type_code === "upgrade" && hasTrait(ci, "tech");
      });
      if (techUpgrades.length === 0) {
        return {
          ...state,
          log: pushLog(state.log, player.name, "no controla cap millora Tech per descartar."),
          updatedAt: now,
        };
      }
      return {
        ...state,
        pendingIdentityModal: {
          id: uid("idm"),
          playerId,
          cardCode: idCard.code,
          cardName: idCard.name,
          title: "🔧 Mapache Cohete — Descartar Millora Tech",
          subtitle: "Tria 1 millora Tech que controlis per descartar i robar 2 cartes.",
          mode: "select_play_card",
          sourceZone: "playArea",
          cardUids: techUpgrades.map((c) => c.uid),
          minSelect: 1,
          maxSelect: 1,
          effectKey: "rocket_tinkering",
        },
        updatedAt: now,
      };
    }

    case "swap_hand_deck_top": {
      if (player.deck.length === 0) {
        return {
          ...state,
          log: pushLog(state.log, player.name, "no té cartes al maço per intercanviar."),
          updatedAt: now,
        };
      }
      return openHandSelectModal({
        title: `🔀 ${idCard.name} — Intercanviar amb Top del Maço`,
        subtitle: "Tria 1 carta de la teva mà per intercanviar-la amb la carta superior del maço.",
        effectKey: "swap_hand_deck_top",
        destination: "swap_deck_top",
      });
    }

    case "swap_hand_discard_top": {
      if (player.discard.length === 0) {
        return {
          ...state,
          log: pushLog(state.log, player.name, "no té cartes al descart per intercanviar."),
          updatedAt: now,
        };
      }
      return openHandSelectModal({
        title: `🔀 ${idCard.name} — Intercanviar amb Top del Descart`,
        subtitle: `Tria 1 carta de la mà per intercanviar-la amb "${
          catalog.byCode.get(player.discard[0].code)?.name ?? "carta superior del descart"
        }".`,
        effectKey: "swap_hand_discard_top",
        destination: "swap_discard_top",
      });
    }

    case "peni_maintenance": {
      const suit = player.playArea.find(
        (c) => !c.exhausted && (c.code === "31001b" || isNamed(catalog.byCode.get(c.code), "SP//dr Suit"))
      );
      if (!suit) {
        return {
          ...state,
          log: pushLog(state.log, player.name, "SP//dr Suit no està preparat en joc."),
          updatedAt: now,
        };
      }
      const exhaustedP: PlayerState = {
        ...player,
        playArea: player.playArea.map((c) => (c.uid === suit.uid ? { ...c, exhausted: true } : c)),
      };
      const drawn = drawCardsSimple(exhaustedP, 2, state.log, state.villain);
      return {
        ...state,
        players: state.players.map((p) => (p.id === playerId ? drawn.player : p)),
        villain: drawn.villain,
        log: pushLog(drawn.log, player.name, `usa "Manteniment" (esgota SP//dr Suit) → roba 2 cartes!`),
        updatedAt: now,
      };
    }

    case "silk_discard_tucked": {
      const tucked = player.tuckedCards ?? [];
      if (tucked.length === 0) return state;
      const [removed, ...restTucked] = tucked;
      const updatedP: PlayerState = {
        ...markAbilityUsed(player, abilityId, "round"),
        tuckedCards: restTucked,
      };
      const drawn = drawCardsSimple(updatedP, 2, state.log, state.villain);
      let nextVillain = drawn.villain;
      if (nextVillain) {
        nextVillain = {
          ...nextVillain,
          encounterDiscard: [removed, ...nextVillain.encounterDiscard],
        };
      }
      return {
        ...state,
        players: state.players.map((p) => (p.id === playerId ? drawn.player : p)),
        villain: nextVillain,
        log: pushLog(
          drawn.log,
          player.name,
          `usa "Cindy Moon" → descarta 1 carta ficada sota Seda i roba 2 cartes!`
        ),
        updatedAt: now,
      };
    }

    // ================= GROUP 3: COMBAT, HEAL, READY, COUNTERS, FORMS =================
    case "cap_marvel_rechannel": {
      const paid = trySpendPoolResource(player, "energy");
      if (paid) {
        const healedHp = Math.min(paid.nextPlayer.maxHp, paid.nextPlayer.hp + 1);
        const marked = markAbilityUsed({ ...paid.nextPlayer, hp: healedHp }, abilityId, "round");
        const drawn = drawCardsSimple(marked, 1, state.log, state.villain);
        return {
          ...state,
          players: state.players.map((p) => (p.id === playerId ? drawn.player : p)),
          villain: drawn.villain,
          log: pushLog(
            drawn.log,
            player.name,
            `usa "Rechannel" (gasta ⚡) → cura +1 PV (${healedHp}/${player.maxHp}) i roba 1 carta!`
          ),
          updatedAt: now,
        };
      }
      const energyCards = player.hand.filter((c) => {
        const res = getCardResources(catalog.byCode.get(c.code));
        return res.energy > 0 || res.wild > 0;
      });
      return openHandSelectModal({
        title: "⚡ Capitana Marvel — Rechannel",
        subtitle: "Tria 1 carta amb recurs d'Energia (⚡ o ★) per gastar → +1 PV i roba 1 carta.",
        effectKey: "cap_marvel_rechannel_pay",
        eligibleUids: energyCards.map((c) => c.uid),
      });
    }

    case "cap_america_ready":
      return openHandSelectModal({
        title: "🛡️ Capitán América — Preparar",
        subtitle: "Descarta 1 carta de la mà per preparar Capitán América.",
        effectKey: "cap_america_ready",
      });

    case "hawkeye_quick_draw": {
      const bow = player.playArea.find((c) => isNamed(catalog.byCode.get(c.code), "Hawkeye's Bow"));
      if (!bow) {
        return {
          ...state,
          log: pushLog(state.log, player.name, "no té Hawkeye's Bow en joc."),
          updatedAt: now,
        };
      }
      return {
        ...state,
        players: updatePlayer((p) => ({
          ...p,
          identityExhausted: true,
          playArea: p.playArea.map((c) => (c.uid === bow.uid ? { ...c, exhausted: false } : c)),
        })),
        log: pushLog(state.log, player.name, `usa "Quick Draw" → esgota Ojo de Halcón i prepara Hawkeye's Bow!`),
        updatedAt: now,
      };
    }

    case "groot_growth_spurt": {
      const cur = player.identityCounters ?? 0;
      const next = Math.min(10, cur + 2);
      return {
        ...state,
        players: updatePlayer((p) => ({
          ...markAbilityUsed(p, abilityId, "round"),
          identityCounters: next,
          identityCounterLabel: "Creixement",
        })),
        log: pushLog(state.log, player.name, `usa "Growth Spurt" → +2 Creixement (ara: ${next}/10).`),
        updatedAt: now,
      };
    }

    case "adam_battle_mage":
      return openHandSelectModal({
        title: "✨ Adam Warlock — Mag de Batalla",
        subtitle: "Descarta 1 carta: Agressivitat (2 dany) · Justícia (-2 amenaça) · Protecció (+1 PV aliat) · Lideratge (+1 stats).",
        effectKey: "adam_battle_mage",
      });

    case "adam_clear_status": {
      if (!player.status.stunned && !player.status.confused && !player.status.tough) {
        return {
          ...state,
          log: pushLog(state.log, player.name, "no té cap carta d'estat per retirar."),
          updatedAt: now,
        };
      }
      return openHandSelectModal({
        title: "✨ Adam Warlock (AE) — Netejar Estat",
        subtitle: "Descarta 1 carta de la mà per retirar una carta d'estat d'Adam Warlock.",
        effectKey: "adam_clear_status",
      });
    }

    case "valkyrie_play_deathglow": {
      const dg = (player.setAsideCards ?? []).find((c) => isNamed(catalog.byCode.get(c.code), "Death-Glow"));
      if (!dg) {
        return {
          ...state,
          log: pushLog(state.log, player.name, "Death-Glow no és a la zona apartada."),
          updatedAt: now,
        };
      }
      return {
        ...state,
        players: updatePlayer((p) => ({
          ...p,
          setAsideCards: (p.setAsideCards ?? []).filter((c) => c.uid !== dg.uid),
          playArea: [...p.playArea, { ...dg, faceDown: false, exhausted: false }],
        })),
        log: pushLog(state.log, player.name, `usa "Death Perception" → posa Death-Glow en joc!`),
        updatedAt: now,
      };
    }

    case "valkyrie_set_aside_deathglow": {
      const dg = player.playArea.find((c) => isNamed(catalog.byCode.get(c.code), "Death-Glow"));
      if (!dg) {
        return {
          ...state,
          log: pushLog(state.log, player.name, "Death-Glow no és en joc."),
          updatedAt: now,
        };
      }
      return {
        ...state,
        players: updatePlayer((p) => ({
          ...p,
          playArea: p.playArea.filter((c) => c.uid !== dg.uid),
          setAsideCards: [...(p.setAsideCards ?? []), { ...dg, attachedToUid: undefined, attachedToKind: undefined }],
        })),
        log: pushLog(state.log, player.name, `usa "Not this Day." → desvincula Death-Glow i l'aparta fora de joc.`),
        updatedAt: now,
      };
    }

    case "vision_flip_mass":
    case "kitty_flip_phase":
    case "nick_fury_stealth": {
      const targetForm = player.playArea.find((c) => {
        const ci = catalog.byCode.get(c.code);
        if (!ci) return false;
        if (abilityId === "vision_flip_mass") return ci.card_set_code === "vision" && ci.permanent;
        if (abilityId === "kitty_flip_phase") return ci.card_set_code === "shadowcat" && ci.permanent;
        return ci.card_set_code === "nick_fury" && ci.permanent;
      });
      if (!targetForm) {
        return {
          ...state,
          log: pushLog(state.log, player.name, "no s'ha trobat la millora de forma en joc."),
          updatedAt: now,
        };
      }
      const curInfo = catalog.byCode.get(targetForm.code);
      let nextCode = curInfo?.linked_to_code;
      if (!nextCode) {
        // Fallback: find the paired permanent upgrade in same set
        const pair = allCards.find(
          (c) =>
            c.card_set_code === curInfo?.card_set_code &&
            c.type_code === "upgrade" &&
            c.permanent &&
            c.code !== targetForm.code
        );
        nextCode = pair?.code;
      }
      if (!nextCode) {
        // Toggle faceDown if single card (e.g. Vision Intangible/Dense)
        return {
          ...state,
          players: updatePlayer((p) => ({
            ...markAbilityUsed(p, abilityId, abilityId === "nick_fury_stealth" ? "none" : "round"),
            playArea: p.playArea.map((c) =>
              c.uid === targetForm.uid ? { ...c, faceDown: !c.faceDown } : c
            ),
          })),
          log: pushLog(state.log, player.name, `gira "${curInfo?.name ?? "Forma"}" (${!targetForm.faceDown ? "cara B" : "cara A"}).`),
          updatedAt: now,
        };
      }
      // For Nick Fury AE, force Stealth (50035b)
      if (abilityId === "nick_fury_stealth") {
        const stealth = allCards.find((c) => c.code === "50035b");
        if (stealth) nextCode = stealth.code;
      }
      const nextInfo = catalog.byCode.get(nextCode);
      return {
        ...state,
        players: updatePlayer((p) => ({
          ...markAbilityUsed(p, abilityId, abilityId === "nick_fury_stealth" ? "none" : "round"),
          playArea: p.playArea.map((c) =>
            c.uid === targetForm.uid ? { ...c, code: nextCode! } : c
          ),
        })),
        log: pushLog(state.log, player.name, `canvia forma a "${nextInfo?.name ?? nextCode}"!`),
        updatedAt: now,
      };
    }

    case "miles_venom_blast":
      return {
        ...state,
        pendingEventTarget: createDirectTargetSpec(state, player, idCard, {
          kind: "attack",
          targetScope: "enemy",
          amount: 2,
          isAttack: false,
          stunTarget: true,
          note: "Venom Blast",
        }),
        updatedAt: now,
      };

    case "miles_camouflage":
      return {
        ...state,
        players: updatePlayer((p) => ({ ...p, status: { ...p.status, tough: true } })),
        pendingEventTarget: createDirectTargetSpec(state, player, idCard, {
          kind: "attack",
          targetScope: "enemy",
          amount: 0,
          isAttack: false,
          confuseTarget: true,
          note: "Spider Camouflage (+Dur)",
        }),
        log: pushLog(state.log, player.name, `activa "Spider Camouflage" → guanya DUR i confon un enemic!`),
        updatedAt: now,
      };

    case "ironheart_level_up_2":
    case "ironheart_level_up_3": {
      if ((player.identityCounters ?? 0) < 6 || !player.identityForms) return state;
      const targetCode = abilityId === "ironheart_level_up_2" ? "29002a" : "29003a";
      const nextIdx = player.identityForms.indexOf(targetCode);
      if (nextIdx === -1) return state;
      const grantTough = abilityId === "ironheart_level_up_3";
      return {
        ...state,
        players: updatePlayer((p) => ({
          ...p,
          currentFormIndex: nextIdx,
          isAlterEgo: false,
          identityExhausted: false,
          identityCounters: Math.max(0, (p.identityCounters ?? 0) - 6),
          status: grantTough ? { ...p.status, tough: true } : p.status,
        })),
        log: pushLog(
          state.log,
          player.name,
          `🚀 LEVEL UP! Ironheart passa a ${abilityId === "ironheart_level_up_2" ? "Versió 2" : "Versió 3 (+DUR)"} i es prepara!`
        ),
        updatedAt: now,
      };
    }

    case "ironheart_v3_blast": {
      if ((player.identityCounters ?? 0) < 1) return state;
      return {
        ...state,
        players: updatePlayer((p) => ({
          ...p,
          identityCounters: Math.max(0, (p.identityCounters ?? 0) - 1),
        })),
        pendingEventTarget: createDirectTargetSpec(state, player, idCard, {
          kind: "attack",
          targetScope: "enemy",
          amount: 2,
          isAttack: false,
          note: "Maximum Efficiency",
        }),
        updatedAt: now,
      };
    }

    case "riri_progress": {
      const req = activeCode === "29001b" ? "mental" : "any";
      const paid = trySpendPoolResource(player, req);
      if (paid) {
        const nextC = (paid.nextPlayer.identityCounters ?? 0) + 1;
        return {
          ...state,
          players: updatePlayer(() => ({
            ...markAbilityUsed(paid.nextPlayer, abilityId, "round"),
            identityCounters: nextC,
            identityCounterLabel: "Progrés",
          })),
          log: pushLog(state.log, player.name, `usa "Child Prodigy" → +1 Progrés (ara: ${nextC}).`),
          updatedAt: now,
        };
      }
      const eligible =
        req === "mental"
          ? player.hand.filter((c) => {
              const r = getCardResources(catalog.byCode.get(c.code));
              return r.mental > 0 || r.wild > 0;
            })
          : player.hand;
      return openHandSelectModal({
        title: "⚙️ Riri Williams — +1 Progrés",
        subtitle:
          req === "mental"
            ? "Descarta 1 carta amb recurs [mental] (o comodí) per guanyar +1 comptador de Progrés."
            : "Descarta 1 carta com a recurs per guanyar +1 comptador de Progrés.",
        effectKey: "riri_progress_pay",
        eligibleUids: eligible.map((c) => c.uid),
      });
    }

    case "cyclops_optic_blast": {
      const paid = trySpendPoolResource(player, "any");
      if (paid) {
        return {
          ...state,
          players: updatePlayer(() => markAbilityUsed(paid.nextPlayer, abilityId, "round")),
          pendingEventTarget: createDirectTargetSpec(state, paid.nextPlayer, idCard, {
            kind: "attack",
            targetScope: "enemy",
            amount: 3,
            isAttack: true,
            note: "Raig Òptic (enemic amb millora)",
          }),
          updatedAt: now,
        };
      }
      return openHandSelectModal({
        title: "🔴 Cíclope — Raig Òptic (3 dany)",
        subtitle: "Descarta 1 carta com a recurs → fes 3 de dany a un enemic amb una millora vinculada.",
        effectKey: "cyclops_optic_blast_pay",
      });
    }

    case "gambit_charge": {
      const next = (player.identityCounters ?? 0) + 1;
      return {
        ...state,
        players: updatePlayer((p) => ({
          ...markAbilityUsed(p, abilityId, "round"),
          identityCounters: next,
          identityCounterLabel: "Càrrega",
        })),
        log: pushLog(state.log, player.name, `usa "Charge de Card" → +1 Càrrega (ara: ${next}).`),
        updatedAt: now,
      };
    }

    case "rogue_skin_contact": {
      const touched = (player.setAsideCards ?? []).find((c) => isNamed(catalog.byCode.get(c.code), "Touched"));
      if (!touched) {
        return {
          ...state,
          log: pushLog(state.log, player.name, "Touched ja és en joc o no està apartada."),
          updatedAt: now,
        };
      }
      return {
        ...state,
        players: updatePlayer((p) => ({
          ...markAbilityUsed(p, abilityId, "round"),
          setAsideCards: (p.setAsideCards ?? []).filter((c) => c.uid !== touched.uid),
          playArea: [...p.playArea, { ...touched, faceDown: false, exhausted: false }],
        })),
        log: pushLog(state.log, player.name, `usa "Skin Contact" → posa Touched en joc!`),
        updatedAt: now,
      };
    }

    case "angel_regrowth": {
      const nextHp = Math.min(player.maxHp, player.hp + 1);
      return {
        ...state,
        players: updatePlayer((p) => ({
          ...markAbilityUsed(p, abilityId, "round"),
          hp: nextHp,
        })),
        log: pushLog(state.log, player.name, `usa "Regrowth" → cura +1 PV (${nextHp}/${player.maxHp} PV).`),
        updatedAt: now,
      };
    }

    case "maria_hill_reassignment": {
      const shieldSupports = player.playArea.filter((c) => {
        const ci = catalog.byCode.get(c.code);
        return ci?.type_code === "support" && hasTrait(ci, "s.h.i.e.l.d.");
      });
      const sources = shieldSupports.filter((c) => c.counters > 0);
      if (sources.length === 0 || shieldSupports.length < 2) {
        return {
          ...state,
          log: pushLog(
            state.log,
            player.name,
            "necessita almenys 2 suports S.H.I.E.L.D. (un amb comptadors) per Reassignment."
          ),
          updatedAt: now,
        };
      }
      return {
        ...state,
        pendingIdentityModal: {
          id: uid("idm"),
          playerId,
          cardCode: idCard.code,
          cardName: idCard.name,
          title: "📦 Maria Hill — Moure Comptador (Origen)",
          subtitle: "Tria de quin suport S.H.I.E.L.D. vols treure 1 comptador.",
          mode: "select_play_card",
          sourceZone: "playArea",
          cardUids: sources.map((c) => c.uid),
          minSelect: 1,
          maxSelect: 1,
          effectKey: "maria_hill_move_src",
        },
        updatedAt: now,
      };
    }

    case "jessica_jones_incognito": {
      return {
        ...state,
        players: updatePlayer((p) => ({
          ...p,
          isAlterEgo: false,
          flippedThisRound: true,
          identityPhaseFlags: { ...(p.identityPhaseFlags ?? {}), jj_incognito_locked: true },
        })),
        log: pushLog(
          state.log,
          player.name,
          `usa "Incognito Mode" → gira a Heroi (Jessica Jones); no pot tornar a Alter-Ego aquesta fase!`
        ),
        updatedAt: now,
      };
    }

    default:
      return state;
  }
}

/**
 * Resolves interactive PendingIdentityModalState selections!
 */
export function resolveIdentityModal(
  state: GameState,
  payload: { selectedUids?: string[]; optionId?: string },
  catalog: CardCatalogIndex,
  allCards: CardData[]
): GameState {
  const modal = state.pendingIdentityModal;
  if (!modal) return state;
  const now = Date.now();
  const player = state.players.find((p) => p.id === modal.playerId);
  if (!player) return { ...state, pendingIdentityModal: null, updatedAt: now };
  const idCard = catalog.byCode.get(modal.cardCode);
  const selectedUids = payload.selectedUids ?? [];

  const [nextQueued, ...restQueued] = state.queuedIdentityModals ?? [];
  const clearModal: GameState = {
    ...state,
    pendingIdentityModal: nextQueued ?? null,
    queuedIdentityModals: restQueued.length > 0 ? restQueued : undefined,
    updatedAt: now,
  };

  // 1. PEEK VIEW -> simply close modal
  if (modal.mode === "peek_view") {
    return clearModal;
  }

  // 2. PEEK CHOOSE DECK (Jessica Drew!)
  if (modal.mode === "peek_choose_deck" && payload.optionId) {
    const opt = payload.optionId;
    let topCard: CardInstance | undefined;
    let deckLabel = "";
    let sourceZone: PendingIdentityModalState["sourceZone"] = "deck";
    let targetPlayerId: string | undefined;

    if (opt === "encounter" && state.villain) {
      topCard = state.villain.encounterDeck[0];
      deckLabel = `Maço d'Encontres (${state.villain.setName})`;
      sourceZone = "encounterDeck";
    } else if (opt.startsWith("player:")) {
      targetPlayerId = opt.slice("player:".length);
      const tp = state.players.find((p) => p.id === targetPlayerId);
      topCard = tp?.deck[0];
      deckLabel = `Maço de ${tp?.name ?? "Jugador"}`;
      sourceZone = "deck";
    }

    if (!topCard) return clearModal;
    return {
      ...state,
      players: state.players.map((p) =>
        p.id === player.id ? { ...p, identityAbilityUsedThisRound: true } : p
      ),
      pendingIdentityModal: {
        id: uid("idm"),
        playerId: player.id,
        cardCode: modal.cardCode,
        cardName: modal.cardName,
        title: `🕵️‍♀️ Carta Superior — ${deckLabel}`,
        subtitle: "Aquesta és la carta superior del maço (es manté boca avall al top).",
        mode: "peek_view",
        sourceZone,
        targetPlayerId,
        cardUids: [topCard.uid],
        effectKey: "jessica_drew_peek_result",
      },
      log: pushLog(state.log, player.name, `usa "Jessica Drew" → mira la carta superior del ${deckLabel}.`),
      updatedAt: now,
    };
  }

  // 3. PEEK PICK ONE (Tony Stark Futurist 3 -> 1!)
  if (modal.mode === "peek_pick_one") {
    const pickedUid = selectedUids[0];
    const poolUids = new Set(modal.cardUids ?? []);
    const topCards = player.deck.filter((c) => poolUids.has(c.uid));
    const chosen = topCards.find((c) => c.uid === pickedUid) ?? topCards[0];
    if (!chosen) return clearModal;
    const others = topCards.filter((c) => c.uid !== chosen.uid);
    const chosenInfo = catalog.byCode.get(chosen.code);
    return {
      ...clearModal,
      players: state.players.map((p) =>
        p.id === player.id
          ? {
              ...p,
              deck: p.deck.filter((c) => !poolUids.has(c.uid)),
              hand: [...p.hand, { ...chosen, faceDown: false }],
              discard: [...others.map((c) => ({ ...c, faceDown: false })), ...p.discard],
            }
          : p
      ),
      log: pushLog(
        state.log,
        player.name,
        `usa "Futurista" (Tony Stark) → afegeix "${chosenInfo?.name ?? chosen.code}" a la mà i descarta ${others.length} cartes.`
      ),
    };
  }

  // 4. PEEK ENCOUNTER THWART (Remy LeBeau / Gambit AE!)
  if (modal.mode === "peek_encounter_thwart" && state.villain) {
    const chosenUid = selectedUids[0];
    const chosen = state.villain.encounterDeck.find((c) => c.uid === chosenUid);
    if (!chosen) return clearModal;
    const ci = catalog.byCode.get(chosen.code);
    const boosts = ci?.boost ?? 0;
    const nextVillain: VillainState = {
      ...state.villain,
      encounterDeck: state.villain.encounterDeck.filter((c) => c.uid !== chosen.uid),
      encounterDiscard: [{ ...chosen, faceDown: false }, ...state.villain.encounterDiscard],
    };
    const nextState: GameState = {
      ...clearModal,
      villain: nextVillain,
      log: pushLog(
        state.log,
        player.name,
        `usa "Lladre Extraordinari" → descarta "${ci?.name ?? chosen.code}" (${boosts} ★) → treu ${boosts} d'amenaça!`
      ),
    };
    if (boosts > 0 && idCard) {
      return {
        ...nextState,
        pendingEventTarget: createDirectTargetSpec(nextState, player, idCard, {
          kind: "thwart",
          targetScope: "scheme",
          amount: boosts,
          isThwart: true,
          note: `Lladre Extraordinari (${boosts} ★)`,
        }),
      };
    }
    return nextState;
  }

  // 5. SEARCH ZONE (deck / discard / deck_and_discard / catalog / encounterDeck)
  if (modal.mode === "search_zone") {
    const pickedSet = new Set(selectedUids);

    // 5A. Set-aside catalog pick (e.g. Specialized Training 43021)
    if (modal.sourceZone === "catalog") {
      const pickedCode = selectedUids[0];
      const ci = pickedCode ? catalog.byCode.get(pickedCode) : undefined;
      if (!ci) return clearModal;
      const uses = getUsesCount(ci);
      const hpBonus = getCardStatModifiers(ci).maxHp;
      const newCard = makeInst(ci.code, { ownerId: player.id, counters: uses });
      return {
        ...clearModal,
        players: state.players.map((p) =>
          p.id === player.id
            ? {
                ...p,
                hp: p.hp + hpBonus,
                maxHp: p.maxHp + hpBonus,
                playArea: [...p.playArea, newCard],
              }
            : p
        ),
        log: pushLog(
          state.log,
          player.name,
          `usa "${modal.cardName}" → posa "${ci.name}" EN JOC des de fora de joc!`
        ),
      };
    }

    // 5B. Encounter deck search (e.g. Going Undercover -> victoryDisplay, Get the Scoop -> tuck under Silk)
    if (modal.sourceZone === "encounterDeck" && state.villain) {
      const pickedEnc = state.villain.encounterDeck.find((c) => pickedSet.has(c.uid));
      if (!pickedEnc) return clearModal;
      const ei = catalog.byCode.get(pickedEnc.code);
      if (modal.effectKey === "pss_going_undercover") {
        return {
          ...clearModal,
          villain: {
            ...state.villain,
            encounterDeck: state.villain.encounterDeck.filter((c) => c.uid !== pickedEnc.uid),
            victoryDisplay: [...(state.villain.victoryDisplay ?? []), { ...pickedEnc, faceDown: false }],
          },
          log: pushLog(
            state.log,
            player.name,
            `usa "${modal.cardName}" → envia "${ei?.name ?? pickedEnc.code}" a la Zona de Victòria!`
          ),
        };
      }
      if (modal.effectKey === "pss_get_the_scoop") {
        return {
          ...clearModal,
          villain: {
            ...state.villain,
            encounterDeck: state.villain.encounterDeck.filter((c) => c.uid !== pickedEnc.uid),
          },
          players: state.players.map((p) =>
            p.id === player.id
              ? { ...p, tuckedCards: [...(p.tuckedCards ?? []), { ...pickedEnc, faceDown: false }] }
              : p
          ),
          log: pushLog(
            state.log,
            player.name,
            `usa "${modal.cardName}" → fica "${ei?.name ?? pickedEnc.code}" sota Seda!`
          ),
        };
      }
    }

    const deckUidSet = new Set(player.deck.map((c) => c.uid));
    const allSource =
      modal.sourceZone === "deck"
        ? player.deck
        : modal.sourceZone === "discard"
        ? player.discard
        : [...player.deck, ...player.discard];
    const picked = allSource.filter((c) => pickedSet.has(c.uid));
    if (picked.length === 0) return clearModal;

    const shouldShuffleDeck = modal.sourceZone !== "discard" || modal.destination === "deck_shuffle";
    let nextPlayers = state.players.map((p) => {
      if (p.id !== player.id) return p;
      let nextDeck = p.deck.filter((c) => !pickedSet.has(c.uid));
      const nextDiscard = p.discard.filter((c) => !pickedSet.has(c.uid));
      let nextHand = [...p.hand];
      let nextPlay = [...p.playArea];
      let nextDiscount = p.nextCardCostDiscount ?? 0;
      let nextHp = p.hp;
      let nextMaxHp = p.maxHp;

      if (modal.destination === "hand") {
        nextHand = [...nextHand, ...picked.map((c) => ({ ...c, faceDown: false }))];
        if (modal.effectKey === "shuri_search_upgrade" || modal.effectKey === "pss_evaluate_threat") {
          nextDiscount += 2;
        } else if (modal.effectKey === "pss_defend_our_city") {
          nextDiscount += 1;
        }
      } else if (modal.destination === "playArea") {
        for (const c of picked) {
          const ci = catalog.byCode.get(c.code);
          const uses = getUsesCount(ci);
          const hpBonus = getCardStatModifiers(ci).maxHp;
          nextHp += hpBonus;
          nextMaxHp += hpBonus;
          nextPlay.push({
            ...c,
            faceDown: false,
            exhausted: false,
            damage: 0,
            counters: uses > 0 ? uses : c.counters,
            status: { stunned: false, confused: false, tough: false },
          });
        }
      } else if (modal.destination === "deck_shuffle") {
        nextDeck = [...nextDeck, ...picked.map((c) => ({ ...c, faceDown: false }))];
      } else if (modal.destination === "deck_top") {
        nextDeck = [...picked.map((c) => ({ ...c, faceDown: false })), ...nextDeck];
      }

      if (shouldShuffleDeck && modal.destination !== "deck_top") {
        nextDeck = shuffle(nextDeck);
      }

      return {
        ...p,
        hp: nextHp,
        maxHp: nextMaxHp,
        deck: nextDeck,
        discard: nextDiscard,
        hand: nextHand,
        playArea: nextPlay,
        nextCardCostDiscount: nextDiscount,
      };
    });

    let nextLog = state.log;
    let nextVillain = state.villain;
    const names = picked
      .map((c) => {
        const nm = catalog.byCode.get(c.code)?.name ?? c.code;
        const fromLbl = deckUidSet.has(c.uid) ? "del maço" : "del descart";
        return `"${nm}" (${fromLbl})`;
      })
      .join(", ");

    // Laura Kinney AE: draw 1 card after shuffling Honey Badger / Sisterly Bond!
    if (modal.effectKey === "laura_recycle_draw") {
      const updatedP = nextPlayers.find((p) => p.id === player.id);
      if (updatedP) {
        const res = drawCardsSimple(updatedP, 1, nextLog, nextVillain);
        nextLog = res.log;
        nextVillain = res.villain;
        nextPlayers = nextPlayers.map((p) => (p.id === player.id ? res.player : p));
      }
    }

    return {
      ...clearModal,
      players: nextPlayers,
      villain: nextVillain,
      log: pushLog(
        nextLog,
        player.name,
        `usa "${modal.cardName}" → ${names} (${
          modal.destination === "hand"
            ? modal.effectKey === "shuri_search_upgrade" || modal.effectKey === "pss_evaluate_threat"
              ? "a la mà amb -2 descompte!"
              : modal.effectKey === "pss_defend_our_city"
              ? "a la mà amb -1 descompte!"
              : "a la mà"
            : modal.destination === "playArea"
            ? "EN JOC!"
            : modal.destination === "deck_top"
            ? "al top del maço"
            : "barrejades al maço"
        })${modal.effectKey === "laura_recycle_draw" ? " + roba 1 carta!" : ""}`
      ),
    };
  }

  // 6. DISCARD HAND FOR EFFECT (and Swap hand with top of deck/discard!)
  if (modal.mode === "discard_hand_for_effect") {
    const pickedSet = new Set(selectedUids);
    const chosen = player.hand.filter((c) => pickedSet.has(c.uid));
    if (chosen.length === 0) return clearModal;
    const first = chosen[0];
    const firstInfo = catalog.byCode.get(first.code);

    // Swap with top of deck (Peter Quill AE, Domino Hero)
    if (modal.destination === "swap_deck_top" && player.deck.length > 0) {
      const [topDeck, ...restDeck] = player.deck;
      return {
        ...clearModal,
        players: state.players.map((p) =>
          p.id === player.id
            ? {
                ...markAbilityUsed(p, modal.effectKey ?? "swap", "round"),
                hand: [...p.hand.filter((c) => c.uid !== first.uid), { ...topDeck, faceDown: false }],
                deck: [{ ...first, faceDown: false }, ...restDeck],
              }
            : p
        ),
        log: pushLog(
          state.log,
          player.name,
          `usa "${modal.cardName}" → intercanvia "${firstInfo?.name}" amb la carta superior del maço!`
        ),
      };
    }

    // Swap with top of discard (Neena Thurman / Domino AE)
    if (modal.destination === "swap_discard_top" && player.discard.length > 0) {
      const [topDisc, ...restDisc] = player.discard;
      const topDiscInfo = catalog.byCode.get(topDisc.code);
      return {
        ...clearModal,
        players: state.players.map((p) =>
          p.id === player.id
            ? {
                ...markAbilityUsed(p, modal.effectKey ?? "swap", "round"),
                hand: [...p.hand.filter((c) => c.uid !== first.uid), { ...topDisc, faceDown: false }],
                discard: [{ ...first, faceDown: false }, ...restDisc],
              }
            : p
        ),
        log: pushLog(
          state.log,
          player.name,
          `usa "${modal.cardName}" → intercanvia "${firstInfo?.name}" amb "${topDiscInfo?.name}" del descart!`
        ),
      };
    }

    // Standard discard of chosen cards first
    const discardedHandPlayers = state.players.map((p) =>
      p.id === player.id
        ? {
            ...p,
            hand: p.hand.filter((c) => !pickedSet.has(c.uid)),
            discard: [...chosen.map((c) => ({ ...c, faceDown: false })), ...p.discard],
          }
        : p
    );
    const afterDiscardState: GameState = { ...clearModal, players: discardedHandPlayers };

    switch (modal.effectKey) {
      case "bruce_research_discard":
        return {
          ...afterDiscardState,
          log: pushLog(state.log, player.name, `descarta "${firstInfo?.name}" (Bruce Banner).`),
        };

      case "cap_america_ready":
        return {
          ...afterDiscardState,
          players: afterDiscardState.players.map((p) =>
            p.id === player.id
              ? { ...markAbilityUsed(p, "cap_america_ready", "round"), identityExhausted: false }
              : p
          ),
          log: pushLog(
            state.log,
            player.name,
            `usa "I Can Do This All Day!" → descarta "${firstInfo?.name}" i prepara Capitán América!`
          ),
        };

      case "cap_marvel_rechannel_pay": {
        const curP = afterDiscardState.players.find((p) => p.id === player.id)!;
        const healedHp = Math.min(curP.maxHp, curP.hp + 1);
        const drawn = drawCardsSimple(
          markAbilityUsed({ ...curP, hp: healedHp }, "cap_marvel_rechannel", "round"),
          1,
          state.log,
          state.villain
        );
        return {
          ...afterDiscardState,
          players: afterDiscardState.players.map((p) => (p.id === player.id ? drawn.player : p)),
          villain: drawn.villain,
          log: pushLog(
            drawn.log,
            player.name,
            `usa "Rechannel" (gasta "${firstInfo?.name}") → cura +1 PV (${healedHp}/${curP.maxHp}) i roba 1 carta!`
          ),
        };
      }

      case "maximoff_siblings": {
        const curP = afterDiscardState.players.find((p) => p.id === player.id)!;
        const siblingName = modal.cardCode === "14001b" ? "scarlet witch" : "quicksilver";
        const siblingAe = modal.cardCode === "14001b" ? "wanda maximoff" : "pietro maximoff";
        const siblingInPlay = state.players.some((op) => {
          const idC = catalog.byCode.get(getActiveIdCode(op));
          const rn = (idC?.real_name || "").toLowerCase();
          if (op.id !== player.id && (rn === siblingName || rn === siblingAe)) return true;
          return op.playArea.some((c) => {
            const ci = catalog.byCode.get(c.code);
            const arn = (ci?.real_name || "").toLowerCase();
            return arn === siblingName || arn === siblingAe;
          });
        });
        const drawCount = siblingInPlay ? 3 : 2;
        const drawn = drawCardsSimple(
          markAbilityUsed(curP, "maximoff_siblings", "round"),
          drawCount,
          state.log,
          state.villain
        );
        return {
          ...afterDiscardState,
          players: afterDiscardState.players.map((p) => (p.id === player.id ? drawn.player : p)),
          villain: drawn.villain,
          log: pushLog(
            drawn.log,
            player.name,
            `usa "Superpowered Siblings" → descarta 2 cartes i roba ${drawCount} cartes${
              siblingInPlay ? " (bonus de germans!)" : ""
            }!`
          ),
        };
      }

      case "adam_battle_mage": {
        const aspect = (firstInfo?.faction_code || "").toLowerCase();
        const markedPlayers = afterDiscardState.players.map((p) =>
          p.id === player.id ? markAbilityUsed(p, "adam_battle_mage", "phase") : p
        );
        const base: GameState = { ...afterDiscardState, players: markedPlayers };
        if (aspect === "aggression" && idCard) {
          return {
            ...base,
            pendingEventTarget: createDirectTargetSpec(base, player, idCard, {
              kind: "attack",
              targetScope: "enemy",
              amount: 2,
              isAttack: false,
              note: "Mag de Batalla (Agressivitat)",
            }),
            log: pushLog(state.log, player.name, `usa "Mag de Batalla" (descarta Agressivitat) → 2 dany a un enemic!`),
          };
        }
        if (aspect === "justice" && idCard) {
          return {
            ...base,
            pendingEventTarget: createDirectTargetSpec(base, player, idCard, {
              kind: "thwart",
              targetScope: "scheme",
              amount: 2,
              isThwart: false,
              note: "Mag de Batalla (Justícia)",
            }),
            log: pushLog(state.log, player.name, `usa "Mag de Batalla" (descarta Justícia) → -2 amenaça d'un pla!`),
          };
        }
        if (aspect === "protection") {
          return {
            ...base,
            pendingFriendlyTarget: {
              id: uid("ft"),
              actorPlayerId: player.id,
              cardCode: modal.cardCode,
              cardName: modal.cardName,
              kind: "heal",
              amount: 1,
              allowAllies: true,
            },
            log: pushLog(state.log, player.name, `usa "Mag de Batalla" (descarta Protecció) → cura 1 dany d'un aliat!`),
          };
        }
        if (aspect === "leadership") {
          return {
            ...base,
            players: base.players.map((p) =>
              p.id === player.id ? { ...p, roundHeroStatBonus: (p.roundHeroStatBonus ?? 0) + 1 } : p
            ),
            log: pushLog(
              state.log,
              player.name,
              `usa "Mag de Batalla" (descarta Lideratge) → +1 INT, +1 ATC i +1 DEF aquesta ronda!`
            ),
          };
        }
        return {
          ...base,
          log: pushLog(
            state.log,
            player.name,
            `usa "Mag de Batalla" descartant "${firstInfo?.name}" (no pertany a cap dels 4 aspectes).`
          ),
        };
      }

      case "adam_clear_status": {
        const curP = afterDiscardState.players.find((p) => p.id === player.id)!;
        const nextStatus = { ...curP.status };
        let cleared = "";
        if (nextStatus.stunned) {
          nextStatus.stunned = false;
          cleared = "Atordit";
        } else if (nextStatus.confused) {
          nextStatus.confused = false;
          cleared = "Confús";
        } else if (nextStatus.tough) {
          nextStatus.tough = false;
          cleared = "Dur";
        }
        return {
          ...afterDiscardState,
          players: afterDiscardState.players.map((p) =>
            p.id === player.id ? { ...p, status: nextStatus } : p
          ),
          log: pushLog(
            state.log,
            player.name,
            `usa "Adam Warlock (AE)" → descarta "${firstInfo?.name}" i retira estat ${cleared}!`
          ),
        };
      }

      case "clint_search_bow_pay":
        return triggerIdentityActiveAbility(afterDiscardState, player.id, "_clint_search_bow_exec", catalog, allCards);

      case "sam_search_helmet_pay": {
        const isWild = getCardResources(firstInfo).wild > 0;
        return triggerIdentityActiveAbility(
          afterDiscardState,
          player.id,
          isWild ? "_sam_search_helmet_play" : "_sam_search_helmet_hand",
          catalog,
          allCards
        );
      }

      case "nightcrawler_return_bamf_pay":
        return triggerIdentityActiveAbility(
          afterDiscardState,
          player.id,
          "_nightcrawler_return_bamf_exec",
          catalog,
          allCards
        );

      case "bucky_search_arm_pay":
        return triggerIdentityActiveAbility(afterDiscardState, player.id, "_bucky_search_arm_exec", catalog, allCards);

      case "wade_search_event_pay": {
        const eligible = afterDiscardState.players
          .find((p) => p.id === player.id)!
          .deck.filter((c) => {
            const ci = catalog.byCode.get(c.code);
            return ci?.type_code === "event" && ci.card_set_code === "deadpool";
          });
        return {
          ...afterDiscardState,
          players: afterDiscardState.players.map((p) =>
            p.id === player.id ? markAbilityUsed(p, "wade_search_event", "round") : p
          ),
          pendingIdentityModal:
            eligible.length > 0
              ? {
                  id: uid("idm"),
                  playerId: player.id,
                  cardCode: modal.cardCode,
                  cardName: modal.cardName,
                  title: "🌮 Wade Wilson — Tria Esdeveniment de Deadpool",
                  subtitle: "Afegeix 1 esdeveniment de Deadpool del teu maço a la mà.",
                  mode: "search_zone",
                  sourceZone: "deck",
                  cardUids: eligible.map((c) => c.uid),
                  minSelect: 1,
                  maxSelect: 1,
                  destination: "hand",
                  effectKey: "wade_search_event_pick",
                }
              : null,
          log: pushLog(
            state.log,
            player.name,
            `descarta "${firstInfo?.name}" per cercar un esdeveniment de Deadpool.`
          ),
        };
      }

      case "sam_wilson_search_bird_pay": {
        const curP = afterDiscardState.players.find((p) => p.id === player.id)!;
        const eligible = [...curP.deck, ...curP.discard].filter((c) =>
          hasTrait(catalog.byCode.get(c.code), "bird")
        );
        return {
          ...afterDiscardState,
          players: afterDiscardState.players.map((p) =>
            p.id === player.id ? markAbilityUsed(p, "sam_wilson_search_bird", "round") : p
          ),
          pendingIdentityModal:
            eligible.length > 0
              ? {
                  id: uid("idm"),
                  playerId: player.id,
                  cardCode: modal.cardCode,
                  cardName: modal.cardName,
                  title: "🦅 Sam Wilson — Tria Carta Bird",
                  subtitle: "Afegeix 1 carta Bird del maço o descart a la mà.",
                  mode: "search_zone",
                  sourceZone: "deck_and_discard",
                  cardUids: eligible.map((c) => c.uid),
                  minSelect: 1,
                  maxSelect: 1,
                  destination: "hand",
                  effectKey: "sam_wilson_search_bird_pick",
                }
              : null,
          log: pushLog(state.log, player.name, `descarta "${firstInfo?.name}" per cercar una carta Bird.`),
        };
      }

      case "riri_progress_pay": {
        const curP = afterDiscardState.players.find((p) => p.id === player.id)!;
        const nextC = (curP.identityCounters ?? 0) + 1;
        return {
          ...afterDiscardState,
          players: afterDiscardState.players.map((p) =>
            p.id === player.id
              ? {
                  ...markAbilityUsed(p, "riri_progress", "round"),
                  identityCounters: nextC,
                  identityCounterLabel: "Progrés",
                }
              : p
          ),
          log: pushLog(
            state.log,
            player.name,
            `usa "Child Prodigy" (gasta "${firstInfo?.name}") → +1 Progrés (ara: ${nextC}).`
          ),
        };
      }

      case "cyclops_optic_blast_pay": {
        return {
          ...afterDiscardState,
          players: afterDiscardState.players.map((p) =>
            p.id === player.id ? markAbilityUsed(p, "cyclops_optic_blast", "round") : p
          ),
          pendingEventTarget: idCard
            ? createDirectTargetSpec(afterDiscardState, player, idCard, {
                kind: "attack",
                targetScope: "enemy",
                amount: 3,
                isAttack: true,
                note: "Raig Òptic (enemic amb millora)",
              })
            : null,
          log: pushLog(
            state.log,
            player.name,
            `gasta "${firstInfo?.name}" per disparar Raig Òptic (3 de dany)!`
          ),
        };
      }
    }
    return afterDiscardState;
  }

  // 7. SELECT PLAY CARD (Rocket Tech, Spectrum Flip, Maria Hill move counter)
  if (modal.mode === "select_play_card") {
    const pickedUid = selectedUids[0];
    const targetCard = player.playArea.find((c) => c.uid === pickedUid);
    if (!targetCard) return clearModal;
    const ti = catalog.byCode.get(targetCard.code);

    if (modal.effectKey === "rocket_tinkering") {
      const updatedP: PlayerState = {
        ...markAbilityUsed(player, "rocket_tinkering", "round"),
        playArea: player.playArea.filter((c) => c.uid !== targetCard.uid),
        discard: [{ ...targetCard, exhausted: false, damage: 0, counters: 0 }, ...player.discard],
      };
      const drawn = drawCardsSimple(updatedP, 2, state.log, state.villain);
      return {
        ...clearModal,
        players: state.players.map((p) => (p.id === player.id ? drawn.player : p)),
        villain: drawn.villain,
        log: pushLog(
          drawn.log,
          player.name,
          `usa "Tinkering" → descarta "${ti?.name}" i roba 2 cartes!`
        ),
      };
    }

    if (modal.effectKey === "spectrum_flip_form") {
      return {
        ...clearModal,
        players: state.players.map((p) =>
          p.id === player.id
            ? {
                ...p,
                playArea: p.playArea.map((c) =>
                  ["21002", "21003", "21004"].includes(c.code)
                    ? { ...c, faceDown: c.uid !== targetCard.uid }
                    : c
                ),
              }
            : p
        ),
        log: pushLog(
          state.log,
          player.name,
          `⚡ Transformació d'Energia: Spectrum canvia a forma "${ti?.name}"!`
        ),
      };
    }

    if (modal.effectKey === "maria_hill_move_src") {
      const dests = player.playArea.filter((c) => {
        if (c.uid === targetCard.uid) return false;
        const ci = catalog.byCode.get(c.code);
        return ci?.type_code === "support" && hasTrait(ci, "s.h.i.e.l.d.");
      });
      return {
        ...state,
        pendingIdentityModal: {
          id: uid("idm"),
          playerId: player.id,
          cardCode: modal.cardCode,
          cardName: modal.cardName,
          title: "📦 Maria Hill — Moure Comptador (Destí)",
          subtitle: `Tria a quin suport S.H.I.E.L.D. moure 1 comptador des de "${ti?.name}".`,
          mode: "select_play_card",
          sourceZone: "playArea",
          cardUids: dests.map((c) => c.uid),
          minSelect: 1,
          maxSelect: 1,
          effectKey: `maria_hill_move_dst:${targetCard.uid}`,
        },
        updatedAt: now,
      };
    }

    if (modal.effectKey?.startsWith("maria_hill_move_dst:")) {
      const srcUid = modal.effectKey.slice("maria_hill_move_dst:".length);
      const srcCard = player.playArea.find((c) => c.uid === srcUid);
      const srcInfo = srcCard ? catalog.byCode.get(srcCard.code) : undefined;
      return {
        ...clearModal,
        players: state.players.map((p) =>
          p.id === player.id
            ? {
                ...markAbilityUsed(p, "maria_hill_reassignment", "round"),
                playArea: p.playArea.map((c) => {
                  if (c.uid === srcUid) return { ...c, counters: Math.max(0, c.counters - 1) };
                  if (c.uid === targetCard.uid) return { ...c, counters: c.counters + 1 };
                  return c;
                }),
              }
            : p
        ),
        log: pushLog(
          state.log,
          player.name,
          `usa "Reassignment" → mou 1 comptador de "${srcInfo?.name}" a "${ti?.name}"!`
        ),
      };
    }
  }

  // 8. CHOOSE OPTION (Gwen Stacy)
  if (modal.mode === "choose_option" && payload.optionId) {
    if (modal.effectKey === "gwen_ticket_or_george") {
      if (payload.optionId === "shuffle_ticket") {
        const ticket = player.discard.find((c) =>
          isNamed(catalog.byCode.get(c.code), "Ticket to the Multiverse")
        );
        if (!ticket) return clearModal;
        return {
          ...clearModal,
          players: state.players.map((p) =>
            p.id === player.id
              ? {
                  ...markAbilityUsed(p, "gwen_ticket_or_george", "round"),
                  discard: p.discard.filter((c) => c.uid !== ticket.uid),
                  deck: shuffle([...p.deck, { ...ticket, faceDown: false }]),
                }
              : p
          ),
          log: pushLog(
            state.log,
            player.name,
            `usa "Gwen Stacy" → barreja "Ticket to the Multiverse" al maço!`
          ),
        };
      }
      if (payload.optionId === "ready_george") {
        const george = player.playArea.find((c) =>
          isNamed(catalog.byCode.get(c.code), "George Stacy")
        );
        if (!george) return clearModal;
        return {
          ...clearModal,
          players: state.players.map((p) =>
            p.id === player.id
              ? {
                  ...markAbilityUsed(p, "gwen_ticket_or_george", "round"),
                  playArea: p.playArea.map((c) =>
                    c.uid === george.uid ? { ...c, exhausted: false } : c
                  ),
                }
              : p
          ),
          log: pushLog(state.log, player.name, `usa "Gwen Stacy" → prepara "George Stacy"!`),
        };
      }
    }

    // BUG #1: Official Obligation choice resolution!
    if (modal.effectKey?.startsWith("obligation:")) {
      const obUid = modal.effectKey.slice("obligation:".length);
      const obInst = player.obligations.find((c) => c.uid === obUid);
      const obInfo = obInst ? catalog.byCode.get(obInst.code) : catalog.byCode.get(modal.cardCode);
      const obName = obInfo?.name ?? modal.cardName;

      if (payload.optionId === "exhaust_ae_remove") {
        return {
          ...clearModal,
          players: state.players.map((p) =>
            p.id === player.id
              ? {
                  ...p,
                  isAlterEgo: true,
                  identityExhausted: true,
                  obligations: p.obligations.filter((c) => c.uid !== obUid),
                }
              : p
          ),
          log: pushLog(
            state.log,
            player.name,
            `📋 Obligació "${obName}": gira a Alter-Ego, s'esgota i RETIRA l'obligació de la partida!`,
            "phase"
          ),
        };
      }

      if (payload.optionId === "accept_penalty") {
        const en = (obInfo?.real_text || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
        const isPersistent = !/discard this obligation/i.test(en);

        if (isPersistent) {
          return {
            ...clearModal,
            log: pushLog(
              state.log,
              player.name,
              `⚠️ Obligació "${obName}" es queda activa a la zona d'obligacions de ${player.name}.`,
              "phase"
            ),
          };
        }

        // Discard obligation to encounter discard and auto-apply standard 2nd bullet penalties!
        const bullets = en.split("•");
        const secondBullet = bullets[bullets.length - 1] || en;
        const notes: string[] = [];
        let nextVillain = state.villain;
        let nextPlayers = state.players.map((p) => {
          if (p.id !== player.id) return p;
          let nextP: PlayerState = {
            ...p,
            obligations: p.obligations.filter((c) => c.uid !== obUid),
          };
          if (/you are stunned/i.test(secondBullet)) {
            nextP = { ...nextP, status: { ...nextP.status, stunned: true } };
            notes.push("queda Atordit");
          }
          if (/you are confused/i.test(secondBullet)) {
            nextP = { ...nextP, status: { ...nextP.status, confused: true } };
            notes.push("queda Confús");
          }
          const dmgM = secondBullet.match(/(?:take|deal)\s+(\d+)\s+damage/i);
          if (dmgM) {
            const d = parseInt(dmgM[1], 10);
            nextP = { ...nextP, hp: Math.max(0, nextP.hp - d) };
            notes.push(`-${d} PV`);
          }
          if (/discard half of the cards in your hand/i.test(secondBullet)) {
            const cnt = Math.floor(nextP.hand.length / 2);
            if (cnt > 0) {
              const disc = nextP.hand.slice(-cnt);
              nextP = {
                ...nextP,
                hand: nextP.hand.slice(0, nextP.hand.length - cnt),
                discard: [...disc, ...nextP.discard],
              };
              notes.push(`descarta ${cnt} carta(es) de la mà`);
            }
          }
          return nextP;
        });

        if (nextVillain) {
          let nextAcc = nextVillain.accelerationTokens;
          let nextThreat = nextVillain.mainSchemeThreat;
          if (/1 acceleration token/i.test(secondBullet)) {
            nextAcc += 1;
            notes.push("+1 acceleració");
          }
          const thM = secondBullet.match(/place (\d+) threat on the main scheme/i);
          if (thM && !/if you cannot/i.test(secondBullet)) {
            const t = parseInt(thM[1], 10);
            nextThreat += t;
            notes.push(`+${t} amenaça al Pla Principal`);
          }
          nextVillain = {
            ...nextVillain,
            accelerationTokens: nextAcc,
            mainSchemeThreat: nextThreat,
            encounterDiscard: obInst
              ? [{ ...obInst, faceDown: false }, ...nextVillain.encounterDiscard]
              : nextVillain.encounterDiscard,
          };
        }

        return {
          ...clearModal,
          players: nextPlayers,
          villain: nextVillain,
          log: pushLog(
            state.log,
            player.name,
            `⚠️ Obligació "${obName}" resolta (2a opció → descartada)${
              notes.length > 0 ? `: ${notes.join(", ")}.` : " (aplica l'efecte específic si escau)."
            }`,
            "phase"
          ),
        };
      }
    }
  }

  return clearModal;
}

/**
 * GROUP 5: Extended Form-Change Responses (called right after FLIP_IDENTITY / SET_IDENTITY_FORM).
 */
export function applyExtendedFormChangeResponses(
  state: GameState,
  playerId: string,
  newCard: CardData | undefined,
  catalog: CardCatalogIndex
): GameState {
  if (!newCard) return state;
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return state;
  const now = Date.now();
  const code = newCard.code;

  // Drax AE (19001b): Remove all vengeance counters, heal 2 per counter
  if (code === "19001b") {
    const v = player.identityCounters ?? 0;
    if (v > 0) {
      const heal = v * 2;
      const nextHp = Math.min(player.maxHp, player.hp + heal);
      return {
        ...state,
        players: state.players.map((p) =>
          p.id === playerId ? { ...p, identityCounters: 0, hp: nextHp } : p
        ),
        log: pushLog(
          state.log,
          newCard.name,
          `💚 Resposta Forçada: retira ${v} Venjança → cura +${heal} PV (${nextHp}/${player.maxHp} PV).`
        ),
        updatedAt: now,
      };
    }
  }

  // Spectrum Hero (21001a): Choose a facedown energy form upgrade -> flip faceup!
  if (code === "21001a") {
    const facedownForms = player.playArea.filter(
      (c) => ["21002", "21003", "21004"].includes(c.code) && c.faceDown
    );
    if (facedownForms.length > 0) {
      return {
        ...state,
        pendingIdentityModal: {
          id: uid("idm"),
          playerId,
          cardCode: newCard.code,
          cardName: newCard.name,
          title: "⚡ Spectrum — Transformació d'Energia",
          subtitle: "Tria quina forma d'energia vols girar boca amunt!",
          mode: "select_play_card",
          sourceZone: "playArea",
          cardUids: facedownForms.map((c) => c.uid),
          minSelect: 1,
          maxSelect: 1,
          effectKey: "spectrum_flip_form",
        },
        updatedAt: now,
      };
    }
  }

  // Monica Rambeau AE (21001b): Power Down -> turn all energy forms facedown
  if (code === "21001b") {
    return {
      ...state,
      players: state.players.map((p) =>
        p.id === playerId
          ? {
              ...p,
              playArea: p.playArea.map((c) =>
                ["21002", "21003", "21004"].includes(c.code) ? { ...c, faceDown: true } : c
              ),
            }
          : p
      ),
      log: pushLog(state.log, newCard.name, `Resposta Forçada: totes les formes d'energia passen a boca avall.`),
      updatedAt: now,
    };
  }

  // War Machine Hero (23001a): Place 5 ammo counters
  if (code === "23001a") {
    const nextAmmo = (player.identityCounters ?? 0) + 5;
    return {
      ...state,
      players: state.players.map((p) =>
        p.id === playerId
          ? { ...p, identityCounters: nextAmmo, identityCounterLabel: "Munició" }
          : p
      ),
      log: pushLog(state.log, newCard.name, `🔫 Locked and Loaded: +5 comptadors de Munició (ara: ${nextAmmo})!`),
      updatedAt: now,
    };
  }

  // James Rhodes AE (23001b): Discard all ammo counters
  if (code === "23001b" && (player.identityCounters ?? 0) > 0) {
    return {
      ...state,
      players: state.players.map((p) => (p.id === playerId ? { ...p, identityCounters: 0 } : p)),
      log: pushLog(state.log, newCard.name, `Resposta Forçada: es descarten tots els comptadors de Munició.`),
      updatedAt: now,
    };
  }

  // Miles Morales AE (27030b): Shuffle 1 Spider-Man card from discard into deck
  if (code === "27030b") {
    const eligible = player.discard.filter((c) => catalog.byCode.get(c.code)?.card_set_code === "miles_morales");
    if (eligible.length > 0) {
      return {
        ...state,
        pendingIdentityModal: {
          id: uid("idm"),
          playerId,
          cardCode: newCard.code,
          cardName: newCard.name,
          title: "🕷️ Miles Morales — Reciclar Carta",
          subtitle: "Tria 1 carta de Spider-Man del descart per barrejar al maço.",
          mode: "search_zone",
          sourceZone: "discard",
          cardUids: eligible.map((c) => c.uid),
          minSelect: 1,
          maxSelect: 1,
          destination: "deck_shuffle",
          effectKey: "miles_ae_recycle",
        },
        updatedAt: now,
      };
    }
  }

  // Colossus AE (32001b): Shuffle 1 Colossus card from discard into deck
  if (code === "32001b") {
    const eligible = player.discard.filter((c) => catalog.byCode.get(c.code)?.card_set_code === "colossus");
    if (eligible.length > 0) {
      return {
        ...state,
        pendingIdentityModal: {
          id: uid("idm"),
          playerId,
          cardCode: newCard.code,
          cardName: newCard.name,
          title: "🎨 Piotr Rasputin — Reciclar Carta",
          subtitle: "Tria 1 carta de Coloso del descart per barrejar al maço.",
          mode: "search_zone",
          sourceZone: "discard",
          cardUids: eligible.map((c) => c.uid),
          minSelect: 1,
          maxSelect: 1,
          destination: "deck_shuffle",
          effectKey: "colossus_ae_recycle",
        },
        updatedAt: now,
      };
    }
  }

  // Rogue AE (38001b): Set Touched aside
  if (code === "38001b") {
    const touched = player.playArea.find((c) => isNamed(catalog.byCode.get(c.code), "Touched"));
    if (touched) {
      return {
        ...state,
        players: state.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                playArea: p.playArea.filter((c) => c.uid !== touched.uid),
                setAsideCards: [...(p.setAsideCards ?? []), { ...touched, attachedToUid: undefined, attachedToKind: undefined }],
              }
            : p
        ),
        log: pushLog(state.log, newCard.name, `Resposta Forçada: Touched s'aparta fora de joc.`),
        updatedAt: now,
      };
    }
  }

  // Bishop AE (45001b): Add a Temporal card from discard to hand
  if (code === "45001b") {
    const eligible = player.discard.filter((c) => hasTrait(catalog.byCode.get(c.code), "temporal"));
    if (eligible.length > 0) {
      return {
        ...state,
        pendingIdentityModal: {
          id: uid("idm"),
          playerId,
          cardCode: newCard.code,
          cardName: newCard.name,
          title: "⏳ Lucas Bishop — Recuperar Temporal",
          subtitle: "Tria 1 carta Temporal del descart per afegir a la mà.",
          mode: "search_zone",
          sourceZone: "discard",
          cardUids: eligible.map((c) => c.uid),
          minSelect: 1,
          maxSelect: 1,
          destination: "hand",
          effectKey: "bishop_ae_temporal",
        },
        updatedAt: now,
      };
    }
  }

  // Magik Hero (45030a, flipped from Illyana 45030b): Interrupt when changing to hero -> Spell from discard on top of deck!
  if (code === "45030a" && !player.identityPhaseFlags?.magik_flip_spell) {
    const spells = player.discard.filter((c) => hasTrait(catalog.byCode.get(c.code), "spell"));
    if (spells.length > 0) {
      return {
        ...state,
        players: state.players.map((p) =>
          p.id === playerId
            ? { ...p, identityPhaseFlags: { ...(p.identityPhaseFlags ?? {}), magik_flip_spell: true } }
            : p
        ),
        pendingIdentityModal: {
          id: uid("idm"),
          playerId,
          cardCode: "45030b",
          cardName: "Illyana Rasputin",
          title: "🔮 Illyana — Posar Encanteri al Top",
          subtitle: "En girar a Heroi: tria 1 Encanteri (Spell) del descart per posar-lo al top del maço!",
          mode: "search_zone",
          sourceZone: "discard",
          cardUids: spells.map((c) => c.uid),
          minSelect: 1,
          maxSelect: 1,
          destination: "deck_top",
          effectKey: "magik_flip_spell",
        },
        updatedAt: now,
      };
    }
  }

  // Iceman AE (46001b): Shuffle 1 Ice card from discard per Frostbite in play
  if (code === "46001b") {
    const frostbitesInPlay = Math.max(0, 6 - (player.setAsideCards?.length ?? 6));
    const iceCards = player.discard.filter((c) => hasTrait(catalog.byCode.get(c.code), "ice"));
    if (frostbitesInPlay > 0 && iceCards.length > 0) {
      const maxPick = Math.min(frostbitesInPlay, iceCards.length);
      return {
        ...state,
        pendingIdentityModal: {
          id: uid("idm"),
          playerId,
          cardCode: newCard.code,
          cardName: newCard.name,
          title: `❄️ Bobby Drake — Reciclar fins ${maxPick} carta(es) Ice`,
          subtitle: `Hi ha ${frostbitesInPlay} Frostbite en joc. Tria fins a ${maxPick} cartes Ice del descart per barrejar al maço.`,
          mode: "search_zone",
          sourceZone: "discard",
          cardUids: iceCards.map((c) => c.uid),
          minSelect: 1,
          maxSelect: maxPick,
          destination: "deck_shuffle",
          effectKey: "iceman_cool_off",
        },
        updatedAt: now,
      };
    }
  }

  // Magneto AE (49001b): Shuffle top 3 cards of discard pile into deck automatically!
  if (code === "49001b" && player.discard.length > 0) {
    const top3 = player.discard.slice(0, 3);
    const restDisc = player.discard.slice(3);
    return {
      ...state,
      players: state.players.map((p) =>
        p.id === playerId
          ? {
              ...p,
              discard: restDisc,
              deck: shuffle([...p.deck, ...top3.map((c) => ({ ...c, faceDown: false }))]),
            }
          : p
      ),
      log: pushLog(
        state.log,
        newCard.name,
        `🧲 Survivor: barreja automàticament les ${top3.length} cartes superiors del descart al maço!`
      ),
      updatedAt: now,
    };
  }

  // Echo Hero (60037a, flipped from Maya Lopez 60037b): Search deck for aspect or basic event -> hand!
  if (code === "60037a") {
    const events = player.deck.filter((c) => {
      const ci = catalog.byCode.get(c.code);
      return ci?.type_code === "event" && ci.faction_code !== "hero";
    });
    if (events.length > 0) {
      return {
        ...state,
        pendingIdentityModal: {
          id: uid("idm"),
          playerId,
          cardCode: "60037b",
          cardName: "Maya Lopez",
          title: "🥁 Maya Lopez — Cercar Esdeveniment",
          subtitle: "En girar a Heroi: tria 1 esdeveniment d'aspecte o bàsic del maço per afegir a la mà.",
          mode: "search_zone",
          sourceZone: "deck",
          cardUids: events.map((c) => c.uid),
          minSelect: 1,
          maxSelect: 1,
          destination: "hand",
          effectKey: "echo_flip_event",
        },
        updatedAt: now,
      };
    }
  }

  // Elektra Hero (63001a): Shuffle top Ninja card into encounter deck
  if (code === "63001a" && player.specialDeck?.activeCard && state.villain) {
    const topNinja = player.specialDeck.activeCard;
    const [nextActive, ...restCards] = player.specialDeck.cards;
    return {
      ...state,
      players: state.players.map((p) =>
        p.id === playerId && p.specialDeck
          ? {
              ...p,
              specialDeck: {
                ...p.specialDeck,
                activeCard: nextActive ?? null,
                cards: restCards,
              },
            }
          : p
      ),
      villain: {
        ...state.villain,
        encounterDeck: shuffle([...state.villain.encounterDeck, { ...topNinja, faceDown: true }]),
      },
      log: pushLog(state.log, "Elektra", `🥷 Ninja Training: barreja la carta superior del maço Ninja al maço d'encontres!`),
      updatedAt: now,
    };
  }

  return state;
}

/**
 * GROUP 4: Phase transition triggers (END_PLAYER_PHASE and NEXT_ROUND / start of player phase).
 * Includes Wolverine Healing Factor (+2 HP), Hulk Enraged (discard hand), Tigra On the Hunt,
 * Iron Fist chi heal, Rogue Touched reset, Nebula Combat Protocols alert!
 */
export function applyStartPlayerPhaseIdentityTriggers(
  state: GameState,
  catalog: CardCatalogIndex
): GameState {
  let nextLog = state.log;
  let nextVillain = state.villain;
  const nextPlayers = state.players.map((p) => {
    let cur = p;
    if (cur.isAlterEgo) return cur;
    const activeCode = getActiveIdCode(cur);

    // Wolverine (35001a): Healing Factor -> Heal 2 damage after player phase begins!
    if (activeCode === "35001a") {
      if (cur.hp < cur.maxHp) {
        const nextHp = Math.min(cur.maxHp, cur.hp + 2);
        cur = { ...cur, hp: nextHp };
        nextLog = pushLog(
          nextLog,
          cur.name,
          `🧬 Factor Curatiu (Lobezno): cura +2 PV a l'inici de la Fase dels Jugadors (${nextHp}/${cur.maxHp} PV)!`
        );
      }
    }

    // Tigra (56001a): On the Hunt -> Draw 1 card per engaged minion (max 3)!
    if (activeCode === "56001a" && cur.engagedMinions.length > 0) {
      const drawAmt = Math.min(3, cur.engagedMinions.length);
      const res = drawCardsSimple(cur, drawAmt, nextLog, nextVillain);
      cur = res.player;
      nextVillain = res.villain;
      nextLog = pushLog(
        res.log,
        cur.name,
        `🐯 On the Hunt (Tigra): roba ${drawAmt} ${drawAmt === 1 ? "carta" : "cartes"} pels sequaços enfrontats!`
      );
    }

    // Rogue (38001a): Forced Response -> set Touched aside at start of player phase
    if (activeCode === "38001a") {
      const touched = cur.playArea.find((c) => isNamed(catalog.byCode.get(c.code), "Touched"));
      if (touched) {
        cur = {
          ...cur,
          playArea: cur.playArea.filter((c) => c.uid !== touched.uid),
          setAsideCards: [...(cur.setAsideCards ?? []), { ...touched, attachedToUid: undefined, attachedToKind: undefined }],
        };
        nextLog = pushLog(nextLog, cur.name, `🧤 Pícara: Touched torna a la zona apartada a l'inici de la fase.`);
      }
    }

    // Nebula (22001a): Combat Protocols reminder if Technique upgrades are in play
    if (activeCode === "22001a") {
      const techs = cur.playArea.filter((c) => hasTrait(catalog.byCode.get(c.code), "technique"));
      if (techs.length > 0) {
        const names = techs.map((c) => catalog.byCode.get(c.code)?.name ?? c.code).join(", ");
        nextLog = pushLog(
          nextLog,
          cur.name,
          `🤖 Protocols de Combat (Nébula): resol les habilitats Especials i descarta: ${names}!`
        );
      }
    }

    return cur;
  });

  return { ...state, players: nextPlayers, villain: nextVillain, log: nextLog };
}

/**
 * GROUP 4 (End of Player Phase): Hulk Enraged (discard hand before refill) & Iron Fist chi heal.
 */
export function applyPreEndPlayerPhaseIdentityTriggers(
  player: PlayerState,
  log: GameLogEntry[]
): { player: PlayerState; log: GameLogEntry[] } {
  let cur = player;
  let nextLog = log;
  if (cur.isAlterEgo) return { player: cur, log: nextLog };
  const activeCode = getActiveIdCode(cur);

  // Hulk (10001a): Enraged -> Forced Interrupt: When your turn ends, discard your hand!
  if (activeCode === "10001a" && cur.hand.length > 0) {
    const count = cur.hand.length;
    cur = {
      ...cur,
      discard: [...cur.hand.map((c) => ({ ...c, faceDown: false })), ...cur.discard],
      hand: [],
    };
    nextLog = pushLog(
      nextLog,
      cur.name,
      `💢 Enfurecido (Hulk): descarta automàticament les ${count} cartes de la mà abans de reposar!`
    );
  }

  // Iron Fist (64001a): Remove all but 4 chi counters and heal 1 per removed!
  if (activeCode === "64001a" && (cur.identityCounters ?? 0) > 4) {
    const removed = (cur.identityCounters ?? 0) - 4;
    const nextHp = Math.min(cur.maxHp, cur.hp + removed);
    cur = { ...cur, identityCounters: 4, hp: nextHp };
    nextLog = pushLog(
      nextLog,
      cur.name,
      `🐉 Iron Fist: retira ${removed} comptadors de Chi sobrants i cura +${removed} PV (${nextHp}/${cur.maxHp} PV)!`
    );
  }

  return { player: cur, log: nextLog };
}

/**
 * GROUP 6: Groot Flora Colossus pre-damage absorption!
 */
export function applyGrootDamageAbsorption(
  player: PlayerState,
  incomingDamage: number
): { remainingDamage: number; nextPlayer: PlayerState; absorbed: number } {
  if (incomingDamage <= 0 || player.isAlterEgo) {
    return { remainingDamage: incomingDamage, nextPlayer: player, absorbed: 0 };
  }
  if (getActiveIdCode(player) !== "16001a") {
    return { remainingDamage: incomingDamage, nextPlayer: player, absorbed: 0 };
  }
  const growth = player.identityCounters ?? 0;
  if (growth <= 0) {
    return { remainingDamage: incomingDamage, nextPlayer: player, absorbed: 0 };
  }
  const absorbed = Math.min(growth, incomingDamage);
  return {
    remainingDamage: incomingDamage - absorbed,
    nextPlayer: { ...player, identityCounters: growth - absorbed },
    absorbed,
  };
}

/**
 * GROUP 6: Post-damage identity triggers!
 * - Deadpool (44001a): Prevent defeat -> set HP to 1, flip to AE, +1 acceleration token!
 * - X-23 (43001a): Ready X-23 (1/phase)!
 * - Spider-Ham (30001a): +1 toon counter!
 * - Bishop (45001a): Energy Absorption (when attack damage > 0 -> discard N from deck, add resource cards to hand)!
 */
export function applyPlayerTookDamageIdentityTriggers(
  state: GameState,
  playerId: string,
  damageTaken: number,
  fromAttack: boolean,
  catalog: CardCatalogIndex
): GameState {
  if (damageTaken <= 0) return state;
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.isAlterEgo) return state;
  const activeCode = getActiveIdCode(player);
  let nextState = state;

  // Deadpool (44001a): The Regeneratin' Degenerate!
  if (activeCode === "44001a" && player.hp <= 0 && nextState.villain) {
    nextState = {
      ...nextState,
      outcome: "ongoing",
      outcomeReason: undefined,
      players: nextState.players.map((p) =>
        p.id === playerId ? { ...p, hp: 1, isAlterEgo: true } : p
      ),
      villain: {
        ...nextState.villain,
        accelerationTokens: nextState.villain.accelerationTokens + 1,
      },
      log: pushLog(
        nextState.log,
        player.name,
        `🌮 Regeneratin' Degenerate (Deadpool): evita la derrota! PV → 1, gira a Alter-Ego i +1 fitxa d'acceleració!`
      ),
    };
    return nextState;
  }

  // X-23 (43001a): Living Weapon -> Ready X-23 (1/phase)
  if (activeCode === "43001a" && player.hp > 0 && !player.identityPhaseFlags?.x23_ready) {
    nextState = {
      ...nextState,
      players: nextState.players.map((p) =>
        p.id === playerId
          ? {
              ...p,
              identityExhausted: false,
              identityPhaseFlags: { ...(p.identityPhaseFlags ?? {}), x23_ready: true },
            }
          : p
      ),
      log: pushLog(nextState.log, player.name, `⚡ Living Weapon (X-23): es prepara després de rebre dany!`),
    };
  }

  // Spider-Ham (30001a): Spider-Nonsense -> +1 toon counter
  if (activeCode === "30001a" && player.hp > 0) {
    const nextToon = (player.identityCounters ?? 0) + 1;
    nextState = {
      ...nextState,
      players: nextState.players.map((p) =>
        p.id === playerId
          ? { ...p, identityCounters: nextToon, identityCounterLabel: "Toon" }
          : p
      ),
      log: pushLog(nextState.log, player.name, `🐷 Spider-Nonsense: +1 comptador Toon (ara: ${nextToon})!`),
    };
  }

  // Bishop (45001a): Energy Absorption -> discard N cards from deck, add each resource card to hand!
  if (activeCode === "45001a" && fromAttack && player.hp > 0) {
    const curP = nextState.players.find((p) => p.id === playerId)!;
    const deck = [...curP.deck];
    const discard = [...curP.discard];
    const added: CardInstance[] = [];
    for (let i = 0; i < damageTaken && deck.length > 0; i++) {
      const top = deck.shift()!;
      const ci = catalog.byCode.get(top.code);
      if (ci?.type_code === "resource") {
        added.push({ ...top, faceDown: false });
      } else {
        discard.unshift({ ...top, faceDown: false });
      }
    }
    nextState = {
      ...nextState,
      players: nextState.players.map((p) =>
        p.id === playerId
          ? { ...p, deck, discard, hand: [...p.hand, ...added] }
          : p
      ),
      log: pushLog(
        nextState.log,
        player.name,
        `⚡ Absorció d'Energia (Bishop): descarta ${damageTaken} cartes del maço → afegeix ${added.length} carta(es) de Recurs a la mà!`
      ),
    };
  }

  return nextState;
}

/**
 * GROUP 6: Card played identity triggers (called at end of PAY_AND_PLAY_CARD).
 */
export function applyCardPlayedIdentityTriggers(
  state: GameState,
  playerId: string,
  playedCard: CardInstance,
  playedInfo: CardData,
  catalog: CardCatalogIndex
): GameState {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return state;
  const activeCode = getActiveIdCode(player);
  const idCard = catalog.byCode.get(activeCode);
  let nextState = state;

  // 1. Spider-Woman Hero (04031a): Superhuman Agility (+1 THW/ATK/DEF per unique aspect played this round!)
  if (activeCode === "04031a" && !player.isAlterEgo) {
    const aspect = (playedInfo.faction_code || "").toLowerCase();
    if (["justice", "aggression", "leadership", "protection", "pool"].includes(aspect)) {
      const existing = player.roundAspectBonuses ?? [];
      if (!existing.includes(aspect)) {
        const nextAspects = [...existing, aspect];
        nextState = {
          ...nextState,
          players: nextState.players.map((p) =>
            p.id === playerId ? { ...p, roundAspectBonuses: nextAspects } : p
          ),
          log: pushLog(
            nextState.log,
            player.name,
            `🕷️ Agilitat Sobrehumana (Spiderwoman): +1 INT/+1 ATC/+1 DEF aquesta ronda (${nextAspects.length} aspecte(s))!`
          ),
        };
      }
    }
  }

  // 2. Natasha Romanoff AE (08001b): Mission Prep -> after playing a Preparation card, draw 1 (1/phase)
  if (
    activeCode === "08001b" &&
    hasTrait(playedInfo, "preparation") &&
    !player.identityPhaseFlags?.natasha_prep
  ) {
    const curP = nextState.players.find((p) => p.id === playerId)!;
    const res = drawCardsSimple(
      { ...curP, identityPhaseFlags: { ...(curP.identityPhaseFlags ?? {}), natasha_prep: true } },
      1,
      nextState.log,
      nextState.villain
    );
    nextState = {
      ...nextState,
      players: nextState.players.map((p) => (p.id === playerId ? res.player : p)),
      villain: res.villain,
      log: pushLog(res.log, player.name, `🕶️ Mission Prep (Natasha): roba 1 carta!`),
    };
  }

  // 3. Ms. Marvel Hero (05001a): Morphogenetics -> after playing Attack/Thwart/Defense event, prompt to exhaust & return to hand!
  if (
    activeCode === "05001a" &&
    !player.identityExhausted &&
    playedInfo.type_code === "event" &&
    (hasTrait(playedInfo, "attack") || hasTrait(playedInfo, "thwart") || hasTrait(playedInfo, "defense"))
  ) {
    const opt: GamePromptOption = {
      id: uid("opt"),
      label: `⚡ Morfogenètica: Esgotar Ms. Marvel → tornar "${playedInfo.name}" a la mà`,
      cardCode: playedInfo.code,
      cardUid: playedCard.uid,
      playerId,
      source: "identity",
      effect: "return_event_to_hand",
    };
    nextState = {
      ...nextState,
      pendingPrompt: {
        id: uid("pr"),
        title: "Ms. Marvel — Morfogenètica",
        subtitle: `Vols esgotar Ms. Marvel per tornar "${playedInfo.name}" a la mà?`,
        tone: "resource",
        options: [opt],
      },
    };
  }

  // 4. Gamora Hero (18001a): Finesse (Attack event -> -1 threat 1/phase) & Precision (Thwart event -> 1 dmg 1/phase)
  if (activeCode === "18001a" && playedInfo.type_code === "event" && idCard) {
    const curP = nextState.players.find((p) => p.id === playerId)!;
    if (hasTrait(playedInfo, "attack") && !curP.identityPhaseFlags?.gamora_finesse) {
      nextState = {
        ...nextState,
        players: nextState.players.map((p) =>
          p.id === playerId
            ? { ...p, identityPhaseFlags: { ...(p.identityPhaseFlags ?? {}), gamora_finesse: true } }
            : p
        ),
        log: pushLog(nextState.log, player.name, `🗡️ Finesse (Gamora): -1 amenaça d'un pla!`),
      };
      if (!nextState.pendingEventTarget && nextState.villain) {
        if (nextState.villain.sideSchemes.length === 0) {
          nextState = {
            ...nextState,
            villain: {
              ...nextState.villain,
              mainSchemeThreat: Math.max(0, nextState.villain.mainSchemeThreat - 1),
            },
          };
        } else {
          nextState = {
            ...nextState,
            pendingEventTarget: createDirectTargetSpec(nextState, curP, idCard, {
              kind: "thwart",
              targetScope: "scheme",
              amount: 1,
              isThwart: false,
              note: "Finesse (Gamora)",
            }),
          };
        }
      }
    } else if (hasTrait(playedInfo, "thwart") && !curP.identityPhaseFlags?.gamora_precision) {
      nextState = {
        ...nextState,
        players: nextState.players.map((p) =>
          p.id === playerId
            ? { ...p, identityPhaseFlags: { ...(p.identityPhaseFlags ?? {}), gamora_precision: true } }
            : p
        ),
        log: pushLog(nextState.log, player.name, `🗡️ Precision (Gamora): 1 de dany a un enemic!`),
      };
      if (!nextState.pendingEventTarget && nextState.villain) {
        const anyMinions = nextState.players.some((p) => p.engagedMinions.length > 0);
        if (!anyMinions) {
          nextState = {
            ...nextState,
            villain: { ...nextState.villain, hp: Math.max(0, nextState.villain.hp - 1) },
          };
        } else {
          nextState = {
            ...nextState,
            pendingEventTarget: createDirectTargetSpec(nextState, curP, idCard, {
              kind: "attack",
              targetScope: "enemy",
              amount: 1,
              isAttack: false,
              note: "Precision (Gamora)",
            }),
          };
        }
      }
    }
  }

  // 5. Nebula AE (22001b): Cybernetic Upgrades -> after playing a Technique upgrade, draw 2 (1/round)
  if (
    activeCode === "22001b" &&
    playedInfo.type_code === "upgrade" &&
    hasTrait(playedInfo, "technique") &&
    !player.identityAbilityUsedThisRound
  ) {
    const curP = nextState.players.find((p) => p.id === playerId)!;
    const res = drawCardsSimple(
      { ...curP, identityAbilityUsedThisRound: true },
      2,
      nextState.log,
      nextState.villain
    );
    nextState = {
      ...nextState,
      players: nextState.players.map((p) => (p.id === playerId ? res.player : p)),
      villain: res.villain,
      log: pushLog(res.log, player.name, `🤖 Cybernetic Upgrades (Nébula): roba 2 cartes!`),
    };
  }

  // 6. Angel Hero (42001a): after Aerial event -> draw 1 (1/phase)
  if (
    activeCode === "42001a" &&
    playedInfo.type_code === "event" &&
    hasTrait(playedInfo, "aerial") &&
    !player.identityPhaseFlags?.angel_aerial
  ) {
    const curP = nextState.players.find((p) => p.id === playerId)!;
    const res = drawCardsSimple(
      { ...curP, identityPhaseFlags: { ...(curP.identityPhaseFlags ?? {}), angel_aerial: true } },
      1,
      nextState.log,
      nextState.villain
    );
    nextState = {
      ...nextState,
      players: nextState.players.map((p) => (p.id === playerId ? res.player : p)),
      villain: res.villain,
      log: pushLog(res.log, player.name, `🕊️ Angel of Life: roba 1 carta després de jugar esdeveniment Aeri!`),
    };
  }

  // 7. Archangel Hero (42001c): after Aerial event -> deal printed cost damage to an enemy (1/phase)
  if (
    activeCode === "42001c" &&
    playedInfo.type_code === "event" &&
    hasTrait(playedInfo, "aerial") &&
    !player.identityPhaseFlags?.archangel_aerial &&
    idCard
  ) {
    const dmg = playedInfo.cost ?? 0;
    if (dmg > 0) {
      const curP = nextState.players.find((p) => p.id === playerId)!;
      nextState = {
        ...nextState,
        players: nextState.players.map((p) =>
          p.id === playerId
            ? { ...p, identityPhaseFlags: { ...(p.identityPhaseFlags ?? {}), archangel_aerial: true } }
            : p
        ),
        log: pushLog(nextState.log, player.name, `⚔️ Angel of Death (Arcángel): ${dmg} de dany a un enemic!`),
      };
      if (!nextState.pendingEventTarget && nextState.villain) {
        const anyMinions = nextState.players.some((p) => p.engagedMinions.length > 0);
        if (!anyMinions) {
          nextState = {
            ...nextState,
            villain: { ...nextState.villain, hp: Math.max(0, nextState.villain.hp - dmg) },
          };
        } else {
          nextState = {
            ...nextState,
            pendingEventTarget: createDirectTargetSpec(nextState, curP, idCard, {
              kind: "attack",
              targetScope: "enemy",
              amount: dmg,
              isAttack: false,
              note: "Angel of Death",
            }),
          };
        }
      }
    }
  }

  // 8. Falcon Hero (53001a): Eagle-Eyed -> after playing Aerial card, discard top of encounter deck
  if (activeCode === "53001a" && hasTrait(playedInfo, "aerial") && nextState.villain && nextState.villain.encounterDeck.length > 0) {
    const [topEnc, ...restEnc] = nextState.villain.encounterDeck;
    const ti = catalog.byCode.get(topEnc.code);
    nextState = {
      ...nextState,
      villain: {
        ...nextState.villain,
        encounterDeck: restEnc,
        encounterDiscard: [{ ...topEnc, faceDown: false }, ...nextState.villain.encounterDiscard],
      },
      log: pushLog(
        nextState.log,
        player.name,
        `🦅 Eagle-Eyed (Halcón): descarta "${ti?.name ?? topEnc.code}" del top del maço d'encontres!`
      ),
    };
  }

  // 9. Hulkling Hero (56029a): Chosen Shape -> after Shapeshift upgrade enters play, discard other Shapeshift upgrades & ready Hulkling!
  if (activeCode === "56029a" && playedInfo.type_code === "upgrade" && hasTrait(playedInfo, "shapeshift")) {
    const curP = nextState.players.find((p) => p.id === playerId)!;
    const others = curP.playArea.filter(
      (c) => c.uid !== playedCard.uid && hasTrait(catalog.byCode.get(c.code), "shapeshift")
    );
    nextState = {
      ...nextState,
      players: nextState.players.map((p) =>
        p.id === playerId
          ? {
              ...p,
              identityExhausted: false,
              playArea: p.playArea.filter((c) => !others.some((o) => o.uid === c.uid)),
              discard: [...others.map((o) => ({ ...o, exhausted: false })), ...p.discard],
            }
          : p
      ),
      log: pushLog(
        nextState.log,
        player.name,
        `🟢 Chosen Shape (Hulkling): descarta ${others.length} altra(es) forma(es) Shapeshift i es prepara!`
      ),
    };
  }

  // 10. Iron Fist Hero (64001a): Martial Arts Master -> after playing any card, +1 chi counter!
  if (activeCode === "64001a") {
    const curP = nextState.players.find((p) => p.id === playerId)!;
    const nextChi = (curP.identityCounters ?? 0) + 1;
    nextState = {
      ...nextState,
      players: nextState.players.map((p) =>
        p.id === playerId
          ? { ...p, identityCounters: nextChi, identityCounterLabel: "Chi" }
          : p
      ),
      log: pushLog(nextState.log, player.name, `🐉 Iron Fist: +1 comptador de Chi (ara: ${nextChi}).`),
    };
  }

  return nextState;
}

/**
 * GROUP 6: Basic action identity triggers (Nova, Spider-Ham AE, Jean Grey AE, Nick Fury, Jessica Jones, Wonder Man, Psylocke).
 */
export function applyBasicActionIdentityTriggers(
  state: GameState,
  playerId: string,
  actionKind: "thwart" | "attack" | "recover",
  catalog: CardCatalogIndex,
  allCards: CardData[]
): GameState {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return state;
  const activeCode = getActiveIdCode(player);
  let nextState = state;

  // Nova Hero (28001a): After basic power (THW/ATK) -> ready Supernova Helmet
  if (activeCode === "28001a" && actionKind !== "recover") {
    const helmet = player.playArea.find(
      (c) => c.exhausted && isNamed(catalog.byCode.get(c.code), "Supernova Helmet")
    );
    if (helmet) {
      nextState = {
        ...nextState,
        players: nextState.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                playArea: p.playArea.map((c) => (c.uid === helmet.uid ? { ...c, exhausted: false } : c)),
              }
            : p
        ),
        log: pushLog(nextState.log, player.name, `🪖 Nova: prepara Supernova Helmet després del poder bàsic!`),
      };
    }
  }

  // Peter Porker AE (30001b): After basic recovery -> +1 toon counter
  if (activeCode === "30001b" && actionKind === "recover") {
    const nextToon = (player.identityCounters ?? 0) + 1;
    nextState = {
      ...nextState,
      players: nextState.players.map((p) =>
        p.id === playerId ? { ...p, identityCounters: nextToon, identityCounterLabel: "Toon" } : p
      ),
      log: pushLog(nextState.log, player.name, `🐷 Cartoon Power: +1 comptador Toon (ara: ${nextToon})!`),
    };
  }

  // Jean Grey AE (34001b): After basic recovery -> +1 power counter on Phoenix Force
  if (activeCode === "34001b" && actionKind === "recover") {
    const pf = player.playArea.find(
      (c) => c.code === "34002a" || c.code === "34002b" || isNamed(catalog.byCode.get(c.code), "Phoenix Force")
    );
    if (pf) {
      nextState = {
        ...nextState,
        players: nextState.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                playArea: p.playArea.map((c) => (c.uid === pf.uid ? { ...c, counters: c.counters + 1 } : c)),
              }
            : p
        ),
        log: pushLog(nextState.log, player.name, `🔥 Jean Grey: +1 comptador de poder a Phoenix Force!`),
      };
    }
  }

  // Nick Fury Hero (50034a): Basic thwart -> +1 counter on suit form; Attack -> switch to Assault!
  if (activeCode === "50034a") {
    const suit = player.playArea.find((c) => catalog.byCode.get(c.code)?.card_set_code === "nick_fury" && catalog.byCode.get(c.code)?.permanent);
    if (suit && actionKind === "thwart") {
      nextState = {
        ...nextState,
        players: nextState.players.map((p) =>
          p.id === playerId
            ? { ...p, playArea: p.playArea.map((c) => (c.uid === suit.uid ? { ...c, counters: c.counters + 1 } : c)) }
            : p
        ),
        log: pushLog(nextState.log, player.name, `🕵️ Gather Intel (Nick Furia): +1 amenaça al vestit!`),
      };
    } else if (suit && actionKind === "attack" && suit.code === "50035b") {
      const assault = allCards.find((c) => c.code === "50035a");
      if (assault) {
        nextState = {
          ...nextState,
          players: nextState.players.map((p) =>
            p.id === playerId
              ? { ...p, playArea: p.playArea.map((c) => (c.uid === suit.uid ? { ...c, code: assault.code } : c)) }
              : p
          ),
          log: pushLog(nextState.log, player.name, `💥 Break Cover (Nick Furia): el vestit canvia a forma Assault!`),
        };
      }
    }
  }

  // Jessica Jones Hero (61001a): After basic power -> +1 evidence counter on Alias Investigations
  if (activeCode === "61001a" && actionKind !== "recover") {
    const alias = player.playArea.find((c) => c.code === "61002" || isNamed(catalog.byCode.get(c.code), "Alias Investigations"));
    if (alias) {
      nextState = {
        ...nextState,
        players: nextState.players.map((p) =>
          p.id === playerId
            ? { ...p, playArea: p.playArea.map((c) => (c.uid === alias.uid ? { ...c, counters: c.counters + 1 } : c)) }
            : p
        ),
        log: pushLog(nextState.log, player.name, `🔎 Gather Evidence (Jessica Jones): +1 evidència a Alias Investigations!`),
      };
    }
  }

  // Wonder Man Hero (58001a): After basic attack -> discard cards tucked under Ionic Physiology (counters = 0)
  if (activeCode === "58001a" && actionKind === "attack") {
    const ionic = player.playArea.find((c) => c.code === "58002" || isNamed(catalog.byCode.get(c.code), "Ionic Physiology"));
    if (ionic && ionic.counters > 0) {
      nextState = {
        ...nextState,
        players: nextState.players.map((p) =>
          p.id === playerId
            ? { ...p, playArea: p.playArea.map((c) => (c.uid === ionic.uid ? { ...c, counters: 0 } : c)) }
            : p
        ),
        log: pushLog(nextState.log, player.name, `⚡ Wonder Man: es descarten les cartes sota Ionic Physiology després de l'atac bàsic.`),
      };
    }
  }

  // Psylocke Hero (41001a): Prompt to flip 1 Psi-Energy upgrade after basic power
  if (activeCode === "41001a" && actionKind !== "recover") {
    const psi = player.playArea.find((c) => hasTrait(catalog.byCode.get(c.code), "psi-energy"));
    if (psi) {
      nextState = {
        ...nextState,
        pendingPrompt: {
          id: uid("pr"),
          title: "Mariposa Mental — Control d'Energia Psíquica",
          subtitle: "Pots girar 1 millora Psi-Energy (Psi-Knife ↔ Psi-Katana).",
          tone: "resource",
          options: [
            {
              id: uid("opt"),
              label: "🔮 Girar 1 millora Psi-Energy",
              cardCode: psi.code,
              cardUid: psi.uid,
              playerId,
              source: "playArea",
              effect: "flip_psi_energy",
            },
          ],
        },
      };
    }
  }

  return nextState;
}

/**
 * GROUP 6: Defeat triggers (minion / side_scheme / treachery).
 * - Wasp Tiny (13001a): 1 dmg to villain on minion or side scheme defeat!
 * - Rocket Raccoon (16029a): Draw 1 on excess damage to minion!
 * - Cable (40001a): Ready Cable on side scheme defeat (1/phase)!
 * - Winter Soldier (54001a): -2 threat from a scheme on attack defeat!
 * - Silk (52001a): Tuck defeated minion/side scheme/treachery under Silk (max 4)!
 */
export function applyDefeatIdentityTriggers(
  state: GameState,
  actorPlayerId: string | undefined,
  defeatedKind: "minion" | "side_scheme" | "treachery",
  defeatedCard: CardInstance | undefined,
  excessDamage: number,
  wasAttack: boolean,
  catalog: CardCatalogIndex
): GameState {
  if (!actorPlayerId) return state;
  const player = state.players.find((p) => p.id === actorPlayerId);
  if (!player || player.isAlterEgo) return state;
  const activeCode = getActiveIdCode(player);
  const idCard = catalog.byCode.get(activeCode);
  let nextState = state;

  // Wasp Tiny (13001a): Small but Mighty -> 1 dmg to villain on minion or side scheme defeat
  if (
    activeCode === "13001a" &&
    (defeatedKind === "minion" || defeatedKind === "side_scheme") &&
    nextState.villain
  ) {
    const nextHp = Math.max(0, nextState.villain.hp - 1);
    nextState = {
      ...nextState,
      villain: { ...nextState.villain, hp: nextHp },
      log: pushLog(
        nextState.log,
        player.name,
        `🐝 Small but Mighty (Avispa): 1 de dany al Vilà (${nextHp}/${nextState.villain.maxHp} PV)!`
      ),
    };
  }

  // Rocket Raccoon (16029a): "Murdered You!" -> draw 1 on excess damage to enemy
  if (activeCode === "16029a" && defeatedKind === "minion" && excessDamage > 0) {
    const curP = nextState.players.find((p) => p.id === actorPlayerId)!;
    const res = drawCardsSimple(curP, 1, nextState.log, nextState.villain);
    nextState = {
      ...nextState,
      players: nextState.players.map((p) => (p.id === actorPlayerId ? res.player : p)),
      villain: res.villain,
      log: pushLog(res.log, player.name, `🦝 "Murdered You!" (Mapache Cohete): dany excedent (+${excessDamage}) → roba 1 carta!`),
    };
  }

  // Cable (40001a): Ready Cable on side scheme defeat (1/phase)
  if (
    activeCode === "40001a" &&
    defeatedKind === "side_scheme" &&
    !player.identityPhaseFlags?.cable_ready
  ) {
    nextState = {
      ...nextState,
      players: nextState.players.map((p) =>
        p.id === actorPlayerId
          ? {
              ...p,
              identityExhausted: false,
              identityPhaseFlags: { ...(p.identityPhaseFlags ?? {}), cable_ready: true },
            }
          : p
      ),
      log: pushLog(nextState.log, player.name, `⚡ Cable: es prepara després de derrotar un pla secundari!`),
    };
  }

  // Winter Soldier (54001a): Lethal Protector -> after attacking and defeating enemy, -2 threat from a scheme!
  if (activeCode === "54001a" && defeatedKind === "minion" && wasAttack && nextState.villain && idCard) {
    if (nextState.villain.sideSchemes.length === 0) {
      const nt = Math.max(0, nextState.villain.mainSchemeThreat - 2);
      nextState = {
        ...nextState,
        villain: { ...nextState.villain, mainSchemeThreat: nt },
        log: pushLog(
          nextState.log,
          player.name,
          `🦾 Lethal Protector (Soldado de Invierno): -2 amenaça al Pla Principal (${nt}/${nextState.villain.mainSchemeThreshold})!`
        ),
      };
    } else if (!nextState.pendingEventTarget) {
      nextState = {
        ...nextState,
        pendingEventTarget: createDirectTargetSpec(nextState, player, idCard, {
          kind: "thwart",
          targetScope: "scheme",
          amount: 2,
          isThwart: false,
          note: "Lethal Protector",
        }),
      };
    }
  }

  // Silk (52001a): Silk Sense -> tuck defeated minion/side scheme/treachery under Silk (max 4)
  if (activeCode === "52001a" && defeatedCard && nextState.villain) {
    const curP = nextState.players.find((p) => p.id === actorPlayerId)!;
    const tucked = [...(curP.tuckedCards ?? []), { ...defeatedCard, faceDown: false }];
    const overflow = tucked.length > 4 ? tucked.splice(0, tucked.length - 4) : [];
    nextState = {
      ...nextState,
      players: nextState.players.map((p) =>
        p.id === actorPlayerId ? { ...p, tuckedCards: tucked } : p
      ),
      villain: {
        ...nextState.villain,
        encounterDiscard: [
          ...overflow,
          ...nextState.villain.encounterDiscard.filter((c) => c.uid !== defeatedCard.uid),
        ],
      },
      log: pushLog(
        nextState.log,
        player.name,
        `🕷️ Silk Sense: fica "${catalog.byCode.get(defeatedCard.code)?.name ?? defeatedCard.code}" sota Seda (${tucked.length}/4)!`
      ),
    };
  }

  return nextState;
}
