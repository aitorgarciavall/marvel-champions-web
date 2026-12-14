"use client";

import React, { useState } from "react";
import { ChevronRight, EyeOff, ListChecks } from "lucide-react";
import type { GameState } from "@/types/marvel";
import type { GameAction } from "@/lib/gameEngine";

interface PhaseReferenceBarProps {
  state: GameState;
  controlledPlayerId: string;
  canAdvancePhases: boolean;
  firstPlayerName: string;
  onDispatch: (action: GameAction) => void;
}

export function PhaseReferenceBar({
  state,
  controlledPlayerId,
  canAdvancePhases,
  firstPlayerName,
  onDispatch,
}: PhaseReferenceBarProps) {
  const [hidden, setHidden] = useState(false);
  const [doneVillainSteps, setDoneVillainSteps] = useState<number[]>([]);
  const [lastPhaseKey, setLastPhaseKey] = useState(`${state.round}-${state.phase}`);

  const currentKey = `${state.round}-${state.phase}`;
  if (currentKey !== lastPhaseKey) {
    setLastPhaseKey(currentKey);
    if (doneVillainSteps.length > 0) setDoneVillainSteps([]);
  }

  const markStep = (n: number) => {
    setDoneVillainSteps((prev) => (prev.includes(n) ? prev : [...prev, n]));
  };

  if (hidden) {
    return (
      <div className="shrink-0 bg-slate-950/75 border-b border-slate-800/70 px-3 py-0.5 flex justify-end">
        <button
          onClick={() => setHidden(false)}
          className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 hover:text-sky-300 cursor-pointer"
        >
          <ListChecks className="w-3 h-3" /> Mostrar passos de fase
        </button>
      </div>
    );
  }

  const isPlayerPhase = state.phase === "player";

  const playerSteps = [
    {
      num: 1,
      label: "Jugar cartes i Accions",
      tip: "Juga aliats, millores, suports o esdeveniments pagant el cost; usa accions d'Heroi/Alter-Ego i demana accions als companys.",
    },
    {
      num: 2,
      label: "Atacar / Intervenir / Recuperar",
      tip: "Esgota l'heroi o aliats per atacar enemics, retirar amenaça o recuperar vida (en Alter-Ego).",
    },
    {
      num: 3,
      label: "Canviar forma (1×/ronda)",
      tip: "Opcional: gira Heroi ↔ Alter-Ego un cop per ronda quan et convingui.",
    },
    {
      num: 4,
      label: "Fi de fase (Preparar i Robar)",
      tip: "Descarta cartes que no vulguis, prepara totes les cartes esgotades i roba fins a la mida de mà.",
      onClick: () => onDispatch({ type: "END_PLAYER_PHASE" }),
    },
  ];

  const villainSteps = [
    {
      num: 1,
      label: "1. Amenaça base",
      tip: "Pas 1: Suma l'amenaça per ronda + fitxes d'Acceleració al Pla Principal (clic per aplicar).",
      onClick: () => {
        markStep(1);
        onDispatch({ type: "ADD_ESCALATION_THREAT" });
      },
    },
    {
      num: 2,
      label: "2. Activació Vilà i Sequaços",
      tip: "Pas 2: En ordre de jugador, el Vilà ataca (Heroi) o conspira (Alter-Ego) amb Impuls, i després s'activen els sequaços enfrontats (clic per activar el Vilà).",
      onClick: () => {
        markStep(2);
        onDispatch({ type: "VILLAIN_ACTIVATE", targetPlayerId: controlledPlayerId });
      },
    },
    {
      num: 3,
      label: "3. Repartir Encontres",
      tip: "Pas 3: Reparteix 1 carta d'encontre cap per avall a cada jugador (clic per repartir a tots).",
      onClick: () => {
        markStep(3);
        onDispatch({ type: "DEAL_ENCOUNTER_TO_ALL" });
      },
    },
    {
      num: 4,
      label: "4. Revelar Encontres",
      tip: "Pas 4: En ordre de jugador, cada jugador revela i resol les seves cartes d'encontre cap per avall.",
      onClick: () => markStep(4),
    },
    {
      num: 5,
      label: "5. Passar 1r Jugador",
      tip: "Pas 5: Passa la fitxa de Primer Jugador al següent heroi i comença la nova ronda (clic per avançar).",
      onClick: () => {
        markStep(5);
        onDispatch({ type: "NEXT_ROUND" });
      },
    },
  ];

  return (
    <div
      className={`shrink-0 border-b-[3px] border-black px-3 py-1 flex items-center justify-between gap-2 overflow-x-auto ${
        isPlayerPhase
          ? "bg-[#0e2a66]"
          : "bg-[#6b0f1d]"
      }`}
    >
      <div className="flex items-center gap-1.5 min-w-max">
        <span
          className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 border-2 border-black shadow-[2px_2px_0_#000] -rotate-1 ${
            isPlayerPhase
              ? "bg-[#ffde00] text-black"
              : "bg-[#e62429] text-white"
          }`}
        >
          {isPlayerPhase ? "Fases Jugadors" : "Fases Vilà"}
        </span>

        {isPlayerPhase
          ? playerSteps.map((st, idx) => (
              <React.Fragment key={st.num}>
                {idx > 0 && <ChevronRight className="w-3 h-3 text-slate-600 shrink-0" />}
                {st.onClick ? (
                  <button
                    disabled={!canAdvancePhases}
                    onClick={st.onClick}
                    title={
                      canAdvancePhases
                        ? st.tip
                        : `Només el Primer Jugador (${firstPlayerName}) pot avançar les fases.`
                    }
                    className="text-[11px] font-semibold text-sky-200 hover:text-white bg-sky-500/15 hover:bg-sky-500/30 border border-sky-400/30 rounded-md px-2 py-0.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition"
                  >
                    {st.num}. {st.label}
                  </button>
                ) : (
                  <span
                    title={st.tip}
                    className="text-[11px] text-slate-300 hover:text-white px-1.5 py-0.5 rounded cursor-help transition"
                  >
                    <strong className="text-sky-400">{st.num}.</strong> {st.label}
                  </span>
                )}
              </React.Fragment>
            ))
          : villainSteps.map((st, idx) => {
              const done = doneVillainSteps.includes(st.num);
              const locked = !canAdvancePhases && st.num !== 4;
              return (
                <React.Fragment key={st.num}>
                  {idx > 0 && <ChevronRight className="w-3 h-3 text-slate-600 shrink-0" />}
                  <button
                    disabled={locked}
                    onClick={st.onClick}
                    title={
                      locked
                        ? `Només el Primer Jugador (${firstPlayerName}) pot avançar la Fase del Vilà.`
                        : st.tip
                    }
                    className={`text-[11px] font-semibold rounded-md px-2 py-0.5 border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition ${
                      done
                        ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-300 line-through opacity-75"
                        : "bg-red-500/15 hover:bg-red-500/30 border-red-400/30 text-red-100 hover:text-white"
                    }`}
                  >
                    {done ? "✓ " : ""}
                    {st.label}
                  </button>
                </React.Fragment>
              );
            })}
        {!canAdvancePhases && (
          <span className="ml-2 px-2 py-0.5 rounded bg-black/50 border border-amber-400/50 text-[10px] font-black text-amber-200">
            👑 Control de fases: {firstPlayerName}
          </span>
        )}
      </div>

      <button
        onClick={() => setHidden(true)}
        className="text-slate-500 hover:text-slate-300 p-0.5 cursor-pointer shrink-0"
        title="Amagar guia de fases"
      >
        <EyeOff className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
