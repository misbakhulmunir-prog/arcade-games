const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("score");
const highScoreEl = document.getElementById("highScore");
const levelEl = document.getElementById("level");
const pauseBtn = document.getElementById("pauseBtn");
const restartBtn = document.getElementById("restartBtn");
const difficultySelect = document.getElementById("difficultySelect"); // <-- Baru

// Pengaturan Grid Arena (8 kolom x 13 baris)
const COLS = 8;
const CELL = 48;
const PADDING = 8;
const BRICK_W = CELL - PADDING;
const BRICK_H = 26;
const OFFSET_X = (canvas.width - COLS * CELL) / 2 + PADDING / 2;

// Warna bata modern yang bervariasi
const BRICK_COLORS = ["#f97316", "#ec4899", "#0ea5e9", "#10b981", "#8b5cf6"];

let playerCol = 3; // Posisi kolom meriam/pesawat
let bricks = [];
let bullets = [];
let particles = [];
let score = 0;
let level = 1;
let highScore = parseInt(localStorage.getItem("brickBlasterHighScore")) || 0;

let dropTimer = 0;
let baseDropInterval = 2600; // <-- Baru: menyimpan kecepatan awal dari menu
let dropInterval = 2600;     // Kecepatan aktif saat ini
let lastTime = 0;
let animationId = null;
let isPaused = false;
let isGameOver = false;

highScoreEl.textContent = highScore;

// 1. Memunculkan 1 baris bata baru secara acak di paling atas
function spawnBrickRow() {
    let count = 0;
    for (let c = 0; c < COLS; c++) {
        if (Math.random() < 0.55) { // 55% peluang muncul bata di tiap kolom
            bricks.push({
                col: c,
                y: 20,
                color: BRICK_COLORS[Math.floor(Math.random() * BRICK_COLORS.length)]
            });
            count++;
        }
    }
    // Pastikan minimal ada 1 bata yang muncul per baris
    if (count === 0) {
        const randCol = Math.floor(Math.random() * COLS);
        bricks.push({
            col: randCol,
            y: 20,
            color: BRICK_COLORS[0]
        });
    }
}

// 2. Menurunkan semua bata satu langkah
function dropBricks() {
    for (let b of bricks) {
        b.y += BRICK_H + 8;
        // Jika ada bata menyentuh garis batas bawah pemain -> Game Over
        if (b.y + BRICK_H >= canvas.height - 68) {
            isGameOver = true;
            draw();
            drawOverlay("GAME OVER", "Tekan Mulai Ulang");
            return;
        }
    }
    spawnBrickRow();
}

// 3. Menembakkan peluru dari posisi meriam
function fireBullet() {
    if (isPaused || isGameOver) return;
    const x = OFFSET_X + playerCol * CELL + BRICK_W / 2;
    const y = canvas.height - 56;
    bullets.push({ x, y, speed: 9 });
}

// 4. Efek percikan kecil saat bata hancur
function createParticles(x, y, color) {
    for (let i = 0; i < 6; i++) {
        particles.push({
            x,
            y,
            vx: (Math.random() - 0.5) * 4,
            vy: (Math.random() - 0.5) * 4,
            alpha: 1,
            color
        });
    }
}

// 5. Menggerakkan peluru & mengecek tabrakan dengan bata
function updateEntities() {
    // Update peluru
    for (let i = bullets.length - 1; i >= 0; i--) {
        const bullet = bullets[i];
        bullet.y -= bullet.speed;

        // Hapus peluru jika keluar atas layar
        if (bullet.y < 0) {
            bullets.splice(i, 1);
            continue;
        }

        // Cek tabrakan peluru dengan setiap bata
        for (let j = bricks.length - 1; j >= 0; j--) {
            const b = bricks[j];
            const bx = OFFSET_X + b.col * CELL;

            if (
                bullet.x >= bx &&
                bullet.x <= bx + BRICK_W &&
                bullet.y >= b.y &&
                bullet.y <= b.y + BRICK_H
            ) {
                createParticles(bx + BRICK_W / 2, b.y + BRICK_H / 2, b.color);
                bricks.splice(j, 1);
                bullets.splice(i, 1);

                score += 10;
                level = Math.floor(score / 150) + 1;
                // <-- Diperbarui: percepatan level mengikuti baseDropInterval
                dropInterval = Math.max(1200, baseDropInterval - (level - 1) * 100);

                if (score > highScore) {
                    highScore = score;
                    localStorage.setItem("brickBlasterHighScore", highScore);
                    highScoreEl.textContent = highScore;
                }
                updateUI();
                break;
            }
        }
    }

    // Update partikel ledakan
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= 0.05;
        if (p.alpha <= 0) particles.splice(i, 1);
    }
}

// 6. Menggambar seluruh elemen ke kanvas
function draw() {
    // Bersihkan layar terang
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Garis batas bahaya di atas pesawat
    ctx.strokeStyle = "rgba(249, 115, 22, 0.35)";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(12, canvas.height - 68);
    ctx.lineTo(canvas.width - 12, canvas.height - 68);
    ctx.stroke();
    ctx.setLineDash([]);

    // Gambar bata
    for (let b of bricks) {
        const bx = OFFSET_X + b.col * CELL;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.roundRect(bx, b.y, BRICK_W, BRICK_H, 7);
        ctx.fill();
    }

    // Gambar peluru
    ctx.fillStyle = "#1e293b";
    for (let bullet of bullets) {
        ctx.beginPath();
        ctx.roundRect(bullet.x - 3, bullet.y - 8, 6, 14, 3);
        ctx.fill();
    }

    // Gambar partikel
    for (let p of particles) {
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Gambar pesawat / meriam pemain (gaya modern bentuk T membulat)
    const px = OFFSET_X + playerCol * CELL;
    const py = canvas.height - 46;
    ctx.fillStyle = "#4f46e5";
    ctx.beginPath();
    ctx.roundRect(px, py + 12, BRICK_W, 18, 6);
    ctx.fill();

    ctx.fillStyle = "#312e81";
    ctx.beginPath();
    ctx.roundRect(px + BRICK_W / 2 - 7, py - 4, 14, 20, 5);
    ctx.fill();
}

function drawOverlay(title, subtitle) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.beginPath();
    ctx.roundRect(40, canvas.height / 2 - 48, canvas.width - 80, 96, 16);
    ctx.fill();

    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 24px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(title, canvas.width / 2, canvas.height / 2 - 6);

    ctx.font = "600 14px sans-serif";
    ctx.fillStyle = "#4f46e5";
    ctx.fillText(subtitle, canvas.width / 2, canvas.height / 2 + 22);
}

function updateUI() {
    scoreEl.textContent = score;
    levelEl.textContent = level;
}

// 7. Game Loop utama
function update(time = 0) {
    if (isGameOver) return;
    if (!isPaused) {
        const delta = time - lastTime;
        lastTime = time;
        dropTimer += delta;

        if (dropTimer > dropInterval) {
            dropBricks();
            dropTimer = 0;
        }

        updateEntities();
        draw();
    }
    animationId = requestAnimationFrame(update);
}

function movePlayer(dir) {
    if (isPaused || isGameOver) return;
    playerCol = Math.max(0, Math.min(COLS - 1, playerCol + dir));
}

function togglePause() {
    if (isGameOver) return;
    isPaused = !isPaused;
    pauseBtn.textContent = isPaused ? "Lanjutkan (P)" : "Pause (P)";
    if (isPaused) {
        drawOverlay("PAUSED", "Tekan P untuk lanjut");
    } else {
        lastTime = performance.now();
    }
    pauseBtn.blur();
}

function initGame() {
    if (animationId) cancelAnimationFrame(animationId);
    bricks = [];
    bullets = [];
    particles = [];
    playerCol = 3;
    score = 0;
    level = 1;

    // <-- Diperbarui: membaca nilai kecepatan dari dropdown HTML
    baseDropInterval = parseInt(difficultySelect.value);
    dropInterval = baseDropInterval;

    dropTimer = 0;
    isPaused = false;
    isGameOver = false;
    pauseBtn.textContent = "Pause (P)";
    updateUI();

    // Mulai dengan 2 baris bata awal
    spawnBrickRow();
    dropBricks();

    lastTime = performance.now();
    update();
}

// Kontrol Keyboard
document.addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", " "].includes(e.key)) {
        e.preventDefault();
    }
    if (e.key === "ArrowLeft") movePlayer(-1);
    if (e.key === "ArrowRight") movePlayer(1);
    if (e.key === " " || e.key === "ArrowUp") fireBullet();
    if (e.key.toLowerCase() === "p") togglePause();
});

// Kontrol Sentuh HP
document.getElementById("btnLeft").addEventListener("click", () => movePlayer(-1));
document.getElementById("btnRight").addEventListener("click", () => movePlayer(1));
document.getElementById("btnFire").addEventListener("click", fireBullet);
pauseBtn.addEventListener("click", togglePause);
restartBtn.addEventListener("click", () => {
    restartBtn.blur();
    initGame();
});

// <-- Baru: otomatis mulai ulang dengan kecepatan baru saat dropdown diganti
difficultySelect.addEventListener("change", () => {
    difficultySelect.blur();
    initGame();
});

initGame();