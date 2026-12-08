"use client";

import React from "react";
import { CheckCircle2, Circle, GraduationCap, X, Trophy } from "lucide-react";

export interface PracticeProgress {
  flippedToHero: boolean;
  playedOrSpentCard: boolean;
  damagedVillain: boolean;
  endedPlayerPhase: boolean;
  addedEscalationThreat: boolean;
  testedEncounterOrBoost: boolean;
  startedNextRound: boolean;
}

interface GuidedPracticeBarProps {
  progress: PracticeProgress;
  onDismiss: () => void;
}

const MISSIONS: { key: keyof PracticeProgress; title: string; hint: string }[] = [
  {
    key: "flippedToHero",
    title: "Gira a Heroi",
    hint: "Prem el botó lila «Heroi» sota Peter Parker per convertir-te en Spider-Man.",
  },
  {
    key: "playedOrSpentCard",
    title: "Juga o gasta una carta",
    hint: "A la barra inferior (la teva mà), prem «Jugar» o «Rec» en qualsevol carta.",
  },
  {
    key: "damagedVillain",
    title: "Ataca el vilà",
    hint: "Fes clic a la carta de Spider-Man per esgotar-la i prem «-1» o «-5» a la vida de Rhino.",
  },
  {
    key: "endedPlayerPhase",
    title: "Acaba la Fase dels Jugadors",
    hint: "Prem el botó blau «Fi Fase Jugadors» a la barra superior per preparar cartes i reposar mà.",
  },
  {
    key: "addedEscalationThreat",
    title: "Afegeix amenaça del Vilà",
    hint: "A la barra superior, prem «+Amenaça (Pas 1)» per sumar l'amenaça automàtica de la ronda.",
  },
  {
    key: "testedEncounterOrBoost",
    title: "Prova Impuls o Encontre",
    hint: "Al maço d'encontres (dalt a la dreta), prem «+ Carta Impuls» o «Revelar Ara».",
  },
  {
    key: "startedNextRound",
    title: "Passa a la Ronda 2",
    hint: "Prem «Següent Ronda» a la barra superior per iniciar el nou torn!",
  },
];

export function GuidedPracticeBar({ progress, onDismiss }: GuidedPracticeBarProps) {
  const completedCount = MISSIONS.filter((m) => progress[m.key]).length;
  const allDone = completedCount === MISSIONS.length;
  const currentMission = MISSIONS.find((m) => !progress[m.key]);

  return (
    <div className="bg-gradient-to-r from-emerald-950/90 via-slate-900/95 to-sky-950/90 border border-emerald-500/45 rounded-2xl p-3.5 shadow-xl space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
            {allDone ? <Trophy className="w-4 h-4 text-amber-300" /> : <GraduationCap className="w-4 h-4" />}
          </div>
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-emerald-300">
              {allDone
                ? "Tutorial completat! Ja domines el tauler"
                : `Pràctica Guiada (${completedCount}/${MISSIONS.length})`}
            </div>
            <p className="text-xs sm:text-sm text-white font-semibold">
              {allDone
                ? "Pots continuar jugant aquesta partida contra Rhino o tornar a l'inici per crear una sala amb amics."
                : `Següent pas: ${currentMission?.hint}`}
            </p>
          </div>
        </div>

        <button
          onClick={onDismiss}
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-[11px] font-bold text-slate-300 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" /> Amagar guia
        </button>
      </div>

      {/* Interactive pills */}
      <div className="flex flex-wrap gap-1.5">
        {MISSIONS.map((m, idx) => {
          const done = progress[m.key];
          const isCurrent = currentMission?.key === m.key;
          return (
            <span
              key={m.key}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                done
                  ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-200 line-through opacity-80"
                  : isCurrent
                  ? "bg-sky-500/25 border-sky-400 text-white shadow shadow-sky-500/25"
                  : "bg-slate-950/60 border-slate-800 text-slate-500"
              }`}
            >
              {done ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Circle className="w-3.5 h-3.5" />
              )}
              {idx + 1}. {m.title}
            </span>
          );
        })}
      </div>
    </div>
  );
}
