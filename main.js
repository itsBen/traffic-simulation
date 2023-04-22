// Game constants
const CANVAS = document.getElementById('canvas');
const CTX = CANVAS.getContext('2d');
const STAGE = document.getElementById('sim-stage');
const HUD_FPS = document.getElementById('fps');
const HUD_CAR_COUNT = document.getElementById('car-count');
const TOGGLE_DEBUG_BTN = document.getElementById('toggle-debug');
const TOGGLE_EVENT_LOG_BTN = document.getElementById(
  'toggle-event-log',
);
const SIM_CAR_COUNT_INPUT = document.getElementById('sim-car-count');
const SIM_MIN_SPEED_INPUT = document.getElementById('sim-min-speed');
const SIM_MAX_SPEED_INPUT = document.getElementById('sim-max-speed');
const SIM_ACCEL_INPUT = document.getElementById('sim-acceleration');
const SIM_BRAKE_INPUT = document.getElementById('sim-braking');
const EVENT_FILTERS = document.getElementById('event-filters');
const EVENT_LOG = document.getElementById('event-log');
const EVENT_LOG_ITEMS = document.getElementById('event-log-items');

// Game state
let gameState = {
  deltaTime: 0,
  lastFrameTime: performance.now(),
  frameCount: 0,
  fps: 0,
  fpsUpdateTime: 0,
  eventLogVisible: true,
};

// Traffic light manager
let trafficLightManager;
let simulation;

/**
 * Resize canvas to match window dimensions
 */
function resizeCanvas() {
  CANVAS.width = STAGE.clientWidth;
  CANVAS.height = STAGE.clientHeight;
  updateRoadDimensions();
  if (simulation) {
    simulation.onRoadGeometryChanged();
    HUD_CAR_COUNT.textContent = `Cars: ${simulation.cars.length}`;
  }
}

function updateDebugButtonLabel() {
  if (!simulation) {
    TOGGLE_DEBUG_BTN.textContent = 'Debug Overlay: ON';
    TOGGLE_DEBUG_BTN.classList.remove('off');
    return;
  }

  const enabled = simulation.isTurnDebugOverlayEnabled();
  TOGGLE_DEBUG_BTN.textContent = enabled
    ? 'Debug Overlay: ON'
    : 'Debug Overlay: OFF';
  TOGGLE_DEBUG_BTN.classList.toggle('off', !enabled);
}

function updateEventLogButtonLabel() {
  if (!TOGGLE_EVENT_LOG_BTN) {
    return;
  }

  TOGGLE_EVENT_LOG_BTN.textContent = gameState.eventLogVisible
    ? 'Live Log: ON'
    : 'Live Log: OFF';
  TOGGLE_EVENT_LOG_BTN.classList.toggle(
    'off',
    !gameState.eventLogVisible,
  );

  if (EVENT_LOG) {
    EVENT_LOG.style.display = gameState.eventLogVisible
      ? 'block'
      : 'none';
  }
}

function readSimulationInputs() {
  return {
    carCount: Number(SIM_CAR_COUNT_INPUT?.value),
    minSpeed: Number(SIM_MIN_SPEED_INPUT?.value),
    maxSpeed: Number(SIM_MAX_SPEED_INPUT?.value),
    acceleration: Number(SIM_ACCEL_INPUT?.value),
    braking: Number(SIM_BRAKE_INPUT?.value),
  };
}

function syncSimulationInputs() {
  if (!simulation) {
    return;
  }

  const config = simulation.getConfig();
  if (SIM_CAR_COUNT_INPUT)
    SIM_CAR_COUNT_INPUT.value = String(config.carCount);
  if (SIM_MIN_SPEED_INPUT)
    SIM_MIN_SPEED_INPUT.value = String(Math.round(config.minSpeed));
  if (SIM_MAX_SPEED_INPUT)
    SIM_MAX_SPEED_INPUT.value = String(Math.round(config.maxSpeed));
  if (SIM_ACCEL_INPUT)
    SIM_ACCEL_INPUT.value = String(Math.round(config.acceleration));
  if (SIM_BRAKE_INPUT)
    SIM_BRAKE_INPUT.value = String(Math.round(config.braking));
}

function applySimulationInputs() {
  if (!simulation) {
    return;
  }

  simulation.setConfig(readSimulationInputs());
  HUD_CAR_COUNT.textContent = `Cars: ${simulation.cars.length}`;
  syncSimulationInputs();
}

function setupUiControls() {
  TOGGLE_DEBUG_BTN.addEventListener('click', () => {
    if (!simulation) {
      return;
    }

    const next = !simulation.isTurnDebugOverlayEnabled();
    simulation.setTurnDebugOverlayEnabled(next);
    updateDebugButtonLabel();
  });

  TOGGLE_EVENT_LOG_BTN?.addEventListener('click', () => {
    gameState.eventLogVisible = !gameState.eventLogVisible;
    updateEventLogButtonLabel();
  });

  EVENT_FILTERS?.addEventListener('change', (event) => {
    if (!simulation) {
      return;
    }

    const target = event.target;
    if (!(target instanceof HTMLInputElement)) {
      return;
    }

    const filterKey = target.dataset.eventFilter;
    if (!filterKey) {
      return;
    }

    simulation.setEventFilterEnabled(filterKey, target.checked);
  });

  const settingInputs = [
    SIM_CAR_COUNT_INPUT,
    SIM_MIN_SPEED_INPUT,
    SIM_MAX_SPEED_INPUT,
    SIM_ACCEL_INPUT,
    SIM_BRAKE_INPUT,
  ];
  for (const input of settingInputs) {
    input?.addEventListener('change', applySimulationInputs);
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
  syncSimulationInputs();
  updateDebugButtonLabel();
  updateEventLogButtonLabel();
}

/**
 * Calculate FPS and deltaTime
 */
function updateTiming() {
  const now = performance.now();
  // Cap delta-time to avoid large simulation jumps after frame stalls/tab switches.
  gameState.deltaTime = Math.min(
    (now - gameState.lastFrameTime) / 1000,
    1 / 30,
  );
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
  // Update traffic lights
  trafficLightManager.update(
    gameState.deltaTime,
    simulation.emitExternalEvent.bind(simulation),
  );
  simulation.update(gameState.deltaTime, trafficLightManager);
}

function renderLiveEventLog() {
  if (!simulation || !EVENT_LOG_ITEMS || !gameState.eventLogVisible) {
    return;
  }

  const events = simulation.getLiveLogEvents(24);
  EVENT_LOG_ITEMS.innerHTML = events
    .map((event) => {
      const time = (event.createdAt / 1000).toFixed(2);
      const message = event.message || event.eventType;
      return `<div class="event-log-item">[${time}] ${event.id} ${message}</div>`;
    })
    .join('');
}

/**
 * Render the game
 */
function render() {
  clearCanvas();
  initializeRoad(CTX);
  simulation.render(CTX);
  trafficLightManager.draw(CTX);
  if (simulation.isTurnDebugOverlayEnabled()) {
    simulation.drawTurnDebugOverlay(CTX);
  }
  renderLiveEventLog();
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
  setupUiControls();
  await init();
  gameLoop();
}

start();
