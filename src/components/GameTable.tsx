"use client";

import React, { useMemo, useState } from "react";
import {
  Copy,
  Check,
  Wifi,
  RotateCw,
  RefreshCw,
  Layers,
  Shield,
  Flame,
  AlertTriangle,
  FastForward,
  Send,
  BookOpen,
  LogOut,
  Eye,
  Trash2,
  Plus,
  Minus,
  Shuffle,
  Sparkles,
  Crown,
  X,
  MessageSquare,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Swords,
  Heart,
  Zap,
  Trophy,
  Skull,
  Crosshair,
  Save,
  BookMarked,
  Split,
  Wand2,
} from "lucide-react";
import type {
  CardData,
  CardInstance,
  GameState,
  PlayerState,
  StatusTokens,
} from "@/types/marvel";
import {
  buildMinionLabels,
  buildResourceEvalContext,
  countGlobalAmplifyIcons,
  countGlobalHazardIcons,
  emptyResourcePool,
  getEffectiveHeroStats,
  getHeroKeywords,
  getMissingTeamUpCharacters,
  getVillainKeywords,
  isNamedCharacterInPlay,
  poolTotal,
  type AttackTarget,
  type CardZone,
  type GameAction,
  type ThwartTarget,
} from "@/lib/gameEngine";
import {
  canPlayUnderAnyPlayersControl,
  cleanCardText,
  getAllyActiveActions,
  getCardCostReductionAbility,
  getCardDrawAbility,
  getCardHealAbility,
  getCardImageUrl,
  getCardReadyHeroAbility,
  getCardResourceAbility,
  getCardResources,
  getCardStatModifiers,
  getDamagePreventionInfo,
  getEventFormRestriction,
  getIdentityActiveAbilities,
  getIdentityCounterMeta,
  getPlayerAoeDamageInfo,
  getResourceBonusHint,
  getResourceValueForTarget,
  getRetaliateValue,
  getSchemePreventionInfo,
  getStatusCount,
  getSupportActiveActions,
  getUpgradeActiveActions,
  getUpgradeAttachmentTargetKind,
  getVictoryPoints,
  getVillainAttachmentRemovalCost,
  hasCrisisIcon,
  hasGuardKeyword,
  hasPatrolKeyword,
  hasRestrictedKeyword,
  hasVillainousKeyword,
  isPermanentCard,
  isStatusEffective,
  type CardCatalogIndex,
} from "@/lib/cards";
import { saveGameSnapshot } from "@/lib/saveGames";
import { CardVisual } from "@/components/CardVisual";
import { CardInspectorModal } from "@/components/CardInspectorModal";
import { VillainActivationBanner } from "@/components/VillainActivationBanner";
import { RevealedEncounterModal } from "@/components/RevealedEncounterModal";
import { QuickResponseToast } from "@/components/QuickResponseToast";
import { PhaseReferenceBar } from "@/components/PhaseReferenceBar";
import { CampaignLogModal } from "@/components/CampaignLogModal";
import { IdentityAbilityModal } from "@/components/IdentityAbilityModal";
import { isIdentityActiveAbilityDisabled } from "@/lib/identityAbilities";
import { getAttachedAllyBonuses, isUpgradeActionDisabled } from "@/lib/upgradeAbilities";
import {
  GuidedPracticeBar,
  type PracticeProgress,
} from "@/components/GuidedPracticeBar";

interface GameTableProps {
  state: GameState;
  myPlayerId: string;
  isHost: boolean;
  peersCount: number;
  catalog: CardCatalogIndex;
  onDispatch: (action: GameAction) => void;
  onOpenBrowser: () => void;
  onOpenTutorial: () => void;
  guidedPractice?: boolean;
  onDismissPractice?: () => void;
}

interface PileModalState {
  title: string;
  zone: CardZone;
  playerId?: string;
  cards: CardInstance[];
}

export function GameTable({
  state,
  myPlayerId,
  isHost,
  peersCount,
  catalog,
  onDispatch: parentDispatch,
  onOpenBrowser,
  onOpenTutorial,
  guidedPractice = false,
  onDismissPractice,
}: GameTableProps) {
  const [copied, setCopied] = useState(false);
  const [activeControlId, setActiveControlId] = useState<string>(myPlayerId);
  const [hoverCard, setHoverCard] = useState<CardData | null>(null);
  const [modalCard, setModalCard] = useState<CardData | null>(null);
  const [pileModal, setPileModal] = useState<PileModalState | null>(null);
  const [chatText, setChatText] = useState("");
  const [showMobileSidebar, setShowMobileSidebar] = useState(false);
  const [handCollapsed, setHandCollapsed] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [campaignOpen, setCampaignOpen] = useState(false);
  const [draggingCard, setDraggingCard] = useState<{
    from: "hand" | "playArea" | "engagedMinions";
    playerId: string;
    cardUid: string;
    code: string;
  } | null>(null);
  const [dropHover, setDropHover] = useState<string | null>(null);
  const [pendingPlay, setPendingPlay] = useState<{
    playerId: string;
    cardUid: string;
    paymentUids: string[];
    bonusResources: number;
    costDiscount: number;
    targetControlPlayerId?: string;
  } | null>(null);
  const [pendingTarget, setPendingTarget] = useState<
    | {
        source: "hero";
        playerId: string;
        kind: "attack" | "thwart";
        label: string;
        power: number;
      }
    | {
        source: "ally";
        playerId: string;
        cardUid: string;
        kind: "attack" | "thwart";
        label: string;
        power: number;
      }
    | null
  >(null);
  const [hoveredTargetKey, setHoveredTargetKey] = useState<string | null>(null);
  const [pendingPlayerChoice, setPendingPlayerChoice] = useState<{
    kind: "cost" | "resource" | "draw" | "heal" | "player_aoe" | "play_under_control";
    ownerPlayerId: string;
    source: "identity" | "playArea" | "hand";
    cardUid?: string;
    cardName: string;
    effectLabel: string;
    traitHint?: string;
    allowAllies?: boolean;
    alterEgoOnly?: boolean;
  } | null>(null);
  const [practiceProgress, setPracticeProgress] = useState<PracticeProgress>({
    flippedToHero: false,
    playedOrSpentCard: false,
    damagedVillain: false,
    endedPlayerPhase: false,
    addedEscalationThreat: false,
    testedEncounterOrBoost: false,
    startedNextRound: false,
  });

  const onDispatch = (action: GameAction) => {
    if (guidedPractice) {
      setPracticeProgress((prev) => {
        const next = { ...prev };
        if (action.type === "FLIP_IDENTITY") next.flippedToHero = true;
        if (action.type === "PLAY_CARD_FROM_HAND" || action.type === "PAY_AND_PLAY_CARD") {
          next.playedOrSpentCard = true;
        }
        if (
          (action.type === "ADJUST_VILLAIN_HP" && action.delta < 0) ||
          (action.type === "HERO_BASIC_ACTION" && action.kind === "attack") ||
          (action.type === "ALLY_ACTION" && action.kind === "attack")
        ) {
          next.damagedVillain = true;
        }
        if (action.type === "END_PLAYER_PHASE") next.endedPlayerPhase = true;
        if (action.type === "ADD_ESCALATION_THREAT") next.addedEscalationThreat = true;
        if (
          action.type === "DEAL_BOOST_TO_VILLAIN" ||
          action.type === "DRAW_AND_REVEAL_ENCOUNTER" ||
          action.type === "DEAL_ENCOUNTER_TO_PLAYER" ||
          action.type === "DEAL_ENCOUNTER_TO_ALL" ||
          action.type === "REVEAL_ENCOUNTER_CARD" ||
          action.type === "VILLAIN_ACTIVATE"
        ) {
          next.testedEncounterOrBoost = true;
        }
        if (action.type === "NEXT_ROUND") next.startedNextRound = true;
        return next;
      });
    }
    parentDispatch(action);
  };

  const villain = state.villain;
  const players = state.players;

  // Map both forward & reverse linked_to_code for double-sided playArea upgrades (Shadowcat, Spectrum, Vision...)
  const linkedCodeMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of catalog.byCode.values()) {
      if (c.linked_to_code) {
        map.set(c.code, c.linked_to_code);
        if (!map.has(c.linked_to_code)) {
          map.set(c.linked_to_code, c.code);
        }
      }
    }
    return map;
  }, [catalog.byCode]);

  // Which player is currently focused in the bottom Hand Dock
  const controlledPlayer: PlayerState | undefined = useMemo(() => {
    const exact = players.find((p) => p.id === activeControlId);
    if (exact) return exact;
    const mine = players.find((p) => p.id === myPlayerId);
    return mine ?? players[0];
  }, [players, activeControlId, myPlayerId]);

  const canControl = (playerId: string) =>
    playerId === myPlayerId || (isHost && playerId.startsWith("local_")) || players.length === 1;

  const firstPlayer = players[state.firstPlayerIndex] ?? players[0];
  const isFirstPlayerController = firstPlayer ? canControl(firstPlayer.id) : true;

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

  if (!villain || !controlledPlayer) {
    return null;
  }

  const villainCard = catalog.byCode.get(villain.villainStages[villain.currentStageIndex]);
  const mainSchemeCard = catalog.byCode.get(
    villain.mainSchemeStages[villain.currentMainSchemeIndex]
  );

  const villainHpPct = villain.maxHp > 0 ? Math.min(100, (villain.hp / villain.maxHp) * 100) : 0;
  const schemePct =
    villain.mainSchemeThreshold > 0
      ? Math.min(100, (villain.mainSchemeThreat / villain.mainSchemeThreshold) * 100)
      : 0;

  // Target selection helpers (Attack: Villain + all engaged Minions; Thwart: Main Scheme + Side Schemes)
  const minionLabels = buildMinionLabels(players, catalog);
  const activeEventTarget = state.pendingEventTarget ?? null;
  const activeTargetPlayerId = activeEventTarget?.playerId ?? pendingTarget?.playerId;
  const pendingAttackerPlayer = activeTargetPlayerId
    ? players.find((p) => p.id === activeTargetPlayerId)
    : undefined;
  const allMinionsInPlay = players.flatMap((p) =>
    p.engagedMinions.map((m) => ({
      ownerPlayerId: p.id,
      ownerName: p.name,
      ownerArea: p.areaLabel ?? "Àrea A",
      minion: m,
      info: catalog.byCode.get(m.code),
      labelInfo: minionLabels.get(m.uid),
    }))
  );
  const attackableMinionsInPick = allMinionsInPlay.filter(
    (entry) =>
      !state.epicAreasEnabled ||
      !pendingAttackerPlayer ||
      entry.ownerArea === (pendingAttackerPlayer.areaLabel ?? "Àrea A")
  );
  const crisisSchemeInPlay = villain.sideSchemes.find((ss) =>
    hasCrisisIcon(catalog.byCode.get(ss.code))
  );
  const pendingAttackerGuardMinion = pendingAttackerPlayer?.engagedMinions.find((m) =>
    hasGuardKeyword(catalog.byCode.get(m.code))
  );
  const pendingAttackerPatrolMinion = pendingAttackerPlayer?.engagedMinions.find((m) =>
    hasPatrolKeyword(catalog.byCode.get(m.code))
  );
  const ignoreCrisisForPick = Boolean(activeEventTarget?.ignoresCrisis);
  const mainSchemeBlockedByRule = Boolean(
    (!ignoreCrisisForPick && crisisSchemeInPlay) ||
      (activeEventTarget ? activeEventTarget.isThwart && pendingAttackerPatrolMinion : pendingAttackerPatrolMinion)
  );
  const villainBlockedByGuardInPick = Boolean(
    activeEventTarget
      ? activeEventTarget.isAttack && pendingAttackerGuardMinion
      : pendingAttackerGuardMinion
  );
  const canPickVillainInAttack =
    activeEventTarget
      ? activeEventTarget.kind === "attack" &&
        activeEventTarget.targetScope !== "minion" &&
        !villainBlockedByGuardInPick
      : pendingTarget?.kind === "attack" && !villainBlockedByGuardInPick;
  const canPickMainSchemeInThwart =
    activeEventTarget
      ? activeEventTarget.kind === "thwart" &&
        activeEventTarget.targetScope !== "sideScheme" &&
        !mainSchemeBlockedByRule
      : pendingTarget?.kind === "thwart" && !mainSchemeBlockedByRule;

  const villainKw = getVillainKeywords(villain, catalog);
  const globalHazards = countGlobalHazardIcons(state, catalog);
  const globalAmplifies = countGlobalAmplifyIcons(state, catalog);
  const victoryCards = villain.victoryDisplay ?? [];
  const totalVictoryPoints = victoryCards.reduce(
    (sum, ci) => sum + getVictoryPoints(catalog.byCode.get(ci.code)),
    0
  );
  const allAttachedPlayerUpgrades = players.flatMap((p) =>
    p.playArea
      .filter((c) => Boolean(c.attachedToKind))
      .map((c) => ({ owner: p, card: c, info: catalog.byCode.get(c.code) }))
  );
  const villainAttachedUpgrades = allAttachedPlayerUpgrades.filter(
    (u) => u.card.attachedToKind === "villain"
  );
  const mainSchemeAttachedUpgrades = allAttachedPlayerUpgrades.filter(
    (u) => u.card.attachedToKind === "mainScheme"
  );
  const isPickingAttackTarget =
    activeEventTarget?.kind === "attack" || (!activeEventTarget && pendingTarget?.kind === "attack");
  const isPickingThwartTarget =
    activeEventTarget?.kind === "thwart" || (!activeEventTarget && pendingTarget?.kind === "thwart");

  const confirmAttackTarget = (attackTarget: AttackTarget) => {
    setHoveredTargetKey(null);
    if (activeEventTarget && activeEventTarget.kind === "attack") {
      onDispatch({
        type: "RESOLVE_EVENT_TARGET",
        attackTarget,
      });
      return;
    }
    if (!pendingTarget || pendingTarget.kind !== "attack") return;
    if (pendingTarget.source === "hero") {
      onDispatch({
        type: "HERO_BASIC_ACTION",
        playerId: pendingTarget.playerId,
        kind: "attack",
        attackTarget,
      });
    } else {
      onDispatch({
        type: "ALLY_ACTION",
        playerId: pendingTarget.playerId,
        cardUid: pendingTarget.cardUid,
        kind: "attack",
        attackTarget,
      });
    }
    setPendingTarget(null);
  };

  const confirmThwartTarget = (thwartTarget: ThwartTarget) => {
    setHoveredTargetKey(null);
    if (activeEventTarget && activeEventTarget.kind === "thwart") {
      onDispatch({
        type: "RESOLVE_EVENT_TARGET",
        thwartTarget,
      });
      return;
    }
    if (!pendingTarget || pendingTarget.kind !== "thwart") return;
    if (pendingTarget.source === "hero") {
      onDispatch({
        type: "HERO_BASIC_ACTION",
        playerId: pendingTarget.playerId,
        kind: "thwart",
        thwartTarget,
      });
    } else {
      onDispatch({
        type: "ALLY_ACTION",
        playerId: pendingTarget.playerId,
        cardUid: pendingTarget.cardUid,
        kind: "thwart",
        thwartTarget,
      });
    }
    setPendingTarget(null);
  };

  const initiateHeroAttack = (player: PlayerState, idCard?: CardData) => {
    const heroSteady = getHeroKeywords(player, catalog).steady;
    const eff = getEffectiveHeroStats(player, catalog);
    if (isStatusEffective(player.status, "stunned", heroSteady) || allMinionsInPlay.length === 0) {
      onDispatch({
        type: "HERO_BASIC_ACTION",
        playerId: player.id,
        kind: "attack",
        attackTarget: { kind: "villain" },
      });
      return;
    }
    setPendingTarget({
      source: "hero",
      playerId: player.id,
      kind: "attack",
      label: idCard?.name ?? player.name,
      power: eff.attack,
    });
  };

  const initiateHeroThwart = (player: PlayerState, idCard?: CardData) => {
    const heroSteady = getHeroKeywords(player, catalog).steady;
    const eff = getEffectiveHeroStats(player, catalog);
    if (isStatusEffective(player.status, "confused", heroSteady) || villain.sideSchemes.length === 0) {
      onDispatch({
        type: "HERO_BASIC_ACTION",
        playerId: player.id,
        kind: "thwart",
        thwartTarget: { kind: "mainScheme" },
      });
      return;
    }
    setPendingTarget({
      source: "hero",
      playerId: player.id,
      kind: "thwart",
      label: idCard?.name ?? player.name,
      power: eff.thwart,
    });
  };

  const initiateAllyAttack = (player: PlayerState, ally: CardInstance, info?: CardData) => {
    const eff = getEffectiveHeroStats(player, catalog);
    if (ally.status.stunned || allMinionsInPlay.length === 0) {
      onDispatch({
        type: "ALLY_ACTION",
        playerId: player.id,
        cardUid: ally.uid,
        kind: "attack",
        attackTarget: { kind: "villain" },
      });
      return;
    }
    setPendingTarget({
      source: "ally",
      playerId: player.id,
      cardUid: ally.uid,
      kind: "attack",
      label: info?.name ?? "Aliat",
      power: Math.max(0, (info?.attack ?? 1) + eff.allyAttackBonus),
    });
  };

  const initiateAllyThwart = (player: PlayerState, ally: CardInstance, info?: CardData) => {
    const eff = getEffectiveHeroStats(player, catalog);
    if (ally.status.confused || villain.sideSchemes.length === 0) {
      onDispatch({
        type: "ALLY_ACTION",
        playerId: player.id,
        cardUid: ally.uid,
        kind: "thwart",
        thwartTarget: { kind: "mainScheme" },
      });
      return;
    }
    setPendingTarget({
      source: "ally",
      playerId: player.id,
      cardUid: ally.uid,
      kind: "thwart",
      label: info?.name ?? "Aliat",
      power: Math.max(0, (info?.thwart ?? 1) + eff.allyThwartBonus),
    });
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    onDispatch({
      type: "SEND_CHAT",
      actor: controlledPlayer.name,
      message: chatText.trim(),
    });
    setChatText("");
  };

  const renderStatusToggles = (
    status: StatusTokens,
    onToggle: (s: keyof StatusTokens) => void,
    compact = false,
    opts?: { isStalwart?: boolean; isSteady?: boolean }
  ) => (
    <div className="flex items-center gap-1 flex-wrap">
      {(
        [
          ["tough", "Dur", "bg-amber-500/25 border-amber-400 text-amber-200"],
          ["stunned", "Atordit", "bg-emerald-500/25 border-emerald-400 text-emerald-200"],
          ["confused", "Confús", "bg-purple-500/25 border-purple-400 text-purple-200"],
        ] as const
      ).map(([key, label, activeCls]) => {
        const isStunOrConf = key === "stunned" || key === "confused";
        const blocked = Boolean(opts?.isStalwart && isStunOrConf);
        const cnt = isStunOrConf ? getStatusCount(status, key) : status.tough ? 1 : 0;
        const suffix = opts?.isSteady && isStunOrConf && cnt > 0 ? ` ${cnt}/2` : "";
        return (
          <button
            key={key}
            disabled={blocked}
            onClick={() => onToggle(key)}
            title={
              blocked
                ? "Fermesa (Stalwart): immune a Atordit i Confús"
                : opts?.isSteady && isStunOrConf
                ? "Tesón (Steady): requereix 2 fitxes per anul·lar activació"
                : undefined
            }
            className={`${
              compact ? "px-1.5 py-0.5 text-[9px]" : "px-2 py-0.5 text-[10px]"
            } rounded-md border font-bold uppercase transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
              cnt > 0
                ? activeCls
                : "bg-slate-900/70 border-slate-700/80 text-slate-500 hover:text-slate-300"
            }`}
          >
            {compact ? label[0] : label}
            {suffix}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="h-screen overflow-hidden flex flex-col">
      {/* TOP COMMAND BAR */}
      <header className="shrink-0 z-30 bg-slate-950/92 backdrop-blur-md border-b border-slate-800 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-[#e62429] border-2 border-black shadow-[2px_2px_0_#000] -rotate-1">
            <span className="comic-display text-sm tracking-wider text-[#ffde00]">MC</span>
            <span className="font-mono text-xs font-black text-white">{state.roomId}</span>
            <button
              onClick={copyInvite}
              className="text-[#ffde00] hover:text-white cursor-pointer !border-0 !shadow-none !p-0"
              title="Copiar enllaç de sala"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>

          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0d285e] border-2 border-black text-[11px] font-black text-[#00d4ff] shadow-[2px_2px_0_#000]">
            <Wifi className="w-3 h-3" /> {peersCount + 1} en línia
          </span>

          {/* Round & Phase — Comic Caption Box! */}
          <div className="comic-caption-box flex items-center gap-2 px-3 py-1">
            <span className="comic-display text-sm text-black" style={{ textShadow: "none" }}>
              RONDA {state.round}
            </span>
            <span className="text-black/40 font-black">|</span>
            <span
              className={`text-xs font-black uppercase ${
                state.phase === "player" ? "text-[#0a369d]" : "text-[#c40c14]"
              }`}
            >
              {state.phase === "player" ? "Fase dels Jugadors" : "Fase del Vilà"}
            </span>
          </div>
        </div>

        {/* Phase Helper Buttons — Controlled by the First Player (official rule!) */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {state.phase === "player" ? (
            <button
              disabled={!isFirstPlayerController}
              onClick={() => onDispatch({ type: "END_PLAYER_PHASE" })}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-35 disabled:cursor-not-allowed text-white text-xs font-bold shadow cursor-pointer"
              title={
                isFirstPlayerController
                  ? "Prepara totes les cartes, roba fins a la mida de mà i passa a la Fase del Vilà"
                  : `Només el Primer Jugador (${firstPlayer?.name ?? "J1"}) pot avançar la fase.`
              }
            >
              <FastForward className="w-3.5 h-3.5" /> Fi Fase Jugadors
            </button>
          ) : (
            <>
              <button
                disabled={!isFirstPlayerController}
                onClick={() => onDispatch({ type: "ADD_ESCALATION_THREAT" })}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-35 disabled:cursor-not-allowed border border-amber-400/50 text-amber-200 text-xs font-bold cursor-pointer"
                title={
                  isFirstPlayerController
                    ? "Pas 1: Sumar amenaça base + acceleració al Pla Principal"
                    : `Només el Primer Jugador (${firstPlayer?.name ?? "J1"}) pot avançar la Fase del Vilà.`
                }
              >
                <AlertTriangle className="w-3.5 h-3.5" /> +Amenaça (Pas 1)
              </button>
              <button
                disabled={!isFirstPlayerController}
                onClick={() =>
                  onDispatch({
                    type: "VILLAIN_ACTIVATE",
                    targetPlayerId: controlledPlayer.id,
                  })
                }
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-600/30 hover:bg-red-600/50 disabled:opacity-35 disabled:cursor-not-allowed border border-red-500/50 text-red-200 text-xs font-bold cursor-pointer"
                title={
                  isFirstPlayerController
                    ? "El vilà ataca (Heroi) o conspira (Alter-Ego) contra el jugador seleccionat"
                    : `Només el Primer Jugador (${firstPlayer?.name ?? "J1"}) pot activar el Vilà.`
                }
              >
                <Swords className="w-3.5 h-3.5" /> Activar Vilà
              </button>
              <button
                disabled={!isFirstPlayerController}
                onClick={() => onDispatch({ type: "NEXT_ROUND" })}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-35 disabled:cursor-not-allowed text-white text-xs font-bold shadow cursor-pointer"
                title={
                  isFirstPlayerController
                    ? "Passa la fitxa de Primer Jugador al següent heroi i comença la següent ronda"
                    : `Només el Primer Jugador (${firstPlayer?.name ?? "J1"}) pot iniciar la següent ronda.`
                }
              >
                <RefreshCw className="w-3.5 h-3.5" /> Següent Ronda
              </button>
            </>
          )}

          <button
            disabled={!isFirstPlayerController && !isHost}
            onClick={() => onDispatch({ type: "PASS_FIRST_PLAYER" })}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-45 disabled:cursor-not-allowed border border-slate-700 text-xs font-semibold text-amber-200 cursor-pointer"
            title={
              isFirstPlayerController || isHost
                ? "Passar fitxa de Primer Jugador al següent heroi"
                : `Primer Jugador actual: ${firstPlayer?.name ?? "J1"}`
            }
          >
            <Crown className="w-3.5 h-3.5 text-amber-400" />
            {players[state.firstPlayerIndex]?.name ?? "J1"}
          </button>

          <button
            onClick={() => {
              saveGameSnapshot(state);
              setSavedToast(true);
              setTimeout(() => setSavedToast(false), 2200);
            }}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-sky-300 cursor-pointer"
            title="Guardar partida al navegador per reprendre-la més tard"
          >
            {savedToast ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" /> Guardada!
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" /> Guardar
              </>
            )}
          </button>

          <button
            onClick={() => setCampaignOpen(true)}
            className={`flex items-center gap-1 px-2 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
              state.campaign?.enabled
                ? "bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/50 text-amber-200"
                : "bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300"
            }`}
            title="Obrir el Quadern de Campanya i el Tauler de Proves"
          >
            <BookMarked className="w-3.5 h-3.5 text-amber-400" /> Campanya
          </button>

          {players.length > 1 && (
            <button
              onClick={() => onDispatch({ type: "TOGGLE_EPIC_AREAS" })}
              className={`flex items-center gap-1 px-2 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                state.epicAreasEnabled
                  ? "bg-indigo-500/25 hover:bg-indigo-500/40 border-indigo-400/60 text-indigo-200"
                  : "bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300"
              }`}
              title="Dividir jugadors en Àrees separades (Mode Èpic / Kang)"
            >
              <Split className="w-3.5 h-3.5" /> Àrees
            </button>
          )}

          <button
            onClick={onOpenTutorial}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-xs font-bold text-emerald-300 cursor-pointer"
            title="Obrir guia i tutorial"
          >
            <HelpCircle className="w-3.5 h-3.5" /> Guia
          </button>

          <button
            onClick={onOpenBrowser}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 cursor-pointer"
            title="Explorar totes les cartes"
          >
            <BookOpen className="w-4 h-4" />
          </button>

          <button
            onClick={() => setShowMobileSidebar((v) => !v)}
            className="xl:hidden p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sky-300 cursor-pointer"
            title="Registre i Xat"
          >
            <MessageSquare className="w-4 h-4" />
          </button>

          {isHost && (
            <button
              onClick={() => onDispatch({ type: "RETURN_TO_LOBBY" })}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-900/60 border border-slate-700 text-slate-300 hover:text-red-200 cursor-pointer"
              title="Tornar al vestíbul"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* DISCREET PHASE REFERENCE STRIP (PLAYER PHASE / VILLAIN PHASE) */}
      <PhaseReferenceBar
        state={state}
        controlledPlayerId={controlledPlayer.id}
        canAdvancePhases={isFirstPlayerController}
        firstPlayerName={firstPlayer?.name ?? "J1"}
        onDispatch={onDispatch}
      />

      {/* MAIN CONTENT + RIGHT SIDEBAR */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* LEFT COLUMN: SCROLLABLE PLAYMAT + DOCKED HAND (ZERO OVERLAP) */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        {/* PLAYMAT AREA */}
        <main className="flex-1 overflow-y-auto p-3 md:p-4 space-y-4 pb-8">
          {/* ASSISTED VILLAIN ACTIVATION PANEL */}
          {state.pendingActivation && (
            <VillainActivationBanner
              state={state}
              catalog={catalog}
              onDispatch={onDispatch}
              onInspectCard={(c) => setModalCard(c)}
            />
          )}

          {/* QUICK RESPONSE / TRIGGER PROMPT TOAST (E6, E8, E9, E11, E13) */}
          {state.pendingPrompt && (
            <QuickResponseToast
              prompt={state.pendingPrompt}
              onTriggerOption={(optionId) =>
                onDispatch({ type: "TRIGGER_PROMPT_OPTION", optionId })
              }
              onDismiss={() => onDispatch({ type: "DISMISS_PROMPT" })}
            />
          )}

          {/* MULTIPLAYER / FRIENDLY TARGET SELECTOR (Helicarrier, Avengers Mansion, Med Team, Crew Quarters, Rocket Launcher, Play-under-any-player...) */}
          {pendingPlayerChoice && (
            <div className="sticky top-0 z-20 rounded-2xl border-2 border-sky-400 bg-sky-950/95 p-3.5 shadow-2xl backdrop-blur-md space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-black text-white">
                  {pendingPlayerChoice.kind === "cost"
                    ? "🏷️"
                    : pendingPlayerChoice.kind === "draw"
                    ? "🃏"
                    : pendingPlayerChoice.kind === "heal"
                    ? "💚"
                    : pendingPlayerChoice.kind === "player_aoe"
                    ? "💥"
                    : pendingPlayerChoice.kind === "play_under_control"
                    ? "🛡️"
                    : "⚡"}{" "}
                  {pendingPlayerChoice.cardName} ({pendingPlayerChoice.effectLabel}) —{" "}
                  {pendingPlayerChoice.kind === "heal"
                    ? "Tria a qui curar:"
                    : pendingPlayerChoice.kind === "play_under_control"
                    ? "Sota el control de quin jugador vols posar-la?"
                    : pendingPlayerChoice.kind === "player_aoe"
                    ? "Tria quin jugador (Vilà + sequaços enfrontats a ell):"
                    : "Tria el jugador destinatari:"}
                </span>
                <button
                  onClick={() => setPendingPlayerChoice(null)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 text-xs font-bold text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> Cancel·lar
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {players.map((tp) => {
                  const tpCard = catalog.byCode.get(
                    tp.isAlterEgo ? tp.alterEgoCode : tp.heroCode
                  );
                  const tpTraits = `${tpCard?.real_traits ?? ""} ${tpCard?.traits ?? ""}`;
                  const traitMismatch = Boolean(
                    pendingPlayerChoice.traitHint &&
                      !tpTraits
                        .toLowerCase()
                        .includes(pendingPlayerChoice.traitHint.toLowerCase())
                  );
                  const alterEgoMismatch = Boolean(
                    pendingPlayerChoice.alterEgoOnly && !tp.isAlterEgo
                  );
                  const isOwner = tp.id === pendingPlayerChoice.ownerPlayerId;
                  return (
                    <button
                      key={tp.id}
                      disabled={alterEgoMismatch}
                      onClick={() => {
                        if (pendingPlayerChoice.kind === "cost") {
                          onDispatch({
                            type: "USE_COST_REDUCTION",
                            playerId: pendingPlayerChoice.ownerPlayerId,
                            source: pendingPlayerChoice.source as "identity" | "playArea",
                            cardUid: pendingPlayerChoice.cardUid,
                            targetPlayerId: tp.id,
                          });
                        } else if (pendingPlayerChoice.kind === "resource") {
                          onDispatch({
                            type: "USE_RESOURCE_ABILITY",
                            playerId: pendingPlayerChoice.ownerPlayerId,
                            source: pendingPlayerChoice.source as "identity" | "playArea",
                            cardUid: pendingPlayerChoice.cardUid,
                            targetPlayerId: tp.id,
                          });
                        } else if (pendingPlayerChoice.kind === "draw") {
                          onDispatch({
                            type: "USE_DRAW_ABILITY",
                            playerId: pendingPlayerChoice.ownerPlayerId,
                            source: pendingPlayerChoice.source as "identity" | "playArea",
                            cardUid: pendingPlayerChoice.cardUid,
                            targetPlayerId: tp.id,
                          });
                        } else if (pendingPlayerChoice.kind === "heal" && pendingPlayerChoice.cardUid) {
                          onDispatch({
                            type: "USE_HEAL_ABILITY",
                            playerId: pendingPlayerChoice.ownerPlayerId,
                            cardUid: pendingPlayerChoice.cardUid,
                            targetKind: "player",
                            targetPlayerId: tp.id,
                          });
                        } else if (pendingPlayerChoice.kind === "player_aoe" && pendingPlayerChoice.cardUid) {
                          onDispatch({
                            type: "USE_PLAYER_AOE_ABILITY",
                            playerId: pendingPlayerChoice.ownerPlayerId,
                            cardUid: pendingPlayerChoice.cardUid,
                            targetPlayerId: tp.id,
                          });
                        } else if (
                          pendingPlayerChoice.kind === "play_under_control" &&
                          pendingPlayerChoice.cardUid
                        ) {
                          onDispatch({
                            type: "PAY_AND_PLAY_CARD",
                            playerId: pendingPlayerChoice.ownerPlayerId,
                            cardUid: pendingPlayerChoice.cardUid,
                            paymentCardUids: [],
                            targetControlPlayerId: tp.id,
                          });
                        }
                        setPendingPlayerChoice(null);
                      }}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-black cursor-pointer transition disabled:opacity-40 disabled:cursor-not-allowed ${
                        traitMismatch
                          ? "bg-slate-800/80 hover:bg-slate-700 border-slate-600 text-slate-300"
                          : pendingPlayerChoice.kind === "heal"
                          ? "bg-emerald-600/85 hover:bg-emerald-500 border-emerald-300/70 text-white"
                          : pendingPlayerChoice.kind === "player_aoe"
                          ? "bg-orange-600/85 hover:bg-orange-500 border-orange-300/70 text-white"
                          : "bg-sky-600/85 hover:bg-sky-500 border-sky-300/70 text-white"
                      }`}
                      title={
                        alterEgoMismatch
                          ? "Requereix forma d'Alter-Ego"
                          : traitMismatch
                          ? `Atenció: la identitat de ${tp.name} pot no tenir el tret [[${pendingPlayerChoice.traitHint}]]`
                          : `Aplicar ${pendingPlayerChoice.effectLabel} a ${tp.name}`
                      }
                    >
                      👤 {tp.name} ({tpCard?.name ?? "Heroi"})
                      {isOwner ? " · Tu" : ""}
                      {pendingPlayerChoice.kind === "heal" ? ` · ${tp.hp}/${tp.maxHp} PV` : ""}
                      {pendingPlayerChoice.kind === "player_aoe"
                        ? ` · ${tp.engagedMinions.length} sequaç(os)`
                        : ""}
                      {alterEgoMismatch ? " · (no Alter-Ego)" : ""}
                      {traitMismatch ? ` · ⚠️ sense ${pendingPlayerChoice.traitHint}` : ""}
                    </button>
                  );
                })}

                {/* Damaged allies when healing any friendly character (Med Team!) */}
                {pendingPlayerChoice.kind === "heal" &&
                  pendingPlayerChoice.allowAllies &&
                  pendingPlayerChoice.cardUid &&
                  players.flatMap((tp) =>
                    tp.playArea
                      .filter(
                        (c) => catalog.byCode.get(c.code)?.type_code === "ally" && c.damage > 0
                      )
                      .map((ally) => {
                        const aInfo = catalog.byCode.get(ally.code);
                        const aMax = aInfo?.health ?? 2;
                        const aRem = Math.max(0, aMax - ally.damage);
                        return (
                          <button
                            key={ally.uid}
                            onClick={() => {
                              onDispatch({
                                type: "USE_HEAL_ABILITY",
                                playerId: pendingPlayerChoice.ownerPlayerId,
                                cardUid: pendingPlayerChoice.cardUid!,
                                targetKind: "ally",
                                targetPlayerId: tp.id,
                                targetAllyUid: ally.uid,
                              });
                              setPendingPlayerChoice(null);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-teal-600/85 hover:bg-teal-500 border border-teal-300/70 text-xs font-black text-white cursor-pointer"
                          >
                            💚 Aliat: {aInfo?.name ?? ally.code} ({aRem}/{aMax} PV)
                            {players.length > 1 ? ` · ${tp.name}` : ""}
                          </button>
                        );
                      })
                  )}
              </div>
            </div>
          )}

          {/* EVENT FRIENDLY TARGET BANNER (First Aid heal, Explosive Arrow / Spray Fire player AoE!) */}
          {state.pendingFriendlyTarget && (
            <div className="sticky top-0 z-20 rounded-2xl border-2 border-emerald-400 bg-emerald-950/95 p-3.5 shadow-2xl backdrop-blur-md space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-black text-white">
                  {state.pendingFriendlyTarget.kind === "heal"
                    ? `💚 ${state.pendingFriendlyTarget.cardName} (+${state.pendingFriendlyTarget.amount} PV) — Tria quin personatge curar:`
                    : `💥 ${state.pendingFriendlyTarget.cardName} (${state.pendingFriendlyTarget.amount} dany al Vilà i sequaços d'un jugador) — Tria jugador:`}
                </span>
                <button
                  onClick={() => onDispatch({ type: "CANCEL_FRIENDLY_TARGET" })}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 text-xs font-bold text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> Ometre
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {players.map((tp) => {
                  const tpCard = catalog.byCode.get(
                    tp.isAlterEgo ? tp.alterEgoCode : tp.heroCode
                  );
                  return (
                    <button
                      key={tp.id}
                      onClick={() =>
                        onDispatch({
                          type: "RESOLVE_FRIENDLY_TARGET",
                          targetKind: "player",
                          targetPlayerId: tp.id,
                        })
                      }
                      className={`px-3 py-1.5 rounded-xl border text-xs font-black text-white cursor-pointer ${
                        state.pendingFriendlyTarget!.kind === "heal"
                          ? "bg-emerald-600/85 hover:bg-emerald-500 border-emerald-300/70"
                          : "bg-orange-600/85 hover:bg-orange-500 border-orange-300/70"
                      }`}
                    >
                      👤 {tp.name} ({tpCard?.name ?? "Heroi"})
                      {state.pendingFriendlyTarget!.kind === "heal"
                        ? ` · ${tp.hp}/${tp.maxHp} PV`
                        : ` · ${tp.engagedMinions.length} sequaç(os)`}
                    </button>
                  );
                })}
                {state.pendingFriendlyTarget.kind === "heal" &&
                  state.pendingFriendlyTarget.allowAllies &&
                  players.flatMap((tp) =>
                    tp.playArea
                      .filter(
                        (c) => catalog.byCode.get(c.code)?.type_code === "ally" && c.damage > 0
                      )
                      .map((ally) => {
                        const aInfo = catalog.byCode.get(ally.code);
                        const aMax = aInfo?.health ?? 2;
                        const aRem = Math.max(0, aMax - ally.damage);
                        return (
                          <button
                            key={ally.uid}
                            onClick={() =>
                              onDispatch({
                                type: "RESOLVE_FRIENDLY_TARGET",
                                targetKind: "ally",
                                targetPlayerId: tp.id,
                                targetAllyUid: ally.uid,
                              })
                            }
                            className="px-3 py-1.5 rounded-xl bg-teal-600/85 hover:bg-teal-500 border border-teal-300/70 text-xs font-black text-white cursor-pointer"
                          >
                            💚 Aliat: {aInfo?.name ?? ally.code} ({aRem}/{aMax} PV)
                            {players.length > 1 ? ` · ${tp.name}` : ""}
                          </button>
                        );
                      })
                  )}
              </div>
            </div>
          )}

          {/* TARGET SELECTION BANNER (Basic Attack/Thwart + Targeted Events like Swinging Web Kick!) */}
          {(activeEventTarget || pendingTarget) && (
            <div
              className={`sticky top-0 z-20 rounded-2xl border-2 p-3.5 shadow-2xl backdrop-blur-md space-y-2.5 ${
                isPickingAttackTarget
                  ? "bg-red-950/95 border-red-400/90"
                  : "bg-amber-950/95 border-amber-400/90"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Crosshair
                    className={`w-5 h-5 ${
                      isPickingAttackTarget ? "text-red-300" : "text-amber-300"
                    }`}
                  />
                  <span className="text-sm font-black text-white">
                    {activeEventTarget
                      ? activeEventTarget.kind === "attack"
                        ? activeEventTarget.amount === 0
                          ? `⚡ ${activeEventTarget.cardName} (${
                              activeEventTarget.stunTarget
                                ? "Atordir enemic"
                                : activeEventTarget.confuseTarget
                                ? "Confondre enemic"
                                : "Efecte"
                            }) — Tria l'enemic objectiu:`
                          : `⚡ ${activeEventTarget.cardName} (${activeEventTarget.amount} dany) — Tria l'enemic objectiu:`
                        : `⚡ ${activeEventTarget.cardName} (-${activeEventTarget.amount} amenaça) — Tria el pla:`
                      : isPickingAttackTarget
                      ? `${pendingTarget!.label} ataca (ATC ${pendingTarget!.power}) — Tria l'objectiu:`
                      : `${pendingTarget!.label} intervé (INT ${pendingTarget!.power}) — Tria el pla:`}
                  </span>
                  {activeEventTarget?.overkill && (
                    <span className="px-1.5 py-0.5 rounded bg-orange-500/30 border border-orange-300 text-[10px] font-black text-orange-100">
                      💥 Brutalitat
                    </span>
                  )}
                  {activeEventTarget?.piercing && (
                    <span className="px-1.5 py-0.5 rounded bg-cyan-500/30 border border-cyan-300 text-[10px] font-black text-cyan-100">
                      🗡️ Penetrant
                    </span>
                  )}
                  {activeEventTarget?.ranged && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/30 border border-emerald-300 text-[10px] font-black text-emerald-100">
                      🎯 A distància
                    </span>
                  )}
                  {activeEventTarget?.note && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-400/25 border border-amber-300 text-[10px] font-black text-amber-100">
                      ✨ {activeEventTarget.note}
                    </span>
                  )}
                </div>
                <button
                  onClick={() => {
                    setHoveredTargetKey(null);
                    if (activeEventTarget) {
                      onDispatch({ type: "CANCEL_EVENT_TARGET" });
                    } else {
                      setPendingTarget(null);
                    }
                  }}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 text-xs font-bold text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> {activeEventTarget ? "Ometre" : "Cancel·lar"}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isPickingAttackTarget ? (
                  <>
                    {(!activeEventTarget || activeEventTarget.targetScope !== "minion") && (
                      <button
                        disabled={villainBlockedByGuardInPick}
                        onMouseEnter={() => setHoveredTargetKey("villain")}
                        onMouseLeave={() => setHoveredTargetKey(null)}
                        onClick={() => confirmAttackTarget({ kind: "villain" })}
                        className="px-3 py-1.5 rounded-xl bg-red-600/85 hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed border border-red-300/60 text-xs font-black text-white cursor-pointer"
                        title={
                          villainBlockedByGuardInPick
                            ? "Bloquejat per un sequaç amb Guàrdia enfrontat a tu"
                            : "Atacar el Vilà"
                        }
                      >
                        🔥 {villainCard?.name ?? villain.setName} ({villain.hp}/{villain.maxHp} PV)
                        {villain.status.tough ? " · DUR" : ""}
                        {villainBlockedByGuardInPick ? " · 🛡️ Bloquejat per Guàrdia" : ""}
                      </button>
                    )}

                    {attackableMinionsInPick.map(
                      ({ ownerPlayerId, ownerName, minion, info, labelInfo }) => {
                        const maxHp = info?.health ?? 3;
                        const remHp = Math.max(0, maxHp - minion.damage);
                        const isGuard = hasGuardKeyword(info);
                        const displayName = labelInfo?.fullName ?? info?.name ?? minion.code;
                        return (
                          <button
                            key={minion.uid}
                            onMouseEnter={() => setHoveredTargetKey(minion.uid)}
                            onMouseLeave={() => setHoveredTargetKey(null)}
                            onClick={() =>
                              confirmAttackTarget({
                                kind: "minion",
                                ownerPlayerId,
                                cardUid: minion.uid,
                              })
                            }
                            className="px-3 py-1.5 rounded-xl bg-orange-600/90 hover:bg-orange-500 border border-orange-300/70 text-xs font-black text-white cursor-pointer flex items-center gap-1.5"
                          >
                            <span>⚔️ {displayName}</span>
                            <span className="px-1.5 py-0.5 rounded bg-black/35 text-[10px] text-amber-200">
                              {remHp}/{maxHp} PV
                            </span>
                            {isGuard && <span>· 🛡️ Guàrdia</span>}
                            {minion.status.tough && <span>· DUR</span>}
                            {players.length > 1 && (
                              <span className="text-[10px] text-orange-100/90">({ownerName})</span>
                            )}
                          </button>
                        );
                      }
                    )}
                  </>
                ) : (
                  <>
                    {(!activeEventTarget || activeEventTarget.targetScope !== "sideScheme") && (
                      <button
                        disabled={mainSchemeBlockedByRule}
                        onMouseEnter={() => setHoveredTargetKey("mainScheme")}
                        onMouseLeave={() => setHoveredTargetKey(null)}
                        onClick={() => confirmThwartTarget({ kind: "mainScheme" })}
                        className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 text-xs font-black cursor-pointer"
                        title={
                          !ignoreCrisisForPick && crisisSchemeInPlay
                            ? "Bloquejat per un Pla Secundari amb Crisi"
                            : pendingAttackerPatrolMinion
                            ? "Bloquejat per un sequaç amb Patrulla enfrontat a tu"
                            : "Intervenir al Pla Principal"
                        }
                      >
                        📋 Pla Principal: {mainSchemeCard?.name ?? "Principal"} (⚡{" "}
                        {villain.mainSchemeThreat}/{villain.mainSchemeThreshold})
                        {!ignoreCrisisForPick && crisisSchemeInPlay
                          ? " · ⚠️ Bloquejat per Crisi"
                          : pendingAttackerPatrolMinion
                          ? " · 🚓 Bloquejat per Patrulla"
                          : ""}
                      </button>
                    )}

                    {villain.sideSchemes.map((ss) => {
                      const info = catalog.byCode.get(ss.code);
                      const isCrisis = hasCrisisIcon(info);
                      return (
                        <button
                          key={ss.uid}
                          onMouseEnter={() => setHoveredTargetKey(ss.uid)}
                          onMouseLeave={() => setHoveredTargetKey(null)}
                          onClick={() =>
                            confirmThwartTarget({ kind: "sideScheme", cardUid: ss.uid })
                          }
                          className="px-3 py-1.5 rounded-xl bg-yellow-500/25 hover:bg-yellow-500/45 border border-yellow-300/70 text-yellow-100 text-xs font-black cursor-pointer"
                        >
                          🎯 {info?.name ?? ss.code} (⚡ {ss.threat})
                          {isCrisis ? " · ⚠️ Crisi" : ""}
                        </button>
                      );
                    })}
                  </>
                )}
              </div>
              <p className="text-[11px] text-slate-200">
                Passa el cursor per sobre d&apos;un botó per ressaltar la carta exacta al tauler, o fes clic directament sobre la carta il·luminada.
              </p>
            </div>
          )}

          {guidedPractice && onDismissPractice && (
            <GuidedPracticeBar
              progress={practiceProgress}
              onDismiss={onDismissPractice}
            />
          )}
          {/* ================= VILLAIN ZONE ================= */}
          <section className="comic-panel comic-villain-zone rounded-2xl p-3.5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-4">
              {/* Villain Card + Controls */}
              <div className="flex items-start gap-3">
                <div className="flex flex-col items-center gap-1.5">
                  <CardVisual
                    card={villainCard}
                    size="md"
                    status={villain.status}
                    className={
                      hoveredTargetKey === "villain"
                        ? "ring-4 ring-[#ffde00] shadow-[#ffde00]/60 scale-[1.07]"
                        : canPickVillainInAttack
                        ? "ring-4 ring-red-500 shadow-red-500/50 scale-[1.03]"
                        : ""
                    }
                    onMouseEnter={() => villainCard && setHoverCard(villainCard)}
                    onClick={() => {
                      if (canPickVillainInAttack) {
                        confirmAttackTarget({ kind: "villain" });
                      } else if (villainCard) {
                        setModalCard(villainCard);
                      }
                    }}
                  />
                  <div className="flex items-center gap-1">
                    {villain.currentStageIndex > 0 && (
                      <button
                        onClick={() => onDispatch({ type: "PREV_VILLAIN_STAGE" })}
                        className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-300 cursor-pointer"
                      >
                        ← Fase
                      </button>
                    )}
                    {villain.currentStageIndex < villain.villainStages.length - 1 && (
                      <button
                        onClick={() => onDispatch({ type: "ADVANCE_VILLAIN_STAGE" })}
                        className="px-2 py-0.5 rounded bg-red-600/80 hover:bg-red-500 text-[10px] font-bold text-white cursor-pointer"
                      >
                        Avançar Fase →
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-2 min-w-[180px]">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-widest text-red-400">
                      {villain.isLeaderScenario ? "Líder (Civil War)" : "Vilà"} · Fase{" "}
                      {villainCard?.stage ?? villain.currentStageIndex + 1} /{" "}
                      {villain.villainStages.length}
                    </div>
                    <h2 className="text-xl font-black text-white leading-tight">
                      {villainCard?.name ?? villain.setName}
                    </h2>
                    <div className="flex items-center gap-3 text-xs font-bold text-slate-300 mt-0.5 flex-wrap">
                      <span>PLA: {villainCard?.scheme ?? "?"}</span>
                      <span>ATC: {villainCard?.attack ?? "?"}</span>
                      {villainKw.retaliate > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-400/50 text-[10px] text-rose-200" title="Represàlia: torna aquest dany a l'atacant si sobreviu">
                          💥 Represàlia {villainKw.retaliate}
                        </span>
                      )}
                      {villainKw.stalwart && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-600 text-[10px] text-amber-200" title="Fermesa: immune a Atordit i Confús">
                          🛡️ Ferm
                        </span>
                      )}
                      {!villainKw.stalwart && villainKw.steady && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-600 text-[10px] text-sky-200" title="Tesón: requereix 2 fitxes d'Atordit o Confús">
                          🛡️ Tesón
                        </span>
                      )}
                    </div>
                    {(globalHazards > 0 || globalAmplifies > 0) && (
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {globalHazards > 0 && (
                          <span
                            className="px-1.5 py-0.5 rounded bg-orange-500/20 border border-orange-400/50 text-[10px] font-black text-orange-200"
                            title="Icones de Risc en joc: +1 carta d'encontre addicional a la Fase del Vilà"
                          >
                            ☢️ +{globalHazards} Risc
                          </span>
                        )}
                        {globalAmplifies > 0 && (
                          <span
                            className="px-1.5 py-0.5 rounded bg-purple-500/20 border border-purple-400/50 text-[10px] font-black text-purple-200"
                            title="Icones d'Amplificació en joc: +1 ★ extra a cada carta d'Impuls"
                          >
                            🔊 +{globalAmplifies} ★ Amplificació
                          </span>
                        )}
                      </div>
                    )}
                    {villainAttachedUpgrades.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {villainAttachedUpgrades.map((u) => (
                          <button
                            key={u.card.uid}
                            onClick={() => u.info && setModalCard(u.info)}
                            className="px-1.5 py-0.5 rounded bg-purple-600/30 hover:bg-purple-500/45 border border-purple-400/60 text-[10px] font-black text-purple-100 cursor-pointer"
                            title={`Millora de ${u.owner.name} vinculada al Vilà`}
                          >
                            📎 {u.info?.name ?? u.card.code}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Villain HP */}
                  <div className="bg-slate-950/80 border border-red-900/50 rounded-xl p-2 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-black">
                      <span className="text-red-400 flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5" /> VIDA
                      </span>
                      <span className="text-lg text-white">
                        {villain.hp}{" "}
                        <span className="text-xs text-slate-400">/ {villain.maxHp}</span>
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-red-600 to-rose-400 transition-all"
                        style={{ width: `${villainHpPct}%` }}
                      />
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {[-5, -1, 1, 5].map((d) => (
                        <button
                          key={d}
                          onClick={() => onDispatch({ type: "ADJUST_VILLAIN_HP", delta: d })}
                          className={`py-1 rounded-lg text-xs font-black cursor-pointer ${
                            d < 0
                              ? "bg-red-600/25 hover:bg-red-600/45 text-red-200 border border-red-500/40"
                              : "bg-emerald-600/25 hover:bg-emerald-600/45 text-emerald-200 border border-emerald-500/40"
                          }`}
                        >
                          {d > 0 ? `+${d}` : d}
                        </button>
                      ))}
                    </div>
                  </div>

                  {renderStatusToggles(
                    villain.status,
                    (s) => onDispatch({ type: "TOGGLE_VILLAIN_STATUS", status: s }),
                    false,
                    { isStalwart: villainKw.stalwart, isSteady: villainKw.steady }
                  )}

                  {/* Standard III Pursued Counter (only visible in Standard III!) */}
                  {villain.pursuedCounters !== undefined && (
                    <div className="flex items-center justify-between gap-2 bg-purple-950/50 border border-purple-500/40 rounded-lg px-2 py-1 text-[11px]">
                      <span className="font-black text-purple-200">
                        🔍 Perseguit: {villain.pursuedCounters}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => onDispatch({ type: "ADJUST_PURSUED", delta: -1 })}
                          className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => onDispatch({ type: "ADJUST_PURSUED", delta: 1 })}
                          className="w-5 h-5 rounded bg-purple-600/50 hover:bg-purple-500 flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        {villain.pursuedCounters >= 4 && !controlledPlayer.nemesisTriggered && (
                          <button
                            onClick={() =>
                              onDispatch({
                                type: "DEPLOY_NEMESIS",
                                playerId: controlledPlayer.id,
                              })
                            }
                            className="px-1.5 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-[9px] font-black cursor-pointer"
                            title="Desencadenar l'Arxienemic (Estàndard III)"
                          >
                            ⚡ Arxienemic
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Main Scheme */}
              <div className="flex items-start gap-3">
                <div className="flex flex-col items-center gap-1.5">
                  <CardVisual
                    card={mainSchemeCard}
                    size="md"
                    landscape
                    showBackSide={villain.mainSchemeFlipped}
                    className={
                      hoveredTargetKey === "mainScheme"
                        ? "ring-4 ring-[#ffde00] shadow-[#ffde00]/60 scale-[1.07]"
                        : canPickMainSchemeInThwart
                        ? "ring-4 ring-amber-400 shadow-amber-400/50 scale-[1.03]"
                        : ""
                    }
                    onMouseEnter={() => mainSchemeCard && setHoverCard(mainSchemeCard)}
                    onClick={() => {
                      if (canPickMainSchemeInThwart) {
                        confirmThwartTarget({ kind: "mainScheme" });
                      } else if (mainSchemeCard) {
                        setModalCard(mainSchemeCard);
                      }
                    }}
                  />
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => onDispatch({ type: "FLIP_MAIN_SCHEME" })}
                      className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-sky-300 cursor-pointer"
                    >
                      <RotateCw className="w-3 h-3" /> Girar A/B
                    </button>
                    {villain.mainSchemeStages.length > 1 && (
                      <button
                        onClick={() => onDispatch({ type: "ADVANCE_MAIN_SCHEME" })}
                        className="px-2 py-0.5 rounded bg-amber-600/80 hover:bg-amber-500 text-[10px] font-bold text-white cursor-pointer"
                      >
                        Següent Pla →
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-2 min-w-[175px]">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
                      Pla Principal ({villain.currentMainSchemeIndex + 1}/{villain.mainSchemeStages.length})
                    </div>
                    <h3 className="text-base font-black text-white leading-tight">
                      {mainSchemeCard?.name ?? "Pla Principal"}
                    </h3>
                    {mainSchemeAttachedUpgrades.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {mainSchemeAttachedUpgrades.map((u) => (
                          <button
                            key={u.card.uid}
                            onClick={() => u.info && setModalCard(u.info)}
                            className="px-1.5 py-0.5 rounded bg-purple-600/30 hover:bg-purple-500/45 border border-purple-400/60 text-[10px] font-black text-purple-100 cursor-pointer"
                            title={`Millora de ${u.owner.name} vinculada al Pla Principal`}
                          >
                            📎 {u.info?.name ?? u.card.code}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-slate-950/80 border border-amber-500/35 rounded-xl p-2 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-black">
                      <span className="text-amber-400">AMENAÇA</span>
                      <span className="text-lg text-white">
                        {villain.mainSchemeThreat}{" "}
                        <span className="text-xs text-slate-400">/ {villain.mainSchemeThreshold}</span>
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all"
                        style={{ width: `${schemePct}%` }}
                      />
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {[-2, -1, 1, 2].map((d) => (
                        <button
                          key={d}
                          onClick={() => onDispatch({ type: "ADJUST_MAIN_SCHEME_THREAT", delta: d })}
                          className="py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-black text-amber-200 border border-slate-700 cursor-pointer"
                        >
                          {d > 0 ? `+${d}` : d}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Acceleration tokens */}
                  <div className="flex items-center justify-between bg-slate-950/60 border border-slate-800 rounded-lg px-2 py-1 text-xs">
                    <span className="text-slate-400 font-semibold">⏩ Acceleració:</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => onDispatch({ type: "ADJUST_ACCELERATION", delta: -1 })}
                        className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="font-black text-amber-300">{villain.accelerationTokens}</span>
                      <button
                        onClick={() => onDispatch({ type: "ADJUST_ACCELERATION", delta: 1 })}
                        className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  {(villain.mainSchemeCounters ?? 0) > 0 && (
                    <div className="flex items-center justify-between bg-emerald-950/60 border border-emerald-600/60 rounded-lg px-2 py-1 text-xs">
                      <span className="text-emerald-200 font-semibold">🧪 Comptadors Pla:</span>
                      <span className="font-black text-emerald-300">{villain.mainSchemeCounters}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Encounter Deck & Discard */}
              <div className="flex items-start gap-3">
                {/* Encounter Deck */}
                <div className="flex flex-col items-center gap-1.5">
                  <div className="relative">
                    <CardVisual
                      faceDown
                      backStyle="encounter"
                      size="sm"
                      onClick={() =>
                        onDispatch({
                          type: "DEAL_ENCOUNTER_TO_PLAYER",
                          targetPlayerId: controlledPlayer.id,
                          count: 1,
                        })
                      }
                    />
                    <span className="absolute -top-2 -right-2 px-2 py-0.5 rounded-full bg-orange-600 border border-orange-200 text-xs font-black text-white shadow">
                      {villain.encounterDeck.length}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1 w-full">
                    <button
                      onClick={() =>
                        onDispatch({
                          type: "DEAL_ENCOUNTER_TO_PLAYER",
                          targetPlayerId: controlledPlayer.id,
                          count: 1,
                        })
                      }
                      className="px-2 py-1 rounded-lg bg-orange-600/30 hover:bg-orange-600/50 border border-orange-500/50 text-[10px] font-bold text-orange-200 cursor-pointer"
                    >
                      Repartir a {controlledPlayer.name.split(" ")[0]}
                    </button>
                    <button
                      onClick={() =>
                        onDispatch({
                          type: "DRAW_AND_REVEAL_ENCOUNTER",
                          actorPlayerId: controlledPlayer.id,
                        })
                      }
                      className="px-2 py-1 rounded-lg bg-red-600/30 hover:bg-red-600/50 border border-red-500/50 text-[10px] font-bold text-red-200 cursor-pointer"
                    >
                      Revelar Ara
                    </button>
                    <button
                      onClick={() => onDispatch({ type: "DEAL_BOOST_TO_VILLAIN" })}
                      className="px-2 py-1 rounded-lg bg-purple-600/30 hover:bg-purple-600/50 border border-purple-500/50 text-[10px] font-bold text-purple-200 cursor-pointer"
                    >
                      + Carta Impuls
                    </button>
                  </div>
                </div>

                {/* Encounter Discard */}
                <div className="flex flex-col items-center gap-1.5">
                  <div className="relative">
                    {villain.encounterDiscard.length > 0 ? (
                      <CardVisual
                        card={catalog.byCode.get(villain.encounterDiscard[0].code)}
                        size="sm"
                        onMouseEnter={() => {
                          const c = catalog.byCode.get(villain.encounterDiscard[0].code);
                          if (c) setHoverCard(c);
                        }}
                        onClick={() =>
                          setPileModal({
                            title: `Descart d'Encontres (${villain.encounterDiscard.length})`,
                            zone: "encounterDiscard",
                            cards: villain.encounterDiscard,
                          })
                        }
                      />
                    ) : (
                      <div className="w-[96px] h-[134px] rounded-lg border-2 border-dashed border-slate-700/80 flex items-center justify-center text-[10px] text-slate-500 text-center p-2">
                        Descart Encontres
                      </div>
                    )}
                    <span className="absolute -top-2 -right-2 px-2 py-0.5 rounded-full bg-slate-800 border border-slate-600 text-xs font-black text-slate-200">
                      {villain.encounterDiscard.length}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1 w-full">
                    <button
                      onClick={() =>
                        setPileModal({
                          title: `Descart d'Encontres (${villain.encounterDiscard.length})`,
                          zone: "encounterDiscard",
                          cards: villain.encounterDiscard,
                        })
                      }
                      className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-300 cursor-pointer"
                    >
                      Veure Descart
                    </button>
                    {villain.encounterDiscard.length > 0 && (
                      <button
                        onClick={() => onDispatch({ type: "SHUFFLE_ENCOUNTER_DISCARD" })}
                        className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-amber-900/50 text-[10px] font-bold text-amber-300 cursor-pointer"
                      >
                        Barrejar (+1 ⏩)
                      </button>
                    )}
                    {victoryCards.length > 0 && (
                      <button
                        onClick={() =>
                          setPileModal({
                            title: `Zona de Victòria (${totalVictoryPoints} pts · ${victoryCards.length} cartes)`,
                            zone: "victoryDisplay",
                            cards: victoryCards,
                          })
                        }
                        className="px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-[10px] font-black text-amber-200 cursor-pointer"
                        title="Cartes derrotades amb Victòria X (no tornen mai al maço d'encontres)"
                      >
                        🏆 Victòria ({totalVictoryPoints})
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Simultaneous Multi-Villain Strip (only for Tower Defense, Sinister Six, Four Horsemen...) */}
            {villain.extraVillains && villain.extraVillains.length > 1 && (
              <div className="pt-3 border-t border-red-900/35 space-y-2">
                <div className="text-[11px] font-black uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
                  <Swords className="w-3.5 h-3.5" /> Vilans Simultanis ({villain.extraVillains.length})
                </div>
                <div className="flex flex-wrap gap-3">
                  {villain.extraVillains.map((ev) => {
                    const evCard = catalog.byCode.get(ev.code);
                    return (
                      <div
                        key={ev.id}
                        className={`flex items-start gap-2.5 p-2 rounded-xl border transition ${
                          ev.active
                            ? "bg-red-950/60 border-red-400/70 ring-1 ring-red-400/40"
                            : "bg-slate-950/70 border-slate-800"
                        }`}
                      >
                        <CardVisual
                          card={evCard}
                          size="xs"
                          status={ev.status}
                          onMouseEnter={() => evCard && setHoverCard(evCard)}
                          onClick={() => evCard && setModalCard(evCard)}
                        />
                        <div className="space-y-1.5 min-w-[130px]">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-black text-white leading-tight truncate max-w-[100px]">
                              {evCard?.name ?? ev.code}
                            </span>
                            {ev.active ? (
                              <span className="px-1.5 py-0.5 rounded bg-red-500 text-white text-[9px] font-black">
                                ACTIU
                              </span>
                            ) : (
                              <button
                                onClick={() =>
                                  onDispatch({
                                    type: "SET_ACTIVE_EXTRA_VILLAIN",
                                    villainId: ev.id,
                                  })
                                }
                                className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-red-600/60 text-[9px] font-bold text-slate-300 hover:text-white cursor-pointer"
                              >
                                Activar
                              </button>
                            )}
                          </div>
                          <div className="text-[11px] font-black text-rose-300">
                            PV: {ev.hp} / {ev.maxHp}
                          </div>
                          <div className="flex items-center gap-1">
                            {[-5, -1, 1].map((d) => (
                              <button
                                key={d}
                                onClick={() =>
                                  onDispatch({
                                    type: "ADJUST_EXTRA_VILLAIN_HP",
                                    villainId: ev.id,
                                    delta: d,
                                  })
                                }
                                className={`px-1.5 py-0.5 rounded text-[10px] font-black cursor-pointer ${
                                  d < 0
                                    ? "bg-red-600/30 hover:bg-red-600/50 text-red-200"
                                    : "bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-200"
                                }`}
                              >
                                {d > 0 ? `+${d}` : d}
                              </button>
                            ))}
                          </div>
                          {renderStatusToggles(
                            ev.status,
                            (s) =>
                              onDispatch({
                                type: "TOGGLE_EXTRA_VILLAIN_STATUS",
                                villainId: ev.id,
                                status: s,
                              }),
                            true
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Boost cards, Attachments, Side Schemes, Environments */}
            {(villain.boostCards.length > 0 ||
              villain.attachments.length > 0 ||
              villain.sideSchemes.length > 0 ||
              villain.environments.length > 0) && (
              <div className="pt-3 border-t border-red-900/30 flex flex-wrap gap-4 items-start">
                {/* Boost Cards */}
                {villain.boostCards.length > 0 && (
                  <div className="bg-purple-950/35 border border-purple-500/30 rounded-xl p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-black uppercase text-purple-300">
                        Impulsos ({villain.boostCards.length})
                      </span>
                      <button
                        onClick={() => onDispatch({ type: "DISCARD_ALL_BOOSTS" })}
                        className="text-[10px] px-2 py-0.5 rounded bg-purple-500/25 hover:bg-purple-500/40 text-purple-200 font-bold cursor-pointer"
                      >
                        Descartar tots
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {villain.boostCards.map((bc) => {
                        const info = catalog.byCode.get(bc.code);
                        return (
                          <div key={bc.uid} className="flex flex-col items-center gap-1">
                            <CardVisual
                              card={info}
                              faceDown={bc.faceDown}
                              backStyle="encounter"
                              size="xs"
                              onMouseEnter={() => !bc.faceDown && info && setHoverCard(info)}
                              onClick={() =>
                                bc.faceDown
                                  ? onDispatch({ type: "REVEAL_BOOST_CARD", cardUid: bc.uid })
                                  : info && setModalCard(info)
                              }
                            />
                            {bc.faceDown ? (
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() =>
                                    onDispatch({ type: "REVEAL_BOOST_CARD", cardUid: bc.uid })
                                  }
                                  className="text-[10px] font-bold text-purple-300 hover:text-white cursor-pointer"
                                >
                                  Revelar
                                </button>
                                <button
                                  onClick={() =>
                                    onDispatch({
                                      type: "MOVE_CARD",
                                      fromZone: "boostCards",
                                      toZone: "encounterDeck",
                                      cardUid: bc.uid,
                                      faceDown: true,
                                    })
                                  }
                                  className="px-1 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[9px] font-bold text-slate-300 cursor-pointer"
                                  title="Tornar aquesta carta d'impuls al cim del maço d'encontres"
                                >
                                  ↩ Maço
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1">
                                <span className="text-[10px] font-black text-amber-300">
                                  {"★".repeat(info?.boost ?? 0) || "0 ★"}
                                </span>
                                <button
                                  onClick={() =>
                                    onDispatch({
                                      type: "MOVE_CARD",
                                      fromZone: "boostCards",
                                      toZone: "encounterDeck",
                                      cardUid: bc.uid,
                                      faceDown: true,
                                    })
                                  }
                                  className="px-1 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[9px] font-bold text-slate-300 cursor-pointer"
                                  title="Tornar al cim del maço d'encontres"
                                >
                                  ↩
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Side Schemes */}
                {villain.sideSchemes.length > 0 && (
                  <div className="bg-amber-950/30 border border-amber-500/30 rounded-xl p-2.5 space-y-2">
                    <span className="text-[11px] font-black uppercase text-amber-300">
                      Plans Secundaris ({villain.sideSchemes.length})
                    </span>
                    <div className="flex flex-wrap gap-3">
                      {villain.sideSchemes.map((ss) => {
                        const info = catalog.byCode.get(ss.code);
                        const isCrisis = hasCrisisIcon(info);
                        const isPlayerScheme = info?.type_code === "player_side_scheme";
                        return (
                          <div key={ss.uid} className="flex flex-col items-center gap-1">
                            <CardVisual
                              card={info}
                              size="xs"
                              landscape
                              threat={ss.threat}
                              className={
                                hoveredTargetKey === ss.uid
                                  ? "ring-4 ring-[#ffde00] shadow-[#ffde00]/60 scale-[1.08]"
                                  : isPickingThwartTarget
                                  ? "ring-4 ring-amber-400 shadow-amber-400/50 scale-[1.04]"
                                  : isPlayerScheme
                                  ? "ring-2 ring-cyan-400/70"
                                  : ""
                              }
                              onMouseEnter={() => info && setHoverCard(info)}
                              onClick={() => {
                                if (isPickingThwartTarget) {
                                  confirmThwartTarget({ kind: "sideScheme", cardUid: ss.uid });
                                } else if (info) {
                                  setModalCard(info);
                                }
                              }}
                            />
                            {isPlayerScheme && (
                              <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/60 text-[9px] font-black text-cyan-200">
                                🛡️ PLA DE JUGADOR
                              </span>
                            )}
                            {isCrisis && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/25 border border-amber-400/60 text-[9px] font-black text-amber-200">
                                ⚠️ CRISI
                              </span>
                            )}
                            {allAttachedPlayerUpgrades
                              .filter(
                                (u) =>
                                  u.card.attachedToKind === "sideScheme" &&
                                  u.card.attachedToUid === ss.uid
                              )
                              .map((u) => (
                                <button
                                  key={u.card.uid}
                                  onClick={() => u.info && setModalCard(u.info)}
                                  className="px-1.5 py-0.5 rounded bg-purple-600/30 hover:bg-purple-500/45 border border-purple-400/60 text-[9px] font-black text-purple-100 cursor-pointer"
                                  title={`Millora de ${u.owner.name} vinculada a aquest pla`}
                                >
                                  📎 {u.info?.name ?? u.card.code}
                                </button>
                              ))}
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() =>
                                  onDispatch({
                                    type: "ADJUST_CARD_STAT",
                                    zone: "sideSchemes",
                                    cardUid: ss.uid,
                                    stat: "threat",
                                    delta: -1,
                                  })
                                }
                                className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold cursor-pointer"
                              >
                                -1
                              </button>
                              <button
                                onClick={() =>
                                  onDispatch({
                                    type: "ADJUST_CARD_STAT",
                                    zone: "sideSchemes",
                                    cardUid: ss.uid,
                                    stat: "threat",
                                    delta: 1,
                                  })
                                }
                                className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold cursor-pointer"
                              >
                                +1
                              </button>
                              <button
                                onClick={() =>
                                  onDispatch({
                                    type: "MOVE_CARD",
                                    fromZone: "sideSchemes",
                                    toZone: "encounterDiscard",
                                    cardUid: ss.uid,
                                  })
                                }
                                className="px-1.5 py-0.5 rounded bg-emerald-600/40 hover:bg-emerald-600/70 text-[10px] font-bold text-emerald-100 cursor-pointer"
                                title="Completar i descartar"
                              >
                                ✓
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Attachments & Environments */}
                {(villain.attachments.length > 0 || villain.environments.length > 0) && (
                  <div className="bg-slate-950/60 border border-slate-700/60 rounded-xl p-2.5 space-y-2">
                    <span className="text-[11px] font-black uppercase text-slate-300">
                      Accessoris i Entorns
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {[
                        ...villain.attachments.map((c) => ({ card: c, zone: "attachments" as CardZone })),
                        ...villain.environments.map((c) => ({ card: c, zone: "environments" as CardZone })),
                      ].map(({ card, zone }) => {
                        const info = catalog.byCode.get(card.code);
                        const removalMeta =
                          zone === "attachments" ? getVillainAttachmentRemovalCost(info) : null;
                        return (
                          <div key={card.uid} className="flex flex-col items-center gap-1 max-w-[115px]">
                            <CardVisual
                              card={info}
                              size="xs"
                              counters={card.counters}
                              onMouseEnter={() => info && setHoverCard(info)}
                              onClick={() => info && setModalCard(info)}
                            />
                            {removalMeta && (
                              <button
                                onClick={() =>
                                  onDispatch({
                                    type: "REMOVE_VILLAIN_ATTACHMENT",
                                    playerId: controlledPlayer.id,
                                    cardUid: card.uid,
                                  })
                                }
                                title={removalMeta.tooltip}
                                className="px-1.5 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-black text-[9px] font-black leading-tight text-center cursor-pointer border border-black shadow-[1px_1px_0_#000]"
                              >
                                {removalMeta.label}
                              </button>
                            )}
                            <button
                              onClick={() =>
                                onDispatch({
                                  type: "MOVE_CARD",
                                  fromZone: zone,
                                  toZone: "encounterDiscard",
                                  cardUid: card.uid,
                                })
                              }
                              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-red-900/60 text-[10px] text-slate-300 cursor-pointer"
                            >
                              Descartar
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* ================= PLAYERS BOARDS ================= */}
          <div className="space-y-4">
            {/* Switcher tabs when multiple players exist */}
            {players.length > 1 && (
              <div className="flex flex-wrap items-center gap-2">
                {players.map((p, idx) => {
                  const active = p.id === controlledPlayer.id;
                  const hCard = catalog.byCode.get(p.isAlterEgo ? p.alterEgoCode : p.heroCode);
                  return (
                    <button
                      key={p.id}
                      onClick={() => setActiveControlId(p.id)}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                        active
                          ? "bg-sky-500/20 border-sky-400 text-white shadow"
                          : "bg-slate-900/80 border-slate-800 text-slate-400 hover:text-white"
                      }`}
                    >
                      {idx === state.firstPlayerIndex && (
                        <Crown className="w-3.5 h-3.5 text-amber-400" />
                      )}
                      <span>{p.name}</span>
                      <span className="text-[10px] text-slate-400">({hCard?.name})</span>
                      <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px]">
                        {p.hp} PV
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 text-[10px]">
                        {p.hand.length} mà
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Render each player's board */}
            {players.map((player, idx) => {
              const hasMultiForm = Boolean(
                player.identityForms && player.identityForms.length > 2
              );
              const activeIdentityCode = hasMultiForm
                ? player.identityForms![player.currentFormIndex ?? 0] ??
                  (player.isAlterEgo ? player.alterEgoCode : player.heroCode)
                : player.isAlterEgo
                ? player.alterEgoCode
                : player.heroCode;
              const idCard = catalog.byCode.get(activeIdentityCode);
              const otherIdCard = catalog.byCode.get(
                player.isAlterEgo ? player.heroCode : player.alterEgoCode
              );
              const eff = getEffectiveHeroStats(player, catalog);
              const idResAbility = getCardResourceAbility(idCard);
              const idCostAbility = getCardCostReductionAbility(idCard);
              const idDrawAbility = getCardDrawAbility(idCard);
              const idActiveAbilities = getIdentityActiveAbilities(idCard);
              const idCounterMeta = getIdentityCounterMeta(activeIdentityCode);
              const editable = canControl(player.id);
              const isFocused = player.id === controlledPlayer.id;
              const hpPct = player.maxHp > 0 ? Math.min(100, (player.hp / player.maxHp) * 100) : 0;

              return (
                <section
                  key={player.id}
                  className={`comic-panel comic-hero-zone rounded-2xl p-3.5 transition ${
                    isFocused
                      ? "ring-2 ring-[#ffde00]"
                      : "opacity-95"
                  }`}
                >
                  {/* Player Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2 border-b border-slate-800">
                    <div className="flex items-center gap-2">
                      {idx === state.firstPlayerIndex && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 text-[10px] font-black">
                          <Crown className="w-3 h-3" /> 1r Jugador
                        </span>
                      )}
                      <h3 className="font-black text-base text-white">{player.name}</h3>
                      <span className="text-xs text-sky-300 font-semibold">
                        {idCard?.name} ({player.isAlterEgo ? "Alter-Ego" : "Heroi"})
                      </span>
                      <span className="text-[11px] text-slate-400">
                        · Mà: {player.hand.length}/
                        <span className={eff.bonusHandSize > 0 ? "text-emerald-300 font-black" : ""}>
                          {eff.handSize}
                        </span>
                      </span>
                      {(player.nextCardCostDiscount ?? 0) > 0 && (
                        <span
                          className="px-1.5 py-0.5 rounded bg-sky-500/25 border border-sky-400/70 text-[10px] font-black text-sky-100"
                          title="Reducció de cost activa per a la següent carta d'aquest jugador"
                        >
                          🏷️ {(player.nextCardCostDiscount ?? 0) >= 50 ? "Cost 0" : `-${player.nextCardCostDiscount} Cost`}
                        </span>
                      )}
                      {player.nextBasicAttackBonus && (
                        <span
                          className="px-1.5 py-0.5 rounded bg-amber-500/25 border border-amber-400/70 text-[10px] font-black text-amber-100"
                          title={`Millora activa (${player.nextBasicAttackBonus.label}) per al següent atac bàsic`}
                        >
                          ⚡ +{player.nextBasicAttackBonus.atk} ATC
                          {player.nextBasicAttackBonus.overkill ? " +Brut" : ""}
                          {player.nextBasicAttackBonus.piercing ? " +Pen" : ""}
                        </span>
                      )}
                      {!player.isAlterEgo && activeIdentityCode === "04031a" && (player.roundAspectBonuses?.length ?? 0) > 0 && (
                        <span
                          className="px-1.5 py-0.5 rounded bg-rose-500/25 border border-rose-400/70 text-[10px] font-black text-rose-100"
                          title={`Agilitat Sobrehumana: aspectes jugats aquesta ronda (${player.roundAspectBonuses?.join(", ")})`}
                        >
                          🕷️ +{player.roundAspectBonuses!.length} INT/ATC/DEF
                        </span>
                      )}
                      {idCounterMeta && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-950/80 border border-emerald-400/60 text-[10px] font-black text-emerald-200">
                          {idCounterMeta.icon} {idCounterMeta.label}: {player.identityCounters ?? 0}
                          {idCounterMeta.max ? `/${idCounterMeta.max}` : ""}
                          {editable && (
                            <>
                              <button
                                onClick={() =>
                                  onDispatch({
                                    type: "ADJUST_IDENTITY_COUNTER",
                                    playerId: player.id,
                                    delta: -1,
                                  })
                                }
                                className="ml-0.5 px-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                                title="-1 comptador"
                              >
                                −
                              </button>
                              <button
                                onClick={() =>
                                  onDispatch({
                                    type: "ADJUST_IDENTITY_COUNTER",
                                    playerId: player.id,
                                    delta: 1,
                                  })
                                }
                                className="px-1 rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 cursor-pointer"
                                title="+1 comptador"
                              >
                                +
                              </button>
                            </>
                          )}
                        </span>
                      )}
                      {(player.tuckedCards?.length ?? 0) > 0 && (
                        <span
                          className="px-1.5 py-0.5 rounded bg-purple-950/80 border border-purple-400/60 text-[10px] font-black text-purple-200"
                          title="Cartes ficades sota la identitat"
                        >
                          🕷️ Sota identitat: {player.tuckedCards!.length}
                        </span>
                      )}
                      {(player.setAsideCards?.length ?? 0) > 0 && (
                        <span
                          className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-600 text-[10px] font-bold text-slate-300"
                          title="Cartes apartades fora de joc"
                        >
                          📦 Apartades: {player.setAsideCards!.length}
                        </span>
                      )}
                      {player.obligations.map((ob) => {
                        const obInfo = catalog.byCode.get(ob.code);
                        return (
                          <span
                            key={ob.uid}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-950/90 border border-rose-400/80 text-[10px] font-black text-rose-100"
                            title="Obligació activa en joc"
                          >
                            📋 {obInfo?.name ?? ob.code}
                            {obInfo && (
                              <button
                                type="button"
                                onClick={() => setModalCard(obInfo)}
                                className="px-1 rounded bg-slate-900 text-sky-300 cursor-pointer"
                                title="Veure obligació"
                              >
                                👁️
                              </button>
                            )}
                            {editable && (
                              <button
                                type="button"
                                onClick={() =>
                                  onDispatch({
                                    type: "DISCARD_OBLIGATION",
                                    playerId: player.id,
                                    cardUid: ob.uid,
                                  })
                                }
                                className="px-1 rounded bg-rose-800 hover:bg-rose-700 text-white cursor-pointer"
                                title="Descartar obligació"
                              >
                                ✕
                              </button>
                            )}
                          </span>
                        );
                      })}
                      {player.alterEgoCode === "14001b" &&
                        (isNamedCharacterInPlay(state, "Wanda Maximoff", catalog) ||
                          isNamedCharacterInPlay(state, "Scarlet Witch", catalog)) && (
                          <span
                            className="px-1.5 py-0.5 rounded bg-fuchsia-500/25 border border-fuchsia-400/60 text-[10px] font-black text-fuchsia-200"
                            title="Sinergia Wanda Maximoff en joc: Pietro roba 3 cartes amb la seva habilitat"
                          >
                            ✨ Wanda en joc
                          </span>
                        )}
                      {player.alterEgoCode === "15001b" &&
                        (isNamedCharacterInPlay(state, "Pietro Maximoff", catalog) ||
                          isNamedCharacterInPlay(state, "Quicksilver", catalog)) && (
                          <span
                            className="px-1.5 py-0.5 rounded bg-cyan-500/25 border border-cyan-400/60 text-[10px] font-black text-cyan-200"
                            title="Sinergia Pietro Maximoff en joc"
                          >
                            ✨ Pietro en joc
                          </span>
                        )}
                      {state.epicAreasEnabled && (
                        <select
                          value={player.areaLabel ?? "Àrea A"}
                          onChange={(e) =>
                            onDispatch({
                              type: "SET_PLAYER_AREA",
                              playerId: player.id,
                              areaLabel: e.target.value,
                            })
                          }
                          className="px-2 py-0.5 rounded-lg bg-indigo-950/80 border border-indigo-400/50 text-[10px] font-black text-indigo-200 cursor-pointer"
                          title="Àrea d'escenari (Kang / Mode Èpic)"
                        >
                          {["Àrea A", "Àrea B", "Àrea C", "Àrea D"].map((area) => (
                            <option key={area} value={area}>
                              🔀 {area}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {!player.nemesisTriggered && (
                        <button
                          onClick={() =>
                            onDispatch({ type: "DEPLOY_NEMESIS", playerId: player.id })
                          }
                          className="px-2 py-1 rounded-lg bg-purple-500/15 hover:bg-purple-500/30 border border-purple-500/40 text-[11px] font-bold text-purple-200 cursor-pointer"
                          title="Posar en joc el conjunt d'Arxienemic (Sombras del pasado)"
                        >
                          ⚡ Arxienemic
                        </button>
                      )}
                      <button
                        onClick={() =>
                          onDispatch({
                            type: "DEAL_ENCOUNTER_TO_PLAYER",
                            targetPlayerId: player.id,
                            count: 1,
                          })
                        }
                        className="px-2 py-1 rounded-lg bg-orange-500/15 hover:bg-orange-500/30 border border-orange-500/40 text-[11px] font-bold text-orange-200 cursor-pointer"
                      >
                        +1 Encontre
                      </button>
                      {!isFocused && (
                        <button
                          onClick={() => setActiveControlId(player.id)}
                          className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-sky-300 cursor-pointer"
                        >
                          Seleccionar
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Player Board Content */}
                  <div className="flex flex-wrap gap-4 items-start">
                    {/* Identity + Stats + Deck/Discard */}
                    <div className="flex items-start gap-3">
                      <div className="flex flex-col items-center gap-1.5">
                        <CardVisual
                          card={idCard}
                          size="md"
                          exhausted={player.identityExhausted}
                          status={player.status}
                          onMouseEnter={() => idCard && setHoverCard(idCard)}
                          onClick={() =>
                            editable
                              ? onDispatch({
                                  type: "TOGGLE_EXHAUST_IDENTITY",
                                  playerId: player.id,
                                })
                              : idCard && setModalCard(idCard)
                          }
                        />
                        {editable && (
                          <div className="flex flex-col items-center gap-1.5 w-full">
                            <div className="flex items-center gap-1">
                              <button
                                onClick={(e) =>
                                  onDispatch({
                                    type: "FLIP_IDENTITY",
                                    playerId: player.id,
                                    force: e.shiftKey,
                                  })
                                }
                                className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer ${
                                  player.flippedThisRound
                                    ? "bg-slate-800/80 border-slate-700 text-slate-400"
                                    : "bg-indigo-600/40 hover:bg-indigo-600/60 border-indigo-400/50 text-indigo-100"
                                }`}
                                title={
                                  player.flippedThisRound
                                    ? "Ja has girat aquesta ronda (Shift+clic per forçar si una carta t'obliga)"
                                    : "Girar forma (1 cop per ronda)"
                                }
                              >
                                <RotateCw className="w-3 h-3" />
                                {player.isAlterEgo ? "Heroi" : "Alter-Ego"}
                                {player.flippedThisRound ? " ✓" : ""}
                              </button>
                              <button
                                onClick={() => idCard && setModalCard(idCard)}
                                className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                                title="Inspeccionar"
                              >
                                <Eye className="w-3 h-3" />
                              </button>
                            </div>

                            {/* Multi-form 3+ selector (Ant-Man, Wasp, Angel, Ironheart) */}
                            {hasMultiForm && player.identityForms && (
                              <div className="flex flex-wrap justify-center gap-1 max-w-[140px]">
                                {player.identityForms.map((fCode, fIdx) => {
                                  const fCard = catalog.byCode.get(fCode);
                                  const isCur = (player.currentFormIndex ?? 0) === fIdx;
                                  const shortLabel =
                                    fCard?.type_code === "alter_ego"
                                      ? "AE"
                                      : fCard?.subname ||
                                        fCard?.name.split(" ").slice(-1)[0] ||
                                        `F${fIdx + 1}`;
                                  return (
                                    <button
                                      key={fCode}
                                      onClick={(e) =>
                                        onDispatch({
                                          type: "SET_IDENTITY_FORM",
                                          playerId: player.id,
                                          formIndex: fIdx,
                                          force: e.shiftKey,
                                        })
                                      }
                                      className={`px-1.5 py-0.5 rounded text-[9px] font-black border cursor-pointer transition ${
                                        isCur
                                          ? "bg-sky-500 text-slate-950 border-sky-300"
                                          : "bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300"
                                      }`}
                                      title={`${fCard?.name ?? fCode} (Shift+clic per forçar)`}
                                    >
                                      {shortLabel}
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            {/* 1-Click Basic Hero / Alter-Ego Actions (with automatic passive bonuses!) */}
                            {player.isAlterEgo ? (
                              <button
                                disabled={player.identityExhausted}
                                onClick={() =>
                                  onDispatch({
                                    type: "HERO_BASIC_ACTION",
                                    playerId: player.id,
                                    kind: "recover",
                                  })
                                }
                                className="w-full flex items-center justify-center gap-1 px-2 py-1 rounded-lg bg-emerald-600/30 hover:bg-emerald-600/50 disabled:opacity-35 border border-emerald-500/40 text-[10px] font-bold text-emerald-200 cursor-pointer"
                                title={
                                  eff.bonusRecover > 0
                                    ? `REC ${eff.baseRecover} + ${eff.bonusRecover} de millores`
                                    : "Recuperar PV"
                                }
                              >
                                <Heart className="w-3 h-3" /> Recuperar (+{eff.recover})
                              </button>
                            ) : (
                              <div className="grid grid-cols-3 gap-1 w-full">
                                <button
                                  disabled={player.identityExhausted}
                                  onClick={() => initiateHeroThwart(player, idCard)}
                                  className={`px-1 py-1 rounded disabled:opacity-35 border text-[9px] font-black cursor-pointer ${
                                    eff.bonusThwart > 0
                                      ? "bg-amber-500/40 hover:bg-amber-500/60 border-emerald-400 text-white"
                                      : "bg-amber-500/25 hover:bg-amber-500/45 border-amber-400/40 text-amber-200"
                                  }`}
                                  title={
                                    eff.bonusThwart !== 0
                                      ? `INT ${eff.baseThwart} ${eff.bonusThwart > 0 ? "+" : ""}${eff.bonusThwart} (millores en joc)`
                                      : "Intervenir al Pla Principal o a un Pla Secundari"
                                  }
                                >
                                  INT {eff.thwart}
                                </button>
                                <button
                                  disabled={player.identityExhausted}
                                  onClick={() => initiateHeroAttack(player, idCard)}
                                  className={`px-1 py-1 rounded disabled:opacity-35 border text-[9px] font-black cursor-pointer ${
                                    eff.bonusAttack > 0
                                      ? "bg-red-600/50 hover:bg-red-500/70 border-emerald-400 text-white"
                                      : "bg-red-600/30 hover:bg-red-600/50 border-red-500/40 text-red-200"
                                  }`}
                                  title={
                                    eff.bonusAttack !== 0
                                      ? `ATC ${eff.baseAttack} ${eff.bonusAttack > 0 ? "+" : ""}${eff.bonusAttack} (millores en joc)`
                                      : "Atacar el Vilà o un Sequaç"
                                  }
                                >
                                  ATC {eff.attack}
                                </button>
                                <button
                                  disabled={player.identityExhausted}
                                  onClick={() =>
                                    onDispatch({
                                      type: "HERO_BASIC_ACTION",
                                      playerId: player.id,
                                      kind: "defend",
                                    })
                                  }
                                  className={`px-1 py-1 rounded disabled:opacity-35 border text-[9px] font-black cursor-pointer ${
                                    eff.bonusDefense > 0
                                      ? "bg-emerald-600/45 hover:bg-emerald-500/65 border-emerald-300 text-white"
                                      : "bg-emerald-600/25 hover:bg-emerald-600/45 border-emerald-400/40 text-emerald-200"
                                  }`}
                                  title={
                                    eff.bonusDefense !== 0
                                      ? `DEF ${eff.baseDefense} ${eff.bonusDefense > 0 ? "+" : ""}${eff.bonusDefense} (millores en joc)`
                                      : "Esgotar per defensar"
                                  }
                                >
                                  DEF {eff.defense}
                                </button>
                              </div>
                            )}

                            {/* Identity Resource Ability button (Peter Parker +1 🧠, Venom +1 ✨, Jubilee +1 ✨...) */}
                            {idResAbility && (() => {
                              const iconMap = { energy: "⚡", physical: "✊", mental: "🧠", wild: "✨" } as const;
                              const icon = iconMap[idResAbility.resource].repeat(idResAbility.amount);
                              const used = Boolean(
                                (idResAbility.oncePerRound && player.identityAbilityUsedThisRound) ||
                                  (idResAbility.requiresExhaust && player.identityExhausted) ||
                                  (idResAbility.consumesIdentityCounter && (player.identityCounters ?? 0) <= 0)
                              );
                              return (
                                <button
                                  disabled={used}
                                  onClick={() =>
                                    onDispatch({
                                      type: "USE_RESOURCE_ABILITY",
                                      playerId: player.id,
                                      source: "identity",
                                    })
                                  }
                                  className="w-full px-2 py-1 rounded-lg bg-amber-500/25 hover:bg-amber-500/45 disabled:opacity-40 disabled:cursor-not-allowed border border-amber-400/60 text-[10px] font-black text-amber-200 cursor-pointer"
                                  title={`Habilitat de recurs de ${idCard?.name}: genera ${icon} a la reserva${idResAbility.oncePerRound ? " (1/ronda)" : ""}`}
                                >
                                  {used ? `✓ Recurs usat` : `+${idResAbility.amount} ${icon} Recurs`}
                                </button>
                              );
                            })()}

                            {/* Identity Cost Reduction button (Steve Rogers -1 Aliat, Magik, Shuri...) */}
                            {idCostAbility && (() => {
                              const used = Boolean(
                                (idCostAbility.oncePerRound && player.identityAbilityUsedThisRound) ||
                                  (idCostAbility.requiresExhaust && player.identityExhausted)
                              );
                              const needsPick = Boolean(
                                idCostAbility.canTargetAnyPlayer && players.length > 1
                              );
                              const costLbl = idCostAbility.reducesToZero
                                ? "Cost 0"
                                : `-${idCostAbility.amount} Cost`;
                              return (
                                <button
                                  disabled={used}
                                  onClick={() => {
                                    if (needsPick) {
                                      setPendingPlayerChoice({
                                        kind: "cost",
                                        ownerPlayerId: player.id,
                                        source: "identity",
                                        cardName: idCard?.name ?? player.name,
                                        effectLabel: `${costLbl} (${idCostAbility.hint ?? "següent carta"})`,
                                      });
                                    } else {
                                      onDispatch({
                                        type: "USE_COST_REDUCTION",
                                        playerId: player.id,
                                        source: "identity",
                                      });
                                    }
                                  }}
                                  className="w-full px-2 py-1 rounded-lg bg-sky-500/25 hover:bg-sky-500/45 disabled:opacity-40 disabled:cursor-not-allowed border border-sky-400/60 text-[10px] font-black text-sky-200 cursor-pointer"
                                  title={`Habilitat de ${idCard?.name}: ${costLbl} (${idCostAbility.hint ?? "següent carta"})${needsPick ? " — Tria jugador" : ""}`}
                                >
                                  {used
                                    ? `✓ Descompte usat`
                                    : `🏷️ ${costLbl} (${idCostAbility.hint})${needsPick ? " 👤" : ""}`}
                                </button>
                              );
                            })()}
                            {/* Identity Draw Ability button (Carol Danvers Commander: choose a player to draw 1!) */}
                            {idDrawAbility && (() => {
                              const used = Boolean(
                                (idDrawAbility.oncePerRound && player.identityAbilityUsedThisRound) ||
                                  (idDrawAbility.requiresExhaust && player.identityExhausted)
                              );
                              const needsPick = Boolean(
                                idDrawAbility.canTargetAnyPlayer && players.length > 1
                              );
                              return (
                                <button
                                  disabled={used}
                                  onClick={() => {
                                    if (needsPick) {
                                      setPendingPlayerChoice({
                                        kind: "draw",
                                        ownerPlayerId: player.id,
                                        source: "identity",
                                        cardName: idCard?.name ?? player.name,
                                        effectLabel: `+${idDrawAbility.amount} Carta`,
                                      });
                                    } else {
                                      onDispatch({
                                        type: "USE_DRAW_ABILITY",
                                        playerId: player.id,
                                        source: "identity",
                                      });
                                    }
                                  }}
                                  className="w-full px-2 py-1 rounded-lg bg-indigo-500/25 hover:bg-indigo-500/45 disabled:opacity-40 disabled:cursor-not-allowed border border-indigo-400/60 text-[10px] font-black text-indigo-100 cursor-pointer"
                                  title={`Habilitat de ${idCard?.name}: robar ${idDrawAbility.amount} carta${needsPick ? " (tria jugador)" : ""}`}
                                >
                                  {used
                                    ? "✓ Habilitat usada"
                                    : `🃏 +${idDrawAbility.amount} Carta${needsPick ? " 👤" : ""}`}
                                </button>
                              );
                            })()}

                            {/* GROUP 2 & 3: Active Hero / Alter-Ego Identity Abilities */}
                            {idActiveAbilities.map((ab) => {
                              const disabled = isIdentityActiveAbilityDisabled(
                                player,
                                ab.id,
                                ab.limit,
                                ab.requiresExhaust
                              );
                              const toneCls =
                                ab.tone === "amber"
                                  ? "bg-amber-500/25 hover:bg-amber-500/45 border-amber-400/60 text-amber-100"
                                  : ab.tone === "emerald"
                                  ? "bg-emerald-500/25 hover:bg-emerald-500/45 border-emerald-400/60 text-emerald-100"
                                  : ab.tone === "rose"
                                  ? "bg-rose-500/25 hover:bg-rose-500/45 border-rose-400/60 text-rose-100"
                                  : ab.tone === "purple"
                                  ? "bg-purple-500/25 hover:bg-purple-500/45 border-purple-400/60 text-purple-100"
                                  : "bg-sky-500/25 hover:bg-sky-500/45 border-sky-400/60 text-sky-100";
                              return (
                                <button
                                  key={ab.id}
                                  disabled={disabled}
                                  onClick={() =>
                                    onDispatch({
                                      type: "USE_IDENTITY_ABILITY",
                                      playerId: player.id,
                                      abilityId: ab.id,
                                    })
                                  }
                                  className={`w-full px-2 py-1 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed border text-[10px] font-black cursor-pointer ${toneCls}`}
                                  title={ab.tooltip}
                                >
                                  {disabled && ab.limit !== "none" ? `✓ ${ab.label}` : ab.label}
                                </button>
                              );
                            })}

                            {/* Magik Hero (45030a): Faceup top deck preview + 1/phase play with -1 cost */}
                            {!player.isAlterEgo && activeIdentityCode === "45030a" && player.deck.length > 0 && (() => {
                              const topInfo = catalog.byCode.get(player.deck[0].code);
                              const usedTop = Boolean(player.identityPhaseFlags?.magik_top_play);
                              return (
                                <div className="w-full rounded-lg border border-fuchsia-400/60 bg-fuchsia-950/60 p-1.5 text-[10px] space-y-1">
                                  <div className="flex items-center justify-between gap-1 text-fuchsia-200 font-bold">
                                    <span className="truncate">🔮 Top: {topInfo?.name ?? player.deck[0].code}</span>
                                    {topInfo && (
                                      <button
                                        type="button"
                                        onClick={() => setModalCard(topInfo)}
                                        className="px-1 rounded bg-slate-900 text-sky-300 cursor-pointer"
                                        title="Veure carta superior"
                                      >
                                        👁️
                                      </button>
                                    )}
                                  </div>
                                  <button
                                    disabled={usedTop}
                                    onClick={() =>
                                      onDispatch({ type: "PLAY_TOP_DECK_CARD", playerId: player.id })
                                    }
                                    className="w-full px-1.5 py-0.5 rounded bg-fuchsia-500/30 hover:bg-fuchsia-500/50 disabled:opacity-40 text-fuchsia-100 font-black cursor-pointer"
                                  >
                                    {usedTop ? "✓ Top usat aquesta fase" : "✨ Preparar Top (-1 cost)"}
                                  </button>
                                </div>
                              );
                            })()}

                            {/* Falcon Hero (53001a): Faceup top encounter deck card during player phase */}
                            {!player.isAlterEgo &&
                              activeIdentityCode === "53001a" &&
                              state.phase === "player" &&
                              state.villain &&
                              state.villain.encounterDeck.length > 0 && (() => {
                                const topEnc = catalog.byCode.get(state.villain.encounterDeck[0].code);
                                return (
                                  <div className="w-full rounded-lg border border-amber-400/60 bg-amber-950/50 p-1.5 text-[10px] flex items-center justify-between gap-1 text-amber-200 font-bold">
                                    <span className="truncate">🦅 Top Encontre: {topEnc?.name ?? "Carta"}</span>
                                    {topEnc && (
                                      <button
                                        type="button"
                                        onClick={() => setModalCard(topEnc)}
                                        className="px-1 rounded bg-slate-900 text-sky-300 cursor-pointer"
                                        title="Veure carta superior d'encontres"
                                      >
                                        👁️
                                      </button>
                                    )}
                                  </div>
                                );
                              })()}
                          </div>
                        )}
                      </div>

                      {/* Identity HP, Status, Deck & Discard */}
                      <div className="space-y-2 w-[170px]">
                        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-2 space-y-1.5">
                          <div className="flex items-center justify-between text-xs font-black">
                            <span className="text-emerald-400 flex items-center gap-1">
                              <Shield className="w-3.5 h-3.5" /> VIDA
                            </span>
                            <span className="text-base text-white">
                              {player.hp}{" "}
                              <span className="text-[11px] text-slate-400">/ {player.maxHp}</span>
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-emerald-500 to-teal-300 transition-all"
                              style={{ width: `${hpPct}%` }}
                            />
                          </div>
                          <div className="grid grid-cols-4 gap-1">
                            {[-3, -1, 1, 3].map((d) => (
                              <button
                                key={d}
                                onClick={() =>
                                  onDispatch({
                                    type: "ADJUST_PLAYER_HP",
                                    playerId: player.id,
                                    delta: d,
                                  })
                                }
                                className={`py-0.5 rounded text-[11px] font-black cursor-pointer ${
                                  d < 0
                                    ? "bg-red-600/20 hover:bg-red-600/40 text-red-200"
                                    : "bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-200"
                                }`}
                              >
                                {d > 0 ? `+${d}` : d}
                              </button>
                            ))}
                          </div>
                        </div>

                        {(() => {
                          const hKw = getHeroKeywords(player, catalog);
                          return renderStatusToggles(
                            player.status,
                            (s) =>
                              onDispatch({
                                type: "TOGGLE_PLAYER_STATUS",
                                playerId: player.id,
                                status: s,
                              }),
                            false,
                            { isStalwart: hKw.stalwart, isSteady: hKw.steady }
                          );
                        })()}

                        {/* Stats summary (with live passive upgrade bonuses!) */}
                        <div className="flex flex-wrap gap-1 text-[10px] font-bold text-slate-300">
                          {!player.isAlterEgo && (
                            <>
                              <span
                                className={`px-1.5 py-0.5 rounded ${
                                  eff.bonusThwart > 0
                                    ? "bg-emerald-500/20 border border-emerald-400/50 text-emerald-200"
                                    : "bg-slate-800"
                                }`}
                              >
                                INT {eff.thwart}
                                {eff.bonusThwart !== 0
                                  ? ` (${eff.bonusThwart > 0 ? "+" : ""}${eff.bonusThwart})`
                                  : ""}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded ${
                                  eff.bonusAttack > 0
                                    ? "bg-emerald-500/20 border border-emerald-400/50 text-emerald-200"
                                    : "bg-slate-800"
                                }`}
                              >
                                ATC {eff.attack}
                                {eff.bonusAttack !== 0
                                  ? ` (${eff.bonusAttack > 0 ? "+" : ""}${eff.bonusAttack})`
                                  : ""}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded ${
                                  eff.bonusDefense > 0
                                    ? "bg-emerald-500/20 border border-emerald-400/50 text-emerald-200"
                                    : "bg-slate-800"
                                }`}
                              >
                                DEF {eff.defense}
                                {eff.bonusDefense !== 0
                                  ? ` (${eff.bonusDefense > 0 ? "+" : ""}${eff.bonusDefense})`
                                  : ""}
                              </span>
                            </>
                          )}
                          {player.isAlterEgo && (
                            <span
                              className={`px-1.5 py-0.5 rounded ${
                                eff.bonusRecover > 0
                                  ? "bg-emerald-500/20 border border-emerald-400/50 text-emerald-200"
                                  : "bg-slate-800"
                              }`}
                            >
                              REC {eff.recover}
                              {eff.bonusRecover > 0 ? ` (+${eff.bonusRecover})` : ""}
                            </span>
                          )}
                          {otherIdCard && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-950 text-slate-500">
                              Altra cara: {otherIdCard.name}
                            </span>
                          )}
                        </div>

                        {/* Deck & Discard compact controls */}
                        <div className="grid grid-cols-2 gap-1.5 pt-1">
                          <button
                            onClick={() =>
                              onDispatch({ type: "DRAW_CARD", playerId: player.id, count: 1 })
                            }
                            className="px-2 py-1.5 rounded-lg bg-sky-600/30 hover:bg-sky-600/50 border border-sky-500/40 text-[10px] font-bold text-sky-100 cursor-pointer"
                          >
                            Robar ({player.deck.length})
                          </button>
                          <button
                            onClick={() =>
                              onDispatch({ type: "DRAW_TO_HAND_SIZE", playerId: player.id })
                            }
                            className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-bold text-slate-200 cursor-pointer"
                          >
                            Omplir Mà
                          </button>
                          <button
                            onClick={() =>
                              setPileModal({
                                title: `Maço de ${player.name} (${player.deck.length})`,
                                zone: "deck",
                                playerId: player.id,
                                cards: player.deck,
                              })
                            }
                            className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[10px] text-slate-300 cursor-pointer flex items-center justify-center gap-1"
                          >
                            <Layers className="w-3 h-3" /> Cercar
                          </button>
                          <button
                            onDragOver={(e) => {
                              if (
                                (draggingCard?.from === "hand" ||
                                  draggingCard?.from === "playArea") &&
                                draggingCard.playerId === player.id
                              ) {
                                e.preventDefault();
                                setDropHover(`discard_${player.id}`);
                              }
                            }}
                            onDragLeave={() => setDropHover(null)}
                            onDrop={(e) => {
                              e.preventDefault();
                              setDropHover(null);
                              if (!draggingCard || draggingCard.playerId !== player.id) return;
                              if (draggingCard.from === "hand") {
                                onDispatch({
                                  type: "PLAY_CARD_FROM_HAND",
                                  playerId: player.id,
                                  cardUid: draggingCard.cardUid,
                                  mode: "discard",
                                });
                              } else if (draggingCard.from === "playArea") {
                                onDispatch({
                                  type: "MOVE_CARD",
                                  fromZone: "playArea",
                                  toZone: "discard",
                                  playerId: player.id,
                                  cardUid: draggingCard.cardUid,
                                });
                              }
                              setDraggingCard(null);
                            }}
                            onClick={() =>
                              setPileModal({
                                title: `Descart de ${player.name} (${player.discard.length})`,
                                zone: "discard",
                                playerId: player.id,
                                cards: player.discard,
                              })
                            }
                            className={`px-2 py-1 rounded-lg border text-[10px] cursor-pointer transition ${
                              dropHover === `discard_${player.id}`
                                ? "bg-red-600/40 border-red-400 text-white ring-2 ring-red-400"
                                : "bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-300"
                            }`}
                          >
                            Descart ({player.discard.length})
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Special Secondary Hero Deck (Doctor Strange Invocation / Storm Weather) */}
                    {player.specialDeck && (
                      <div className="bg-indigo-950/35 border border-indigo-400/40 rounded-xl p-2.5 space-y-2 max-w-[200px]">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-black uppercase tracking-wider text-indigo-200 flex items-center gap-1">
                            <Wand2 className="w-3 h-3 text-amber-300" />
                            {player.specialDeck.title}
                          </span>
                          {player.specialDeck.mode === "deck" && (
                            <span className="text-[9px] font-bold text-slate-400">
                              {player.specialDeck.cards.length} rest.
                            </span>
                          )}
                        </div>
                        {player.specialDeck.activeCard && (() => {
                          const spCard = catalog.byCode.get(
                            player.specialDeck!.activeCard!.code
                          );
                          return (
                            <div className="flex flex-col items-center gap-1.5">
                              <CardVisual
                                card={spCard}
                                size="xs"
                                onMouseEnter={() => spCard && setHoverCard(spCard)}
                                onClick={() => spCard && setModalCard(spCard)}
                              />
                              {editable && player.specialDeck!.mode === "deck" && (
                                <button
                                  onClick={() =>
                                    onDispatch({
                                      type: "CAST_SPECIAL_DECK_CARD",
                                      playerId: player.id,
                                    })
                                  }
                                  className="w-full px-2 py-1 rounded-lg bg-amber-500/25 hover:bg-amber-500/45 border border-amber-400/60 text-[10px] font-black text-amber-200 cursor-pointer"
                                >
                                  ✨ Llançar Invocació
                                </button>
                              )}
                              {editable && player.specialDeck!.mode === "weather" && (
                                <div className="flex flex-wrap justify-center gap-1">
                                  {player.specialDeck!.cards.map((wc) => {
                                    const wInfo = catalog.byCode.get(wc.code);
                                    return (
                                      <button
                                        key={wc.uid}
                                        onClick={() =>
                                          onDispatch({
                                            type: "SELECT_SPECIAL_CARD",
                                            playerId: player.id,
                                            cardUid: wc.uid,
                                          })
                                        }
                                        className="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-indigo-600/50 border border-slate-700 text-[9px] font-bold text-indigo-200 cursor-pointer"
                                        title={`Canviar clima a ${wInfo?.name ?? wc.code}`}
                                      >
                                        {wInfo?.name ?? wc.code}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    )}

                    {/* Engaged Minions & Dealt Encounters */}
                    {(player.dealtEncounter.length > 0 || player.engagedMinions.length > 0) && (
                      <div className="bg-orange-950/25 border border-orange-500/30 rounded-xl p-2.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-black uppercase tracking-wider text-orange-300">
                            Enfrontats / Encontres ({player.engagedMinions.length + player.dealtEncounter.length})
                          </span>
                          {player.engagedMinions.length > 0 && (
                            <button
                              onClick={() =>
                                onDispatch({
                                  type: "ACTIVATE_ALL_MINIONS",
                                  ownerPlayerId: player.id,
                                })
                              }
                              className="px-2 py-0.5 rounded bg-orange-600/35 hover:bg-orange-600/60 border border-orange-400/50 text-[9px] font-black text-orange-100 cursor-pointer"
                              title="Activa tots els sequaços (ataquen en Heroi o conspiren en Alter-Ego)"
                            >
                              Activar tots
                            </button>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2.5">
                          {/* Dealt Facedown Encounters */}
                          {player.dealtEncounter.map((ec) => (
                            <div key={ec.uid} className="flex flex-col items-center gap-1">
                              <CardVisual
                                faceDown
                                backStyle="encounter"
                                size="xs"
                                onClick={() =>
                                  onDispatch({
                                    type: "REVEAL_ENCOUNTER_CARD",
                                    playerId: player.id,
                                    cardUid: ec.uid,
                                  })
                                }
                              />
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() =>
                                    onDispatch({
                                      type: "REVEAL_ENCOUNTER_CARD",
                                      playerId: player.id,
                                      cardUid: ec.uid,
                                    })
                                  }
                                  className="px-2 py-0.5 rounded bg-orange-600 hover:bg-orange-500 text-[10px] font-bold text-white cursor-pointer"
                                >
                                  Revelar
                                </button>
                                <button
                                  onClick={() =>
                                    onDispatch({
                                      type: "MOVE_CARD",
                                      fromZone: "dealtEncounter",
                                      toZone: "encounterDeck",
                                      playerId: player.id,
                                      cardUid: ec.uid,
                                      faceDown: true,
                                    })
                                  }
                                  className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-300 cursor-pointer"
                                  title="Tornar aquesta carta d'encontre al cim de la baralla d'encontres"
                                >
                                  ↩ Maço
                                </button>
                              </div>
                            </div>
                          ))}

                          {/* Engaged Minions */}
                          {player.engagedMinions.map((m) => {
                            const info = catalog.byCode.get(m.code);
                            const mLabel = minionLabels.get(m.uid);
                            const maxHp = info?.health ?? 3;
                            const remHp = Math.max(0, maxHp - m.damage);
                            const isGuard = hasGuardKeyword(info);
                            const isPatrol = hasPatrolKeyword(info);
                            const mRet = getRetaliateValue(info);
                            const isVillainous = hasVillainousKeyword(info);
                            const canClickThisMinion =
                              isPickingAttackTarget &&
                              attackableMinionsInPick.some((e) => e.minion.uid === m.uid);
                            const isHighlightedHover = hoveredTargetKey === m.uid;
                            return (
                              <div key={m.uid} className="flex flex-col items-center gap-1">
                                <div className="relative">
                                  <CardVisual
                                    card={info}
                                    size="xs"
                                    exhausted={m.exhausted}
                                    damage={m.damage}
                                    status={m.status}
                                    className={
                                      isHighlightedHover
                                        ? "ring-4 ring-[#ffde00] shadow-[#ffde00]/70 scale-[1.10]"
                                        : canClickThisMinion
                                        ? "ring-4 ring-red-500 shadow-red-500/50 scale-[1.05]"
                                        : ""
                                    }
                                    onMouseEnter={() => info && setHoverCard(info)}
                                    onClick={() => {
                                      if (canClickThisMinion) {
                                        confirmAttackTarget({
                                          kind: "minion",
                                          ownerPlayerId: player.id,
                                          cardUid: m.uid,
                                        });
                                      } else {
                                        onDispatch({
                                          type: "TOGGLE_EXHAUST_CARD",
                                          zone: "engagedMinions",
                                          playerId: player.id,
                                          cardUid: m.uid,
                                        });
                                      }
                                    }}
                                  />
                                  {mLabel?.tag && (
                                    <span
                                      className="absolute -top-2 -left-2 z-10 px-1.5 py-0.5 rounded-md bg-[#ffde00] border-2 border-black text-black text-[11px] font-black shadow-[2px_2px_0_#000] pointer-events-none"
                                      title={`Identificador únic: ${mLabel.fullName}`}
                                    >
                                      {mLabel.tag}
                                    </span>
                                  )}
                                </div>
                                {(isGuard || isPatrol || mRet > 0 || isVillainous) && (
                                  <div className="flex flex-wrap justify-center gap-0.5 max-w-[90px]">
                                    {isGuard && (
                                      <span className="px-1 py-0.5 rounded bg-orange-500/25 border border-orange-400/60 text-[8px] font-black text-orange-200" title="Guàrdia: bloqueja atacar el Vilà">
                                        🛡️ GUÀRDIA
                                      </span>
                                    )}
                                    {isPatrol && (
                                      <span className="px-1 py-0.5 rounded bg-amber-500/25 border border-amber-400/60 text-[8px] font-black text-amber-200" title="Patrulla: bloqueja intervenir al Pla Principal">
                                        🚓 PATRULLA
                                      </span>
                                    )}
                                    {mRet > 0 && (
                                      <span className="px-1 py-0.5 rounded bg-rose-500/25 border border-rose-400/60 text-[8px] font-black text-rose-200" title={`Represàlia ${mRet}`}>
                                        💥 REP {mRet}
                                      </span>
                                    )}
                                    {isVillainous && (
                                      <span className="px-1 py-0.5 rounded bg-purple-500/25 border border-purple-400/60 text-[8px] font-black text-purple-200" title="Infame: rep 1 carta d'Impuls en activar-se">
                                        ★ INFAME
                                      </span>
                                    )}
                                  </div>
                                )}
                                <div className="text-[10px] font-bold text-rose-300">
                                  PV: {remHp}/{maxHp}
                                </div>
                                {allAttachedPlayerUpgrades
                                  .filter(
                                    (u) =>
                                      u.card.attachedToKind === "minion" &&
                                      u.card.attachedToUid === m.uid
                                  )
                                  .map((u) => (
                                    <button
                                      key={u.card.uid}
                                      onClick={() => u.info && setModalCard(u.info)}
                                      className="px-1.5 py-0.5 rounded bg-purple-600/30 hover:bg-purple-500/45 border border-purple-400/60 text-[8px] font-black text-purple-100 cursor-pointer"
                                      title={`Millora de ${u.owner.name} vinculada a aquest sequaç`}
                                    >
                                      📎 {u.info?.name ?? u.card.code}
                                    </button>
                                  ))}
                                <div className="flex items-center gap-1">
                                  <button
                                    onClick={() =>
                                      onDispatch({
                                        type: "ACTIVATE_MINION",
                                        ownerPlayerId: player.id,
                                        cardUid: m.uid,
                                      })
                                    }
                                    className="px-1.5 py-0.5 rounded bg-orange-600/35 hover:bg-orange-600/60 text-[10px] font-bold text-orange-100 cursor-pointer"
                                    title="Activar sequaç (ataca en Heroi o conspira en Alter-Ego)"
                                  >
                                    Act
                                  </button>
                                  <button
                                    onClick={() =>
                                      onDispatch({
                                        type: "ADJUST_CARD_STAT",
                                        zone: "engagedMinions",
                                        playerId: player.id,
                                        cardUid: m.uid,
                                        stat: "damage",
                                        delta: 1,
                                      })
                                    }
                                    className="px-1.5 py-0.5 rounded bg-red-600/35 hover:bg-red-600/60 text-[10px] font-bold text-white cursor-pointer"
                                    title="Fer 1 dany"
                                  >
                                    +D
                                  </button>
                                  <button
                                    onClick={() =>
                                      onDispatch({
                                        type: "MOVE_CARD",
                                        fromZone: "engagedMinions",
                                        toZone: "encounterDiscard",
                                        playerId: player.id,
                                        cardUid: m.uid,
                                      })
                                    }
                                    className="p-1 rounded bg-slate-800 hover:bg-emerald-700 text-emerald-300 cursor-pointer"
                                    title="Derrotar sequaç"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Play Area (Allies, Supports, Upgrades) — Dropzone for Drag & Drop */}
                    <div
                      className={`flex-1 min-w-[220px] rounded-xl transition ${
                        dropHover === `play_${player.id}`
                          ? "ring-2 ring-emerald-400 bg-emerald-950/20 p-2 -m-2"
                          : ""
                      }`}
                      onDragOver={(e) => {
                        if (draggingCard?.from === "hand" && draggingCard.playerId === player.id) {
                          e.preventDefault();
                          setDropHover(`play_${player.id}`);
                        }
                      }}
                      onDragLeave={() => setDropHover(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDropHover(null);
                        if (draggingCard?.from === "hand" && draggingCard.playerId === player.id) {
                          const info = catalog.byCode.get(draggingCard.code);
                          const cost = Math.max(
                            0,
                            (info?.cost ?? 0) - (player.nextCardCostDiscount ?? 0)
                          );
                          const poolSum = poolTotal(player.resourcePool);
                          if (info && info.type_code !== "resource") {
                            if (cost === 0 || poolSum >= cost) {
                              onDispatch({
                                type: "PAY_AND_PLAY_CARD",
                                playerId: player.id,
                                cardUid: draggingCard.cardUid,
                                paymentCardUids: [],
                              });
                            } else {
                              setHandCollapsed(false);
                              setPendingPlay({
                                playerId: player.id,
                                cardUid: draggingCard.cardUid,
                                paymentUids: [],
                                bonusResources: 0,
                                costDiscount: 0,
                              });
                            }
                          }
                        }
                        setDraggingCard(null);
                      }}
                    >
                      {(() => {
                        const allyCount = player.playArea.filter(
                          (c) => catalog.byCode.get(c.code)?.type_code === "ally"
                        ).length;
                        const restrictedCount = player.playArea.filter((c) =>
                          hasRestrictedKeyword(catalog.byCode.get(c.code))
                        ).length;
                        return (
                          <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Zona de Joc — Aliats, Suports i Millores ({player.playArea.length})
                            </span>
                            <div className="flex items-center gap-1.5">
                              {restrictedCount > 0 && (
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    restrictedCount > 2
                                      ? "bg-red-600/30 border border-red-500/60 text-red-200"
                                      : "bg-amber-500/15 border border-amber-400/40 text-amber-200"
                                  }`}
                                  title="Màxim 2 cartes Restringides en joc per jugador"
                                >
                                  🔒 Restringides: {restrictedCount}/2
                                </span>
                              )}
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  allyCount > eff.allyLimit
                                    ? "bg-red-600/30 border border-red-500/60 text-red-200"
                                    : "bg-slate-800 text-slate-300"
                                }`}
                              >
                                Aliats: {allyCount}/{eff.allyLimit}
                              </span>
                            </div>
                          </div>
                        );
                      })()}
                      {player.playArea.length === 0 ? (
                        <div className="h-[110px] rounded-xl border border-dashed border-slate-800 flex items-center justify-center text-xs text-slate-500 px-4 text-center">
                          Juga cartes des de la teva mà per posar aliats, suports i millores aquí.
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-3">
                          {player.playArea.map((pc) => {
                            const info = catalog.byCode.get(pc.code);
                            const isAlly = info?.type_code === "ally";
                            const cMods = getCardStatModifiers(info);
                            const cRes = getCardResourceAbility(info);
                            const cCost = getCardCostReductionAbility(info);
                            const cDraw = getCardDrawAbility(info);
                            const cHeal = getCardHealAbility(info);
                            const cAoe = getPlayerAoeDamageInfo(info);
                            const cReady = getCardReadyHeroAbility(info);
                            const cUpgradeActions = getUpgradeActiveActions(info);
                            const cAllyActions = getAllyActiveActions(info);
                            const cSupportActions = getSupportActiveActions(info);
                            const allyAttBonus = isAlly ? getAttachedAllyBonuses(state, pc.uid, catalog) : null;
                            const attachTargetKind = getUpgradeAttachmentTargetKind(info);
                            const modBadges: string[] = [];
                            if (cMods.thwart) modBadges.push(`${cMods.thwart > 0 ? "+" : ""}${cMods.thwart} INT`);
                            if (cMods.attack) modBadges.push(`${cMods.attack > 0 ? "+" : ""}${cMods.attack} ATC`);
                            if (cMods.defense) modBadges.push(`${cMods.defense > 0 ? "+" : ""}${cMods.defense} DEF`);
                            if (cMods.recover) modBadges.push(`${cMods.recover > 0 ? "+" : ""}${cMods.recover} REC`);
                            if (cMods.maxHp) modBadges.push(`+${cMods.maxHp} PV`);
                            if (cMods.handSize) modBadges.push(`+${cMods.handSize} Mà`);
                            if (cMods.allyAttack) modBadges.push(`+${cMods.allyAttack} ATC Aliats`);
                            if (cMods.allyThwart) modBadges.push(`+${cMods.allyThwart} INT Aliats`);
                            if (cMods.allyMaxHp) modBadges.push(`+${cMods.allyMaxHp} PV Aliats`);
                            if (cMods.allyLimit) modBadges.push(`+${cMods.allyLimit} Aliats`);
                            return (
                              <div
                                key={pc.uid}
                                draggable={editable}
                                onDragStart={() =>
                                  setDraggingCard({
                                    from: "playArea",
                                    playerId: player.id,
                                    cardUid: pc.uid,
                                    code: pc.code,
                                  })
                                }
                                onDragEnd={() => {
                                  setDraggingCard(null);
                                  setDropHover(null);
                                }}
                                className="flex flex-col items-center gap-1"
                              >
                                <CardVisual
                                  card={info}
                                  size="sm"
                                  exhausted={pc.exhausted}
                                  damage={pc.damage}
                                  counters={pc.counters}
                                  status={pc.status}
                                  onMouseEnter={() => info && setHoverCard(info)}
                                  onClick={() =>
                                    onDispatch({
                                      type: "TOGGLE_EXHAUST_CARD",
                                      zone: "playArea",
                                      playerId: player.id,
                                      cardUid: pc.uid,
                                    })
                                  }
                                />
                                {isAlly && (
                                  <div className="flex items-center gap-1">
                                    <button
                                      disabled={pc.exhausted}
                                      onClick={() => initiateAllyThwart(player, pc, info)}
                                      className="px-1.5 py-0.5 rounded bg-amber-500/25 hover:bg-amber-500/45 disabled:opacity-35 text-[9px] font-black text-amber-200 cursor-pointer"
                                      title="Intervenir al Pla Principal o Pla Secundari (aplica dany derivat)"
                                    >
                                      INT {Math.max(0, (info?.thwart ?? 1) + eff.allyThwartBonus + (allyAttBonus?.thwart ?? 0))}
                                    </button>
                                    <button
                                      disabled={pc.exhausted}
                                      onClick={() => initiateAllyAttack(player, pc, info)}
                                      className="px-1.5 py-0.5 rounded bg-red-600/30 hover:bg-red-600/50 disabled:opacity-35 text-[9px] font-black text-red-200 cursor-pointer"
                                      title="Atacar el Vilà o un Sequaç (aplica dany derivat)"
                                    >
                                      ATC {Math.max(0, (info?.attack ?? 1) + eff.allyAttackBonus + (allyAttBonus?.attack ?? 0))}
                                    </button>
                                  </div>
                                )}

                                {/* Automatic Passive Stat Badges (e.g. Armored Vest +1 DEF, Combat Training +1 ATC) */}
                                {modBadges.length > 0 && (
                                  <div className="flex flex-wrap justify-center gap-0.5 max-w-[104px]">
                                    {modBadges.map((b) => (
                                      <span
                                        key={b}
                                        className="px-1 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-[8px] font-black text-emerald-200"
                                        title="Bonificació passiva aplicada automàticament"
                                      >
                                        {b}
                                      </span>
                                    ))}
                                  </div>
                                )}

                                {/* E7: Upgrade Attachment Badge & Attach Selector (Spider-Tracer, Webbed Up, Followed, Under Surveillance...) */}
                                {attachTargetKind && (
                                  <div className="flex flex-wrap justify-center gap-1 max-w-[125px]">
                                    {pc.attachedToKind ? (
                                      <span
                                        className="px-1.5 py-0.5 rounded bg-purple-600/30 border border-purple-400/60 text-[8px] font-black text-purple-100"
                                        title="Millora vinculada automàticament"
                                      >
                                        📎{" "}
                                        {pc.attachedToKind === "villain"
                                          ? "Vilà"
                                          : pc.attachedToKind === "mainScheme"
                                          ? "Pla Principal"
                                          : pc.attachedToKind === "sideScheme"
                                          ? catalog.byCode.get(
                                              villain.sideSchemes.find(
                                                (s) => s.uid === pc.attachedToUid
                                              )?.code ?? ""
                                            )?.name ?? "Pla sec."
                                          : pc.attachedToKind === "ally"
                                          ? catalog.byCode.get(
                                              players
                                                .flatMap((pl) => pl.playArea)
                                                .find((a) => a.uid === pc.attachedToUid)?.code ?? ""
                                            )?.name ?? "Aliat"
                                          : catalog.byCode.get(
                                              allMinionsInPlay.find(
                                                (m) => m.minion.uid === pc.attachedToUid
                                              )?.minion.code ?? ""
                                            )?.name ?? "Sequaç"}
                                      </span>
                                    ) : editable ? (
                                      <>
                                        {attachTargetKind === "mainScheme" && (
                                          <button
                                            onClick={() =>
                                              onDispatch({
                                                type: "ATTACH_PLAY_CARD",
                                                playerId: player.id,
                                                cardUid: pc.uid,
                                                targetKind: "mainScheme",
                                              })
                                            }
                                            className="px-1.5 py-0.5 rounded bg-purple-600/40 hover:bg-purple-500/65 border border-purple-300/60 text-[8px] font-black text-purple-100 cursor-pointer"
                                          >
                                            📎 Vincular al Pla
                                          </button>
                                        )}
                                        {attachTargetKind === "enemy" && (
                                          <button
                                            onClick={() =>
                                              onDispatch({
                                                type: "ATTACH_PLAY_CARD",
                                                playerId: player.id,
                                                cardUid: pc.uid,
                                                targetKind: "villain",
                                              })
                                            }
                                            className="px-1.5 py-0.5 rounded bg-purple-600/40 hover:bg-purple-500/65 border border-purple-300/60 text-[8px] font-black text-purple-100 cursor-pointer"
                                          >
                                            📎 Vilà
                                          </button>
                                        )}
                                        {(attachTargetKind === "minion" ||
                                          attachTargetKind === "enemy") &&
                                          allMinionsInPlay.map(({ minion, info: mInfo, labelInfo }) => (
                                            <button
                                              key={minion.uid}
                                              onClick={() =>
                                                onDispatch({
                                                  type: "ATTACH_PLAY_CARD",
                                                  playerId: player.id,
                                                  cardUid: pc.uid,
                                                  targetKind: "minion",
                                                  targetUid: minion.uid,
                                                })
                                              }
                                              className="px-1.5 py-0.5 rounded bg-orange-600/40 hover:bg-orange-500/65 border border-orange-300/60 text-[8px] font-black text-orange-100 cursor-pointer truncate max-w-[115px]"
                                              title={`Vincular a ${labelInfo?.fullName ?? mInfo?.name ?? minion.code}`}
                                            >
                                              📎 {labelInfo?.fullName ?? mInfo?.name ?? "Sequaç"}
                                            </button>
                                          ))}
                                        {attachTargetKind === "sideScheme" &&
                                          villain.sideSchemes.map((ss) => {
                                            const ssInfo = catalog.byCode.get(ss.code);
                                            return (
                                              <button
                                                key={ss.uid}
                                                onClick={() =>
                                                  onDispatch({
                                                    type: "ATTACH_PLAY_CARD",
                                                    playerId: player.id,
                                                    cardUid: pc.uid,
                                                    targetKind: "sideScheme",
                                                    targetUid: ss.uid,
                                                  })
                                                }
                                                className="px-1.5 py-0.5 rounded bg-amber-600/40 hover:bg-amber-500/65 border border-amber-300/60 text-[8px] font-black text-amber-100 cursor-pointer truncate max-w-[115px]"
                                                title={`Vincular a ${ssInfo?.name ?? ss.code}`}
                                              >
                                                📎 {ssInfo?.name ?? "Pla sec."}
                                              </button>
                                            );
                                          })}
                                        {attachTargetKind === "ally" &&
                                          players
                                            .flatMap((pl) =>
                                              pl.playArea.filter(
                                                (a) => catalog.byCode.get(a.code)?.type_code === "ally"
                                              )
                                            )
                                            .map((al) => {
                                              const alInfo = catalog.byCode.get(al.code);
                                              return (
                                                <button
                                                  key={al.uid}
                                                  onClick={() =>
                                                    onDispatch({
                                                      type: "ATTACH_PLAY_CARD",
                                                      playerId: player.id,
                                                      cardUid: pc.uid,
                                                      targetKind: "ally",
                                                      targetUid: al.uid,
                                                    })
                                                  }
                                                  className="px-1.5 py-0.5 rounded bg-emerald-600/40 hover:bg-emerald-500/65 border border-emerald-300/60 text-[8px] font-black text-emerald-100 cursor-pointer truncate max-w-[115px]"
                                                  title={`Vincular a l'aliat ${alInfo?.name ?? al.code}`}
                                                >
                                                  📎 {alInfo?.name ?? "Aliat"}
                                                </button>
                                              );
                                            })}
                                      </>
                                    ) : null}
                                  </div>
                                )}

                                {/* Automatic 1-Click Resource / Cost / Draw / Heal / AoE / Ready / Upgrade Action Buttons */}
                                {editable && (cRes || cCost || cDraw || cHeal || cAoe || cReady || cUpgradeActions.length > 0) && (
                                  <div className="flex items-center justify-center gap-1 flex-wrap max-w-[124px]">
                                    {cUpgradeActions.map((ua) => {
                                      const disabled = isUpgradeActionDisabled(player, pc, ua);
                                      const cls =
                                        ua.tone === "rose"
                                          ? "bg-rose-500/30 hover:bg-rose-500/50 border-rose-400/70 text-rose-100"
                                          : ua.tone === "amber"
                                          ? "bg-amber-500/30 hover:bg-amber-500/50 border-amber-400/70 text-amber-100"
                                          : ua.tone === "purple"
                                          ? "bg-purple-500/30 hover:bg-purple-500/50 border-purple-400/70 text-purple-100"
                                          : ua.tone === "emerald"
                                          ? "bg-emerald-500/30 hover:bg-emerald-500/50 border-emerald-400/70 text-emerald-100"
                                          : "bg-sky-500/30 hover:bg-sky-500/50 border-sky-400/70 text-sky-100";
                                      return (
                                        <button
                                          key={ua.id}
                                          disabled={disabled}
                                          onClick={() =>
                                            onDispatch({
                                              type: "USE_UPGRADE_ACTION",
                                              playerId: player.id,
                                              cardUid: pc.uid,
                                              actionId: ua.id,
                                            })
                                          }
                                          title={ua.tooltip}
                                          className={`px-1.5 py-0.5 rounded disabled:opacity-35 disabled:cursor-not-allowed border text-[8.5px] font-black cursor-pointer ${cls}`}
                                        >
                                          {ua.label}
                                        </button>
                                      );
                                    })}
                                    {cAllyActions.map((aa) => {
                                      const wrongForm =
                                        (aa.formOnly === "hero" && player.isAlterEgo) ||
                                        (aa.formOnly === "alter_ego" && !player.isAlterEgo);
                                      const disabled = Boolean(
                                        (aa.requiresExhaust && pc.exhausted) ||
                                          (aa.consumesCounter && pc.counters <= 0) ||
                                          wrongForm
                                      );
                                      const cls =
                                        aa.tone === "rose"
                                          ? "bg-rose-500/30 hover:bg-rose-500/50 border-rose-400/70 text-rose-100"
                                          : aa.tone === "amber"
                                          ? "bg-amber-500/30 hover:bg-amber-500/50 border-amber-400/70 text-amber-100"
                                          : aa.tone === "purple"
                                          ? "bg-purple-500/30 hover:bg-purple-500/50 border-purple-400/70 text-purple-100"
                                          : aa.tone === "emerald"
                                          ? "bg-emerald-500/30 hover:bg-emerald-500/50 border-emerald-400/70 text-emerald-100"
                                          : "bg-sky-500/30 hover:bg-sky-500/50 border-sky-400/70 text-sky-100";
                                      return (
                                        <button
                                          key={aa.id}
                                          disabled={disabled}
                                          onClick={() =>
                                            onDispatch({
                                              type: "USE_ALLY_ACTIVE_ACTION",
                                              playerId: player.id,
                                              cardUid: pc.uid,
                                              actionId: aa.id,
                                            })
                                          }
                                          title={aa.tooltip}
                                          className={`px-1.5 py-0.5 rounded disabled:opacity-35 disabled:cursor-not-allowed border text-[8.5px] font-black cursor-pointer ${cls}`}
                                        >
                                          {aa.label}
                                        </button>
                                      );
                                    })}
                                    {cSupportActions.map((sa) => {
                                      const wrongForm =
                                        (sa.formOnly === "hero" && player.isAlterEgo) ||
                                        (sa.formOnly === "alter_ego" && !player.isAlterEgo);
                                      const disabled = Boolean(
                                        (sa.requiresExhaust && pc.exhausted) ||
                                          (sa.consumesCounter && pc.counters < sa.consumesCounter) ||
                                          wrongForm
                                      );
                                      const cls =
                                        sa.tone === "rose"
                                          ? "bg-rose-500/30 hover:bg-rose-500/50 border-rose-400/70 text-rose-100"
                                          : sa.tone === "amber"
                                          ? "bg-amber-500/30 hover:bg-amber-500/50 border-amber-400/70 text-amber-100"
                                          : sa.tone === "purple"
                                          ? "bg-purple-500/30 hover:bg-purple-500/50 border-purple-400/70 text-purple-100"
                                          : sa.tone === "emerald"
                                          ? "bg-emerald-500/30 hover:bg-emerald-500/50 border-emerald-400/70 text-emerald-100"
                                          : "bg-sky-500/30 hover:bg-sky-500/50 border-sky-400/70 text-sky-100";
                                      return (
                                        <button
                                          key={sa.id}
                                          disabled={disabled}
                                          onClick={() =>
                                            onDispatch({
                                              type: "USE_SUPPORT_ACTION",
                                              playerId: player.id,
                                              cardUid: pc.uid,
                                              actionId: sa.id,
                                            })
                                          }
                                          title={sa.tooltip}
                                          className={`px-1.5 py-0.5 rounded disabled:opacity-35 disabled:cursor-not-allowed border text-[8.5px] font-black cursor-pointer ${cls}`}
                                        >
                                          {sa.label}
                                        </button>
                                      );
                                    })}
                                    {cRes && (() => {
                                      const iconMap = {
                                        energy: "⚡",
                                        physical: "✊",
                                        mental: "🧠",
                                        wild: "✨",
                                      } as const;
                                      const icon =
                                        cRes.specialMode === "top_discard"
                                          ? "♻️"
                                          : cRes.specialMode === "weather_deck"
                                          ? "🌦️"
                                          : iconMap[cRes.resource].repeat(cRes.amount);
                                      const wrongForm =
                                        (cRes.formOnly === "hero" && player.isAlterEgo) ||
                                        (cRes.formOnly === "alter_ego" && !player.isAlterEgo);
                                      const disabled = Boolean(
                                        (cRes.requiresExhaust && pc.exhausted) ||
                                          (cRes.consumesUse && pc.counters <= 0) ||
                                          wrongForm
                                      );
                                      const needsPick = Boolean(
                                        cRes.canTargetAnyPlayer && players.length > 1
                                      );
                                      return (
                                        <button
                                          disabled={disabled}
                                          onClick={() => {
                                            if (needsPick) {
                                              setPendingPlayerChoice({
                                                kind: "resource",
                                                ownerPlayerId: player.id,
                                                source: "playArea",
                                                cardUid: pc.uid,
                                                cardName: info?.name ?? pc.code,
                                                effectLabel: `+${icon} Recurs`,
                                                traitHint: cRes.targetTraitRequirement,
                                              });
                                            } else {
                                              onDispatch({
                                                type: "USE_RESOURCE_ABILITY",
                                                playerId: player.id,
                                                source: "playArea",
                                                cardUid: pc.uid,
                                              });
                                            }
                                          }}
                                          className="px-1.5 py-0.5 rounded bg-amber-500/30 hover:bg-amber-500/55 disabled:opacity-35 disabled:cursor-not-allowed border border-amber-400/60 text-[9px] font-black text-amber-100 cursor-pointer"
                                          title={
                                            wrongForm
                                              ? cRes.formOnly === "hero"
                                                ? "Requereix forma d'Heroi"
                                                : "Requereix forma d'Alter-Ego"
                                              : `Generar ${icon}${needsPick ? " per a qualsevol jugador" : " a la reserva"}${
                                                  cRes.restrictionHint
                                                    ? ` (${cRes.restrictionHint})`
                                                    : ""
                                                }`
                                          }
                                        >
                                          +{icon} Rec{needsPick ? " 👤" : ""}
                                        </button>
                                      );
                                    })()}
                                    {cCost && (() => {
                                      const wrongForm =
                                        (cCost.formOnly === "hero" && player.isAlterEgo) ||
                                        (cCost.formOnly === "alter_ego" && !player.isAlterEgo);
                                      const disabled = Boolean(
                                        (cCost.requiresExhaust && pc.exhausted) || wrongForm
                                      );
                                      const needsPick = Boolean(
                                        cCost.canTargetAnyPlayer && players.length > 1
                                      );
                                      const costLbl = cCost.reducesToZero
                                        ? "Cost 0"
                                        : `-${cCost.amount} Cost`;
                                      return (
                                        <button
                                          disabled={disabled}
                                          onClick={() => {
                                            if (needsPick) {
                                              setPendingPlayerChoice({
                                                kind: "cost",
                                                ownerPlayerId: player.id,
                                                source: "playArea",
                                                cardUid: pc.uid,
                                                cardName: info?.name ?? pc.code,
                                                effectLabel: `${costLbl} (${cCost.hint ?? "següent carta"})`,
                                              });
                                            } else {
                                              onDispatch({
                                                type: "USE_COST_REDUCTION",
                                                playerId: player.id,
                                                source: "playArea",
                                                cardUid: pc.uid,
                                              });
                                            }
                                          }}
                                          className="px-1.5 py-0.5 rounded bg-sky-500/30 hover:bg-sky-500/55 disabled:opacity-35 disabled:cursor-not-allowed border border-sky-400/60 text-[9px] font-black text-sky-100 cursor-pointer"
                                          title={
                                            wrongForm
                                              ? cCost.formOnly === "hero"
                                                ? "Requereix forma d'Heroi"
                                                : "Requereix forma d'Alter-Ego"
                                              : `Reduir cost (${costLbl} · ${cCost.hint ?? "següent carta"})${needsPick ? " — Tria jugador" : ""}`
                                          }
                                        >
                                          {costLbl}{needsPick ? " 👤" : ""}
                                        </button>
                                      );
                                    })()}
                                    {cDraw && (() => {
                                      const wrongForm =
                                        (cDraw.formOnly === "hero" && player.isAlterEgo) ||
                                        (cDraw.formOnly === "alter_ego" && !player.isAlterEgo);
                                      const disabled = Boolean(
                                        (cDraw.requiresExhaust && pc.exhausted) || wrongForm
                                      );
                                      const needsPick = Boolean(
                                        cDraw.canTargetAnyPlayer && players.length > 1
                                      );
                                      return (
                                        <button
                                          disabled={disabled}
                                          onClick={() => {
                                            if (needsPick) {
                                              setPendingPlayerChoice({
                                                kind: "draw",
                                                ownerPlayerId: player.id,
                                                source: "playArea",
                                                cardUid: pc.uid,
                                                cardName: info?.name ?? pc.code,
                                                effectLabel: `+${cDraw.amount} Carta`,
                                              });
                                            } else {
                                              onDispatch({
                                                type: "USE_DRAW_ABILITY",
                                                playerId: player.id,
                                                source: "playArea",
                                                cardUid: pc.uid,
                                              });
                                            }
                                          }}
                                          className="px-1.5 py-0.5 rounded bg-indigo-500/30 hover:bg-indigo-500/55 disabled:opacity-35 disabled:cursor-not-allowed border border-indigo-400/60 text-[9px] font-black text-indigo-100 cursor-pointer"
                                          title={`Robar ${cDraw.amount} carta${needsPick ? " (tria jugador)" : ""}`}
                                        >
                                          🃏 +{cDraw.amount}{needsPick ? " 👤" : ""}
                                        </button>
                                      );
                                    })()}
                                    {cHeal && (() => {
                                      const wrongForm =
                                        (cHeal.formOnly === "hero" && player.isAlterEgo) ||
                                        (cHeal.formOnly === "alter_ego" && !player.isAlterEgo);
                                      const disabled = Boolean(
                                        (cHeal.requiresExhaust && pc.exhausted) ||
                                          (cHeal.consumesUse && pc.counters <= 0) ||
                                          wrongForm
                                      );
                                      const woundedAlliesCount = cHeal.allowAllies
                                        ? players.reduce(
                                            (acc, tp) =>
                                              acc +
                                              tp.playArea.filter(
                                                (x) =>
                                                  catalog.byCode.get(x.code)?.type_code === "ally" &&
                                                  x.damage > 0
                                              ).length,
                                            0
                                          )
                                        : 0;
                                      const needsPick = Boolean(
                                        cHeal.canTargetAnyPlayer &&
                                          (players.length > 1 || woundedAlliesCount > 0)
                                      );
                                      return (
                                        <button
                                          disabled={disabled}
                                          onClick={() => {
                                            if (needsPick) {
                                              setPendingPlayerChoice({
                                                kind: "heal",
                                                ownerPlayerId: player.id,
                                                source: "playArea",
                                                cardUid: pc.uid,
                                                cardName: info?.name ?? pc.code,
                                                effectLabel: `+${cHeal.amount} PV`,
                                                allowAllies: cHeal.allowAllies,
                                                alterEgoOnly: cHeal.alterEgoOnly,
                                              });
                                            } else {
                                              onDispatch({
                                                type: "USE_HEAL_ABILITY",
                                                playerId: player.id,
                                                cardUid: pc.uid,
                                                targetKind: "player",
                                                targetPlayerId: player.id,
                                              });
                                            }
                                          }}
                                          className="px-1.5 py-0.5 rounded bg-emerald-500/30 hover:bg-emerald-500/55 disabled:opacity-35 disabled:cursor-not-allowed border border-emerald-400/60 text-[9px] font-black text-emerald-100 cursor-pointer"
                                          title={`Curar +${cHeal.amount} PV${needsPick ? " (tria personatge)" : ""}`}
                                        >
                                          💚 +{cHeal.amount}{needsPick ? " 👤" : ""}
                                        </button>
                                      );
                                    })()}
                                    {cAoe && (() => {
                                      const wrongForm =
                                        (cAoe.formOnly === "hero" && player.isAlterEgo) ||
                                        (cAoe.formOnly === "alter_ego" && !player.isAlterEgo);
                                      const disabled = Boolean(
                                        (cAoe.requiresExhaust && pc.exhausted) ||
                                          (cAoe.consumesUse && pc.counters <= 0) ||
                                          wrongForm
                                      );
                                      const needsPick = players.length > 1;
                                      return (
                                        <button
                                          disabled={disabled}
                                          onClick={() => {
                                            if (needsPick) {
                                              setPendingPlayerChoice({
                                                kind: "player_aoe",
                                                ownerPlayerId: player.id,
                                                source: "playArea",
                                                cardUid: pc.uid,
                                                cardName: info?.name ?? pc.code,
                                                effectLabel: `${cAoe.amount} dany AoE`,
                                              });
                                            } else {
                                              onDispatch({
                                                type: "USE_PLAYER_AOE_ABILITY",
                                                playerId: player.id,
                                                cardUid: pc.uid,
                                                targetPlayerId: player.id,
                                              });
                                            }
                                          }}
                                          className="px-1.5 py-0.5 rounded bg-orange-500/30 hover:bg-orange-500/55 disabled:opacity-35 disabled:cursor-not-allowed border border-orange-400/60 text-[9px] font-black text-orange-100 cursor-pointer"
                                          title={`Fer ${cAoe.amount} dany al Vilà i sequaços d'un jugador`}
                                        >
                                          💥 AoE {cAoe.amount}{needsPick ? " 👤" : ""}
                                        </button>
                                      );
                                    })()}
                                    {cReady && (() => {
                                      const wrongForm = cReady.formOnly === "hero" && player.isAlterEgo;
                                      const disabled = Boolean(
                                        (cReady.requiresExhaust && pc.exhausted) || wrongForm
                                      );
                                      return (
                                        <button
                                          disabled={disabled}
                                          onClick={() =>
                                            onDispatch({
                                              type: "USE_READY_ABILITY",
                                              playerId: player.id,
                                              cardUid: pc.uid,
                                            })
                                          }
                                          className="px-1.5 py-0.5 rounded bg-yellow-500/30 hover:bg-yellow-500/55 disabled:opacity-35 disabled:cursor-not-allowed border border-yellow-400/60 text-[9px] font-black text-yellow-100 cursor-pointer"
                                          title={
                                            wrongForm
                                              ? "Requereix forma d'Heroi"
                                              : `Preparar la teva identitat amb ${info?.name}`
                                          }
                                        >
                                          ⚡ Preparar
                                        </button>
                                      );
                                    })()}
                                  </div>
                                )}
                                <div className="flex items-center gap-1">
                                  {isAlly ? (
                                    <>
                                      <button
                                        onClick={() =>
                                          onDispatch({
                                            type: "ADJUST_CARD_STAT",
                                            zone: "playArea",
                                            playerId: player.id,
                                            cardUid: pc.uid,
                                            stat: "damage",
                                            delta: 1,
                                          })
                                        }
                                        className="px-1.5 py-0.5 rounded bg-red-600/30 hover:bg-red-600/50 text-[10px] font-bold text-red-200 cursor-pointer"
                                        title="+1 Dany"
                                      >
                                        +D
                                      </button>
                                      <button
                                        onClick={() =>
                                          onDispatch({
                                            type: "ADJUST_CARD_STAT",
                                            zone: "playArea",
                                            playerId: player.id,
                                            cardUid: pc.uid,
                                            stat: "damage",
                                            delta: -1,
                                          })
                                        }
                                        className="px-1.5 py-0.5 rounded bg-emerald-600/30 hover:bg-emerald-600/50 text-[10px] font-bold text-emerald-200 cursor-pointer"
                                        title="-1 Dany"
                                      >
                                        -D
                                      </button>
                                    </>
                                  ) : (
                                    <>
                                      <button
                                        onClick={() =>
                                          onDispatch({
                                            type: "ADJUST_CARD_STAT",
                                            zone: "playArea",
                                            playerId: player.id,
                                            cardUid: pc.uid,
                                            stat: "counters",
                                            delta: 1,
                                          })
                                        }
                                        className="px-1.5 py-0.5 rounded bg-cyan-600/30 hover:bg-cyan-600/50 text-[10px] font-bold text-cyan-200 cursor-pointer"
                                        title="+1 Comptador"
                                      >
                                        +C
                                      </button>
                                      <button
                                        onClick={() =>
                                          onDispatch({
                                            type: "ADJUST_CARD_STAT",
                                            zone: "playArea",
                                            playerId: player.id,
                                            cardUid: pc.uid,
                                            stat: "counters",
                                            delta: -1,
                                          })
                                        }
                                        className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-300 cursor-pointer"
                                        title="-1 Comptador"
                                      >
                                        -C
                                      </button>
                                    </>
                                  )}
                                  <button
                                    onClick={() => info && setModalCard(info)}
                                    className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                                    title="Veure carta"
                                  >
                                    <Eye className="w-3 h-3" />
                                  </button>
                                  {editable && linkedCodeMap.has(pc.code) && (
                                    <button
                                      onClick={() =>
                                        onDispatch({
                                          type: "FLIP_PLAY_CARD",
                                          playerId: player.id,
                                          cardUid: pc.uid,
                                        })
                                      }
                                      className="px-1.5 py-0.5 rounded bg-indigo-600/35 hover:bg-indigo-500/55 border border-indigo-400/50 text-[10px] font-black text-indigo-100 cursor-pointer"
                                      title="Girar carta de doble cara (ex: Forma Sòlida / En fase)"
                                    >
                                      ↻
                                    </button>
                                  )}
                                  {isPermanentCard(info) ? (
                                    <span
                                      className="px-1.5 py-0.5 rounded bg-indigo-500/20 border border-indigo-400/40 text-[9px] font-black text-indigo-200"
                                      title="Permanent: aquesta carta no pot abandonar el joc"
                                    >
                                      ∞
                                    </span>
                                  ) : (
                                    <button
                                      onClick={() =>
                                        onDispatch({
                                          type: "MOVE_CARD",
                                          fromZone: "playArea",
                                          toZone: "discard",
                                          playerId: player.id,
                                          cardUid: pc.uid,
                                        })
                                      }
                                      className="p-1 rounded bg-slate-800 hover:bg-red-900/60 text-slate-400 hover:text-red-200 cursor-pointer"
                                      title="Descartar"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </section>
              );
            })}
          </div>
        </main>

        {/* ================= DOCKED HAND AREA ================= */}
        {(() => {
          const activePending =
            pendingPlay && pendingPlay.playerId === controlledPlayer.id ? pendingPlay : null;
          const pendingTargetInst = activePending
            ? controlledPlayer.hand.find((c) => c.uid === activePending.cardUid)
            : undefined;
          const pendingTargetInfo = pendingTargetInst
            ? catalog.byCode.get(pendingTargetInst.code)
            : undefined;

          const playerPool = controlledPlayer.resourcePool ?? emptyResourcePool();
          const currentPoolTotal = poolTotal(playerPool);
          const pendingDiscount = controlledPlayer.nextCardCostDiscount ?? 0;

          const effectiveCost = pendingTargetInfo
            ? Math.max(
                0,
                (pendingTargetInfo.cost ?? 0) -
                  pendingDiscount -
                  (activePending?.costDiscount ?? 0)
              )
            : 0;

          const resCtx = buildResourceEvalContext(state, controlledPlayer, catalog);

          const selectedPayTotal =
            activePending && pendingTargetInfo
              ? activePending.paymentUids.reduce((sum, uidPay) => {
                  const inst = controlledPlayer.hand.find((c) => c.uid === uidPay);
                  if (!inst) return sum;
                  const pInfo = catalog.byCode.get(inst.code);
                  return sum + getResourceValueForTarget(pInfo, pendingTargetInfo, resCtx).count;
                }, 0)
              : 0;

          // Ready table / identity resource & cost-reduction generators for 1-click inline payment!
          const controlledActiveIdCode =
            controlledPlayer.identityForms && controlledPlayer.identityForms.length > 2
              ? controlledPlayer.identityForms[controlledPlayer.currentFormIndex ?? 0] ??
                (controlledPlayer.isAlterEgo
                  ? controlledPlayer.alterEgoCode
                  : controlledPlayer.heroCode)
              : controlledPlayer.isAlterEgo
              ? controlledPlayer.alterEgoCode
              : controlledPlayer.heroCode;
          const controlledIdCard = catalog.byCode.get(controlledActiveIdCode);
          const controlledIdRes = getCardResourceAbility(controlledIdCard);
          const controlledIdCost = getCardCostReductionAbility(controlledIdCard);
          const readyPaymentHelpers: Array<{
            id: string;
            label: string;
            title: string;
            kind: "res" | "cost";
            onTrigger: () => void;
          }> = [];
          const resIconMap = { energy: "⚡", physical: "✊", mental: "🧠", wild: "✨" } as const;

          if (controlledIdRes) {
            const used = Boolean(
              (controlledIdRes.oncePerRound && controlledPlayer.identityAbilityUsedThisRound) ||
                (controlledIdRes.requiresExhaust && controlledPlayer.identityExhausted) ||
                (controlledIdRes.consumesIdentityCounter && (controlledPlayer.identityCounters ?? 0) <= 0)
            );
            if (!used) {
              const icon = resIconMap[controlledIdRes.resource].repeat(controlledIdRes.amount);
              readyPaymentHelpers.push({
                id: "id_res",
                label: `${controlledIdCard?.name ?? "Identitat"} +${icon}`,
                title: `Activar habilitat de recurs de ${controlledIdCard?.name}`,
                kind: "res",
                onTrigger: () =>
                  onDispatch({
                    type: "USE_RESOURCE_ABILITY",
                    playerId: controlledPlayer.id,
                    source: "identity",
                  }),
              });
            }
          }
          if (controlledIdCost) {
            const used = Boolean(
              (controlledIdCost.oncePerRound && controlledPlayer.identityAbilityUsedThisRound) ||
                (controlledIdCost.requiresExhaust && controlledPlayer.identityExhausted)
            );
            if (!used) {
              readyPaymentHelpers.push({
                id: "id_cost",
                label: `${controlledIdCard?.name ?? "Identitat"} -${controlledIdCost.amount} Cost`,
                title: `Activar reducció de cost (${controlledIdCost.hint ?? "següent carta"})`,
                kind: "cost",
                onTrigger: () =>
                  onDispatch({
                    type: "USE_COST_REDUCTION",
                    playerId: controlledPlayer.id,
                    source: "identity",
                  }),
              });
            }
          }
          for (const pc of controlledPlayer.playArea) {
            const pInfo = catalog.byCode.get(pc.code);
            const pRes = getCardResourceAbility(pInfo);
            if (pRes) {
              const wrongForm =
                (pRes.formOnly === "hero" && controlledPlayer.isAlterEgo) ||
                (pRes.formOnly === "alter_ego" && !controlledPlayer.isAlterEgo);
              const disabled = Boolean(
                (pRes.requiresExhaust && pc.exhausted) ||
                  (pRes.consumesUse && pc.counters <= 0) ||
                  wrongForm
              );
              if (!disabled) {
                const icon =
                  pRes.specialMode === "top_discard"
                    ? "♻️"
                    : pRes.specialMode === "weather_deck"
                    ? "🌦️"
                    : resIconMap[pRes.resource].repeat(pRes.amount);
                readyPaymentHelpers.push({
                  id: `res_${pc.uid}`,
                  label: `${pInfo?.name ?? pc.code} +${icon}`,
                  title: `Generar ${icon} amb ${pInfo?.name}`,
                  kind: "res",
                  onTrigger: () =>
                    onDispatch({
                      type: "USE_RESOURCE_ABILITY",
                      playerId: controlledPlayer.id,
                      source: "playArea",
                      cardUid: pc.uid,
                    }),
                });
              }
            }
            const pCost = getCardCostReductionAbility(pInfo);
            if (pCost) {
              const wrongForm =
                (pCost.formOnly === "hero" && controlledPlayer.isAlterEgo) ||
                (pCost.formOnly === "alter_ego" && !controlledPlayer.isAlterEgo);
              const disabled = Boolean((pCost.requiresExhaust && pc.exhausted) || wrongForm);
              if (!disabled) {
                const cLbl = pCost.reducesToZero ? "Cost 0" : `-${pCost.amount} Cost`;
                readyPaymentHelpers.push({
                  id: `cost_${pc.uid}`,
                  label: `${pInfo?.name ?? pc.code} ${cLbl}`,
                  title: `Reduir cost amb ${pInfo?.name} (${pCost.hint ?? "següent carta"})`,
                  kind: "cost",
                  onTrigger: () =>
                    onDispatch({
                      type: "USE_COST_REDUCTION",
                      playerId: controlledPlayer.id,
                      source: "playArea",
                      cardUid: pc.uid,
                      targetPlayerId: controlledPlayer.id,
                    }),
                });
              }
            }
          }

          // Also surface teammates' multi-player cost/resource helpers (e.g. another player's Helicarrier, Milano, X-Jet, Steve Rogers!)
          if (players.length > 1) {
            for (const otherP of players) {
              if (otherP.id === controlledPlayer.id) continue;
              const otherIdCode =
                otherP.identityForms && otherP.identityForms.length > 2
                  ? otherP.identityForms[otherP.currentFormIndex ?? 0] ??
                    (otherP.isAlterEgo ? otherP.alterEgoCode : otherP.heroCode)
                  : otherP.isAlterEgo
                  ? otherP.alterEgoCode
                  : otherP.heroCode;
              const otherIdCard = catalog.byCode.get(otherIdCode);
              const otherIdCost = getCardCostReductionAbility(otherIdCard);
              if (otherIdCost?.canTargetAnyPlayer) {
                const used = Boolean(
                  (otherIdCost.oncePerRound && otherP.identityAbilityUsedThisRound) ||
                    (otherIdCost.requiresExhaust && otherP.identityExhausted)
                );
                if (!used) {
                  const cLbl = otherIdCost.reducesToZero ? "Cost 0" : `-${otherIdCost.amount} Cost`;
                  readyPaymentHelpers.push({
                    id: `ally_id_cost_${otherP.id}`,
                    label: `${otherIdCard?.name ?? otherP.name} (${otherP.name}) ${cLbl}`,
                    title: `Usar ${otherIdCard?.name} de ${otherP.name} per reduir el teu cost`,
                    kind: "cost",
                    onTrigger: () =>
                      onDispatch({
                        type: "USE_COST_REDUCTION",
                        playerId: otherP.id,
                        source: "identity",
                        targetPlayerId: controlledPlayer.id,
                      }),
                  });
                }
              }
              for (const pc of otherP.playArea) {
                const pInfo = catalog.byCode.get(pc.code);
                const pRes = getCardResourceAbility(pInfo);
                if (pRes?.canTargetAnyPlayer) {
                  const wrongForm =
                    (pRes.formOnly === "hero" && otherP.isAlterEgo) ||
                    (pRes.formOnly === "alter_ego" && !otherP.isAlterEgo);
                  const disabled = Boolean(
                    (pRes.requiresExhaust && pc.exhausted) ||
                      (pRes.consumesUse && pc.counters <= 0) ||
                      wrongForm
                  );
                  if (!disabled) {
                    const icon = resIconMap[pRes.resource].repeat(pRes.amount);
                    readyPaymentHelpers.push({
                      id: `ally_res_${pc.uid}`,
                      label: `${pInfo?.name ?? pc.code} (${otherP.name}) +${icon}`,
                      title: `Usar ${pInfo?.name} de ${otherP.name} per generar ${icon} per a tu`,
                      kind: "res",
                      onTrigger: () =>
                        onDispatch({
                          type: "USE_RESOURCE_ABILITY",
                          playerId: otherP.id,
                          source: "playArea",
                          cardUid: pc.uid,
                          targetPlayerId: controlledPlayer.id,
                        }),
                    });
                  }
                }
                const pCost = getCardCostReductionAbility(pInfo);
                if (pCost?.canTargetAnyPlayer) {
                  const wrongForm =
                    (pCost.formOnly === "hero" && otherP.isAlterEgo) ||
                    (pCost.formOnly === "alter_ego" && !otherP.isAlterEgo);
                  const disabled = Boolean((pCost.requiresExhaust && pc.exhausted) || wrongForm);
                  if (!disabled) {
                    const cLbl = pCost.reducesToZero ? "Cost 0" : `-${pCost.amount} Cost`;
                    readyPaymentHelpers.push({
                      id: `ally_cost_${pc.uid}`,
                      label: `${pInfo?.name ?? pc.code} (${otherP.name}) ${cLbl}`,
                      title: `Usar ${pInfo?.name} de ${otherP.name} per reduir el teu cost`,
                      kind: "cost",
                      onTrigger: () =>
                        onDispatch({
                          type: "USE_COST_REDUCTION",
                          playerId: otherP.id,
                          source: "playArea",
                          cardUid: pc.uid,
                          targetPlayerId: controlledPlayer.id,
                        }),
                    });
                  }
                }
              }
            }
          }

          const totalPaid =
            currentPoolTotal + selectedPayTotal + (activePending?.bonusResources ?? 0);
          const canConfirmPlay = totalPaid >= effectiveCost;

          const startPlayCard = (hc: CardInstance, info?: CardData) => {
            if (!info || info.type_code === "resource") return;
            const cost = Math.max(0, (info.cost ?? 0) - pendingDiscount);
            const canGiveControl = canPlayUnderAnyPlayersControl(info) && players.length > 1;
            if (cost === 0 || currentPoolTotal >= cost) {
              if (canGiveControl) {
                setPendingPlayerChoice({
                  kind: "play_under_control",
                  ownerPlayerId: controlledPlayer.id,
                  source: "hand",
                  cardUid: hc.uid,
                  cardName: info.name,
                  effectLabel: "Posar en joc",
                });
                setPendingPlay(null);
              } else {
                onDispatch({
                  type: "PAY_AND_PLAY_CARD",
                  playerId: controlledPlayer.id,
                  cardUid: hc.uid,
                  paymentCardUids: [],
                });
                setPendingPlay(null);
              }
            } else {
              setHandCollapsed(false);
              setPendingPlay({
                playerId: controlledPlayer.id,
                cardUid: hc.uid,
                paymentUids: [],
                bonusResources: 0,
                costDiscount: 0,
                targetControlPlayerId: controlledPlayer.id,
              });
            }
          };

          const togglePaymentCard = (uidToToggle: string) => {
            setPendingPlay((prev) => {
              if (!prev) return null;
              const exists = prev.paymentUids.includes(uidToToggle);
              return {
                ...prev,
                paymentUids: exists
                  ? prev.paymentUids.filter((u) => u !== uidToToggle)
                  : [...prev.paymentUids, uidToToggle],
              };
            });
          };

          const needsHandTrim = Boolean(
            state.pendingHandTrim?.includes(controlledPlayer.id)
          );
          const controlledEff = getEffectiveHeroStats(controlledPlayer, catalog);
          const maxHandAllowed = controlledEff.handSize;
          const excessHandCount = Math.max(
            0,
            controlledPlayer.hand.length - maxHandAllowed
          );
          const resourceHint = pendingTargetInfo
            ? getResourceBonusHint(pendingTargetInfo)
            : null;

          return (
            <div className="comic-hand-dock shrink-0 z-20 px-4 py-2">
              {/* HAND TRIM WARNING BANNER */}
              {needsHandTrim && excessHandCount > 0 && (
                <div className="mb-2 rounded-xl bg-rose-950/70 border border-rose-400/70 px-3 py-1.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-rose-200">
                    ⚠️ Superes la mida màxima de mà ({controlledPlayer.hand.length}/{maxHandAllowed}). Descarta{" "}
                    <strong className="text-white">{excessHandCount}</strong>{" "}
                    {excessHandCount === 1 ? "carta" : "cartes"}!
                  </span>
                </div>
              )}

              {/* PAYMENT MODE BAR */}
              {activePending && pendingTargetInfo && (
                <div className="mb-2 rounded-xl bg-amber-950/50 border border-amber-400/60 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-black text-amber-300 flex items-center gap-1">
                      <Zap className="w-3.5 h-3.5" /> Pagant «{pendingTargetInfo.name}»
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-black ${
                        canConfirmPlay
                          ? "bg-emerald-500/30 border border-emerald-400 text-emerald-200"
                          : "bg-red-500/25 border border-red-400/60 text-red-200"
                      }`}
                    >
                      {totalPaid} / {effectiveCost} recursos
                    </span>
                    {resourceHint && (
                      <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 text-[10px] font-bold">
                        💡 {resourceHint}
                      </span>
                    )}
                    <span className="text-[11px] text-slate-300 hidden sm:inline">
                      Fes clic a les cartes de la mà o usa habilitats de taula per pagar.
                    </span>
                  </div>

                  {readyPaymentHelpers.length > 0 && (
                    <div className="w-full flex flex-wrap items-center gap-1.5 pt-1 border-t border-amber-400/25">
                      <span className="text-[10px] font-black uppercase text-amber-200/80">
                        Generadors en joc:
                      </span>
                      {readyPaymentHelpers.map((h) => (
                        <button
                          key={h.id}
                          onClick={h.onTrigger}
                          title={h.title}
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-black cursor-pointer border ${
                            h.kind === "res"
                              ? "bg-amber-500/25 hover:bg-amber-500/45 border-amber-400/70 text-amber-100"
                              : "bg-sky-500/25 hover:bg-sky-500/45 border-sky-400/70 text-sky-100"
                          }`}
                        >
                          {h.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {players.length > 1 && canPlayUnderAnyPlayersControl(pendingTargetInfo) && (
                    <div className="w-full flex flex-wrap items-center gap-1.5 pt-1 border-t border-amber-400/25">
                      <span className="text-[10px] font-black uppercase text-sky-200">
                        🛡️ Posar sota control de:
                      </span>
                      {players.map((tp) => {
                        const sel =
                          (activePending.targetControlPlayerId ?? controlledPlayer.id) === tp.id;
                        return (
                          <button
                            key={tp.id}
                            onClick={() =>
                              setPendingPlay((p) =>
                                p ? { ...p, targetControlPlayerId: tp.id } : null
                              )
                            }
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-black cursor-pointer border ${
                              sel
                                ? "bg-sky-500 text-slate-950 border-sky-200"
                                : "bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-200"
                            }`}
                          >
                            👤 {tp.name}
                            {tp.id === controlledPlayer.id ? " (Tu)" : ""}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      onClick={() =>
                        setPendingPlay((p) =>
                          p ? { ...p, bonusResources: p.bonusResources + 1 } : null
                        )
                      }
                      className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[10px] font-bold text-sky-200 cursor-pointer"
                      title="Sumar +1 recurs generat per una habilitat en joc (ex. Peter Parker, Quincarrier...)"
                    >
                      +1 Recurs habilitat ({activePending.bonusResources})
                    </button>
                    <button
                      onClick={() =>
                        setPendingPlay((p) =>
                          p ? { ...p, costDiscount: p.costDiscount + 1 } : null
                        )
                      }
                      className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[10px] font-bold text-amber-200 cursor-pointer"
                      title="Reduir el cost en -1 (ex. Helicarrier, Reducció de cost...)"
                    >
                      -1 Cost ({activePending.costDiscount})
                    </button>
                    <button
                      disabled={!canConfirmPlay}
                      onClick={() => {
                        onDispatch({
                          type: "PAY_AND_PLAY_CARD",
                          playerId: controlledPlayer.id,
                          cardUid: activePending.cardUid,
                          paymentCardUids: activePending.paymentUids,
                          bonusResources: activePending.bonusResources,
                          costDiscount: activePending.costDiscount,
                          targetControlPlayerId: activePending.targetControlPlayerId,
                        });
                        setPendingPlay(null);
                      }}
                      className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-black text-white shadow cursor-pointer"
                    >
                      Confirmar i Jugar
                    </button>
                    <button
                      onClick={() => {
                        onDispatch({
                          type: "PAY_AND_PLAY_CARD",
                          playerId: controlledPlayer.id,
                          cardUid: activePending.cardUid,
                          paymentCardUids: [],
                          freePlay: true,
                          targetControlPlayerId: activePending.targetControlPlayerId,
                        });
                        setPendingPlay(null);
                      }}
                      className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-semibold text-slate-400 hover:text-slate-200 cursor-pointer"
                      title="Jugar sense pagar (si un efecte posa la carta directament en joc)"
                    >
                      Gratis
                    </button>
                    <button
                      onClick={() => setPendingPlay(null)}
                      className="px-2 py-1 rounded-lg bg-red-900/50 hover:bg-red-800/70 text-[11px] font-bold text-red-200 cursor-pointer"
                    >
                      Cancel·lar
                    </button>
                  </div>
                </div>
              )}

              {/* HAND HEADER + RESOURCE POOL */}
              <div className={`flex flex-wrap items-center justify-between gap-2 ${handCollapsed ? "" : "mb-1.5"}`}>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    onClick={() => setHandCollapsed((v) => !v)}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-slate-200 cursor-pointer"
                    title={handCollapsed ? "Mostrar la mà" : "Amagar la mà temporalment"}
                  >
                    {handCollapsed ? (
                      <ChevronUp className="w-3.5 h-3.5 text-sky-400" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-sky-400" />
                    )}
                    {handCollapsed ? "Mostrar" : "Amagar"}
                  </button>
                  <span className="font-black text-sky-300 uppercase tracking-wider">
                    La teva Mà — {controlledPlayer.name} ({controlledPlayer.hand.length})
                  </span>

                  {/* Active Resource Pool Pill (only shown when pool > 0 — Play-then-Pay official flow!) */}
                  {canControl(controlledPlayer.id) && currentPoolTotal > 0 && (
                    <div className="flex items-center gap-1 bg-amber-500/20 border border-amber-400/60 rounded-lg px-2 py-0.5 text-[10px]">
                      <span className="text-amber-200 font-black">
                        Reserva ({currentPoolTotal}):
                      </span>
                      <span className="text-white font-bold">
                        {playerPool.energy > 0 ? "⚡".repeat(playerPool.energy) : ""}
                        {playerPool.physical > 0 ? "✊".repeat(playerPool.physical) : ""}
                        {playerPool.mental > 0 ? "🧠".repeat(playerPool.mental) : ""}
                        {playerPool.wild > 0 ? "✨".repeat(playerPool.wild) : ""}
                      </span>
                      <button
                        onClick={() =>
                          onDispatch({
                            type: "CLEAR_RESOURCE_POOL",
                            playerId: controlledPlayer.id,
                          })
                        }
                        className="ml-0.5 text-amber-200 hover:text-red-300 cursor-pointer"
                        title="Buidar reserva"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  {pendingDiscount > 0 && (
                    <span className="px-2 py-0.5 rounded-lg bg-sky-500/20 border border-sky-400/60 text-[10px] font-black text-sky-200">
                      🏷️ {pendingDiscount >= 50 ? "Cost 0 actiu" : `-${pendingDiscount} Cost actiu`}
                    </span>
                  )}

                  {!canControl(controlledPlayer.id) && (
                    <span className="text-[11px] text-amber-300">
                      (Estàs observant la mà privada d&apos;un altre jugador — oculta)
                    </span>
                  )}
                </div>

                {canControl(controlledPlayer.id) && (
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() =>
                        onDispatch({ type: "DRAW_CARD", playerId: controlledPlayer.id, count: 1 })
                      }
                      className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-[11px] font-bold text-white cursor-pointer"
                    >
                      + Robar 1
                    </button>
                    <button
                      onClick={() =>
                        onDispatch({ type: "DRAW_TO_HAND_SIZE", playerId: controlledPlayer.id })
                      }
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-slate-200 cursor-pointer"
                    >
                      Omplir Mà
                    </button>
                    <button
                      onClick={() =>
                        onDispatch({ type: "SHUFFLE_DECK", playerId: controlledPlayer.id })
                      }
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                      title="Barrejar maço"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {!handCollapsed && (
                <div className="flex items-end gap-3 overflow-x-auto pb-1 pt-2">
                  {!canControl(controlledPlayer.id) ? (
                    controlledPlayer.hand.map((hc) => (
                      <CardVisual key={hc.uid} faceDown backStyle="player" size="sm" className="shrink-0" />
                    ))
                  ) : controlledPlayer.hand.length === 0 ? (
                    <div className="py-6 text-xs text-slate-500 w-full text-center">
                      No tens cartes a la mà. Fes clic a &quot;+ Robar 1&quot; o &quot;Omplir Mà&quot;.
                    </div>
                  ) : (
                    controlledPlayer.hand.map((hc) => {
                      const info = catalog.byCode.get(hc.code);
                      const isResourceCard = info?.type_code === "resource";
                      const isTargetOfPayment = activePending?.cardUid === hc.uid;
                      const isSelectedToPay = Boolean(
                        activePending?.paymentUids.includes(hc.uid)
                      );
                      const payEval =
                        activePending && pendingTargetInfo && !isTargetOfPayment
                          ? getResourceValueForTarget(info, pendingTargetInfo, resCtx)
                          : null;
                      const payBlocked = Boolean(payEval?.blockedReason);
                      const printedRes = getCardResources(info);
                      const formReq = getEventFormRestriction(info);
                      const blockedByForm =
                        (formReq === "hero" && controlledPlayer.isAlterEgo) ||
                        (formReq === "alter_ego" && !controlledPlayer.isAlterEgo);
                      const missingTeamUp = getMissingTeamUpCharacters(state, info, catalog);
                      const blockedByTeamUp = missingTeamUp.length > 0;
                      const blockedByPssLimit = Boolean(
                        info?.type_code === "player_side_scheme" &&
                          state.playerSideSchemePlayedThisRound
                      );
                      const activeDefInterrupt =
                        !activePending && state.pendingActivation && !state.pendingActivation.preventAllDamage
                          ? state.pendingActivation.kind === "attack"
                            ? getDamagePreventionInfo(info, "hand", controlledPlayer.isAlterEgo)
                            : null
                          : null;
                      const activeSchInterrupt =
                        !activePending && state.pendingActivation && !state.pendingActivation.preventAllDamage
                          ? state.pendingActivation.kind === "scheme"
                            ? getSchemePreventionInfo(info, "hand", controlledPlayer.isAlterEgo)
                            : null
                          : null;
                      const isLiveCombatInterrupt = Boolean(activeDefInterrupt || activeSchInterrupt);

                      return (
                        <div
                          key={hc.uid}
                          draggable={!activePending}
                          onDragStart={() =>
                            setDraggingCard({
                              from: "hand",
                              playerId: controlledPlayer.id,
                              cardUid: hc.uid,
                              code: hc.code,
                            })
                          }
                          onDragEnd={() => {
                            setDraggingCard(null);
                            setDropHover(null);
                          }}
                          className="shrink-0 flex flex-col items-center gap-1 group"
                          onMouseEnter={() => info && setHoverCard(info)}
                        >
                          <div className="relative">
                            <CardVisual
                              card={info}
                              size="sm"
                              className={`transition-transform ${
                                isTargetOfPayment
                                  ? "ring-2 ring-emerald-400 -translate-y-2"
                                  : isSelectedToPay
                                  ? "ring-2 ring-amber-400 -translate-y-2 brightness-110"
                                  : isLiveCombatInterrupt
                                  ? "ring-2 ring-[#ffde00] -translate-y-1.5 shadow-[0_0_14px_rgba(255,222,0,0.45)]"
                                  : "group-hover:-translate-y-2"
                              }`}
                              onClick={() => {
                                if (activePending && !isTargetOfPayment) {
                                  if (!payBlocked) togglePaymentCard(hc.uid);
                                } else if (info) {
                                  setModalCard(info);
                                }
                              }}
                            />

                            {/* Cost badge */}
                            {info?.cost != null && !activePending && (
                              <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-slate-950/90 border border-sky-400/70 text-[10px] font-black text-sky-200 flex items-center justify-center pointer-events-none shadow">
                                {info.cost}
                              </span>
                            )}

                            {/* Resource icons pill */}
                            {printedRes.total > 0 && (
                              <div className="absolute top-1 left-1 px-1 py-0.5 rounded bg-black/85 text-[9px] flex gap-0.5 pointer-events-none">
                                {printedRes.energy ? "⚡".repeat(printedRes.energy) : null}
                                {printedRes.physical ? "✊".repeat(printedRes.physical) : null}
                                {printedRes.mental ? "🧠".repeat(printedRes.mental) : null}
                                {printedRes.wild ? "✨".repeat(printedRes.wild) : null}
                              </div>
                            )}

                            {/* Payment mode overlay badge */}
                            {activePending && (
                              <div className="absolute bottom-1 left-1 right-1 flex justify-center pointer-events-none">
                                {isTargetOfPayment ? (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-slate-950 text-[9px] font-black uppercase shadow">
                                    JUGANT
                                  </span>
                                ) : isSelectedToPay ? (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-black shadow">
                                    ✓ +{payEval?.count ?? 0}
                                  </span>
                                ) : payBlocked ? (
                                  <span
                                    className="px-1.5 py-0.5 rounded bg-red-950/95 border border-red-400/70 text-red-200 text-[9px] font-black shadow"
                                    title={payEval?.blockedReason}
                                  >
                                    🚫 {payEval?.blockedReason}
                                  </span>
                                ) : (
                                  <span className="px-1.5 py-0.5 rounded bg-slate-950/90 border border-slate-600 text-slate-200 text-[9px] font-bold shadow">
                                    +{payEval?.count ?? 0}
                                    {payEval?.bonusLabel
                                      ? ` (${payEval.bonusLabel})`
                                      : payEval?.doubledByAspect
                                      ? " (×2!)"
                                      : ""}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Card quick actions */}
                          {activePending ? (
                            <div className="flex items-center gap-1">
                              {isTargetOfPayment ? (
                                <span className="text-[10px] font-bold text-emerald-300">
                                  Cost {effectiveCost}
                                </span>
                              ) : (
                                <button
                                  disabled={payBlocked}
                                  onClick={() => togglePaymentCard(hc.uid)}
                                  title={payEval?.blockedReason}
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                    isSelectedToPay
                                      ? "bg-amber-500 text-slate-950"
                                      : "bg-slate-800 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40"
                                  }`}
                                >
                                  {payBlocked
                                    ? "No disp."
                                    : isSelectedToPay
                                    ? "Traure"
                                    : `Pagar (+${payEval?.count ?? 0})`}
                                </button>
                              )}
                            </div>
                          ) : (
                            <div className="flex items-center gap-1">
                              {!isResourceCard ? (
                                <button
                                  disabled={blockedByForm || blockedByTeamUp || blockedByPssLimit}
                                  onClick={() => startPlayCard(hc, info)}
                                  className={`px-2 py-0.5 rounded disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-[10px] font-bold cursor-pointer ${
                                    isLiveCombatInterrupt
                                      ? "bg-[#ffde00] hover:bg-[#ffe838] text-black font-black"
                                      : "bg-emerald-600/80 hover:bg-emerald-500 text-white"
                                  }`}
                                  title={
                                    blockedByForm
                                      ? formReq === "hero"
                                        ? "Aquesta carta requereix forma d'Heroi"
                                        : "Aquesta carta requereix forma d'Alter-Ego"
                                      : blockedByTeamUp
                                      ? `Carta d'Aliança: falten en joc ${missingTeamUp.join(", ")}`
                                      : blockedByPssLimit
                                      ? "Només es pot jugar 1 Pla Secundari de Jugador per ronda"
                                      : isLiveCombatInterrupt
                                      ? "Interrupció de defensa disponible per a l'activació actual del Vilà!"
                                      : "Jugar carta (declares la carta i pagues després)"
                                  }
                                >
                                  {blockedByForm
                                    ? formReq === "hero"
                                      ? "Heroi"
                                      : "Alter-Ego"
                                    : blockedByTeamUp
                                    ? "Aliança"
                                    : blockedByPssLimit
                                    ? "1/ronda"
                                    : activeDefInterrupt
                                    ? activeDefInterrupt.preventAll
                                      ? "🛡️ Evitar TOT!"
                                      : `🛡️ -${activeDefInterrupt.amount} dany`
                                    : activeSchInterrupt
                                    ? activeSchInterrupt.preventAll
                                      ? "🛡️ Evitar pla!"
                                      : `📋 -${activeSchInterrupt.amount} amenaça`
                                    : `Jugar${info?.cost ? ` (${info.cost})` : ""}`}
                                </button>
                              ) : (
                                <span
                                  className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 text-[10px] font-bold text-amber-200"
                                  title="Carta de Recurs: fes clic a «Jugar» en una altra carta i selecciona aquesta per pagar el cost (aplica automàticament ×2, variables i efectes)"
                                >
                                  ⚡ Recurs
                                </span>
                              )}
                              {needsHandTrim && excessHandCount > 0 && (
                                <button
                                  onClick={() =>
                                    onDispatch({
                                      type: "PLAY_CARD_FROM_HAND",
                                      playerId: controlledPlayer.id,
                                      cardUid: hc.uid,
                                      mode: "discard",
                                    })
                                  }
                                  className="px-1.5 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-[10px] font-bold text-white cursor-pointer"
                                >
                                  Descartar
                                </button>
                              )}
                              <button
                                onClick={() =>
                                  onDispatch({
                                    type: "MULLIGAN_CARD",
                                    playerId: controlledPlayer.id,
                                    cardUid: hc.uid,
                                  })
                                }
                                className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-300 cursor-pointer"
                                title="Mulligan (descarta i roba 1)"
                              >
                                ↺
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          );
        })()}
        </div>

        {/* RIGHT SIDEBAR: LIVE INSPECTOR + GAME LOG & CHAT */}
        <aside
          className={`${
            showMobileSidebar
              ? "fixed inset-y-0 right-0 z-40 w-80 flex"
              : "hidden xl:flex w-80 shrink-0"
          } flex-col bg-slate-950/95 border-l border-slate-800`}
        >
          {showMobileSidebar && (
            <div className="flex items-center justify-between px-3 py-2 border-b border-slate-800 xl:hidden">
              <span className="text-xs font-bold uppercase text-slate-400">Inspector i Xat</span>
              <button
                onClick={() => setShowMobileSidebar(false)}
                className="p-1 rounded bg-slate-800 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Live Hover Inspector */}
          <div className="p-3 border-b border-slate-800 min-h-[250px] max-h-[48vh] overflow-y-auto">
            {hoverCard ? (
              <div className="space-y-2">
                <div className="flex gap-2.5 items-start">
                  {getCardImageUrl(hoverCard) && (
                    <img
                      src={getCardImageUrl(hoverCard)!}
                      alt={hoverCard.name}
                      referrerPolicy="no-referrer"
                      className="w-24 rounded-lg border border-slate-700 shadow cursor-pointer shrink-0"
                      onClick={() => setModalCard(hoverCard)}
                    />
                  )}
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase text-sky-400 font-bold">
                      {hoverCard.type_name} · {hoverCard.faction_name}
                    </div>
                    <div className="font-black text-sm text-white leading-tight">
                      {hoverCard.name}
                    </div>
                    {hoverCard.traits && (
                      <div className="text-[10px] italic text-amber-200/80 mt-0.5">
                        {hoverCard.traits}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-1 mt-1 text-[10px] font-bold">
                      {hoverCard.cost != null && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-white">
                          Cost {hoverCard.cost}
                        </span>
                      )}
                      {hoverCard.boost != null && (
                        <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300">
                          Impuls {"★".repeat(hoverCard.boost)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="text-xs text-slate-300 bg-slate-900/90 border border-slate-800 rounded-lg p-2 whitespace-pre-line leading-relaxed">
                  {cleanCardText(hoverCard.text) || "Sense text."}
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 text-xs py-10 px-4">
                <Sparkles className="w-6 h-6 mb-2 text-slate-600" />
                Passa el cursor per sobre de qualsevol carta per veure&apos;n el text i les estadístiques en gran.
              </div>
            )}
          </div>

          {/* Game Log & Chat */}
          <div className="flex-1 flex flex-col min-h-0">
            <div className="px-3 py-2 border-b border-slate-800 text-[11px] font-black uppercase tracking-wider text-slate-400">
              Registre i Xat en Temps Real
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2 text-xs">
              {[...state.log].reverse().map((entry) => (
                <div
                  key={entry.id}
                  className={`rounded-lg px-2.5 py-1.5 ${
                    entry.kind === "phase"
                      ? "bg-amber-500/15 border border-amber-500/30 text-amber-100"
                      : entry.kind === "chat"
                      ? "bg-sky-500/15 border border-sky-500/30 text-sky-100"
                      : entry.kind === "system"
                      ? "bg-slate-800/80 text-slate-300"
                      : "bg-slate-900/60 text-slate-300"
                  }`}
                >
                  <span className="font-bold text-white">{entry.actor}: </span>
                  <span>{entry.message}</span>
                </div>
              ))}
            </div>
            <form
              onSubmit={handleSendChat}
              className="p-2 border-t border-slate-800 flex items-center gap-1.5"
            >
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Escriu al xat..."
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
              />
              <button
                type="submit"
                className="p-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white cursor-pointer"
                aria-label="Enviar missatge"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </aside>
      </div>

      {/* PILE VIEWER MODAL (Deck / Discard / Encounter Discard) */}
      {pileModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPileModal(null)}
        >
          <div
            className="bg-slate-900 border border-slate-700 rounded-2xl max-w-4xl w-full max-h-[82vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
              <h3 className="font-black text-lg text-white">{pileModal.title}</h3>
              <button
                onClick={() => setPileModal(null)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3 justify-items-center">
              {pileModal.cards.length === 0 ? (
                <p className="col-span-full text-sm text-slate-500 py-8">Pila buida.</p>
              ) : (
                pileModal.cards.map((ci) => {
                  const info = catalog.byCode.get(ci.code);
                  return (
                    <div key={ci.uid} className="flex flex-col items-center gap-1.5">
                      <CardVisual
                        card={info}
                        size="sm"
                        onClick={() => info && setModalCard(info)}
                      />
                      <div className="flex items-center gap-1">
                        {pileModal.zone === "encounterDiscard" ? (
                          <>
                            <button
                              onClick={() => {
                                onDispatch({
                                  type: "MOVE_CARD",
                                  fromZone: "encounterDiscard",
                                  toZone: "encounterDeck",
                                  cardUid: ci.uid,
                                  faceDown: true,
                                });
                                setPileModal(null);
                              }}
                              className="px-2 py-0.5 rounded bg-orange-600 hover:bg-orange-500 text-[10px] font-bold text-white cursor-pointer"
                              title="Tornar aquesta carta al cim de la baralla d'encontres"
                            >
                              ↩ Al Maço
                            </button>
                            <button
                              onClick={() => {
                                onDispatch({
                                  type: "MOVE_CARD",
                                  fromZone: "encounterDiscard",
                                  toZone: "dealtEncounter",
                                  targetPlayerId: controlledPlayer.id,
                                  cardUid: ci.uid,
                                  faceDown: true,
                                });
                                setPileModal(null);
                              }}
                              className="px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-[10px] font-bold text-slate-200 cursor-pointer"
                              title={`Repartir cap per avall a ${controlledPlayer.name}`}
                            >
                              Repartir
                            </button>
                          </>
                        ) : (
                          pileModal.playerId && (
                            <>
                              <button
                                onClick={() => {
                                  onDispatch({
                                    type: "MOVE_CARD",
                                    fromZone: pileModal.zone,
                                    toZone: "hand",
                                    playerId: pileModal.playerId,
                                    cardUid: ci.uid,
                                  });
                                  setPileModal(null);
                                }}
                                className="px-2 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-[10px] font-bold text-white cursor-pointer"
                              >
                                A la Mà
                              </button>
                              <button
                                onClick={() => {
                                  onDispatch({
                                    type: "MOVE_CARD",
                                    fromZone: pileModal.zone,
                                    toZone: "playArea",
                                    playerId: pileModal.playerId,
                                    cardUid: ci.uid,
                                  });
                                  setPileModal(null);
                                }}
                                className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-[10px] font-bold text-white cursor-pointer"
                              >
                                En Joc
                              </button>
                            </>
                          )
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / DEFEAT OVERLAY */}
      {state.outcome !== "ongoing" && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className={`max-w-md w-full rounded-2xl border p-6 text-center space-y-4 shadow-2xl ${
              state.outcome === "victory"
                ? "bg-gradient-to-b from-emerald-950 to-slate-900 border-emerald-400/60"
                : "bg-gradient-to-b from-red-950 to-slate-900 border-red-500/60"
            }`}
          >
            <div className="w-16 h-16 mx-auto rounded-2xl bg-black/40 border border-white/15 flex items-center justify-center">
              {state.outcome === "victory" ? (
                <Trophy className="w-9 h-9 text-amber-300" />
              ) : (
                <Skull className="w-9 h-9 text-red-400" />
              )}
            </div>
            <div>
              <h2 className="text-3xl font-black text-white">
                {state.outcome === "victory" ? "VICTÒRIA!" : "DERROTA"}
              </h2>
              <p className="text-sm text-slate-300 mt-1">{state.outcomeReason}</p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                onClick={() => onDispatch({ type: "DISMISS_OUTCOME" })}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
              >
                Seguir veient el tauler
              </button>
              {isHost && (
                <button
                  onClick={() => onDispatch({ type: "RETURN_TO_LOBBY" })}
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-black text-white cursor-pointer"
                >
                  Tornar al Lobby
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* REVEALED ENCOUNTER / WHEN REVEALED POPUP */}
      <RevealedEncounterModal
        alert={state.lastRevealedEncounter}
        state={state}
        catalog={catalog}
        players={players}
        controlledPlayerId={controlledPlayer.id}
        alreadyDeployedNemesis={
          state.lastRevealedEncounter
            ? Boolean(
                players.find((p) => p.id === state.lastRevealedEncounter?.playerId)
                  ?.nemesisTriggered
              )
            : false
        }
        onDismiss={() => onDispatch({ type: "DISMISS_REVEALED_ENCOUNTER" })}
        onResolveAutoEffect={() => onDispatch({ type: "RESOLVE_REVEALED_ENCOUNTER_EFFECT" })}
        onDeployNemesis={(pid) => onDispatch({ type: "DEPLOY_NEMESIS", playerId: pid })}
        onTriggerSurge={(pid) =>
          onDispatch({ type: "DRAW_AND_REVEAL_ENCOUNTER", actorPlayerId: pid })
        }
        onTriggerQuickstrike={(pid, minionUid) =>
          onDispatch({ type: "ACTIVATE_MINION", ownerPlayerId: pid, cardUid: minionUid })
        }
        onTriggerVillainAttack={(pid) =>
          onDispatch({ type: "VILLAIN_ACTIVATE", targetPlayerId: pid, forceKind: "attack" })
        }
        onTriggerVillainScheme={(pid) =>
          onDispatch({ type: "VILLAIN_ACTIVATE", targetPlayerId: pid, forceKind: "scheme" })
        }
        onCancelWithInterrupt={(payload) =>
          onDispatch({ type: "CANCEL_REVEALED_ENCOUNTER", ...payload })
        }
        onInspectCard={(c) => setModalCard(c)}
      />

      {/* IDENTITY ACTIVE ABILITY / PEEK / SEARCH MODAL */}
      <IdentityAbilityModal
        state={state}
        catalog={catalog}
        canControl={canControl}
        onResolve={(payload) => onDispatch({ type: "RESOLVE_IDENTITY_MODAL", ...payload })}
        onCancel={() => onDispatch({ type: "CANCEL_IDENTITY_MODAL" })}
        onInspect={(c) => setModalCard(c)}
      />

      {/* CARD INSPECTOR MODAL */}
      <CardInspectorModal
        card={modalCard}
        linkedCard={
          modalCard?.linked_to_code ? catalog.byCode.get(modalCard.linked_to_code) : undefined
        }
        onClose={() => setModalCard(null)}
      />

      {/* CAMPAIGN LOG & EVIDENCE BOARD MODAL */}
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
