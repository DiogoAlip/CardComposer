import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import shortid from "shortid";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json());

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: process.env.CLIENT_URL || "*",
    methods: ["GET", "POST"],
  },
});

const SUITS = ["♠", "♥", "♦", "♣"];
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

function createShuffledDeck() {
  const deck = [];
  for (const suit of SUITS) {
    const color = suit === "♥" || suit === "♦" ? "red" : "black";
    for (const rank of RANKS) {
      deck.push({
        suit,
        rank,
        color,
        isFaceUp: false,
        isIt: true,
      });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function dealRoundCards() {
  const cards = createShuffledDeck()
    .slice(0, 16)
    .map((card, index) => ({
      ...card,
      isFaceUp: index % 2 === 0,
    }));

  return {
    player1: {
      FrontRow: cards.slice(0, 4),
      BackRow: cards.slice(4, 8).reverse(),
    },
    player2: {
      FrontRow: cards.slice(8, 12),
      BackRow: cards.slice(12, 16).reverse(),
    },
  };
}

/** @type {Map<string, any>} */
const rooms = new Map();

function buildPlayerView(room, playerIndex) {
  const self = room.players[playerIndex];
  const opponent = room.players[playerIndex === 0 ? 1 : 0];

  return {
    roomKey: room.roomKey,
    round: room.round,
    isHost: self.isHost,
    playerName: self.name,
    myCards: self.cards,
    opponentName: opponent ? opponent.name : null,
    opponentCards: opponent ? opponent.cards : room.reservedPlayer2Cards,
    opponentConnected: Boolean(opponent),
    opponentSubmitted: opponent ? opponent.submitted : false,
    hasSubmitted: self.submitted,
  };
}

function emitRoomState(room) {
  room.players.forEach((player, index) => {
    io.to(player.socketId).emit("room-state", buildPlayerView(room, index));
  });
}

app.get("/roomkey", (req, res) => {
  let roomKey = shortid.generate();
  while (rooms.has(roomKey)) {
    roomKey = shortid.generate();
  }
  res.json({ roomKey });
});

app.get("/room/:roomKey", (req, res) => {
  const { roomKey } = req.params;
  const room = rooms.get(roomKey);
  if (!room) {
    return res.status(404).json({ exists: false, isFull: false, playerCount: 0 });
  }
  return res.json({
    exists: true,
    isFull: room.players.length >= 2,
    playerCount: room.players.length,
  });
});

io.on("connection", (socket) => {
  socket.on("create-room", ({ roomKey, playerName }, callback) => {
    const key = (roomKey || shortid.generate()).trim();
    const name = (playerName || "Host").trim() || "Host";

    if (rooms.has(key)) {
      const existing = rooms.get(key);
      if (existing.players.length >= 2) {
        callback?.({ ok: false, error: "La sala ya existe y está llena" });
        return;
      }
      // If room exists with 1 player and same name/reconnect, allow or reject
      callback?.({ ok: false, error: "La sala ya existe" });
      return;
    }

    const dealt = dealRoundCards();
    const room = {
      roomKey: key,
      round: 1,
      reservedPlayer2Cards: dealt.player2,
      players: [
        {
          socketId: socket.id,
          name,
          isHost: true,
          cards: dealt.player1,
          submitted: false,
          submittedCards: null,
          submittedCode: null,
        },
      ],
    };

    rooms.set(key, room);
    socket.join(key);

    const view = buildPlayerView(room, 0);
    callback?.({ ok: true, ...view });
    emitRoomState(room);
  });

  socket.on("join-room", ({ roomKey, playerName }, callback) => {
    const key = (roomKey || "").trim();
    const name = (playerName || "Invitado").trim() || "Invitado";
    const room = rooms.get(key);

    if (!room) {
      callback?.({ ok: false, error: "Sala no encontrada" });
      return;
    }

    const existingIdx = room.players.findIndex((p) => p.socketId === socket.id);
    if (existingIdx !== -1) {
      const view = buildPlayerView(room, existingIdx);
      callback?.({ ok: true, ...view });
      return;
    }

    if (room.players.length >= 2) {
      callback?.({ ok: false, error: "La sala está llena" });
      return;
    }

    room.players.push({
      socketId: socket.id,
      name,
      isHost: false,
      cards: room.reservedPlayer2Cards,
      submitted: false,
      submittedCards: null,
      submittedCode: null,
    });

    socket.join(key);
    const view = buildPlayerView(room, 1);
    callback?.({ ok: true, ...view });
    emitRoomState(room);
  });

  socket.on("submit-round", ({ roomKey, cards, code }, callback) => {
    const room = rooms.get(roomKey);
    if (!room) {
      callback?.({ ok: false, error: "Sala no encontrada" });
      return;
    }

    const playerIndex = room.players.findIndex((p) => p.socketId === socket.id);
    if (playerIndex === -1) {
      callback?.({ ok: false, error: "No perteneces a esta sala" });
      return;
    }

    const player = room.players[playerIndex];
    player.submitted = true;
    player.submittedCards = {
      FrontRow: cards?.FrontRow || [],
      BackRow: cards?.BackRow || [],
    };
    player.submittedCode = code || { mapFunctions: [], filterFunction: "none" };

    callback?.({ ok: true });

    const opponentIndex = playerIndex === 0 ? 1 : 0;
    const opponent = room.players[opponentIndex];

    if (opponent && opponent.submitted) {
      room.players.forEach((p, idx) => {
        const opp = room.players[idx === 0 ? 1 : 0];
        io.to(p.socketId).emit("round-resolved", {
          round: room.round,
          myCards: p.submittedCards,
          myCode: p.submittedCode,
          opponentCards: opp.submittedCards,
          opponentCode: opp.submittedCode,
        });
      });

      room.players.forEach((p) => {
        p.submitted = false;
        p.submittedCards = null;
        p.submittedCode = null;
      });
      room.round += 1;
    } else if (opponent) {
      io.to(opponent.socketId).emit("opponent-submitted");
    }
  });

  socket.on("next-round", ({ roomKey }) => {
    const room = rooms.get(roomKey);
    if (!room || room.players.length < 2) return;

    // Only deal fresh cards once per round when first player requests it
    if (room.dealtForRound === room.round) return;
    room.dealtForRound = room.round;

    const dealt = dealRoundCards();
    room.players[0].cards = dealt.player1;
    room.players[1].cards = dealt.player2;
    room.reservedPlayer2Cards = dealt.player2;

    room.players.forEach((player, index) => {
      io.to(player.socketId).emit("round-started", buildPlayerView(room, index));
    });
  });

  const handleLeave = (targetRoomKey) => {
    for (const [key, room] of rooms.entries()) {
      if (targetRoomKey && key !== targetRoomKey) continue;
      const idx = room.players.findIndex((p) => p.socketId === socket.id);
      if (idx === -1) continue;

      room.players.splice(idx, 1);
      socket.leave(key);

      if (room.players.length === 0) {
        rooms.delete(key);
      } else {
        room.players[0].isHost = true;
        room.players[0].submitted = false;
        room.players[0].submittedCards = null;
        room.players[0].submittedCode = null;
        io.to(room.players[0].socketId).emit("opponent-left");
        emitRoomState(room);
      }
    }
  };

  socket.on("leave-room", ({ roomKey } = {}) => {
    handleLeave(roomKey);
  });

  socket.on("disconnect", () => {
    handleLeave();
  });
});

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log(`[CardComposer Server] Running on http://localhost:${PORT}`);
});
