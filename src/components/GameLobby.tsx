"use client";

import React, { useEffect, useState } from "react";
import {
  Copy,
  Check,
  Users,
  Swords,
  Play,
  Plus,
  Trash2,
  Download,
  Wifi,
  BookOpen,
  ArrowLeft,
  Sparkles,
  HelpCircle,
  Layers,
  BookMarked,
  ChevronDown,
  ChevronUp,
  Sliders,
} from "lucide-react";
import type {
  CustomSavedDeck,
  ExpertSetCode,
  GameState,
  PlayerAspect,
  StandardSetCode,
} from "@/types/marvel";
import type { GameAction } from "@/lib/gameEngine";
import {
  ASPECT_LABELS,
  CORE_STARTER_PRESETS,
  EXPERT_SET_OPTIONS,
  STANDARD_SET_OPTIONS,
  type CardCatalogIndex,
} from "@/lib/cards";
import { listCustomDecks } from "@/lib/saveGames";
import { CardVisual } from "@/components/CardVisual";
import { CampaignLogModal } from "@/components/CampaignLogModal";

interface GameLobbyProps {
  state: GameState;
  myPlayerId: string;
  isHost: boolean;
  peersCount: number;
  connectionStatus: "connecting" | "connected" | "error";
  catalog: CardCatalogIndex;
  onDispatch: (action: GameAction) => void;
  onLeave: () => void;
  onOpenBrowser: () => void;
  onOpenTutorial: () => void;
  onOpenDeckBuilder: (forPlayerId: string) => void;
}

export function GameLobby({
  state,
  myPlayerId,
  isHost,
  peersCount,
  connectionStatus,
  catalog,
  onDispatch,
  onLeave,
  onOpenBrowser,
  onOpenTutorial,
  onOpenDeckBuilder,
}: GameLobbyProps) {
  const [copied, setCopied] = useState(false);
  const [customDecks, setCustomDecks] = useState<CustomSavedDeck[]>([]);
  const [importInputs, setImportInputs] = useState<Record<string, string>>({});
  const [importLoading, setImportLoading] = useState<Record<string, boolean>>({});
  const [importErrors, setImportErrors] = useState<Record<string, string>>({});
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [campaignOpen, setCampaignOpen] = useState(false);

  useEffect(() => {
    setCustomDecks(listCustomDecks());
  }, []);

  const selectedVillain =
    catalog.villains.find((v) => v.setCode === state.scenario.villainSetCode) ??
    catalog.villains[0];
  const selectedModular =
    catalog.modulars.find((m) => m.setCode === state.scenario.modularSetCode) ??
    catalog.modulars[0];

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${window.location.pathname}?room=${state.roomId}`
      : `?room=${state.roomId}`;

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleImportDeck = async (playerId: string) => {
    const raw = (importInputs[playerId] ?? "").trim();
    if (!raw) return;
    // Extract numeric ID from MarvelCDB URL or plain ID
    const match = raw.match(/(\d+)/);
    if (!match) {
      setImportErrors((prev) => ({ ...prev, [playerId]: "Introdueix un ID o enllaç vàlid de MarvelCDB" }));
      return;
    }
    const deckId = match[1];
    setImportLoading((prev) => ({ ...prev, [playerId]: true }));
    setImportErrors((prev) => ({ ...prev, [playerId]: "" }));

    try {
      const res = await fetch(`/api/decklist/${deckId}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No s'ha pogut importar el maço");
      }
      const validAspects: PlayerAspect[] = [
        "justice",
        "aggression",
        "leadership",
        "protection",
        "pool",
      ];
      const aspect: PlayerAspect = validAspects.includes(data.aspect) ? data.aspect : "justice";

      onDispatch({
        type: "UPDATE_LOBBY_PLAYER",
        playerId,
        deckChoice: {
          heroCode: data.hero_code,
          aspect,
          deckName: `${data.name} (#${data.id})`,
          marvelcdbId: data.id,
          slots: data.slots,
        },
      });
      setImportInputs((prev) => ({ ...prev, [playerId]: "" }));
    } catch (err) {
      setImportErrors((prev) => ({
        ...prev,
        [playerId]: err instanceof Error ? err.message : "Error important maço",
      }));
    } finally {
      setImportLoading((prev) => ({ ...prev, [playerId]: false }));
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      {/* Top Room Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-900/85 border border-slate-800 rounded-2xl p-4 shadow-xl">
        <div className="flex items-center gap-3">
          <button
            onClick={onLeave}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            title="Sortir de la sala"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-widest text-slate-400">
                Sala Multijugador
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                <Wifi className="w-3 h-3" />
                {connectionStatus === "connected"
                  ? peersCount > 0
                    ? `${peersCount} ${peersCount === 1 ? "amic connectat" : "amics connectats"}`
                    : "Esperant jugadors (o juga sol)"
                  : "Connectant P2P..."}
              </span>
            </div>
            <div className="flex items-center gap-3 mt-0.5">
              <span className="text-2xl font-black tracking-widest text-white font-mono">
                {state.roomId}
              </span>
              <button
                onClick={copyInvite}
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 text-xs font-bold cursor-pointer transition"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Enllaç copiat!" : "Copiar enllaç d'invitació"}
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setCampaignOpen(true)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition ${
              state.campaign?.enabled
                ? "bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/50 text-amber-200"
                : "bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200"
            }`}
            title="Obrir el Quadern de Campanya i el Tauler de Proves"
          >
            <BookMarked className="w-4 h-4 text-amber-400" /> Campanya
          </button>
          <button
            onClick={onOpenTutorial}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-emerald-300 cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" /> Tutorial
          </button>
          <button
            onClick={onOpenBrowser}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-amber-400" /> Explorar Cartes
          </button>
          {isHost && (
            <button
              onClick={() => onDispatch({ type: "START_GAME" })}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-black text-sm shadow-lg shadow-red-600/30 cursor-pointer transition"
            >
              <Play className="w-4 h-4 fill-current" /> Començar Partida!
            </button>
          )}
        </div>
      </div>

      {/* Main Grid: Scenario + Players */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Scenario Selector */}
        <div className="lg:col-span-5 bg-slate-900/85 border border-slate-800 rounded-2xl p-5 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black text-white flex items-center gap-2">
              <Swords className="w-5 h-5 text-red-500" /> Escenari del Vilà
            </h2>
            {!isHost && (
              <span className="text-[11px] text-slate-400">Només l&apos;amfitrió pot canviar-lo</span>
            )}
          </div>

          {/* Quick Core Villains */}
          <div className="grid grid-cols-3 gap-2">
            {["rhino", "klaw", "ultron"].map((code) => {
              const v = catalog.villains.find((x) => x.setCode === code);
              if (!v) return null;
              const active = state.scenario.villainSetCode === code;
              return (
                <button
                  key={code}
                  disabled={!isHost}
                  onClick={() => onDispatch({ type: "UPDATE_SCENARIO", scenario: { villainSetCode: code } })}
                  className={`p-2 rounded-xl border text-center transition cursor-pointer disabled:cursor-default ${
                    active
                      ? "bg-red-600/20 border-red-500 text-white shadow-md shadow-red-600/20"
                      : "bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-600"
                  }`}
                >
                  <div className="text-xs font-black truncate">{v.name}</div>
                  <div className="text-[10px] text-slate-400">{v.stages.length} fases</div>
                </button>
              );
            })}
          </div>

          {/* All Villains Dropdown */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Tots els vilans de MarvelCDB ({catalog.villains.length})
            </label>
            <select
              disabled={!isHost}
              value={state.scenario.villainSetCode}
              onChange={(e) =>
                onDispatch({
                  type: "UPDATE_SCENARIO",
                  scenario: { villainSetCode: e.target.value },
                })
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-red-500 disabled:opacity-60"
            >
              {catalog.villains.map((v) => (
                <option key={v.setCode} value={v.setCode}>
                  {v.name}
                  {v.isLeader ? " [Líder Civil War]" : v.isMultiVillain ? " [Multi-Vilà]" : ""} —{" "}
                  {v.packName} ({v.encounterCount} cartes)
                </option>
              ))}
            </select>
            {(selectedVillain?.isMultiVillain || selectedVillain?.isLeader) && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {selectedVillain.isMultiVillain && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/50 text-[10px] font-bold text-rose-200">
                    ⚔️ Escenari Multi-Vilà simultani
                  </span>
                )}
                {selectedVillain.isLeader && (
                  <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 border border-indigo-400/50 text-[10px] font-bold text-indigo-200">
                    🛡️ Líder de Civil War (recomanat Estàndard PvP)
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Difficulty */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Dificultat
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(["standard", "expert"] as const).map((diff) => (
                <button
                  key={diff}
                  disabled={!isHost}
                  onClick={() =>
                    onDispatch({
                      type: "UPDATE_SCENARIO",
                      scenario: {
                        difficulty: diff,
                        expertSetCode: diff === "expert" ? state.scenario.expertSetCode && state.scenario.expertSetCode !== "none" ? state.scenario.expertSetCode : "expert" : "none",
                      },
                    })
                  }
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition cursor-pointer disabled:cursor-default ${
                    state.scenario.difficulty === diff
                      ? diff === "expert"
                        ? "bg-amber-500/20 border-amber-400 text-amber-200"
                        : "bg-sky-500/20 border-sky-400 text-sky-200"
                      : "bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700"
                  }`}
                >
                  {diff === "standard" ? "Estàndard (Fases I-II)" : "Expert (Fases II-III + Set Expert)"}
                </button>
              ))}
            </div>
          </div>

          {/* Collapsible Advanced Expansion Options (Zero Soroll!) */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/50 overflow-hidden">
            <button
              type="button"
              onClick={() => setAdvancedOpen((v) => !v)}
              className="w-full px-3 py-2 flex items-center justify-between text-xs font-bold text-slate-300 hover:text-white cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-sky-400" />
                Opcions avançades d&apos;expansió (Estàndard I–III / Expert I–II)
              </span>
              {advancedOpen ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>
            {advancedOpen && (
              <div className="px-3 pb-3 pt-1 space-y-2.5 border-t border-slate-800/80">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Conjunt Estàndard
                  </label>
                  <select
                    disabled={!isHost}
                    value={state.scenario.standardSetCode ?? "standard"}
                    onChange={(e) =>
                      onDispatch({
                        type: "UPDATE_SCENARIO",
                        scenario: { standardSetCode: e.target.value as StandardSetCode },
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white disabled:opacity-60"
                  >
                    {STANDARD_SET_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Conjunt Expert
                  </label>
                  <select
                    disabled={!isHost}
                    value={
                      state.scenario.expertSetCode ??
                      (state.scenario.difficulty === "expert" ? "expert" : "none")
                    }
                    onChange={(e) => {
                      const val = e.target.value as ExpertSetCode;
                      onDispatch({
                        type: "UPDATE_SCENARIO",
                        scenario: {
                          expertSetCode: val,
                          difficulty: val === "none" ? "standard" : "expert",
                        },
                      });
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white disabled:opacity-60"
                  >
                    {EXPERT_SET_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Modular Set */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Conjunt Modular d&apos;Encontres ({catalog.modulars.length})
            </label>
            <select
              disabled={!isHost}
              value={state.scenario.modularSetCode}
              onChange={(e) =>
                onDispatch({
                  type: "UPDATE_SCENARIO",
                  scenario: { modularSetCode: e.target.value },
                })
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-500 disabled:opacity-60"
            >
              {catalog.modulars.map((m) => (
                <option key={m.setCode} value={m.setCode}>
                  {m.name} — {m.packName} ({m.cardCount} cartes)
                </option>
              ))}
            </select>
          </div>

          {/* Villain & Main Scheme Preview */}
          {selectedVillain && (
            <div className="flex items-center justify-center gap-3 pt-2 bg-slate-950/70 border border-slate-800 rounded-xl p-3">
              <CardVisual card={selectedVillain.stages[0]} size="sm" />
              <CardVisual card={selectedVillain.mainSchemes[0]} size="sm" landscape />
            </div>
          )}

          {selectedModular && (
            <p className="text-xs text-slate-400">
              El maço d&apos;encontres inclourà automàticament:{" "}
              <strong className="text-slate-200">{selectedVillain?.name}</strong> +{" "}
              <strong className="text-slate-200">
                {STANDARD_SET_OPTIONS.find(
                  (o) => o.code === (state.scenario.standardSetCode ?? "standard")
                )?.label.split(" (")[0] ?? "Estàndard I"}
              </strong>
              {(state.scenario.expertSetCode ??
                (state.scenario.difficulty === "expert" ? "expert" : "none")) !== "none"
                ? ` + ${
                    EXPERT_SET_OPTIONS.find(
                      (o) =>
                        o.code ===
                        (state.scenario.expertSetCode ??
                          (state.scenario.difficulty === "expert" ? "expert" : "none"))
                    )?.label.split(" (")[0] ?? "Expert I"
                  }`
                : ""}{" "}
              + <strong className="text-amber-300">{selectedModular.name}</strong> + obligacions dels herois.
            </p>
          )}
        </div>

        {/* Right: Players & Decks */}
        <div className="lg:col-span-7 bg-slate-900/85 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-black text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-sky-400" /> Herois a la Sala ({state.lobbyPlayers.length}/4)
            </h2>
            {isHost && state.lobbyPlayers.length < 4 && (
              <button
                onClick={() => onDispatch({ type: "ADD_LOCAL_PLAYER" })}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-sky-300 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Afegir Heroi Local (2 mans)
              </button>
            )}
          </div>

          <div className="space-y-4">
            {state.lobbyPlayers.map((lp) => {
              const canEdit = lp.id === myPlayerId || (isHost && lp.id.startsWith("local_"));
              const heroCard = catalog.byCode.get(lp.deckChoice.heroCode);
              const aspectMeta = ASPECT_LABELS[lp.deckChoice.aspect];

              return (
                <div
                  key={lp.id}
                  className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-start gap-4">
                    <CardVisual card={heroCard} size="xs" className="shrink-0" />

                    <div className="flex-1 min-w-0 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {canEdit ? (
                            <input
                              type="text"
                              value={lp.name}
                              onChange={(e) =>
                                onDispatch({
                                  type: "UPDATE_LOBBY_PLAYER",
                                  playerId: lp.id,
                                  name: e.target.value,
                                })
                              }
                              className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-sm font-bold text-white w-40 focus:outline-none focus:border-sky-500"
                            />
                          ) : (
                            <span className="font-bold text-white">{lp.name}</span>
                          )}
                          {lp.isHost && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                              Amfitrió
                            </span>
                          )}
                          {lp.id === myPlayerId && (
                            <span className="px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 text-[10px] font-bold">
                              Tu
                            </span>
                          )}
                        </div>

                        {isHost && !lp.isHost && (
                          <button
                            onClick={() => onDispatch({ type: "REMOVE_LOBBY_PLAYER", playerId: lp.id })}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-900/50 text-slate-400 hover:text-red-300 cursor-pointer"
                            title="Eliminar jugador"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {canEdit ? (
                        <>
                          {/* Quick starter presets */}
                          <div className="flex flex-wrap gap-1.5">
                            {CORE_STARTER_PRESETS.map((preset) => (
                              <button
                                key={preset.heroCode}
                                onClick={() =>
                                  onDispatch({
                                    type: "UPDATE_LOBBY_PLAYER",
                                    playerId: lp.id,
                                    deckChoice: {
                                      heroCode: preset.heroCode,
                                      aspect: preset.aspect,
                                      deckName: preset.label,
                                      marvelcdbId: undefined,
                                      slots: undefined,
                                    },
                                  })
                                }
                                className={`px-2 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                                  lp.deckChoice.heroCode === preset.heroCode && !lp.deckChoice.marvelcdbId
                                    ? "bg-sky-500/25 border-sky-400 text-white"
                                    : "bg-slate-900 border-slate-800 text-slate-400 hover:text-white"
                                }`}
                              >
                                {preset.label}
                              </button>
                            ))}
                          </div>

                          {/* Any Hero + Aspect selectors */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <select
                              value={lp.deckChoice.heroCode}
                              onChange={(e) => {
                                const h = catalog.heroes.find((x) => x.code === e.target.value);
                                onDispatch({
                                  type: "UPDATE_LOBBY_PLAYER",
                                  playerId: lp.id,
                                  deckChoice: {
                                    heroCode: e.target.value,
                                    deckName: `${h?.name ?? "Heroi"} (${ASPECT_LABELS[lp.deckChoice.aspect].name})`,
                                    marvelcdbId: undefined,
                                    slots: undefined,
                                  },
                                });
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-sky-500"
                            >
                              {catalog.heroes.map((h) => (
                                <option key={h.code} value={h.code}>
                                  {h.name} / {h.alterEgoName} ({h.packName})
                                </option>
                              ))}
                            </select>

                            <select
                              value={lp.deckChoice.aspect}
                              onChange={(e) => {
                                const nextAspect = e.target.value as PlayerAspect;
                                const h = catalog.heroes.find((x) => x.code === lp.deckChoice.heroCode);
                                onDispatch({
                                  type: "UPDATE_LOBBY_PLAYER",
                                  playerId: lp.id,
                                  deckChoice: {
                                    aspect: nextAspect,
                                    deckName: `${h?.name ?? "Heroi"} (${ASPECT_LABELS[nextAspect].name})`,
                                    marvelcdbId: undefined,
                                    slots: undefined,
                                  },
                                });
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-sky-500"
                            >
                              {(Object.keys(ASPECT_LABELS) as PlayerAspect[]).map((a) => (
                                <option key={a} value={a}>
                                  Aspecte: {ASPECT_LABELS[a].name}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Import from MarvelCDB + Custom Decks */}
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <input
                              type="text"
                              value={importInputs[lp.id] ?? ""}
                              onChange={(e) =>
                                setImportInputs((prev) => ({ ...prev, [lp.id]: e.target.value }))
                              }
                              placeholder="Importar maço de MarvelCDB (ex: 1 o URL)..."
                              className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                            />
                            <button
                              disabled={importLoading[lp.id]}
                              onClick={() => handleImportDeck(lp.id)}
                              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs font-bold cursor-pointer disabled:opacity-50"
                            >
                              <Download className="w-3.5 h-3.5" />
                              {importLoading[lp.id] ? "Important..." : "MarvelCDB"}
                            </button>
                            <button
                              onClick={() => onOpenDeckBuilder(lp.id)}
                              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/40 text-indigo-200 text-xs font-bold cursor-pointer"
                            >
                              <Layers className="w-3.5 h-3.5" /> Constructor
                            </button>
                          </div>
                          {customDecks.length > 0 && (
                            <div className="flex items-center gap-2">
                              <select
                                defaultValue=""
                                onChange={(e) => {
                                  const found = customDecks.find((d) => d.id === e.target.value);
                                  if (!found) return;
                                  onDispatch({
                                    type: "UPDATE_LOBBY_PLAYER",
                                    playerId: lp.id,
                                    deckChoice: {
                                      heroCode: found.heroCode,
                                      aspect: found.aspect,
                                      deckName: found.name,
                                      marvelcdbId: undefined,
                                      slots: found.slots,
                                    },
                                  });
                                }}
                                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-indigo-500/40 text-xs text-indigo-200"
                              >
                                <option value="" disabled>
                                  Carregar un dels teus maços guardats ({customDecks.length})...
                                </option>
                                {customDecks.map((d) => (
                                  <option key={d.id} value={d.id}>
                                    {d.name} ({Object.values(d.slots).reduce((a, b) => a + b, 0)} cartes)
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                          {importErrors[lp.id] && (
                            <p className="text-[11px] text-red-400">{importErrors[lp.id]}</p>
                          )}
                        </>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-slate-200">{lp.deckChoice.deckName}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${aspectMeta.bg} ${aspectMeta.border} ${aspectMeta.color}`}
                          >
                            {aspectMeta.name}
                          </span>
                        </div>
                      )}

                      {lp.deckChoice.marvelcdbId && (
                        <div className="inline-flex items-center gap-1 text-[11px] text-emerald-300 font-semibold">
                          <Sparkles className="w-3 h-3" /> Maço importat de MarvelCDB:{" "}
                          <span className="text-white">{lp.deckChoice.deckName}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <CampaignLogModal
        open={campaignOpen}
        campaign={state.campaign}
        evidenceCards={catalog.evidenceCards}
        onUpdate={(patch) => onDispatch({ type: "UPDATE_CAMPAIGN", patch })}
        onClose={() => setCampaignOpen(false)}
      />
    </div>
  );
}
