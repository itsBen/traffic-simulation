// Game constants
const CANVAS = document.getElementById('canvas');
const CTX = CANVAS.getContext('2d');
const HUD_FPS = document.getElementById('fps');
const HUD_CAR_COUNT = document.getElementById('car-count');

// Game state
let gameState = {
  isRunning: true,
  deltaTime: 0,
  lastFrameTime: performance.now(),
  frameCount: 0,
  fps: 0,
  fpsUpdateTime: 0,
};

// Traffic light manager
let trafficLightManager;
let simulation;

/**
 * Resize canvas to match window dimensions
 */
function resizeCanvas() {
  CANVAS.width = window.innerWidth;
  CANVAS.height = window.innerHeight;
  updateRoadDimensions();
  if (simulation) {
    simulation.onRoadGeometryChanged();
    HUD_CAR_COUNT.textContent = `Cars: ${simulation.cars.length}`;
  }
}

/**
 * Initialize the game
 */
async function init() {
  await loadRoadLayout('road-layout.txt');
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  // Road network is drawn in render()
  // Initialize traffic light manager
  trafficLightManager = new TrafficLightManager(
    ROAD_CONFIG.gridWidth,
    ROAD_CONFIG.gridHeight,
  );
  simulation = new Simulation();
  HUD_CAR_COUNT.textContent = `Cars: ${simulation.cars.length}`;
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
  CTX.fillStyle = '#5d8f36';
  CTX.fillRect(0, 0, CANVAS.width, CANVAS.height);
}

/**
 * Update game logic
 */
function update() {
  if (!gameState.isRunning) return;
  // Update traffic lights
  trafficLightManager.update(gameState.deltaTime);
  simulation.update(gameState.deltaTime, trafficLightManager);
}

/**
 * Render the game
 */
function render() {
  clearCanvas();
  initializeRoad(CTX);
  simulation.render(CTX);
  trafficLightManager.draw(CTX);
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

// Start the game after async layout load.
async function start() {
  await init();
  gameLoop();
}

start();
