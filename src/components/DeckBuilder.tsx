"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  X,
  Search,
  Plus,
  Minus,
  Save,
  Trash2,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  FolderOpen,
} from "lucide-react";
import type { CardData, CustomSavedDeck, PlayerAspect } from "@/types/marvel";
import {
  ASPECT_LABELS,
  buildAutoDeckSlots,
  getCardResources,
  getHeroDeckbuildingRule,
  type CardCatalogIndex,
} from "@/lib/cards";
import {
  deleteCustomDeck,
  listCustomDecks,
  saveCustomDeck,
} from "@/lib/saveGames";
import { uid } from "@/lib/gameEngine";
import { CardVisual } from "@/components/CardVisual";
import { CardInspectorModal } from "@/components/CardInspectorModal";

interface DeckBuilderProps {
  cards: CardData[];
  catalog: CardCatalogIndex;
  onClose: () => void;
  onApplyDeck?: (deck: CustomSavedDeck) => void;
}

const PLAYABLE_TYPES = new Set([
  "ally",
  "event",
  "support",
  "upgrade",
  "resource",
  "player_side_scheme",
]);

export function DeckBuilder({
  cards,
  catalog,
  onClose,
  onApplyDeck,
}: DeckBuilderProps) {
  const [savedDecks, setSavedDecks] = useState<CustomSavedDeck[]>([]);
  const [deckId, setDeckId] = useState<string>(() => uid("deck"));
  const [deckName, setDeckName] = useState("El meu maço de Spider-Man");
  const [heroCode, setHeroCode] = useState("01001a");
  const [aspect, setAspect] = useState<PlayerAspect>("justice");
  const [secondAspect, setSecondAspect] = useState<PlayerAspect>("aggression");
  const [extraSlots, setExtraSlots] = useState<Record<string, number>>({});
  const [query, setQuery] = useState("");
  const [factionFilter, setFactionFilter] = useState<"all" | "aspect" | "basic">("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [inspectCard, setInspectCard] = useState<CardData | null>(null);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    setSavedDecks(listCustomDecks());
  }, []);

  const selectedHero = catalog.byCode.get(heroCode) ?? catalog.byCode.get("01001a");
  const heroRule = useMemo(() => getHeroDeckbuildingRule(selectedHero), [selectedHero]);

  // Locked Hero signature cards (automatically included!)
  const signatureSlots = useMemo(() => {
    const map: Record<string, number> = {};
    if (!selectedHero?.card_set_code) return map;
    for (const c of cards) {
      if (
        c.card_set_code === selectedHero.card_set_code &&
        c.faction_code === "hero" &&
        PLAYABLE_TYPES.has(c.type_code) &&
        !/[b]$/i.test(c.code)
      ) {
        map[c.code] = Math.min(c.quantity || 1, c.deck_limit || 3);
      }
    }
    return map;
  }, [cards, selectedHero]);

  const signatureCount = useMemo(
    () => Object.values(signatureSlots).reduce((a, b) => a + b, 0),
    [signatureSlots]
  );

  // Merge signature + extra aspect/basic cards
  const fullSlots = useMemo(() => {
    const merged: Record<string, number> = { ...signatureSlots };
    for (const [code, qty] of Object.entries(extraSlots)) {
      if (qty > 0 && !merged[code]) merged[code] = qty;
    }
    return merged;
  }, [signatureSlots, extraSlots]);

  const totalCount = useMemo(
    () => Object.values(fullSlots).reduce((a, b) => a + b, 0),
    [fullSlots]
  );

  const isLegalCount = totalCount >= 40 && totalCount <= 50;

  // Legal pool of Aspect + Basic cards (respecting C4 Special Hero Deckbuilding Rules!)
  const legalPool = useMemo(() => {
    const q = query.trim().toLowerCase();
    const seenNames = new Set<string>();
    const list: CardData[] = [];
    const fourCoreAspects = new Set(["justice", "aggression", "leadership", "protection"]);

    for (const c of cards) {
      if (!PLAYABLE_TYPES.has(c.type_code)) continue;
      if (c.card_set_code) continue; // exclude hero-specific & encounter cards

      let isLegalFaction = c.faction_code === aspect || c.faction_code === "basic";
      if (!isLegalFaction) {
        if (heroRule.kind === "spider_woman" && c.faction_code === secondAspect) {
          isLegalFaction = true;
        } else if (heroRule.kind === "adam_warlock" && fourCoreAspects.has(c.faction_code)) {
          isLegalFaction = true;
        } else if (
          heroRule.kind === "gamora" &&
          c.type_code === "event" &&
          /\b(Attack|Thwart|Ataque|Intervenci[oó]n)\b/i.test(`${c.real_traits ?? ""} ${c.traits ?? ""}`)
        ) {
          isLegalFaction = true;
        } else if (
          heroRule.kind === "cyclops" &&
          c.type_code === "ally" &&
          /\bX-Men\b/i.test(`${c.real_traits ?? ""} ${c.traits ?? ""}`)
        ) {
          isLegalFaction = true;
        } else if (heroRule.kind === "cable" && c.type_code === "player_side_scheme") {
          isLegalFaction = true;
        }
      }

      if (!isLegalFaction) continue;
      if (factionFilter === "aspect" && c.faction_code === "basic") continue;
      if (factionFilter === "basic" && c.faction_code !== "basic") continue;
      if (typeFilter !== "all" && c.type_code !== typeFilter) continue;

      const dedupeKey = `${(c.real_name || c.name).toLowerCase()}|${c.type_code}|${c.faction_code}`;
      if (seenNames.has(dedupeKey)) continue;
      seenNames.add(dedupeKey);

      if (q) {
        const hay = `${c.name} ${c.real_name ?? ""} ${c.traits ?? ""} ${c.text ?? ""} ${c.real_text ?? ""}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      list.push(c);
    }

    return list.sort((a, b) => (a.cost ?? 9) - (b.cost ?? 9) || a.name.localeCompare(b.name));
  }, [cards, aspect, secondAspect, heroRule, factionFilter, typeFilter, query]);

  // Resource & Cost curve summary
  const deckStats = useMemo(() => {
    const costs = [0, 0, 0, 0, 0]; // 0, 1, 2, 3, 4+
    let energy = 0;
    let physical = 0;
    let mental = 0;
    let wild = 0;
    for (const [code, qty] of Object.entries(fullSlots)) {
      const c = catalog.byCode.get(code);
      if (!c) continue;
      const bucket = Math.min(4, Math.max(0, c.cost ?? 0));
      costs[bucket] += qty;
      const r = getCardResources(c);
      energy += r.energy * qty;
      physical += r.physical * qty;
      mental += r.mental * qty;
      wild += r.wild * qty;
    }
    return { costs, energy, physical, mental, wild };
  }, [fullSlots, catalog]);

  const adjustExtraCard = (card: CardData, delta: number) => {
    const baseMax = card.deck_limit ?? (card.is_unique ? 1 : 3);
    const maxCopy =
      heroRule.kind === "adam_warlock" && card.faction_code !== "basic"
        ? 1
        : baseMax;
    setExtraSlots((prev) => {
      const current = prev[card.code] ?? 0;
      const nextVal = Math.max(0, Math.min(maxCopy, current + delta));
      const copy = { ...prev };
      if (nextVal === 0) delete copy[card.code];
      else copy[card.code] = nextVal;
      return copy;
    });
  };

  const handleAutoFill = () => {
    const auto = buildAutoDeckSlots(cards, catalog.byCode, heroCode, aspect);
    const nonSig: Record<string, number> = {};
    for (const [code, qty] of Object.entries(auto)) {
      if (!signatureSlots[code]) nonSig[code] = qty;
    }
    setExtraSlots(nonSig);
  };

  const handleSaveDeck = () => {
    const cleanDeck: CustomSavedDeck = {
      id: deckId,
      name: deckName.trim() || `${selectedHero?.name ?? "Heroi"} (${ASPECT_LABELS[aspect].name})`,
      heroCode,
      aspect,
      slots: fullSlots,
      updatedAt: Date.now(),
    };
    setSavedDecks(saveCustomDeck(cleanDeck));
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 2000);
    return cleanDeck;
  };

  const handleLoadDeck = (d: CustomSavedDeck) => {
    setDeckId(d.id);
    setDeckName(d.name);
    setHeroCode(d.heroCode);
    setAspect(d.aspect);
    // Keep non-signature cards in extraSlots
    const heroCard = catalog.byCode.get(d.heroCode);
    const nonSig: Record<string, number> = {};
    for (const [code, qty] of Object.entries(d.slots)) {
      const c = catalog.byCode.get(code);
      if (c && c.card_set_code !== heroCard?.card_set_code) {
        nonSig[code] = qty;
      }
    }
    setExtraSlots(nonSig);
  };

  return (
    <div className="min-h-screen max-w-7xl mx-auto px-4 py-5 flex flex-col gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
        <div>
          <h1 className="text-2xl font-black text-white">Constructor de Maços</h1>
          <p className="text-xs text-slate-400">
            Crea i guarda maços legals de 40–50 cartes validant automàticament heroi, aspecte i límit de còpies.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleAutoFill}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-400/40 text-xs font-bold text-indigo-200 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" /> Omplir a 40 automàticament
          </button>
          <button
            onClick={() => handleSaveDeck()}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-black text-white shadow cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> {savedBanner ? "Guardat ✓" : "Guardar Maço"}
          </button>
          {onApplyDeck && (
            <button
              disabled={!isLegalCount}
              onClick={() => {
                const saved = handleSaveDeck();
                onApplyDeck(saved);
                onClose();
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-xs font-black text-white cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> Usar a la Sala
            </button>
          )}
          <button
            onClick={onClose}
            className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" /> Tornar
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1">
        {/* LEFT: Current Deck Summary */}
        <div className="lg:col-span-5 space-y-4">
          {/* Hero, Aspect, Name */}
          <div className="bg-slate-900/85 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-start gap-3">
              <CardVisual
                card={selectedHero}
                size="xs"
                className="shrink-0"
                onClick={() => selectedHero && setInspectCard(selectedHero)}
              />
              <div className="flex-1 space-y-2 min-w-0">
                <input
                  type="text"
                  value={deckName}
                  onChange={(e) => setDeckName(e.target.value)}
                  placeholder="Nom del maço..."
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-sm font-bold text-white focus:outline-none focus:border-sky-500"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={heroCode}
                    onChange={(e) => {
                      const nextHero = catalog.heroes.find((h) => h.code === e.target.value);
                      setHeroCode(e.target.value);
                      setDeckName(`${nextHero?.name ?? "Heroi"} (${ASPECT_LABELS[aspect].name})`);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                  >
                    {catalog.heroes.map((h) => (
                      <option key={h.code} value={h.code}>
                        {h.name} ({h.packName})
                      </option>
                    ))}
                  </select>
                  <select
                    value={aspect}
                    onChange={(e) => {
                      const nextAsp = e.target.value as PlayerAspect;
                      setAspect(nextAsp);
                      // Drop cards from old aspect
                      setExtraSlots((prev) => {
                        const cleaned: Record<string, number> = {};
                        for (const [code, qty] of Object.entries(prev)) {
                          const fc = catalog.byCode.get(code)?.faction_code;
                          if (fc === "basic" || fc === nextAsp) cleaned[code] = qty;
                        }
                        return cleaned;
                      });
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                  >
                    {(Object.keys(ASPECT_LABELS) as PlayerAspect[]).map((a) => (
                      <option key={a} value={a}>
                        Aspecte: {ASPECT_LABELS[a].name}
                      </option>
                    ))}
                  </select>
                </div>
                {heroRule.kind !== "standard" && (
                  <div className="rounded-lg bg-indigo-950/60 border border-indigo-400/40 px-2.5 py-1.5 text-[11px] text-indigo-200 space-y-1.5">
                    <div>
                      <strong className="text-amber-300">✦ Regla especial ({heroRule.badge}):</strong>{" "}
                      {heroRule.description}
                    </div>
                    {heroRule.kind === "spider_woman" && (
                      <select
                        value={secondAspect}
                        onChange={(e) => setSecondAspect(e.target.value as PlayerAspect)}
                        className="w-full px-2 py-1 rounded bg-slate-950 border border-indigo-400/50 text-xs text-white"
                      >
                        {(Object.keys(ASPECT_LABELS) as PlayerAspect[]).map((a) => (
                          <option key={a} value={a}>
                            2n Aspecte: {ASPECT_LABELS[a].name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Legality & Curve */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800 text-xs">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-black border ${
                  isLegalCount
                    ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-200"
                    : "bg-amber-500/20 border-amber-400/50 text-amber-200"
                }`}
              >
                {isLegalCount ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5" />
                )}
                {totalCount} / 40–50 cartes
              </span>

              <div className="flex items-center gap-2 text-[11px] font-bold text-slate-300">
                <span>⚡{deckStats.energy}</span>
                <span>✊{deckStats.physical}</span>
                <span>🧠{deckStats.mental}</span>
                <span>✨{deckStats.wild}</span>
              </div>
            </div>

            {/* Mini Cost Curve */}
            <div className="grid grid-cols-5 gap-1.5 text-center text-[10px]">
              {["0", "1", "2", "3", "4+"].map((lbl, idx) => (
                <div key={lbl} className="bg-slate-950/70 border border-slate-800 rounded-lg py-1">
                  <div className="text-slate-500">Cost {lbl}</div>
                  <div className="font-black text-white text-xs">{deckStats.costs[idx]}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Deck Card List */}
          <div className="bg-slate-900/85 border border-slate-800 rounded-2xl p-4 space-y-3 max-h-[420px] overflow-y-auto">
            <div className="text-xs font-black uppercase tracking-wider text-indigo-300">
              Cartes d&apos;Heroi obligatòries ({signatureCount})
            </div>
            <div className="space-y-1">
              {Object.entries(signatureSlots).map(([code, qty]) => {
                const c = catalog.byCode.get(code);
                return (
                  <div
                    key={code}
                    onClick={() => c && setInspectCard(c)}
                    className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-slate-950/70 hover:bg-slate-800/80 text-xs cursor-pointer"
                  >
                    <span className="truncate text-slate-200 font-semibold">
                      <span className="text-indigo-400 font-black mr-1.5">{qty}×</span>
                      {c?.name ?? code}
                    </span>
                    <span className="text-[10px] text-slate-400 shrink-0">
                      {c?.type_name} · C:{c?.cost ?? "-"}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="text-xs font-black uppercase tracking-wider text-sky-300 pt-2 border-t border-slate-800">
              Cartes d&apos;Aspecte i Bàsiques ({totalCount - signatureCount})
            </div>
            {Object.keys(extraSlots).length === 0 ? (
              <p className="text-xs text-slate-500 py-3">
                Afegeix cartes des del catàleg de la dreta o prem «Omplir a 40 automàticament».
              </p>
            ) : (
              <div className="space-y-1">
                {Object.entries(extraSlots).map(([code, qty]) => {
                  const c = catalog.byCode.get(code);
                  if (!c) return null;
                  return (
                    <div
                      key={code}
                      className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-slate-950/70 text-xs"
                    >
                      <button
                        onClick={() => setInspectCard(c)}
                        className="truncate text-left text-slate-200 hover:text-sky-300 font-semibold flex-1 cursor-pointer"
                      >
                        <span className="text-sky-400 font-black mr-1.5">{qty}×</span>
                        {c.name}
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => adjustExtraCard(c, -1)}
                          className="p-0.5 rounded bg-slate-800 hover:bg-red-900/60 text-slate-300 cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => adjustExtraCard(c, 1)}
                          className="p-0.5 rounded bg-slate-800 hover:bg-emerald-700 text-slate-300 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Saved Custom Decks */}
          {savedDecks.length > 0 && (
            <div className="bg-slate-900/85 border border-slate-800 rounded-2xl p-4 space-y-2">
              <div className="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <FolderOpen className="w-3.5 h-3.5" /> Maços Guardats ({savedDecks.length})
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {savedDecks.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs"
                  >
                    <button
                      onClick={() => handleLoadDeck(d)}
                      className="truncate text-left font-bold text-slate-200 hover:text-sky-300 flex-1 cursor-pointer"
                    >
                      {d.name}
                    </button>
                    <button
                      onClick={() => setSavedDecks(deleteCustomDeck(d.id))}
                      className="p-1 rounded hover:bg-red-900/50 text-slate-500 hover:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: Legal Card Pool */}
        <div className="lg:col-span-7 bg-slate-900/85 border border-slate-800 rounded-2xl p-4 flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cerca carta (ES/EN)..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <select
              value={factionFilter}
              onChange={(e) => setFactionFilter(e.target.value as "all" | "aspect" | "basic")}
              className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            >
              <option value="all">Aspecte ({ASPECT_LABELS[aspect].name}) + Bàsiques</option>
              <option value="aspect">Només {ASPECT_LABELS[aspect].name}</option>
              <option value="basic">Només Bàsiques</option>
            </select>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            >
              <option value="all">Tots els tipus</option>
              <option value="ally">Aliats</option>
              <option value="event">Esdeveniments</option>
              <option value="support">Suports</option>
              <option value="upgrade">Millores</option>
              <option value="resource">Recursos</option>
              <option value="player_side_scheme">Plans Secundaris de Jugador</option>
            </select>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 overflow-y-auto max-h-[65vh] pr-1 justify-items-center">
            {legalPool.slice(0, 80).map((card) => {
              const qty = extraSlots[card.code] ?? 0;
              const maxCopy = card.deck_limit ?? (card.is_unique ? 1 : 3);
              return (
                <div
                  key={card.code}
                  className={`flex flex-col items-center gap-1 p-1.5 rounded-xl border transition ${
                    qty > 0
                      ? "bg-sky-950/35 border-sky-500/60"
                      : "bg-slate-950/40 border-slate-800/80"
                  }`}
                >
                  <CardVisual
                    card={card}
                    size="sm"
                    onClick={() => setInspectCard(card)}
                  />
                  <div className="text-[11px] font-bold text-slate-200 text-center truncate max-w-[100px]">
                    {card.name}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      disabled={qty <= 0}
                      onClick={() => adjustExtraCard(card, -1)}
                      className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-red-900/60 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="text-xs font-black text-white w-8 text-center">
                      {qty}/{maxCopy}
                    </span>
                    <button
                      disabled={qty >= maxCopy}
                      onClick={() => adjustExtraCard(card, 1)}
                      className="w-6 h-6 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 disabled:opacity-30 flex items-center justify-center text-white cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          {legalPool.length > 80 && (
            <p className="text-[11px] text-slate-500 text-center">
              Mostrant les primeres 80 de {legalPool.length} cartes legals — fes servir el cercador per filtrar!
            </p>
          )}
        </div>
      </div>

      <CardInspectorModal
        card={inspectCard}
        linkedCard={
          inspectCard?.linked_to_code ? catalog.byCode.get(inspectCard.linked_to_code) : undefined
        }
        onClose={() => setInspectCard(null)}
      />
    </div>
  );
}
