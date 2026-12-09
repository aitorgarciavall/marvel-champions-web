"use client";

import React, { useState } from "react";
import type { CardData, StatusTokens } from "@/types/marvel";
import { cleanCardText, getCardImageUrl } from "@/lib/cards";

interface CardVisualProps {
  card?: CardData;
  faceDown?: boolean;
  backStyle?: "player" | "encounter";
  showBackSide?: boolean; // e.g., main scheme back image
  exhausted?: boolean;
  landscape?: boolean;
  size?: "xs" | "sm" | "md" | "lg";
  damage?: number;
  threat?: number;
  counters?: number;
  status?: StatusTokens;
  className?: string;
  onClick?: () => void;
  onMouseEnter?: () => void;
}

const SIZE_CLASSES: Record<"xs" | "sm" | "md" | "lg", { portrait: string; landscape: string }> = {
  xs: { portrait: "w-[74px] h-[104px]", landscape: "w-[116px] h-[82px]" },
  sm: { portrait: "w-[96px] h-[134px]", landscape: "w-[152px] h-[108px]" },
  md: { portrait: "w-[122px] h-[170px]", landscape: "w-[196px] h-[140px]" },
  lg: { portrait: "w-[150px] h-[210px]", landscape: "w-[238px] h-[170px]" },
};

function factionAccent(faction?: string): string {
  switch (faction) {
    case "justice":
      return "from-amber-500/90 to-yellow-700/90 border-amber-400/70";
    case "aggression":
      return "from-red-600/90 to-rose-800/90 border-red-400/70";
    case "leadership":
      return "from-sky-500/90 to-blue-800/90 border-sky-400/70";
    case "protection":
      return "from-emerald-500/90 to-green-800/90 border-emerald-400/70";
    case "pool":
      return "from-pink-500/90 to-fuchsia-800/90 border-pink-400/70";
    case "encounter":
      return "from-orange-600/90 to-amber-900/90 border-orange-400/70";
    case "hero":
      return "from-indigo-600/90 to-slate-900/90 border-indigo-400/70";
    default:
      return "from-slate-600/90 to-slate-800/90 border-slate-400/60";
  }
}

export function CardVisual({
  card,
  faceDown = false,
  backStyle = "player",
  showBackSide = false,
  exhausted = false,
  landscape = false,
  size = "md",
  damage = 0,
  threat = 0,
  counters = 0,
  status,
  className = "",
  onClick,
  onMouseEnter,
}: CardVisualProps) {
  const [imgError, setImgError] = useState(false);

  const imgUrl = !faceDown ? getCardImageUrl(card, showBackSide) : null;
  const dim = landscape ? SIZE_CLASSES[size].landscape : SIZE_CLASSES[size].portrait;

  return (
    <div
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      className={`relative select-none rounded-lg overflow-hidden shadow-lg shadow-black/60 transition-transform duration-200 ${dim} ${
        exhausted ? "rotate-90 scale-90 brightness-75 ring-2 ring-amber-400/60" : ""
      } ${onClick ? "cursor-pointer hover:ring-2 hover:ring-sky-400/80" : ""} ${className}`}
    >
      {faceDown ? (
        <div
          className={`w-full h-full flex flex-col items-center justify-center border-2 rounded-lg p-2 text-center ${
            backStyle === "encounter"
              ? "bg-gradient-to-br from-orange-950 via-red-950 to-slate-950 border-orange-500/70"
              : "bg-gradient-to-br from-blue-950 via-indigo-950 to-slate-950 border-sky-400/70"
          }`}
        >
          <div
            className={`w-9 h-9 rounded-full border-2 flex items-center justify-center font-black text-sm tracking-tighter mb-1 ${
              backStyle === "encounter"
                ? "border-orange-400 text-orange-300 bg-orange-500/20"
                : "border-sky-400 text-sky-200 bg-sky-500/20"
            }`}
          >
            MC
          </div>
          <span className="text-[10px] font-bold uppercase tracking-widest opacity-80">
            {backStyle === "encounter" ? "Encontre" : "Heroi"}
          </span>
        </div>
      ) : imgUrl && !imgError ? (
        <img
          src={imgUrl}
          alt={card?.name ?? "Carta"}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover bg-slate-950"
        />
      ) : (
        /* Crisp fallback comic card renderer for cards without imagesrc */
        <div
          className={`w-full h-full flex flex-col justify-between p-1.5 bg-gradient-to-b border-2 rounded-lg text-white ${factionAccent(
            card?.faction_code
          )}`}
        >
          <div className="flex items-start justify-between gap-1">
            {card?.cost !== null && card?.cost !== undefined && (
              <span className="shrink-0 w-5 h-5 rounded-full bg-black/75 border border-white/40 flex items-center justify-center text-[10px] font-black">
                {card.cost}
              </span>
            )}
            <div className="text-[10px] font-extrabold leading-tight line-clamp-2 flex-1">
              {card?.name ?? "Carta"}
            </div>
          </div>

          <div className="my-0.5 flex-1 overflow-hidden rounded bg-black/55 p-1 text-[8px] leading-snug text-slate-200">
            <div className="uppercase tracking-wider text-[7px] text-amber-300 font-semibold mb-0.5">
              {card?.type_name} {card?.stage ? `· ${card.stage}` : ""}
            </div>
            {card?.traits && (
              <div className="italic text-[7px] text-sky-200 mb-0.5 truncate">{card.traits}</div>
            )}
            <p className="line-clamp-4">{cleanCardText(showBackSide ? card?.back_text : card?.text)}</p>
          </div>

          <div className="flex items-center justify-between text-[8px] font-bold bg-black/60 rounded px-1 py-0.5">
            {card?.thwart != null && <span>THW {card.thwart}</span>}
            {card?.scheme != null && <span>SCH {card.scheme}</span>}
            {card?.attack != null && <span>ATK {card.attack}</span>}
            {card?.defense != null && <span>DEF {card.defense}</span>}
            {card?.health != null && <span className="text-red-300">HP {card.health}</span>}
            {card?.threat != null && <span className="text-amber-300">THR {card.threat}</span>}
          </div>
        </div>
      )}

      {/* Tokens & Counters Overlay */}
      {!faceDown && (damage > 0 || threat > 0 || counters > 0) && (
        <div className="absolute top-1 right-1 flex flex-col gap-1 pointer-events-none">
          {damage > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-red-600/95 border border-red-200 text-white text-[11px] font-black shadow">
              -{damage}
            </span>
          )}
          {threat > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-500/95 border border-amber-100 text-slate-950 text-[11px] font-black shadow">
              ⚡{threat}
            </span>
          )}
          {counters > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-cyan-500/95 border border-cyan-100 text-slate-950 text-[11px] font-black shadow">
              ×{counters}
            </span>
          )}
        </div>
      )}

      {/* Status Badges */}
      {!faceDown && status && (status.stunned || status.confused || status.tough) && (
        <div className="absolute bottom-1 left-1 right-1 flex flex-wrap gap-0.5 justify-center pointer-events-none">
          {status.tough && (
            <span className="px-1 py-0.5 rounded bg-amber-400 text-slate-950 text-[8px] font-black uppercase shadow">
              DUR
            </span>
          )}
          {status.stunned && (
            <span className="px-1 py-0.5 rounded bg-emerald-400 text-slate-950 text-[8px] font-black uppercase shadow">
              ATORDIT{(status.stunnedCount ?? 0) > 1 ? ` ×${status.stunnedCount}` : ""}
            </span>
          )}
          {status.confused && (
            <span className="px-1 py-0.5 rounded bg-purple-400 text-slate-950 text-[8px] font-black uppercase shadow">
              CONFÚS{(status.confusedCount ?? 0) > 1 ? ` ×${status.confusedCount}` : ""}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
