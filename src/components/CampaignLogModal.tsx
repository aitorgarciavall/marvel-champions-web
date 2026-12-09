"use client";

import React from "react";
import { X, BookMarked, Plus, Minus, SearchCheck } from "lucide-react";
import type { CampaignState, CardData } from "@/types/marvel";
import { CardVisual } from "@/components/CardVisual";

interface CampaignLogModalProps {
  open: boolean;
  campaign?: CampaignState;
  evidenceCards: CardData[];
  onUpdate: (patch: Partial<CampaignState>) => void;
  onClose: () => void;
}

const CAMPAIGN_PRESETS = [
  "La Tiranía de Cráneo Rojo",
  "Los Más Buscados de la Galaxia",
  "La Sombra del Titán Loco",
  "Motivos Siniestros",
  "Génesis Mutante",
  "Próxima Evolución (NeXt Evolution)",
  "La Era de Apocalipsis",
  "Agentes de S.H.I.E.L.D.",
  "Civil War",
  "Campanya personalitzada",
];

export function CampaignLogModal({
  open,
  campaign,
  evidenceCards,
  onUpdate,
  onClose,
}: CampaignLogModalProps) {
  if (!open) return null;

  const state: CampaignState = campaign ?? {
    enabled: true,
    campaignName: "La Tiranía de Cráneo Rojo",
    scenarioNumber: 1,
    creditsOrReputation: 0,
    notes: "",
    selectedEvidenceCodes: [],
  };

  const toggleEvidence = (code: string) => {
    const exists = state.selectedEvidenceCodes.includes(code);
    const next = exists
      ? state.selectedEvidenceCodes.filter((c) => c !== code)
      : [...state.selectedEvidenceCodes, code];
    onUpdate({ enabled: true, selectedEvidenceCodes: next });
  };

  const showEvidenceSection =
    evidenceCards.length > 0 &&
    (state.campaignName.toLowerCase().includes("s.h.i.e.l.d") ||
      state.selectedEvidenceCodes.length > 0);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="max-w-3xl w-full bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-indigo-950/90 to-slate-900 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BookMarked className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-lg font-black text-white">Quadern de Campanya</h2>
              <p className="text-xs text-slate-400">
                Sincronitzat en temps real amb tots els jugadors de la sala i guardat amb la partida.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Campanya activa
              </label>
              <select
                value={state.campaignName}
                onChange={(e) => onUpdate({ enabled: true, campaignName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm font-bold text-white"
              >
                {CAMPAIGN_PRESETS.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Escenari (1–5)
              </label>
              <div className="flex items-center justify-between bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5">
                <button
                  onClick={() =>
                    onUpdate({
                      enabled: true,
                      scenarioNumber: Math.max(1, state.scenarioNumber - 1),
                    })
                  }
                  className="p-1 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="font-black text-white text-base">#{state.scenarioNumber}</span>
                <button
                  onClick={() =>
                    onUpdate({
                      enabled: true,
                      scenarioNumber: Math.min(5, state.scenarioNumber + 1),
                    })
                  }
                  className="p-1 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Credits / Reputation / Units counter */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950/70 border border-slate-800 rounded-xl px-4 py-3">
            <div>
              <div className="text-xs font-black text-amber-300">
                Crèdits / Reputació / Unitats de Campanya
              </div>
              <div className="text-[11px] text-slate-400">
                Útil per al Mercat de Galàxia, pista de Reputació de Motivos Siniestros o punts de campanya.
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  onUpdate({
                    enabled: true,
                    creditsOrReputation: Math.max(0, state.creditsOrReputation - 1),
                  })
                }
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="text-xl font-black text-white w-10 text-center">
                {state.creditsOrReputation}
              </span>
              <button
                onClick={() =>
                  onUpdate({
                    enabled: true,
                    creditsOrReputation: state.creditsOrReputation + 1,
                  })
                }
                className="w-8 h-8 rounded-lg bg-amber-500/25 hover:bg-amber-500/40 border border-amber-400/50 text-amber-200 flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Agents of S.H.I.E.L.D. Evidence Board */}
          {evidenceCards.length > 0 && (
            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-black text-sky-300 uppercase tracking-wider">
                  <SearchCheck className="w-4 h-4" /> Tauler de Proves — Agents of S.H.I.E.L.D. (
                  {state.selectedEvidenceCodes.length}/{evidenceCards.length})
                </div>
                {!showEvidenceSection && (
                  <span className="text-[10px] text-slate-500">
                    Fes clic en qualsevol prova per marcar-la com a descoberta
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5 justify-items-center">
                {evidenceCards.map((ev) => {
                  const picked = state.selectedEvidenceCodes.includes(ev.code);
                  return (
                    <button
                      key={ev.code}
                      onClick={() => toggleEvidence(ev.code)}
                      className={`flex flex-col items-center gap-1 p-1.5 rounded-xl border transition cursor-pointer ${
                        picked
                          ? "bg-sky-500/20 border-sky-400 ring-2 ring-sky-400/50"
                          : "bg-slate-900/60 border-slate-800 opacity-65 hover:opacity-100"
                      }`}
                    >
                      <CardVisual card={ev} size="xs" />
                      <span className="text-[10px] font-bold text-slate-200 text-center line-clamp-1 max-w-[80px]">
                        {ev.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Free Campaign Notes (Upgrades, Obligations, Remaining HP) */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Notes de Campanya (Vida restant, Millores, Obligacions, Rescats...)
            </label>
            <textarea
              rows={4}
              value={state.notes}
              onChange={(e) => onUpdate({ enabled: true, notes: e.target.value })}
              placeholder="Ex: Spider-Man comença amb +2 PV i Millora d'Intervenció; 1 obligació de campanya afegida..."
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
