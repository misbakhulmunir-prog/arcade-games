const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const scoreElement = document.getElementById("score");
const highScoreElement = document.getElementById("highScore"); // Dipindah ke atas
const restartBtn = document.getElementById("restartBtn");
const pauseBtn = document.getElementById("pauseBtn");
const difficultySelect = document.getElementById("difficultySelect");

const box = 20;
const cols = Math.floor(canvas.width / box);  // Otomatis ikut lebar kanvas (misal 360 -> 18)
const rows = Math.floor(canvas.height / box); // Otomatis ikut tinggi kanvas (misal 520 -> 26)

// Ambil rekor lama dari memori browser (dipindah ke atas)
let highScore = parseInt(localStorage.getItem("snakeHighScore")) || 0;
if (highScoreElement) highScoreElement.textContent = highScore;

let snake = [];
let food = {};
let score = 0;
let dx = 0;
let dy = 0;
let gameLoop;
let changingDirection = false;
let isPaused = false;
let isGameOver = false;

// 1. Inisialisasi / Reset Game
function initGame() {
    const startX = Math.floor(cols / 2);
    const startY = Math.floor(rows / 2);
    snake = [
        { x: startX * box, y: startY * box },
        { x: (startX - 1) * box, y: startY * box },
        { x: (startX - 2) * box, y: startY * box }
    ];
    score = 0;
    dx = box;
    dy = 0;
    isPaused = false;
    isGameOver = false;

    scoreElement.textContent = score;
    pauseBtn.textContent = "Pause (Spasi)";
    pauseBtn.classList.remove("is-paused");
    pauseBtn.disabled = false;

    spawnFood();

    const currentSpeed = parseInt(difficultySelect.value);
    clearInterval(gameLoop);
    gameLoop = setInterval(updateGame, currentSpeed);
}

// 2. Fungsi Jeda / Lanjutkan Game
function togglePause() {
    if (isGameOver) return;

    isPaused = !isPaused;

    if (isPaused) {
        clearInterval(gameLoop);
        pauseBtn.textContent = "Lanjutkan (Spasi)";
        pauseBtn.classList.add("is-paused");
        drawPauseOverlay();
    } else {
        pauseBtn.textContent = "Pause (Spasi)";
        pauseBtn.classList.remove("is-paused");
        const currentSpeed = parseInt(difficultySelect.value);
        gameLoop = setInterval(updateGame, currentSpeed);
    }
    pauseBtn.blur();
}

// 3. Memunculkan makanan di petak acak
function spawnFood() {
    food = {
        x: Math.floor(Math.random() * cols) * box,
        y: Math.floor(Math.random() * rows) * box
    };
    for (let part of snake) {
        if (part.x === food.x && part.y === food.y) {
            spawnFood();
            break;
        }
    }
}

// 4. Fungsi utama yang berulang terus-menerus
function updateGame() {
    if (checkGameOver()) {
        isGameOver = true;
        pauseBtn.disabled = true;
        clearInterval(gameLoop);
        drawGameOver();
        return;
    }

    changingDirection = false;
    moveSnake();
    drawBoard();
}

// 5. Menggerakkan posisi ular
function moveSnake() {
    const head = { x: snake[0].x + dx, y: snake[0].y + dy };
    snake.unshift(head);

    if (head.x === food.x && head.y === food.y) {
        score += 10;
        scoreElement.textContent = score;
        if (score > highScore) {
            highScore = score;
            if (highScoreElement) highScoreElement.textContent = highScore;
            localStorage.setItem("snakeHighScore", highScore);
        }
        spawnFood();
    } else {
        snake.pop();
    }
}

// 6. Menggambar ulang seluruh isi kanvas
function drawBoard() {
    ctx.fillStyle = "#020617";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Gambar makanan
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(food.x, food.y, box - 2, box - 2);

    // Gambar tubuh ular
    snake.forEach((part, index) => {
        ctx.fillStyle = index === 0 ? "#38bdf8" : "#10b981";
        ctx.fillRect(part.x, part.y, box - 2, box - 2);
    });
}

// 7. Cek tabrakan dinding atau tubuh sendiri
function checkGameOver() {
    const head = snake[0];
    const hitWall = head.x < 0 || head.x >= cols * box || head.y < 0 || head.y >= rows * box;

    let hitSelf = false;
    for (let i = 1; i < snake.length; i++) {
        if (head.x === snake[i].x && head.y === snake[i].y) {
            hitSelf = true;
            break;
        }
    }

    return hitWall || hitSelf;
}

// 8. Tampilan layar saat Game Over
function drawGameOver() {
    ctx.fillStyle = "rgba(2, 6, 23, 0.75)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 28px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("GAME OVER", canvas.width / 2, canvas.height / 2 - 10);

    ctx.font = "14px sans-serif";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("Tekan 'Mulai Ulang' untuk main lagi", canvas.width / 2, canvas.height / 2 + 22);
}

// 9. Tampilan layar saat Pause
function drawPauseOverlay() {
    ctx.fillStyle = "rgba(2, 6, 23, 0.65)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#f59e0b";
    ctx.font = "bold 28px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PAUSED", canvas.width / 2, canvas.height / 2 - 10);

    ctx.font = "14px sans-serif";
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText("Tekan Spasi / 'Lanjutkan'", canvas.width / 2, canvas.height / 2 + 22);
}

// 10. Pengaturan arah gerak
function changeDirection(newDx, newDy) {
    if (isPaused || changingDirection) return;

    const goingUp = dy === -box;
    const goingDown = dy === box;
    const goingRight = dx === box;
    const goingLeft = dx === -box;

    if (newDx === -box && !goingRight) { dx = -box; dy = 0; changingDirection = true; }
    if (newDy === -box && !goingDown)  { dx = 0; dy = -box; changingDirection = true; }
    if (newDx === box && !goingLeft)   { dx = box; dy = 0; changingDirection = true; }
    if (newDy === box && !goingUp)     { dx = 0; dy = box; changingDirection = true; }
}

// Kontrol Keyboard (Panah & Spasi)
document.addEventListener("keydown", (event) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(event.key)) {
        event.preventDefault();
    }
    if (event.key === " ")          togglePause();
    if (event.key === "ArrowLeft")  changeDirection(-box, 0);
    if (event.key === "ArrowUp")    changeDirection(0, -box);
    if (event.key === "ArrowRight") changeDirection(box, 0);
    if (event.key === "ArrowDown")  changeDirection(0, box);
});

// Kontrol Tombol Layar
document.getElementById("btnUp").addEventListener("click", () => changeDirection(0, -box));
document.getElementById("btnDown").addEventListener("click", () => changeDirection(0, box));
document.getElementById("btnLeft").addEventListener("click", () => changeDirection(-box, 0));
document.getElementById("btnRight").addEventListener("click", () => changeDirection(box, 0));

difficultySelect.addEventListener("change", () => {
    difficultySelect.blur();
    initGame();
});

pauseBtn.addEventListener("click", togglePause);
restartBtn.addEventListener("click", () => {
    restartBtn.blur();
    initGame();
});

initGame();