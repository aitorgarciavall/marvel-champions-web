"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Users,
  Swords,
  BookOpen,
  Sparkles,
  Loader2,
  ArrowRight,
  Globe,
  Shield,
  GraduationCap,
  Play,
  Layers,
  History,
  Trash2,
} from "lucide-react";
import type { CardData, CustomSavedDeck, GameState } from "@/types/marvel";
import { buildCatalogIndex } from "@/lib/cards";
import {
  applyGameAction,
  createInitialGameState,
  uid,
  type GameAction,
} from "@/lib/gameEngine";
import {
  connectToRoom,
  generateRoomCode,
  type RoomConnection,
} from "@/lib/multiplayer";
import {
  deleteSavedGame,
  listSavedGames,
  type SavedGameSlot,
} from "@/lib/saveGames";
import { CardBrowser } from "@/components/CardBrowser";
import { DeckBuilder } from "@/components/DeckBuilder";
import { GameLobby } from "@/components/GameLobby";
import { GameTable } from "@/components/GameTable";
import { TutorialModal } from "@/components/TutorialModal";

type ViewMode = "home" | "browser" | "deckbuilder" | "room";

export default function HomePage() {
  const [cards, setCards] = useState<CardData[]>([]);
  const [loadingCards, setLoadingCards] = useState(true);
  const [cardsError, setCardsError] = useState<string | null>(null);

  const [view, setView] = useState<ViewMode>("home");
  const [previousView, setPreviousView] = useState<ViewMode>("home");

  const [playerName, setPlayerName] = useState("Jugador 1");
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [myPlayerId, setMyPlayerId] = useState<string>("");

  const [isHost, setIsHost] = useState(true);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [peers, setPeers] = useState<string[]>([]);
  const [connStatus, setConnStatus] = useState<"connecting" | "connected" | "error">("connecting");
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [guidedPractice, setGuidedPractice] = useState(false);
  const [deckBuilderTargetPlayerId, setDeckBuilderTargetPlayerId] = useState<string | null>(null);
  const [savedGames, setSavedGames] = useState<SavedGameSlot[]>([]);

  const connRef = useRef<RoomConnection | null>(null);
  const stateRef = useRef<GameState | null>(null);
  const isHostRef = useRef<boolean>(true);
  const myIdRef = useRef<string>("");
  const playerNameRef = useRef<string>("Jugador 1");

  useEffect(() => {
    stateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    isHostRef.current = isHost;
  }, [isHost]);

  useEffect(() => {
    playerNameRef.current = playerName;
  }, [playerName]);

  // Persistent local player ID
  useEffect(() => {
    let storedId = "";
    let storedName = "";
    try {
      storedId = localStorage.getItem("mc_player_id") || "";
      storedName = localStorage.getItem("mc_player_name") || "";
    } catch {
      // ignore
    }
    if (!storedId) {
      storedId = uid("p");
      try {
        localStorage.setItem("mc_player_id", storedId);
      } catch {
        // ignore
      }
    }
    setMyPlayerId(storedId);
    myIdRef.current = storedId;
    if (storedName) {
      setPlayerName(storedName);
      playerNameRef.current = storedName;
    }
    setSavedGames(listSavedGames());
  }, []);

  // Load all MarvelCDB cards via our Vercel-cached API
  useEffect(() => {
    let active = true;
    fetch("/api/cards")
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data: CardData[]) => {
        if (active) {
          setCards(data);
          setLoadingCards(false);
        }
      })
      .catch((err) => {
        if (active) {
          setCardsError(err instanceof Error ? err.message : "Error carregant cartes");
          setLoadingCards(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const catalog = useMemo(() => buildCatalogIndex(cards), [cards]);
  const catalogRef = useRef(catalog);
  const cardsRef = useRef(cards);
  useEffect(() => {
    catalogRef.current = catalog;
    cardsRef.current = cards;
  }, [catalog, cards]);

  const leaveCurrentRoom = useCallback(() => {
    connRef.current?.leave();
    connRef.current = null;
    setGameState(null);
    setPeers([]);
    setGuidedPractice(false);
    setSavedGames(listSavedGames());
    setView("home");
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("room");
      window.history.replaceState({}, "", url.toString());
    }
  }, []);

  const resumeSavedGame = useCallback(async (slot: SavedGameSlot) => {
    const savedState = slot.state;
    const hostPlayerId = savedState.players[0]?.id ?? myIdRef.current ?? uid("p");
    myIdRef.current = hostPlayerId;
    setMyPlayerId(hostPlayerId);

    connRef.current?.leave();
    setIsHost(true);
    isHostRef.current = true;
    setPeers([]);
    setGuidedPractice(false);
    setGameState(savedState);
    stateRef.current = savedState;
    setView("room");

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("room", savedState.roomId);
      window.history.replaceState({}, "", url.toString());
    }

    try {
      const conn = await connectToRoom(savedState.roomId, {
        onStatusChange: (status) => setConnStatus(status),
        onPeersChange: (peerIds) => {
          setPeers(peerIds);
          if (stateRef.current) conn.sendState(stateRef.current);
        },
        onStateReceived: () => {},
        onActionReceived: (action, fromPeerId) => {
          if (!stateRef.current) return;
          if (action.type === "SEND_CHAT" && action.actor === "__SYNC__") {
            conn.sendState(stateRef.current, fromPeerId);
            return;
          }
          const next = applyGameAction(
            stateRef.current,
            action,
            catalogRef.current,
            cardsRef.current
          );
          setGameState(next);
          stateRef.current = next;
          conn.sendState(next);
        },
      });
      connRef.current = conn;
    } catch (err) {
      console.error("Resume room error:", err);
    }
  }, []);

  const startGuidedPractice = useCallback(() => {
    const pid = myIdRef.current || uid("p");
    myIdRef.current = pid;
    setMyPlayerId(pid);
    const pName = playerNameRef.current.trim() || "Heroi";
    connRef.current?.leave();
    connRef.current = null;
    setIsHost(true);
    isHostRef.current = true;
    setPeers([]);
    setGuidedPractice(true);
    setView("room");

    const initial = createInitialGameState("GUIA", pid, pName);
    const started = applyGameAction(
      initial,
      { type: "START_GAME" },
      catalogRef.current,
      cardsRef.current
    );
    setGameState(started);
    stateRef.current = started;
  }, []);

  const enterRoom = useCallback(
    async (roomId: string, asHost: boolean) => {
      const cleanCode = roomId.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
      if (!cleanCode) return;

      const pid = myIdRef.current || uid("p");
      myIdRef.current = pid;
      setMyPlayerId(pid);

      const pName = playerNameRef.current.trim() || "Heroi";
      try {
        localStorage.setItem("mc_player_name", pName);
      } catch {
        // ignore
      }

      connRef.current?.leave();
      setIsHost(asHost);
      isHostRef.current = asHost;
      setPeers([]);
      setView("room");

      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.set("room", cleanCode);
        window.history.replaceState({}, "", url.toString());
      }

      if (asHost) {
        const initial = createInitialGameState(cleanCode, pid, pName);
        setGameState(initial);
        stateRef.current = initial;
      } else {
        setGameState(null);
        stateRef.current = null;
      }

      try {
        const conn = await connectToRoom(cleanCode, {
          onStatusChange: (status) => setConnStatus(status),
          onPeersChange: (peerIds) => {
            setPeers(peerIds);
            if (isHostRef.current && stateRef.current) {
              // Broadcast latest state to all peers whenever someone connects
              conn.sendState(stateRef.current);
            } else if (!isHostRef.current && peerIds.length > 0) {
              // Guest: request state sync and announce join
              conn.requestSync();
              conn.sendAction({
                type: "JOIN_LOBBY",
                playerId: myIdRef.current,
                name: playerNameRef.current || "Jugador",
              });
            }
          },
          onStateReceived: (incomingState) => {
            if (!isHostRef.current) {
              setGameState(incomingState);
              stateRef.current = incomingState;
            }
          },
          onActionReceived: (action, fromPeerId) => {
            if (!isHostRef.current || !stateRef.current) return;
            if (action.type === "SEND_CHAT" && action.actor === "__SYNC__") {
              conn.sendState(stateRef.current, fromPeerId);
              return;
            }
            const next = applyGameAction(
              stateRef.current,
              action,
              catalogRef.current,
              cardsRef.current
            );
            setGameState(next);
            stateRef.current = next;
            conn.sendState(next);
          },
        });
        connRef.current = conn;
      } catch (err) {
        console.error("Room connection error:", err);
        setConnStatus("error");
      }
    },
    []
  );

  // Auto-detect ?room=XXXXXX in URL
  const autoJoinedRef = useRef(false);
  useEffect(() => {
    if (loadingCards || autoJoinedRef.current || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get("room");
    if (roomParam) {
      autoJoinedRef.current = true;
      setJoinCodeInput(roomParam.toUpperCase());
    }
  }, [loadingCards]);

  const dispatchAction = useCallback((action: GameAction) => {
    if (isHostRef.current) {
      if (!stateRef.current) return;
      const next = applyGameAction(
        stateRef.current,
        action,
        catalogRef.current,
        cardsRef.current
      );
      setGameState(next);
      stateRef.current = next;
      connRef.current?.sendState(next);
    } else {
      connRef.current?.sendAction(action);
    }
  }, []);

  if (loadingCards) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-red-600/20 border border-red-500/40 flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-red-500 animate-spin" />
        </div>
        <div>
          <h1 className="text-xl font-black text-white">Carregant Marvel Champions Web...</h1>
          <p className="text-sm text-slate-400 mt-1">
            Sincronitzant més de 4.700 cartes des de MarvelCDB...
          </p>
        </div>
      </div>
    );
  }

  if (cardsError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-red-400 font-bold">Error carregant la base de dades de cartes: {cardsError}</p>
        <button
          onClick={() => window.location.reload()}
          className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-bold cursor-pointer"
        >
          Tornar a intentar
        </button>
      </div>
    );
  }

  if (view === "browser") {
    return (
      <CardBrowser
        cards={cards}
        catalog={catalog}
        onClose={() => setView(previousView)}
      />
    );
  }

  if (view === "deckbuilder") {
    return (
      <DeckBuilder
        cards={cards}
        catalog={catalog}
        onClose={() => {
          setDeckBuilderTargetPlayerId(null);
          setView(previousView);
        }}
        onApplyDeck={
          deckBuilderTargetPlayerId
            ? (deck: CustomSavedDeck) => {
                dispatchAction({
                  type: "UPDATE_LOBBY_PLAYER",
                  playerId: deckBuilderTargetPlayerId,
                  deckChoice: {
                    heroCode: deck.heroCode,
                    aspect: deck.aspect,
                    deckName: deck.name,
                    marvelcdbId: undefined,
                    slots: deck.slots,
                  },
                });
              }
            : undefined
        }
      />
    );
  }

  if (view === "room") {
    if (!gameState) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center">
          <Loader2 className="w-10 h-10 text-sky-400 animate-spin" />
          <div>
            <h2 className="text-xl font-black text-white">Connectant amb l&apos;amfitrió de la sala...</h2>
            <p className="text-sm text-slate-400 mt-1 max-w-md">
              Assegura&apos;t que l&apos;amfitrió té la sala oberta amb el mateix codi. La connexió P2P WebRTC sol trigar 2–4 segons.
            </p>
          </div>
          <button
            onClick={leaveCurrentRoom}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-bold text-slate-200 cursor-pointer"
          >
            Cancel·lar i tornar
          </button>
        </div>
      );
    }

    if (gameState.status === "playing") {
      return (
        <>
          <GameTable
            state={gameState}
            myPlayerId={myPlayerId}
            isHost={isHost}
            peersCount={peers.length}
            catalog={catalog}
            onDispatch={dispatchAction}
            onOpenBrowser={() => {
              setPreviousView("room");
              setView("browser");
            }}
            onOpenTutorial={() => setTutorialOpen(true)}
            guidedPractice={guidedPractice}
            onDismissPractice={() => setGuidedPractice(false)}
          />
          <TutorialModal
            open={tutorialOpen}
            onClose={() => setTutorialOpen(false)}
            inGame
          />
        </>
      );
    }

    return (
      <>
        <GameLobby
          state={gameState}
          myPlayerId={myPlayerId}
          isHost={isHost}
          peersCount={peers.length}
          connectionStatus={connStatus}
          catalog={catalog}
          onDispatch={dispatchAction}
          onLeave={leaveCurrentRoom}
          onOpenBrowser={() => {
            setPreviousView("room");
            setView("browser");
          }}
          onOpenTutorial={() => setTutorialOpen(true)}
          onOpenDeckBuilder={(pid) => {
            setDeckBuilderTargetPlayerId(pid);
            setPreviousView("room");
            setView("deckbuilder");
          }}
        />
        <TutorialModal
          open={tutorialOpen}
          onClose={() => setTutorialOpen(false)}
          onStartGuidedPractice={startGuidedPractice}
        />
      </>
    );
  }

  // HOME LANDING VIEW
  return (
    <div className="min-h-screen flex flex-col justify-between max-w-6xl mx-auto px-4 py-10">
      <div className="space-y-8">
        {/* Hero Banner */}
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-600/15 border border-red-500/40 text-red-300 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            v1.0 · {cards.length.toLocaleString("ca-ES")} cartes · {catalog.heroes.length} herois ·{" "}
            {catalog.villains.length} vilans
          </div>
          <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-white">
            MARVEL <span className="text-red-500">CHAMPIONS</span>{" "}
            <span className="bg-gradient-to-r from-sky-400 to-amber-300 bg-clip-text text-transparent">
              WEB
            </span>
          </h1>
          <p className="text-slate-400 text-base sm:text-lg leading-relaxed">
            Tauler virtual cooperatiu i multijugador en temps real (1–4 jugadors). Tria qualsevol
            heroi, importa maços directament des de <strong className="text-slate-200">MarvelCDB</strong> i
            enfronta&apos;t a tots els vilans i conjunts modulars des del navegador.
          </p>

          {/* Tutorial & Guided Practice Quick Banner */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              onClick={() => setTutorialOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-emerald-500/45 text-emerald-300 text-sm font-bold shadow cursor-pointer transition"
            >
              <GraduationCap className="w-4 h-4" /> Com funciona? (Tutorial ràpid)
            </button>
            <button
              onClick={startGuidedPractice}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 text-white text-sm font-black shadow-lg shadow-emerald-600/20 cursor-pointer transition"
            >
              <Play className="w-4 h-4 fill-current" /> Partida de Pràctica Guiada (Spider-Man vs Rhino)
            </button>
            <button
              onClick={() => {
                setDeckBuilderTargetPlayerId(null);
                setPreviousView("home");
                setView("deckbuilder");
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600/25 hover:bg-indigo-600/40 border border-indigo-400/50 text-indigo-200 text-sm font-bold cursor-pointer transition"
            >
              <Layers className="w-4 h-4" /> Constructor de Maços
            </button>
          </div>
        </div>

        {/* Player Name Input */}
        <div className="max-w-md mx-auto">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5 text-center">
            El teu nom de jugador
          </label>
          <input
            type="text"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            placeholder="Ex: Aitor"
            className="w-full px-4 py-2.5 rounded-xl bg-slate-900/90 border border-slate-700 text-center text-base font-bold text-white focus:outline-none focus:border-sky-400"
          />
        </div>

        {/* Action Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Create Room */}
          <div className="bg-slate-900/85 border border-red-500/30 rounded-2xl p-6 flex flex-col justify-between gap-5 shadow-xl">
            <div className="space-y-2">
              <div className="w-11 h-11 rounded-xl bg-red-600/20 border border-red-500/40 flex items-center justify-center text-red-400">
                <Swords className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-black text-white">Crear Partida / Sala</h2>
              <p className="text-sm text-slate-400">
                Obre una sala nova per jugar sol, a 2 mans, o comparteix l&apos;enllaç amb fins a 3 amics en temps real.
              </p>
            </div>
            <button
              onClick={() => enterRoom(generateRoomCode(), true)}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-red-600/25 cursor-pointer transition"
            >
              Crear Sala Nova <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Join Room */}
          <div className="bg-slate-900/85 border border-sky-500/30 rounded-2xl p-6 flex flex-col justify-between gap-5 shadow-xl">
            <div className="space-y-2">
              <div className="w-11 h-11 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300">
                <Users className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-black text-white">Unir-se a una Sala</h2>
              <p className="text-sm text-slate-400">
                Introdueix el codi de 6 lletres que t&apos;ha passat el teu amic per entrar al seu tauler.
              </p>
            </div>
            <div className="space-y-2">
              <input
                type="text"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                placeholder="CODI (EX: X7K2P9)"
                maxLength={8}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-center font-mono text-base font-black tracking-widest text-white placeholder-slate-600 focus:outline-none focus:border-sky-400"
              />
              <button
                disabled={joinCodeInput.trim().length < 3}
                onClick={() => enterRoom(joinCodeInput, false)}
                className="w-full py-3 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white font-black text-sm flex items-center justify-center gap-2 cursor-pointer transition"
              >
                Entrar a la Sala <Globe className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Card Explorer */}
          <div className="bg-slate-900/85 border border-amber-500/30 rounded-2xl p-6 flex flex-col justify-between gap-5 shadow-xl">
            <div className="space-y-2">
              <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
                <BookOpen className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-black text-white">Explorador de Cartes</h2>
              <p className="text-sm text-slate-400">
                Cerca entre les {cards.length.toLocaleString("ca-ES")} cartes oficials de MarvelCDB: herois, aliats, vilans i conjunts modulars.
              </p>
            </div>
            <button
              onClick={() => {
                setPreviousView("home");
                setView("browser");
              }}
              className="w-full py-3 px-4 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 font-black text-sm flex items-center justify-center gap-2 cursor-pointer transition"
            >
              Explorar Catàleg <Shield className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Saved Games (Resume) */}
        {savedGames.length > 0 && (
          <div className="bg-slate-900/85 border border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-black text-white flex items-center gap-2">
                <History className="w-4 h-4 text-sky-400" /> Partides Guardades ({savedGames.length})
              </h2>
              <span className="text-xs text-slate-400">
                Pots reprendre qualsevol partida guardada al navegador
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {savedGames.map((slot) => (
                <div
                  key={slot.id}
                  className="flex items-center justify-between gap-3 bg-slate-950/80 border border-slate-800 rounded-xl px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-white truncate">{slot.label}</div>
                    <div className="text-xs text-slate-400 truncate">
                      {slot.heroNames.join(", ")} ·{" "}
                      {new Date(slot.savedAt).toLocaleString("ca-ES", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => resumeSavedGame(slot)}
                      className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-black text-white cursor-pointer"
                    >
                      Reprendre
                    </button>
                    <button
                      onClick={() => setSavedGames(deleteSavedGame(slot.id))}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-900/60 text-slate-400 hover:text-red-200 cursor-pointer"
                      title="Eliminar partida guardada"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <footer className="mt-12 pt-6 border-t border-slate-800/80 text-center text-xs text-slate-500">
        Projecte fan no oficial per jugar a Marvel Champions: The Card Game. Dades i imatges obtingudes de{" "}
        <a
          href="https://marvelcdb.com"
          target="_blank"
          rel="noreferrer"
          className="text-sky-400 hover:underline"
        >
          MarvelCDB
        </a>
        . Multijugador P2P en temps real (WebRTC) preparat per desplegar a Vercel.
      </footer>

      <TutorialModal
        open={tutorialOpen}
        onClose={() => setTutorialOpen(false)}
        onStartGuidedPractice={startGuidedPractice}
      />
    </div>
  );
}
