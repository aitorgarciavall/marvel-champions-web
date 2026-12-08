import type { CustomSavedDeck, GameState } from "@/types/marvel";

const SAVED_GAMES_KEY = "mc_saved_games_v1";
const CUSTOM_DECKS_KEY = "mc_custom_decks_v1";

export interface SavedGameSlot {
  id: string;
  label: string;
  savedAt: number;
  round: number;
  villainName: string;
  heroNames: string[];
  state: GameState;
}

export function listSavedGames(): SavedGameSlot[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(SAVED_GAMES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGameSnapshot(state: GameState, customLabel?: string): SavedGameSlot {
  const existing = listSavedGames();
  const villainName = state.villain?.setName ?? "Escenari";
  const heroNames = state.players.map((p) => p.name);
  const slotId = `save_${state.roomId}`;
  const slot: SavedGameSlot = {
    id: slotId,
    label: customLabel || `${villainName} · Ronda ${state.round}`,
    savedAt: Date.now(),
    round: state.round,
    villainName,
    heroNames,
    state,
  };
  const next = [slot, ...existing.filter((s) => s.id !== slotId)].slice(0, 10);
  try {
    localStorage.setItem(SAVED_GAMES_KEY, JSON.stringify(next));
  } catch (err) {
    console.warn("Could not save game to localStorage:", err);
  }
  return slot;
}

export function deleteSavedGame(id: string): SavedGameSlot[] {
  const next = listSavedGames().filter((s) => s.id !== id);
  try {
    localStorage.setItem(SAVED_GAMES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function listCustomDecks(): CustomSavedDeck[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CUSTOM_DECKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomDeck(deck: CustomSavedDeck): CustomSavedDeck[] {
  const existing = listCustomDecks();
  const next = [deck, ...existing.filter((d) => d.id !== deck.id)].slice(0, 30);
  try {
    localStorage.setItem(CUSTOM_DECKS_KEY, JSON.stringify(next));
  } catch (err) {
    console.warn("Could not save custom deck:", err);
  }
  return next;
}

export function deleteCustomDeck(id: string): CustomSavedDeck[] {
  const next = listCustomDecks().filter((d) => d.id !== id);
  try {
    localStorage.setItem(CUSTOM_DECKS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
