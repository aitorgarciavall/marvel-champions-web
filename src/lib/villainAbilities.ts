import type {
  CardData,
  CardInstance,
  GameLogEntry,
  GameState,
  PendingIdentityModalState,
  PlayerState,
  ResourcePool,
  StatusTokens,
  VillainActivationState,
  VillainState,
} from "@/types/marvel";
import {
  CardCatalogIndex,
  getCardBoostEffect,
  getCardResources,
  getEncounterAutoEffect,
  getVillainAttachmentRemovalCost,
  hasToughnessKeyword,
} from "./cards";

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function emptyStatus(): StatusTokens {
  return { stunned: false, confused: false, tough: false };
}

function emptyPool(): ResourcePool {
  return { energy: 0, physical: 0, mental: 0, wild: 0 };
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

function drawTopEncounter(
  villain: VillainState,
  log: GameLogEntry[]
): { card: CardInstance | null; villain: VillainState; log: GameLogEntry[] } {
  let deck = [...villain.encounterDeck];
  let discard = [...villain.encounterDiscard];
  let acc = villain.accelerationTokens;
  let nextLog = log;

  if (deck.length === 0) {
    if (discard.length === 0) return { card: null, villain, log };
    deck = shuffle(
      discard.map((c) => ({
        ...c,
        faceDown: true,
        exhausted: false,
        damage: 0,
        threat: 0,
        counters: 0,
        status: emptyStatus(),
      }))
    );
    discard = [];
    acc += 1;
    nextLog = pushLog(
      nextLog,
      "Encontre",
      `El maço d'encontres s'ha esgotat! Es barreja el descart i s'afegeix +1 fitxa d'Acceleració (total: ${acc}).`,
      "phase"
    );
  }

  const [top, ...rest] = deck;
  return {
    card: top ?? null,
    villain: {
      ...villain,
      encounterDeck: rest,
      encounterDiscard: discard,
      accelerationTokens: acc,
    },
    log: nextLog,
  };
}

function putTopDeckAsDrone(
  player: PlayerState,
  log: GameLogEntry[]
): { player: PlayerState; log: GameLogEntry[]; added: boolean } {
  let deck = [...player.deck];
  let discard = [...player.discard];
  if (deck.length === 0 && discard.length > 0) {
    deck = shuffle(
      discard.map((c) => ({
        ...c,
        faceDown: false,
        exhausted: false,
        damage: 0,
        threat: 0,
        counters: 0,
        status: emptyStatus(),
      }))
    );
    discard = [];
  }
  const [top, ...rest] = deck;
  if (!top) return { player, log, added: false };
  const drone: CardInstance = {
    ...top,
    faceDown: true,
    exhausted: false,
    damage: 0,
    counters: 0,
    status: emptyStatus(),
  };
  return {
    player: {
      ...player,
      deck: rest,
      discard,
      engagedMinions: [...player.engagedMinions, drone],
    },
    log: pushLog(
      log,
      player.name,
      `🤖 Posa la 1a carta del seu maço cap per avall en joc com a sequaç Dron d'Ultron (1/1/1 PV)!`,
      "phase"
    ),
    added: true,
  };
}

function isDroneMinion(m: CardInstance, catalog: CardCatalogIndex): boolean {
  if (m.faceDown) return true;
  const info = catalog.byCode.get(m.code);
  return /\bdrone\b/i.test(`${info?.real_traits ?? ""} ${info?.traits ?? ""} ${info?.real_name ?? ""}`);
}

function applyDamageToPlayerSimple(
  player: PlayerState,
  amount: number,
  log: GameLogEntry[],
  sourceLabel: string
): { player: PlayerState; log: GameLogEntry[]; actualDmg: number } {
  if (amount <= 0) return { player, log, actualDmg: 0 };
  if (player.status.tough) {
    return {
      player: { ...player, status: { ...player.status, tough: false } },
      log: pushLog(
        log,
        sourceLabel,
        `fa ${amount} de dany a ${player.name}, però la fitxa de DUR ho absorbeix!`,
        "phase"
      ),
      actualDmg: 0,
    };
  }
  const nextHp = Math.max(0, player.hp - amount);
  const actual = player.hp - nextHp;
  return {
    player: { ...player, hp: nextHp },
    log: pushLog(
      log,
      sourceLabel,
      `fa ${amount} de dany a ${player.name} (${nextHp}/${player.maxHp} PV).`,
      "phase"
    ),
    actualDmg: actual,
  };
}

function discardRandomFromHand(
  player: PlayerState,
  count: number,
  catalog: CardCatalogIndex,
  log: GameLogEntry[],
  sourceLabel: string
): { player: PlayerState; log: GameLogEntry[] } {
  let hand = [...player.hand];
  let discard = [...player.discard];
  const names: string[] = [];
  for (let i = 0; i < count && hand.length > 0; i++) {
    const idx = Math.floor(Math.random() * hand.length);
    const [removed] = hand.splice(idx, 1);
    discard = [{ ...removed, exhausted: false }, ...discard];
    names.push(catalog.byCode.get(removed.code)?.name ?? removed.code);
  }
  if (names.length === 0) return { player, log };
  return {
    player: { ...player, hand, discard },
    log: pushLog(
      log,
      sourceLabel,
      `${player.name} descarta a l'atzar: ${names.join(", ")}.`,
      "phase"
    ),
  };
}

function millPlayerDeck(
  player: PlayerState,
  count: number,
  log: GameLogEntry[],
  sourceLabel: string
): { player: PlayerState; log: GameLogEntry[] } {
  if (count <= 0 || player.deck.length === 0) return { player, log };
  const taken = player.deck.slice(0, count);
  const rest = player.deck.slice(count);
  return {
    player: {
      ...player,
      deck: rest,
      discard: [...taken.reverse(), ...player.discard],
    },
    log: pushLog(
      log,
      sourceLabel,
      `${player.name} descarta ${taken.length} carta(es) del seu maço.`,
      "phase"
    ),
  };
}

// ============================================================================
// PILLAR B1: SIGNATURE VILLAIN & MAIN SCHEME MECHANICS
// ============================================================================

export function getVillainStageCode(villain: VillainState | null): string {
  if (!villain) return "";
  return villain.villainStages[villain.currentStageIndex] ?? "";
}

/**
 * Computes extra facedown boost cards dealt when the villain activates:
 * - Klaw (01113/01114/01115): +1 boost card on attack
 * - Hysteria attachment (02020): +1 boost card on attack or scheme
 * - Master Strategist attachment (04134): +1 boost card per side scheme in play
 */
export function getVillainExtraBoostCount(
  state: GameState,
  kind: "attack" | "scheme"
): { extraCount: number; notes: string[]; consumesMasterStrategistUid?: string } {
  const villain = state.villain;
  if (!villain) return { extraCount: 0, notes: [] };
  const vCode = getVillainStageCode(villain);
  let extraCount = 0;
  const notes: string[] = [];
  let consumesMasterStrategistUid: string | undefined;

  if (kind === "attack" && (vCode === "01113" || vCode === "01114" || vCode === "01115")) {
    extraCount += 1;
    notes.push("Klaw: +1 impuls");
  }

  for (const att of villain.attachments) {
    if (att.code === "02020") {
      extraCount += 1;
      notes.push("Histeria: +1 impuls");
    }
    if (att.code === "04134") {
      const n = villain.sideSchemes.length;
      if (n > 0) {
        extraCount += n;
        notes.push(`Estratega maestro: +${n} impuls`);
      }
      consumesMasterStrategistUid = att.uid;
    }
  }

  return { extraCount, notes, consumesMasterStrategistUid };
}

/**
 * Dynamic ATK bonus from Villain's own printed ability:
 * - Red Skull (04125/04126/04127): +1 ATK for each side scheme in play
 * - Ultron Stage II (01135): +1 ATK for each Drone minion engaged with target player
 */
export function getVillainDynamicAttackBonus(
  state: GameState,
  targetPlayerId: string,
  catalog: CardCatalogIndex
): { bonus: number; note?: string } {
  const villain = state.villain;
  if (!villain) return { bonus: 0 };
  const vCode = getVillainStageCode(villain);

  if (vCode === "04125" || vCode === "04126" || vCode === "04127") {
    const n = villain.sideSchemes.length;
    if (n > 0) return { bonus: n, note: `+${n} per plans secundaris` };
  }

  if (vCode === "01135") {
    const p = state.players.find((pl) => pl.id === targetPlayerId);
    const drones = p ? p.engagedMinions.filter((m) => isDroneMinion(m, catalog)).length : 0;
    if (drones > 0) return { bonus: drones, note: `+${drones} per Drons enfrontats` };
  }

  return { bonus: 0 };
}

/**
 * Crossbones (04058/04059/04060): While Crossbones has a [[Weapon]] attachment, attacks gain Piercing.
 */
export function hasVillainConditionalPiercing(
  villain: VillainState,
  catalog: CardCatalogIndex
): boolean {
  const vCode = getVillainStageCode(villain);
  if (vCode === "04058" || vCode === "04059" || vCode === "04060") {
    return villain.attachments.some((a) => {
      const info = catalog.byCode.get(a.code);
      return /\bweapon\b/i.test(`${info?.real_traits ?? ""} ${info?.traits ?? ""}`);
    });
  }
  return false;
}

/**
 * Pre-activation forced triggers when villain starts an activation:
 * - Ultron Stage II (01135): puts top card of target player's deck into play as a Drone minion!
 * - Master Strategist (04134): discards itself after granting extra boost cards!
 */
export function applyVillainPreActivationTriggers(
  state: GameState,
  targetPlayerId: string,
  kind: "attack" | "scheme",
  consumesMasterStrategistUid?: string
): GameState {
  if (!state.villain) return state;
  let next = state;
  const vCode = getVillainStageCode(next.villain);

  if (kind === "attack" && vCode === "01135") {
    const p = next.players.find((pl) => pl.id === targetPlayerId);
    if (p) {
      const res = putTopDeckAsDrone(p, next.log);
      if (res.added) {
        next = {
          ...next,
          players: next.players.map((pl) => (pl.id === targetPlayerId ? res.player : pl)),
          log: res.log,
        };
      }
    }
  }

  if (consumesMasterStrategistUid && next.villain) {
    const ms = next.villain.attachments.find((a) => a.uid === consumesMasterStrategistUid);
    if (ms) {
      next = {
        ...next,
        villain: {
          ...next.villain,
          attachments: next.villain.attachments.filter((a) => a.uid !== ms.uid),
          encounterDiscard: [{ ...ms, faceDown: false }, ...next.villain.encounterDiscard],
        },
        log: pushLog(
          next.log,
          next.villain.setName,
          `descarta "Estratega maestro" després d'afegir les cartes d'impuls.`,
          "phase"
        ),
      };
    }
  }

  return next;
}

/**
 * Intercepts damage dealt to the Villain:
 * - Ultron Stage III (01136): Cannot take damage while a [[Drone]] minion is in play.
 * - Photographic Reflexes (04104): When attacked, prevent all damage, reflect to attacker, discard!
 * - Crossbones' Armor (04065): Place damage here instead; if >= 5, discard Crossbones' Armor!
 */
export function interceptVillainDamageWithAttachments(
  state: GameState,
  amount: number,
  attackerPlayerId: string | undefined,
  attackerLabel: string,
  isAttack: boolean,
  catalog: CardCatalogIndex
): { intercepted: boolean; state: GameState } {
  if (!state.villain || amount <= 0) return { intercepted: false, state };
  const vCode = getVillainStageCode(state.villain);

  // Ultron Stage III: immune while any Drone minion is in play
  if (vCode === "01136") {
    const anyDrone = state.players.some((p) =>
      p.engagedMinions.some((m) => isDroneMinion(m, catalog))
    );
    if (anyDrone) {
      return {
        intercepted: true,
        state: {
          ...state,
          log: pushLog(
            state.log,
            state.villain.setName,
            `🛡️ Ultron III no pot rebre dany mentre hi hagi un sequaç Dron en joc!`,
            "phase"
          ),
        },
      };
    }
  }

  // Photographic Reflexes (04104): only on player Attack!
  const photoRef = isAttack
    ? state.villain.attachments.find((a) => a.code === "04104")
    : undefined;
  if (photoRef) {
    let nextPlayers = state.players;
    let nextLog = pushLog(
      state.log,
      state.villain.setName,
      `🪞 Reflejos fotográficos: evita ${amount} de dany a ${state.villain.setName}, ho reflecteix a ${attackerLabel} i es descarta!`,
      "phase"
    );
    if (attackerPlayerId) {
      const attP = state.players.find((p) => p.id === attackerPlayerId);
      if (attP) {
        const res = applyDamageToPlayerSimple(attP, amount, nextLog, "Reflejos fotográficos");
        nextLog = res.log;
        nextPlayers = state.players.map((p) => (p.id === attP.id ? res.player : p));
      }
    }
    return {
      intercepted: true,
      state: {
        ...state,
        players: nextPlayers,
        villain: {
          ...state.villain,
          attachments: state.villain.attachments.filter((a) => a.uid !== photoRef.uid),
          encounterDiscard: [{ ...photoRef, faceDown: false }, ...state.villain.encounterDiscard],
        },
        log: nextLog,
      },
    };
  }

  // Crossbones' Armor (04065): absorbs all damage onto counters; if >= 5, discards!
  const cbArmor = state.villain.attachments.find((a) => a.code === "04065");
  if (cbArmor) {
    const nextDmg = cbArmor.counters + amount;
    const broken = nextDmg >= 5;
    return {
      intercepted: true,
      state: {
        ...state,
        villain: {
          ...state.villain,
          attachments: broken
            ? state.villain.attachments.filter((a) => a.uid !== cbArmor.uid)
            : state.villain.attachments.map((a) =>
                a.uid === cbArmor.uid ? { ...a, counters: nextDmg } : a
              ),
          encounterDiscard: broken
            ? [{ ...cbArmor, counters: 0, faceDown: false }, ...state.villain.encounterDiscard]
            : state.villain.encounterDiscard,
        },
        log: pushLog(
          state.log,
          state.villain.setName,
          broken
            ? `🛡️ Armadura de Calavera absorbeix ${amount} de dany (${nextDmg}/5) i es DESTRUEIX (descartada)!`
            : `🛡️ Armadura de Calavera absorbeix ${amount} de dany en lloc del vilà (${nextDmg}/5).`,
          "phase"
        ),
      },
    };
  }

  return { intercepted: false, state };
}

/**
 * Post-activation triggers after RESOLVE_ACTIVATION finishes (attack OR scheme):
 * - Pending boost/treachery postActivationEffects (Stampede stun, Sonic Boom exhaust, Klaw's Vengeance +1 threat,
 *   Sabretooth Strikes +2 threat on ally defeat, Rage of Ultron mill, Electric Whip discard upgrade, Kree Manipulator +1 threat)
 * - Ultron Stage I (01134): choice modal (+1 threat OR Drone minion)
 * - Green Goblin Mutagen Formula (02014/02015 -> +1 threat, 02016 -> +2 threat on damage)
 * - Sabretooth (32060/32061/32062): discard top encounter & heal boost icons
 */
export function applyVillainPostActivationTriggers(
  state: GameState,
  act: VillainActivationState,
  hitPlayerId: string,
  actualDmg: number,
  threatAdded: number,
  allyDefeated: boolean,
  catalog: CardCatalogIndex
): { state: GameState; triggerSurgeForPlayerId?: string } {
  if (!state.villain) return { state };
  let next = state;
  let triggerSurgeForPlayerId: string | undefined;
  const vCode = getVillainStageCode(next.villain);
  const villainName = state.villain.setName;
  const pae = act.postActivationEffects;

  // 1. Post-activation effects queued by treacheries or ★ Boost cards
  if (pae) {
    if (act.kind === "attack" && actualDmg > 0) {
      if (pae.stunOnDamage) {
        next = {
          ...next,
          players: next.players.map((p) =>
            p.id === hitPlayerId ? { ...p, status: { ...p.status, stunned: true } } : p
          ),
          log: pushLog(next.log, villainName, `⚡ Dany rebut: el defensor queda ATORDIT!`, "phase"),
        };
      }
      if (pae.exhaustHeroOnDamage) {
        next = {
          ...next,
          players: next.players.map((p) =>
            p.id === hitPlayerId ? { ...p, identityExhausted: true } : p
          ),
          log: pushLog(next.log, villainName, `💤 Dany rebut: l'heroi queda esgotat!`, "phase"),
        };
      }
      if (pae.threatOnDamage && pae.threatOnDamage > 0 && next.villain) {
        const nt = next.villain.mainSchemeThreat + pae.threatOnDamage;
        next = {
          ...next,
          villain: { ...next.villain, mainSchemeThreat: nt },
          log: pushLog(
            next.log,
            next.villain.setName,
            `📋 Dany rebut: +${pae.threatOnDamage} amenaça al Pla Principal (${nt}/${next.villain.mainSchemeThreshold})!`,
            "phase"
          ),
        };
      }
      if (pae.millDeckPerDamage) {
        const hp = next.players.find((p) => p.id === hitPlayerId);
        if (hp) {
          const m = millPlayerDeck(hp, actualDmg, next.log, "Ira de Ultrón");
          next = {
            ...next,
            players: next.players.map((p) => (p.id === hp.id ? m.player : p)),
            log: m.log,
          };
        }
      }
    }

    if (act.kind === "scheme" && threatAdded > 0 && pae.millDeckPerThreat) {
      const tp = next.players.find((p) => p.id === act.targetPlayerId);
      if (tp) {
        const m = millPlayerDeck(tp, threatAdded, next.log, "Ira de Ultrón");
        next = {
          ...next,
          players: next.players.map((p) => (p.id === tp.id ? m.player : p)),
          log: m.log,
        };
      }
    }

    if (act.kind === "attack" && allyDefeated && pae.threatOnAllyDefeat && next.villain) {
      const nt = next.villain.mainSchemeThreat + pae.threatOnAllyDefeat;
      next = {
        ...next,
        villain: { ...next.villain, mainSchemeThreat: nt },
        log: pushLog(
          next.log,
          next.villain.setName,
          `📋 Aliat derrotat: +${pae.threatOnAllyDefeat} amenaça al Pla Principal (${nt}/${next.villain.mainSchemeThreshold})!`,
          "phase"
        ),
      };
    }

    if (act.kind === "attack" && act.defenseMode === "undefended") {
      if (pae.threatIfUndefended && next.villain) {
        const nt = next.villain.mainSchemeThreat + pae.threatIfUndefended;
        next = {
          ...next,
          villain: { ...next.villain, mainSchemeThreat: nt },
          log: pushLog(
            next.log,
            next.villain.setName,
            `📋 Atac sense defensa (Impuls): +${pae.threatIfUndefended} amenaça al Pla Principal (${nt}/${next.villain.mainSchemeThreshold})!`,
            "phase"
          ),
        };
      }
      if (pae.discardUpgradeIfUndefended) {
        const tp = next.players.find((p) => p.id === act.targetPlayerId);
        const upgrades = tp
          ? tp.playArea.filter((c) => catalog.byCode.get(c.code)?.type_code === "upgrade")
          : [];
        if (tp && upgrades.length === 1) {
          const u = upgrades[0];
          const uName = catalog.byCode.get(u.code)?.name ?? u.code;
          next = {
            ...next,
            players: next.players.map((p) =>
              p.id === tp.id
                ? {
                    ...p,
                    playArea: p.playArea.filter((c) => c.uid !== u.uid),
                    discard: [{ ...u, exhausted: false }, ...p.discard],
                  }
                : p
            ),
            log: pushLog(
              next.log,
              tp.name,
              `💥 Atac sense defensa (Impuls): descarta la millora "${uName}"!`,
              "phase"
            ),
          };
        } else if (tp && upgrades.length > 1) {
          next = enqueueModal(next, {
            id: uid("vmod"),
            playerId: tp.id,
            cardCode: vCode,
            cardName: "Atac sense defensa (Impuls)",
            title: "💥 Descarta 1 millora que controlis",
            subtitle: "L'atac sense defensa activa l'efecte d'impuls: tria quina millora descartar.",
            mode: "select_play_card",
            sourceZone: "playArea",
            cardUids: upgrades.map((c) => c.uid),
            minSelect: 1,
            maxSelect: 1,
            destination: "discard",
            effectKey: "villain_caught_off_guard_discard",
          });
        }
      }
    }

    if (pae.surgeIfAtLeast3) {
      const value = act.kind === "attack" ? actualDmg : threatAdded;
      if (value >= 3) {
        triggerSurgeForPlayerId = act.targetPlayerId;
        next = {
          ...next,
          log: pushLog(
            next.log,
            "Exceso de confianza",
            `🌊 ≥3 ${act.kind === "attack" ? "dany" : "amenaça"} aplicat → guanya ONADA!`,
            "phase"
          ),
        };
      }
    }
  }

  // 2. Ultron Stage I (01134): after Ultron attacks you -> choose +1 threat OR Drone minion
  if (act.kind === "attack" && vCode === "01134") {
    const tp = next.players.find((p) => p.id === act.targetPlayerId);
    if (tp) {
      next = enqueueModal(next, {
        id: uid("vmod"),
        playerId: tp.id,
        cardCode: "01134",
        cardName: "Ultrón I",
        title: "🤖 Resposta obligada: Ultrón I",
        subtitle: "Després que Ultrón t'ataqui, tria una de les dues opcions:",
        mode: "choose_option",
        effectKey: "villain_ultron_attack_choice",
        options: [
          {
            id: "threat",
            label: "📋 +1 amenaça al Pla Principal",
            description: "Col·loca 1 fitxa d'amenaça al Pla Principal.",
          },
          {
            id: "drone",
            label: "🤖 Posar 1 Dron d'Ultrón en joc",
            description: "Posa la 1a carta del teu maço cap per avall com a sequaç Dron (1/1/1 PV).",
          },
        ],
      });
    }
  }

  // 3. Green Goblin Mutagen Formula (02014/02015 -> +1 threat, 02016 -> +2 threat if damaged)
  if (
    act.kind === "attack" &&
    actualDmg > 0 &&
    (vCode === "02014" || vCode === "02015" || vCode === "02016") &&
    next.villain
  ) {
    const addT = vCode === "02016" ? 2 : 1;
    const nt = next.villain.mainSchemeThreat + addT;
    next = {
      ...next,
      villain: { ...next.villain, mainSchemeThreat: nt },
      log: pushLog(
        next.log,
        next.villain.setName,
        `🎃 Fórmula Mutágena: t'ha fet dany → +${addT} amenaça al Pla Principal (${nt}/${next.villain.mainSchemeThreshold})!`,
        "phase"
      ),
    };
  }

  // 4. Sabretooth (32060/32061/32062): after activating, discard top encounter & heal boost icons
  if ((vCode === "32060" || vCode === "32061" || vCode === "32062") && next.villain) {
    const drawn = drawTopEncounter(next.villain, next.log);
    if (drawn.card) {
      const cInfo = catalog.byCode.get(drawn.card.code);
      const icons = cInfo?.boost ?? 0;
      const nextHp = Math.min(drawn.villain.maxHp, drawn.villain.hp + icons);
      const healed = nextHp - drawn.villain.hp;
      next = {
        ...next,
        villain: {
          ...drawn.villain,
          hp: nextHp,
          encounterDiscard: [{ ...drawn.card, faceDown: false }, ...drawn.villain.encounterDiscard],
        },
        log: pushLog(
          drawn.log,
          drawn.villain.setName,
          `🐾 Factor curatiu (Dientes de Sable): descarta "${cInfo?.name ?? drawn.card.code}" (${icons} ★) → cura ${healed} PV (${nextHp}/${drawn.villain.maxHp} PV).`,
          "phase"
        ),
      };
    }
  }

  return { state: next, triggerSurgeForPlayerId };
}

/**
 * Taskmaster (04093/04094/04095): Forced Response after a player flips to Hero form:
 * discard top card of encounter deck and take damage equal to its boost icons!
 */
export function applyVillainFlipToHeroTrigger(
  state: GameState,
  playerId: string,
  catalog: CardCatalogIndex
): GameState {
  if (!state.villain) return state;
  const vCode = getVillainStageCode(state.villain);
  if (vCode !== "04093" && vCode !== "04094" && vCode !== "04095") return state;

  const p = state.players.find((pl) => pl.id === playerId);
  if (!p || p.isAlterEgo) return state;

  const drawn = drawTopEncounter(state.villain, state.log);
  if (!drawn.card) return state;
  const cInfo = catalog.byCode.get(drawn.card.code);
  const icons = cInfo?.boost ?? 0;

  let nextPlayers = state.players;
  let nextLog = pushLog(
    drawn.log,
    drawn.villain.setName,
    `⚔️ Supervisor (canvi a Heroi de ${p.name}): descarta "${cInfo?.name ?? drawn.card.code}" (${icons} ★)!`,
    "phase"
  );

  if (icons > 0) {
    const dmgRes = applyDamageToPlayerSimple(p, icons, nextLog, "Supervisor");
    nextPlayers = state.players.map((pl) => (pl.id === p.id ? dmgRes.player : pl));
    nextLog = dmgRes.log;
  }

  return {
    ...state,
    players: nextPlayers,
    villain: {
      ...drawn.villain,
      encounterDiscard: [{ ...drawn.card, faceDown: false }, ...drawn.villain.encounterDiscard],
    },
    log: nextLog,
  };
}

/**
 * Main Scheme Step 1 Forced Responses (after placing escalation threat):
 * - Taskmaster (04096): each player in Hero form chooses +1 threat OR 1 damage
 * - Zola (04112): +1 test counter; at 3+, discard until minion → put into play engaged with First Player & remove 3
 * - Red Skull (04128): reveal next side scheme from encounter deck & put into play!
 */
export function applyMainSchemeStep1Triggers(
  state: GameState,
  catalog: CardCatalogIndex
): GameState {
  if (!state.villain) return state;
  const msCode = state.villain.mainSchemeStages[state.villain.currentMainSchemeIndex] ?? "";
  let next = state;

  // Taskmaster 04096: Hunting Down Heroes
  if (msCode === "04096") {
    for (const p of next.players) {
      if (!p.isAlterEgo) {
        next = enqueueModal(next, {
          id: uid("vmod"),
          playerId: p.id,
          cardCode: "04096",
          cardName: "A la caza de héroes",
          title: "🎯 Pas 1: A la caza de héroes",
          subtitle: `${p.name} està en forma d'Heroi. Tria obligatòriament:`,
          mode: "choose_option",
          effectKey: "villain_taskmaster_step1_choice",
          options: [
            { id: "threat", label: "📋 +1 amenaça al Pla Principal" },
            { id: "damage", label: "💥 Rebre 1 punt de dany" },
          ],
        });
      }
    }
  }

  // Zola 04112: The Island of Dr. Zola
  if (msCode === "04112" && next.villain) {
    next = addZolaTestCounter(next, 1, catalog);
  }

  // Red Skull 04128: The Rise of the Red Skull (reveal next side scheme from encounter deck!)
  if (msCode === "04128" && next.villain) {
    const idx = next.villain.encounterDeck.findIndex(
      (c) => catalog.byCode.get(c.code)?.type_code === "side_scheme"
    );
    if (idx >= 0) {
      const ss = next.villain.encounterDeck[idx];
      const info = catalog.byCode.get(ss.code);
      const numP = Math.max(1, next.players.length);
      const baseT = info?.base_threat
        ? info.base_threat_fixed
          ? info.base_threat
          : info.base_threat * numP
        : 2 * numP;
      const newDeck = [...next.villain.encounterDeck];
      newDeck.splice(idx, 1);
      next = {
        ...next,
        villain: {
          ...next.villain,
          encounterDeck: newDeck,
          sideSchemes: [...next.villain.sideSchemes, { ...ss, faceDown: false, threat: baseT }],
        },
        log: pushLog(
          next.log,
          "La ascensión de Cráneo Rojo",
          `📋 Pas 1: revela automàticament el pla secundari "${info?.name ?? ss.code}" (${baseT} amenaça)!`,
          "phase"
        ),
      };
    }
  }

  return next;
}

export function addZolaTestCounter(
  state: GameState,
  amount: number,
  catalog: CardCatalogIndex
): GameState {
  if (!state.villain) return state;
  let counters = (state.villain.mainSchemeCounters ?? 0) + amount;
  let villain: VillainState = { ...state.villain, mainSchemeCounters: counters };
  let log = pushLog(
    state.log,
    "La isla del Dr. Zola",
    `🧪 +${amount} comptador de Prova al Pla Principal (${counters}/3).`,
    "phase"
  );
  let players = state.players;

  if (counters >= 3) {
    counters -= 3;
    villain = { ...villain, mainSchemeCounters: counters };
    let foundMinion: CardInstance | null = null;
    const discarded: CardInstance[] = [];
    const maxTries = villain.encounterDeck.length + villain.encounterDiscard.length + 1;
    for (let i = 0; i < maxTries; i++) {
      const drawn = drawTopEncounter(villain, log);
      villain = drawn.villain;
      log = drawn.log;
      if (!drawn.card) break;
      const info = catalog.byCode.get(drawn.card.code);
      if (info?.type_code === "minion") {
        foundMinion = {
          ...drawn.card,
          faceDown: false,
          damage: 0,
          exhausted: false,
          status: { ...emptyStatus(), tough: hasToughnessKeyword(info) },
        };
        break;
      } else {
        discarded.push({ ...drawn.card, faceDown: false });
      }
    }
    villain = {
      ...villain,
      encounterDiscard: [...discarded.reverse(), ...villain.encounterDiscard],
    };
    if (foundMinion && players.length > 0) {
      const firstIdx = state.firstPlayerIndex % players.length;
      const firstP = players[firstIdx];
      const mName = catalog.byCode.get(foundMinion.code)?.name ?? foundMinion.code;
      players = players.map((p, i) =>
        i === firstIdx ? { ...p, engagedMinions: [...p.engagedMinions, foundMinion!] } : p
      );
      log = pushLog(
        log,
        "La isla del Dr. Zola",
        `🧪 3 comptadors de Prova! Descarta ${discarded.length} carta(es) i posa el sequaç "${mName}" enfrontat a ${firstP.name}!`,
        "phase"
      );
    }
  }

  return { ...state, villain, players, log };
}

// ============================================================================
// PILLAR B2: REMOVE VILLAIN ATTACHMENT ACTION
// ============================================================================

function poolCanPayResources(
  pool: ResourcePool,
  req: { energy: number; physical: number; mental: number; wild: number; any: number }
): boolean {
  let wilds = pool.wild;
  const needE = Math.max(0, req.energy - pool.energy);
  const needP = Math.max(0, req.physical - pool.physical);
  const needM = Math.max(0, req.mental - pool.mental);
  if (needE + needP + needM + req.wild > wilds) return false;
  wilds -= needE + needP + needM + req.wild;
  const leftover =
    Math.max(0, pool.energy - req.energy) +
    Math.max(0, pool.physical - req.physical) +
    Math.max(0, pool.mental - req.mental) +
    wilds;
  return leftover >= req.any;
}

function cardsCanPayResources(
  cards: (CardData | undefined)[],
  pool: ResourcePool,
  req: { energy: number; physical: number; mental: number; wild: number; any: number }
): boolean {
  const sum: ResourcePool = { ...pool };
  for (const c of cards) {
    const r = getCardResources(c);
    sum.energy += r.energy;
    sum.physical += r.physical;
    sum.mental += r.mental;
    sum.wild += r.wild;
  }
  return poolCanPayResources(sum, req);
}

function finalizeRemoveVillainAttachment(
  state: GameState,
  playerId: string,
  attUid: string,
  paymentCardUids: string[],
  catalog: CardCatalogIndex
): GameState {
  if (!state.villain) return state;
  const player = state.players.find((p) => p.id === playerId);
  const att = state.villain.attachments.find((a) => a.uid === attUid);
  if (!player || !att) return state;
  const info = catalog.byCode.get(att.code);
  const meta = getVillainAttachmentRemovalCost(info);
  if (!meta) return state;

  let nextPlayer: PlayerState = { ...player };
  let nextLog = state.log;
  let nextVillain: VillainState = { ...state.villain };

  // Exhaust identity if required
  if (meta.requiresExhaust) {
    nextPlayer = { ...nextPlayer, identityExhausted: true };
  }

  // Pay resources (discard chosen hand cards + clear spent pool)
  if (meta.totalResources > 0) {
    const paySet = new Set(paymentCardUids);
    const paidCards = nextPlayer.hand.filter((c) => paySet.has(c.uid));
    nextPlayer = {
      ...nextPlayer,
      hand: nextPlayer.hand.filter((c) => !paySet.has(c.uid)),
      discard: [...paidCards.map((c) => ({ ...c, exhausted: false })), ...nextPlayer.discard],
      resourcePool: emptyPool(),
    };
  }

  // Random hand discard if required
  if (meta.discardRandomHand > 0) {
    const r = discardRandomFromHand(
      nextPlayer,
      meta.discardRandomHand,
      catalog,
      nextLog,
      info?.name ?? att.code
    );
    nextPlayer = r.player;
    nextLog = r.log;
  }

  // Self damage if required
  if (meta.selfDamage > 0) {
    const d = applyDamageToPlayerSimple(nextPlayer, meta.selfDamage, nextLog, info?.name ?? att.code);
    nextPlayer = d.player;
    nextLog = d.log;
  }

  // Place threat if required
  if (meta.placeThreat > 0) {
    nextVillain = {
      ...nextVillain,
      mainSchemeThreat: nextVillain.mainSchemeThreat + meta.placeThreat,
    };
  }

  // Remove attachment to discard or shuffle into encounter deck
  const cleanedAtt: CardInstance = {
    ...att,
    faceDown: meta.destination === "shuffle_encounter",
    counters: 0,
    damage: 0,
    exhausted: false,
    status: emptyStatus(),
  };
  nextVillain = {
    ...nextVillain,
    attachments: nextVillain.attachments.filter((a) => a.uid !== att.uid),
    encounterDiscard:
      meta.destination === "discard"
        ? [cleanedAtt, ...nextVillain.encounterDiscard]
        : nextVillain.encounterDiscard,
    encounterDeck:
      meta.destination === "shuffle_encounter"
        ? shuffle([...nextVillain.encounterDeck, cleanedAtt])
        : nextVillain.encounterDeck,
  };

  const destLabel =
    meta.destination === "shuffle_encounter"
      ? "barrejat al maço d'encontres"
      : "descartat";

  nextLog = pushLog(
    nextLog,
    nextPlayer.name,
    `🗑️ Retira l'accessori del vilà "${info?.name ?? att.code}" (${destLabel})!`,
    "action"
  );

  return {
    ...state,
    players: state.players.map((p) => (p.id === nextPlayer.id ? nextPlayer : p)),
    villain: nextVillain,
    log: nextLog,
  };
}

export function triggerRemoveVillainAttachment(
  state: GameState,
  playerId: string,
  attUid: string,
  catalog: CardCatalogIndex
): GameState {
  if (!state.villain) return state;
  const player = state.players.find((p) => p.id === playerId);
  const att = state.villain.attachments.find((a) => a.uid === attUid);
  if (!player || !att) return state;
  const info = catalog.byCode.get(att.code);
  const meta = getVillainAttachmentRemovalCost(info);
  if (!meta) return state;

  if (meta.formOnly === "hero" && player.isAlterEgo) {
    return {
      ...state,
      log: pushLog(
        state.log,
        player.name,
        `⚠️ "${info?.name}" requereix estar en forma d'Heroi per retirar-lo!`,
        "system"
      ),
    };
  }
  if (meta.formOnly === "alter_ego" && !player.isAlterEgo) {
    return {
      ...state,
      log: pushLog(
        state.log,
        player.name,
        `⚠️ "${info?.name}" requereix estar en forma d'Alter-Ego per retirar-lo!`,
        "system"
      ),
    };
  }
  if (meta.requiresExhaust && player.identityExhausted) {
    return {
      ...state,
      log: pushLog(
        state.log,
        player.name,
        `⚠️ Has de tenir la identitat preparada per retirar "${info?.name}"!`,
        "system"
      ),
    };
  }

  // If no resource cost OR pool already covers it -> execute immediately!
  if (meta.totalResources === 0 || poolCanPayResources(player.resourcePool, meta.resources)) {
    return finalizeRemoveVillainAttachment(state, playerId, attUid, [], catalog);
  }

  // Otherwise check if hand + pool has enough resources and open hand picker!
  const allHandInfo = player.hand.map((c) => catalog.byCode.get(c.code));
  if (!cardsCanPayResources(allHandInfo, player.resourcePool, meta.resources)) {
    return {
      ...state,
      log: pushLog(
        state.log,
        player.name,
        `⚠️ No tens prou recursos (${meta.label}) a la mà/reserva per retirar "${info?.name}".`,
        "system"
      ),
    };
  }

  return enqueueModal(state, {
    id: uid("vmod"),
    playerId: player.id,
    cardCode: att.code,
    cardName: info?.name ?? att.code,
    title: `🗑️ Retirar «${info?.name ?? att.code}»`,
    subtitle: `Descarta cartes de la mà per pagar ${meta.label} i eliminar l'accessori del vilà.`,
    mode: "discard_hand_for_effect",
    sourceZone: "hand",
    cardUids: player.hand.map((c) => c.uid),
    minSelect: 1,
    maxSelect: Math.min(player.hand.length, Math.max(meta.totalResources, 4)),
    destination: "discard",
    effectKey: `villain_remove_attachment_pay:${att.uid}`,
  });
}

// ============================================================================
// PILLAR B3: ★ BOOST EFFECT EXECUTION
// ============================================================================

export function applyBoostCardStarEffect(
  state: GameState,
  boostCardUid: string,
  catalog: CardCatalogIndex
): GameState {
  if (!state.villain || !state.pendingActivation) return state;
  const act = state.pendingActivation;
  // Don't apply twice for the same boost card
  if (act.boostEffectLogs?.[boostCardUid]) return state;

  const bc = state.villain.boostCards.find((b) => b.uid === boostCardUid);
  if (!bc) return state;
  const info = catalog.byCode.get(bc.code);
  const eff = getCardBoostEffect(info);
  if (!eff) return state;

  const targetPlayer = state.players.find((p) => p.id === act.targetPlayerId);
  if (!targetPlayer) return state;

  let next = state;
  const bName = info?.name ?? bc.code;
  const logs = { ...(act.boostEffectLogs ?? {}) };
  let putInPlayUids = [...(act.boostPutInPlayUids ?? [])];
  let shuffledUids = [...(act.boostShuffledUids ?? [])];
  let boostCardUids = [...act.boostCardUids];
  let extraModifier = act.extraModifier;
  let pae = { ...(act.postActivationEffects ?? {}) };
  let summary = eff.summary;

  switch (eff.kind) {
    case "put_minion_in_play": {
      const minionInst: CardInstance = {
        ...bc,
        faceDown: false,
        exhausted: false,
        damage: 0,
        status: { ...emptyStatus(), tough: hasToughnessKeyword(info) },
      };
      putInPlayUids.push(bc.uid);
      next = {
        ...next,
        players: next.players.map((p) =>
          p.id === targetPlayer.id
            ? { ...p, engagedMinions: [...p.engagedMinions, minionInst] }
            : p
        ),
        log: pushLog(
          next.log,
          `★ Impuls (${bName})`,
          `entra en joc com a sequaç enfrontat a ${targetPlayer.name}!`,
          "phase"
        ),
      };
      break;
    }

    case "put_side_scheme_in_play": {
      const numP = Math.max(1, next.players.length);
      const baseT = info?.base_threat
        ? info.base_threat_fixed
          ? info.base_threat
          : info.base_threat * numP
        : 2 * numP;
      const ssInst: CardInstance = { ...bc, faceDown: false, threat: baseT };
      putInPlayUids.push(bc.uid);
      next = {
        ...next,
        villain: {
          ...next.villain!,
          sideSchemes: [...next.villain!.sideSchemes, ssInst],
        },
        log: pushLog(
          next.log,
          `★ Impuls (${bName})`,
          `posa el pla secundari "${bName}" en joc (${baseT} amenaça)!`,
          "phase"
        ),
      };
      break;
    }

    case "attach_to_villain": {
      const attInst: CardInstance = { ...bc, faceDown: false, counters: 0 };
      putInPlayUids.push(bc.uid);
      next = {
        ...next,
        villain: {
          ...next.villain!,
          attachments: [...next.villain!.attachments, attInst],
        },
        log: pushLog(
          next.log,
          `★ Impuls (${bName})`,
          `s'adjunta al vilà "${next.villain!.setName}"!`,
          "phase"
        ),
      };
      break;
    }

    case "put_drone_in_play": {
      const res = putTopDeckAsDrone(targetPlayer, next.log);
      if (res.added) {
        next = {
          ...next,
          players: next.players.map((p) => (p.id === targetPlayer.id ? res.player : p)),
          log: res.log,
        };
      }
      break;
    }

    case "give_villain_tough": {
      if (!next.villain!.status.tough) {
        next = {
          ...next,
          villain: { ...next.villain!, status: { ...next.villain!.status, tough: true } },
          log: pushLog(
            next.log,
            `★ Impuls (${bName})`,
            `dona una carta d'estat DUR a ${next.villain!.setName}!`,
            "phase"
          ),
        };
      } else if (eff.fallbackHeal) {
        const nhp = Math.min(next.villain!.maxHp, next.villain!.hp + eff.fallbackHeal);
        next = {
          ...next,
          villain: { ...next.villain!, hp: nhp },
          log: pushLog(
            next.log,
            `★ Impuls (${bName})`,
            `${next.villain!.setName} ja tenia DUR → cura ${eff.fallbackHeal} PV (${nhp}/${next.villain!.maxHp})!`,
            "phase"
          ),
        };
        summary = `💚 Ja tenia DUR → cura ${eff.fallbackHeal} PV`;
      }
      break;
    }

    case "extra_boost_card": {
      let v = next.villain!;
      let l = next.log;
      for (let i = 0; i < eff.count; i++) {
        const d = drawTopEncounter(v, l);
        v = d.villain;
        l = d.log;
        if (d.card) {
          const inst: CardInstance = { ...d.card, faceDown: true };
          v = { ...v, boostCards: [...v.boostCards, inst] };
          boostCardUids.push(inst.uid);
        }
      }
      next = {
        ...next,
        villain: v,
        log: pushLog(l, `★ Impuls (${bName})`, `reparteix +${eff.count} carta d'Impuls addicional!`, "phase"),
      };
      break;
    }

    case "extra_boost_icons": {
      let bonus = 0;
      if (eff.condition === "always") bonus = eff.amount;
      else if (eff.condition === "attacking" && act.kind === "attack") bonus = eff.amount;
      else if (eff.condition === "goblin_engaged") {
        const hasGoblin = targetPlayer.engagedMinions.some((m) =>
          /\bgoblin\b/i.test(catalog.byCode.get(m.code)?.real_traits ?? "")
        );
        if (hasGoblin) bonus = eff.amount;
      } else if (eff.condition === "per_upgrade") {
        bonus = targetPlayer.playArea.filter(
          (c) => catalog.byCode.get(c.code)?.type_code === "upgrade"
        ).length;
      }
      if (bonus > 0) {
        extraModifier += bonus;
        summary = `★ +${bonus} impuls extra aplicat!`;
        next = {
          ...next,
          log: pushLog(next.log, `★ Impuls (${bName})`, `afegeix +${bonus} a l'activació!`, "phase"),
        };
      } else {
        summary = "★ Condició no complerta (+0)";
      }
      break;
    }

    case "stun_player": {
      if (eff.ifDealsDamage) {
        pae.stunOnDamage = true;
      } else {
        next = {
          ...next,
          players: next.players.map((p) =>
            p.id === targetPlayer.id ? { ...p, status: { ...p.status, stunned: true } } : p
          ),
          log: pushLog(next.log, `★ Impuls (${bName})`, `${targetPlayer.name} queda ATORDIT!`, "phase"),
        };
      }
      break;
    }

    case "confuse_player": {
      next = {
        ...next,
        players: next.players.map((p) =>
          p.id === targetPlayer.id ? { ...p, status: { ...p.status, confused: true } } : p
        ),
        log: pushLog(next.log, `★ Impuls (${bName})`, `${targetPlayer.name} queda CONFÚS!`, "phase"),
      };
      break;
    }

    case "exhaust_hero": {
      if (eff.ifDealsDamage) {
        pae.exhaustHeroOnDamage = true;
      } else {
        next = {
          ...next,
          players: next.players.map((p) =>
            p.id === targetPlayer.id ? { ...p, identityExhausted: true } : p
          ),
          log: pushLog(next.log, `★ Impuls (${bName})`, `esgota la identitat de ${targetPlayer.name}!`, "phase"),
        };
      }
      break;
    }

    case "exhaust_allies": {
      next = {
        ...next,
        players: next.players.map((p) =>
          p.id === targetPlayer.id
            ? {
                ...p,
                playArea: p.playArea.map((c) =>
                  catalog.byCode.get(c.code)?.type_code === "ally" ? { ...c, exhausted: true } : c
                ),
              }
            : p
        ),
        log: pushLog(next.log, `★ Impuls (${bName})`, `esgota tots els aliats de ${targetPlayer.name}!`, "phase"),
      };
      break;
    }

    case "exhaust_character": {
      const readyAllies = targetPlayer.playArea.filter(
        (c) => !c.exhausted && catalog.byCode.get(c.code)?.type_code === "ally"
      );
      if (readyAllies.length === 0 && !targetPlayer.identityExhausted) {
        next = {
          ...next,
          players: next.players.map((p) =>
            p.id === targetPlayer.id ? { ...p, identityExhausted: true } : p
          ),
          log: pushLog(next.log, `★ Impuls (${bName})`, `esgota la identitat de ${targetPlayer.name}!`, "phase"),
        };
      } else if (readyAllies.length > 0) {
        const opts = [
          ...(!targetPlayer.identityExhausted
            ? [{ id: "identity", label: `🦸 Esgotar ${targetPlayer.name}` }]
            : []),
          ...readyAllies.map((a) => ({
            id: `ally:${a.uid}`,
            label: `🤝 Esgotar ${catalog.byCode.get(a.code)?.name ?? a.code}`,
          })),
        ];
        if (opts.length > 0) {
          next = enqueueModal(next, {
            id: uid("vmod"),
            playerId: targetPlayer.id,
            cardCode: bc.code,
            cardName: bName,
            title: `💤 Impuls: ${bName}`,
            subtitle: "Tria 1 personatge que controlis per esgotar-lo:",
            mode: "choose_option",
            effectKey: "villain_exhaust_character_choice",
            options: opts,
          });
        }
      }
      break;
    }

    case "discard_random_hand": {
      const d = discardRandomFromHand(targetPlayer, eff.amount, catalog, next.log, `★ Impuls (${bName})`);
      next = {
        ...next,
        players: next.players.map((p) => (p.id === targetPlayer.id ? d.player : p)),
        log: d.log,
      };
      break;
    }

    case "discard_upgrade_if_undefended": {
      pae.discardUpgradeIfUndefended = true;
      break;
    }

    case "place_test_counter": {
      next = addZolaTestCounter(next, eff.amount, catalog);
      break;
    }

    case "place_threat": {
      if (eff.ifUndefended) {
        pae.threatIfUndefended = (pae.threatIfUndefended ?? 0) + eff.amount;
      } else if (eff.ifDefeatsAlly) {
        pae.threatOnAllyDefeat = (pae.threatOnAllyDefeat ?? 0) + eff.amount;
      } else {
        const nt = next.villain!.mainSchemeThreat + eff.amount;
        next = {
          ...next,
          villain: { ...next.villain!, mainSchemeThreat: nt },
          log: pushLog(
            next.log,
            `★ Impuls (${bName})`,
            `+${eff.amount} amenaça al Pla Principal (${nt}/${next.villain!.mainSchemeThreshold})!`,
            "phase"
          ),
        };
      }
      break;
    }

    case "deal_damage": {
      let nextLog = next.log;
      const nextPlayers = next.players.map((p) => {
        if (eff.scope === "target" && p.id !== targetPlayer.id) return p;
        if (eff.scope === "each_hero" && p.isAlterEgo) return p;
        let np = p;
        const d = applyDamageToPlayerSimple(np, eff.amount, nextLog, `★ Impuls (${bName})`);
        np = d.player;
        nextLog = d.log;
        if (eff.scope === "each_character") {
          const kept: CardInstance[] = [];
          const dead: CardInstance[] = [];
          for (const c of np.playArea) {
            const ci = catalog.byCode.get(c.code);
            if (ci?.type_code !== "ally") {
              kept.push(c);
              continue;
            }
            if (c.status.tough) {
              kept.push({ ...c, status: { ...c.status, tough: false } });
            } else {
              const nd = c.damage + eff.amount;
              if (nd >= (ci.health ?? 2)) dead.push({ ...c, damage: 0, exhausted: false, status: emptyStatus() });
              else kept.push({ ...c, damage: nd });
            }
          }
          np = { ...np, playArea: kept, discard: [...dead, ...np.discard] };
        }
        return np;
      });
      next = { ...next, players: nextPlayers, log: nextLog };
      break;
    }

    case "heal_villain": {
      const drones = eff.perDrone
        ? targetPlayer.engagedMinions.filter((m) => isDroneMinion(m, catalog)).length
        : 0;
      const healAmt = eff.perDrone ? eff.perDrone * drones : eff.amount;
      if (healAmt > 0) {
        const nhp = Math.min(next.villain!.maxHp, next.villain!.hp + healAmt);
        next = {
          ...next,
          villain: { ...next.villain!, hp: nhp },
          log: pushLog(
            next.log,
            `★ Impuls (${bName})`,
            `${next.villain!.setName} cura ${nhp - next.villain!.hp} PV (${nhp}/${next.villain!.maxHp})!`,
            "phase"
          ),
        };
      }
      break;
    }

    case "deal_encounter": {
      let v = next.villain!;
      let l = next.log;
      const dealt: CardInstance[] = [];
      for (let i = 0; i < eff.amount; i++) {
        const d = drawTopEncounter(v, l);
        v = d.villain;
        l = d.log;
        if (d.card) dealt.push({ ...d.card, faceDown: true });
      }
      next = {
        ...next,
        villain: v,
        players: next.players.map((p) =>
          p.id === targetPlayer.id ? { ...p, dealtEncounter: [...p.dealtEncounter, ...dealt] } : p
        ),
        log: pushLog(l, `★ Impuls (${bName})`, `reparteix ${dealt.length} carta d'encontre a ${targetPlayer.name}!`, "phase"),
      };
      break;
    }

    case "mill_encounter": {
      let v = next.villain!;
      let l = next.log;
      const milled: CardInstance[] = [];
      for (let i = 0; i < eff.amount; i++) {
        const d = drawTopEncounter(v, l);
        v = d.villain;
        l = d.log;
        if (d.card) milled.push({ ...d.card, faceDown: false });
      }
      next = {
        ...next,
        villain: { ...v, encounterDiscard: [...milled.reverse(), ...v.encounterDiscard] },
        log: pushLog(l, `★ Impuls (${bName})`, `descarta ${milled.length} cartes del maço d'encontres.`, "phase"),
      };
      break;
    }

    case "shuffle_after_activation": {
      shuffledUids.push(bc.uid);
      break;
    }
  }

  logs[boostCardUid] = summary;

  return {
    ...next,
    pendingActivation: next.pendingActivation
      ? {
          ...next.pendingActivation,
          boostCardUids,
          extraModifier,
          boostEffectLogs: logs,
          boostPutInPlayUids: putInPlayUids,
          boostShuffledUids: shuffledUids,
          postActivationEffects: pae,
        }
      : null,
  };
}

// ============================================================================
// PILLAR B4: TREACHERY & MINION "WHEN REVEALED" AUTO-RESOLUTION
// ============================================================================

export interface ResolveEncounterOutput {
  state: GameState;
  startVillainActivation?: {
    targetPlayerId: string;
    kind: "attack" | "scheme";
    extraModifier?: number;
    noBoostCard?: boolean;
    postActivationEffects?: VillainActivationState["postActivationEffects"];
  };
  triggerSurgeForPlayerId?: string;
}

export function resolveRevealedEncounterEffect(
  state: GameState,
  catalog: CardCatalogIndex
): ResolveEncounterOutput {
  const alert = state.lastRevealedEncounter;
  if (!alert || !state.villain) return { state };
  const card = catalog.byCode.get(alert.code);
  const player = state.players.find((p) => p.id === alert.playerId);
  if (!card || !player) {
    return { state: { ...state, lastRevealedEncounter: null } };
  }

  const isAlterEgo = alert.playerWasAlterEgo ?? player.isAlterEgo;
  const eff = getEncounterAutoEffect(card, isAlterEgo);
  let next: GameState = { ...state, lastRevealedEncounter: null };
  if (!eff) return { state: next };

  const cName = card.name;
  const vStageNum = (next.villain!.currentStageIndex ?? 0) + 1;

  switch (eff.kind) {
    case "gang_up": {
      // Each engaged minion attacks immediately (basic damage), then Villain attacks!
      let nextLog = next.log;
      let targetP = player;
      for (const m of player.engagedMinions) {
        const mInfo = catalog.byCode.get(m.code);
        const mAtk = m.faceDown ? 1 : (mInfo?.attack ?? 1);
        const mName = m.faceDown ? "Dron d'Ultrón" : (mInfo?.name ?? m.code);
        const d = applyDamageToPlayerSimple(targetP, mAtk, nextLog, `${mName} (En pandilla)`);
        targetP = d.player;
        nextLog = d.log;
      }
      next = {
        ...next,
        players: next.players.map((p) => (p.id === targetP.id ? targetP : p)),
        log: nextLog,
      };
      return {
        state: next,
        startVillainActivation: { targetPlayerId: player.id, kind: "attack" },
      };
    }

    case "caught_off_guard": {
      const targets = player.playArea.filter((c) => {
        const tc = catalog.byCode.get(c.code)?.type_code;
        return tc === "upgrade" || tc === "support";
      });
      if (targets.length === 0) {
        next = {
          ...next,
          log: pushLog(next.log, cName, `${player.name} no té millores ni suports → 🌊 ONADA!`, "phase"),
        };
        return { state: next, triggerSurgeForPlayerId: player.id };
      }
      if (targets.length === 1) {
        const u = targets[0];
        const uName = catalog.byCode.get(u.code)?.name ?? u.code;
        next = {
          ...next,
          players: next.players.map((p) =>
            p.id === player.id
              ? {
                  ...p,
                  playArea: p.playArea.filter((c) => c.uid !== u.uid),
                  discard: [{ ...u, exhausted: false }, ...p.discard],
                }
              : p
          ),
          log: pushLog(next.log, cName, `${player.name} descarta "${uName}"!`, "phase"),
        };
        return { state: next };
      }
      next = enqueueModal(next, {
        id: uid("vmod"),
        playerId: player.id,
        cardCode: card.code,
        cardName: cName,
        title: `🗑️ ${cName}`,
        subtitle: "Tria 1 millora o suport que controlis per descartar-lo:",
        mode: "select_play_card",
        sourceZone: "playArea",
        cardUids: targets.map((t) => t.uid),
        minSelect: 1,
        maxSelect: 1,
        destination: "discard",
        effectKey: "villain_caught_off_guard_discard",
      });
      return { state: next };
    }

    case "under_fire": {
      // Under Fire has Surge + When Revealed: reveal top card -> deal 1 extra encounter to player + trigger Surge!
      const d = drawTopEncounter(next.villain!, next.log);
      if (d.card) {
        next = {
          ...next,
          villain: d.villain,
          players: next.players.map((p) =>
            p.id === player.id
              ? { ...p, dealtEncounter: [...p.dealtEncounter, { ...d.card!, faceDown: true }] }
              : p
          ),
          log: pushLog(
            d.log,
            cName,
            `🔥 Bajo fuego: afegeix 1 carta d'encontre extra a ${player.name} i activa ONADA!`,
            "phase"
          ),
        };
      }
      return { state: next, triggerSurgeForPlayerId: player.id };
    }

    case "stampede": {
      return {
        state: next,
        startVillainActivation: {
          targetPlayerId: player.id,
          kind: "attack",
          postActivationEffects: { stunOnDamage: true },
        },
      };
    }

    case "klaw_vengeance": {
      if (isAlterEgo) {
        const d = discardRandomFromHand(player, 1, catalog, next.log, cName);
        next = {
          ...next,
          players: next.players.map((p) => (p.id === player.id ? d.player : p)),
          log: d.log,
        };
        return { state: next };
      }
      return {
        state: next,
        startVillainActivation: {
          targetPlayerId: player.id,
          kind: "attack",
          postActivationEffects: { threatOnDamage: 1 },
        },
      };
    }

    case "sound_manipulation": {
      if (isAlterEgo) {
        const nhp = Math.min(next.villain!.maxHp, next.villain!.hp + 4);
        const healed = nhp - next.villain!.hp;
        if (healed === 0) {
          next = {
            ...next,
            log: pushLog(next.log, cName, `El vilà no ha curat cap dany → 🌊 ONADA!`, "phase"),
          };
          return { state: next, triggerSurgeForPlayerId: player.id };
        }
        next = {
          ...next,
          villain: { ...next.villain!, hp: nhp },
          log: pushLog(next.log, cName, `${next.villain!.setName} cura ${healed} PV (${nhp}/${next.villain!.maxHp}).`, "phase"),
        };
        return { state: next };
      }
      const d = applyDamageToPlayerSimple(player, 2, next.log, cName);
      const nhp = Math.min(next.villain!.maxHp, next.villain!.hp + 2);
      next = {
        ...next,
        players: next.players.map((p) => (p.id === player.id ? d.player : p)),
        villain: { ...next.villain!, hp: nhp },
        log: pushLog(d.log, cName, `${next.villain!.setName} cura ${nhp - next.villain!.hp} PV (${nhp}/${next.villain!.maxHp}).`, "phase"),
      };
      return { state: next };
    }

    case "sonic_boom": {
      next = enqueueModal(next, {
        id: uid("vmod"),
        playerId: player.id,
        cardCode: card.code,
        cardName: cName,
        title: `🔊 ${cName}`,
        subtitle: "Tria com resoldre Explosión sónica:",
        mode: "choose_option",
        effectKey: "villain_sonic_boom_choice",
        options: [
          {
            id: "exhaust_all",
            label: "💤 Esgotar tots els personatges que controlis",
            description: "Esgota la teva identitat i tots els teus aliats en joc.",
          },
          {
            id: "spend_resources",
            label: "⚡🧠✊ He gastat ⚡🧠✊ recursos (cap esgotament)",
            description: "Buida la reserva de recursos i evita esgotar els teus personatges.",
          },
        ],
      });
      return { state: next };
    }

    case "android_efficiency": {
      let nextLog = next.log;
      const nextPlayers = next.players.map((p) => {
        const res = putTopDeckAsDrone(p, nextLog);
        nextLog = res.log;
        return res.player;
      });
      return { state: { ...next, players: nextPlayers, log: nextLog } };
    }

    case "repair_sequence": {
      const drones = player.engagedMinions.filter((m) => isDroneMinion(m, catalog)).length;
      const healAmt = drones * 2;
      const nhp = Math.min(next.villain!.maxHp, next.villain!.hp + healAmt);
      const healed = nhp - next.villain!.hp;
      if (healed === 0) {
        next = {
          ...next,
          log: pushLog(next.log, cName, `Cap dany curat (${drones} Drons) → 🌊 ONADA!`, "phase"),
        };
        return { state: next, triggerSurgeForPlayerId: player.id };
      }
      return {
        state: {
          ...next,
          villain: { ...next.villain!, hp: nhp },
          log: pushLog(next.log, cName, `Ultrón cura ${healed} PV (${drones} Drons → ${nhp}/${next.villain!.maxHp}).`, "phase"),
        },
      };
    }

    case "swarm_attack": {
      const drones = player.engagedMinions.filter((m) => isDroneMinion(m, catalog));
      if (drones.length === 0 || isAlterEgo) {
        const res = putTopDeckAsDrone(player, next.log);
        return {
          state: {
            ...next,
            players: next.players.map((p) => (p.id === player.id ? res.player : p)),
            log: res.log,
          },
        };
      }
      const vCode = getVillainStageCode(next.villain);
      const droneAtk = vCode === "01136" ? 2 : 1;
      const totalDmg = drones.length * droneAtk;
      const d = applyDamageToPlayerSimple(player, totalDmg, next.log, `${cName} (${drones.length} Drons)`);
      return {
        state: {
          ...next,
          players: next.players.map((p) => (p.id === player.id ? d.player : p)),
          log: d.log,
        },
      };
    }

    case "rage_of_ultron": {
      return {
        state: next,
        startVillainActivation: {
          targetPlayerId: player.id,
          kind: isAlterEgo ? "scheme" : "attack",
          postActivationEffects: isAlterEgo
            ? { millDeckPerThreat: true }
            : { millDeckPerDamage: true },
        },
      };
    }

    case "death_from_above": {
      return {
        state: next,
        startVillainActivation: {
          targetPlayerId: player.id,
          kind: isAlterEgo ? "scheme" : "attack",
          extraModifier: vStageNum,
        },
      };
    }

    case "overconfidence": {
      return {
        state: next,
        startVillainActivation: {
          targetPlayerId: player.id,
          kind: isAlterEgo ? "scheme" : "attack",
          postActivationEffects: { surgeIfAtLeast3: true },
        },
      };
    }

    case "i_see_you": {
      return {
        state: next,
        startVillainActivation: {
          targetPlayerId: player.id,
          kind: "attack",
          noBoostCard: isAlterEgo,
        },
      };
    }

    case "hard_as_nails": {
      if (!next.villain!.status.tough) {
        return {
          state: {
            ...next,
            villain: { ...next.villain!, status: { ...next.villain!.status, tough: true } },
            log: pushLog(next.log, cName, `🛡️ ${next.villain!.setName} guanya estat DUR!`, "phase"),
          },
        };
      }
      const nhp = Math.min(next.villain!.maxHp, next.villain!.hp + 3);
      return {
        state: {
          ...next,
          villain: { ...next.villain!, hp: nhp },
          log: pushLog(next.log, cName, `💚 Ja tenia DUR → ${next.villain!.setName} cura ${nhp - next.villain!.hp} PV (${nhp}/${next.villain!.maxHp})!`, "phase"),
        },
      };
    }

    case "deviant_syndrome": {
      if (!next.villain!.status.tough) {
        return {
          state: {
            ...next,
            villain: { ...next.villain!, status: { ...next.villain!.status, tough: true } },
            log: pushLog(next.log, cName, `🛡️ ${next.villain!.setName} guanya estat DUR!`, "phase"),
          },
        };
      }
      const nt = next.villain!.mainSchemeThreat + 2;
      return {
        state: {
          ...next,
          villain: { ...next.villain!, mainSchemeThreat: nt },
          log: pushLog(next.log, cName, `📋 Ja tenia DUR → +2 amenaça al Pla Principal (${nt}/${next.villain!.mainSchemeThreshold})!`, "phase"),
        },
      };
    }

    case "hydra_bomber": {
      next = enqueueModal(next, {
        id: uid("vmod"),
        playerId: player.id,
        cardCode: card.code,
        cardName: cName,
        title: `💣 ${cName}`,
        subtitle: "En revelar-se, tria una de les dues opcions:",
        mode: "choose_option",
        effectKey: "villain_hydra_bomber_choice",
        options: [
          { id: "damage", label: "💥 Rebre 2 punts de dany" },
          { id: "threat", label: "📋 +1 amenaça al Pla Principal" },
        ],
      });
      return { state: next };
    }

    case "bitter_rival": {
      const count = next.villain!.sideSchemes.length;
      if (count <= 0) {
        return {
          state: {
            ...next,
            log: pushLog(next.log, cName, `Cap pla secundari en joc → cap personatge esgotat.`, "phase"),
          },
        };
      }
      // Exhaust up to `count` ready characters (identity + allies)
      let rem = count;
      let idExh = player.identityExhausted;
      const playArea = player.playArea.map((c) => {
        if (rem > 0 && !c.exhausted && catalog.byCode.get(c.code)?.type_code === "ally") {
          rem -= 1;
          return { ...c, exhausted: true };
        }
        return c;
      });
      if (rem > 0 && !idExh) {
        idExh = true;
        rem -= 1;
      }
      return {
        state: {
          ...next,
          players: next.players.map((p) =>
            p.id === player.id ? { ...p, identityExhausted: idExh, playArea } : p
          ),
          log: pushLog(
            next.log,
            cName,
            `💤 Esgota ${count - rem} personatge(s) de ${player.name} (${count} plans secundaris en joc).`,
            "phase"
          ),
        },
      };
    }

    case "spreading_lies": {
      const nt = next.villain!.mainSchemeThreat + 2;
      return {
        state: {
          ...next,
          villain: {
            ...next.villain!,
            mainSchemeThreat: nt,
            sideSchemes: next.villain!.sideSchemes.map((s) => ({ ...s, threat: s.threat + 2 })),
          },
          log: pushLog(
            next.log,
            cName,
            `📋 +2 amenaça al Pla Principal (${nt}/${next.villain!.mainSchemeThreshold}) i a cada pla secundari en joc!`,
            "phase"
          ),
        },
      };
    }

    case "infinite_power": {
      next = {
        ...next,
        villain: { ...next.villain!, status: { ...next.villain!.status, tough: true } },
        log: pushLog(next.log, cName, `🛡️ ${next.villain!.setName} guanya DUR i s'activa!`, "phase"),
      };
      return {
        state: next,
        startVillainActivation: {
          targetPlayerId: player.id,
          kind: isAlterEgo ? "scheme" : "attack",
        },
      };
    }

    case "mind_ray": {
      next = {
        ...next,
        players: next.players.map((p) =>
          p.id === player.id
            ? {
                ...p,
                status: isAlterEgo
                  ? { ...p.status, confused: true }
                  : { ...p.status, stunned: true },
              }
            : p
        ),
        log: pushLog(
          next.log,
          cName,
          isAlterEgo ? `🌀 ${player.name} queda CONFÚS i Zola conspira!` : `⚡ ${player.name} queda ATORDIT i Zola ataca!`,
          "phase"
        ),
      };
      return {
        state: next,
        startVillainActivation: {
          targetPlayerId: player.id,
          kind: isAlterEgo ? "scheme" : "attack",
        },
      };
    }

    case "masterplan": {
      if (next.villain!.sideSchemes.length > 0) {
        return {
          state: {
            ...next,
            villain: {
              ...next.villain!,
              sideSchemes: next.villain!.sideSchemes.map((s) => ({ ...s, threat: s.threat + 4 })),
            },
            log: pushLog(next.log, cName, `📋 +4 amenaça a cada pla secundari en joc!`, "phase"),
          },
        };
      }
      // Discard until side scheme and put into play!
      let v = next.villain!;
      let l = next.log;
      let found: CardInstance | null = null;
      const disc: CardInstance[] = [];
      const maxT = v.encounterDeck.length + v.encounterDiscard.length + 1;
      for (let i = 0; i < maxT; i++) {
        const d = drawTopEncounter(v, l);
        v = d.villain;
        l = d.log;
        if (!d.card) break;
        if (catalog.byCode.get(d.card.code)?.type_code === "side_scheme") {
          found = d.card;
          break;
        }
        disc.push({ ...d.card, faceDown: false });
      }
      v = { ...v, encounterDiscard: [...disc.reverse(), ...v.encounterDiscard] };
      if (found) {
        const info = catalog.byCode.get(found.code);
        const numP = Math.max(1, next.players.length);
        const baseT = info?.base_threat
          ? info.base_threat_fixed
            ? info.base_threat
            : info.base_threat * numP
          : 2 * numP;
        v = { ...v, sideSchemes: [...v.sideSchemes, { ...found, faceDown: false, threat: baseT }] };
        l = pushLog(l, cName, `📋 Descarta ${disc.length} cartes i posa en joc el pla secundari "${info?.name ?? found.code}" (${baseT} amenaça)!`, "phase");
      }
      return { state: { ...next, villain: v, log: l } };
    }

    case "full_auto": {
      const vInfo = catalog.byCode.get(getVillainStageCode(next.villain));
      const attachAtk = next.villain!.attachments.reduce(
        (s, a) => s + (catalog.byCode.get(a.code)?.attack ?? 0),
        0
      );
      const count = (vInfo?.attack ?? 2) + attachAtk;
      let v = next.villain!;
      let l = next.log;
      let totalIcons = 0;
      const disc: CardInstance[] = [];
      for (let i = 0; i < count; i++) {
        const d = drawTopEncounter(v, l);
        v = d.villain;
        l = d.log;
        if (d.card) {
          totalIcons += catalog.byCode.get(d.card.code)?.boost ?? 0;
          disc.push({ ...d.card, faceDown: false });
        }
      }
      v = { ...v, encounterDiscard: [...disc.reverse(), ...v.encounterDiscard] };
      const dmgRes = applyDamageToPlayerSimple(player, totalIcons, l, `${cName} (${disc.length} cartes → ${totalIcons} ★)`);
      return {
        state: {
          ...next,
          villain: v,
          players: next.players.map((p) => (p.id === player.id ? dmgRes.player : p)),
          log: dmgRes.log,
        },
      };
    }

    case "hunted_by_hydra": {
      let l = next.log;
      const nextPlayers = next.players.map((p) => {
        if (p.isAlterEgo) return p;
        const d1 = applyDamageToPlayerSimple(p, 1, l, cName);
        l = d1.log;
        const d2 = discardRandomFromHand(d1.player, 1, catalog, l, cName);
        l = d2.log;
        return d2.player;
      });
      return { state: { ...next, players: nextPlayers, log: l } };
    }

    case "explosion": {
      const bomb = next.villain!.sideSchemes.find(
        (s) => s.code === "01109" || (catalog.byCode.get(s.code)?.real_name || "").toLowerCase() === "bomb scare"
      );
      if (!bomb) {
        return {
          state: { ...next, log: pushLog(next.log, cName, `Amenaza de bomba no és en joc → 🌊 ONADA!`, "phase") },
          triggerSurgeForPlayerId: player.id,
        };
      }
      const d = applyDamageToPlayerSimple(player, bomb.threat, next.log, `${cName} (${bomb.threat} amenaça)`);
      return {
        state: {
          ...next,
          players: next.players.map((p) => (p.id === player.id ? d.player : p)),
          log: d.log,
        },
      };
    }

    case "raid_armory": {
      let v = next.villain!;
      let l = next.log;
      let found: CardInstance | null = null;
      const disc: CardInstance[] = [];
      const maxT = v.encounterDeck.length + v.encounterDiscard.length + 1;
      for (let i = 0; i < maxT; i++) {
        const d = drawTopEncounter(v, l);
        v = d.villain;
        l = d.log;
        if (!d.card) break;
        const ci = catalog.byCode.get(d.card.code);
        if (ci?.type_code === "attachment" && /\bweapon\b/i.test(`${ci.real_traits ?? ""} ${ci.traits ?? ""}`)) {
          found = d.card;
          break;
        }
        disc.push({ ...d.card, faceDown: false });
      }
      v = { ...v, encounterDiscard: [...disc.reverse(), ...v.encounterDiscard] };
      if (found) {
        const info = catalog.byCode.get(found.code);
        v = { ...v, attachments: [...v.attachments, { ...found, faceDown: false }] };
        l = pushLog(l, cName, `🔫 Descarta ${disc.length} cartes i adjunta "${info?.name ?? found.code}" al vilà!`, "phase");
      }
      return { state: { ...next, villain: v, log: l } };
    }

    case "unrelenting_savage": {
      const undamaged = next.villain!.hp >= next.villain!.maxHp;
      return {
        state: next,
        startVillainActivation: {
          targetPlayerId: player.id,
          kind: isAlterEgo ? "scheme" : "attack",
          extraModifier: undamaged ? 1 : 0,
        },
      };
    }

    case "test_counter": {
      return { state: addZolaTestCounter(next, eff.amount ?? 1, catalog) };
    }

    // ---- GENERIC PATTERNS ----
    case "give_villain_tough": {
      if (next.villain!.status.tough) {
        if (eff.surgeFallback) {
          return {
            state: { ...next, log: pushLog(next.log, cName, `El vilà ja té DUR → 🌊 ONADA!`, "phase") },
            triggerSurgeForPlayerId: player.id,
          };
        }
        return { state: next };
      }
      return {
        state: {
          ...next,
          villain: { ...next.villain!, status: { ...next.villain!.status, tough: true } },
          log: pushLog(next.log, cName, `🛡️ ${next.villain!.setName} guanya una carta d'estat DUR!`, "phase"),
        },
      };
    }

    case "heal_villain": {
      const amt = eff.amount ?? 2;
      const nhp = Math.min(next.villain!.maxHp, next.villain!.hp + amt);
      const healed = nhp - next.villain!.hp;
      if (healed === 0 && eff.surgeFallback) {
        return {
          state: { ...next, log: pushLog(next.log, cName, `Cap dany curat → 🌊 ONADA!`, "phase") },
          triggerSurgeForPlayerId: player.id,
        };
      }
      return {
        state: {
          ...next,
          villain: { ...next.villain!, hp: nhp },
          log: pushLog(next.log, cName, `💚 ${next.villain!.setName} cura ${healed} PV (${nhp}/${next.villain!.maxHp}).`, "phase"),
        },
      };
    }

    case "stun_player": {
      if (player.status.stunned && eff.surgeFallback) {
        return {
          state: { ...next, log: pushLog(next.log, cName, `${player.name} ja estava Atordit → 🌊 ONADA!`, "phase") },
          triggerSurgeForPlayerId: player.id,
        };
      }
      return {
        state: {
          ...next,
          players: next.players.map((p) =>
            p.id === player.id ? { ...p, status: { ...p.status, stunned: true } } : p
          ),
          log: pushLog(next.log, cName, `⚡ ${player.name} queda ATORDIT!`, "phase"),
        },
      };
    }

    case "confuse_player": {
      if (player.status.confused && eff.surgeFallback) {
        return {
          state: { ...next, log: pushLog(next.log, cName, `${player.name} ja estava Confús → 🌊 ONADA!`, "phase") },
          triggerSurgeForPlayerId: player.id,
        };
      }
      return {
        state: {
          ...next,
          players: next.players.map((p) =>
            p.id === player.id ? { ...p, status: { ...p.status, confused: true } } : p
          ),
          log: pushLog(next.log, cName, `🌀 ${player.name} queda CONFÚS!`, "phase"),
        },
      };
    }

    case "exhaust_identity": {
      return {
        state: {
          ...next,
          players: next.players.map((p) =>
            p.id === player.id ? { ...p, identityExhausted: true } : p
          ),
          log: pushLog(next.log, cName, `💤 Esgota la identitat de ${player.name}!`, "phase"),
        },
      };
    }

    case "discard_random_hand": {
      const d = discardRandomFromHand(player, eff.amount ?? 1, catalog, next.log, cName);
      return {
        state: {
          ...next,
          players: next.players.map((p) => (p.id === player.id ? d.player : p)),
          log: d.log,
        },
      };
    }

    case "place_threat": {
      const amt = eff.amount ?? 1;
      const nt = next.villain!.mainSchemeThreat + amt;
      const sideSchemes =
        eff.scope === "all_schemes"
          ? next.villain!.sideSchemes.map((s) => ({ ...s, threat: s.threat + amt }))
          : next.villain!.sideSchemes;
      return {
        state: {
          ...next,
          villain: { ...next.villain!, mainSchemeThreat: nt, sideSchemes },
          log: pushLog(
            next.log,
            cName,
            `📋 +${amt} amenaça ${eff.scope === "all_schemes" ? "a cada pla en joc" : "al Pla Principal"} (${nt}/${next.villain!.mainSchemeThreshold}).`,
            "phase"
          ),
        },
      };
    }

    case "deal_damage": {
      const amt = eff.amount ?? 1;
      let l = next.log;
      const nextPlayers = next.players.map((p) => {
        if (eff.scope === "player" && p.id !== player.id) return p;
        if (eff.scope === "each_hero" && p.isAlterEgo) return p;
        let np = p;
        const d = applyDamageToPlayerSimple(np, amt, l, cName);
        np = d.player;
        l = d.log;
        if (eff.scope === "each_friendly") {
          const kept: CardInstance[] = [];
          const dead: CardInstance[] = [];
          for (const c of np.playArea) {
            const ci = catalog.byCode.get(c.code);
            if (ci?.type_code !== "ally") {
              kept.push(c);
              continue;
            }
            if (c.status.tough) {
              kept.push({ ...c, status: { ...c.status, tough: false } });
            } else {
              const nd = c.damage + amt;
              if (nd >= (ci.health ?? 2)) dead.push({ ...c, damage: 0, exhausted: false, status: emptyStatus() });
              else kept.push({ ...c, damage: nd });
            }
          }
          np = { ...np, playArea: kept, discard: [...dead, ...np.discard] };
        }
        return np;
      });
      return { state: { ...next, players: nextPlayers, log: l } };
    }

    case "deal_encounter": {
      const amt = eff.amount ?? 1;
      let v = next.villain!;
      let l = next.log;
      const nextPlayers = next.players.map((p) => {
        if (eff.scope === "player" && p.id !== player.id) return p;
        const dealt: CardInstance[] = [];
        for (let i = 0; i < amt; i++) {
          const d = drawTopEncounter(v, l);
          v = d.villain;
          l = d.log;
          if (d.card) dealt.push({ ...d.card, faceDown: true });
        }
        return { ...p, dealtEncounter: [...p.dealtEncounter, ...dealt] };
      });
      return {
        state: {
          ...next,
          villain: v,
          players: nextPlayers,
          log: pushLog(l, cName, `💀 Reparteix ${amt} carta(es) d'encontre cap per avall!`, "phase"),
        },
      };
    }
  }
}

// ============================================================================
// MODAL RESOLVER FOR VILLAIN / ENCOUNTER CHOICES
// ============================================================================

export function isVillainModalKey(effectKey?: string): boolean {
  return Boolean(effectKey && effectKey.startsWith("villain_"));
}

export function resolveVillainModal(
  state: GameState,
  payload: { selectedUids?: string[]; optionId?: string },
  catalog: CardCatalogIndex
): GameState {
  const modal = state.pendingIdentityModal;
  if (!modal || !isVillainModalKey(modal.effectKey)) return state;
  const player = state.players.find((p) => p.id === modal.playerId);
  const baseCleared = popNextModal(state);
  if (!player || !baseCleared.villain) return baseCleared;

  const key = modal.effectKey!;

  // 1. Ultron Stage I choice (+1 threat vs Drone)
  if (key === "villain_ultron_attack_choice") {
    if (payload.optionId === "drone") {
      const res = putTopDeckAsDrone(player, baseCleared.log);
      return {
        ...baseCleared,
        players: baseCleared.players.map((p) => (p.id === player.id ? res.player : p)),
        log: res.log,
      };
    }
    const nt = baseCleared.villain.mainSchemeThreat + 1;
    return {
      ...baseCleared,
      villain: { ...baseCleared.villain, mainSchemeThreat: nt },
      log: pushLog(
        baseCleared.log,
        "Ultrón I",
        `${player.name} tria +1 amenaça al Pla Principal (${nt}/${baseCleared.villain.mainSchemeThreshold}).`,
        "phase"
      ),
    };
  }

  // 2. Hydra Bomber choice (2 dmg vs +1 threat)
  if (key === "villain_hydra_bomber_choice") {
    if (payload.optionId === "damage") {
      const d = applyDamageToPlayerSimple(player, 2, baseCleared.log, modal.cardName);
      return {
        ...baseCleared,
        players: baseCleared.players.map((p) => (p.id === player.id ? d.player : p)),
        log: d.log,
      };
    }
    const nt = baseCleared.villain.mainSchemeThreat + 1;
    return {
      ...baseCleared,
      villain: { ...baseCleared.villain, mainSchemeThreat: nt },
      log: pushLog(
        baseCleared.log,
        modal.cardName,
        `${player.name} tria +1 amenaça al Pla Principal (${nt}/${baseCleared.villain.mainSchemeThreshold}).`,
        "phase"
      ),
    };
  }

  // 3. Taskmaster Step 1 choice (+1 threat vs 1 dmg)
  if (key === "villain_taskmaster_step1_choice") {
    if (payload.optionId === "damage") {
      const d = applyDamageToPlayerSimple(player, 1, baseCleared.log, "A la caza de héroes");
      return {
        ...baseCleared,
        players: baseCleared.players.map((p) => (p.id === player.id ? d.player : p)),
        log: d.log,
      };
    }
    const nt = baseCleared.villain.mainSchemeThreat + 1;
    return {
      ...baseCleared,
      villain: { ...baseCleared.villain, mainSchemeThreat: nt },
      log: pushLog(
        baseCleared.log,
        "A la caza de héroes",
        `${player.name} tria +1 amenaça al Pla Principal (${nt}/${baseCleared.villain.mainSchemeThreshold}).`,
        "phase"
      ),
    };
  }

  // 4. Sonic Boom choice (exhaust all vs spend resources)
  if (key === "villain_sonic_boom_choice") {
    if (payload.optionId === "spend_resources") {
      return {
        ...baseCleared,
        players: baseCleared.players.map((p) =>
          p.id === player.id ? { ...p, resourcePool: emptyPool() } : p
        ),
        log: pushLog(baseCleared.log, player.name, `🔊 Explosión sónica: gasta ⚡🧠✊ i evita esgotar els personatges!`, "phase"),
      };
    }
    return {
      ...baseCleared,
      players: baseCleared.players.map((p) =>
        p.id === player.id
          ? {
              ...p,
              identityExhausted: true,
              playArea: p.playArea.map((c) =>
                catalog.byCode.get(c.code)?.type_code === "ally" ? { ...c, exhausted: true } : c
              ),
            }
          : p
      ),
      log: pushLog(baseCleared.log, player.name, `💤 Explosión sónica: esgota la identitat i tots els seus aliats!`, "phase"),
    };
  }

  // 5. Caught Off Guard / Undefended boost discard 1 playArea card
  if (key === "villain_caught_off_guard_discard") {
    const pickUid = payload.selectedUids?.[0];
    if (!pickUid) return baseCleared;
    const card = player.playArea.find((c) => c.uid === pickUid);
    if (!card) return baseCleared;
    const uName = catalog.byCode.get(card.code)?.name ?? card.code;
    return {
      ...baseCleared,
      players: baseCleared.players.map((p) =>
        p.id === player.id
          ? {
              ...p,
              playArea: p.playArea.filter((c) => c.uid !== card.uid),
              discard: [{ ...card, exhausted: false }, ...p.discard],
            }
          : p
      ),
      log: pushLog(baseCleared.log, player.name, `🗑️ Descarta "${uName}" per ${modal.cardName}!`, "phase"),
    };
  }

  // 6. Exhaust 1 character choice (Bitter Rival boost)
  if (key === "villain_exhaust_character_choice") {
    const opt = payload.optionId ?? "";
    if (opt === "identity") {
      return {
        ...baseCleared,
        players: baseCleared.players.map((p) =>
          p.id === player.id ? { ...p, identityExhausted: true } : p
        ),
        log: pushLog(baseCleared.log, player.name, `💤 Esgota la seva identitat (${modal.cardName}).`, "phase"),
      };
    }
    if (opt.startsWith("ally:")) {
      const aUid = opt.slice(5);
      const ally = player.playArea.find((c) => c.uid === aUid);
      const aName = ally ? catalog.byCode.get(ally.code)?.name ?? ally.code : "Aliat";
      return {
        ...baseCleared,
        players: baseCleared.players.map((p) =>
          p.id === player.id
            ? {
                ...p,
                playArea: p.playArea.map((c) => (c.uid === aUid ? { ...c, exhausted: true } : c)),
              }
            : p
        ),
        log: pushLog(baseCleared.log, player.name, `💤 Esgota "${aName}" (${modal.cardName}).`, "phase"),
      };
    }
    return baseCleared;
  }

  // 7. Remove Villain Attachment payment modal
  if (key.startsWith("villain_remove_attachment_pay:")) {
    const attUid = key.slice("villain_remove_attachment_pay:".length);
    const att = baseCleared.villain.attachments.find((a) => a.uid === attUid);
    const info = att ? catalog.byCode.get(att.code) : undefined;
    const meta = getVillainAttachmentRemovalCost(info);
    const chosenUids = payload.selectedUids ?? [];
    if (!att || !meta) return baseCleared;

    const chosenInfo = chosenUids.map((u) => {
      const c = player.hand.find((h) => h.uid === u);
      return c ? catalog.byCode.get(c.code) : undefined;
    });
    if (!cardsCanPayResources(chosenInfo, player.resourcePool, meta.resources)) {
      return {
        ...state, // keep modal open with warning!
        log: pushLog(
          state.log,
          player.name,
          `⚠️ Les cartes seleccionades no cobreixen el cost ${meta.label} per retirar "${info?.name}".`,
          "system"
        ),
      };
    }
    return finalizeRemoveVillainAttachment(baseCleared, player.id, attUid, chosenUids, catalog);
  }

  return baseCleared;
}
