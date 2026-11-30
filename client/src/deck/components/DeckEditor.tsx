import { useCallback, useEffect, useState, memo, use } from "react";
import { useParams } from "react-router";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import DeckLayout from "./DeckLayout";
import { useCardsStore } from "~/deck/store/cards.store";
import { DeckCode } from "@/code-composer/components/DeckCode";
import { GameRoundContext } from "~/match/context/GameRound.context";
import { MultiplayerContext } from "~/match/context/Multiplayer.context";
import { MatchDialog } from "~/match/components/MatchDialog";
import { TutorialPopup } from "~/shared/components/TutorialPopup";

export default memo(function DeckEditor() {
  const { room } = useParams();
  const CardsFromPlayer1 = useCardsStore((state) => state.CardsFromPlayer1);
  const CardsFromPlayer2 = useCardsStore((state) => state.CardsFromPlayer2);
  const shuffleCards = useCardsStore((state) => state.ShuffleCards);
  const [barIcon, setBarIcon] = useState(false);
  const { dialogOpen, setDialogOpen, gameRounds, resetGame } =
    use(GameRoundContext);
  const { requestNextRound } = use(MultiplayerContext);

  const closeBar = useCallback(() => {
    setBarIcon((prev) => !prev);
  }, []);

  const onFinish = useCallback(() => {
    if (room) {
      requestNextRound?.();
    } else {
      shuffleCards();
    }
    setBarIcon(false);
    setDialogOpen(false);
    if (gameRounds.length >= 4) resetGame();
  }, [gameRounds, room, requestNextRound, shuffleCards, setDialogOpen, resetGame]);

  useEffect(() => {
    if (dialogOpen) {
      setBarIcon(true);
    }
  }, [dialogOpen]);

  return (
    <>
      <div className="flex h-screen relative">
        {barIcon && (
          <PanelLeftOpen
            onClick={closeBar}
            className="w-6 h-6 text-primary absolute top-4 left-4 z-20 cursor-pointer"
          />
        )}

        {dialogOpen && (
          <MatchDialog
            onFinish={onFinish}
            CardsFromPlayer1={CardsFromPlayer1}
            CardsFromPlayer2={CardsFromPlayer2}
          />
        )}

        <div
          style={{ width: `${375}px` }}
          className={`overflow-auto absolute lg:relative border-r border-border bg-black/85 p-4 h-full z-10 ${barIcon ? "hidden" : ""}`}
          // custom-scrollbar
        >
          <div className="flex flex-col">
            <div className="flex flex-row gap-4 border-b border-border">
              {barIcon ? (
                <PanelLeftOpen
                  onClick={closeBar}
                  className="w-6 h-6 text-primary cursor-pointer"
                />
              ) : (
                <PanelLeftClose
                  onClick={closeBar}
                  className="w-6 h-6 text-primary cursor-pointer"
                />
              )}
              <h3 className="text-primary font-bold mb-4">Deck Editor</h3>
            </div>
            <DeckCode
              CardsFromPlayer1={CardsFromPlayer1}
              CardsFromPlayer2={CardsFromPlayer2}
            />
          </div>
        </div>
        <div className={`flex-1 ${dialogOpen ? "z-10" : ""}`}>
          <DeckLayout
            CardsFromPlayer1={CardsFromPlayer1}
            CardsFromPlayer2={CardsFromPlayer2}
            showNames={barIcon}
          />
        </div>
      </div>

      {/* Stage 0 - Welcome Tutorial Stage */}
      <TutorialPopup stage={0} />
    </>
  );
});
