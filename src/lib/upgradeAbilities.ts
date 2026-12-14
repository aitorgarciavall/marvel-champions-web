import {
  CardData,
  CardInstance,
  GameLogEntry,
  GamePromptOption,
  GameState,
  PendingEventTargetState,
  PlayerState,
} from "@/types/marvel";
import {
  AllyAttachmentStats,
  CardCatalogIndex,
  UpgradeActiveAction,
  cardGrantsAerial,
  getAllyAttachmentStats,
  getAmplifyIconCount,
  getCardResources,
  getHazardIconCount,
  getRestrictedLimitBonus,
  getUpgradeActiveActions,
  hasCrisisIcon,
  isPermanentCard,
  shouldShuffleOnFlipToAlterEgo,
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

function isNamed(card: CardData | undefined, exactEnName: string): boolean {
  if (!card) return false;
  return (card.real_name || "").toLowerCase() === exactEnName.toLowerCase();
}

function hasTrait(card: CardData | undefined, trait: string): boolean {
  if (!card) return false;
  return `${card.real_traits ?? ""} ${card.traits ?? ""}`.toLowerCase().includes(trait.toLowerCase());
}

function getActiveIdCode(p: PlayerState): string {
  if (p.identityForms && p.identityForms.length > 0) {
    return p.identityForms[p.currentFormIndex ?? 0] ?? (p.isAlterEgo ? p.alterEgoCode : p.heroCode);
  }
  return p.isAlterEgo ? p.alterEgoCode : p.heroCode;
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

// ============================================================================
// GROUP M1: AERIAL, RESTRICTED LIMIT, ALLY ATTACHMENTS
// ============================================================================

export function getPlayerHasAerial(player: PlayerState, catalog: CardCatalogIndex): boolean {
  if (player.isAlterEgo) return false;
  const idCard = catalog.byCode.get(getActiveIdCode(player));
  if (cardGrantsAerial(idCard)) return true;
  return player.playArea.some((c) => {
    if (c.faceDown || c.attachedToUid) return false;
    return cardGrantsAerial(catalog.byCode.get(c.code));
  });
}

export function getPlayerRestrictedLimit(player: PlayerState, catalog: CardCatalogIndex): number {
  const idCard = catalog.byCode.get(getActiveIdCode(player));
  let limit = 2 + getRestrictedLimitBonus(idCard);
  for (const c of player.playArea) {
    if (!c.faceDown) limit += getRestrictedLimitBonus(catalog.byCode.get(c.code));
  }
  return limit;
}

/**
 * Computes aggregated stat & keyword bonuses from all upgrades attached to a given ally!
 */
export function getAttachedAllyBonuses(
  state: GameState,
  allyUid: string,
  catalog: CardCatalogIndex
): AllyAttachmentStats {
  const agg: AllyAttachmentStats = {
    thwart: 0,
    attack: 0,
    maxHp: 0,
    consequentialExtra: 0,
    piercing: false,
    overkill: false,
    ranged: false,
    aerial: false,
  };
  for (const p of state.players) {
    for (const c of p.playArea) {
      if (c.attachedToUid !== allyUid) continue;
      const st = getAllyAttachmentStats(catalog.byCode.get(c.code));
      agg.thwart += st.thwart;
      agg.attack += st.attack;
      agg.maxHp += st.maxHp;
      agg.consequentialExtra += st.consequentialExtra;
      if (st.piercing) agg.piercing = true;
      if (st.overkill) agg.overkill = true;
      if (st.ranged) agg.ranged = true;
      if (st.aerial) agg.aerial = true;
    }
  }
  return agg;
}

// ============================================================================
// GROUP M9: ENEMY ATTACHMENT MODIFIERS & ATTACK INTERCEPTION
// ============================================================================

export interface EnemyAttachmentMods {
  extraDamageTaken: number; // Exploit Weakness (+1), Cruisin' for a Bruisin' (+2)
  attackMod: number; // Practiced Defense (-1), Pinned Down (-2), Puncture Wound (-1), Frostbite (-1)
  schemeMod: number; // Legal Trouble (-2), Frostbite (-1)
  extraHp: number; // Gatekeeper (+2)
  grantsOverkill: boolean; // Marked, Cruisin' for a Bruisin'
  grantsPatrol: boolean; // Gatekeeper
  losesGuard: boolean; // Hunted (Tigra)
}

export function getEnemyAttachmentModifiers(
  state: GameState,
  enemyKind: "villain" | "minion",
  enemyUid: string | undefined,
  catalog: CardCatalogIndex
): EnemyAttachmentMods {
  const mods: EnemyAttachmentMods = {
    extraDamageTaken: 0,
    attackMod: 0,
    schemeMod: 0,
    extraHp: 0,
    grantsOverkill: false,
    grantsPatrol: false,
    losesGuard: false,
  };
  for (const p of state.players) {
    for (const c of p.playArea) {
      const matches =
        enemyKind === "villain"
          ? c.attachedToKind === "villain"
          : c.attachedToKind === "minion" && c.attachedToUid === enemyUid;
      if (!matches) continue;
      const ci = catalog.byCode.get(c.code);
      const rn = (ci?.real_name || "").toLowerCase();
      if (rn === "exploit weakness") mods.extraDamageTaken += 1;
      else if (rn === "cruisin' for a bruisin'") {
        mods.extraDamageTaken += 2;
        mods.grantsOverkill = true;
      } else if (rn === "marked") mods.grantsOverkill = true;
      else if (rn === "practiced defense" || rn === "puncture wound") mods.attackMod -= 1;
      else if (rn === "pinned down") mods.attackMod -= 2;
      else if (rn === "legal trouble") mods.schemeMod -= 2;
      else if (rn === "frostbite") {
        mods.attackMod -= 1;
        mods.schemeMod -= 1;
      } else if (rn === "gatekeeper") {
        mods.extraHp += 2;
        mods.grantsPatrol = true;
      } else if (rn === "hunted") {
        mods.losesGuard = true;
      }
    }
  }
  return mods;
}

/**
 * M9: Checks if an attacking enemy has Webbed Up / Phased and Confused / Frozen Solid attached.
 * If so, cancels the attack, discards the upgrade, and applies Stun / Confuse / Frostbite!
 */
export function tryInterceptEnemyAttackWithUpgrade(
  state: GameState,
  enemyKind: "villain" | "minion",
  enemyUid: string | undefined,
  minionOwnerId: string | undefined,
  catalog: CardCatalogIndex
): { intercepted: boolean; state: GameState } {
  let holderPlayerId: string | null = null;
  let upgradeCard: CardInstance | null = null;
  let upgradeName = "";
  let effectKind: "stun" | "confuse" | "frostbite" | null = null;

  for (const p of state.players) {
    for (const c of p.playArea) {
      const matches =
        enemyKind === "villain"
          ? c.attachedToKind === "villain"
          : c.attachedToKind === "minion" && c.attachedToUid === enemyUid;
      if (!matches) continue;
      const ci = catalog.byCode.get(c.code);
      const rn = (ci?.real_name || "").toLowerCase();
      if (rn === "webbed up") {
        holderPlayerId = p.id;
        upgradeCard = c;
        upgradeName = ci?.name ?? "Enredado";
        effectKind = "stun";
        break;
      }
      if (rn === "phased and confused") {
        holderPlayerId = p.id;
        upgradeCard = c;
        upgradeName = ci?.name ?? "Desfasado y confuso";
        effectKind = "confuse";
        break;
      }
      if (rn === "frozen solid") {
        holderPlayerId = p.id;
        upgradeCard = c;
        upgradeName = ci?.name ?? "Frozen Solid";
        effectKind = "frostbite";
        break;
      }
    }
    if (upgradeCard) break;
  }

  if (!upgradeCard || !holderPlayerId || !effectKind) {
    return { intercepted: false, state };
  }

  // Discard the upgrade from holderPlayer's playArea
  let nextPlayers = state.players.map((p) => {
    if (p.id !== holderPlayerId) return p;
    let nextSetAside = p.setAsideCards ?? [];
    let nextPlayArea = p.playArea.filter((c) => c.uid !== upgradeCard!.uid);
    if (effectKind === "frostbite" && nextSetAside.length > 0) {
      const [fb, ...restFb] = nextSetAside;
      nextSetAside = restFb;
      nextPlayArea = [
        ...nextPlayArea,
        {
          ...fb,
          attachedToKind: enemyKind,
          attachedToUid: enemyKind === "minion" ? enemyUid : undefined,
        },
      ];
    }
    return {
      ...p,
      playArea: nextPlayArea,
      setAsideCards: nextSetAside.length > 0 ? nextSetAside : undefined,
      discard: [
        { ...upgradeCard!, exhausted: false, attachedToKind: undefined, attachedToUid: undefined },
        ...p.discard,
      ],
    };
  });

  let nextVillain = state.villain;
  let targetLabel = state.villain?.setName ?? "Enemic";
  if (enemyKind === "villain" && nextVillain) {
    if (effectKind === "stun") {
      nextVillain = {
        ...nextVillain,
        status: { ...nextVillain.status, stunned: true, stunnedCount: Math.max(1, (nextVillain.status.stunnedCount ?? 0) + 1) },
      };
    } else if (effectKind === "confuse") {
      nextVillain = {
        ...nextVillain,
        status: { ...nextVillain.status, confused: true, confusedCount: Math.max(1, (nextVillain.status.confusedCount ?? 0) + 1) },
      };
    }
  } else if (enemyKind === "minion" && enemyUid && minionOwnerId) {
    nextPlayers = nextPlayers.map((p) => {
      if (p.id !== minionOwnerId) return p;
      return {
        ...p,
        engagedMinions: p.engagedMinions.map((m) => {
          if (m.uid !== enemyUid) return m;
          targetLabel = catalog.byCode.get(m.code)?.name ?? "Sequaç";
          if (effectKind === "stun") {
            return { ...m, status: { ...m.status, stunned: true } };
          }
          if (effectKind === "confuse") {
            return { ...m, status: { ...m.status, confused: true } };
          }
          return m;
        }),
      };
    });
  }

  const effText =
    effectKind === "stun"
      ? "l'enemic queda ATORDIT!"
      : effectKind === "confuse"
      ? "l'enemic queda CONFÚS!"
      : "es vincula Frostbite a l'enemic!";

  return {
    intercepted: true,
    state: {
      ...state,
      players: nextPlayers,
      villain: nextVillain,
      log: pushLog(
        state.log,
        upgradeName,
        `🕸️ Interrupció Forçada: es descarta "${upgradeName}" per anul·lar l'atac de ${targetLabel} → ${effText}`,
        "phase"
      ),
      updatedAt: Date.now(),
    },
  };
}

// ============================================================================
// GROUPS M3, M4, M5, M6: ACTIVE UPGRADE ACTION EXECUTION
// ============================================================================

function trySpendPool(
  player: PlayerState,
  req: "any" | "energy" | "physical" | "mental",
  count: number
): PlayerState | null {
  const pool = { ...player.resourcePool };
  for (let i = 0; i < count; i++) {
    if (req === "any") {
      const k = (["physical", "energy", "mental", "wild"] as const).find((x) => pool[x] > 0);
      if (!k) return null;
      pool[k]--;
    } else if (pool[req] > 0) {
      pool[req]--;
    } else if (pool.wild > 0) {
      pool.wild--;
    } else {
      return null;
    }
  }
  return { ...player, resourcePool: pool };
}

export function isUpgradeActionDisabled(
  player: PlayerState,
  cardInst: CardInstance,
  action: UpgradeActiveAction
): boolean {
  if (action.formOnly === "hero" && player.isAlterEgo) return true;
  if (action.formOnly === "alter_ego" && !player.isAlterEgo) return true;
  if (action.requiresExhaust && cardInst.exhausted) return true;
  if (action.requiresIdentityExhaust && player.identityExhausted) return true;
  if ((action.consumesCounter ?? 0) > 0 && cardInst.counters < action.consumesCounter!) return true;
  if ((action.consumesIdentityCounter ?? 0) > 0 && (player.identityCounters ?? 0) < action.consumesIdentityCounter!) {
    return true;
  }
  if (action.consumesTucked && (player.tuckedCards?.length ?? 0) === 0) return true;
  if (action.kind === "energy_channel_fire" && cardInst.counters <= 0) return true;
  if (action.kind === "ready_attached_ally" && !cardInst.attachedToUid) return true;
  return false;
}

export function triggerUpgradeActiveAction(
  state: GameState,
  playerId: string,
  cardUid: string,
  actionId: string,
  catalog: CardCatalogIndex
): GameState {
  const now = Date.now();
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return state;
  const cardInst = player.playArea.find((c) => c.uid === cardUid);
  if (!cardInst) return state;
  const cardInfo = catalog.byCode.get(cardInst.code);
  if (!cardInfo) return state;

  const actions = getUpgradeActiveActions(cardInfo);
  const act = actions.find((a) => a.id === actionId);
  if (!act || isUpgradeActionDisabled(player, cardInst, act)) return state;

  // Check resource cost from pool (inform user clearly if pool lacks it)
  let workingPlayer = player;
  if (act.spendResource && (act.spendResourceCount ?? 0) > 0) {
    const spent = trySpendPool(workingPlayer, act.spendResource, act.spendResourceCount!);
    if (!spent) {
      const icon =
        act.spendResource === "energy"
          ? "⚡"
          : act.spendResource === "physical"
          ? "✊"
          : act.spendResource === "mental"
          ? "🧠"
          : "recurs";
      return {
        ...state,
        log: pushLog(
          state.log,
          player.name,
          `⚠️ "${cardInfo.name}" necessita ${act.spendResourceCount} ${icon} a la reserva (genera'l primer o afegeix-lo a la reserva).`,
          "system"
        ),
        updatedAt: now,
      };
    }
    workingPlayer = spent;
  }

  // Pay exhaust / counters / identity counters / self-damage / discard
  let discardNote = "";
  let nextPlayArea = workingPlayer.playArea;
  let nextDiscard = workingPlayer.discard;
  let nextTucked = workingPlayer.tuckedCards;
  let nextVillain = state.villain;

  if (act.discardsSelf) {
    nextPlayArea = workingPlayer.playArea.filter((c) => c.uid !== cardInst.uid);
    nextDiscard = [{ ...cardInst, exhausted: false, counters: 0 }, ...workingPlayer.discard];
    discardNote = " (descartada)";
  } else {
    const nextCounters =
      (act.consumesCounter ?? 0) > 0
        ? Math.max(0, cardInst.counters - act.consumesCounter!)
        : act.kind === "energy_channel_charge"
        ? cardInst.counters + 1
        : cardInst.counters;
    if ((act.consumesCounter ?? 0) > 0 && nextCounters === 0 && !isPermanentCard(cardInfo)) {
      nextPlayArea = workingPlayer.playArea.filter((c) => c.uid !== cardInst.uid);
      nextDiscard = [{ ...cardInst, exhausted: false, counters: 0 }, ...workingPlayer.discard];
      discardNote = " (últim ús → descartada)";
    } else {
      nextPlayArea = workingPlayer.playArea.map((c) =>
        c.uid === cardInst.uid
          ? {
              ...c,
              exhausted: act.requiresExhaust ? true : c.exhausted,
              counters: nextCounters,
            }
          : c
      );
    }
  }

  if (act.consumesTucked && nextTucked && nextTucked.length > 0) {
    const [removedTuck, ...restTuck] = nextTucked;
    nextTucked = restTuck;
    if (nextVillain) {
      nextVillain = {
        ...nextVillain,
        encounterDiscard: [removedTuck, ...nextVillain.encounterDiscard],
      };
    }
  }

  workingPlayer = {
    ...workingPlayer,
    hp: act.selfDamage ? Math.max(0, workingPlayer.hp - act.selfDamage) : workingPlayer.hp,
    identityExhausted: act.requiresIdentityExhaust ? true : workingPlayer.identityExhausted,
    identityCounters:
      (act.consumesIdentityCounter ?? 0) > 0
        ? Math.max(0, (workingPlayer.identityCounters ?? 0) - act.consumesIdentityCounter!)
        : workingPlayer.identityCounters,
    nextCardCostDiscount:
      (act.nextCardDiscount ?? 0) > 0
        ? (workingPlayer.nextCardCostDiscount ?? 0) + act.nextCardDiscount!
        : workingPlayer.nextCardCostDiscount,
    tuckedCards: nextTucked,
    playArea: nextPlayArea,
    discard: nextDiscard,
  };

  let nextState: GameState = {
    ...state,
    players: state.players.map((p) => (p.id === playerId ? workingPlayer : p)),
    villain: nextVillain,
    updatedAt: now,
  };

  // --- Resolve specific action kinds ---
  if (act.kind === "energy_channel_charge") {
    return {
      ...nextState,
      log: pushLog(
        nextState.log,
        player.name,
        `⚡ carrega "${cardInfo.name}" → +1 comptador d'energia (ara: ${cardInst.counters + 1}).`
      ),
    };
  }

  if (act.kind === "energy_channel_fire") {
    const dmg = Math.min(10, cardInst.counters * 2);
    const spec: PendingEventTargetState = {
      id: uid("ev"),
      playerId,
      cardCode: cardInfo.code,
      cardName: cardInfo.name,
      kind: "attack",
      targetScope: "enemy",
      amount: dmg,
      isAttack: true,
      note: `Canal d'Energia (${cardInst.counters}×2 = ${dmg} dany)`,
    };
    return {
      ...nextState,
      pendingEventTarget: spec,
      log: pushLog(nextState.log, player.name, `💥 descarrega "${cardInfo.name}" per ${dmg} de dany!`),
    };
  }

  if (act.kind === "draw_self") {
    const res = drawSimple(workingPlayer, act.amount ?? 1, nextState.log, nextState.villain);
    return {
      ...nextState,
      players: nextState.players.map((p) => (p.id === playerId ? res.player : p)),
      villain: res.villain,
      log: pushLog(
        res.log,
        player.name,
        `🃏 usa "${cardInfo.name}"${act.selfDamage ? ` (-${act.selfDamage} PV)` : ""}${discardNote} → roba ${act.amount ?? 1} carta(es)!`
      ),
    };
  }

  if (act.kind === "ready_hero_special") {
    return {
      ...nextState,
      players: nextState.players.map((p) =>
        p.id === playerId ? { ...p, identityExhausted: false } : p
      ),
      log: pushLog(nextState.log, player.name, `⚡ usa "${cardInfo.name}"${discardNote} → prepara l'Heroi!`),
    };
  }

  if (act.kind === "ready_attached_ally" && cardInst.attachedToUid) {
    const allyUid = cardInst.attachedToUid;
    let allyName = "Aliat";
    const players = nextState.players.map((p) => ({
      ...p,
      playArea: p.playArea.map((c) => {
        if (c.uid !== allyUid) return c;
        allyName = catalog.byCode.get(c.code)?.name ?? "Aliat";
        return { ...c, exhausted: false };
      }),
    }));
    return {
      ...nextState,
      players,
      log: pushLog(nextState.log, player.name, `⚡ usa "${cardInfo.name}" → prepara l'aliat "${allyName}"!`),
    };
  }

  if (act.kind === "tough_self" || act.kind === "burstein_process") {
    return {
      ...nextState,
      players: nextState.players.map((p) =>
        p.id === playerId ? { ...p, status: { ...p.status, tough: true } } : p
      ),
      log: pushLog(
        nextState.log,
        player.name,
        `🛡️ usa "${cardInfo.name}" → guanya estat DUR!`
      ),
    };
  }

  if (act.kind === "boost_next_basic_attack") {
    return {
      ...nextState,
      players: nextState.players.map((p) =>
        p.id === playerId
          ? {
              ...p,
              nextBasicAttackBonus: {
                atk: (p.nextBasicAttackBonus?.atk ?? 0) + (act.amount ?? 1),
                overkill: Boolean(p.nextBasicAttackBonus?.overkill || act.overkill),
                piercing: Boolean(p.nextBasicAttackBonus?.piercing || act.piercing),
                label: cardInfo.name,
              },
            }
          : p
      ),
      log: pushLog(
        nextState.log,
        player.name,
        `⚡ activa "${cardInfo.name}"${discardNote} → següent atac bàsic guanya +${act.amount ?? 1} ATC${
          act.overkill ? " + Brutalitat" : ""
        }${act.piercing ? " + Penetrant" : ""}!`
      ),
    };
  }

  if (act.kind === "stun_gun_villain" && nextState.villain) {
    return {
      ...nextState,
      villain: {
        ...nextState.villain,
        status: {
          ...nextState.villain.status,
          stunned: true,
          stunnedCount: Math.max(1, (nextState.villain.status.stunnedCount ?? 0) + 1),
        },
      },
      log: pushLog(
        nextState.log,
        player.name,
        `⚡ usa "${cardInfo.name}" (-2 càrregues)${discardNote} → ATORDEIX ${nextState.villain.setName}!`
      ),
    };
  }

  if (act.kind === "stun_gun_minion" || act.kind === "stun_enemy" || act.kind === "confuse_enemy") {
    const spec: PendingEventTargetState = {
      id: uid("ev"),
      playerId,
      cardCode: cardInfo.code,
      cardName: cardInfo.name,
      kind: "attack",
      targetScope: act.kind === "stun_gun_minion" ? "minion" : "enemy",
      amount: 0,
      isAttack: false,
      stunTarget: act.kind !== "confuse_enemy",
      confuseTarget: act.kind === "confuse_enemy",
      note: cardInfo.name,
    };
    return {
      ...nextState,
      pendingEventTarget: spec,
      log: pushLog(nextState.log, player.name, `usa "${cardInfo.name}"${discardNote} — tria l'enemic objectiu.`),
    };
  }

  if (act.kind === "sonic_rifle") {
    // Confuse an enemy (or deal 3 damage if already confused) — if villain is sole enemy and already confused, deal 3 directly!
    const anyMinions = nextState.players.some((p) => p.engagedMinions.length > 0);
    if (!anyMinions && nextState.villain) {
      if (nextState.villain.status.confused) {
        const nextHp = Math.max(0, nextState.villain.hp - 3);
        return {
          ...nextState,
          villain: { ...nextState.villain, hp: nextHp },
          log: pushLog(
            nextState.log,
            player.name,
            `🔊 usa "${cardInfo.name}"${discardNote} → ${nextState.villain.setName} ja estava Confús: 3 de dany (${nextHp}/${nextState.villain.maxHp} PV)!`
          ),
        };
      }
      return {
        ...nextState,
        villain: {
          ...nextState.villain,
          status: {
            ...nextState.villain.status,
            confused: true,
            confusedCount: Math.max(1, (nextState.villain.status.confusedCount ?? 0) + 1),
          },
        },
        log: pushLog(
          nextState.log,
          player.name,
          `🔊 usa "${cardInfo.name}"${discardNote} → ${nextState.villain.setName} queda CONFÚS!`
        ),
      };
    }
    return {
      ...nextState,
      pendingEventTarget: {
        id: uid("ev"),
        playerId,
        cardCode: cardInfo.code,
        cardName: cardInfo.name,
        kind: "attack",
        targetScope: "enemy",
        amount: 0,
        isAttack: false,
        confuseTarget: true,
        note: "Sonic Rifle (Confondre, o 3 dany si ja confús)",
      },
      log: pushLog(nextState.log, player.name, `🔊 usa "${cardInfo.name}"${discardNote} — tria enemic!`),
    };
  }

  // Dynamic damage actions: Plan B, Domino's Pistol, Bishop's Rifle, Plasma Rifle, Bazooka
  if (act.kind === "plan_b") {
    if (workingPlayer.hand.length === 0) {
      return {
        ...state,
        log: pushLog(state.log, player.name, `⚠️ Plan B requereix descartar 1 carta aleatòria de la mà.`, "system"),
        updatedAt: now,
      };
    }
    const rIdx = Math.floor(Math.random() * workingPlayer.hand.length);
    const disc = workingPlayer.hand[rIdx];
    const discInfo = catalog.byCode.get(disc.code);
    nextState = {
      ...nextState,
      players: nextState.players.map((p) =>
        p.id === playerId
          ? {
              ...p,
              hand: p.hand.filter((c) => c.uid !== disc.uid),
              discard: [{ ...disc, faceDown: false }, ...p.discard],
            }
          : p
      ),
      pendingEventTarget: {
        id: uid("ev"),
        playerId,
        cardCode: cardInfo.code,
        cardName: cardInfo.name,
        kind: "attack",
        targetScope: "enemy",
        amount: 2,
        isAttack: false,
        note: `Plan B (descarta "${discInfo?.name}")`,
      },
      log: pushLog(
        nextState.log,
        player.name,
        `💥 usa "Plan B" (descarta "${discInfo?.name}" aleatòriament) → 2 de dany a un enemic!`
      ),
    };
    return nextState;
  }

  if (act.kind === "domino_pistol") {
    if (workingPlayer.deck.length === 0) {
      return {
        ...state,
        log: pushLog(state.log, player.name, `⚠️ No queden cartes al maço per Pistola de Dominó.`, "system"),
        updatedAt: now,
      };
    }
    const [top, ...restDeck] = workingPlayer.deck;
    const topInfo = catalog.byCode.get(top.code);
    const res = getCardResources(topInfo);
    // Domino hero counts printed [wild] icons twice!
    const isDominoHero = !workingPlayer.isAlterEgo && getActiveIdCode(workingPlayer) === "40037a";
    const dmg = res.energy + res.physical + res.mental + res.wild * (isDominoHero ? 2 : 1);
    nextState = {
      ...nextState,
      players: nextState.players.map((p) =>
        p.id === playerId
          ? { ...p, deck: restDeck, discard: [{ ...top, faceDown: false }, ...p.discard] }
          : p
      ),
      pendingEventTarget:
        dmg > 0
          ? {
              id: uid("ev"),
              playerId,
              cardCode: cardInfo.code,
              cardName: cardInfo.name,
              kind: "attack",
              targetScope: "enemy",
              amount: dmg,
              isAttack: true,
              ranged: true,
              note: `Pistola de Dominó ("${topInfo?.name}" → ${dmg} dany)`,
            }
          : null,
      log: pushLog(
        nextState.log,
        player.name,
        `🔫 Pistola de Dominó descarta "${topInfo?.name}" → ${dmg} de dany (A distància)!`
      ),
    };
    return nextState;
  }

  if (act.kind === "bishop_rifle") {
    const resCards = workingPlayer.hand.filter((c) => catalog.byCode.get(c.code)?.type_code === "resource").length;
    if (resCards <= 0) {
      return {
        ...nextState,
        log: pushLog(nextState.log, player.name, `🔫 Rifle de Bishop: 0 cartes de recurs a la mà (0 dany).`),
      };
    }
    return {
      ...nextState,
      pendingEventTarget: {
        id: uid("ev"),
        playerId,
        cardCode: cardInfo.code,
        cardName: cardInfo.name,
        kind: "attack",
        targetScope: "enemy",
        amount: resCards,
        isAttack: true,
        ranged: true,
        note: `Rifle de Bishop (${resCards} recursos a la mà)`,
      },
      log: pushLog(nextState.log, player.name, `🔫 usa "Rifle de Bishop" → ${resCards} de dany (A distància)!`),
    };
  }

  if (act.kind === "plasma_rifle") {
    const vdSchemes = (nextState.villain?.victoryDisplay ?? []).filter((c) => {
      const ci = catalog.byCode.get(c.code);
      return ci?.type_code === "side_scheme" || ci?.type_code === "player_side_scheme";
    }).length;
    const dmg = Math.min(4, vdSchemes);
    return {
      ...nextState,
      pendingEventTarget:
        dmg > 0
          ? {
              id: uid("ev"),
              playerId,
              cardCode: cardInfo.code,
              cardName: cardInfo.name,
              kind: "attack",
              targetScope: "enemy",
              amount: dmg,
              isAttack: true,
              ranged: true,
              note: `Plasma Rifle (${dmg} plans a Victòria)`,
            }
          : null,
      log: pushLog(nextState.log, player.name, `🔫 usa "Plasma Rifle" → ${dmg} de dany (${vdSchemes} plans a Victòria)!`),
    };
  }

  if (act.kind === "bazooka" && nextState.villain) {
    const allEnc = [
      ...nextState.villain.sideSchemes,
      ...nextState.villain.environments,
      ...nextState.villain.attachments,
      ...nextState.players.flatMap((p) => p.engagedMinions),
    ];
    let icons = nextState.villain.accelerationTokens;
    for (const c of allEnc) {
      const ci = catalog.byCode.get(c.code);
      if (hasCrisisIcon(ci)) icons += 1;
      icons += getHazardIconCount(ci);
      icons += getAmplifyIconCount(ci);
    }
    return {
      ...nextState,
      pendingEventTarget:
        icons > 0
          ? {
              id: uid("ev"),
              playerId,
              cardCode: cardInfo.code,
              cardName: cardInfo.name,
              kind: "attack",
              targetScope: "enemy",
              amount: icons,
              isAttack: true,
              ranged: true,
              note: `Bazooka (${icons} icones en joc)`,
            }
          : null,
      log: pushLog(nextState.log, player.name, `💥 descarta "Bazooka" → ${icons} de dany (${icons} icones en joc)!`),
    };
  }

  // Standard Damage All Enemies
  if (act.kind === "damage_all_enemies" && nextState.villain) {
    const amt = act.amount ?? 1;
    const nextVillainHp = Math.max(0, nextState.villain.hp - amt);
    const nextPlayers = nextState.players.map((p) => ({
      ...p,
      engagedMinions: p.engagedMinions.map((m) => ({ ...m, damage: m.damage + amt })),
    }));
    return {
      ...nextState,
      players: nextPlayers,
      villain: { ...nextState.villain, hp: nextVillainHp },
      log: pushLog(
        nextState.log,
        player.name,
        `💥 usa "${cardInfo.name}"${discardNote} → ${amt} de dany a TOTS els enemics (Vilà: ${nextVillainHp}/${nextState.villain.maxHp} PV)!`
      ),
    };
  }

  // Standard Damage Single Enemy (including Aerial bonus for Powered Gauntlets!)
  if (act.kind === "damage_enemy") {
    const hasAerial = getPlayerHasAerial(workingPlayer, catalog);
    const dmg = hasAerial && act.aerialBonusAmount ? act.aerialBonusAmount : act.amount ?? 1;
    return {
      ...nextState,
      pendingEventTarget: {
        id: uid("ev"),
        playerId,
        cardCode: cardInfo.code,
        cardName: cardInfo.name,
        kind: "attack",
        targetScope: "enemy",
        amount: dmg,
        isAttack: act.isAttack,
        ranged: act.ranged,
        piercing: act.piercing,
        overkill: act.overkill,
        note: `${cardInfo.name}${hasAerial && act.aerialBonusAmount ? " (Bonus Aeri!)" : ""}`,
      },
      log: pushLog(
        nextState.log,
        player.name,
        `💥 activa "${cardInfo.name}"${discardNote} → ${dmg} de dany${
          act.nextCardDiscount ? ` + -${act.nextCardDiscount} cost` : ""
        }!`
      ),
    };
  }

  // Standard Thwart All Schemes (or Mark V Helmet with Aerial!)
  if (
    (act.kind === "thwart_all_schemes" ||
      (act.kind === "thwart_scheme" && act.aerialAffectsAllSchemes && getPlayerHasAerial(workingPlayer, catalog))) &&
    nextState.villain
  ) {
    const amt = act.amount ?? 1;
    const nextMain = Math.max(0, nextState.villain.mainSchemeThreat - amt);
    const nextSides = nextState.villain.sideSchemes.map((ss) => ({
      ...ss,
      threat: Math.max(0, ss.threat - amt),
    }));
    return {
      ...nextState,
      villain: {
        ...nextState.villain,
        mainSchemeThreat: nextMain,
        sideSchemes: nextSides,
      },
      log: pushLog(
        nextState.log,
        player.name,
        `📋 usa "${cardInfo.name}"${discardNote} → retira ${amt} d'amenaça de TOTS els plans (Principal: ${nextMain}/${nextState.villain.mainSchemeThreshold})!`
      ),
    };
  }

  // Standard Thwart Single Scheme
  if (act.kind === "thwart_scheme") {
    const amt = act.amount ?? 1;
    return {
      ...nextState,
      pendingEventTarget: {
        id: uid("ev"),
        playerId,
        cardCode: cardInfo.code,
        cardName: cardInfo.name,
        kind: "thwart",
        targetScope: "scheme",
        amount: amt,
        isThwart: act.isThwart,
        note: cardInfo.name,
      },
      log: pushLog(nextState.log, player.name, `📋 activa "${cardInfo.name}"${discardNote} → -${amt} amenaça!`),
    };
  }

  return nextState;
}

// ============================================================================
// GROUP M7: CHEAT-DEATH UPGRADES (PV reaches 0)
// ============================================================================

export function applyCheatDeathUpgrades(
  state: GameState,
  playerId: string,
  fromEnemyAttack: boolean,
  catalog: CardCatalogIndex
): GameState {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.hp > 0) return state;

  // Check in-play cheat-death upgrades in priority order!
  for (const c of player.playArea) {
    const ci = catalog.byCode.get(c.code);
    const rn = (ci?.real_name || "").toLowerCase();

    // Captain America's Helmet (03008): Set HP to 1, discard this card
    if (rn === "captain america's helmet") {
      return {
        ...state,
        outcome: "ongoing",
        outcomeReason: undefined,
        players: state.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                hp: 1,
                playArea: p.playArea.filter((x) => x.uid !== c.uid),
                discard: [{ ...c, exhausted: false }, ...p.discard],
              }
            : p
        ),
        log: pushLog(state.log, player.name, `🛡️ Casc del Capità Amèrica evita la derrota! PV → 1 (descartat).`),
      };
    }

    // "I Got Better" (35006 Wolverine): When defeated by enemy attack -> HP 5, ready, discard
    if (rn === '"i got better"' && fromEnemyAttack) {
      return {
        ...state,
        outcome: "ongoing",
        outcomeReason: undefined,
        players: state.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                hp: 5,
                identityExhausted: false,
                playArea: p.playArea.filter((x) => x.uid !== c.uid),
                discard: [{ ...c, exhausted: false }, ...p.discard],
              }
            : p
        ),
        log: pushLog(state.log, player.name, `🧬 "I Got Better" evita la derrota! PV → 5 i identitat preparada!`),
      };
    }

    // Too Stubborn to Die (19011 Drax): HP 4, flip AE, remove from game
    if (rn === "too stubborn to die" && !player.isAlterEgo) {
      return {
        ...state,
        outcome: "ongoing",
        outcomeReason: undefined,
        players: state.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                hp: 4,
                isAlterEgo: true,
                playArea: p.playArea.filter((x) => x.uid !== c.uid),
              }
            : p
        ),
        log: pushLog(state.log, player.name, `💪 "Too Stubborn to Die" evita la derrota! PV → 4 i gira a Alter-Ego!`),
      };
    }

    // Rise from the Ashes (34006 Phoenix): Restore printed HP, ready, remove Phoenix Force counters, remove from game
    if (rn === "rise from the ashes") {
      const printedHp = catalog.byCode.get(player.heroCode)?.health ?? player.maxHp;
      return {
        ...state,
        outcome: "ongoing",
        outcomeReason: undefined,
        players: state.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                hp: Math.min(p.maxHp, printedHp),
                identityExhausted: false,
                playArea: p.playArea
                  .filter((x) => x.uid !== c.uid)
                  .map((x) => (x.code === "34002a" || x.code === "34002b" ? { ...x, counters: 0 } : x)),
              }
            : p
        ),
        log: pushLog(state.log, player.name, `🔥 "Rise from the Ashes" evita la derrota! PV restaurats a ${printedHp} i preparada!`),
      };
    }

    // "What Are You?" (58011 Wonder Man): HP 4, flip AE, remove from game
    if (rn === '"what are you?"') {
      return {
        ...state,
        outcome: "ongoing",
        outcomeReason: undefined,
        players: state.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                hp: 4,
                isAlterEgo: true,
                playArea: p.playArea.filter((x) => x.uid !== c.uid),
              }
            : p
        ),
        log: pushLog(state.log, player.name, `⚡ "What Are You?" evita la derrota! PV → 4 i gira a Alter-Ego!`),
      };
    }

    // Git Gud (44028): HP 1, flip AE, remove from game
    if (rn === "git gud") {
      return {
        ...state,
        outcome: "ongoing",
        outcomeReason: undefined,
        players: state.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                hp: 1,
                isAlterEgo: true,
                playArea: p.playArea.filter((x) => x.uid !== c.uid),
              }
            : p
        ),
        log: pushLog(state.log, player.name, `🎮 "Git Gud" evita la derrota! PV → 1 i gira a Alter-Ego!`),
      };
    }
  }

  return state;
}

// ============================================================================
// GROUP M6: UPGRADE TRIGGERS ON CARD PLAYED
// ============================================================================

export function applyUpgradeTriggersOnCardPlayed(
  state: GameState,
  playerId: string,
  playedInfo: CardData,
  paidResources: { energy: number; physical: number; mental: number; wild: number },
  catalog: CardCatalogIndex
): GameState {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return state;
  let nextState = state;
  const isEvent = playedInfo.type_code === "event";
  const isAttackEv = isEvent && hasTrait(playedInfo, "attack");
  const isThwartEv = isEvent && hasTrait(playedInfo, "thwart");
  const isDefenseEv = isEvent && hasTrait(playedInfo, "defense");
  const hasMentalPaid = paidResources.mental > 0 || paidResources.wild > 0;
  const distinctResourceTypes = (["energy", "physical", "mental", "wild"] as const).filter(
    (k) => paidResources[k] > 0
  ).length;

  for (const up of player.playArea) {
    const ui = catalog.byCode.get(up.code);
    if (!ui || ui.type_code !== "upgrade" || up.faceDown) continue;
    const rn = (ui.real_name || "").toLowerCase();

    // 1. Embiggen! (05010): Exhaust to add +2 damage to Attack event!
    if (
      rn === "embiggen!" &&
      !up.exhausted &&
      !player.isAlterEgo &&
      isAttackEv &&
      nextState.pendingEventTarget?.kind === "attack" &&
      nextState.pendingEventTarget.playerId === playerId
    ) {
      nextState = {
        ...nextState,
        players: nextState.players.map((p) =>
          p.id === playerId
            ? { ...p, playArea: p.playArea.map((c) => (c.uid === up.uid ? { ...c, exhausted: true } : c)) }
            : p
        ),
        pendingEventTarget: {
          ...nextState.pendingEventTarget,
          amount: nextState.pendingEventTarget.amount + 2,
          note: `${nextState.pendingEventTarget.note ?? playedInfo.name} (+2 ¡Agrándate!)`,
        },
        log: pushLog(nextState.log, player.name, `💪 esgota "¡Agrándate!" → +2 de dany a "${playedInfo.name}"!`),
      };
    }

    // 2. Shrink (05011): Exhaust to add +2 threat removal to Thwart event!
    if (
      rn === "shrink" &&
      !up.exhausted &&
      !player.isAlterEgo &&
      isThwartEv &&
      nextState.pendingEventTarget?.kind === "thwart" &&
      nextState.pendingEventTarget.playerId === playerId
    ) {
      nextState = {
        ...nextState,
        players: nextState.players.map((p) =>
          p.id === playerId
            ? { ...p, playArea: p.playArea.map((c) => (c.uid === up.uid ? { ...c, exhausted: true } : c)) }
            : p
        ),
        pendingEventTarget: {
          ...nextState.pendingEventTarget,
          amount: nextState.pendingEventTarget.amount + 2,
          note: `${nextState.pendingEventTarget.note ?? playedInfo.name} (+2 ¡Encógete!)`,
        },
        log: pushLog(nextState.log, player.name, `🔍 esgota "¡Encógete!" → +2 d'intervenció a "${playedInfo.name}"!`),
      };
    }

    // 3. Honed Technique (28017): Aggression Attack event paid with [mental] -> +printed cost damage!
    if (
      rn === "honed technique" &&
      isAttackEv &&
      playedInfo.faction_code === "aggression" &&
      hasMentalPaid &&
      (playedInfo.cost ?? 0) > 0 &&
      nextState.pendingEventTarget?.kind === "attack" &&
      nextState.pendingEventTarget.playerId === playerId
    ) {
      const bonus = playedInfo.cost ?? 0;
      nextState = {
        ...nextState,
        pendingEventTarget: {
          ...nextState.pendingEventTarget,
          amount: nextState.pendingEventTarget.amount + bonus,
          note: `${nextState.pendingEventTarget.note ?? playedInfo.name} (+${bonus} Tècnica Depurada)`,
        },
        log: pushLog(
          nextState.log,
          player.name,
          `🧠 Tècnica Depurada (pagat amb 🧠): +${bonus} de dany a "${playedInfo.name}"!`
        ),
      };
    }

    // 4. Gamora's Sword (18010): After playing Attack event -> 1 damage to villain/enemy!
    if (rn === "gamora's sword" && isAttackEv && nextState.villain) {
      const nextHp = Math.max(0, nextState.villain.hp - 1);
      nextState = {
        ...nextState,
        villain: { ...nextState.villain, hp: nextHp },
        log: pushLog(
          nextState.log,
          player.name,
          `⚔️ Espasa de Gamora: +1 de dany a ${nextState.villain.setName} (${nextHp}/${nextState.villain.maxHp} PV)!`
        ),
      };
    }

    // 5. Fluid Motion (28016): After playing Attack event -> exhaust for +1 ATK this phase!
    if (rn === "fluid motion" && !up.exhausted && !player.isAlterEgo && isAttackEv) {
      nextState = {
        ...nextState,
        players: nextState.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                phaseAttackBonus: (p.phaseAttackBonus ?? 0) + 1,
                playArea: p.playArea.map((c) => (c.uid === up.uid ? { ...c, exhausted: true } : c)),
              }
            : p
        ),
        log: pushLog(nextState.log, player.name, `🥋 Fluid Motion (esgotada): +1 ATC fins a fi de fase!`),
      };
    }

    // 6. Pain Tolerance (43011 X-23): After playing an X-23 card -> heal 1!
    if (rn === "pain tolerance" && playedInfo.card_set_code === "x23") {
      const curP = nextState.players.find((p) => p.id === playerId)!;
      const nhp = Math.min(curP.maxHp, curP.hp + 1);
      nextState = {
        ...nextState,
        players: nextState.players.map((p) => (p.id === playerId ? { ...p, hp: nhp } : p)),
        log: pushLog(nextState.log, player.name, `💚 Pain Tolerance: cura +1 PV (${nhp}/${curP.maxHp} PV)!`),
      };
    }

    // 7. Ionic Physiology (58002 Wonder Man): After playing event with printed [energy] -> +1 tucked counter (max 3) & heal 1!
    if (rn === "ionic physiology" && isEvent && getCardResources(playedInfo).energy > 0 && up.counters < 3) {
      const curP = nextState.players.find((p) => p.id === playerId)!;
      const nhp = Math.min(curP.maxHp, curP.hp + 1);
      nextState = {
        ...nextState,
        players: nextState.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                hp: nhp,
                playArea: p.playArea.map((c) => (c.uid === up.uid ? { ...c, counters: c.counters + 1 } : c)),
              }
            : p
        ),
        log: pushLog(
          nextState.log,
          player.name,
          `⚡ Ionic Physiology: fica "${playedInfo.name}" sota la carta (${up.counters + 1}/3) i cura +1 PV!`
        ),
      };
    }

    // 8. Move in Shadow (60027): After playing a card -> -1 threat from main scheme
    if (rn === "move in shadow" && nextState.villain) {
      const nt = Math.max(0, nextState.villain.mainSchemeThreat - 1);
      nextState = {
        ...nextState,
        villain: { ...nextState.villain, mainSchemeThreat: nt },
        log: pushLog(nextState.log, player.name, `🌑 Move in Shadow: -1 amenaça al Pla Principal (${nt}/${nextState.villain.mainSchemeThreshold}).`),
      };
    }

    // 9. No Time to Bleed (64019): After playing a card -> heal 1
    if (rn === "no time to bleed") {
      const curP = nextState.players.find((p) => p.id === playerId)!;
      const nhp = Math.min(curP.maxHp, curP.hp + 1);
      nextState = {
        ...nextState,
        players: nextState.players.map((p) => (p.id === playerId ? { ...p, hp: nhp } : p)),
        log: pushLog(nextState.log, player.name, `💚 No Time to Bleed: cura +1 PV (${nhp}/${curP.maxHp} PV).`),
      };
    }

    // 10. Death by a Thousand Cuts (64030): After playing a card -> 1 damage to villain
    if (rn === "death by a thousand cuts" && nextState.villain) {
      const nhp = Math.max(0, nextState.villain.hp - 1);
      nextState = {
        ...nextState,
        villain: { ...nextState.villain, hp: nhp },
        log: pushLog(nextState.log, player.name, `🗡️ Death by a Thousand Cuts: 1 de dany a ${nextState.villain.setName} (${nhp}/${nextState.villain.maxHp} PV).`),
      };
    }

    // 11. Test the Defense (45044): After Attack event -> +1 counter; at 5 -> discard & 5 dmg!
    if (rn === "test the defense" && isAttackEv && nextState.villain) {
      const nextC = up.counters + 1;
      if (nextC >= 5) {
        const nhp = Math.max(0, nextState.villain.hp - 5);
        nextState = {
          ...nextState,
          villain: { ...nextState.villain, hp: nhp },
          players: nextState.players.map((p) =>
            p.id === playerId
              ? {
                  ...p,
                  playArea: p.playArea.filter((c) => c.uid !== up.uid),
                  discard: [{ ...up, counters: 0 }, ...p.discard],
                }
              : p
          ),
          log: pushLog(nextState.log, player.name, `💥 Test the Defense arriba a 5 comptadors! Es descarta i fa 5 de dany a ${nextState.villain.setName}!`),
        };
      } else {
        nextState = {
          ...nextState,
          players: nextState.players.map((p) =>
            p.id === playerId
              ? { ...p, playArea: p.playArea.map((c) => (c.uid === up.uid ? { ...c, counters: nextC } : c)) }
              : p
          ),
          log: pushLog(nextState.log, player.name, `📊 Test the Defense: ${nextC}/5 comptadors.`),
        };
      }
    }

    // 12. Jubilee's Coat (47004) & Sunglasses (47005)
    if (rn === "jubilee's coat" && !up.exhausted && !player.isAlterEgo && isThwartEv && distinctResourceTypes > 0 && nextState.villain) {
      const nt = Math.max(0, nextState.villain.mainSchemeThreat - distinctResourceTypes);
      nextState = {
        ...nextState,
        players: nextState.players.map((p) =>
          p.id === playerId ? { ...p, playArea: p.playArea.map((c) => (c.uid === up.uid ? { ...c, exhausted: true } : c)) } : p
        ),
        villain: { ...nextState.villain, mainSchemeThreat: nt },
        log: pushLog(nextState.log, player.name, `🧥 Abric de Júbilo: -${distinctResourceTypes} amenaça (${distinctResourceTypes} tipus de recurs)!`),
      };
    }
    if (rn === "jubilee's sunglasses" && !up.exhausted && !player.isAlterEgo && isAttackEv && distinctResourceTypes > 0 && nextState.villain) {
      const nhp = Math.max(0, nextState.villain.hp - distinctResourceTypes);
      nextState = {
        ...nextState,
        players: nextState.players.map((p) =>
          p.id === playerId ? { ...p, playArea: p.playArea.map((c) => (c.uid === up.uid ? { ...c, exhausted: true } : c)) } : p
        ),
        villain: { ...nextState.villain, hp: nhp },
        log: pushLog(nextState.log, player.name, `🕶️ Ulleres de Júbilo: +${distinctResourceTypes} de dany a ${nextState.villain.setName}!`),
      };
    }

    // 13. Flow Like Water (26016): After playing a Defense card -> 1 damage to attacking enemy (villain)
    if (rn === "flow like water" && (isDefenseEv || hasTrait(playedInfo, "defense")) && nextState.villain) {
      const nhp = Math.max(0, nextState.villain.hp - 1);
      nextState = {
        ...nextState,
        villain: { ...nextState.villain, hp: nhp },
        log: pushLog(nextState.log, player.name, `🌊 Flow Like Water: 1 de dany a ${nextState.villain.setName} (${nhp}/${nextState.villain.maxHp} PV)!`),
      };
    }

    // 14. Hulkling Shapes (56032–56035): After playing an event, exhaust for effect!
    if (!up.exhausted && !player.isAlterEgo && isEvent) {
      if (rn === "armored shape") {
        const curP = nextState.players.find((p) => p.id === playerId)!;
        const nhp = Math.min(curP.maxHp, curP.hp + 2);
        nextState = {
          ...nextState,
          players: nextState.players.map((p) =>
            p.id === playerId
              ? { ...p, hp: nhp, playArea: p.playArea.map((c) => (c.uid === up.uid ? { ...c, exhausted: true } : c)) }
              : p
          ),
          log: pushLog(nextState.log, player.name, `🛡️ Armored Shape: cura +2 PV (${nhp}/${curP.maxHp} PV)!`),
        };
      } else if (rn === "imitation shape") {
        const curP = nextState.players.find((p) => p.id === playerId)!;
        const exhP = { ...curP, playArea: curP.playArea.map((c) => (c.uid === up.uid ? { ...c, exhausted: true } : c)) };
        const res = drawSimple(exhP, 1, nextState.log, nextState.villain);
        nextState = {
          ...nextState,
          players: nextState.players.map((p) => (p.id === playerId ? res.player : p)),
          villain: res.villain,
          log: pushLog(res.log, player.name, `🃏 Imitation Shape: roba 1 carta!`),
        };
      }
    }
  }

  return nextState;
}

// ============================================================================
// GROUP M6 + M7: SHADOWCAT SOLID/PHASED, BERSERKER FRENZY, LEATHER JACKET, COUNTERATTACK
// ============================================================================

export function isShadowcatPhased(player: PlayerState): boolean {
  if (player.isAlterEgo) return false;
  return player.playArea.some((c) => c.code === "32031b" && !c.faceDown);
}

export function autoFlipShadowcatMassForm(
  state: GameState,
  playerId: string,
  catalog: CardCatalogIndex
): GameState {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.isAlterEgo) return state;
  const mass = player.playArea.find((c) => c.code === "32031a" || c.code === "32031b");
  if (!mass) return state;
  const nextCode = mass.code === "32031a" ? "32031b" : "32031a";
  const nextInfo = catalog.byCode.get(nextCode);
  return {
    ...state,
    players: state.players.map((p) =>
      p.id === playerId
        ? { ...p, playArea: p.playArea.map((c) => (c.uid === mass.uid ? { ...c, code: nextCode } : c)) }
        : p
    ),
    log: pushLog(
      state.log,
      player.name,
      `👻 Gatasombra canvia automàticament la forma de massa a "${nextInfo?.name ?? nextCode}"!`
    ),
  };
}

export function applyUpgradeTriggersOnDefendOrDamage(
  state: GameState,
  playerId: string,
  damageTaken: number,
  fromEnemyAttack: boolean,
  heroDefended: boolean,
  catalog: CardCatalogIndex
): GameState {
  let nextState = state;
  const player = nextState.players.find((p) => p.id === playerId);
  if (!player || player.hp <= 0) return nextState;

  // Shadowcat Solid <-> Phased auto-flip after defending!
  if (heroDefended) {
    nextState = autoFlipShadowcatMassForm(nextState, playerId, catalog);
  }

  const curP = nextState.players.find((p) => p.id === playerId)!;

  // Leather Jacket (61011 Jessica Jones): After you defend -> +1 evidence on Alias Investigations!
  if (heroDefended && curP.playArea.some((c) => isNamed(catalog.byCode.get(c.code), "Leather Jacket"))) {
    const alias = curP.playArea.find((c) => c.code === "61002" || isNamed(catalog.byCode.get(c.code), "Alias Investigations"));
    if (alias) {
      nextState = {
        ...nextState,
        players: nextState.players.map((p) =>
          p.id === playerId
            ? { ...p, playArea: p.playArea.map((c) => (c.uid === alias.uid ? { ...c, counters: c.counters + 1 } : c)) }
            : p
        ),
        log: pushLog(nextState.log, curP.name, `🧥 Jaqueta de Cuir: +1 evidència a Alias Investigations!`),
      };
    }
  }

  // Berserker Frenzy (35005 Wolverine): After Wolverine takes damage from an enemy attack -> draw 1 card!
  if (
    fromEnemyAttack &&
    damageTaken > 0 &&
    !curP.isAlterEgo &&
    curP.playArea.some((c) => isNamed(catalog.byCode.get(c.code), "Berserker Frenzy"))
  ) {
    const pNow = nextState.players.find((p) => p.id === playerId)!;
    const res = drawSimple(pNow, 1, nextState.log, nextState.villain);
    nextState = {
      ...nextState,
      players: nextState.players.map((p) => (p.id === playerId ? res.player : p)),
      villain: res.villain,
      log: pushLog(res.log, curP.name, `🔥 Frenesí Berserker (Lobezno): roba 1 carta després de rebre dany!`),
    };
  }

  // Counterattack (08030): After taking damage from an enemy attack -> prompt to discard & deal equal damage!
  const counterattack = curP.playArea.find((c) => isNamed(catalog.byCode.get(c.code), "Counterattack"));
  if (fromEnemyAttack && damageTaken > 0 && !curP.isAlterEgo && counterattack) {
    const opt: GamePromptOption = {
      id: uid("opt"),
      label: `💥 Contraatac: Descartar → fer ${damageTaken} de dany al Vilà!`,
      cardCode: counterattack.code,
      cardUid: counterattack.uid,
      playerId,
      source: "playArea",
      effect: "counterattack_villain",
      amount: damageTaken,
    };
    const existing = nextState.pendingPrompt;
    nextState = {
      ...nextState,
      pendingPrompt: existing
        ? { ...existing, options: [...existing.options, opt] }
        : {
            id: uid("pr"),
            title: `Contraatac disponible (${damageTaken} dany)!`,
            subtitle: "Pots descartar Contraatac per retornar el mateix dany.",
            tone: "defense",
            options: [opt],
          },
    };
  }

  return nextState;
}

// ============================================================================
// GROUP M8: UPGRADE TRIGGERS ON DEFEAT (Minion, Side Scheme, Ally)
// ============================================================================

export function applyUpgradeTriggersOnDefeat(
  state: GameState,
  actorPlayerId: string | undefined,
  defeatedKind: "minion" | "side_scheme" | "ally",
  defeatedUid: string,
  defeatedCard: CardInstance | undefined,
  catalog: CardCatalogIndex
): GameState {
  let nextState = state;
  const promptOpts: GamePromptOption[] = [];

  for (const p of nextState.players) {
    // 1. Upgrades attached to the defeated minion/side_scheme/ally!
    const attached = p.playArea.filter((c) => c.attachedToUid === defeatedUid);
    for (const att of attached) {
      const ai = catalog.byCode.get(att.code);
      const rn = (ai?.real_name || "").toLowerCase();

      // Death-Glow (25002): return to setAside & ready Valkyrie if she defeated it!
      if (rn === "death-glow") {
        const readyValk = actorPlayerId === p.id;
        nextState = {
          ...nextState,
          players: nextState.players.map((pl) =>
            pl.id === p.id
              ? {
                  ...pl,
                  identityExhausted: readyValk ? false : pl.identityExhausted,
                  playArea: pl.playArea.filter((c) => c.uid !== att.uid),
                  setAsideCards: [...(pl.setAsideCards ?? []), { ...att, attachedToUid: undefined, attachedToKind: undefined }],
                }
              : pl
          ),
          log: pushLog(
            nextState.log,
            p.name,
            `⚔️ Death-Glow torna a la zona apartada${readyValk ? " i prepara Valquiria!" : "."}`
          ),
        };
      }

      // Priority Target (33007): player who defeated it draws 2 cards!
      if (rn === "priority target" && actorPlayerId) {
        const winner = nextState.players.find((pl) => pl.id === actorPlayerId);
        if (winner) {
          const res = drawSimple(winner, 2, nextState.log, nextState.villain);
          nextState = {
            ...nextState,
            players: nextState.players.map((pl) => (pl.id === winner.id ? res.player : pl)),
            villain: res.villain,
            log: pushLog(res.log, winner.name, `🎯 Priority Target: roba 2 cartes!`),
          };
        }
      }

      // Gatekeeper (32044): remove 4 threat from main scheme!
      if (rn === "gatekeeper" && nextState.villain) {
        const nt = Math.max(0, nextState.villain.mainSchemeThreat - 4);
        nextState = {
          ...nextState,
          villain: { ...nextState.villain, mainSchemeThreat: nt },
          log: pushLog(nextState.log, p.name, `🚪 Gatekeeper: -4 amenaça del Pla Principal (${nt}/${nextState.villain.mainSchemeThreshold})!`),
        };
      }

      // Suppressing Fire (46014): heal 2 damage from hero!
      if (rn === "suppressing fire" && actorPlayerId) {
        const winner = nextState.players.find((pl) => pl.id === actorPlayerId);
        if (winner) {
          const nhp = Math.min(winner.maxHp, winner.hp + 2);
          nextState = {
            ...nextState,
            players: nextState.players.map((pl) => (pl.id === winner.id ? { ...pl, hp: nhp } : pl)),
            log: pushLog(nextState.log, winner.name, `🔥 Suppressing Fire: cura +2 PV (${nhp}/${winner.maxHp} PV)!`),
          };
        }
      }

      // Hunted (56007): ready Tigra!
      if (rn === "hunted") {
        nextState = {
          ...nextState,
          players: nextState.players.map((pl) =>
            pl.id === p.id ? { ...pl, identityExhausted: false } : pl
          ),
          log: pushLog(nextState.log, p.name, `🐯 Hunted: sequaç derrotat → prepara Tigra!`),
        };
      }

      // Acute Tactility (60002): ready identity!
      if (rn === "acute tactility") {
        nextState = {
          ...nextState,
          players: nextState.players.map((pl) =>
            pl.id === p.id ? { ...pl, identityExhausted: false } : pl
          ),
          log: pushLog(nextState.log, p.name, `⚡ Acute Tactility: prepara la identitat!`),
        };
      }

      // Enhanced Olfaction (60003): -2 cost next card!
      if (rn === "enhanced olfaction") {
        nextState = {
          ...nextState,
          players: nextState.players.map((pl) =>
            pl.id === p.id ? { ...pl, nextCardCostDiscount: (pl.nextCardCostDiscount ?? 0) + 2 } : pl
          ),
          log: pushLog(nextState.log, p.name, `👃 Enhanced Olfaction: -2 cost a la següent carta!`),
        };
      }

      // "Avenge Me!" (59024): when attached ally is defeated -> draw 2 cards!
      if (rn === '"avenge me!"' && defeatedKind === "ally") {
        const curP = nextState.players.find((pl) => pl.id === p.id)!;
        const res = drawSimple(curP, 2, nextState.log, nextState.villain);
        nextState = {
          ...nextState,
          players: nextState.players.map((pl) => (pl.id === p.id ? res.player : pl)),
          villain: res.villain,
          log: pushLog(res.log, p.name, `⚡ "Avenge Me!": aliat derrotat → roba 2 cartes!`),
        };
      }
    }

    // Discard any upgrades that were attached to this defeated ally
    if (defeatedKind === "ally" && attached.length > 0) {
      const attIds = new Set(attached.map((a) => a.uid));
      nextState = {
        ...nextState,
        players: nextState.players.map((pl) =>
          pl.id === p.id
            ? {
                ...pl,
                playArea: pl.playArea.filter((c) => !attIds.has(c.uid)),
                discard: [
                  ...attached.map((a) => ({ ...a, exhausted: false, attachedToUid: undefined, attachedToKind: undefined })),
                  ...pl.discard,
                ],
              }
            : pl
        ),
      };
    }

    // 2. Non-attached in-play upgrades triggered by defeat!
    const pCur = nextState.players.find((pl) => pl.id === p.id)!;
    for (const up of pCur.playArea) {
      if (up.faceDown) continue;
      const ui = catalog.byCode.get(up.code);
      const rn = (ui?.real_name || "").toLowerCase();

      // Winter Mask (54010): after attacking & defeating enemy -> exhaust to draw 1
      if (rn === "winter mask" && defeatedKind === "minion" && !up.exhausted && actorPlayerId === p.id) {
        promptOpts.push({
          id: uid("opt"),
          label: "🎭 Màscara d'Hivern: Esgotar → Robar 1 carta",
          cardCode: up.code,
          cardUid: up.uid,
          playerId: p.id,
          source: "playArea",
          effect: "exhaust_and_draw",
        });
      }

      // Mission Leader (40023): after side scheme defeated -> exhaust -> each player draws 1
      if (rn === "mission leader" && defeatedKind === "side_scheme" && !up.exhausted && !pCur.isAlterEgo) {
        promptOpts.push({
          id: uid("opt"),
          label: "📋 Líder de Missió: Esgotar → Cada jugador roba 1 carta",
          cardCode: up.code,
          cardUid: up.uid,
          playerId: p.id,
          source: "playArea",
          effect: "exhaust_and_draw_all_1",
        });
      }

      // Circumstantial Evidence (61010): after enemy defeated -> exhaust -> +1 evidence on Alias Investigations
      if (rn === "circumstantial evidence" && defeatedKind === "minion" && !up.exhausted) {
        const alias = pCur.playArea.find((c) => c.code === "61002" || isNamed(catalog.byCode.get(c.code), "Alias Investigations"));
        if (alias) {
          nextState = {
            ...nextState,
            players: nextState.players.map((pl) =>
              pl.id === p.id
                ? {
                    ...pl,
                    playArea: pl.playArea.map((c) => {
                      if (c.uid === up.uid) return { ...c, exhausted: true };
                      if (c.uid === alias.uid) return { ...c, counters: c.counters + 1 };
                      return c;
                    }),
                  }
                : pl
            ),
            log: pushLog(nextState.log, p.name, `🔎 Evidència Circumstancial: +1 evidència a Alias Investigations!`),
          };
        }
      }

      // Rapid Response (08031): after an ally you control is defeated -> discard to put back in play with 1 damage!
      if (
        rn === "rapid response" &&
        defeatedKind === "ally" &&
        actorPlayerId === p.id &&
        !pCur.isAlterEgo &&
        defeatedCard
      ) {
        const aName = catalog.byCode.get(defeatedCard.code)?.name ?? "Aliat";
        promptOpts.push({
          id: uid("opt"),
          label: `⚡ Resposta Ràpida: Descartar → retornar "${aName}" en joc (amb 1 de dany)!`,
          cardCode: up.code,
          cardUid: `${up.uid}|${defeatedCard.uid}`,
          playerId: p.id,
          source: "playArea",
          effect: "rapid_response_ally",
        });
      }
    }
  }

  if (promptOpts.length > 0) {
    const existing = nextState.pendingPrompt;
    nextState = {
      ...nextState,
      pendingPrompt: existing
        ? { ...existing, options: [...existing.options, ...promptOpts] }
        : {
            id: uid("pr"),
            title: "Respostes de Millora disponibles",
            subtitle: "Pots activar les millores en joc després de la derrota!",
            tone: "defeat",
            options: promptOpts,
          },
    };
  }

  return nextState;
}

// ============================================================================
// GROUP M9: FLIP & START-OF-PHASE UPGRADE TRIGGERS
// ============================================================================

export function applyUpgradeTriggersOnFlip(
  state: GameState,
  playerId: string,
  nextAlterEgo: boolean,
  catalog: CardCatalogIndex
): GameState {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return state;
  let nextState = state;

  // Ice Slide (46006): Forced Response on flip to Alter-Ego -> shuffle into deck!
  if (nextAlterEgo) {
    const toShuffle = player.playArea.filter((c) => shouldShuffleOnFlipToAlterEgo(catalog.byCode.get(c.code)));
    if (toShuffle.length > 0) {
      const ids = new Set(toShuffle.map((c) => c.uid));
      const names = toShuffle.map((c) => catalog.byCode.get(c.code)?.name ?? c.code).join(", ");
      nextState = {
        ...nextState,
        players: nextState.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                playArea: p.playArea.filter((c) => !ids.has(c.uid)),
                deck: shuffle([...p.deck, ...toShuffle.map((c) => ({ ...c, exhausted: false }))]),
              }
            : p
        ),
        log: pushLog(nextState.log, player.name, `❄️ Resposta Forçada (Alter-Ego): "${names}" es barreja al maço!`),
      };
    }
  }

  // Upgraded Chassis (23004 War Machine): After changing to hero form -> prompt to exhaust for Tough!
  if (!nextAlterEgo) {
    const chassis = player.playArea.find(
      (c) => !c.exhausted && isNamed(catalog.byCode.get(c.code), "Upgraded Chassis")
    );
    if (chassis) {
      const opt: GamePromptOption = {
        id: uid("opt"),
        label: "🛡️ Xassís Millorat: Esgotar → Guanyar estat DUR!",
        cardCode: chassis.code,
        cardUid: chassis.uid,
        playerId,
        source: "playArea",
        effect: "exhaust_and_tough",
      };
      const existing = nextState.pendingPrompt;
      nextState = {
        ...nextState,
        pendingPrompt: existing
          ? { ...existing, options: [...existing.options, opt] }
          : {
              id: uid("pr"),
              title: "Xassís Millorat disponible",
              subtitle: "En girar a forma d'Heroi pots esgotar Xassís Millorat per guanyar DUR.",
              tone: "flip",
              options: [opt],
            },
      };
    }
  }

  return nextState;
}

/**
 * M9: Puncture Wound (43012) — After the player phase begins, discard & deal 3 damage to attached enemy!
 */
export function applyUpgradeStartPlayerPhaseTriggers(
  state: GameState,
  catalog: CardCatalogIndex
): GameState {
  let nextState = state;
  for (const p of state.players) {
    const wounds = p.playArea.filter((c) => isNamed(catalog.byCode.get(c.code), "Puncture Wound"));
    for (const w of wounds) {
      if (w.attachedToKind === "villain" && nextState.villain) {
        const nhp = Math.max(0, nextState.villain.hp - 3);
        nextState = {
          ...nextState,
          villain: { ...nextState.villain, hp: nhp },
          players: nextState.players.map((pl) =>
            pl.id === p.id
              ? {
                  ...pl,
                  playArea: pl.playArea.filter((c) => c.uid !== w.uid),
                  discard: [{ ...w, attachedToKind: undefined, attachedToUid: undefined }, ...pl.discard],
                }
              : pl
          ),
          log: pushLog(
            nextState.log,
            p.name,
            `🩸 Puncture Wound es descarta a l'inici de fase → 3 de dany a ${nextState.villain.setName} (${nhp}/${nextState.villain.maxHp} PV)!`
          ),
        };
      } else if (w.attachedToKind === "minion" && w.attachedToUid) {
        nextState = {
          ...nextState,
          players: nextState.players.map((pl) => ({
            ...pl,
            playArea: pl.id === p.id ? pl.playArea.filter((c) => c.uid !== w.uid) : pl.playArea,
            discard:
              pl.id === p.id
                ? [{ ...w, attachedToKind: undefined, attachedToUid: undefined }, ...pl.discard]
                : pl.discard,
            engagedMinions: pl.engagedMinions.map((m) =>
              m.uid === w.attachedToUid ? { ...m, damage: m.damage + 3 } : m
            ),
          })),
          log: pushLog(nextState.log, p.name, `🩸 Puncture Wound es descarta a l'inici de fase → 3 de dany al sequaç vinculat!`),
        };
      }
    }
  }
  return nextState;
}
