import { use, useEffect, useState } from "react";
import { Navbar } from "~/shared/components/NavBar.ui";
import { useNavigate } from "react-router";
import {
  Bot,
  Mail,
  DoorOpen,
  Clipboard as ClipboardIcon,
  Check,
  ArrowRight,
} from "lucide-react";
import { CardGameMode } from "~/match/components/CardGameMode.ui";
import { Button } from "~/shared/ui/button";
import { Input } from "~/shared/ui/input";
import { difficulty } from "~/player/interfaces/difficulty.type";
import { MultiplayerContext } from "~/match/context/Multiplayer.context";

export default function GameMode() {
  const [gameModeSelected, setGameModeSelected] = useState<string>("");
  const [playerName, setPlayerName] = useState<string>("");
  const [inviteRoomKey, setInviteRoomKey] = useState<string>("");
  const [joinRoomCode, setJoinRoomCode] = useState<string>("");
  const [copied, setCopied] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const navigate = useNavigate();
  const { fetchRoomKey, createRoom, joinRoom, roomKey, leaveRoom } =
    use(MultiplayerContext);

  useEffect(() => {
    if (roomKey) {
      leaveRoom();
    }
  }, []);

  useEffect(() => {
    if (gameModeSelected === "invite" && !inviteRoomKey) {
      fetchRoomKey()
        .then((key) => {
          setInviteRoomKey(key);
          setErrorMsg(null);
        })
        .catch(() => {
          setErrorMsg("No se pudo conectar con el servidor");
        });
    }
  }, [gameModeSelected, inviteRoomKey, fetchRoomKey]);

  const handleGameMode = (gameModeId: string) => {
    return () => {
      setErrorMsg(null);
      setGameModeSelected(gameModeId);
    };
  };

  const cancelGameMode = () => {
    setGameModeSelected("");
    setErrorMsg(null);
  };

  const handleCreateRoom = async () => {
    if (!inviteRoomKey) return;
    setIsSubmitting(true);
    setErrorMsg(null);
    const res = await createRoom(inviteRoomKey, playerName.trim() || "Jugador 1");
    setIsSubmitting(false);
    if (res.ok) {
      navigate(`/play/room/${inviteRoomKey}`);
    } else {
      setErrorMsg(res.error || "No se pudo crear la sala");
    }
  };

  const handleJoinRoom = async () => {
    const code = joinRoomCode.trim();
    if (!code) {
      setErrorMsg("Ingresa un código de invitación");
      return;
    }
    setIsSubmitting(true);
    setErrorMsg(null);
    const res = await joinRoom(code, playerName.trim() || "Jugador 2");
    setIsSubmitting(false);
    if (res.ok) {
      navigate(`/play/room/${code}`);
    } else {
      setErrorMsg(res.error || "No se pudo unir a la sala");
    }
  };

  const gameModes = [
    {
      id: "vs-computer",
      title: "Solo",
      description:
        "Desafía al Bot y demuestra tu dominio de la programación funcional",
      icon: Bot,
      avaible: true,
      children: (
        <div className="flex flex-row-reverse gap-2">
          <Button
            className="w-28 text-white border-primary bg-black/50 hover:bg-black/30"
            onClick={() => navigate(`/play/vs-computer/${difficulty.advanced}`)}
          >
            Avanzado
          </Button>
          <Button
            className="w-28 text-white border-primary bg-black/50 hover:bg-black/30"
            onClick={() => navigate(`/play/vs-computer/${difficulty.normal}`)}
          >
            Normal
          </Button>
          <Button
            className="w-28 text-white border-primary bg-black/50 hover:bg-black/30"
            onClick={() => navigate(`/play/vs-computer/${difficulty.easy}`)}
          >
            Facil
          </Button>
        </div>
      ),
    },
    {
      id: "invite",
      title: "Invitar jugador",
      description: "Reta a un amigo a jugar mediante un enlace de invitación",
      icon: Mail,
      avaible: true,
      children: (
        <div className="flex flex-col gap-3 w-full max-w-xs">
          <Input
            placeholder="Tu nombre"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            className="bg-black/80 text-white border-primary text-center focus:border-primary"
          />
          <p className="text-white text-center text-sm">Código de invitación</p>
          <div className="flex flex-row items-center justify-between py-2 px-4 bg-black/50 rounded-lg">
            <p className="text-white font-mono text-sm">
              {inviteRoomKey || "Generando..."}
            </p>
            <button
              type="button"
              className="hover:text-white/70 text-white cursor-pointer"
              onClick={() => {
                if (!inviteRoomKey) return;
                navigator.clipboard.writeText(inviteRoomKey);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
            >
              {copied ? (
                <Check className="h-4 w-4 text-emerald-400" />
              ) : (
                <ClipboardIcon className="h-4 w-4" />
              )}
            </button>
          </div>
          {errorMsg && (
            <p className="text-rose-400 text-xs text-center">{errorMsg}</p>
          )}
          <Button
            type="button"
            disabled={!inviteRoomKey || isSubmitting}
            onClick={handleCreateRoom}
            className="text-center flex flex-row items-center justify-center gap-2 rounded-lg py-2 px-4 bg-black/50 hover:bg-black/30 text-white border border-primary/50"
          >
            <span className="text-[16px] font-bold">
              {isSubmitting ? "Creando sala..." : "Entrar a la Sala"}
            </span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      ),
    },
    {
      id: "join",
      title: "Unirse a partida",
      description:
        "Accede a una partida existente usando un código de invitación compartido",
      icon: DoorOpen,
      avaible: true,
      children: (
        <div className="flex flex-col gap-3 w-full max-w-xs">
          <Input
            placeholder="Tu nombre"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            className="bg-black/80 text-white border-primary text-center focus:border-primary"
          />
          <Input
            placeholder="Código de invitación"
            value={joinRoomCode}
            onChange={(e) => setJoinRoomCode(e.target.value)}
            className="bg-black/80 text-white border-primary text-center focus:border-primary"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                handleJoinRoom();
              }
            }}
          />
          {errorMsg && (
            <p className="text-rose-400 text-xs text-center">{errorMsg}</p>
          )}
          <Button
            type="button"
            disabled={isSubmitting}
            onClick={handleJoinRoom}
            className="text-center flex flex-row items-center justify-center gap-2 rounded-lg py-2 px-4 bg-black/50 hover:bg-black/30 text-white border border-primary/50"
          >
            <span className="text-[16px] font-bold">
              {isSubmitting ? "Uniéndose..." : "Unirse a la Sala"}
            </span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <Navbar />
      <div className="min-h-screen bg-black flex flex-col">
        <main className="flex-1 pt-24 px-4">
          <div className="container mx-auto max-w-6xl">
            <div className="mb-16 text-center">
              <h1 className="text-4xl md:text-5xl font-bold text-white mb-4 text-balance">
                Elije tu modo de juego
              </h1>
              <p className="text-white/70 text-lg max-w-2xl mx-auto">
                Selecciona cómo deseas jugar y comienza tu aventura en
                CardComposer
              </p>
            </div>

            <div
              className={`${gameModeSelected.length ? "flex flex-col justify-center items-center" : "grid md:grid-cols-3 gap-6 mb-12"}`}
            >
              {gameModes.map((mode) => {
                if (gameModeSelected.length && mode.id !== gameModeSelected) {
                  return null;
                }
                return (
                  <CardGameMode
                    mode={mode}
                    gameModeSelected={gameModeSelected}
                    handleGameMode={handleGameMode}
                    cancelGameMode={cancelGameMode}
                    key={mode.id}
                    children={mode.children}
                  />
                );
              })}
            </div>
          </div>
        </main>
      </div>
    </>
  );
}
