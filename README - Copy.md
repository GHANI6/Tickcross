# 🎮 Real-Time Multiplayer Tic Tac Toe

Play Tic Tac Toe with a friend anywhere in the world — in real time!

---

## 🌟 Features

- ✅ Real-time multiplayer using Socket.io
- ✅ Create or join a room with a unique Room ID
- ✅ Player 1 = X (red), Player 2 = O (teal)
- ✅ Win detection (rows, columns, diagonals)
- ✅ Draw detection
- ✅ Scoreboard (best of 5 rounds)
- ✅ In-game chat
- ✅ Sound effects (no files needed!)
- ✅ Confetti animation when you win 🎉
- ✅ Handles disconnections gracefully
- ✅ Works on mobile and desktop
- ✅ Dark mode UI

---

## 📁 Project Structure

```
tictactoe/
├── server/
│   ├── server.js        ← The backend (Node.js + Socket.io)
│   └── package.json     ← Server dependencies
├── client/
│   ├── index.html       ← The webpage
│   ├── style.css        ← All the styling
│   └── game.js          ← Frontend game logic
├── render.yaml          ← For deploying on Render.com
├── Procfile             ← For deploying on Railway/Heroku
└── README.md            ← This file!
```

---

## 🚀 How to Run Locally (Step by Step)

### Step 1 — Install Node.js
1. Go to https://nodejs.org
2. Click the big green **"LTS"** button to download
3. Run the installer — just click Next, Next, Next, Install!
4. When done, open **Command Prompt** (Windows) or **Terminal** (Mac)

### Step 2 — Download this project
If you have Git installed:
```bash
git clone <your-repo-url>
cd tictactoe
```
OR just download the ZIP file and unzip it somewhere easy like your Desktop.

### Step 3 — Install the server's packages
In your terminal, type these commands one by one:
```bash
cd tictactoe      ← go into the project folder
cd server         ← go into the server folder
npm install       ← download all needed packages
```
Wait for it to finish (it downloads some files). You'll see a `node_modules` folder appear.

### Step 4 — Start the server
Still inside the `server` folder, type:
```bash
node server.js
```
You should see:
```
🚀 Server is running at http://localhost:3000
```

### Step 5 — Open the game!
Open your web browser (Chrome, Firefox, Edge — any!)
Go to: **http://localhost:3000**

### Step 6 — Play with a friend on the SAME computer
- Open **two browser tabs** both at http://localhost:3000
- In Tab 1: Enter a name, click **Create Room**
- Copy the Room ID shown (like "ABC123")
- In Tab 2: Enter a different name, paste the Room ID, click **Join Room**
- Play! 🎮

### Step 7 — Play with a friend on a DIFFERENT computer (same WiFi)
1. Find your computer's IP address:
   - Windows: Open Command Prompt, type `ipconfig`, look for "IPv4 Address" (like 192.168.1.5)
   - Mac: Open Terminal, type `ipconfig getifaddr en0`
2. Tell your friend to go to: `http://YOUR_IP_ADDRESS:3000` (e.g., http://192.168.18.46:3000)
3. Create a room, share the Room ID with your friend!

---

## ☁️ How to Deploy Online (Free!) — Super Easy!

### Option A: Render.com (Easiest for beginners!)

1. **Make a free account** at https://render.com (use your email)

2. **Push your code to GitHub** (also free):
   - Make an account at https://github.com
   - Create a "New Repository"
   - Upload your project files

3. **Deploy on Render**:
   - On Render, click **"New"** → **"Web Service"**
   - Connect your GitHub account
   - Pick your repository
   - Render will auto-detect it's a Node.js app
   - Set:
     - **Root Directory**: `server`
     - **Build Command**: `npm install`
     - **Start Command**: `node server.js`
   - Click **"Create Web Service"**
   - Wait 2-3 minutes... 🎉

4. Render gives you a URL like: `https://tictactoe-xyz.onrender.com`
   Share that with your friend and play from anywhere in the world!

### Option B: Railway.app

1. Go to https://railway.app and sign up with GitHub
2. Click **"New Project"** → **"Deploy from GitHub repo"**
3. Pick your repository
4. Railway auto-detects everything! Just click Deploy.
5. Done! You get a free URL.

### ⚠️ Important for Deployment
On free hosting, the first connection might be slow (the server "sleeps" when no one uses it). Just wait 30 seconds after the first load!

---

## 🎮 How to Play

1. **Enter your name** and click **Create Room**
2. **Share the Room ID** (the big yellow letters) with your friend
3. Your friend enters their name, pastes the Room ID, clicks **Join Room**
4. **X always goes first** — click a cell to place your mark
5. **Win** by getting 3 in a row (horizontally, vertically, or diagonally!)
6. After the round ends, either player can click **Play Again**
7. **Chat** with your opponent using the chat panel on the right

---

## 🛠️ Tech Stack

| Part | Technology | What it does |
|------|-----------|-------------|
| Frontend | HTML, CSS, JavaScript | The game you see in the browser |
| Backend | Node.js + Express | The server that runs the game logic |
| Real-time | Socket.io | Instant communication between players |
| Styles | Pure CSS | Dark theme, animations, responsive layout |
| Sounds | Web Audio API | Sound effects — no audio files needed! |

---

## 🐛 Troubleshooting

**"Cannot connect to server"**
→ Make sure you ran `node server.js` and see the "🚀 Server is running" message.

**"npm is not recognized"**
→ You need to install Node.js first! Go to nodejs.org.

**My friend can't connect**
→ Make sure you're on the same WiFi network. Firewalls can sometimes block connections.

**The game is slow on Render.com**
→ Free servers "sleep" after 15 minutes. The first load takes 30-60 seconds to wake up. That's normal!

---

## 💡 Ideas to Make it Even Better

- Add a timer per turn (30 seconds!)
- Add different board sizes (4x4 or 5x5)
- Save high scores to a database
- Add player avatars
- Add spectator mode

---

Made with ❤️ using Node.js, Socket.io, and vanilla JavaScript.
