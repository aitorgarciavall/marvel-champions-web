"use client";

import React, { useEffect, useState } from "react";
import { X, RotateCw, ExternalLink } from "lucide-react";
import type { CardData } from "@/types/marvel";
import { cleanCardText, getCardImageUrl } from "@/lib/cards";

interface CardInspectorModalProps {
  card: CardData | null;
  linkedCard?: CardData;
  onClose: () => void;
}

export function CardInspectorModal({ card, linkedCard, onClose }: CardInspectorModalProps) {
  const [showOtherSide, setShowOtherSide] = useState(false);
  const [lang, setLang] = useState<"es" | "en">("es");

  useEffect(() => {
    setShowOtherSide(false);
  }, [card?.code]);

  if (!card) return null;

  const activeCard = showOtherSide && linkedCard ? linkedCard : card;
  const hasBackImage = Boolean(card.backimagesrc);
  const canFlip = Boolean(linkedCard || hasBackImage || card.back_text);
  const imageUrl =
    showOtherSide && !linkedCard && hasBackImage
      ? getCardImageUrl(card, true)
      : getCardImageUrl(activeCard, false);

  const isLandscape =
    activeCard.type_code === "main_scheme" ||
    activeCard.type_code === "side_scheme" ||
    activeCard.type_code === "player_side_scheme";

  const hasEnglishAlt =
    Boolean(activeCard.real_text) && activeCard.real_text !== activeCard.text;

  const displayName =
    lang === "en" && activeCard.real_name ? activeCard.real_name : activeCard.name;
  const secondaryName =
    lang === "es" && activeCard.real_name && activeCard.real_name !== activeCard.name
      ? activeCard.real_name
      : lang === "en" && activeCard.name !== activeCard.real_name
      ? activeCard.name
      : null;

  const displayTraits =
    lang === "en" && activeCard.real_traits ? activeCard.real_traits : activeCard.traits;

  const displayText =
    showOtherSide && !linkedCard && card.back_text
      ? card.back_text
      : lang === "en" && activeCard.real_text
      ? activeCard.real_text
      : activeCard.text;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="relative max-w-3xl w-full bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-3 right-3 z-10 p-1.5 rounded-full bg-slate-800/90 hover:bg-slate-700 text-slate-200 cursor-pointer"
          aria-label="Tancar"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Image side (Original English card scan) */}
        <div className="bg-slate-950/90 flex flex-col items-center justify-center p-6 gap-3">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={activeCard.name}
              referrerPolicy="no-referrer"
              className={`rounded-xl shadow-2xl border border-slate-700/60 object-contain ${
                isLandscape ? "max-h-72 w-full" : "max-h-[420px] w-auto"
              }`}
            />
          ) : (
            <div className="w-60 h-84 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-400 text-sm p-4 text-center">
              Sense imatge disponible (text oficial a la dreta)
            </div>
          )}

          {canFlip && (
            <button
              onClick={() => setShowOtherSide((v) => !v)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-sky-300 border border-sky-500/30 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              Veure l&apos;altra cara
            </button>
          )}
        </div>

        {/* Details side (Official Spanish text from es.marvelcdb.com) */}
        <div className="p-6 flex flex-col justify-between gap-4 overflow-y-auto max-h-[80vh]">
          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between gap-2 pr-8">
                <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-slate-400 font-semibold flex-wrap">
                  <span>{activeCard.type_name}</span>
                  <span>·</span>
                  <span className="text-sky-300">{activeCard.faction_name}</span>
                  {activeCard.stage && (
                    <>
                      <span>·</span>
                      <span className="text-amber-300">Fase {activeCard.stage}</span>
                    </>
                  )}
                </div>

                {hasEnglishAlt && (
                  <div className="inline-flex rounded-lg bg-slate-950 border border-slate-700 p-0.5 text-[10px] font-black shrink-0">
                    <button
                      onClick={() => setLang("es")}
                      className={`px-2 py-0.5 rounded-md cursor-pointer transition ${
                        lang === "es"
                          ? "bg-amber-500 text-slate-950"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      ES
                    </button>
                    <button
                      onClick={() => setLang("en")}
                      className={`px-2 py-0.5 rounded-md cursor-pointer transition ${
                        lang === "en"
                          ? "bg-sky-500 text-slate-950"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      EN
                    </button>
                  </div>
                )}
              </div>

              <h3 className="text-2xl font-black text-white mt-0.5">
                {activeCard.is_unique ? "✦ " : ""}
                {displayName}
              </h3>
              {secondaryName && (
                <p className="text-xs text-slate-400 font-medium">{secondaryName}</p>
              )}
              {activeCard.subname && (
                <p className="text-sm text-slate-400">{activeCard.subname}</p>
              )}
              {displayTraits && (
                <p className="text-xs italic text-amber-200/90 mt-1">{displayTraits}</p>
              )}
            </div>

            {/* Stats grid */}
            <div className="flex flex-wrap gap-2">
              {activeCard.cost != null && (
                <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-xs font-bold">
                  Cost: <span className="text-white">{activeCard.cost}</span>
                </span>
              )}
              {activeCard.thwart != null && (
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-xs font-bold text-amber-300">
                  INT (THW): {activeCard.thwart}
                </span>
              )}
              {activeCard.scheme != null && (
                <span className="px-2.5 py-1 rounded-lg bg-orange-500/15 border border-orange-500/40 text-xs font-bold text-orange-300">
                  PLA (SCH): {activeCard.scheme}
                </span>
              )}
              {activeCard.attack != null && (
                <span className="px-2.5 py-1 rounded-lg bg-red-500/15 border border-red-500/40 text-xs font-bold text-red-300">
                  ATC (ATK): {activeCard.attack}
                </span>
              )}
              {activeCard.defense != null && (
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-xs font-bold text-emerald-300">
                  DEF: {activeCard.defense}
                </span>
              )}
              {activeCard.recover != null && (
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-xs font-bold text-emerald-300">
                  REC: {activeCard.recover}
                </span>
              )}
              {activeCard.health != null && (
                <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs font-bold text-rose-300">
                  PV: {activeCard.health}
                  {activeCard.health_per_hero ? " × jugador" : ""}
                </span>
              )}
              {activeCard.hand_size != null && (
                <span className="px-2.5 py-1 rounded-lg bg-sky-500/15 border border-sky-500/40 text-xs font-bold text-sky-300">
                  Mà: {activeCard.hand_size}
                </span>
              )}
              {activeCard.boost != null && (
                <span className="px-2.5 py-1 rounded-lg bg-purple-500/15 border border-purple-500/40 text-xs font-bold text-purple-300">
                  Impuls: {"★".repeat(activeCard.boost)}
                </span>
              )}
              {activeCard.threat != null && (
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-xs font-bold text-amber-300">
                  Límit amenaça: {activeCard.threat} × jugador
                </span>
              )}
            </div>

            {/* Resources */}
            {(activeCard.resource_energy ||
              activeCard.resource_physical ||
              activeCard.resource_mental ||
              activeCard.resource_wild) && (
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                <span>Recursos:</span>
                {activeCard.resource_energy ? (
                  <span className="px-2 py-0.5 rounded bg-yellow-500/20 text-yellow-300">
                    ⚡ ×{activeCard.resource_energy}
                  </span>
                ) : null}
                {activeCard.resource_physical ? (
                  <span className="px-2 py-0.5 rounded bg-red-500/20 text-red-300">
                    ✊ ×{activeCard.resource_physical}
                  </span>
                ) : null}
                {activeCard.resource_mental ? (
                  <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300">
                    🧠 ×{activeCard.resource_mental}
                  </span>
                ) : null}
                {activeCard.resource_wild ? (
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                    ✨ ×{activeCard.resource_wild}
                  </span>
                ) : null}
              </div>
            )}

            {/* Official Spanish Text (or English if toggled) */}
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 text-sm text-slate-200 whitespace-pre-line leading-relaxed">
              {cleanCardText(displayText) || "Sense text d'habilitat."}
            </div>

            {activeCard.flavor && (
              <p className="text-xs italic text-slate-400 border-l-2 border-slate-700 pl-3">
                {cleanCardText(activeCard.flavor)}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-800 text-xs text-slate-400">
            <span>
              {activeCard.pack_name} · #{activeCard.code}
            </span>
            <a
              href={`https://es.marvelcdb.com/card/${activeCard.code}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 text-sky-400 hover:text-sky-300 font-semibold"
            >
              es.MarvelCDB <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
