const DIFFICULTIES = {
  easy: { rows: 8, cols: 8, mines: 10 },
  medium: { rows: 12, cols: 12, mines: 25 },
  hard: { rows: 16, cols: 16, mines: 50 },
  extreme: { rows: 20, cols: 20, mines: 80 }
};

const boardEl = document.getElementById('board');
const minesLeftEl = document.getElementById('mines-left');
const timeEl = document.getElementById('time');
const resetFace = document.getElementById('reset-face');
const messageEl = document.getElementById('message');
const diffBtns = document.querySelectorAll('.diff-btn');
const leaderboardList = document.getElementById('leaderboard-list');

let board = [];
let revealed = [];
let flagged = [];
let mineLocations = new Set();
let currentDifficulty = 'easy';
let gameOver = false;
let firstClick = true;
let flagCount = 0;
let timerInterval = null;
let seconds = 0;
let rows, cols, totalMines;

function getLeaderboard() {
  const data = localStorage.getItem('minesweeper_lb');
  if (!data) return { easy: [], medium: [], hard: [], extreme: [] };
  return JSON.parse(data);
}

function saveLeaderboard(difficulty, time) {
  const lb = getLeaderboard();
  lb[difficulty].push(time);
  lb[difficulty].sort((a, b) => a - b);
  lb[difficulty] = lb[difficulty].slice(0, 10);
  localStorage.setItem('minesweeper_lb', JSON.stringify(lb));
  renderLeaderboard();
}

function renderLeaderboard() {
  const lb = getLeaderboard();
  const entries = lb[currentDifficulty];
  leaderboardList.innerHTML = '';

  if (entries.length === 0) {
    leaderboardList.innerHTML = '<div class="lb-empty">No times yet</div>';
    return;
  }

  entries.forEach((time, i) => {
    const entry = document.createElement('div');
    entry.classList.add('lb-entry');
    entry.innerHTML = `
      <span class="lb-rank">${i + 1}.</span>
      <span class="lb-time">${formatTime(time)}</span>
    `;
    leaderboardList.appendChild(entry);
  });
}

function formatTime(s) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

function init() {
  const config = DIFFICULTIES[currentDifficulty];
  rows = config.rows;
  cols = config.cols;
  totalMines = config.mines;
  board = [];
  revealed = [];
  flagged = [];
  mineLocations = new Set();
  gameOver = false;
  firstClick = true;
  flagCount = 0;
  seconds = 0;
  clearInterval(timerInterval);
  timerInterval = null;
  timeEl.textContent = '000';
  minesLeftEl.textContent = totalMines;
  messageEl.textContent = '';
  messageEl.className = 'message';
  resetFace.textContent = '😊';
  buildBoard();
  renderLeaderboard();
}

function buildBoard() {
  boardEl.innerHTML = '';
  boardEl.style.gridTemplateColumns = `repeat(${cols}, 32px)`;
  boardEl.style.gridTemplateRows = `repeat(${rows}, 32px)`;

  if (window.innerWidth < 600) {
    boardEl.style.gridTemplateColumns = `repeat(${cols}, 26px)`;
    boardEl.style.gridTemplateRows = `repeat(${rows}, 26px)`;
  }

  board = [];
  revealed = [];
  flagged = [];

  for (let r = 0; r < rows; r++) {
    board[r] = [];
    revealed[r] = [];
    flagged[r] = [];
    for (let c = 0; c < cols; c++) {
      board[r][c] = 0;
      revealed[r][c] = false;
      flagged[r][c] = false;
      const cell = document.createElement('div');
      cell.classList.add('cell');
      cell.dataset.row = r;
      cell.dataset.col = c;
      cell.addEventListener('click', () => handleClick(r, c));
      cell.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        handleRightClick(r, c);
      });
      cell.addEventListener('dblclick', () => handleDoubleClick(r, c));
      boardEl.appendChild(cell);
    }
  }
}

function placeMines(safeRow, safeCol) {
  mineLocations.clear();
  const safeCells = new Set();
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      safeCells.add(`${safeRow + dr},${safeCol + dc}`);
    }
  }

  while (mineLocations.size < totalMines) {
    const r = Math.floor(Math.random() * rows);
    const c = Math.floor(Math.random() * cols);
    const key = `${r},${c}`;
    if (!mineLocations.has(key) && !safeCells.has(key)) {
      mineLocations.add(key);
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (mineLocations.has(`${r},${c}`)) {
        board[r][c] = -1;
      } else {
        let count = 0;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (mineLocations.has(`${r + dr},${c + dc}`)) count++;
          }
        }
        board[r][c] = count;
      }
    }
  }
}

function startTimer() {
  timerInterval = setInterval(() => {
    seconds++;
    timeEl.textContent = String(seconds).padStart(3, '0');
    if (seconds >= 999) clearInterval(timerInterval);
  }, 1000);
}

function getCell(r, c) {
  return boardEl.children[r * cols + c];
}

function getNeighbors(r, c) {
  const neighbors = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
        neighbors.push([nr, nc]);
      }
    }
  }
  return neighbors;
}

function handleClick(r, c) {
  if (gameOver || flagged[r][c] || revealed[r][c]) return;

  if (firstClick) {
    firstClick = false;
    placeMines(r, c);
    startTimer();
  }

  if (mineLocations.has(`${r},${c}`)) {
    revealMine(r, c);
    return;
  }

  revealCell(r, c);
  checkWin();
}

function handleRightClick(r, c) {
  if (gameOver || revealed[r][c]) return;

  const cell = getCell(r, c);
  if (flagged[r][c]) {
    flagged[r][c] = false;
    flagCount--;
    cell.textContent = '';
    cell.classList.remove('flagged');
  } else {
    flagged[r][c] = true;
    flagCount++;
    cell.textContent = '🚩';
    cell.classList.add('flagged');
  }
  minesLeftEl.textContent = totalMines - flagCount;
}

function handleDoubleClick(r, c) {
  if (gameOver || !revealed[r][c] || board[r][c] <= 0) return;

  const neighbors = getNeighbors(r, c);
  const flaggedCount = neighbors.filter(([nr, nc]) => flagged[nr][nc]).length;

  if (flaggedCount !== board[r][c]) return;

  for (const [nr, nc] of neighbors) {
    if (flagged[nr][nc]) continue;
    if (revealed[nr][nc]) continue;

    if (mineLocations.has(`${nr},${nc}`)) {
      revealMine(nr, nc);
      return;
    }
    revealCell(nr, nc);
  }

  if (!gameOver) checkWin();
}

function revealCell(r, c) {
  if (r < 0 || r >= rows || c < 0 || c >= cols) return;
  if (revealed[r][c] || flagged[r][c] || mineLocations.has(`${r},${c}`)) return;

  revealed[r][c] = true;
  const cell = getCell(r, c);
  cell.classList.add('revealed');

  if (board[r][c] > 0) {
    cell.textContent = board[r][c];
    cell.dataset.number = board[r][c];
  } else if (board[r][c] === 0) {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        revealCell(r + dr, c + dc);
      }
    }
  }
}

function revealMine(r, c) {
  gameOver = true;
  clearInterval(timerInterval);
  resetFace.textContent = '😵';
  messageEl.textContent = 'Game Over!';
  messageEl.className = 'message lose';

  getCell(r, c).classList.add('mine-exploded');
  getCell(r, c).textContent = '💣';

  for (const key of mineLocations) {
    const [mr, mc] = key.split(',').map(Number);
    if (mr === r && mc === c) continue;
    if (flagged[mr][mc]) continue;
    const cell = getCell(mr, mc);
    cell.classList.add('mine');
    cell.textContent = '💣';
  }
}

function checkWin() {
  let unrevealedSafe = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!mineLocations.has(`${r},${c}`) && !revealed[r][c]) {
        unrevealedSafe++;
      }
    }
  }
  if (unrevealedSafe === 0) {
    gameOver = true;
    clearInterval(timerInterval);
    resetFace.textContent = '😎';
    messageEl.textContent = `You Win! Time: ${formatTime(seconds)}`;
    messageEl.className = 'message win';

    for (const key of mineLocations) {
      const [mr, mc] = key.split(',').map(Number);
      if (!flagged[mr][mc]) {
        getCell(mr, mc).textContent = '🚩';
        getCell(mr, mc).classList.add('flagged');
      }
    }
    minesLeftEl.textContent = '0';

    saveLeaderboard(currentDifficulty, seconds);
  }
}

diffBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    diffBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentDifficulty = btn.dataset.level;
    init();
  });
});

resetFace.addEventListener('click', init);

init();
