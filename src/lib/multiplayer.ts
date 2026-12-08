"use client";

import type { GameState } from "@/types/marvel";
import type { GameAction } from "@/lib/gameEngine";

export interface MultiplayerCallbacks {
  onStateReceived: (state: GameState) => void;
  onActionReceived: (action: GameAction, fromPeerId: string) => void;
  onPeersChange: (peerIds: string[]) => void;
  onStatusChange: (status: "connecting" | "connected" | "error", detail?: string) => void;
}

export interface RoomConnection {
  sendState: (state: GameState, targetPeer?: string) => void;
  sendAction: (action: GameAction) => void;
  requestSync: () => void;
  leave: () => void;
  getPeers: () => string[];
}

const APP_ID = "marvel-champions-web-v1-cat";

/**
 * Connects to a serverless real-time P2P WebRTC room via Trystero (MQTT signaling).
 * Zero backend servers required — runs directly on Vercel!
 */
export async function connectToRoom(
  roomId: string,
  callbacks: MultiplayerCallbacks
): Promise<RoomConnection> {
  callbacks.onStatusChange("connecting", "Connectant a la sala multijugador P2P...");

  // Dynamic import so Next.js SSR never executes WebRTC code on server
  const { joinRoom } = await import("trystero/mqtt");

  const room = joinRoom(
    {
      appId: APP_ID,
    },
    roomId.toUpperCase()
  );

  const peers = new Set<string>();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [rawSendState, getState] = room.makeAction<any>("state");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [rawSendAction, getAction] = room.makeAction<any>("action");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [rawRequestSync, getSyncReq] = room.makeAction<any>("sync");

  callbacks.onStatusChange("connected", `Connectat a la sala ${roomId.toUpperCase()}`);

  room.onPeerJoin((peerId) => {
    peers.add(peerId);
    callbacks.onPeersChange(Array.from(peers));
  });

  room.onPeerLeave((peerId) => {
    peers.delete(peerId);
    callbacks.onPeersChange(Array.from(peers));
  });

  getState((payload) => {
    if (payload && typeof payload === "object" && "roomId" in payload) {
      callbacks.onStateReceived(payload as GameState);
    }
  });

  getAction((payload, peerId) => {
    if (payload && typeof payload === "object" && "type" in payload) {
      callbacks.onActionReceived(payload as GameAction, peerId);
    }
  });

  getSyncReq((_payload, peerId) => {
    callbacks.onActionReceived(
      { type: "SEND_CHAT", actor: "__SYNC__", message: peerId },
      peerId
    );
  });

  return {
    sendState(state: GameState, targetPeer?: string) {
      try {
        if (targetPeer) {
          rawSendState(state, targetPeer);
        } else if (peers.size > 0) {
          rawSendState(state);
        }
      } catch (err) {
        console.warn("Error sending state:", err);
      }
    },
    sendAction(action: GameAction) {
      try {
        if (peers.size > 0) {
          rawSendAction(action);
        }
      } catch (err) {
        console.warn("Error sending action:", err);
      }
    },
    requestSync() {
      try {
        if (peers.size > 0) {
          rawRequestSync({ ts: Date.now() });
        }
      } catch {
        // ignore
      }
    },
    leave() {
      try {
        room.leave();
      } catch {
        // ignore
      }
    },
    getPeers() {
      return Array.from(peers);
    },
  };
}

export function generateRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}
