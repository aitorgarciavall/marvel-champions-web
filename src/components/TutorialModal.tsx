"use client";

import React, { useState } from "react";
import {
  X,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Users,
  Download,
  Shield,
  Swords,
  FastForward,
  Play,
  CheckCircle2,
  MousePointerClick,
  RotateCw,
  AlertTriangle,
} from "lucide-react";

interface TutorialModalProps {
  open: boolean;
  onClose: () => void;
  onStartGuidedPractice?: () => void;
  inGame?: boolean;
}

interface TutorialStep {
  badge: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  accent: string;
  bullets: { label: string; detail: string }[];
  tip: string;
  visual: React.ReactNode;
}

const STEPS: TutorialStep[] = [
  {
    badge: "Pas 1 de 6 · Benvinguda",
    title: "Com funciona Marvel Champions Web",
    subtitle:
      "Aquesta plataforma és un tauler virtual cooperatiu: gestiona cartes, vida, amenaça, torns i multijugador mentre tu prens les decisions tàctiques com a la taula real.",
    icon: <Sparkles className="w-6 h-6 text-amber-300" />,
    accent: "from-amber-500/20 to-red-600/20 border-amber-500/40",
    bullets: [
      {
        label: "Totes les cartes reals",
        detail: "Més de 4.700 cartes oficials sincronitzades amb MarvelCDB (herois, aspectes, vilans i conjunts modulars).",
      },
      {
        label: "Flexibilitat total de taula",
        detail: "Com que Marvel Champions té centenars d'excepcions, el tauler automatitza el més pesat (barrejar, robar, escalar vida/amenaça, classificar encontres) però et deixa llibertat total per ajustar qualsevol valor.",
      },
      {
        label: "Mode Pràctica Guiada",
        detail: "En qualsevol moment pots prémer el botó verd de sota per provar una partida real (Spider-Man vs Rhino) amb una llista interactiva que et guiarà clic a clic.",
      },
    ],
    tip: "Passa el ratolí per sobre de qualsevol carta (o fes-hi clic) per llegir-la en gran sense sortir de la partida.",
    visual: (
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-xl bg-red-950/50 border border-red-500/40 p-3">
          <Swords className="w-5 h-5 text-red-400 mx-auto mb-1" />
          <div className="font-black text-white">Zona Vilà</div>
          <div className="text-[10px] text-slate-400">Vida, Pla Principal i Encontres</div>
        </div>
        <div className="rounded-xl bg-sky-950/50 border border-sky-500/40 p-3">
          <Shield className="w-5 h-5 text-sky-400 mx-auto mb-1" />
          <div className="font-black text-white">Tauler Herois</div>
          <div className="text-[10px] text-slate-400">Identitat, Aliats i Millores</div>
        </div>
        <div className="rounded-xl bg-emerald-950/50 border border-emerald-500/40 p-3">
          <MousePointerClick className="w-5 h-5 text-emerald-400 mx-auto mb-1" />
          <div className="font-black text-white">La teva Mà</div>
          <div className="text-[10px] text-slate-400">Privada a la barra inferior</div>
        </div>
      </div>
    ),
  },
  {
    badge: "Pas 2 de 6 · Multijugador",
    title: "Jugar sol, a 2 mans o amb amics en línia",
    subtitle:
      "Pots jugar d'1 a 4 jugadors sense registrar-te ni crear cap compte. Les sales es connecten en temps real.",
    icon: <Users className="w-6 h-6 text-sky-300" />,
    accent: "from-sky-500/20 to-indigo-600/20 border-sky-500/40",
    bullets: [
      {
        label: "Crear una sala",
        detail: "Prem «Crear Sala Nova» i obtindràs un codi de 6 lletres (ex: X7K2P9) i un botó per copiar l'enllaç directe.",
      },
      {
        label: "Convidar amics",
        detail: "Envia'ls l'enllaç o el codi. Quan entrin, apareixeran al Lobby i podran triar el seu propi heroi i maço.",
      },
      {
        label: "Jugar sol a 2 mans",
        detail: "Al Lobby, prem «+ Afegir Heroi Local» per controlar dos o més herois des del mateix navegador i alternar entre ells amb les pestanyes.",
      },
    ],
    tip: "Vols provar el multijugador tu sol? Copia l'enllaç de la sala i obre'l en una segona pestanya del navegador!",
    visual: (
      <div className="flex flex-wrap items-center justify-center gap-2 bg-slate-950/80 border border-slate-800 rounded-xl p-3">
        <span className="px-3 py-1 rounded-lg bg-slate-900 border border-slate-700 font-mono text-sm font-black tracking-widest text-white">
          X7K2P9
        </span>
        <span className="px-2.5 py-1 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-200 text-xs font-bold">
          Copiar enllaç d&apos;invitació
        </span>
        <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
          ● 2 en línia
        </span>
      </div>
    ),
  },
  {
    badge: "Pas 3 de 6 · Escenari i Maços",
    title: "Triar Vilà i importar maços de MarvelCDB",
    subtitle:
      "Al Lobby configures la partida abans de prémer «Començar Partida!».",
    icon: <Download className="w-6 h-6 text-emerald-300" />,
    accent: "from-emerald-500/20 to-teal-600/20 border-emerald-500/40",
    bullets: [
      {
        label: "Vilà, Dificultat i Modular",
        detail: "L'amfitrió tria el vilà (Rhino, Klaw, Ultron o qualsevol expansió), Estàndard/Expert i el conjunt modular. El maço d'encontres es munta automàticament amb les obligacions!",
      },
      {
        label: "Maços ràpids de 40 cartes",
        detail: "Tria un dels 5 herois inicials o qualsevol heroi + aspecte (Justícia, Agressivitat, Lideratge o Protecció) i el sistema crea un maço jugable a l'instant.",
      },
      {
        label: "Importar des de MarvelCDB",
        detail: "Busca un maço públic a marvelcdb.com, copia la URL (o el número d'ID, ex: 1) i enganxa'l al camp «Importar MarvelCDB».",
      },
    ],
    tip: "Com a les regles oficials, tots els herois comencen la partida per la cara d'Alter-Ego amb la mà inicial ja robada.",
    visual: (
      <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 space-y-2 text-xs">
        <div className="flex items-center gap-2">
          <div className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-400 font-mono truncate">
            https://marvelcdb.com/decklist/view/1
          </div>
          <span className="px-2.5 py-1.5 rounded-lg bg-amber-500/25 border border-amber-400/50 text-amber-200 font-bold shrink-0">
            Importar
          </span>
        </div>
        <div className="text-[11px] text-emerald-300 font-semibold">
          ✓ Black Panther - Protection - Starter Deck (#1) carregat!
        </div>
      </div>
    ),
  },
  {
    badge: "Pas 4 de 6 · El teu torn",
    title: "Controlar l'Heroi i jugar cartes de la mà",
    subtitle:
      "Durant la Fase dels Jugadors fas servir les cartes de la barra inferior i controles la teva zona de joc.",
    icon: <Shield className="w-6 h-6 text-indigo-300" />,
    accent: "from-indigo-500/20 to-sky-600/20 border-indigo-500/40",
    bullets: [
      {
        label: "Girar Heroi ↔ Alter-Ego",
        detail: "Prem el botó lila sota la teva carta d'identitat per girar entre Alter-Ego i Heroi (actualitza la mida de mà i les estadístiques).",
      },
      {
        label: "Esgotar i Preparar (90°)",
        detail: "Fes clic directament sobre la teva identitat o qualsevol aliat/suport/millora en joc per girar-lo 90° (esgotat) o tornar-lo a preparar.",
      },
      {
        label: "Accions de la mà inferior",
        detail: "Cada carta té 3 botons ràpids: «Jugar» (la posa en joc o resol l'esdeveniment), «Rec» (la gasta com a recurs al descart) i «↺» (Mulligan: la descarta i roba 1).",
      },
    ],
    tip: "Fes clic a «Cercar» o «Descart» al costat del teu heroi per buscar qualsevol carta del maço o recuperar-ne una del descart directament a la mà.",
    visual: (
      <div className="flex flex-wrap items-center justify-center gap-2 bg-slate-950/80 border border-slate-800 rounded-xl p-3 text-xs font-bold">
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600/40 border border-indigo-400/50 text-indigo-100">
          <RotateCw className="w-3.5 h-3.5" /> Girar Heroi/Alter-Ego
        </span>
        <span className="px-2.5 py-1 rounded-lg bg-emerald-600/80 text-white">Jugar</span>
        <span className="px-2.5 py-1 rounded-lg bg-amber-500/25 border border-amber-400/40 text-amber-200">
          Rec (Recurs)
        </span>
        <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-200">↺ Mulligan</span>
      </div>
    ),
  },
  {
    badge: "Pas 5 de 6 · El Vilà i els Encontres",
    title: "Combatre el Vilà, Impulsos i Encontres",
    subtitle:
      "La franja superior vermella concentra tot el que fa el Vilà i el maço d'encontres.",
    icon: <Swords className="w-6 h-6 text-red-400" />,
    accent: "from-red-600/20 to-orange-600/20 border-red-500/40",
    bullets: [
      {
        label: "Vida i Fases del Vilà",
        detail: "Fes servir -5 / -1 / +1 / +5 per ajustar la vida. Quan arribi a 0, prem «Avançar Fase →» per passar automàticament a la Fase II amb la nova vida escalada.",
      },
      {
        label: "Cartes d'Impuls (Boost)",
        detail: "Quan el vilà ataqui o conspiri, prem «+ Carta Impuls». Fes clic a la carta cap per avall per revelar les icones ★ i després prem «Descartar tots».",
      },
      {
        label: "Encontres intel·ligents",
        detail: "Prem «Repartir» per donar una carta d'encontre cap per avall a un jugador. Quan premi «Revelar», el tauler la col·loca automàticament: sequaços al jugador, plans secundaris a la zona del vilà, accessoris al vilà i traïcions al descart!",
      },
    ],
    tip: "Si el maço d'encontres s'acaba, es barreja sol i afegeix automàticament +1 fitxa d'Acceleració (⏩) al Pla Principal!",
    visual: (
      <div className="flex flex-wrap items-center justify-center gap-2 bg-slate-950/80 border border-slate-800 rounded-xl p-3 text-xs font-bold">
        <span className="px-2.5 py-1 rounded-lg bg-red-600/30 border border-red-500/50 text-red-200">
          -5 / -1 Vida Vilà
        </span>
        <span className="px-2.5 py-1 rounded-lg bg-purple-600/30 border border-purple-500/50 text-purple-200">
          + Carta Impuls ★
        </span>
        <span className="px-2.5 py-1 rounded-lg bg-orange-600/30 border border-orange-500/50 text-orange-200">
          Repartir / Revelar Encontre
        </span>
      </div>
    ),
  },
  {
    badge: "Pas 6 de 6 · Flux de Ronda",
    title: "Els 3 botons ràpids de la barra superior",
    subtitle:
      "Per no oblidar cap pas entre rondes, fes servir aquests tres botons de la barra superior en ordre:",
    icon: <FastForward className="w-6 h-6 text-sky-300" />,
    accent: "from-sky-500/20 to-emerald-500/20 border-sky-400/40",
    bullets: [
      {
        label: "1. «Fi Fase Jugadors»",
        detail: "Prepara automàticament tots els herois i cartes en joc, roba cartes fins a la mida de mà de cada jugador i canvia a la Fase del Vilà.",
      },
      {
        label: "2. «+Amenaça (Pas 1)»",
        detail: "Afegeix l'amenaça base per ronda del Pla Principal + les fitxes d'Acceleració en un sol clic. Després resol les activacions i encontres del vilà.",
      },
      {
        label: "3. «Següent Ronda»",
        detail: "Passa la fitxa de Primer Jugador (👑) al següent heroi, suma +1 a la Ronda i torna a la Fase dels Jugadors!",
      },
    ],
    tip: "Al lateral dret tens l'Inspector de cartes en directe i el Registre + Xat on queda anotada cada jugada.",
    visual: (
      <div className="flex flex-wrap items-center justify-center gap-2 bg-slate-950/80 border border-slate-800 rounded-xl p-3 text-xs font-bold">
        <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-600 text-white">
          <FastForward className="w-3.5 h-3.5" /> 1. Fi Fase Jugadors
        </span>
        <span className="text-slate-500">→</span>
        <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/25 border border-amber-400/50 text-amber-200">
          <AlertTriangle className="w-3.5 h-3.5" /> 2. +Amenaça
        </span>
        <span className="text-slate-500">→</span>
        <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white">
          <CheckCircle2 className="w-3.5 h-3.5" /> 3. Següent Ronda
        </span>
      </div>
    ),
  },
];

export function TutorialModal({
  open,
  onClose,
  onStartGuidedPractice,
  inGame = false,
}: TutorialModalProps) {
  const [stepIdx, setStepIdx] = useState(0);

  if (!open) return null;

  const step = STEPS[stepIdx];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === STEPS.length - 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="relative max-w-2xl w-full bg-slate-900 border border-slate-700/90 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={`bg-gradient-to-r ${step.accent} border-b p-5 flex items-start justify-between gap-4`}>
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-slate-950/75 border border-white/10 flex items-center justify-center shrink-0">
              {step.icon}
            </div>
            <div>
              <div className="text-[11px] font-black uppercase tracking-widest text-slate-300">
                {step.badge}
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white leading-tight mt-0.5">
                {step.title}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-slate-950/60 hover:bg-slate-800 text-slate-300 cursor-pointer shrink-0"
            aria-label="Tancar tutorial"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto">
          <p className="text-sm text-slate-300 leading-relaxed">{step.subtitle}</p>

          {/* Visual mini-preview */}
          {step.visual}

          {/* Bullet points */}
          <div className="space-y-2.5">
            {step.bullets.map((b, i) => (
              <div
                key={i}
                className="flex items-start gap-2.5 rounded-xl bg-slate-950/65 border border-slate-800 p-3"
              >
                <span className="w-5 h-5 rounded-full bg-sky-500/20 border border-sky-400/40 text-sky-300 text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                  {i + 1}
                </span>
                <div className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  <strong className="text-white">{b.label}: </strong>
                  {b.detail}
                </div>
              </div>
            ))}
          </div>

          {/* Pro Tip */}
          <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 px-3.5 py-2.5 text-xs text-amber-200 flex items-start gap-2">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              <strong>Consell:</strong> {step.tip}
            </span>
          </div>
        </div>

        {/* Footer Controls */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/80 flex flex-wrap items-center justify-between gap-3">
          {/* Progress dots */}
          <div className="flex items-center gap-1.5">
            {STEPS.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setStepIdx(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === stepIdx ? "w-6 bg-sky-400" : "w-2 bg-slate-700 hover:bg-slate-500"
                }`}
                aria-label={`Anar al pas ${idx + 1}`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {!inGame && onStartGuidedPractice && (
              <button
                onClick={() => {
                  onClose();
                  onStartGuidedPractice();
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow cursor-pointer transition"
              >
                <Play className="w-3.5 h-3.5 fill-current" /> Provar Partida Guiada
              </button>
            )}

            <button
              disabled={isFirst}
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-xs font-bold text-slate-200 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" /> Anterior
            </button>

            {isLast ? (
              <button
                onClick={onClose}
                className="flex items-center gap-1 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-black text-white cursor-pointer"
              >
                Entesos! <CheckCircle2 className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={() => setStepIdx((i) => Math.min(STEPS.length - 1, i + 1))}
                className="flex items-center gap-1 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-black text-white cursor-pointer"
              >
                Següent <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
