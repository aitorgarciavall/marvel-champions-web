"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Zap,
  Check,
  Swords,
  Waves,
  ShieldAlert,
  ShieldCheck,
  FileWarning,
  Eye,
} from "lucide-react";
import type { CardData, GameState, PlayerState, RevealedEncounterAlert } from "@/types/marvel";
import {
  canCardCancelRevealedEncounter,
  cleanCardText,
  getCardImageUrl,
  getCardResources,
  getResourceValueForTarget,
  type CardCatalogIndex,
} from "@/lib/cards";
import { buildResourceEvalContext, poolTotal } from "@/lib/gameEngine";

interface RevealedEncounterModalProps {
  alert: RevealedEncounterAlert | null | undefined;
  state: GameState;
  catalog: CardCatalogIndex;
  players: PlayerState[];
  controlledPlayerId: string;
  alreadyDeployedNemesis?: boolean;
  onDismiss: () => void;
  onResolveAutoEffect?: () => void;
  onDeployNemesis: (playerId: string) => void;
  onTriggerSurge: (playerId: string) => void;
  onTriggerQuickstrike: (playerId: string, minionUid: string) => void;
  onTriggerVillainAttack: (playerId: string) => void;
  onTriggerVillainScheme: (playerId: string) => void;
  onCancelWithInterrupt: (payload: {
    actorPlayerId: string;
    source: "hand" | "playArea";
    interruptCardUid: string;
    paymentCardUids: string[];
    bonusResources: number;
    freePlay?: boolean;
  }) => void;
  onInspectCard?: (card: CardData) => void;
}

export function RevealedEncounterModal({
  alert,
  state,
  catalog,
  players,
  controlledPlayerId,
  alreadyDeployedNemesis,
  onDismiss,
  onResolveAutoEffect,
  onDeployNemesis,
  onTriggerSurge,
  onTriggerQuickstrike,
  onTriggerVillainAttack,
  onTriggerVillainScheme,
  onCancelWithInterrupt,
  onInspectCard,
}: RevealedEncounterModalProps) {
  const [selectedInterruptKey, setSelectedInterruptKey] = useState<string | null>(null);
  const [paymentUids, setPaymentUids] = useState<string[]>([]);
  const [bonusResources, setBonusResources] = useState(0);
  const [lastAlertId, setLastAlertId] = useState<string | null>(null);

  if (alert && alert.id !== lastAlertId) {
    setLastAlertId(alert.id);
    setSelectedInterruptKey(null);
    setPaymentUids([]);
    setBonusResources(0);
  }

  if (!alert) return null;
  const card = catalog.byCode.get(alert.code);
  if (!card) return null;

  const imgUrl = getCardImageUrl(card);
  const affectedPlayer = players.find((p) => p.id === alert.playerId);
  const isAlterEgo =
    alert.playerWasAlterEgo !== undefined
      ? alert.playerWasAlterEgo
      : Boolean(affectedPlayer?.isAlterEgo);

  // Find eligible Interrupt cards in players' hands (respecting Peril: only affected player!)
  const candidatePlayers = alert.hasPeril
    ? players.filter((p) => p.id === alert.playerId)
    : [
        ...players.filter((p) => p.id === controlledPlayerId),
        ...players.filter((p) => p.id !== controlledPlayerId),
      ];

  // E3: Find eligible Interrupt cards BOTH in hand (events) AND in playArea (Black Widow ally, Grappling Hook, Spycraft...)
  const availableInterrupts = candidatePlayers.flatMap((p) => [
    ...p.hand
      .map((hc) => {
        const info = catalog.byCode.get(hc.code);
        const meta = canCardCancelRevealedEncounter(info, card, p.isAlterEgo, "hand");
        return meta.canCancel
          ? { player: p, source: "hand" as const, inst: hc, info, meta }
          : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    ...p.playArea
      .map((pc) => {
        const info = catalog.byCode.get(pc.code);
        const meta = canCardCancelRevealedEncounter(info, card, p.isAlterEgo, "playArea");
        if (!meta.canCancel) return null;
        if (meta.requiresExhaust && pc.exhausted) return null;
        return { player: p, source: "playArea" as const, inst: pc, info, meta };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x)),
  ]);

  const activeInterrupt =
    availableInterrupts.find(
      (x) => `${x.player.id}:${x.source}:${x.inst.uid}` === selectedInterruptKey
    ) ?? availableInterrupts[0];

  const interruptBaseCost =
    activeInterrupt?.source === "hand"
      ? activeInterrupt.info?.cost ?? 0
      : activeInterrupt?.meta.extraCost ?? 0;
  const interruptCost = activeInterrupt?.info
    ? Math.max(
        0,
        interruptBaseCost -
          (activeInterrupt.source === "hand"
            ? activeInterrupt.player.nextCardCostDiscount ?? 0
            : 0)
      )
    : 0;
  const interruptResCtx = activeInterrupt
    ? buildResourceEvalContext(state, activeInterrupt.player, catalog)
    : undefined;
  const interruptPool = activeInterrupt ? poolTotal(activeInterrupt.player.resourcePool) : 0;
  const selectedPayTotal = activeInterrupt
    ? paymentUids.reduce((sum, u) => {
        const inst = activeInterrupt.player.hand.find((c) => c.uid === u);
        if (!inst) return sum;
        const pInfo = catalog.byCode.get(inst.code);
        return sum + getResourceValueForTarget(pInfo, activeInterrupt.info, interruptResCtx).count;
      }, 0)
    : 0;
  const totalPaid = interruptPool + selectedPayTotal + bonusResources;
  const canPayInterrupt = Boolean(activeInterrupt && totalPaid >= interruptCost);

  const togglePayCard = (uid: string) => {
    setPaymentUids((prev) =>
      prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onDismiss}
    >
      <div
        className="comic-panel max-w-3xl w-full bg-[#121f45] rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left: Encounter Card Art */}
        <div className="md:col-span-5 bg-[#09122b] flex items-center justify-center p-5 border-b md:border-b-0 md:border-r-[3px] border-black">
          {imgUrl ? (
            <img
              src={imgUrl}
              alt={card.name}
              referrerPolicy="no-referrer"
              onClick={() => onInspectCard?.(card)}
              title="Clic per inspeccionar en gran"
              className="max-h-80 rounded-xl border-2 border-black shadow-[5px_5px_0_#000] object-contain cursor-pointer hover:scale-[1.02] transition"
            />
          ) : (
            <div className="w-56 h-72 rounded-xl bg-orange-950/60 border-2 border-black flex items-center justify-center text-sm text-orange-200 p-4 text-center">
              {card.name}
            </div>
          )}
        </div>

        {/* Right: Details + Interrupt Window + Form-Specific Actions */}
        <div className="md:col-span-7 p-5 flex flex-col justify-between gap-4 overflow-y-auto">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#ffde00] border-2 border-black text-black text-[11px] font-black uppercase shadow-[2px_2px_0_#000]">
                <AlertTriangle className="w-3.5 h-3.5 text-red-600" /> Encontre · {alert.playerName}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 border-2 border-black text-[10px] font-black uppercase shadow-[2px_2px_0_#000] ${
                  isAlterEgo ? "bg-indigo-600 text-white" : "bg-[#1565ff] text-white"
                }`}
              >
                {isAlterEgo ? "🧑 Forma: Alter-Ego" : "🦸 Forma: Heroi"}
              </span>
              {alert.hasPeril && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#e62429] border-2 border-black text-white text-[10px] font-black uppercase shadow-[2px_2px_0_#000]">
                  <ShieldAlert className="w-3.5 h-3.5" /> Perill
                </span>
              )}
              {alert.hasSurge && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-400 border-2 border-black text-black text-[10px] font-black uppercase shadow-[2px_2px_0_#000]">
                  <Waves className="w-3.5 h-3.5" /> Onada (+1 carta)
                </span>
              )}
            </div>

            <div>
              <h3 className="text-2xl text-[#ffde00] leading-tight">{card.name}</h3>
              {card.real_name && card.real_name !== card.name && (
                <p className="text-xs text-slate-300">{card.real_name}</p>
              )}
              <p className="text-xs uppercase font-black text-orange-300 mt-0.5">
                {card.type_name} {card.traits ? `· ${card.traits}` : ""}
              </p>
            </div>

            {alert.hasPeril && (
              <div className="rounded-xl bg-red-950/80 border-2 border-black px-3 py-2 text-[11px] text-red-100 font-bold">
                🚫 <strong>Perill:</strong> Els altres jugadors no et poden ajudar mentre resols aquesta carta.
              </div>
            )}

            <div className="rounded-xl bg-[#09122b] border-2 border-black p-3.5 text-sm text-slate-100 whitespace-pre-line leading-relaxed">
              {cleanCardText(card.text) || "Resol l'efecte d'aquesta carta."}
            </div>

            {alert.hasAutoEffect && alert.autoEffectSummary && (
              <div className="rounded-xl bg-amber-950/70 border-2 border-[#ffde00] px-3 py-2 text-xs text-amber-100 font-bold flex items-center gap-2">
                <Zap className="w-4 h-4 text-[#ffde00] shrink-0" />
                <span>
                  <strong className="text-[#ffde00]">Automatització llesta:</strong>{" "}
                  {alert.autoEffectSummary}
                  {activeInterrupt ? " (pots anul·lar-ho primer a dalt!)" : ""}
                </span>
              </div>
            )}

            {/* INTERRUPT CANCEL WINDOW (Enhanced Spider-Sense, Get Behind Me!, Warp Reality...) */}
            {activeInterrupt && activeInterrupt.info && (
              <div className="rounded-xl bg-[#0d3b26] border-2 border-black p-3 space-y-2.5 shadow-[4px_4px_0_#000]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-black text-[#ffde00] flex-wrap">
                    <ShieldCheck className="w-4 h-4 text-[#16c963]" />
                    <span>
                      ⚡ INTERRUPCIÓ ({activeInterrupt.source === "playArea" ? "EN JOC" : "A LA MÀ"}): &laquo;
                      {activeInterrupt.info.name}&raquo; (Cost {interruptCost})
                    </span>
                    {onInspectCard && (
                      <button
                        type="button"
                        onClick={() => onInspectCard(activeInterrupt.info!)}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-sky-300 text-[10px] font-bold cursor-pointer"
                        title={`Veure «${activeInterrupt.info.name}» en gran`}
                      >
                        <Eye className="w-3 h-3" /> Veure
                      </button>
                    )}
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-black border border-black ${
                      canPayInterrupt
                        ? "bg-[#16c963] text-black"
                        : "bg-[#e62429] text-white"
                    }`}
                  >
                    Pagat: {totalPaid} / {interruptCost}
                  </span>
                </div>

                {availableInterrupts.length > 1 && (
                  <div className="flex flex-wrap gap-1.5">
                    {availableInterrupts.map((opt) => {
                      const key = `${opt.player.id}:${opt.source}:${opt.inst.uid}`;
                      const isSel =
                        `${activeInterrupt.player.id}:${activeInterrupt.source}:${activeInterrupt.inst.uid}` ===
                        key;
                      return (
                        <div key={key} className="inline-flex items-center gap-0.5">
                          <button
                            onClick={() => {
                              setSelectedInterruptKey(key);
                              setPaymentUids([]);
                              setBonusResources(0);
                            }}
                            className={`px-2 py-1 text-[10px] font-black cursor-pointer ${
                              isSel
                                ? "bg-[#ffde00] text-black"
                                : "bg-slate-900 text-slate-200"
                            }`}
                          >
                            {opt.info?.name} ({opt.source === "playArea" ? "taula" : "mà"})
                          </button>
                          {onInspectCard && opt.info && (
                            <button
                              type="button"
                              onClick={() => onInspectCard(opt.info!)}
                              className="p-1 bg-slate-900 hover:bg-slate-800 text-sky-300 cursor-pointer"
                              title={`Veure «${opt.info.name}» en gran`}
                            >
                              <Eye className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <p className="text-[11px] text-emerald-100 leading-snug">
                  {cleanCardText(activeInterrupt.info.text)}
                </p>

                {/* Payment card picker directly inside the modal! */}
                {interruptCost > 0 && interruptPool < interruptCost && (
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-black uppercase text-emerald-200">
                      Tria cartes de la teva mà per pagar el cost ({interruptCost}):
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {activeInterrupt.player.hand
                        .filter(
                          (c) =>
                            activeInterrupt.source !== "hand" ||
                            c.uid !== activeInterrupt.inst.uid
                        )
                        .map((hc) => {
                          const pInfo = catalog.byCode.get(hc.code);
                          const val = getResourceValueForTarget(
                            pInfo,
                            activeInterrupt.info,
                            interruptResCtx
                          );
                          const res = getCardResources(pInfo);
                          const picked = paymentUids.includes(hc.uid);
                          const icons =
                            "⚡".repeat(res.energy) +
                            "✊".repeat(res.physical) +
                            "🧠".repeat(res.mental) +
                            "✨".repeat(res.wild);
                          return (
                            <div key={hc.uid} className="inline-flex items-center gap-0.5">
                              <button
                                disabled={Boolean(val.blockedReason)}
                                onClick={() => togglePayCard(hc.uid)}
                                className={`px-2 py-1 text-[10px] font-black cursor-pointer disabled:opacity-35 ${
                                  picked
                                    ? "bg-[#ffde00] text-black"
                                    : "bg-[#09122b] text-slate-200 hover:bg-slate-800"
                                }`}
                              >
                                {picked ? "✓ " : ""}
                                {pInfo?.name ?? hc.code} ({icons || `+${val.count}`}
                                {val.bonusLabel ? ` ${val.bonusLabel}` : ""})
                              </button>
                              {onInspectCard && pInfo && (
                                <button
                                  type="button"
                                  onClick={() => onInspectCard(pInfo)}
                                  className="p-1 bg-slate-900 hover:bg-slate-800 text-sky-300 cursor-pointer"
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

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    onClick={() => setBonusResources((n) => n + 1)}
                    className="px-2 py-1 bg-slate-900 hover:bg-slate-800 text-sky-200 text-[10px] font-black cursor-pointer"
                    title="Afegir +1 recurs d'una habilitat en joc (ex: Lanzarredes, Quintransporte...)"
                  >
                    +1 Recurs habilitat ({bonusResources})
                  </button>
                  <button
                    disabled={!canPayInterrupt}
                    onClick={() =>
                      onCancelWithInterrupt({
                        actorPlayerId: activeInterrupt.player.id,
                        source: activeInterrupt.source,
                        interruptCardUid: activeInterrupt.inst.uid,
                        paymentCardUids: paymentUids,
                        bonusResources,
                      })
                    }
                    className="px-3.5 py-1.5 bg-[#16c963] hover:bg-[#22df74] disabled:opacity-40 disabled:cursor-not-allowed text-black text-xs font-black cursor-pointer"
                  >
                    🛡️ Jugar &laquo;{activeInterrupt.info.name}&raquo; i ANUL·LAR!
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Resolution Action Buttons (Form-Aware!) */}
          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t-2 border-black">
            {alert.hasAutoEffect && onResolveAutoEffect && (
              <button
                onClick={onResolveAutoEffect}
                className="flex items-center gap-1.5 px-4 py-2 bg-[#ffde00] hover:bg-[#ffe838] text-black text-xs font-black cursor-pointer shadow-[3px_3px_0_#000]"
                title={alert.autoEffectSummary}
              >
                <Zap className="w-4 h-4 text-red-600" /> ⚡ Aplicar efecte i tancar
              </button>
            )}
            {alert.isShadowOfThePast && !alreadyDeployedNemesis && (
              <button
                onClick={() => onDeployNemesis(alert.playerId)}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-purple-600 hover:bg-purple-500 text-white text-xs font-black cursor-pointer"
              >
                <Zap className="w-4 h-4" /> Desplegar Arxienemic!
              </button>
            )}
            {alert.quickstrikeMinionUid && (
              <button
                onClick={() => {
                  onTriggerQuickstrike(alert.playerId, alert.quickstrikeMinionUid!);
                  onDismiss();
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-[#e62429] hover:bg-red-500 text-white text-xs font-black cursor-pointer"
              >
                <Swords className="w-4 h-4" /> Resoldre Assalt Ràpid
              </button>
            )}
            {!alert.hasAutoEffect && alert.triggersVillainAttack && (
              <button
                onClick={() => {
                  onDismiss();
                  onTriggerVillainAttack(alert.playerId);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-[#e62429] hover:bg-red-500 text-white text-xs font-black cursor-pointer"
              >
                <Swords className="w-4 h-4" /> Resoldre Atac del Vilà!
              </button>
            )}
            {!alert.hasAutoEffect && alert.triggersVillainScheme && (
              <button
                onClick={() => {
                  onDismiss();
                  onTriggerVillainScheme(alert.playerId);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-black text-xs font-black cursor-pointer"
              >
                <FileWarning className="w-4 h-4" /> Resoldre Conspiració del Vilà!
              </button>
            )}
            {alert.hasSurge && !alert.hasAutoEffect && (
              <button
                onClick={() => {
                  onDismiss();
                  onTriggerSurge(alert.playerId);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-[#ffde00] hover:bg-[#ffe838] text-black text-xs font-black cursor-pointer"
              >
                <Waves className="w-4 h-4" /> Revelar carta d&apos;Onada
              </button>
            )}
            <button
              onClick={onDismiss}
              className="flex items-center gap-1.5 px-4 py-2 bg-orange-500 hover:bg-orange-400 text-black text-xs font-black cursor-pointer"
            >
              <Check className="w-4 h-4" /> {alert.hasAutoEffect ? "Tancar sense aplicar" : "Entesos"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
