"use client";

import React from "react";
import { AlertTriangle, Zap, Check } from "lucide-react";
import type { RevealedEncounterAlert } from "@/types/marvel";
import { cleanCardText, getCardImageUrl, type CardCatalogIndex } from "@/lib/cards";

interface RevealedEncounterModalProps {
  alert: RevealedEncounterAlert | null | undefined;
  catalog: CardCatalogIndex;
  alreadyDeployedNemesis?: boolean;
  onDismiss: () => void;
  onDeployNemesis: (playerId: string) => void;
}

export function RevealedEncounterModal({
  alert,
  catalog,
  alreadyDeployedNemesis,
  onDismiss,
  onDeployNemesis,
}: RevealedEncounterModalProps) {
  if (!alert) return null;
  const card = catalog.byCode.get(alert.code);
  if (!card) return null;

  const imgUrl = getCardImageUrl(card);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onDismiss}
    >
      <div
        className="max-w-2xl w-full bg-slate-900 border-2 border-orange-500/70 rounded-2xl shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-slate-950 flex items-center justify-center p-5">
          {imgUrl ? (
            <img
              src={imgUrl}
              alt={card.name}
              referrerPolicy="no-referrer"
              className="max-h-80 rounded-xl border border-orange-500/40 shadow-xl object-contain"
            />
          ) : (
            <div className="w-56 h-72 rounded-xl bg-orange-950/40 border border-orange-500/40 flex items-center justify-center text-sm text-orange-200 p-4 text-center">
              {card.name}
            </div>
          )}
        </div>

        <div className="p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-500/20 border border-orange-400/50 text-orange-200 text-[11px] font-black uppercase">
              <AlertTriangle className="w-3.5 h-3.5" /> Carta d&apos;Encontre Revelada · {alert.playerName}
            </div>
            <div>
              <h3 className="text-2xl font-black text-white leading-tight">{card.name}</h3>
              {card.real_name && card.real_name !== card.name && (
                <p className="text-xs text-slate-400">{card.real_name}</p>
              )}
              <p className="text-xs uppercase font-bold text-orange-300 mt-0.5">
                {card.type_name} {card.traits ? `· ${card.traits}` : ""}
              </p>
            </div>

            <div className="rounded-xl bg-slate-950/85 border border-orange-500/30 p-3.5 text-sm text-slate-200 whitespace-pre-line leading-relaxed">
              {cleanCardText(card.text) || "Resol l'efecte d'aquesta carta."}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-800">
            {alert.isShadowOfThePast && !alreadyDeployedNemesis && (
              <button
                onClick={() => onDeployNemesis(alert.playerId)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-black shadow-lg shadow-purple-600/30 cursor-pointer"
              >
                <Zap className="w-4 h-4" /> Desplegar Arxienemic automàticament!
              </button>
            )}
            <button
              onClick={onDismiss}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-black cursor-pointer"
            >
              <Check className="w-4 h-4" /> Entesos, continuar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
