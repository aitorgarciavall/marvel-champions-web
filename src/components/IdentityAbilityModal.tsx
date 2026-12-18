"use client";

import React, { useMemo, useState } from "react";
import type { CardData, CardInstance, GameState } from "@/types/marvel";
import { CardCatalogIndex, cleanCardText, getCardImageUrl } from "@/lib/cards";

interface IdentityAbilityModalProps {
  state: GameState;
  catalog: CardCatalogIndex;
  canControl: (playerId: string) => boolean;
  onResolve: (payload: { selectedUids?: string[]; optionId?: string }) => void;
  onCancel: () => void;
  onInspect: (card: CardData) => void;
}

type OriginKind = "deck" | "discard" | "setAside" | "encounterDeck" | "hand" | "playArea";

interface ModalCardItem {
  id: string; // card uid (or card code for catalog picks)
  code: string;
  origin?: OriginKind;
}

export function IdentityAbilityModal({
  state,
  catalog,
  canControl,
  onResolve,
  onCancel,
  onInspect,
}: IdentityAbilityModalProps) {
  const modal = state.pendingIdentityModal;
  const [selected, setSelected] = useState<string[]>([]);
  const [originFilter, setOriginFilter] = useState<"all" | "deck" | "discard">("all");

  const items = useMemo<ModalCardItem[]>(() => {
    if (!modal) return [];

    // Catalog picks (e.g. Specialized Training set-aside Specialization upgrades)
    if (modal.sourceZone === "catalog") {
      return (modal.catalogCodes ?? []).map((code) => ({
        id: code,
        code,
        origin: "setAside",
      }));
    }

    const uidSet = new Set(modal.cardUids ?? []);
    const owner = state.players.find((p) => p.id === (modal.targetPlayerId ?? modal.playerId));
    const deckSet = new Set((owner?.deck ?? []).map((c) => c.uid));
    let pool: CardInstance[] = [];
    if (modal.sourceZone === "encounterDeck") {
      pool = state.villain?.encounterDeck ?? [];
    } else if (modal.sourceZone === "deck") {
      pool = owner?.deck ?? [];
    } else if (modal.sourceZone === "discard") {
      pool = owner?.discard ?? [];
    } else if (modal.sourceZone === "deck_and_discard") {
      pool = [...(owner?.deck ?? []), ...(owner?.discard ?? [])];
    } else if (modal.sourceZone === "hand") {
      pool = owner?.hand ?? [];
    } else if (modal.sourceZone === "playArea") {
      pool = owner?.playArea ?? [];
    }

    return pool
      .filter((c) => uidSet.has(c.uid))
      .map((c) => {
        const explicit = modal.cardOriginByUid?.[c.uid];
        let origin: OriginKind | undefined = explicit;
        if (!origin) {
          if (modal.sourceZone === "encounterDeck") origin = "encounterDeck";
          else if (modal.sourceZone === "deck") origin = "deck";
          else if (modal.sourceZone === "discard") origin = "discard";
          else if (modal.sourceZone === "deck_and_discard") {
            origin = deckSet.has(c.uid) ? "deck" : "discard";
          } else if (modal.sourceZone === "hand") origin = "hand";
          else if (modal.sourceZone === "playArea") origin = "playArea";
        }
        return { id: c.uid, code: c.code, origin };
      });
  }, [modal, state]);

  const deckItemsCount = useMemo(
    () => items.filter((it) => it.origin === "deck").length,
    [items]
  );
  const discardItemsCount = useMemo(
    () => items.filter((it) => it.origin === "discard").length,
    [items]
  );

  const visibleItems = useMemo(() => {
    if (originFilter === "all") return items;
    return items.filter((it) => it.origin === originFilter);
  }, [items, originFilter]);

  if (!modal) return null;

  const isOwner = canControl(modal.playerId);
  const minSelect = modal.minSelect ?? 1;
  const maxSelect = modal.maxSelect ?? 1;
  const isSideSchemeReward = modal.id.startsWith("pss_");
  const isObligationModal = modal.id.startsWith("obm_");
  const modalHeaderCard = catalog.byCode.get(modal.cardCode);
  const showDeckDiscardFilter =
    modal.sourceZone === "deck_and_discard" && deckItemsCount > 0 && discardItemsCount > 0;

  const toggleCard = (id: string) => {
    if (!isOwner) return;
    if (maxSelect === 1) {
      setSelected((prev) => (prev[0] === id ? [] : [id]));
      return;
    }
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= maxSelect) return prev;
      return [...prev, id];
    });
  };

  const handleConfirm = () => {
    if (selected.length < minSelect) return;
    const picked = [...selected];
    setSelected([]);
    setOriginFilter("all");
    onResolve({ selectedUids: picked });
  };

  const renderOriginBadge = (origin?: OriginKind) => {
    if (origin === "deck") {
      return (
        <span className="absolute top-1.5 left-1.5 rounded border border-black bg-sky-500 px-1.5 py-0.5 text-[9px] font-black text-black shadow">
          📦 Maço
        </span>
      );
    }
    if (origin === "discard") {
      return (
        <span className="absolute top-1.5 left-1.5 rounded border border-black bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-black shadow">
          🗑️ Descart
        </span>
      );
    }
    if (origin === "setAside") {
      return (
        <span className="absolute top-1.5 left-1.5 rounded border border-black bg-fuchsia-400 px-1.5 py-0.5 text-[9px] font-black text-black shadow">
          ✨ Fora de joc
        </span>
      );
    }
    if (origin === "encounterDeck") {
      return (
        <span className="absolute top-1.5 left-1.5 rounded border border-black bg-rose-500 px-1.5 py-0.5 text-[9px] font-black text-white shadow">
          💀 Encontres
        </span>
      );
    }
    return null;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="comic-panel max-h-[88vh] w-full max-w-3xl overflow-y-auto bg-slate-950 p-5 text-slate-100">
        {/* Header */}
        <div className="mb-4 flex items-start justify-between gap-3 border-b-2 border-yellow-400/50 pb-3">
          <div className="space-y-1">
            <div className="text-[11px] font-bold tracking-wider text-yellow-400 uppercase">
              {isObligationModal
                ? "📋 Obligació d'Encontre"
                : isSideSchemeReward
                ? "🏆 Recompensa de Pla Secundari"
                : "Habilitat d'Identitat"}{" "}
              · {modal.cardName}
            </div>
            <h2 className="font-comic text-2xl tracking-wide text-white">{modal.title}</h2>
            <p className="text-xs text-slate-300">{modal.subtitle}</p>
            {modalHeaderCard && (isObligationModal || modal.mode === "choose_option") && (
              <button
                type="button"
                onClick={() => onInspect(modalHeaderCard)}
                className="comic-btn mt-1 bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-sky-300 hover:bg-slate-700"
              >
                👁️ Veure carta «{modalHeaderCard.name}» en gran
              </button>
            )}
            {modal.sourceSummary && (
              <div className="inline-block rounded-md border border-sky-400/50 bg-sky-950/70 px-2.5 py-1 text-[11px] font-black text-sky-200">
                {modal.sourceSummary}
              </div>
            )}
          </div>
          {isOwner && modal.mode !== "peek_view" && (
            <button
              onClick={() => {
                setSelected([]);
                setOriginFilter("all");
                onCancel();
              }}
              className="comic-btn bg-slate-800 px-3 py-1 text-xs font-bold text-slate-200 hover:bg-slate-700"
            >
              ✕ Ometre
            </button>
          )}
        </div>

        {/* Mode: Choose Option / Choose Deck (Jessica Drew, Gwen Stacy) */}
        {(modal.mode === "peek_choose_deck" || modal.mode === "choose_option") && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {(modal.options ?? []).map((opt) => (
              <button
                key={opt.id}
                disabled={!isOwner || opt.disabled}
                onClick={() => onResolve({ optionId: opt.id })}
                className={`comic-btn flex flex-col items-start gap-1 p-3 text-left transition ${
                  opt.disabled
                    ? "cursor-not-allowed bg-slate-900 text-slate-500 opacity-50"
                    : "bg-sky-600 text-white hover:bg-sky-500"
                }`}
              >
                <span className="text-sm font-black">{opt.label}</span>
                {opt.description && (
                  <span className="text-[11px] font-semibold opacity-90">{opt.description}</span>
                )}
              </button>
            ))}
          </div>
        )}

        {/* Mode: Peek View (read-only reveal of top card) */}
        {modal.mode === "peek_view" && (
          <div className="flex flex-col items-center gap-4">
            {items.map((item) => {
              const ci = catalog.byCode.get(item.code);
              const img = getCardImageUrl(ci);
              return (
                <div
                  key={item.id}
                  className="flex flex-col items-center gap-3 rounded-lg border-3 border-black bg-slate-900 p-4 sm:flex-row sm:items-start"
                >
                  {img && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={img}
                      alt={ci?.name ?? item.code}
                      onClick={() => ci && onInspect(ci)}
                      className="h-64 w-auto cursor-pointer rounded border-2 border-black object-contain shadow-lg transition hover:scale-[1.03]"
                    />
                  )}
                  <div className="max-w-sm space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-comic text-xl text-yellow-300">
                        {ci?.name ?? item.code}
                      </h3>
                      {ci && (
                        <button
                          onClick={() => onInspect(ci)}
                          className="comic-btn bg-slate-800 px-2 py-0.5 text-[11px] text-sky-300"
                        >
                          👁️ Ampliar
                        </button>
                      )}
                    </div>
                    <div className="text-xs font-bold text-slate-400">
                      {ci?.type_name}
                      {ci?.cost != null ? ` · Cost ${ci.cost}` : ""}
                      {ci?.boost != null ? ` · Impuls ${"★".repeat(ci.boost)}` : ""}
                    </div>
                    {ci?.traits && (
                      <div className="text-[11px] font-bold italic text-amber-300">{ci.traits}</div>
                    )}
                    <p className="whitespace-pre-line text-xs leading-relaxed text-slate-200">
                      {cleanCardText(ci?.text || ci?.real_text || "")}
                    </p>
                  </div>
                </div>
              );
            })}
            <button
              disabled={!isOwner}
              onClick={() => onResolve({})}
              className="comic-btn bg-emerald-500 px-6 py-2 text-sm font-black text-black hover:bg-emerald-400"
            >
              ✓ Entesos (Tancar)
            </button>
          </div>
        )}

        {/* Mode: Card Selection Grid */}
        {modal.mode !== "peek_choose_deck" &&
          modal.mode !== "choose_option" &&
          modal.mode !== "peek_view" && (
            <>
              {/* Quick origin filter tabs when cards exist in BOTH deck and discard */}
              {showDeckDiscardFilter && (
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-black text-slate-400 uppercase">Filtrar origen:</span>
                  <button
                    type="button"
                    onClick={() => setOriginFilter("all")}
                    className={`rounded-md border-2 border-black px-2.5 py-1 text-xs font-black cursor-pointer ${
                      originFilter === "all"
                        ? "bg-yellow-400 text-black"
                        : "bg-slate-800 text-slate-200 hover:bg-slate-700"
                    }`}
                  >
                    Totes ({items.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setOriginFilter("deck")}
                    className={`rounded-md border-2 border-black px-2.5 py-1 text-xs font-black cursor-pointer ${
                      originFilter === "deck"
                        ? "bg-sky-400 text-black"
                        : "bg-slate-800 text-sky-200 hover:bg-slate-700"
                    }`}
                  >
                    📦 Maço ({deckItemsCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setOriginFilter("discard")}
                    className={`rounded-md border-2 border-black px-2.5 py-1 text-xs font-black cursor-pointer ${
                      originFilter === "discard"
                        ? "bg-amber-400 text-black"
                        : "bg-slate-800 text-amber-200 hover:bg-slate-700"
                    }`}
                  >
                    🗑️ Descart ({discardItemsCount})
                  </button>
                </div>
              )}

              {visibleItems.length === 0 ? (
                <div className="rounded border-2 border-slate-700 bg-slate-900 p-4 text-center text-sm text-slate-400">
                  No hi ha cartes elegibles disponibles.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {visibleItems.map((item) => {
                    const ci = catalog.byCode.get(item.code);
                    const img = getCardImageUrl(ci);
                    const isPicked = selected.includes(item.id);
                    return (
                      <div
                        key={item.id}
                        onClick={() => toggleCard(item.id)}
                        className={`relative flex cursor-pointer flex-col overflow-hidden rounded-lg border-3 transition ${
                          isPicked
                            ? "scale-[1.03] border-yellow-400 bg-yellow-950/50 ring-2 ring-yellow-300"
                            : "border-black bg-slate-900 hover:border-sky-400"
                        }`}
                      >
                        {img ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={img}
                            alt={ci?.name ?? item.code}
                            className="aspect-[5/7] w-full object-cover"
                          />
                        ) : (
                          <div className="flex aspect-[5/7] items-center justify-center bg-slate-800 p-2 text-center text-xs font-bold">
                            {ci?.name ?? item.code}
                          </div>
                        )}
                        {renderOriginBadge(item.origin)}
                        <div className="flex items-center justify-between gap-1 bg-slate-950/90 px-2 py-1.5">
                          <div className="min-w-0">
                            <div className="truncate text-[11px] font-black text-white">
                              {ci?.name ?? item.code}
                            </div>
                            <div className="truncate text-[10px] text-slate-400">
                              {ci?.type_name}
                              {ci?.cost != null ? ` · C:${ci.cost}` : ""}
                              {ci?.boost != null ? ` · ★${ci.boost}` : ""}
                            </div>
                          </div>
                          {ci && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onInspect(ci);
                              }}
                              title="Veure carta en gran"
                              className="shrink-0 rounded border border-slate-600 bg-slate-800 px-1.5 py-0.5 text-[10px] text-sky-300 hover:bg-slate-700"
                            >
                              👁️
                            </button>
                          )}
                        </div>
                        {isPicked && (
                          <div className="absolute top-1.5 right-1.5 rounded-full border-2 border-black bg-yellow-400 px-2 py-0.5 text-[10px] font-black text-black shadow">
                            ✓
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t-2 border-slate-800 pt-3">
                <div className="text-xs font-bold text-slate-300">
                  Seleccionades: {selected.length} / {minSelect === maxSelect ? maxSelect : `${minSelect}–${maxSelect}`}
                </div>
                <div className="flex items-center gap-2">
                  {isOwner && (
                    <button
                      onClick={() => {
                        setSelected([]);
                        setOriginFilter("all");
                        onCancel();
                      }}
                      className="comic-btn bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
                    >
                      Ometre
                    </button>
                  )}
                  <button
                    disabled={!isOwner || selected.length < minSelect}
                    onClick={handleConfirm}
                    className={`comic-btn px-4 py-1.5 text-xs font-black ${
                      !isOwner || selected.length < minSelect
                        ? "cursor-not-allowed bg-slate-800 text-slate-500"
                        : "bg-yellow-400 text-black hover:bg-yellow-300"
                    }`}
                  >
                    ✓ Confirmar selecció
                  </button>
                </div>
              </div>
            </>
          )}
      </div>
    </div>
  );
}
