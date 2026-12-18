const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const nextCanvas = document.getElementById("nextCanvas");
const nextCtx = nextCanvas.getContext("2d");

const scoreEl = document.getElementById("score");
const highScoreEl = document.getElementById("highScore");
const levelEl = document.getElementById("level");
const linesEl = document.getElementById("lines");
const pauseBtn = document.getElementById("pauseBtn");
const restartBtn = document.getElementById("restartBtn");

// Ukuran papan: 10 kolom x 20 baris (1 kotak = 24px)
const COLS = 10;
const ROWS = 20;
const BLOCK = 24;

// Warna tema Dark Neon
const LCD_BG = "#020617";
const LCD_ON = "#38bdf8";

// 7 bentuk balok Tetris klasik (Tetromino)
const SHAPES = [
    [[1, 1, 1, 1]],               // I
    [[1, 1], [1, 1]],             // O
    [[0, 1, 0], [1, 1, 1]],       // T
    [[1, 0, 0], [1, 1, 1]],       // J
    [[0, 0, 1], [1, 1, 1]],       // L
    [[0, 1, 1], [1, 1, 0]],       // S
    [[1, 1, 0], [0, 1, 1]]        // Z
];

let board = [];
let currentPiece = null;
let nextPiece = null;
let score = 0;
let lines = 0;
let level = 1;
let highScore = parseInt(localStorage.getItem("tetrisRetroHighScore")) || 0;
let dropInterval = 800;
let dropCounter = 0;
let lastTime = 0;
let animationId = null;
let isPaused = false;
let isGameOver = false;

// Efek visual laser singkat
let laserBeam = null;

highScoreEl.textContent = highScore;

// Membuat papan kosong (matriks 20x10 berisi angka 0)
function createBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

function drawLcdCell(context, x, y, size, active, specialType = null) {
    if (!active) {
        context.strokeStyle = "rgba(255, 255, 255, 0.04)";
        context.lineWidth = 1;
        context.strokeRect(x, y, size, size);
        return;
    }

    const blinkOn = Math.floor(Date.now() / 160) % 2 === 0;

    if (specialType === "ghost") {
        // Berkedip putih - kuning terang
        context.fillStyle = blinkOn ? "#fef08a" : "#ffffff";
        context.beginPath();
        context.roundRect(x + 2, y + 2, size - 4, size - 4, 4);
        context.fill();
        context.strokeStyle = "#38bdf8";
        context.lineWidth = 2;
        context.stroke();
        return;
    }

    if (specialType === "laser") {
        // Merah neon dengan titik tengah penembak
        context.fillStyle = blinkOn ? "#ef4444" : "#f97316";
        context.beginPath();
        context.roundRect(x + 2, y + 2, size - 4, size - 4, 4);
        context.fill();
        context.fillStyle = "#ffffff";
        context.fillRect(x + size / 2 - 2, y + size - 7, 4, 5);
        return;
    }

    if (specialType === "bomb") {
        // Oranye berdenyut
        context.fillStyle = blinkOn ? "#f59e0b" : "#fb923c";
        context.beginPath();
        context.arc(x + size / 2, y + size / 2, size / 2 - 3, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = "#fef08a";
        context.fillRect(x + size / 2 - 2, y + 2, 4, 4);
        return;
    }

    // Kotak balok neon biru klasik
    context.fillStyle = LCD_ON;
    context.beginPath();
    context.roundRect(x + 2, y + 2, size - 4, size - 4, 4);
    context.fill();
}

// Membuat balok acak baru (mulai Level 2 ada peluang muncul bonus)
function createPiece() {
    if (level >= 2 && Math.random() < 0.25) {
        const specials = ["ghost", "laser", "bomb"];
        const chosen = specials[Math.floor(Math.random() * specials.length)];
        return {
            matrix: [[1]],
            x: Math.floor(COLS / 2),
            y: 0,
            type: chosen,
            ammo: chosen === "laser" ? 3 : 0
        };
    }

    const shape = SHAPES[Math.floor(Math.random() * SHAPES.length)];
    return {
        matrix: shape.map(row => [...row]),
        x: Math.floor(COLS / 2) - Math.ceil(shape[0].length / 2),
        y: 0,
        type: "normal",
        ammo: 0
    };
}

// Mengecek apakah posisi balok menabrak dinding atau tumpukan balok
function collide(piece) {
    for (let r = 0; r < piece.matrix.length; r++) {
        for (let c = 0; c < piece.matrix[r].length; c++) {
            if (!piece.matrix[r][c]) continue;
            const newX = piece.x + c;
            const newY = piece.y + r;

            if (newX < 0 || newX >= COLS || newY >= ROWS) return true;
            // Ghost block boleh menembus tumpukan bata
            if (piece.type === "ghost") continue;
            if (newY >= 0 && board[newY][newX]) return true;
        }
    }
    return false;
}

// Mengunci balok ke dalam papan saat menyentuh dasar
function mergePiece() {
    currentPiece.matrix.forEach((row, r) => {
        row.forEach((val, c) => {
            if (val && currentPiece.y + r >= 0) {
                board[currentPiece.y + r][currentPiece.x + c] = 1;
            }
        });
    });
}

// Efek ledakan 3x3 untuk Bomb Block
function explodeBomb(cx, cy) {
    for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
            const nr = cy + dr;
            const nc = cx + dc;
            if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) {
                board[nr][nc] = 0;
            }
        }
    }
    score += 150;
    updateHighScore();
    updateUI();
}

// Tembak laser lurus ke bawah untuk Laser Shooter
function fireLaser() {
    const col = currentPiece.x;
    let targetRow = ROWS - 1;

    // Cari bata paling atas di bawah posisi penembak
    for (let r = currentPiece.y + 1; r < ROWS; r++) {
        if (board[r][col] === 1) {
            board[r][col] = 0; // Hancurkan bata
            score += 20;
            targetRow = r;
            updateHighScore();
            updateUI();
            break;
        }
    }

    laserBeam = {
        x: col,
        yStart: currentPiece.y + 1,
        yEnd: targetRow,
        until: Date.now() + 120
    };
}

function updateHighScore() {
    if (score > highScore) {
        highScore = score;
        localStorage.setItem("tetrisRetroHighScore", highScore);
        highScoreEl.textContent = highScore;
    }
}

// Menghapus baris yang sudah penuh
function clearLines() {
    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
        if (board[r].every(cell => cell === 1)) {
            board.splice(r, 1);
            board.unshift(Array(COLS).fill(0));
            cleared++;
            r++;
        }
    }

    if (cleared > 0) {
        const points = [0, 100, 300, 500, 800];
        score += points[cleared] * level;
        lines += cleared;
        level = Math.floor(lines / 10) + 1;
        dropInterval = Math.max(120, 800 - (level - 1) * 70);

        updateHighScore();
        updateUI();
    }
}

function updateUI() {
    scoreEl.textContent = score;
    levelEl.textContent = level;
    linesEl.textContent = lines;
}

// Memutar balok ATAU menembak laser jika sedang memegang Laser Shooter
function rotatePiece() {
    if (isPaused || isGameOver) return;

    if (currentPiece.type === "laser") {
        fireLaser();
        return;
    }

    if (currentPiece.type === "ghost" || currentPiece.type === "bomb") {
        return; // Bidak 1 kotak tidak perlu diputar
    }

    const rotated = currentPiece.matrix[0].map((_, idx) =>
        currentPiece.matrix.map(row => row[idx]).reverse()
    );
    const oldMatrix = currentPiece.matrix;
    currentPiece.matrix = rotated;

    if (collide(currentPiece)) {
        currentPiece.matrix = oldMatrix;
    }
}

function movePiece(dir) {
    if (isPaused || isGameOver) return;
    currentPiece.x += dir;
    if (collide(currentPiece)) {
        currentPiece.x -= dir;
    }
}

function spawnNextPiece() {
    currentPiece = nextPiece;
    nextPiece = createPiece();
    drawNext();

    if (collide(currentPiece)) {
        isGameOver = true;
        draw();
        drawOverlay("GAME OVER", "Tekan RESET");
    }
}

function dropPiece() {
    if (isPaused || isGameOver) return;
    currentPiece.y++;

    // Perlakuan khusus Ghost Block: kunci otomatis jika sudah melewati bata atau menyentuh dasar
    if (currentPiece.type === "ghost") {
        const reachedBottom = currentPiece.y >= ROWS;
        const onEmptyBelowWall =
            currentPiece.y < ROWS &&
            board[currentPiece.y][currentPiece.x] === 0 &&
            currentPiece.y > 0 &&
            board[currentPiece.y - 1][currentPiece.x] === 1;

        if (reachedBottom) {
            currentPiece.y = ROWS - 1;
            if (board[currentPiece.y][currentPiece.x] === 0) {
                board[currentPiece.y][currentPiece.x] = 1;
            }
            clearLines();
            spawnNextPiece();
        } else if (onEmptyBelowWall) {
            // Mengisi lubang kosong paling bawah di bawah tumpukan bata
            let fillRow = currentPiece.y;
            while (fillRow + 1 < ROWS && board[fillRow + 1][currentPiece.x] === 0) {
                fillRow++;
            }
            board[fillRow][currentPiece.x] = 1;
            clearLines();
            spawnNextPiece();
        }
        dropCounter = 0;
        return;
    }

    if (collide(currentPiece)) {
        currentPiece.y--;
        if (currentPiece.type === "bomb") {
            explodeBomb(currentPiece.x, currentPiece.y);
            clearLines();
            spawnNextPiece();
        } else {
            mergePiece();
            clearLines();
            spawnNextPiece();
        }
    }
    dropCounter = 0;
}

// Menggambar layar utama & balok yang sedang jatuh
function draw() {
    ctx.fillStyle = LCD_BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            drawLcdCell(ctx, c * BLOCK, r * BLOCK, BLOCK, board[r][c] === 1);
        }
    }

    // Efek sinar laser jika baru saja menembak
    if (laserBeam && Date.now() < laserBeam.until) {
        ctx.fillStyle = "rgba(239, 68, 68, 0.85)";
        ctx.fillRect(
            laserBeam.x * BLOCK + BLOCK / 2 - 3,
            laserBeam.yStart * BLOCK,
            6,
            (laserBeam.yEnd - laserBeam.yStart + 1) * BLOCK
        );
    }

    if (currentPiece) {
        currentPiece.matrix.forEach((row, r) => {
            row.forEach((val, c) => {
                if (val) {
                    drawLcdCell(
                        ctx,
                        (currentPiece.x + c) * BLOCK,
                        (currentPiece.y + r) * BLOCK,
                        BLOCK,
                        true,
                        currentPiece.type !== "normal" ? currentPiece.type : null
                    );
                }
            });
        });
    }
}

// Menggambar kotak pratinjau balok berikutnya
function drawNext() {
    nextCtx.fillStyle = LCD_BG;
    nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);

    const cell = 18;
    const m = nextPiece.matrix;
    const offsetX = (nextCanvas.width - m[0].length * cell) / 2;
    const offsetY = (nextCanvas.height - m.length * cell) / 2;

    m.forEach((row, r) => {
        row.forEach((val, c) => {
            if (val) {
                drawLcdCell(
                    nextCtx,
                    offsetX + c * cell,
                    offsetY + r * cell,
                    cell,
                    true,
                    nextPiece.type !== "normal" ? nextPiece.type : null
                );
            }
        });
    });
}

function drawOverlay(title, subtitle) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    ctx.fillRect(10, canvas.height / 2 - 42, canvas.width - 20, 84);
    ctx.strokeStyle = LCD_ON;
    ctx.lineWidth = 2;
    ctx.strokeRect(10, canvas.height / 2 - 42, canvas.width - 20, 84);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 24px 'Courier New', monospace";
    ctx.textAlign = "center";
    ctx.fillText(title, canvas.width / 2, canvas.height / 2 - 4);

    ctx.font = "bold 14px 'Courier New', monospace";
    ctx.fillStyle = LCD_ON;
    ctx.fillText(subtitle, canvas.width / 2, canvas.height / 2 + 24);
}

// Game Loop modern menggunakan requestAnimationFrame
function update(time = 0) {
    if (isGameOver) return;
    if (!isPaused) {
        const deltaTime = time - lastTime;
        lastTime = time;
        dropCounter += deltaTime;

        if (dropCounter > dropInterval) {
            dropPiece();
        }
        draw();
    }
    animationId = requestAnimationFrame(update);
}

function togglePause() {
    if (isGameOver) return;
    isPaused = !isPaused;
    pauseBtn.textContent = isPaused ? "RESUME" : "PAUSE";
    if (isPaused) {
        drawOverlay("PAUSED", "Tekan P / RESUME");
    } else {
        lastTime = performance.now();
    }
    pauseBtn.blur();
}

function initGame() {
    if (animationId) cancelAnimationFrame(animationId);
    board = createBoard();
    score = 0;
    lines = 0;
    level = 1;
    dropInterval = 800;
    dropCounter = 0;
    isPaused = false;
    isGameOver = false;
    laserBeam = null;
    pauseBtn.textContent = "PAUSE";

    currentPiece = createPiece();
    nextPiece = createPiece();
    updateUI();
    drawNext();
    lastTime = performance.now();
    update();
}

// Kontrol Keyboard
document.addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", " "].includes(e.key)) {
        e.preventDefault();
    }
    if (e.key === "ArrowLeft") movePiece(-1);
    if (e.key === "ArrowRight") movePiece(1);
    if (e.key === "ArrowDown") dropPiece();
    if (e.key === "ArrowUp" || e.key === " ") rotatePiece();
    if (e.key.toLowerCase() === "p") togglePause();
});

// Kontrol Tombol Gimbot di Layar
document.getElementById("btnLeft").addEventListener("click", () => movePiece(-1));
document.getElementById("btnRight").addEventListener("click", () => movePiece(1));
document.getElementById("btnDown").addEventListener("click", () => dropPiece());
document.getElementById("btnRotate").addEventListener("click", () => rotatePiece());
pauseBtn.addEventListener("click", togglePause);
restartBtn.addEventListener("click", () => {
    restartBtn.blur();
    initGame();
});

initGame();