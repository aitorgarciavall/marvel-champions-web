"use client";

import React, { useMemo, useState } from "react";
import { Search, X, ChevronLeft, ChevronRight, Filter } from "lucide-react";
import type { CardData } from "@/types/marvel";
import type { CardCatalogIndex } from "@/lib/cards";
import { CardVisual } from "@/components/CardVisual";
import { CardInspectorModal } from "@/components/CardInspectorModal";

interface CardBrowserProps {
  cards: CardData[];
  catalog: CardCatalogIndex;
  onClose?: () => void;
}

const TYPE_OPTIONS = [
  { value: "all", label: "Tots els tipus" },
  { value: "hero", label: "Herois" },
  { value: "alter_ego", label: "Alter-Egos" },
  { value: "ally", label: "Aliats" },
  { value: "event", label: "Esdeveniments" },
  { value: "support", label: "Suports" },
  { value: "upgrade", label: "Millores" },
  { value: "resource", label: "Recursos" },
  { value: "villain", label: "Vilans" },
  { value: "main_scheme", label: "Plans Principals" },
  { value: "side_scheme", label: "Plans Secundaris" },
  { value: "minion", label: "Sequaços" },
  { value: "treachery", label: "Traïcions" },
  { value: "attachment", label: "Accessoris" },
  { value: "obligation", label: "Obligacions" },
];

const FACTION_OPTIONS = [
  { value: "all", label: "Tots els aspectes" },
  { value: "hero", label: "Heroi" },
  { value: "justice", label: "Justícia" },
  { value: "aggression", label: "Agressivitat" },
  { value: "leadership", label: "Lideratge" },
  { value: "protection", label: "Protecció" },
  { value: "pool", label: "'Pool (Deadpool)" },
  { value: "basic", label: "Bàsic" },
  { value: "encounter", label: "Encontre / Vilà" },
];

const PAGE_SIZE = 36;

export function CardBrowser({ cards, catalog, onClose }: CardBrowserProps) {
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [factionFilter, setFactionFilter] = useState("all");
  const [onlyWithImage, setOnlyWithImage] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedCard, setSelectedCard] = useState<CardData | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cards.filter((c) => {
      if (typeFilter !== "all" && c.type_code !== typeFilter) return false;
      if (factionFilter !== "all" && c.faction_code !== factionFilter) return false;
      if (onlyWithImage && !c.imagesrc) return false;
      if (q) {
        const hay = `${c.name} ${c.real_name ?? ""} ${c.traits ?? ""} ${c.real_traits ?? ""} ${c.text ?? ""} ${c.real_text ?? ""} ${c.card_set_name ?? ""} ${c.pack_name} ${c.code}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cards, query, typeFilter, factionFilter, onlyWithImage]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const slice = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="min-h-screen flex flex-col max-w-7xl mx-auto px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-black tracking-tight text-white">
            Base de Dades de Cartes{" "}
            <span className="text-red-500">({cards.length.toLocaleString("ca-ES")})</span>
          </h1>
          <p className="text-sm text-slate-400">
            Dades en directe sincronitzades amb MarvelCDB (herois, aspectes, vilans i conjunts modulars).
          </p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sm font-semibold text-white cursor-pointer"
          >
            <X className="w-4 h-4" /> Tornar
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 mb-6 grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="relative md:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Cerca per nom, tret (Avenger, X-Men...), text, pack o codi..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="relative">
          <Filter className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-500"
          >
            {TYPE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        <select
          value={factionFilter}
          onChange={(e) => {
            setFactionFilter(e.target.value);
            setPage(1);
          }}
          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-500"
        >
          {FACTION_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>

        <div className="md:col-span-4 flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-400">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlyWithImage}
              onChange={(e) => {
                setOnlyWithImage(e.target.checked);
                setPage(1);
              }}
              className="rounded border-slate-700 bg-slate-950"
            />
            Només mostrar cartes amb imatge oficial a MarvelCDB
          </label>
          <span>
            Mostrant <strong className="text-white">{filtered.length}</strong> resultats · Pàgina{" "}
            <strong className="text-white">{safePage}</strong> / {totalPages}
          </span>
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 justify-items-center">
        {slice.map((card) => (
          <div
            key={card.code}
            onClick={() => setSelectedCard(card)}
            className="flex flex-col items-center gap-1.5 group cursor-pointer"
          >
            <CardVisual
              card={card}
              size="md"
              className="group-hover:scale-105 group-hover:-translate-y-1 transition-all"
            />
            <div className="text-center max-w-[130px]">
              <div className="text-xs font-bold text-slate-200 truncate group-hover:text-sky-300">
                {card.name}
              </div>
              <div className="text-[10px] text-slate-500 truncate">
                {card.type_name} · {card.pack_name}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-8">
          <button
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-sm font-semibold cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" /> Anterior
          </button>
          <span className="text-sm text-slate-300 font-semibold">
            {safePage} / {totalPages}
          </span>
          <button
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-sm font-semibold cursor-pointer"
          >
            Següent <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      <CardInspectorModal
        card={selectedCard}
        linkedCard={
          selectedCard?.linked_to_code
            ? catalog.byCode.get(selectedCard.linked_to_code)
            : undefined
        }
        onClose={() => setSelectedCard(null)}
      />
    </div>
  );
}
