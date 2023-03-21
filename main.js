// Game constants
const CANVAS = document.getElementById('canvas');
const CTX = CANVAS.getContext('2d');
const HUD_FPS = document.getElementById('fps');

// Game state
let gameState = {
    isRunning: true,
    deltaTime: 0,
    lastFrameTime: performance.now(),
    frameCount: 0,
    fps: 0,
    fpsUpdateTime: 0,
};

/**
 * Resize canvas to match window dimensions
 */
function resizeCanvas() {
    CANVAS.width = window.innerWidth;
    CANVAS.height = window.innerHeight;
}

/**
 * Initialize the game
 */
function init() {
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
}

/**
 * Calculate FPS and deltaTime
 */
function updateTiming() {
    const now = performance.now();
    gameState.deltaTime = (now - gameState.lastFrameTime) / 1000; // deltaTime in seconds
    gameState.lastFrameTime = now;
    gameState.frameCount++;
    gameState.fpsUpdateTime += gameState.deltaTime;

    if (gameState.fpsUpdateTime >= 1) {
        gameState.fps = gameState.frameCount;
        gameState.frameCount = 0;
        gameState.fpsUpdateTime = 0;
        HUD_FPS.textContent = `FPS: ${gameState.fps}`;
    }
}

/**
 * Clear the canvas
 */
function clearCanvas() {
    CTX.fillStyle = '#1a1a1a';
    CTX.fillRect(0, 0, CANVAS.width, CANVAS.height);
}

/**
 * Update game logic
 */
function update() {
    // Placeholder for game logic
}

/**
 * Render the game
 */
function render() {
    clearCanvas();
    // Placeholder for rendering
}

/**
 * Main game loop
 */
function gameLoop() {
    updateTiming();
    update();
    render();
    requestAnimationFrame(gameLoop);
}

// Start the game
init();
gameLoop();
