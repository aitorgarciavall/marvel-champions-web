"use client";

import React, { useState } from "react";
import {
  Swords,
  AlertTriangle,
  Shield,
  Eye,
  Plus,
  Minus,
  Check,
  X,
  ShieldCheck,
  Sparkles,
  Ban,
} from "lucide-react";
import type { CardData, GameState } from "@/types/marvel";
import {
  buildResourceEvalContext,
  countGlobalAmplifyIcons,
  getActiveIdentityCode,
  getEffectiveHeroStats,
  poolTotal,
  type GameAction,
} from "@/lib/gameEngine";
import {
  canCardCancelBoost,
  getCardResources,
  getDamagePreventionInfo,
  getResourceValueForTarget,
  getSchemePreventionInfo,
  hasVillainAttackDrawInterrupt,
  type CardCatalogIndex,
} from "@/lib/cards";
import { CardVisual } from "@/components/CardVisual";

interface VillainActivationBannerProps {
  state: GameState;
  catalog: CardCatalogIndex;
  onDispatch: (action: GameAction) => void;
  onInspectCard?: (card: CardData) => void;
}

export function VillainActivationBanner({
  state,
  catalog,
  onDispatch,
  onInspectCard,
}: VillainActivationBannerProps) {
  const [payingInterrupt, setPayingInterrupt] = useState<{
    kind: "prevent_damage" | "cancel_boost" | "reduce_threat";
    actorPlayerId: string;
    source: "hand" | "playArea" | "identity";
    cardUid?: string;
    boostCardUid?: string;
    paymentUids: string[];
    bonusResources: number;
  } | null>(null);

  const act = state.pendingActivation;
  const villain = state.villain;
  if (!act || !villain) return null;

  const targetPlayer = state.players.find((p) => p.id === act.targetPlayerId);
  if (!targetPlayer) return null;

  const boostCards = villain.boostCards.filter((bc) => act.boostCardUids.includes(bc.uid));
  const cancelledBoosts = new Set(act.boostCancelledUids ?? []);
  const anyFaceDown = boostCards.some((bc) => bc.faceDown);
  const amplifyPerBoost = countGlobalAmplifyIcons(state, catalog);
  const revealedBoostSum = boostCards.reduce(
    (sum, bc) =>
      bc.faceDown || cancelledBoosts.has(bc.uid)
        ? sum
        : sum + (catalog.byCode.get(bc.code)?.boost ?? 0) + amplifyPerBoost,
    0
  );
  const previewTotal = Math.max(0, act.baseValue + revealedBoostSum + act.extraModifier);

  const readyHeroes = state.players.filter((p) => !p.isAlterEgo && !p.identityExhausted);
  const readyAllies = state.players.flatMap((p) =>
    p.playArea
      .filter((c) => !c.exhausted && catalog.byCode.get(c.code)?.type_code === "ally")
      .map((c) => ({ player: p, ally: c, info: catalog.byCode.get(c.code) }))
  );

  let defStat = 0;
  if (act.kind === "attack" && act.defenseMode === "hero") {
    const defPlayer =
      state.players.find((p) => p.id === (act.defenderPlayerId ?? targetPlayer.id)) ??
      targetPlayer;
    defStat = getEffectiveHeroStats(defPlayer, catalog).defense;
  }
  const effectiveAfterPrev = act.preventAllDamage
    ? 0
    : Math.max(0, previewTotal - (act.damageReduction ?? 0));
  const previewNetDamage =
    act.kind === "attack"
      ? act.defenseMode === "hero"
        ? act.preventAllDamage
          ? 0
          : Math.max(0, effectiveAfterPrev - defStat)
        : effectiveAfterPrev
      : act.preventAllDamage
      ? 0
      : Math.max(0, previewTotal - (act.threatReduction ?? 0));

  // E1: Attack-initiated interrupt (Spider-Man Spider-Sense -> draw 1 card!)
  const targetIdCard = catalog.byCode.get(getActiveIdentityCode(targetPlayer));
  const showSpiderSenseBtn =
    act.kind === "attack" &&
    !act.attackInterruptUsed &&
    !targetPlayer.isAlterEgo &&
    hasVillainAttackDrawInterrupt(targetIdCard);

  // E2: Damage prevention interrupts (Backflip, Shield Block, Energy Barrier, Defensive Stance...)
  const dmgDefPlayer =
    act.defenseMode === "hero"
      ? state.players.find((p) => p.id === (act.defenderPlayerId ?? targetPlayer.id)) ??
        targetPlayer
      : targetPlayer;

  const dmgPrevOptions =
    act.kind === "attack" && !act.preventAllDamage
      ? [
          ...dmgDefPlayer.hand
            .map((hc) => {
              const info = catalog.byCode.get(hc.code);
              const meta = getDamagePreventionInfo(info, "hand", dmgDefPlayer.isAlterEgo);
              return meta ? { player: dmgDefPlayer, source: "hand" as const, inst: hc, info: info!, meta } : null;
            })
            .filter((x): x is NonNullable<typeof x> => Boolean(x)),
          ...dmgDefPlayer.playArea
            .map((pc) => {
              const info = catalog.byCode.get(pc.code);
              const meta = getDamagePreventionInfo(info, "playArea", dmgDefPlayer.isAlterEgo);
              if (!meta) return null;
              if (meta.requiresExhaust && pc.exhausted) return null;
              if (meta.consumesUse && pc.counters <= 0) return null;
              return { player: dmgDefPlayer, source: "playArea" as const, inst: pc, info: info!, meta };
            })
            .filter((x): x is NonNullable<typeof x> => Boolean(x)),
        ]
      : [];

  // E4: Boost cancel interrupts (when at least 1 boost card is face-up & not yet cancelled!)
  const activeFaceUpBoost = boostCards.find(
    (bc) => !bc.faceDown && !cancelledBoosts.has(bc.uid)
  );
  const boostCancelOptions = activeFaceUpBoost
    ? state.players.flatMap((p) => [
        ...p.hand
          .map((hc) => {
            const info = catalog.byCode.get(hc.code);
            const meta = canCardCancelBoost(info, "hand", p.isAlterEgo);
            return meta ? { player: p, source: "hand" as const, inst: hc, info: info!, meta } : null;
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x)),
        ...p.playArea
          .map((pc) => {
            const info = catalog.byCode.get(pc.code);
            const meta = canCardCancelBoost(info, "playArea", p.isAlterEgo);
            if (!meta || (meta.requiresExhaust && pc.exhausted)) return null;
            return { player: p, source: "playArea" as const, inst: pc, info: info!, meta };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x)),
      ])
    : [];

  // Scarlet Witch (15001a) Chaos Control: replace face-up boost card with top of encounter deck (1/phase)!
  const chaosControlPlayers = activeFaceUpBoost
    ? state.players.filter(
        (p) => !p.isAlterEgo && getActiveIdentityCode(p) === "15001a" && !p.identityPhaseFlags?.scarlet_chaos
      )
    : [];

  // E5: Scheme threat prevention interrupts (Emergency, Great Responsibility, Jennifer Walters, Tempus...)
  const schemePrevOptions =
    act.kind === "scheme" && !act.preventAllDamage
      ? state.players.flatMap((p) => {
          const idC = catalog.byCode.get(getActiveIdentityCode(p));
          const idMeta =
            !p.identityAbilityUsedThisRound
              ? getSchemePreventionInfo(idC, "identity", p.isAlterEgo)
              : null;
          return [
            ...(idMeta && idC
              ? [{ player: p, source: "identity" as const, inst: undefined, info: idC, meta: idMeta }]
              : []),
            ...p.hand
              .map((hc) => {
                const info = catalog.byCode.get(hc.code);
                const meta = getSchemePreventionInfo(info, "hand", p.isAlterEgo);
                return meta ? { player: p, source: "hand" as const, inst: hc, info: info!, meta } : null;
              })
              .filter((x): x is NonNullable<typeof x> => Boolean(x)),
            ...p.playArea
              .map((pc) => {
                const info = catalog.byCode.get(pc.code);
                const meta = getSchemePreventionInfo(info, "playArea", p.isAlterEgo);
                return meta ? { player: p, source: "playArea" as const, inst: pc, info: info!, meta } : null;
              })
              .filter((x): x is NonNullable<typeof x> => Boolean(x)),
          ];
        })
      : [];

  // Helper to trigger an interrupt directly if cost === 0, else open mini inline payment bar!
  const triggerOrPay = (opts: {
    kind: "prevent_damage" | "cancel_boost" | "reduce_threat";
    actorPlayerId: string;
    source: "hand" | "playArea" | "identity";
    cardUid?: string;
    boostCardUid?: string;
    cost: number;
  }) => {
    const actor = state.players.find((p) => p.id === opts.actorPlayerId);
    const effectiveCost =
      opts.source === "hand"
        ? Math.max(0, opts.cost - (actor?.nextCardCostDiscount ?? 0))
        : 0;
    const pool = poolTotal(actor?.resourcePool);
    if (effectiveCost === 0 || pool >= effectiveCost) {
      onDispatch({
        type: "USE_COMBAT_INTERRUPT",
        actorPlayerId: opts.actorPlayerId,
        kind: opts.kind,
        source: opts.source,
        cardUid: opts.cardUid,
        boostCardUid: opts.boostCardUid,
        paymentCardUids: [],
      });
      setPayingInterrupt(null);
    } else {
      setPayingInterrupt({
        kind: opts.kind,
        actorPlayerId: opts.actorPlayerId,
        source: opts.source,
        cardUid: opts.cardUid,
        boostCardUid: opts.boostCardUid,
        paymentUids: [],
        bonusResources: 0,
      });
    }
  };

  // Inline payment bar evaluation
  const payingActor = payingInterrupt
    ? state.players.find((p) => p.id === payingInterrupt.actorPlayerId)
    : undefined;
  const payingCardInst =
    payingActor && payingInterrupt?.cardUid
      ? payingActor.hand.find((c) => c.uid === payingInterrupt.cardUid)
      : undefined;
  const payingCardInfo = payingCardInst ? catalog.byCode.get(payingCardInst.code) : undefined;
  const payingCost = payingCardInfo
    ? Math.max(0, (payingCardInfo.cost ?? 0) - (payingActor?.nextCardCostDiscount ?? 0))
    : 0;
  const payingResCtx = payingActor
    ? buildResourceEvalContext(state, payingActor, catalog)
    : undefined;
  const payingTotal =
    payingActor && payingInterrupt && payingCardInfo
      ? poolTotal(payingActor.resourcePool) +
        payingInterrupt.paymentUids.reduce((s, u) => {
          const ci = payingActor.hand.find((c) => c.uid === u);
          return (
            s +
            getResourceValueForTarget(
              ci ? catalog.byCode.get(ci.code) : undefined,
              payingCardInfo,
              payingResCtx
            ).count
          );
        }, 0) +
        payingInterrupt.bonusResources
      : 0;

  return (
    <div
      className={`comic-panel rounded-2xl p-4 space-y-3 ${
        act.kind === "attack" ? "comic-villain-zone" : "bg-[#6b3c00]"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {act.kind === "attack" ? (
            <Swords className="w-5 h-5 text-[#ffde00]" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-[#ffde00]" />
          )}
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-[#ffde00]">
              Resolució Assistida del Vilà
            </div>
            <h3 className="text-xl text-white leading-tight">
              {act.kind === "attack"
                ? `${villain.setName} ATACA ${targetPlayer.name}`
                : `${villain.setName} CONSPIRA contra ${targetPlayer.name} (Alter-Ego)`}
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* E1: Spider-Man Spider-Sense (+1 card) */}
          {showSpiderSenseBtn && (
            <button
              onClick={() =>
                onDispatch({
                  type: "USE_COMBAT_INTERRUPT",
                  actorPlayerId: targetPlayer.id,
                  kind: "attack_draw",
                  source: "identity",
                })
              }
              className="flex items-center gap-1 px-3 py-1.5 bg-[#ffde00] hover:bg-[#ffe838] text-black text-xs font-black cursor-pointer"
              title="Interrupció de Spiderman: roba 1 carta en iniciar-se l'atac del Vilà!"
            >
              <Sparkles className="w-3.5 h-3.5 text-red-600" /> 🕷️ Sentido arácnido (+1 carta)
            </button>
          )}
          <button
            onClick={() => onDispatch({ type: "CANCEL_ACTIVATION" })}
            className="p-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer"
            title="Tancar assistent"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Formula + Boost Cards */}
      <div className="flex flex-wrap items-center gap-4 bg-[#09122b] border-2 border-black rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="px-2 py-1 rounded bg-slate-800 text-slate-100 border border-black">
            Base: {act.baseValue}
          </span>
          <span className="text-slate-400">+</span>
          <span className="px-2 py-1 rounded bg-purple-700/60 border border-black text-purple-100">
            Impuls: {anyFaceDown ? "?" : `${revealedBoostSum} ★`}
          </span>
          <span className="text-slate-400">+</span>
          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 border border-black">
            <button
              onClick={() => onDispatch({ type: "UPDATE_ACTIVATION", extraModifierDelta: -1 })}
              className="p-0.5 hover:text-white text-slate-300 cursor-pointer !border-0 !shadow-none"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="text-[#ffde00]">
              Mod: {act.extraModifier >= 0 ? `+${act.extraModifier}` : act.extraModifier}
            </span>
            <button
              onClick={() => onDispatch({ type: "UPDATE_ACTIVATION", extraModifierDelta: 1 })}
              className="p-0.5 hover:text-white text-slate-300 cursor-pointer !border-0 !shadow-none"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
          {(act.preventAllDamage || (act.damageReduction ?? 0) > 0 || (act.threatReduction ?? 0) > 0) && (
            <span className="px-2 py-1 rounded bg-[#16c963] border border-black text-black font-black">
              {act.preventAllDamage
                ? "🛡️ EVITAT (0)"
                : act.kind === "attack"
                ? `🛡️ -${act.damageReduction} prev.`
                : `📋 -${act.threatReduction} amenaça`}
            </span>
          )}
          <span className="text-slate-400">=</span>
          <span className="px-2.5 py-1 rounded bg-[#e62429] border-2 border-black text-white text-sm font-black shadow-[2px_2px_0_#000]">
            {act.kind === "attack" && act.defenseMode === "hero"
              ? `${effectiveAfterPrev} - ${defStat} DEF = ${previewNetDamage} dany`
              : `${previewNetDamage} ${act.kind === "attack" ? "dany" : "amenaça"}`}
          </span>
        </div>

        {/* Boost cards preview */}
        <div className="flex items-center gap-2 ml-auto">
          {boostCards.map((bc) => {
            const info = catalog.byCode.get(bc.code);
            const isCancelled = cancelledBoosts.has(bc.uid);
            const starEffectLog = act.boostEffectLogs?.[bc.uid];
            return (
              <div key={bc.uid} className="flex flex-col items-center gap-0.5 max-w-[125px]">
                <CardVisual
                  card={info}
                  faceDown={bc.faceDown}
                  backStyle="encounter"
                  size="xs"
                  className={isCancelled ? "opacity-40 grayscale" : ""}
                  onClick={() =>
                    bc.faceDown
                      ? onDispatch({ type: "REVEAL_BOOST_CARD", cardUid: bc.uid })
                      : info && onInspectCard?.(info)
                  }
                />
                <span className="text-[10px] font-black text-purple-200">
                  {bc.faceDown
                    ? "Cap per avall"
                    : isCancelled
                    ? "❌ Anul·lat"
                    : `${"★".repeat(info?.boost ?? 0) || "0 ★"}`}
                </span>
                {!bc.faceDown && !isCancelled && starEffectLog && (
                  <span
                    className="px-1.5 py-0.5 rounded bg-amber-400 text-black border border-black text-[9px] font-black text-center leading-tight"
                    title={starEffectLog}
                  >
                    {starEffectLog}
                  </span>
                )}
              </div>
            );
          })}
          <div className="flex flex-col gap-1">
            {anyFaceDown && (
              <button
                onClick={() => onDispatch({ type: "UPDATE_ACTIVATION", revealBoosts: true })}
                className="flex items-center gap-1 px-2.5 py-1 bg-purple-600 hover:bg-purple-500 text-[11px] font-black text-white cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" /> Revelar Impuls
              </button>
            )}
            <button
              onClick={() => onDispatch({ type: "UPDATE_ACTIVATION", addBoost: true })}
              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-purple-200 cursor-pointer"
            >
              +1 Impuls extra
            </button>
          </div>
        </div>
      </div>

      {/* Defense Choice (Attack only) */}
      {act.kind === "attack" && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-black uppercase tracking-wider text-slate-100 flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-[#16c963]" /> Defensa (tria abans de revelar l&apos;impuls):
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() =>
                onDispatch({
                  type: "UPDATE_ACTIVATION",
                  defenseMode: "undefended",
                  defenderPlayerId: undefined,
                  defenderAllyUid: undefined,
                })
              }
              className={`px-3 py-1.5 text-xs font-black cursor-pointer ${
                act.defenseMode === "undefended"
                  ? "bg-[#e62429] text-white"
                  : "bg-slate-900 text-slate-200"
              }`}
            >
              Sense defensa
            </button>

            {readyHeroes.map((hp) => {
              const hCard = catalog.byCode.get(hp.heroCode);
              const hEff = getEffectiveHeroStats(hp, catalog);
              const selected =
                act.defenseMode === "hero" &&
                (act.defenderPlayerId ?? targetPlayer.id) === hp.id;
              return (
                <button
                  key={hp.id}
                  onClick={() =>
                    onDispatch({
                      type: "UPDATE_ACTIVATION",
                      defenseMode: "hero",
                      defenderPlayerId: hp.id,
                      defenderAllyUid: undefined,
                    })
                  }
                  className={`px-3 py-1.5 text-xs font-black cursor-pointer ${
                    selected
                      ? "bg-[#16c963] text-black"
                      : "bg-slate-900 text-emerald-200"
                  }`}
                >
                  🛡️ Defensar amb {hCard?.name ?? hp.name} (DEF {hEff.defense}
                  {hEff.bonusDefense > 0 ? ` [+${hEff.bonusDefense}]` : ""})
                </button>
              );
            })}

            {readyAllies.map(({ player, ally, info }) => {
              const selected =
                act.defenseMode === "ally" && act.defenderAllyUid === ally.uid;
              const allyHpBonus = getEffectiveHeroStats(player, catalog).allyMaxHpBonus;
              const remHp = Math.max(0, (info?.health ?? 2) + allyHpBonus - ally.damage);
              return (
                <button
                  key={ally.uid}
                  onClick={() =>
                    onDispatch({
                      type: "UPDATE_ACTIVATION",
                      defenseMode: "ally",
                      defenderPlayerId: player.id,
                      defenderAllyUid: ally.uid,
                    })
                  }
                  className={`px-3 py-1.5 text-xs font-black cursor-pointer ${
                    selected
                      ? "bg-[#00b4ff] text-black"
                      : "bg-slate-900 text-sky-200"
                  }`}
                >
                  🤝 Bloquejar amb {info?.name} ({remHp} PV)
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* E2 / E4 / E5: Available Combat & Scheme Interrupts Strip */}
      {(dmgPrevOptions.length > 0 || boostCancelOptions.length > 0 || schemePrevOptions.length > 0 || chaosControlPlayers.length > 0) && (
        <div className="rounded-xl bg-[#0d3b26] border-2 border-[#ffde00] p-3 space-y-2 shadow-[0_0_20px_rgba(255,222,0,0.25)]">
          <div className="text-xs font-black uppercase text-[#ffde00] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#16c963]" />
            ⚡ Interrupcions de Defensa disponibles — Juga-les ABANS d&apos;aplicar el resultat!
          </div>
          <div className="flex flex-wrap gap-2">
            {dmgPrevOptions.map((opt) => (
              <div key={`${opt.source}:${opt.inst.uid}`} className="inline-flex items-center gap-0.5">
                <button
                  onClick={() =>
                    triggerOrPay({
                      kind: "prevent_damage",
                      actorPlayerId: opt.player.id,
                      source: opt.source,
                      cardUid: opt.inst.uid,
                      cost: opt.meta.cost,
                    })
                  }
                  className="px-3 py-1.5 bg-[#ffde00] hover:bg-[#ffe838] text-black text-xs font-black cursor-pointer"
                  title={opt.info.text ?? ""}
                >
                  🛡️ {opt.info.name}
                  {opt.source === "hand" ? ` (cost ${opt.meta.cost})` : ""} →{" "}
                  {opt.meta.preventAll
                    ? "Evitar TOT el dany!"
                    : opt.meta.isDefenseBonus
                    ? `+${opt.meta.amount} DEF (-${opt.meta.amount} dany)`
                    : `-${opt.meta.amount} dany`}
                </button>
                {onInspectCard && (
                  <button
                    type="button"
                    onClick={() => onInspectCard(opt.info)}
                    className="p-1.5 bg-slate-900 hover:bg-slate-800 text-sky-300 cursor-pointer"
                    title={`Veure «${opt.info.name}» en gran`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}

            {activeFaceUpBoost &&
              boostCancelOptions.map((opt) => (
                <div key={`boost:${opt.source}:${opt.inst.uid}`} className="inline-flex items-center gap-0.5">
                  <button
                    onClick={() =>
                      triggerOrPay({
                        kind: "cancel_boost",
                        actorPlayerId: opt.player.id,
                        source: opt.source,
                        cardUid: opt.inst.uid,
                        boostCardUid: activeFaceUpBoost.uid,
                        cost: opt.meta.cost,
                      })
                    }
                    className="flex items-center gap-1 px-2.5 py-1.5 bg-purple-400 hover:bg-purple-300 text-black text-xs font-black cursor-pointer"
                    title={opt.info.text ?? ""}
                  >
                    <Ban className="w-3 h-3" /> {opt.info.name}
                    {opt.source === "hand" ? ` (${opt.meta.cost})` : ""} → Anul·lar Impuls!
                  </button>
                  {onInspectCard && (
                    <button
                      type="button"
                      onClick={() => onInspectCard(opt.info)}
                      className="p-1.5 bg-slate-900 hover:bg-slate-800 text-sky-300 cursor-pointer"
                      title={`Veure «${opt.info.name}» en gran`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}

            {activeFaceUpBoost &&
              chaosControlPlayers.map((sw) => (
                <button
                  key={`chaos:${sw.id}`}
                  onClick={() =>
                    onDispatch({
                      type: "USE_CHAOS_CONTROL",
                      playerId: sw.id,
                      boostCardUid: activeFaceUpBoost.uid,
                    })
                  }
                  className="px-2.5 py-1.5 bg-fuchsia-500 hover:bg-fuchsia-400 text-black text-xs font-black cursor-pointer"
                  title="Control del Caos (1/fase): Descarta la carta superior del maço d'encontres i compta les seves icones d'impuls en lloc d'aquesta."
                >
                  🔮 Control del Caos ({sw.name}) → Substituir Impuls!
                </button>
              ))}

            {schemePrevOptions.map((opt, idx) => (
              <div key={`sch:${opt.source}:${opt.inst?.uid ?? idx}`} className="inline-flex items-center gap-0.5">
                <button
                  onClick={() =>
                    triggerOrPay({
                      kind: "reduce_threat",
                      actorPlayerId: opt.player.id,
                      source: opt.source,
                      cardUid: opt.inst?.uid,
                      cost: opt.meta.cost,
                    })
                  }
                  className="px-2.5 py-1.5 bg-[#ffde00] hover:bg-[#ffe838] text-black text-xs font-black cursor-pointer"
                  title={opt.info.text ?? ""}
                >
                  📋 {opt.info.name}
                  {opt.source === "hand" ? ` (cost ${opt.meta.cost})` : ""} →{" "}
                  {opt.meta.preventAll ? "Evitar amenaça!" : `-${opt.meta.amount} amenaça`}
                </button>
                {onInspectCard && (
                  <button
                    type="button"
                    onClick={() => onInspectCard(opt.info)}
                    className="p-1.5 bg-slate-900 hover:bg-slate-800 text-sky-300 cursor-pointer"
                    title={`Veure «${opt.info.name}» en gran`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Mini inline payment picker when an interrupt event costs > 0 */}
          {payingInterrupt && payingActor && payingCardInfo && (
            <div className="pt-2 border-t border-black/50 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-black text-white">
                  Pagant &laquo;{payingCardInfo.name}&raquo; ({payingTotal}/{payingCost} recursos):
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() =>
                      setPayingInterrupt((p) =>
                        p ? { ...p, bonusResources: p.bonusResources + 1 } : null
                      )
                    }
                    className="px-2 py-0.5 bg-slate-900 text-sky-200 text-[10px] font-black cursor-pointer"
                  >
                    +1 Recurs habilitat ({payingInterrupt.bonusResources})
                  </button>
                  <button
                    disabled={payingTotal < payingCost}
                    onClick={() => {
                      onDispatch({
                        type: "USE_COMBAT_INTERRUPT",
                        actorPlayerId: payingInterrupt.actorPlayerId,
                        kind: payingInterrupt.kind,
                        source: payingInterrupt.source,
                        cardUid: payingInterrupt.cardUid,
                        boostCardUid: payingInterrupt.boostCardUid,
                        paymentCardUids: payingInterrupt.paymentUids,
                        bonusResources: payingInterrupt.bonusResources,
                      });
                      setPayingInterrupt(null);
                    }}
                    className="px-2.5 py-0.5 bg-[#ffde00] disabled:opacity-40 text-black text-[10px] font-black cursor-pointer"
                  >
                    Confirmar
                  </button>
                  <button
                    onClick={() => setPayingInterrupt(null)}
                    className="px-2 py-0.5 bg-red-800 text-white text-[10px] font-black cursor-pointer"
                  >
                    Cancel·lar
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {payingActor.hand
                  .filter((c) => c.uid !== payingInterrupt.cardUid)
                  .map((hc) => {
                    const pInfo = catalog.byCode.get(hc.code);
                    const evalRes = getResourceValueForTarget(pInfo, payingCardInfo, payingResCtx);
                    const pr = getCardResources(pInfo);
                    const picked = payingInterrupt.paymentUids.includes(hc.uid);
                    const icons =
                      "⚡".repeat(pr.energy) +
                      "✊".repeat(pr.physical) +
                      "🧠".repeat(pr.mental) +
                      "✨".repeat(pr.wild);
                    return (
                      <div key={hc.uid} className="inline-flex items-center gap-0.5">
                        <button
                          disabled={Boolean(evalRes.blockedReason)}
                          onClick={() =>
                            setPayingInterrupt((p) =>
                              p
                                ? {
                                    ...p,
                                    paymentUids: picked
                                      ? p.paymentUids.filter((x) => x !== hc.uid)
                                      : [...p.paymentUids, hc.uid],
                                  }
                                : null
                            )
                          }
                          className={`px-2 py-0.5 text-[10px] font-black cursor-pointer disabled:opacity-35 ${
                            picked ? "bg-[#ffde00] text-black" : "bg-[#09122b] text-slate-200"
                          }`}
                        >
                          {picked ? "✓ " : ""}
                          {pInfo?.name} ({icons || `+${evalRes.count}`}
                          {evalRes.bonusLabel ? ` ${evalRes.bonusLabel}` : ""})
                        </button>
                        {onInspectCard && pInfo && (
                          <button
                            type="button"
                            onClick={() => onInspectCard(pInfo)}
                            className="p-0.5 bg-slate-900 hover:bg-slate-800 text-sky-300 cursor-pointer"
                            title={`Veure «${pInfo.name}» en gran`}
                          >
                            <Eye className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Step-by-Step Official Resolve CTA: NEVER skip the post-boost interrupt window! */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span className="text-[11px] text-amber-100/90 font-semibold">
          {anyFaceDown
            ? "Pas 1: Tria la defensa (si en vols) i revela la carta d'Impuls abans d'aplicar el resultat."
            : act.kind === "attack" && !act.preventAllDamage
            ? "Pas 2: Revisa si tens interrupcions de defensa (a dalt o a la mà, ex. Voltereta hacia atrás) abans d'aplicar el dany."
            : "Llest per finalitzar aquesta activació."}
        </span>
        {anyFaceDown ? (
          <button
            onClick={() => onDispatch({ type: "UPDATE_ACTIVATION", revealBoosts: true })}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#ffde00] hover:bg-[#ffe838] text-black text-xs font-black cursor-pointer"
          >
            <Eye className="w-4 h-4" /> Pas 1: Revelar Impuls (sense aplicar dany encara)
          </button>
        ) : (
          <button
            onClick={() => onDispatch({ type: "RESOLVE_ACTIVATION" })}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#16c963] hover:bg-[#22df74] text-black text-xs font-black cursor-pointer"
          >
            <Check className="w-4 h-4" />
            {act.kind === "attack"
              ? act.preventAllDamage
                ? "Confirmar (0 dany — EVITAT!) i tancar"
                : `Aplicar ${previewNetDamage} de dany i descartar Impuls`
              : `Sumar +${previewNetDamage} amenaça i descartar Impuls`}
          </button>
        )}
      </div>
    </div>
  );
}
