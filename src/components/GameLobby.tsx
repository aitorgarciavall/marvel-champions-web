"use client";

import React, { useEffect, useMemo, useState } from "react";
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
  Package,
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
  getCardImageUrl,
  getScenarioBoxMeta,
  type CardCatalogIndex,
  type VillainOption,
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
  const [boxFilter, setBoxFilter] = useState<"all" | "campaign" | "scenario">("all");

  useEffect(() => {
    setCustomDecks(listCustomDecks());
  }, []);

  const selectedVillain =
    catalog.villains.find((v) => v.setCode === state.scenario.villainSetCode) ??
    catalog.villains[0];
  const selectedModular =
    catalog.modulars.find((m) => m.setCode === state.scenario.modularSetCode) ??
    catalog.modulars[0];

  // Group all villains by their Expansion Box / Scenario Pack in chronological release order
  const scenarioBoxes = useMemo(() => {
    const byPack = new Map<
      string,
      {
        packCode: string;
        packName: string;
        villains: VillainOption[];
        meta: ReturnType<typeof getScenarioBoxMeta>;
      }
    >();
    for (const v of catalog.villains) {
      const code = v.packCode || "core";
      const existing = byPack.get(code);
      if (existing) {
        existing.villains.push(v);
      } else {
        byPack.set(code, {
          packCode: code,
          packName: v.packName,
          villains: [v],
          meta: getScenarioBoxMeta(code),
        });
      }
    }
    return Array.from(byPack.values()).sort((a, b) => a.meta.order - b.meta.order);
  }, [catalog.villains]);

  const activePackCode = selectedVillain?.packCode || "core";
  const activeBox =
    scenarioBoxes.find((b) => b.packCode === activePackCode) ?? scenarioBoxes[0];

  const visibleBoxes = useMemo(() => {
    if (boxFilter === "all") return scenarioBoxes;
    if (boxFilter === "campaign") {
      return scenarioBoxes.filter((b) => b.meta.kind === "base" || b.meta.kind === "campaign");
    }
    return scenarioBoxes.filter((b) => b.meta.kind === "scenario");
  }, [scenarioBoxes, boxFilter]);

  const boxModulars = useMemo(
    () => catalog.modulars.filter((m) => m.packCode === activePackCode),
    [catalog.modulars, activePackCode]
  );

  const handleSelectBox = (packCode: string) => {
    if (!isHost) return;
    const box = scenarioBoxes.find((b) => b.packCode === packCode);
    if (!box || box.villains.length === 0) return;
    const firstVillain = box.villains[0];
    const matchingMod = catalog.modulars.find((m) => m.packCode === packCode);
    onDispatch({
      type: "UPDATE_SCENARIO",
      scenario: {
        villainSetCode: firstVillain.setCode,
        ...(matchingMod ? { modularSetCode: matchingMod.setCode } : {}),
      },
    });
  };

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
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      {/* Top Room Header */}
      <div className="comic-panel flex flex-wrap items-center justify-between gap-4 bg-[#10265c] rounded-2xl p-4">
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
        {/* Left: 3-Step Visual Scenario Selector (Caixa -> Vilà -> Modular) */}
        <div className="comic-panel comic-villain-zone lg:col-span-6 rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-2xl text-[#ffde00] flex items-center gap-2">
              <Swords className="w-5 h-5 text-[#ffde00]" /> Escenari del Vilà
            </h2>
            {!isHost && (
              <span className="text-[11px] text-slate-300 font-bold">
                Només l&apos;amfitrió pot canviar-lo
              </span>
            )}
          </div>

          {/* ===== PAS 1: TRIA LA CAIXA / EXPANSIÓ ===== */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#ffde00] text-black border-2 border-black text-xs font-black shadow-[2px_2px_0_#000]">
                  1
                </span>
                <span className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-[#ffde00]" /> Tria la Caixa o Pack ({scenarioBoxes.length})
                </span>
              </div>
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: "all", label: "Totes" },
                    { id: "campaign", label: "Caixes" },
                    { id: "scenario", label: "Packs" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setBoxFilter(tab.id)}
                    className={`px-2 py-0.5 rounded text-[10px] font-black uppercase cursor-pointer border-2 border-black transition ${
                      boxFilter === tab.id
                        ? "bg-[#ffde00] text-black shadow-[2px_2px_0_#000]"
                        : "bg-slate-950/80 text-slate-300 hover:bg-slate-900"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[360px] overflow-y-auto pr-1 pt-0.5 pb-1">
              {visibleBoxes.map((box) => {
                const isSelected = box.packCode === activePackCode;
                const kindLabel =
                  box.meta.kind === "base"
                    ? "Bàsica"
                    : box.meta.kind === "campaign"
                    ? "Campanya"
                    : "Pack";
                const isFlatCover = !["cw", "fne", "gob", "twc", "toafk", "hood", "tt"].includes(
                  box.packCode
                );
                return (
                  <button
                    key={box.packCode}
                    type="button"
                    disabled={!isHost}
                    onClick={() => handleSelectBox(box.packCode)}
                    className={`group relative flex flex-col rounded-xl border-[2.5px] overflow-hidden transition text-left cursor-pointer disabled:cursor-default ${
                      isSelected
                        ? "bg-[#1a1333] border-[#ffde00] shadow-[4px_4px_0_#000] -translate-y-0.5 ring-2 ring-[#ffde00]/60"
                        : "bg-[#09122b]/95 border-black hover:border-amber-300/80 hover:bg-[#101e45] shadow-[3px_3px_0_#000]"
                    }`}
                  >
                    {/* Selected badge */}
                    {isSelected && (
                      <span className="absolute top-1.5 right-1.5 z-10 w-5 h-5 rounded-full bg-[#ffde00] border-2 border-black flex items-center justify-center text-black shadow">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                    {/* Box type tag */}
                    <span
                      className={`absolute top-1.5 left-1.5 z-10 px-1.5 py-0.5 rounded text-[8.5px] font-black uppercase border border-black shadow-sm ${
                        box.meta.kind === "base"
                          ? "bg-[#e62429] text-white"
                          : box.meta.kind === "campaign"
                          ? "bg-[#1565ff] text-white"
                          : "bg-purple-600 text-white"
                      }`}
                    >
                      {kindLabel}
                    </span>
                    {/* Official Flat Front Cover (Caràtula) */}
                    <div className="w-full aspect-square bg-slate-950 overflow-hidden flex items-center justify-center">
                      <img
                        src={box.meta.boxImage}
                        alt={box.packName}
                        loading="lazy"
                        className={`w-full h-full group-hover:scale-105 transition-transform duration-200 ${
                          isFlatCover ? "object-cover" : "object-contain p-1"
                        }`}
                      />
                    </div>
                    <div className="w-full px-2 py-1.5 border-t-2 border-black bg-[#09122b]">
                      <div
                        className={`text-[11px] font-black leading-tight line-clamp-1 ${
                          isSelected ? "text-[#ffde00]" : "text-white"
                        }`}
                      >
                        {box.packName}
                      </div>
                      <div className="text-[9.5px] font-bold text-slate-300 mt-0.5">
                        {box.villains.length}{" "}
                        {box.villains.length === 1 ? "vilà" : "vilans"}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* ===== PAS 2: TRIA EL VILÀ D'AQUESTA CAIXA ===== */}
          {activeBox && (
            <div className="space-y-2.5 pt-1 border-t-2 border-black/50">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#e62429] text-white border-2 border-black text-xs font-black shadow-[2px_2px_0_#000] shrink-0">
                    2
                  </span>
                  <span className="text-xs font-black uppercase tracking-wider text-white truncate">
                    Tria el Vilà — <span className="text-[#ffde00]">{activeBox.packName}</span>
                  </span>
                </div>
                <span className="text-[10px] font-black text-slate-300 shrink-0">
                  {activeBox.villains.length} {activeBox.villains.length === 1 ? "escenari" : "escenaris"}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {activeBox.villains.map((v) => {
                  const active = state.scenario.villainSetCode === v.setCode;
                  const img = getCardImageUrl(v.stages[0]);
                  return (
                    <button
                      key={v.setCode}
                      type="button"
                      disabled={!isHost}
                      onClick={() =>
                        onDispatch({
                          type: "UPDATE_SCENARIO",
                          scenario: { villainSetCode: v.setCode },
                        })
                      }
                      className={`group flex flex-col rounded-xl border-[2.5px] overflow-hidden text-left transition cursor-pointer disabled:cursor-default ${
                        active
                          ? "bg-red-700/35 border-[#ffde00] shadow-[4px_4px_0_#000] -translate-y-0.5"
                          : "bg-[#09122b]/90 border-black hover:border-red-400 shadow-[2px_2px_0_#000]"
                      }`}
                    >
                      <div className="relative w-full h-20 bg-slate-950 overflow-hidden">
                        {img ? (
                          <img
                            src={img}
                            alt={v.name}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-200"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs font-black text-red-300 p-2 text-center">
                            {v.name}
                          </div>
                        )}
                        {active && (
                          <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#ffde00] border-2 border-black flex items-center justify-center text-black">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>
                        )}
                        {v.isMultiVillain && (
                          <span className="absolute bottom-1 left-1 px-1 py-0.5 rounded bg-rose-600/95 border border-black text-[8px] font-black text-white uppercase">
                            Multi-Vilà
                          </span>
                        )}
                        {v.isLeader && (
                          <span className="absolute bottom-1 left-1 px-1 py-0.5 rounded bg-indigo-600/95 border border-black text-[8px] font-black text-white uppercase">
                            Civil War
                          </span>
                        )}
                      </div>
                      <div className="p-2">
                        <div
                          className={`text-xs font-black leading-tight truncate ${
                            active ? "text-[#ffde00]" : "text-white"
                          }`}
                        >
                          {v.name}
                        </div>
                        <div className="text-[10px] font-bold text-slate-300 mt-0.5">
                          {v.stages.length} fases · {v.encounterCount} cartes
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {(selectedVillain?.isMultiVillain || selectedVillain?.isLeader) && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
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
          )}

          {/* Difficulty */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-300">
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

          {/* ===== PAS 3: TRIA EL CONJUNT MODULAR ===== */}
          <div className="space-y-2.5 pt-1 border-t-2 border-black/50">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-400 text-black border-2 border-black text-xs font-black shadow-[2px_2px_0_#000] shrink-0">
                3
              </span>
              <span className="text-xs font-black uppercase tracking-wider text-white">
                Tria el Conjunt Modular d&apos;Encontres
              </span>
            </div>

            {/* Quick Thematic Modulars from the selected Box */}
            {boxModulars.length > 0 && (
              <div className="space-y-1">
                <div className="text-[10px] font-black uppercase tracking-wider text-amber-200">
                  Recomanats de «{activeBox?.packName}»:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {boxModulars.map((m) => {
                    const isModActive = state.scenario.modularSetCode === m.setCode;
                    return (
                      <button
                        key={m.setCode}
                        type="button"
                        disabled={!isHost}
                        onClick={() =>
                          onDispatch({
                            type: "UPDATE_SCENARIO",
                            scenario: { modularSetCode: m.setCode },
                          })
                        }
                        className={`px-2.5 py-1 rounded-lg border-2 text-[11px] font-black transition cursor-pointer disabled:cursor-default ${
                          isModActive
                            ? "bg-[#ffde00] border-black text-black shadow-[2px_2px_0_#000]"
                            : "bg-[#09122b] border-black text-amber-100 hover:border-amber-400"
                        }`}
                      >
                        {isModActive ? "✓ " : ""}
                        {m.name} ({m.cardCount})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Full Catalog Modular Selector (any expansion!) */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
                O tria qualsevol modular del catàleg ({catalog.modulars.length}):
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
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border-2 border-black text-sm text-white focus:outline-none focus:border-[#ffde00] disabled:opacity-60"
              >
                {catalog.modulars.map((m) => (
                  <option key={m.setCode} value={m.setCode}>
                    {m.name} — {m.packName} ({m.cardCount} cartes)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Box + Villain + Main Scheme Preview */}
          {selectedVillain && activeBox && (
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2 bg-slate-950/75 border-2 border-black rounded-xl p-3 shadow-[3px_3px_0_#000]">
              <div className="flex flex-col items-center gap-1 max-w-[104px]">
                <img
                  src={activeBox.meta.boxImage}
                  alt={activeBox.packName}
                  className="h-24 w-24 object-cover rounded-lg border-2 border-black shadow-[3px_3px_0_#000]"
                />
                <span className="text-[9px] font-black text-[#ffde00] text-center leading-tight line-clamp-2">
                  {activeBox.packName}
                </span>
              </div>
              <CardVisual card={selectedVillain.stages[0]} size="sm" />
              <CardVisual card={selectedVillain.mainSchemes[0]} size="sm" landscape />
            </div>
          )}

          {selectedModular && (
            <p className="text-xs text-slate-300">
              El maço d&apos;encontres inclourà automàticament:{" "}
              <strong className="text-white">{selectedVillain?.name}</strong> +{" "}
              <strong className="text-white">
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
              + <strong className="text-[#ffde00]">{selectedModular.name}</strong> + obligacions dels herois.
            </p>
          )}
        </div>

        {/* Right: Players & Decks */}
        <div className="comic-panel comic-hero-zone lg:col-span-6 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-2xl text-[#00d4ff] flex items-center gap-2">
              <Users className="w-5 h-5 text-[#ffde00]" /> Herois a la Sala ({state.lobbyPlayers.length}/4)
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
