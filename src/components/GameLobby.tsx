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
  ArrowRight,
  X,
  Search,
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
  // Host starts picking from the Boxes & Packs gallery; once confirmed, panel transforms into "Escenari"!
  const [scenarioConfirmed, setScenarioConfirmed] = useState(!isHost);

  // 2-Step Scenario Wizard Modal state (Step 1: Villain + Difficulty -> Step 2: Modular Set)
  const [modalPackCode, setModalPackCode] = useState<string | null>(null);
  const [modalStep, setModalStep] = useState<1 | 2>(1);
  const [draftVillainCode, setDraftVillainCode] = useState<string>(state.scenario.villainSetCode);
  const [draftDifficulty, setDraftDifficulty] = useState<"standard" | "expert">(
    state.scenario.difficulty
  );
  const [draftStandardSet, setDraftStandardSet] = useState<StandardSetCode>(
    state.scenario.standardSetCode ?? "standard"
  );
  const [draftExpertSet, setDraftExpertSet] = useState<ExpertSetCode>(
    state.scenario.expertSetCode ??
      (state.scenario.difficulty === "expert" ? "expert" : "none")
  );
  const [draftModularCode, setDraftModularCode] = useState<string>(state.scenario.modularSetCode);
  const [modularSearch, setModularSearch] = useState("");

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

  const modalBox = useMemo(
    () => (modalPackCode ? scenarioBoxes.find((b) => b.packCode === modalPackCode) ?? null : null),
    [modalPackCode, scenarioBoxes]
  );

  const modalBoxModulars = useMemo(
    () => (modalPackCode ? catalog.modulars.filter((m) => m.packCode === modalPackCode) : []),
    [catalog.modulars, modalPackCode]
  );

  const filteredAllModulars = useMemo(() => {
    const q = modularSearch.trim().toLowerCase();
    if (!q) return catalog.modulars;
    return catalog.modulars.filter(
      (m) => m.name.toLowerCase().includes(q) || m.packName.toLowerCase().includes(q)
    );
  }, [catalog.modulars, modularSearch]);

  const draftVillainObj = useMemo(
    () => catalog.villains.find((v) => v.setCode === draftVillainCode) ?? modalBox?.villains[0],
    [catalog.villains, draftVillainCode, modalBox]
  );

  const draftModularObj = useMemo(
    () => catalog.modulars.find((m) => m.setCode === draftModularCode) ?? catalog.modulars[0],
    [catalog.modulars, draftModularCode]
  );

  const openBoxWizard = (packCode: string) => {
    if (!isHost) return;
    const box = scenarioBoxes.find((b) => b.packCode === packCode);
    if (!box || box.villains.length === 0) return;

    const sameBox = packCode === activePackCode;
    const initialVillain = sameBox
      ? state.scenario.villainSetCode
      : box.villains[0].setCode;
    const matchingMod = catalog.modulars.find((m) => m.packCode === packCode);
    const initialModular = sameBox
      ? state.scenario.modularSetCode
      : matchingMod?.setCode ?? state.scenario.modularSetCode;

    setDraftVillainCode(initialVillain);
    setDraftDifficulty(state.scenario.difficulty);
    setDraftStandardSet(state.scenario.standardSetCode ?? "standard");
    setDraftExpertSet(
      state.scenario.expertSetCode ??
        (state.scenario.difficulty === "expert" ? "expert" : "none")
    );
    setDraftModularCode(initialModular);
    setModularSearch("");
    setAdvancedOpen(false);
    setModalStep(1);
    setModalPackCode(packCode);
  };

  const confirmWizardScenario = () => {
    onDispatch({
      type: "UPDATE_SCENARIO",
      scenario: {
        villainSetCode: draftVillainCode,
        difficulty: draftDifficulty,
        standardSetCode: draftStandardSet,
        expertSetCode: draftExpertSet,
        modularSetCode: draftModularCode,
      },
    });
    setModalPackCode(null);
    setScenarioConfirmed(true);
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

      {/* Main Grid: Scenario (Boxes Gallery OR Confirmed Escenari Showcase) + Players */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Transforms from "Caixes i Packs" -> "Escenari" once confirmed! */}
        <div className="comic-panel comic-villain-zone lg:col-span-6 rounded-2xl p-5 space-y-4">
          {scenarioConfirmed && selectedVillain && activeBox ? (
            /* ===== CONFIRMED SCENARIO SHOWCASE ("Escenari") ===== */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-2xl text-[#ffde00] flex items-center gap-2">
                  <Swords className="w-5 h-5 text-[#ffde00]" /> Escenari
                </h2>
                {isHost && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openBoxWizard(activePackCode)}
                      className="px-2.5 py-1 rounded-lg bg-[#09122b] hover:bg-slate-800 border-2 border-black text-[11px] font-black text-[#ffde00] cursor-pointer shadow-[2px_2px_0_#000]"
                    >
                      ✏️ Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => setScenarioConfirmed(false)}
                      className="px-2.5 py-1 rounded-lg bg-[#ffde00] hover:bg-[#ffe838] border-2 border-black text-[11px] font-black text-black cursor-pointer shadow-[2px_2px_0_#000]"
                    >
                      🔄 Canviar Caixa
                    </button>
                  </div>
                )}
              </div>

              {/* Heroic Box Cover + Villain Identity Banner */}
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 p-4 rounded-2xl bg-[#09122b]/95 border-[2.5px] border-black shadow-[4px_4px_0_#000]">
                <div className="relative w-28 h-28 rounded-xl overflow-hidden border-[2.5px] border-[#ffde00] bg-slate-950 shrink-0 shadow-[3px_3px_0_#000]">
                  <img
                    src={activeBox.meta.boxImage}
                    alt={activeBox.packName}
                    className={`w-full h-full ${
                      ["cw", "fne", "gob", "twc", "toafk", "hood", "tt"].includes(activeBox.packCode)
                        ? "object-contain p-1"
                        : "object-cover"
                    }`}
                  />
                </div>
                <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-[#e62429] border border-black text-[10px] font-black uppercase text-white">
                      {activeBox.packName}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded border border-black text-[10px] font-black uppercase ${
                        state.scenario.difficulty === "expert"
                          ? "bg-[#ffde00] text-black"
                          : "bg-[#1565ff] text-white"
                      }`}
                    >
                      {state.scenario.difficulty === "expert"
                        ? "🔥 Expert (II–III)"
                        : "🛡️ Estàndard (I–II)"}
                    </span>
                    {selectedVillain.isMultiVillain && (
                      <span className="px-2 py-0.5 rounded bg-rose-600 border border-black text-[10px] font-black uppercase text-white">
                        ⚔️ Multi-Vilà
                      </span>
                    )}
                    {selectedVillain.isLeader && (
                      <span className="px-2 py-0.5 rounded bg-indigo-600 border border-black text-[10px] font-black uppercase text-white">
                        🛡️ Civil War
                      </span>
                    )}
                  </div>
                  <h3 className="text-3xl text-[#ffde00] leading-none tracking-wide">
                    {selectedVillain.name}
                  </h3>
                  <p className="text-xs font-bold text-slate-300">
                    {selectedVillain.stages.length} fases · {selectedVillain.encounterCount} cartes pròpies d&apos;encontre
                  </p>
                </div>
              </div>

              {/* Villain Card + Main Scheme Visual Showcase */}
              <div className="flex flex-wrap items-center justify-center gap-4 p-4 rounded-2xl bg-[#09122b]/85 border-[2.5px] border-black shadow-[4px_4px_0_#000]">
                <div className="flex flex-col items-center gap-1.5">
                  <CardVisual card={selectedVillain.stages[0]} size="md" />
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-300">
                    Vilà ({state.scenario.difficulty === "expert" ? "Fase II–III" : "Fase I–II"})
                  </span>
                </div>
                <div className="flex flex-col items-center gap-1.5">
                  <CardVisual card={selectedVillain.mainSchemes[0]} size="md" landscape />
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-300">
                    Pla Principal ({selectedVillain.mainSchemes.length}{" "}
                    {selectedVillain.mainSchemes.length === 1 ? "etapa" : "etapes"})
                  </span>
                </div>
              </div>

              {/* Encounter Deck Breakdown Chips */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-[#09122b]/95 border-2 border-black shadow-[3px_3px_0_#000]">
                  <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                    🧩 Conjunt Modular
                  </div>
                  <div className="text-sm font-black text-[#ffde00] mt-0.5">
                    {selectedModular?.name ?? state.scenario.modularSetCode}
                  </div>
                  {selectedModular && (
                    <div className="text-[11px] font-bold text-slate-300">
                      {selectedModular.packName} · {selectedModular.cardCount} cartes
                    </div>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-[#09122b]/95 border-2 border-black shadow-[3px_3px_0_#000]">
                  <div className="text-[10px] font-black uppercase tracking-wider text-sky-300">
                    📋 Conjunts d&apos;Encontre
                  </div>
                  <div className="text-sm font-black text-white mt-0.5">
                    {STANDARD_SET_OPTIONS.find(
                      (o) => o.code === (state.scenario.standardSetCode ?? "standard")
                    )?.label.split(" (")[0] ?? "Estàndard I"}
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
                      : ""}
                  </div>
                  <div className="text-[11px] font-bold text-slate-300">
                    + obligacions dels herois a la sala
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* ===== BOX & PACK COVER GALLERY (NOTHING ELSE!) ===== */
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-2xl text-[#ffde00] flex items-center gap-2">
                  <Package className="w-5 h-5 text-[#ffde00]" /> Caixes i Packs ({scenarioBoxes.length})
                </h2>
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
                      className={`px-2.5 py-1 rounded text-[10px] font-black uppercase cursor-pointer border-2 border-black transition ${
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

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[660px] overflow-y-auto pr-1 pt-0.5 pb-1">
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
                      onClick={() => openBoxWizard(box.packCode)}
                      className={`group relative flex flex-col rounded-xl border-[2.5px] overflow-hidden transition text-left cursor-pointer disabled:cursor-default ${
                        isSelected
                          ? "bg-[#1a1333] border-[#ffde00] shadow-[4px_4px_0_#000] -translate-y-0.5 ring-2 ring-[#ffde00]/60"
                          : "bg-[#09122b]/95 border-black hover:border-amber-300/80 hover:bg-[#101e45] shadow-[3px_3px_0_#000]"
                      }`}
                    >
                      {isSelected && (
                        <span className="absolute top-1.5 right-1.5 z-10 w-5 h-5 rounded-full bg-[#ffde00] border-2 border-black flex items-center justify-center text-black shadow">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}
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
            </>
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

      {/* ===== 2-STEP SCENARIO WIZARD MODAL (Step 1: Villain + Difficulty -> Step 2: Modular) ===== */}
      {modalBox && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setModalPackCode(null)}
        >
          <div
            className="comic-panel comic-villain-zone max-w-3xl w-full rounded-2xl overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-[#09122b] border-b-[3px] border-black">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={modalBox.meta.boxImage}
                  alt={modalBox.packName}
                  className="w-12 h-12 rounded-lg object-cover border-2 border-black shadow-[2px_2px_0_#000] shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-[#ffde00] text-black border border-black text-[10px] font-black uppercase">
                      Pas {modalStep} de 2
                    </span>
                    <span className="text-[11px] font-bold text-slate-300 truncate">
                      {modalStep === 1 ? "Tria el Vilà i la Dificultat" : "Tria el Conjunt Modular"}
                    </span>
                  </div>
                  <h3 className="text-xl text-[#ffde00] leading-tight truncate mt-0.5">
                    {modalBox.packName}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalPackCode(null)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                title="Tancar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-5 flex-1">
              {modalStep === 1 ? (
                <>
                  {/* Villain Grid for this Box */}
                  <div className="space-y-2">
                    <div className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5">
                      <Swords className="w-4 h-4 text-[#ffde00]" /> Vilans disponibles ({modalBox.villains.length})
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {modalBox.villains.map((v) => {
                        const active = draftVillainCode === v.setCode;
                        const img = getCardImageUrl(v.stages[0]);
                        return (
                          <button
                            key={v.setCode}
                            type="button"
                            onClick={() => setDraftVillainCode(v.setCode)}
                            className={`group flex flex-col rounded-xl border-[2.5px] overflow-hidden text-left transition cursor-pointer ${
                              active
                                ? "bg-red-700/40 border-[#ffde00] shadow-[4px_4px_0_#000] -translate-y-0.5 ring-2 ring-[#ffde00]/60"
                                : "bg-[#09122b]/95 border-black hover:border-red-400 shadow-[2px_2px_0_#000]"
                            }`}
                          >
                            <div className="relative w-full h-24 bg-slate-950 overflow-hidden">
                              {img ? (
                                <img
                                  src={img}
                                  alt={v.name}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-200"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-xs font-black text-red-300 p-2 text-center">
                                  {v.name}
                                </div>
                              )}
                              {active && (
                                <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#ffde00] border-2 border-black flex items-center justify-center text-black">
                                  <Check className="w-3 h-3 stroke-[3]" />
                                </span>
                              )}
                              {v.isMultiVillain && (
                                <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-rose-600/95 border border-black text-[8px] font-black text-white uppercase">
                                  Multi-Vilà
                                </span>
                              )}
                              {v.isLeader && (
                                <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-indigo-600/95 border border-black text-[8px] font-black text-white uppercase">
                                  Civil War
                                </span>
                              )}
                            </div>
                            <div className="p-2 bg-[#09122b] border-t-2 border-black">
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
                  </div>

                  {/* Villain & Main Scheme Card Preview */}
                  {draftVillainObj && (
                    <div className="flex flex-wrap items-center justify-center gap-4 bg-[#09122b]/85 border-2 border-black rounded-xl p-3 shadow-[3px_3px_0_#000]">
                      <CardVisual card={draftVillainObj.stages[0]} size="sm" />
                      <CardVisual card={draftVillainObj.mainSchemes[0]} size="sm" landscape />
                    </div>
                  )}

                  {/* Difficulty */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-black uppercase tracking-wider text-white">
                      Dificultat
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {(["standard", "expert"] as const).map((diff) => {
                        const sel = draftDifficulty === diff;
                        return (
                          <button
                            key={diff}
                            type="button"
                            onClick={() => {
                              setDraftDifficulty(diff);
                              setDraftExpertSet(
                                diff === "expert"
                                  ? draftExpertSet !== "none"
                                    ? draftExpertSet
                                    : "expert"
                                  : "none"
                              );
                            }}
                            className={`py-2.5 px-3 rounded-xl border-2 text-xs font-black transition cursor-pointer ${
                              sel
                                ? diff === "expert"
                                  ? "bg-[#ffde00] border-black text-black shadow-[3px_3px_0_#000]"
                                  : "bg-[#1565ff] border-black text-white shadow-[3px_3px_0_#000]"
                                : "bg-[#09122b] border-black text-slate-300 hover:border-slate-500"
                            }`}
                          >
                            {diff === "standard"
                              ? "🛡️ Estàndard (Fases I–II)"
                              : "🔥 Expert (Fases II–III + Set Expert)"}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Collapsible Advanced Standard/Expert Sets */}
                  <div className="rounded-xl border-2 border-black bg-[#09122b]/85 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setAdvancedOpen((v) => !v)}
                      className="w-full px-3 py-2 flex items-center justify-between text-xs font-bold text-slate-200 hover:text-white cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5">
                        <Sliders className="w-3.5 h-3.5 text-sky-400" />
                        Opcions avançades (Estàndard I–III / Expert I–II)
                      </span>
                      {advancedOpen ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                    </button>
                    {advancedOpen && (
                      <div className="px-3 pb-3 pt-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5 border-t border-slate-800">
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold uppercase text-slate-400">
                            Conjunt Estàndard
                          </label>
                          <select
                            value={draftStandardSet}
                            onChange={(e) => setDraftStandardSet(e.target.value as StandardSetCode)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                          >
                            {STANDARD_SET_OPTIONS.map((opt) => (
                              <option key={opt.code} value={opt.code}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold uppercase text-slate-400">
                            Conjunt Expert
                          </label>
                          <select
                            value={draftExpertSet}
                            onChange={(e) => {
                              const val = e.target.value as ExpertSetCode;
                              setDraftExpertSet(val);
                              setDraftDifficulty(val === "none" ? "standard" : "expert");
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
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
                </>
              ) : (
                <>
                  {/* Step 2 Summary Pill */}
                  <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl bg-[#09122b] border-2 border-black text-xs">
                    <span className="font-black text-[#ffde00]">{draftVillainObj?.name}</span>
                    <span className="text-slate-400">·</span>
                    <span className="font-bold text-sky-300">
                      {draftDifficulty === "expert" ? "🔥 Expert" : "🛡️ Estàndard"}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="font-bold text-slate-300">{modalBox.packName}</span>
                  </div>

                  {/* Recommended Modulars from this Box */}
                  {modalBoxModulars.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-black uppercase tracking-wider text-[#ffde00]">
                        Recomanats de «{modalBox.packName}» ({modalBoxModulars.length}):
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {modalBoxModulars.map((m) => {
                          const active = draftModularCode === m.setCode;
                          return (
                            <button
                              key={m.setCode}
                              type="button"
                              onClick={() => setDraftModularCode(m.setCode)}
                              className={`p-2.5 rounded-xl border-2 text-left transition cursor-pointer ${
                                active
                                  ? "bg-[#ffde00] border-black text-black shadow-[3px_3px_0_#000]"
                                  : "bg-[#09122b] border-black text-white hover:border-[#ffde00]"
                              }`}
                            >
                              <div className="text-xs font-black leading-tight">
                                {active ? "✓ " : ""}
                                {m.name}
                              </div>
                              <div
                                className={`text-[10px] font-bold mt-0.5 ${
                                  active ? "text-black/75" : "text-slate-400"
                                }`}
                              >
                                {m.cardCount} cartes
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* All Modular Sets in the Catalog with Search */}
                  <div className="space-y-2 pt-1 border-t-2 border-black/50">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-black uppercase tracking-wider text-white">
                        Tots els Conjunts Modulars ({filteredAllModulars.length})
                      </span>
                      <div className="relative flex-1 max-w-xs">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={modularSearch}
                          onChange={(e) => setModularSearch(e.target.value)}
                          placeholder="Cercar modular o caixa..."
                          className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-[#09122b] border-2 border-black text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#ffde00]"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-1">
                      {filteredAllModulars.map((m) => {
                        const active = draftModularCode === m.setCode;
                        return (
                          <button
                            key={m.setCode}
                            type="button"
                            onClick={() => setDraftModularCode(m.setCode)}
                            className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border-2 text-left transition cursor-pointer ${
                              active
                                ? "bg-[#ffde00] border-black text-black shadow-[2px_2px_0_#000]"
                                : "bg-[#09122b]/90 border-black text-slate-100 hover:border-amber-400"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-black truncate">
                                {active ? "✓ " : ""}
                                {m.name}
                              </div>
                              <div
                                className={`text-[10px] truncate ${
                                  active ? "text-black/75 font-bold" : "text-slate-400"
                                }`}
                              >
                                {m.packName}
                              </div>
                            </div>
                            <span
                              className={`text-[10px] font-black shrink-0 ${
                                active ? "text-black" : "text-amber-300"
                              }`}
                            >
                              {m.cardCount} c.
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Final Encounter Deck Composition Summary */}
                  {draftModularObj && (
                    <div className="rounded-xl bg-[#09122b] border-2 border-black px-3 py-2 text-xs text-slate-200">
                      El maço d&apos;encontres inclourà:{" "}
                      <strong className="text-white">{draftVillainObj?.name}</strong> +{" "}
                      <strong className="text-white">
                        {STANDARD_SET_OPTIONS.find((o) => o.code === draftStandardSet)?.label.split(
                          " ("
                        )[0] ?? "Estàndard I"}
                      </strong>
                      {draftExpertSet !== "none"
                        ? ` + ${
                            EXPERT_SET_OPTIONS.find((o) => o.code === draftExpertSet)?.label.split(
                              " ("
                            )[0] ?? "Expert I"
                          }`
                        : ""}{" "}
                      + <strong className="text-[#ffde00]">{draftModularObj.name}</strong> + obligacions.
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between gap-2 px-5 py-3.5 bg-[#09122b] border-t-[3px] border-black">
              {modalStep === 1 ? (
                <>
                  <button
                    type="button"
                    onClick={() => setModalPackCode(null)}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border-2 border-black text-xs font-black text-slate-200 cursor-pointer"
                  >
                    Cancel·lar
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalStep(2)}
                    className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#ffde00] hover:bg-[#ffe838] border-2 border-black text-black text-xs font-black cursor-pointer shadow-[3px_3px_0_#000]"
                  >
                    Següent: Conjunt Modular <ArrowRight className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setModalStep(1)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border-2 border-black text-xs font-black text-slate-200 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" /> Enrere
                  </button>
                  <button
                    type="button"
                    onClick={confirmWizardScenario}
                    className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#16c963] hover:bg-[#22df74] border-2 border-black text-black text-xs font-black cursor-pointer shadow-[3px_3px_0_#000]"
                  >
                    <Check className="w-4 h-4 stroke-[3]" /> Confirmar Escenari
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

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
