import type { Card } from "@/deck/interfaces/card.interface";
import { useCardsStore } from "./cards.store";

export interface PlayerDeck {
    FrontRow: Card[];
    BackRow: Card[];
}

export const startGame = () => {
    
}

export const syncRoomDecks = (myCards: PlayerDeck, opponentCards: PlayerDeck) => {
    useCardsStore.setState({
        CardsFromPlayer1: {
            FrontRow: opponentCards.FrontRow,
            BackRow: opponentCards.BackRow,
        },
        CardsFromPlayer2: {
            FrontRow: myCards.FrontRow,
            BackRow: myCards.BackRow,
        },
        InitialCardsFromPlayer1: {
            FrontRow: opponentCards.FrontRow,
            BackRow: opponentCards.BackRow,
        },
        InitialCardsFromPlayer2: {
            FrontRow: myCards.FrontRow,
            BackRow: myCards.BackRow,
        },
    });
};

export const saveOpponentDeck = (opponentCards: PlayerDeck) => {
    const SetCardsInOnePlayer = useCardsStore.getState().SetCardsInOnePlayer;
    SetCardsInOnePlayer(1, opponentCards.FrontRow, opponentCards.BackRow);
};

export const saveMyDeck = (myCards: PlayerDeck) => {
    const SetCardsInOnePlayer = useCardsStore.getState().SetCardsInOnePlayer;
    SetCardsInOnePlayer(2, myCards.FrontRow, myCards.BackRow);
};

type FlipAction = 
  | { flip: boolean; alternate?: never } 
  | { flip?: never; alternate: boolean };

export const flipFrontDeckCards = (player: 1 | 2, { flip, alternate }: FlipAction) => {
    const SetCardsInOnePlayer = useCardsStore.getState().SetCardsInOnePlayer;
    const CardsFromPlayer1 = useCardsStore.getState().CardsFromPlayer1;
    const CardsFromPlayer2= useCardsStore.getState().CardsFromPlayer2;
    const FrontRow = player === 1 ? CardsFromPlayer1.FrontRow : CardsFromPlayer2.FrontRow;
    const newFront = FrontRow.map(
        (card) => ({
            ...card,
            isFaceUp: (alternate ? !card.isFaceUp : flip) ?? card.isFaceUp,
        })
    );
    SetCardsInOnePlayer(player, newFront);
}

export const extractByFlip = (player: 1 | 2, flip: boolean) => {
    const SetCardsInOnePlayer = useCardsStore.getState().SetCardsInOnePlayer;
    const CardsFromPlayer1 = useCardsStore.getState().CardsFromPlayer1;
    const CardsFromPlayer2= useCardsStore.getState().CardsFromPlayer2;
    const FrontRow = player === 1 ? CardsFromPlayer1.FrontRow : CardsFromPlayer2.FrontRow;
    const newFront = FrontRow.map(
        (card) => ({
            ...card,
            isIt: card.isFaceUp === flip,
        })
    );
    SetCardsInOnePlayer(player, newFront);
}

export const extractByColor = (player: 1 | 2, color: "black" | "red") => {
    const SetCardsInOnePlayer = useCardsStore.getState().SetCardsInOnePlayer;
    const CardsFromPlayer1 = useCardsStore.getState().CardsFromPlayer1;
    const CardsFromPlayer2= useCardsStore.getState().CardsFromPlayer2;
    const FrontRow = player === 1 ? CardsFromPlayer1.FrontRow : CardsFromPlayer2.FrontRow;
    const newFront = FrontRow.map(
        (card) => ({
            ...card,
            isIt: card.color === color,
        })
    );
    SetCardsInOnePlayer(player, newFront);
}

export const resetCode = () => {
    const SetInitialState = useCardsStore.getState().SetInitialState;
    SetInitialState(2);
}