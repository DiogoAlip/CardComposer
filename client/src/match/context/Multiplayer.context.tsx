import {
  createContext,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { io, type Socket } from "socket.io-client";
import axios from "axios";
import {
  saveMyDeck,
  saveOpponentDeck,
  syncRoomDecks,
  type PlayerDeck,
} from "~/deck/store/cards.thunk";
import type {
  filterFunctions,
  mapFunctions,
} from "~/code-composer/interfaces/functions.type";

const SERVER_URL = import.meta.env.VITE_SERVER_URL || "http://localhost:3001";

export interface RoundCodePayload {
  mapFunctions: mapFunctions[];
  filterFunction: filterFunctions;
}

export interface RoundResolution {
  round: number;
  myCards: PlayerDeck;
  myCode: RoundCodePayload;
  opponentCards: PlayerDeck;
  opponentCode: RoundCodePayload;
}

interface RoomViewPayload {
  roomKey: string;
  round: number;
  isHost: boolean;
  playerName: string;
  myCards: PlayerDeck;
  opponentName: string | null;
  opponentCards: PlayerDeck;
  opponentConnected: boolean;
  opponentSubmitted: boolean;
  hasSubmitted: boolean;
}

export interface MultiplayerContextValue {
  roomKey: string | null;
  playerName: string;
  opponentName: string | null;
  isHost: boolean;
  isConnected: boolean;
  opponentConnected: boolean;
  hasSubmitted: boolean;
  opponentSubmitted: boolean;
  roomError: string | null;
  lastResolution: RoundResolution | null;
  fetchRoomKey: () => Promise<string>;
  checkRoom: (
    roomKey: string,
  ) => Promise<{ exists: boolean; isFull: boolean; playerCount: number }>;
  createRoom: (
    roomKey: string,
    playerName: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  joinRoom: (
    roomKey: string,
    playerName: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  submitRound: (
    cards: PlayerDeck,
    code: RoundCodePayload,
  ) => Promise<{ ok: boolean; error?: string }>;
  requestNextRound: () => void;
  leaveRoom: () => void;
  clearLastResolution: () => void;
}

export const MultiplayerContext = createContext(
  {} as MultiplayerContextValue,
);

export const MultiplayerProvider = ({ children }: { children: ReactNode }) => {
  const socketRef = useRef<Socket | null>(null);

  const [roomKey, setRoomKey] = useState<string | null>(null);
  const [playerName, setPlayerName] = useState<string>("");
  const [opponentName, setOpponentName] = useState<string | null>(null);
  const [isHost, setIsHost] = useState<boolean>(false);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [opponentConnected, setOpponentConnected] = useState<boolean>(false);
  const [hasSubmitted, setHasSubmitted] = useState<boolean>(false);
  const [opponentSubmitted, setOpponentSubmitted] = useState<boolean>(false);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [lastResolution, setLastResolution] =
    useState<RoundResolution | null>(null);

  const ensureSocket = useCallback(() => {
    if (!socketRef.current) {
      socketRef.current = io(SERVER_URL, {
        autoConnect: true,
        transports: ["websocket", "polling"],
      });
    }
    return socketRef.current;
  }, []);

  useEffect(() => {
    const socket = ensureSocket();

    const onConnect = () => setIsConnected(true);
    const onDisconnect = () => setIsConnected(false);

    const onRoomState = (data: RoomViewPayload) => {
      setRoomKey(data.roomKey);
      setIsHost(data.isHost);
      setPlayerName(data.playerName);
      setOpponentName(data.opponentName);
      setOpponentConnected(data.opponentConnected);
      setOpponentSubmitted(data.opponentSubmitted);
      setHasSubmitted(data.hasSubmitted);
      setRoomError(null);
    };

    const onOpponentSubmitted = () => {
      setOpponentSubmitted(true);
    };

    const onRoundResolved = (data: RoundResolution) => {
      saveOpponentDeck(data.opponentCards);
      saveMyDeck(data.myCards);
      setHasSubmitted(false);
      setOpponentSubmitted(false);
      setLastResolution(data);
    };

    const onRoundStarted = (data: RoomViewPayload) => {
      syncRoomDecks(data.myCards, data.opponentCards);
      setHasSubmitted(false);
      setOpponentSubmitted(false);
      setLastResolution(null);
    };

    const onOpponentLeft = () => {
      setOpponentConnected(false);
      setOpponentName(null);
      setOpponentSubmitted(false);
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("room-state", onRoomState);
    socket.on("opponent-submitted", onOpponentSubmitted);
    socket.on("round-resolved", onRoundResolved);
    socket.on("round-started", onRoundStarted);
    socket.on("opponent-left", onOpponentLeft);

    if (socket.connected) setIsConnected(true);

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("room-state", onRoomState);
      socket.off("opponent-submitted", onOpponentSubmitted);
      socket.off("round-resolved", onRoundResolved);
      socket.off("round-started", onRoundStarted);
      socket.off("opponent-left", onOpponentLeft);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [ensureSocket]);

  const fetchRoomKey = useCallback(async () => {
    const { data } = await axios.get<{ roomKey: string }>(
      `${SERVER_URL}/roomkey`,
    );
    return data.roomKey;
  }, []);

  const checkRoom = useCallback(async (key: string) => {
    try {
      const { data } = await axios.get<{
        exists: boolean;
        isFull: boolean;
        playerCount: number;
      }>(`${SERVER_URL}/room/${encodeURIComponent(key)}`);
      return data;
    } catch {
      return { exists: false, isFull: false, playerCount: 0 };
    }
  }, []);

  const createRoom = useCallback(
    (key: string, name: string) => {
      const socket = ensureSocket();
      return new Promise<{ ok: boolean; error?: string }>((resolve) => {
        socket.emit(
          "create-room",
          { roomKey: key, playerName: name },
          (res: (RoomViewPayload & { ok: true }) | { ok: false; error: string }) => {
            if (!res.ok) {
              setRoomError(res.error);
              resolve({ ok: false, error: res.error });
              return;
            }
            syncRoomDecks(res.myCards, res.opponentCards);
            setRoomKey(res.roomKey);
            setPlayerName(res.playerName);
            setIsHost(true);
            setOpponentName(res.opponentName);
            setOpponentConnected(res.opponentConnected);
            setRoomError(null);
            resolve({ ok: true });
          },
        );
      });
    },
    [ensureSocket],
  );

  const joinRoom = useCallback(
    (key: string, name: string) => {
      const socket = ensureSocket();
      return new Promise<{ ok: boolean; error?: string }>((resolve) => {
        socket.emit(
          "join-room",
          { roomKey: key, playerName: name },
          (res: (RoomViewPayload & { ok: true }) | { ok: false; error: string }) => {
            if (!res.ok) {
              setRoomError(res.error);
              resolve({ ok: false, error: res.error });
              return;
            }
            syncRoomDecks(res.myCards, res.opponentCards);
            setRoomKey(res.roomKey);
            setPlayerName(res.playerName);
            setIsHost(false);
            setOpponentName(res.opponentName);
            setOpponentConnected(res.opponentConnected);
            setRoomError(null);
            resolve({ ok: true });
          },
        );
      });
    },
    [ensureSocket],
  );

  const submitRound = useCallback(
    (cards: PlayerDeck, code: RoundCodePayload) => {
      const socket = ensureSocket();
      return new Promise<{ ok: boolean; error?: string }>((resolve) => {
        if (!roomKey) {
          resolve({ ok: false, error: "No estás conectado a una sala" });
          return;
        }
        socket.emit(
          "submit-round",
          { roomKey, cards, code },
          (res: { ok: boolean; error?: string }) => {
            if (res.ok) {
              setHasSubmitted(true);
            }
            resolve(res);
          },
        );
      });
    },
    [ensureSocket, roomKey],
  );

  const requestNextRound = useCallback(() => {
    if (!roomKey) return;
    ensureSocket().emit("next-round", { roomKey });
  }, [ensureSocket, roomKey]);

  const leaveRoom = useCallback(() => {
    if (roomKey && socketRef.current) {
      socketRef.current.emit("leave-room", { roomKey });
    }
    setRoomKey(null);
    setOpponentName(null);
    setIsHost(false);
    setOpponentConnected(false);
    setHasSubmitted(false);
    setOpponentSubmitted(false);
    setRoomError(null);
    setLastResolution(null);
  }, [roomKey]);

  const clearLastResolution = useCallback(() => {
    setLastResolution(null);
  }, []);

  return (
    <MultiplayerContext
      value={{
        roomKey,
        playerName,
        opponentName,
        isHost,
        isConnected,
        opponentConnected,
        hasSubmitted,
        opponentSubmitted,
        roomError,
        lastResolution,
        fetchRoomKey,
        checkRoom,
        createRoom,
        joinRoom,
        submitRound,
        requestNextRound,
        leaveRoom,
        clearLastResolution,
      }}
    >
      {children}
    </MultiplayerContext>
  );
};
