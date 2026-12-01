import { Outlet } from "react-router";
import { GameRoundProvider } from "~/match/context/GameRound.context";
import { GameSettingsProvider } from "~/match/context/GameSettings.context";
import { MultiplayerProvider } from "~/match/context/Multiplayer.context";

export default function PlayRoute() {
  return (
    <GameSettingsProvider>
      <GameRoundProvider>
        <MultiplayerProvider>
          <Outlet />
        </MultiplayerProvider>
      </GameRoundProvider>
    </GameSettingsProvider>
  );
}
