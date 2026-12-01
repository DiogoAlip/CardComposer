import { use, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Check, Copy, Loader2, Users, Wifi, WifiOff } from "lucide-react";
import DeckEditor from "~/deck/components/DeckEditor";
import { GameSettingsContext } from "~/match/context/GameSettings.context";
import { MultiplayerContext } from "~/match/context/Multiplayer.context";
import { Button } from "~/shared/ui/button";
import { Input } from "~/shared/ui/input";

export default function PlayMultiplayerRoute() {
  const { room } = useParams();
  const navigate = useNavigate();
  const { setTutorialMode } = use(GameSettingsContext);
  const {
    roomKey,
    opponentName,
    isConnected,
    opponentConnected,
    hasSubmitted,
    opponentSubmitted,
    roomError,
    joinRoom,
    leaveRoom,
  } = use(MultiplayerContext);

  const [copied, setCopied] = useState(false);
  const [joinName, setJoinName] = useState("");
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    setTutorialMode(false);
  }, [setTutorialMode]);

  const handleCopyCode = () => {
    if (!room) return;
    navigator.clipboard.writeText(room);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDirectJoin = async () => {
    if (!room) return;
    setJoining(true);
    await joinRoom(room, joinName.trim() || "Invitado");
    setJoining(false);
  };

  // Direct URL visit without an active room session in context
  if (!roomKey && room) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-zinc-900/90 border border-zinc-800 rounded-xl p-6 flex flex-col gap-4 text-white">
          <div className="flex items-center gap-2 text-primary font-bold text-lg">
            <Users className="w-5 h-5" />
            <span>Unirse a sala {room}</span>
          </div>
          <p className="text-sm text-zinc-400">
            Ingresa tu nombre para conectarte con tu oponente.
          </p>
          <Input
            placeholder="Tu nombre"
            value={joinName}
            onChange={(e) => setJoinName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleDirectJoin();
            }}
            className="bg-black/80 text-white border-zinc-700"
          />
          {roomError && (
            <p className="text-sm text-rose-400 text-center">{roomError}</p>
          )}
          <div className="flex gap-2 justify-end">
            <Button
              variant="outline"
              onClick={() => navigate("/play")}
              className="border-zinc-700 text-zinc-300"
            >
              Volver
            </Button>
            <Button onClick={handleDirectJoin} disabled={joining}>
              {joining ? "Conectando..." : "Entrar a la sala"}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <DeckEditor />
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 bg-zinc-900/90 border border-zinc-800 text-zinc-100 px-4 py-3 rounded-xl shadow-2xl backdrop-blur-md max-w-xs">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-mono">
            {isConnected ? (
              <Wifi className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 text-rose-400" />
            )}
            <span className="text-zinc-400">Sala:</span>
            <span className="text-primary font-bold">{room}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyCode}
              className="text-zinc-400 hover:text-white transition-colors cursor-pointer"
              title="Copiar código de sala"
            >
              {copied ? (
                <Check className="w-4 h-4 text-emerald-400" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                leaveRoom();
                navigate("/play");
              }}
              className="text-xs text-rose-400 hover:text-rose-300 transition-colors cursor-pointer"
            >
              Salir
            </button>
          </div>
        </div>

        <div className="text-xs flex items-center gap-2">
          {opponentConnected ? (
            <span className="text-emerald-400">
              Oponente: {opponentName || "Conectado"}
            </span>
          ) : (
            <span className="text-amber-400 flex items-center gap-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Esperando oponente...
            </span>
          )}
        </div>

        {hasSubmitted && (
          <div className="text-xs text-cyan-400 flex items-center gap-1.5">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Jugada enviada. Esperando al oponente...
          </div>
        )}

        {!hasSubmitted && opponentSubmitted && (
          <div className="text-xs text-emerald-300">
            Tu oponente ya envió su jugada.
          </div>
        )}
      </div>
    </>
  );
}
