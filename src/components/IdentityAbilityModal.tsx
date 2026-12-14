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

  const cards = useMemo(() => {
    if (!modal) return [];
    const uidSet = new Set(modal.cardUids ?? []);
    const owner = state.players.find((p) => p.id === (modal.targetPlayerId ?? modal.playerId));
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
    return pool.filter((c) => uidSet.has(c.uid));
  }, [modal, state]);

  if (!modal) return null;

  const isOwner = canControl(modal.playerId);
  const minSelect = modal.minSelect ?? 1;
  const maxSelect = modal.maxSelect ?? 1;

  const toggleCard = (uid: string) => {
    if (!isOwner) return;
    if (maxSelect === 1) {
      setSelected((prev) => (prev[0] === uid ? [] : [uid]));
      return;
    }
    setSelected((prev) => {
      if (prev.includes(uid)) return prev.filter((id) => id !== uid);
      if (prev.length >= maxSelect) return prev;
      return [...prev, uid];
    });
  };

  const handleConfirm = () => {
    if (selected.length < minSelect) return;
    const picked = [...selected];
    setSelected([]);
    onResolve({ selectedUids: picked });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="comic-panel max-h-[88vh] w-full max-w-3xl overflow-y-auto bg-slate-950 p-5 text-slate-100">
        {/* Header */}
        <div className="mb-4 flex items-start justify-between gap-3 border-b-2 border-yellow-400/50 pb-3">
          <div>
            <div className="text-[11px] font-bold tracking-wider text-yellow-400 uppercase">
              Habilitat d&apos;Identitat · {modal.cardName}
            </div>
            <h2 className="font-comic text-2xl tracking-wide text-white">{modal.title}</h2>
            <p className="mt-1 text-xs text-slate-300">{modal.subtitle}</p>
          </div>
          {isOwner && modal.mode !== "peek_view" && (
            <button
              onClick={() => {
                setSelected([]);
                onCancel();
              }}
              className="comic-btn bg-slate-800 px-3 py-1 text-xs font-bold text-slate-200 hover:bg-slate-700"
            >
              ✕ Tancar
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
            {cards.map((inst) => {
              const ci = catalog.byCode.get(inst.code);
              const img = getCardImageUrl(ci);
              return (
                <div
                  key={inst.uid}
                  className="flex flex-col items-center gap-3 rounded-lg border-3 border-black bg-slate-900 p-4 sm:flex-row sm:items-start"
                >
                  {img && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={img}
                      alt={ci?.name ?? inst.code}
                      onClick={() => ci && onInspect(ci)}
                      className="h-64 w-auto cursor-pointer rounded border-2 border-black object-contain shadow-lg transition hover:scale-[1.03]"
                    />
                  )}
                  <div className="max-w-sm space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-comic text-xl text-yellow-300">
                        {ci?.name ?? inst.code}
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

        {/* Mode: Card Selection Grid (peek_pick_one, peek_encounter_thwart, search_zone, discard_hand_for_effect, select_play_card) */}
        {modal.mode !== "peek_choose_deck" &&
          modal.mode !== "choose_option" &&
          modal.mode !== "peek_view" && (
            <>
              {cards.length === 0 ? (
                <div className="rounded border-2 border-slate-700 bg-slate-900 p-4 text-center text-sm text-slate-400">
                  No hi ha cartes elegibles disponibles.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {cards.map((inst) => {
                    const ci = catalog.byCode.get(inst.code);
                    const img = getCardImageUrl(ci);
                    const isPicked = selected.includes(inst.uid);
                    return (
                      <div
                        key={inst.uid}
                        onClick={() => toggleCard(inst.uid)}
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
                            alt={ci?.name ?? inst.code}
                            className="aspect-[5/7] w-full object-cover"
                          />
                        ) : (
                          <div className="flex aspect-[5/7] items-center justify-center bg-slate-800 p-2 text-center text-xs font-bold">
                            {ci?.name ?? inst.code}
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-1 bg-slate-950/90 px-2 py-1.5">
                          <div className="min-w-0">
                            <div className="truncate text-[11px] font-black text-white">
                              {ci?.name ?? inst.code}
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
                        onCancel();
                      }}
                      className="comic-btn bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
                    >
                      Cancel·lar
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
