// ============================================
// game.js — The Frontend Game Logic!
// This file runs in the browser and talks to
// the server using Socket.io.
// ============================================

// ============================================
// 1. CONNECT TO THE SERVER
// ============================================

// Connect to the server. When deployed, this auto-detects the right URL.
// During development it connects to localhost:3000
const socket = io();

// ============================================
// 2. GET HTML ELEMENTS (things we'll change)
// ============================================

// Screens
const lobbyScreen   = document.getElementById('lobby-screen');
const waitingScreen = document.getElementById('waiting-screen');
const gameScreen    = document.getElementById('game-screen');

// Lobby inputs & buttons
const playerNameInput = document.getElementById('player-name-input');
const createRoomBtn   = document.getElementById('create-room-btn');
const roomIdInput     = document.getElementById('room-id-input');
const joinRoomBtn     = document.getElementById('join-room-btn');
const lobbyError      = document.getElementById('lobby-error');

// Waiting screen
const waitingRoomId  = document.getElementById('waiting-room-id');
const copyRoomIdBtn  = document.getElementById('copy-room-id-btn');

// Game screen elements
const gameBoard      = document.getElementById('game-board');
const statusBanner   = document.getElementById('status-banner');
const winOverlay     = document.getElementById('win-overlay');
const winMessage     = document.getElementById('win-message');
const restartBtn     = document.getElementById('restart-btn');
const leaveBtn       = document.getElementById('leave-btn');
const roundNum       = document.getElementById('round-num');
const gameRoomId     = document.getElementById('game-room-id');

// Scoreboard
const playerNameX    = document.getElementById('player-name-x');
const playerNameO    = document.getElementById('player-name-o');
const playerScoreX   = document.getElementById('player-score-x');
const playerScoreO   = document.getElementById('player-score-o');
const playerCardX    = document.getElementById('player-card-x');
const playerCardO    = document.getElementById('player-card-o');

// Chat
const chatMessages   = document.getElementById('chat-messages');
const chatInput      = document.getElementById('chat-input');
const chatSendBtn    = document.getElementById('chat-send-btn');

// ============================================
// 3. GAME STATE (what we remember locally)
// ============================================
let myPlayer       = null;   // { id, name, symbol, score }
let opponentPlayer = null;   // same structure
let myRoomId       = null;
let currentTurn    = 'X';
let gameActive     = false;
let pendingRestart = false;  // waiting for opponent to accept restart

// ============================================
// 4. SOUND EFFECTS (using Web Audio API)
//    No files needed — generated in code!
// ============================================
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;

function getAudio() {
  if (!audioCtx) audioCtx = new AudioCtx();
  return audioCtx;
}

/**
 * Play a short beep sound.
 * type: 'place', 'win', 'draw', 'invalid', 'chat'
 */
function playSound(type) {
  try {
    const ctx = getAudio();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const configs = {
      place:   { freq: 440, type: 'sine',     dur: 0.08, vol: 0.15 },
      win:     { freq: 600, type: 'triangle', dur: 0.5,  vol: 0.2  },
      draw:    { freq: 300, type: 'sawtooth', dur: 0.3,  vol: 0.1  },
      invalid: { freq: 150, type: 'square',   dur: 0.1,  vol: 0.1  },
      chat:    { freq: 880, type: 'sine',     dur: 0.06, vol: 0.08 },
    };

    const c = configs[type] || configs.place;
    osc.type = c.type;
    osc.frequency.setValueAtTime(c.freq, ctx.currentTime);
    gain.gain.setValueAtTime(c.vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + c.dur);

    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + c.dur);

    // Extra notes for win sound
    if (type === 'win') {
      [1.25, 1.5].forEach((mult, i) => {
        const o2 = ctx.createOscillator();
        const g2 = ctx.createGain();
        o2.connect(g2); g2.connect(ctx.destination);
        o2.type = 'triangle';
        o2.frequency.setValueAtTime(c.freq * mult, ctx.currentTime + (i+1)*0.15);
        g2.gain.setValueAtTime(0.15, ctx.currentTime + (i+1)*0.15);
        g2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (i+1)*0.15 + 0.4);
        o2.start(ctx.currentTime + (i+1)*0.15);
        o2.stop(ctx.currentTime + (i+1)*0.15 + 0.4);
      });
    }
  } catch(e) {
    // Some browsers block audio until user interaction — that's okay!
  }
}

// ============================================
// 5. CONFETTI ANIMATION
// ============================================
function launchConfetti() {
  const colors = ['#ff6b6b', '#4ecdc4', '#ffd93d', '#a8edea', '#fed6e3'];
  for (let i = 0; i < 60; i++) {
    const piece = document.createElement('div');
    piece.classList.add('confetti-piece');
    piece.style.left = Math.random() * 100 + 'vw';
    piece.style.top = '-20px';
    piece.style.background = colors[Math.floor(Math.random() * colors.length)];
    piece.style.width  = (Math.random() * 10 + 6) + 'px';
    piece.style.height = (Math.random() * 10 + 6) + 'px';
    piece.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
    piece.style.animationDuration = (Math.random() * 2 + 1.5) + 's';
    piece.style.animationDelay = Math.random() * 0.8 + 's';
    document.body.appendChild(piece);
    // Remove after animation
    piece.addEventListener('animationend', () => piece.remove());
  }
}

// ============================================
// 6. SCREEN MANAGEMENT
// ============================================
function showScreen(screenEl) {
  [lobbyScreen, waitingScreen, gameScreen].forEach(s => s.classList.remove('active'));
  screenEl.classList.add('active');
}

// ============================================
// 7. BOARD RENDERING
// ============================================

/**
 * Build the 9 cell divs inside the board.
 * Called once when game starts.
 */
function buildBoard() {
  gameBoard.innerHTML = ''; // Clear old board
  for (let i = 0; i < 9; i++) {
    const cell = document.createElement('div');
    cell.classList.add('cell');
    cell.dataset.index = i;
    cell.addEventListener('click', () => onCellClick(i));
    gameBoard.appendChild(cell);
  }
}

/**
 * Update the board display from the current board array.
 * board = ['X', null, 'O', ...] (9 items)
 */
function renderBoard(board, winningLine = []) {
  const cells = gameBoard.querySelectorAll('.cell');
  cells.forEach((cell, i) => {
    cell.innerHTML = '';       // Clear
    cell.className = 'cell';   // Reset classes

    if (board[i]) {
      cell.classList.add('taken');
      const span = document.createElement('span');
      span.classList.add(board[i] === 'X' ? 'symbol-x' : 'symbol-o');
      span.textContent = board[i];
      cell.appendChild(span);
    }

    if (winningLine.includes(i)) {
      cell.classList.add('winning');
    }

    if (!gameActive || board[i]) {
      cell.classList.add('disabled');
    }
  });
}

// ============================================
// 8. STATUS BANNER UPDATES
// ============================================
function setStatus(text, type = '') {
  statusBanner.textContent = text;
  statusBanner.className = 'status-banner ' + type;
}

// ============================================
// 9. SCOREBOARD UPDATES
// ============================================
function updateScoreboard(players) {
  players.forEach(p => {
    if (p.symbol === 'X') {
      playerNameX.textContent = p.name;
      playerScoreX.textContent = p.score;
    } else {
      playerNameO.textContent = p.name;
      playerScoreO.textContent = p.score;
    }
  });
}

/**
 * Highlight whose turn it is with a glowing card
 */
function updateTurnIndicator(turn) {
  playerCardX.classList.toggle('active-turn', turn === 'X');
  playerCardO.classList.toggle('active-turn', turn === 'O');
}

// ============================================
// 10. PLAYER INPUT VALIDATION
// ============================================
function getPlayerName() {
  const name = playerNameInput.value.trim();
  if (!name) {
    showLobbyError('Please enter your name first!');
    playerNameInput.focus();
    return null;
  }
  return name;
}

function showLobbyError(msg) {
  lobbyError.textContent = msg;
  lobbyError.classList.remove('hidden');
  setTimeout(() => lobbyError.classList.add('hidden'), 4000);
}

// ============================================
// 11. BUTTON EVENT LISTENERS
// ============================================

// --- Create Room ---
createRoomBtn.addEventListener('click', () => {
  const name = getPlayerName();
  if (!name) return;
  socket.emit('create_room', { playerName: name });
});

// Also trigger on Enter key in name input
playerNameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') createRoomBtn.click();
});

// --- Join Room ---
joinRoomBtn.addEventListener('click', () => {
  const name = getPlayerName();
  if (!name) return;
  const roomId = roomIdInput.value.trim().toUpperCase();
  if (!roomId || roomId.length !== 6) {
    showLobbyError('Please enter a valid 6-character Room ID!');
    return;
  }
  socket.emit('join_room', { roomId, playerName: name });
});

roomIdInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') joinRoomBtn.click();
});

// --- Copy Room ID ---
copyRoomIdBtn.addEventListener('click', () => {
  navigator.clipboard.writeText(myRoomId).then(() => {
    copyRoomIdBtn.textContent = '✅ Copied!';
    setTimeout(() => { copyRoomIdBtn.textContent = '📋 Copy Room ID'; }, 2000);
  }).catch(() => {
    // Fallback for older browsers
    prompt('Copy this Room ID:', myRoomId);
  });
});

// --- Restart Button ---
restartBtn.addEventListener('click', () => {
  if (pendingRestart) return;
  pendingRestart = true;
  restartBtn.textContent = '⏳ Waiting for opponent...';
  restartBtn.disabled = true;
  socket.emit('request_restart');
});

// --- Leave Button ---
leaveBtn.addEventListener('click', () => {
  window.location.reload();
});

// --- Cell Click ---
function onCellClick(index) {
  if (!gameActive) return;
  if (myPlayer.symbol !== currentTurn) {
    playSound('invalid');
    setStatus("⏳ It's not your turn!", myPlayer.symbol === 'X' ? 'x-turn' : 'o-turn');
    return;
  }
  socket.emit('make_move', { cellIndex: index });
}

// --- Chat ---
function sendChatMessage() {
  const msg = chatInput.value.trim();
  if (!msg) return;
  socket.emit('chat_message', { message: msg });
  chatInput.value = '';
}

chatSendBtn.addEventListener('click', sendChatMessage);
chatInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') sendChatMessage();
});

// ============================================
// 12. SOCKET.IO — RECEIVE EVENTS FROM SERVER
// ============================================

// --- Room Created ---
socket.on('room_created', ({ roomId, player }) => {
  myPlayer = player;
  myRoomId = roomId;
  waitingRoomId.textContent = roomId;
  showScreen(waitingScreen);
  console.log('Room created:', roomId);
});

// --- Room Joined (the person who joined) ---
socket.on('room_joined', ({ roomId, player, opponent }) => {
  myPlayer = player;
  opponentPlayer = opponent;
  myRoomId = roomId;
  gameRoomId.textContent = roomId;
  buildBoard();
  showScreen(gameScreen);
  console.log('Joined room:', roomId);
});

// --- Game Starting (sent to BOTH players) ---
socket.on('game_start', ({ board, players, currentTurn: turn, round }) => {
  currentTurn = turn;
  gameActive = true;

  // If we're player 1 (X), we need to set opponent from players list
  if (!opponentPlayer) {
    const opponent = players.find(p => p.id !== socket.id);
    if (opponent) opponentPlayer = opponent;
  }

  gameRoomId.textContent = myRoomId;
  roundNum.textContent = round;

  updateScoreboard(players);
  updateTurnIndicator(turn);
  buildBoard();
  renderBoard(board);
  showScreen(gameScreen);

  // Set initial status
  const xPlayer = players.find(p => p.symbol === 'X');
  setStatus(`🎮 ${xPlayer.name}'s turn (X)`, 'x-turn');

  addSystemMessage(`⚔️ Game started! ${xPlayer.name} (X) goes first.`);
  playSound('chat');
});

// --- Board Updated (after each valid move) ---
socket.on('board_updated', ({ board, currentTurn: turn, lastMove }) => {
  currentTurn = turn;
  renderBoard(board);
  updateTurnIndicator(turn);
  playSound('place');

  // Show whose turn it is
  const isMyTurn = myPlayer.symbol === turn;
  if (isMyTurn) {
    setStatus(`✨ Your turn! (${turn})`, turn === 'X' ? 'x-turn' : 'o-turn');
  } else {
    setStatus(`⏳ Opponent's turn (${turn})`, turn === 'X' ? 'x-turn' : 'o-turn');
  }
});

// --- Game Over ---
socket.on('game_over', ({ board, winner, winningLine, players, reason }) => {
  gameActive = false;
  pendingRestart = false;

  renderBoard(board, winningLine);
  updateScoreboard(players);
  updateTurnIndicator(null);

  // Reset restart button
  restartBtn.textContent = '🔄 Play Again';
  restartBtn.disabled = false;

  if (reason === 'win') {
    const iWon = winner.id === socket.id;
    playSound('win');

    if (iWon) {
      launchConfetti();
      winMessage.textContent = `🏆 You Win!\nGreat move, ${winner.name}!`;
      setStatus(`🏆 ${winner.name} wins the round!`, 'win');
      addSystemMessage(`🏆 ${winner.name} wins round! Score updated.`);
    } else {
      winMessage.textContent = `😔 ${winner.name} Wins!\nBetter luck next time!`;
      setStatus(`🏆 ${winner.name} wins the round!`, 'win');
      addSystemMessage(`🏆 ${winner.name} wins round! Score updated.`);
    }
  } else {
    // Draw
    playSound('draw');
    winMessage.textContent = `🤝 It's a Draw!\nWell played, both of you!`;
    setStatus(`🤝 It's a draw!`, 'draw');
    addSystemMessage('🤝 It\'s a draw! No one scores.');
  }

  // Show the win overlay after a short delay (so board animation plays first)
  setTimeout(() => {
    winOverlay.classList.remove('hidden');
  }, 600);
});

// --- Restart Requested by opponent ---
socket.on('restart_requested', ({ by }) => {
  addSystemMessage(`🔄 ${by} wants to play again! Click "Play Again" to accept.`);
  // Auto-accept: if I was also wanting to restart OR just auto-accept for better UX
  // We'll let the user click the restart button to accept
  restartBtn.textContent = `✅ Accept (${by} wants to play!)`;
  restartBtn.disabled = false;
  restartBtn.onclick = () => {
    socket.emit('accept_restart');
    restartBtn.onclick = null; // Reset to default
  };
});

// --- Game Restarted ---
socket.on('game_restarted', ({ board, currentTurn: turn, players, round }) => {
  currentTurn = turn;
  gameActive = true;
  pendingRestart = false;

  winOverlay.classList.add('hidden');
  renderBoard(board);
  updateScoreboard(players);
  updateTurnIndicator(turn);
  roundNum.textContent = round;

  restartBtn.textContent = '🔄 Play Again';
  restartBtn.disabled = false;
  restartBtn.onclick = null;

  const xPlayer = players.find(p => p.symbol === 'X');
  setStatus(`🎮 ${xPlayer.name}'s turn (X)`, 'x-turn');
  addSystemMessage(`🔄 Round ${round} started! ${xPlayer.name} (X) goes first.`);
  playSound('chat');
});

// --- Opponent Left ---
socket.on('opponent_left', ({ playerName }) => {
  gameActive = false;
  setStatus(`😢 ${playerName} left the game.`, 'draw');
  addSystemMessage(`😢 ${playerName} disconnected. Game over.`);
  winMessage.textContent = `😢 ${playerName} left!\nYou win by forfeit!`;
  winOverlay.classList.remove('hidden');
  playSound('invalid');
});

// --- Chat Messages ---
socket.on('new_chat_message', (entry) => {
  addChatMessage(entry);
  playSound('chat');
});

// --- Server Error Messages ---
socket.on('error_message', ({ message }) => {
  showLobbyError(message);
  playSound('invalid');
});

// ============================================
// 13. CHAT DISPLAY HELPERS
// ============================================
function addChatMessage({ playerName, symbol, message, time }) {
  const div = document.createElement('div');
  div.classList.add('chat-message', symbol === 'X' ? 'x-msg' : 'o-msg');
  div.innerHTML = `
    <div class="msg-header">
      <span class="msg-name">${escapeHtml(playerName)} (${symbol})</span>
      <span class="msg-time">${time}</span>
    </div>
    <div class="msg-text">${escapeHtml(message)}</div>
  `;
  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight; // Auto scroll to bottom
}

function addSystemMessage(text) {
  const div = document.createElement('div');
  div.classList.add('chat-system-msg');
  div.textContent = text;
  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

/**
 * Escape HTML to prevent injection attacks.
 * This makes sure chat messages can't contain harmful code.
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(text));
  return div.innerHTML;
}

// ============================================
// 14. CONNECTION STATUS
// ============================================
socket.on('connect', () => {
  console.log('✅ Connected to server! Socket ID:', socket.id);
});

socket.on('disconnect', () => {
  console.log('❌ Disconnected from server');
  addSystemMessage('⚠️ Connection lost. Please refresh the page.');
});

// ============================================
// DONE! The game is ready to play 🎮
// ============================================
console.log('🎮 Tic Tac Toe game.js loaded!');
