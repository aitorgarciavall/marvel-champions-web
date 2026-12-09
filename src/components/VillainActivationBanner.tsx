"use client";

import React from "react";
import { Swords, AlertTriangle, Shield, Eye, Plus, Minus, Check, X } from "lucide-react";
import type { GameState } from "@/types/marvel";
import {
  countGlobalAmplifyIcons,
  getEffectiveHeroStats,
  type GameAction,
} from "@/lib/gameEngine";
import type { CardCatalogIndex } from "@/lib/cards";
import { CardVisual } from "@/components/CardVisual";

interface VillainActivationBannerProps {
  state: GameState;
  catalog: CardCatalogIndex;
  onDispatch: (action: GameAction) => void;
}

export function VillainActivationBanner({
  state,
  catalog,
  onDispatch,
}: VillainActivationBannerProps) {
  const act = state.pendingActivation;
  const villain = state.villain;
  if (!act || !villain) return null;

  const targetPlayer = state.players.find((p) => p.id === act.targetPlayerId);
  if (!targetPlayer) return null;

  const boostCards = villain.boostCards.filter((bc) => act.boostCardUids.includes(bc.uid));
  const anyFaceDown = boostCards.some((bc) => bc.faceDown);
  const amplifyPerBoost = countGlobalAmplifyIcons(state, catalog);
  const revealedBoostSum = boostCards.reduce(
    (sum, bc) =>
      sum + (bc.faceDown ? 0 : (catalog.byCode.get(bc.code)?.boost ?? 0) + amplifyPerBoost),
    0
  );
  const previewTotal = Math.max(0, act.baseValue + revealedBoostSum + act.extraModifier);

  // Eligible defending heroes (any ready Hero in play!)
  const readyHeroes = state.players.filter((p) => !p.isAlterEgo && !p.identityExhausted);
  // Eligible defending allies (any ready Ally in play across all players!)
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
  const previewNetDamage =
    act.kind === "attack" && act.defenseMode === "hero"
      ? Math.max(0, previewTotal - defStat)
      : previewTotal;

  return (
    <div
      className={`rounded-2xl border-2 p-4 shadow-2xl space-y-3 ${
        act.kind === "attack"
          ? "bg-gradient-to-r from-red-950/95 via-slate-900/95 to-rose-950/90 border-red-500/80"
          : "bg-gradient-to-r from-amber-950/95 via-slate-900/95 to-orange-950/90 border-amber-400/80"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {act.kind === "attack" ? (
            <Swords className="w-5 h-5 text-red-400" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-amber-400" />
          )}
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-slate-300">
              Resolució Assistida del Vilà
            </div>
            <h3 className="text-base font-black text-white">
              {act.kind === "attack"
                ? `${villain.setName} ATACA ${targetPlayer.name}`
                : `${villain.setName} CONSPIRA contra ${targetPlayer.name} (Alter-Ego)`}
            </h3>
          </div>
        </div>

        <button
          onClick={() => onDispatch({ type: "CANCEL_ACTIVATION" })}
          className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-300 cursor-pointer"
          title="Tancar assistent"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Formula + Boost Cards */}
      <div className="flex flex-wrap items-center gap-4 bg-slate-950/70 border border-slate-800 rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="px-2 py-1 rounded-lg bg-slate-800 text-slate-200">
            Base: {act.baseValue}
          </span>
          <span className="text-slate-500">+</span>
          <span className="px-2 py-1 rounded-lg bg-purple-500/20 border border-purple-400/40 text-purple-200">
            Impuls: {anyFaceDown ? "?" : `${revealedBoostSum} ★`}
          </span>
          <span className="text-slate-500">+</span>
          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-800">
            <button
              onClick={() => onDispatch({ type: "UPDATE_ACTIVATION", extraModifierDelta: -1 })}
              className="p-0.5 hover:text-white text-slate-300 cursor-pointer"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="text-amber-300">Mod: {act.extraModifier >= 0 ? `+${act.extraModifier}` : act.extraModifier}</span>
            <button
              onClick={() => onDispatch({ type: "UPDATE_ACTIVATION", extraModifierDelta: 1 })}
              className="p-0.5 hover:text-white text-slate-300 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
          <span className="text-slate-500">=</span>
          <span className="px-2.5 py-1 rounded-lg bg-red-600/35 border border-red-400/60 text-white text-sm font-black">
            {act.kind === "attack" && act.defenseMode === "hero"
              ? `${previewTotal} - ${defStat} DEF = ${previewNetDamage} dany`
              : `${previewTotal} ${act.kind === "attack" ? "dany" : "amenaça"}`}
          </span>
        </div>

        {/* Boost cards preview */}
        <div className="flex items-center gap-2 ml-auto">
          {boostCards.map((bc) => {
            const info = catalog.byCode.get(bc.code);
            return (
              <div key={bc.uid} className="flex flex-col items-center gap-0.5">
                <CardVisual
                  card={info}
                  faceDown={bc.faceDown}
                  backStyle="encounter"
                  size="xs"
                  onClick={() =>
                    bc.faceDown && onDispatch({ type: "REVEAL_BOOST_CARD", cardUid: bc.uid })
                  }
                />
                <span className="text-[10px] font-black text-purple-200">
                  {bc.faceDown ? "Cap per avall" : `${"★".repeat(info?.boost ?? 0) || "0 ★"}`}
                </span>
              </div>
            );
          })}
          <div className="flex flex-col gap-1">
            {anyFaceDown && (
              <button
                onClick={() => onDispatch({ type: "UPDATE_ACTIVATION", revealBoosts: true })}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-[11px] font-bold text-white cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" /> Revelar Impuls
              </button>
            )}
            <button
              onClick={() => onDispatch({ type: "UPDATE_ACTIVATION", addBoost: true })}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-purple-200 cursor-pointer"
            >
              +1 Impuls extra
            </button>
          </div>
        </div>
      </div>

      {/* Defense Choice (Attack only) */}
      {act.kind === "attack" && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-emerald-400" /> Defensa (tria abans de revelar l&apos;impuls):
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
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                act.defenseMode === "undefended"
                  ? "bg-red-600/40 border-red-400 text-white"
                  : "bg-slate-900/80 border-slate-700 text-slate-300 hover:text-white"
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
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                    selected
                      ? "bg-emerald-600/45 border-emerald-400 text-white"
                      : "bg-slate-900/80 border-slate-700 text-emerald-200 hover:border-emerald-500/60"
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
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                    selected
                      ? "bg-sky-600/45 border-sky-400 text-white"
                      : "bg-slate-900/80 border-slate-700 text-sky-200 hover:border-sky-500/60"
                  }`}
                >
                  🤝 Bloquejar amb {info?.name} ({remHp} PV)
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Resolve CTA */}
      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          onClick={() => onDispatch({ type: "RESOLVE_ACTIVATION" })}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow-lg cursor-pointer"
        >
          <Check className="w-4 h-4" />
          {anyFaceDown
            ? "Revelar Impuls i Aplicar Resolució"
            : act.kind === "attack"
            ? `Aplicar ${previewNetDamage} de dany i descartar Impuls`
            : `Sumar +${previewTotal} amenaça i descartar Impuls`}
        </button>
      </div>
    </div>
  );
}
