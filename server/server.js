// ============================================
// server.js - The Brain of the Game!
// This file runs on the computer and manages
// all the players and game rooms.
// ============================================

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const path = require("path");

// --- Setup Express App ---
const app = express();
app.use(cors()); // Allow requests from any website (needed for development)
app.use(express.json());

// Serve the client folder as static files
app.use(express.static(path.join(__dirname, "../client")));

// --- Create HTTP server and attach Socket.io ---
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*", // Allow connections from anywhere
    methods: ["GET", "POST"],
  },
});

// ============================================
// GAME DATA STORAGE
// We store all active game rooms in memory.
// rooms = { roomId: { ...roomData } }
// ============================================
const rooms = {};

// ============================================
// GAME LOGIC HELPERS
// ============================================

/**
 * Check if the current board has a winner.
 * Returns the winning symbol ('X' or 'O') or null.
 * Also returns which cells form the winning line.
 */
function checkWinner(board) {
  // All possible winning combinations (indices of the 9 cells)
  const winPatterns = [
    [0, 1, 2], // Top row
    [3, 4, 5], // Middle row
    [6, 7, 8], // Bottom row
    [0, 3, 6], // Left column
    [1, 4, 7], // Middle column
    [2, 5, 8], // Right column
    [0, 4, 8], // Diagonal top-left to bottom-right
    [2, 4, 6], // Diagonal top-right to bottom-left
  ];

  for (const pattern of winPatterns) {
    const [a, b, c] = pattern;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line: pattern };
    }
  }
  return null; // No winner yet
}

/**
 * Check if all 9 cells are filled (draw condition).
 */
function isBoardFull(board) {
  return board.every((cell) => cell !== null);
}

/**
 * Create a fresh, empty game board.
 * The board is an array of 9 cells, all starting as null.
 */
function createEmptyBoard() {
  return Array(9).fill(null);
}

/**
 * Generate a random 6-character room ID like "ABC123"
 */
function generateRoomId() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let id = "";
  for (let i = 0; i < 6; i++) {
    id += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return id;
}

// ============================================
// SOCKET.IO EVENT HANDLERS
// This is where we listen for player actions!
// ============================================

io.on("connection", (socket) => {
  console.log(`✅ Player connected: ${socket.id}`);

  // -------------------------------------------------------
  // EVENT: Player wants to CREATE a new room
  // -------------------------------------------------------
  socket.on("create_room", ({ playerName }) => {
    // Keep generating IDs until we find one that's not taken
    let roomId = generateRoomId();
    while (rooms[roomId]) {
      roomId = generateRoomId();
    }

    // Build the room object
    rooms[roomId] = {
      id: roomId,
      players: [
        { id: socket.id, name: playerName, symbol: "X", score: 0 },
      ],
      board: createEmptyBoard(),
      currentTurn: "X", // X always goes first
      gameActive: false, // Game starts when 2nd player joins
      round: 1,
      maxRounds: 5, // Best of 5
      chat: [], // Store chat messages
    };

    // Make this socket "join" the room (Socket.io rooms feature)
    socket.join(roomId);
    socket.roomId = roomId; // Remember which room this socket is in

    console.log(`🏠 Room created: ${roomId} by ${playerName}`);

    // Tell the player their room was created
    socket.emit("room_created", {
      roomId,
      player: rooms[roomId].players[0],
    });
  });

  // -------------------------------------------------------
  // EVENT: Player wants to JOIN an existing room
  // -------------------------------------------------------
  socket.on("join_room", ({ roomId, playerName }) => {
    const room = rooms[roomId];

    // Check if room exists
    if (!room) {
      socket.emit("error_message", { message: "❌ Room not found! Check the Room ID." });
      return;
    }

    // Check if room is full (max 2 players)
    if (room.players.length >= 2) {
      socket.emit("error_message", { message: "❌ Room is full! Try another room." });
      return;
    }

    // Add the second player (they get 'O')
    const newPlayer = { id: socket.id, name: playerName, symbol: "O", score: 0 };
    room.players.push(newPlayer);
    room.gameActive = true; // Game can now start!

    socket.join(roomId);
    socket.roomId = roomId;

    console.log(`🎮 ${playerName} joined room: ${roomId}`);

    // Tell the joining player their info
    socket.emit("room_joined", {
      roomId,
      player: newPlayer,
      opponent: room.players[0],
    });

    // Tell EVERYONE in the room the game is starting
    io.to(roomId).emit("game_start", {
      board: room.board,
      players: room.players,
      currentTurn: room.currentTurn,
      round: room.round,
    });
  });

  // -------------------------------------------------------
  // EVENT: A player makes a move
  // -------------------------------------------------------
  socket.on("make_move", ({ cellIndex }) => {
    const roomId = socket.roomId;
    const room = rooms[roomId];

    // Validate: room must exist
    if (!room || !room.gameActive) return;

    // Find which player made this move
    const player = room.players.find((p) => p.id === socket.id);
    if (!player) return;

    // Validate: it must be THIS player's turn
    if (player.symbol !== room.currentTurn) {
      socket.emit("error_message", { message: "⏳ Wait for your turn!" });
      return;
    }

    // Validate: the cell must be empty
    if (room.board[cellIndex] !== null) {
      socket.emit("error_message", { message: "❌ That cell is already taken!" });
      return;
    }

    // ✅ Valid move! Place the symbol on the board
    room.board[cellIndex] = player.symbol;

    // Check for a winner
    const result = checkWinner(room.board);

    if (result) {
      // 🏆 We have a winner!
      room.gameActive = false;

      // Find the winning player and add to their score
      const winningPlayer = room.players.find((p) => p.symbol === result.winner);
      winningPlayer.score += 1;

      console.log(`🏆 Winner: ${winningPlayer.name} in room ${roomId}`);

      io.to(roomId).emit("game_over", {
        board: room.board,
        winner: winningPlayer,
        winningLine: result.line,
        players: room.players,
        reason: "win",
      });

    } else if (isBoardFull(room.board)) {
      // 🤝 It's a draw!
      room.gameActive = false;
      console.log(`🤝 Draw in room ${roomId}`);

      io.to(roomId).emit("game_over", {
        board: room.board,
        winner: null,
        winningLine: [],
        players: room.players,
        reason: "draw",
      });

    } else {
      // Game continues — switch turns
      room.currentTurn = room.currentTurn === "X" ? "O" : "X";

      io.to(roomId).emit("board_updated", {
        board: room.board,
        currentTurn: room.currentTurn,
        lastMove: cellIndex,
      });
    }
  });

  // -------------------------------------------------------
  // EVENT: A player wants to restart the game
  // -------------------------------------------------------
  socket.on("request_restart", () => {
    const roomId = socket.roomId;
    const room = rooms[roomId];
    if (!room) return;

    const player = room.players.find((p) => p.id === socket.id);
    if (!player) return;

    // Tell the OTHER player that this player wants to restart
    socket.to(roomId).emit("restart_requested", { by: player.name });
  });

  socket.on("accept_restart", () => {
    const roomId = socket.roomId;
    const room = rooms[roomId];
    if (!room || room.players.length < 2) return;

    // Reset the board and start a new round
    room.board = createEmptyBoard();
    room.currentTurn = "X";
    room.gameActive = true;
    room.round += 1;

    console.log(`🔄 Game restarted in room ${roomId}, round ${room.round}`);

    io.to(roomId).emit("game_restarted", {
      board: room.board,
      currentTurn: room.currentTurn,
      players: room.players,
      round: room.round,
    });
  });

  // -------------------------------------------------------
  // EVENT: Chat message sent
  // -------------------------------------------------------
  socket.on("chat_message", ({ message }) => {
    const roomId = socket.roomId;
    const room = rooms[roomId];
    if (!room) return;

    const player = room.players.find((p) => p.id === socket.id);
    if (!player) return;

    // Limit message length
    const safeMessage = message.trim().slice(0, 200);
    if (!safeMessage) return;

    const chatEntry = {
      playerName: player.name,
      symbol: player.symbol,
      message: safeMessage,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    room.chat.push(chatEntry);

    // Broadcast to everyone in the room
    io.to(roomId).emit("new_chat_message", chatEntry);
  });

  // -------------------------------------------------------
  // EVENT: Player disconnects (closes tab, loses internet)
  // -------------------------------------------------------
  socket.on("disconnect", () => {
    console.log(`❌ Player disconnected: ${socket.id}`);

    const roomId = socket.roomId;
    if (!roomId || !rooms[roomId]) return;

    const room = rooms[roomId];
    const disconnectedPlayer = room.players.find((p) => p.id === socket.id);

    // Notify the other player
    if (disconnectedPlayer) {
      socket.to(roomId).emit("opponent_left", {
        playerName: disconnectedPlayer.name,
      });
    }

    // Clean up the room
    delete rooms[roomId];
    console.log(`🗑️ Room ${roomId} deleted`);
  });
});

// ============================================
// START THE SERVER
// ============================================
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Server is running at http://localhost:${PORT}`);
  console.log(`   Open this URL in your browser to play!`);
});
