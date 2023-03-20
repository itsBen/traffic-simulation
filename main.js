const CONFIG = {
  worldWidth: 1100,
  worldHeight: 720,
  laneWidth: 24,
  roadLanesPerDirection: 1,
  roadThickness: 64,
  carLength: 22,
  carWidth: 14,
  minSpeed: 60,
  maxSpeed: 110,
  followDistance: 28,
  spawnPerSecond: 4,
  maxCars: 70,
  signal: {
    greenSeconds: 8,
    yellowSeconds: 2,
  },
};

const canvas = document.getElementById('simCanvas');
const ctx = canvas.getContext('2d');
const carCountInput = document.getElementById('carCount');
const carCountValue = document.getElementById('carCountValue');
const togglePauseButton = document.getElementById('togglePause');
const resetSimButton = document.getElementById('resetSim');
const hud = document.getElementById('hud');

const state = {
  running: true,
  accumulatorMs: 0,
  lastTs: 0,
  fps: 0,
  fpsCounter: 0,
  fpsTimer: 0,
  targetCarCount: CONFIG.maxCars,
  cars: [],
  map: null,
  trafficController: null,
};

function resizeCanvasToDisplaySize() {
  const ratio = window.devicePixelRatio || 1;
  const displayWidth = canvas.clientWidth;
  const displayHeight = canvas.clientHeight;
  const nextWidth = Math.round(displayWidth * ratio);
  const nextHeight = Math.round(displayHeight * ratio);

  if (canvas.width !== nextWidth || canvas.height !== nextHeight) {
    canvas.width = nextWidth;
    canvas.height = nextHeight;
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.scale(
    nextWidth / CONFIG.worldWidth,
    nextHeight / CONFIG.worldHeight,
  );
}

function updateHud() {
  const phase = state.trafficController
    ? state.trafficController.phase
    : 'N/A';
  hud.innerHTML = [
    `Cars: ${state.cars.length} / ${state.targetCarCount}`,
    `Signal: ${phase}`,
    `FPS: ${state.fps.toFixed(0)}`,
    `Status: ${state.running ? 'Running' : 'Paused'}`,
  ].join('<br>');
}

function initUi() {
  carCountInput.value = String(CONFIG.maxCars);
  carCountValue.textContent = String(CONFIG.maxCars);

  carCountInput.addEventListener('input', () => {
    const value = Number(carCountInput.value);
    state.targetCarCount = value;
    CONFIG.maxCars = value;
    carCountValue.textContent = String(value);
  });

  togglePauseButton.addEventListener('click', () => {
    state.running = !state.running;
    togglePauseButton.textContent = state.running
      ? 'Pause'
      : 'Resume';
  });

  resetSimButton.addEventListener('click', () => {
    resetSimulation();
  });
}

function resetSimulation() {
  state.cars = [];
  state.accumulatorMs = 0;
  state.map = null;
  state.trafficController = null;
}

function makeRoad(id, orientation, center, thickness) {
  if (orientation === 'horizontal') {
    return {
      id,
      orientation,
      x: 0,
      y: center - thickness / 2,
      width: CONFIG.worldWidth,
      height: thickness,
    };
  }

  return {
    id,
    orientation,
    x: center - thickness / 2,
    y: 0,
    width: thickness,
    height: CONFIG.worldHeight,
  };
}

function createWorld() {
  const thickness = CONFIG.roadThickness;
  const horizontalTopY = 245;
  const horizontalBottomY = 475;
  const verticalLeftX = 370;
  const verticalRightX = 730;

  const roads = [
    makeRoad('h-top', 'horizontal', horizontalTopY, thickness),
    makeRoad('h-bottom', 'horizontal', horizontalBottomY, thickness),
    makeRoad('v-left', 'vertical', verticalLeftX, thickness),
    makeRoad('v-right', 'vertical', verticalRightX, thickness),
  ];

  const intersections = [
    {
      id: 'north-west',
      x: verticalLeftX - thickness / 2,
      y: horizontalTopY - thickness / 2,
      size: thickness,
      centerX: verticalLeftX,
      centerY: horizontalTopY,
    },
    {
      id: 'north-east',
      x: verticalRightX - thickness / 2,
      y: horizontalTopY - thickness / 2,
      size: thickness,
      centerX: verticalRightX,
      centerY: horizontalTopY,
    },
    {
      id: 'south-west',
      x: verticalLeftX - thickness / 2,
      y: horizontalBottomY - thickness / 2,
      size: thickness,
      centerX: verticalLeftX,
      centerY: horizontalBottomY,
    },
    {
      id: 'south-east',
      x: verticalRightX - thickness / 2,
      y: horizontalBottomY - thickness / 2,
      size: thickness,
      centerX: verticalRightX,
      centerY: horizontalBottomY,
    },
  ];

  const lanes = [
    {
      id: 'eastbound-top',
      axis: 'x',
      direction: 1,
      y: horizontalTopY - CONFIG.laneWidth / 2,
      min: 0,
      max: CONFIG.worldWidth,
      spawn: {
        x: -50,
        y: horizontalTopY - CONFIG.laneWidth / 2,
        heading: 'E',
      },
      despawn: { minX: CONFIG.worldWidth + 55 },
    },
    {
      id: 'westbound-bottom',
      axis: 'x',
      direction: -1,
      y: horizontalBottomY + CONFIG.laneWidth / 2,
      min: 0,
      max: CONFIG.worldWidth,
      spawn: {
        x: CONFIG.worldWidth + 50,
        y: horizontalBottomY + CONFIG.laneWidth / 2,
        heading: 'W',
      },
      despawn: { maxX: -55 },
    },
    {
      id: 'southbound-left',
      axis: 'y',
      direction: 1,
      x: verticalLeftX + CONFIG.laneWidth / 2,
      min: 0,
      max: CONFIG.worldHeight,
      spawn: {
        x: verticalLeftX + CONFIG.laneWidth / 2,
        y: -50,
        heading: 'S',
      },
      despawn: { minY: CONFIG.worldHeight + 55 },
    },
    {
      id: 'northbound-right',
      axis: 'y',
      direction: -1,
      x: verticalRightX - CONFIG.laneWidth / 2,
      min: 0,
      max: CONFIG.worldHeight,
      spawn: {
        x: verticalRightX - CONFIG.laneWidth / 2,
        y: CONFIG.worldHeight + 50,
        heading: 'N',
      },
      despawn: { maxY: -55 },
    },
  ];

  return {
    roads,
    intersections,
    lanes,
    corridor: {
      horizontalTopY,
      horizontalBottomY,
      verticalLeftX,
      verticalRightX,
    },
  };
}

function ensureCarsCount() {
  // Implemented in later steps.
}

function updateSimulation(dtSeconds) {
  if (!state.map) {
    state.map = createWorld();
  }

  if (!state.trafficController) {
    state.trafficController = { phase: 'boot' };
  }

  ensureCarsCount();

  if (
    state.trafficController &&
    typeof state.trafficController.update === 'function'
  ) {
    state.trafficController.update(dtSeconds);
  }
}

function drawBackground() {
  ctx.fillStyle = '#95af74';
  ctx.fillRect(0, 0, CONFIG.worldWidth, CONFIG.worldHeight);

  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  for (let y = 0; y <= CONFIG.worldHeight; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(CONFIG.worldWidth, y);
    ctx.stroke();
  }
}

function drawRoad(road) {
  ctx.fillStyle = '#2f353a';
  ctx.fillRect(road.x, road.y, road.width, road.height);

  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(road.x, road.y, road.width, road.height);

  ctx.strokeStyle = '#c0b98d';
  ctx.lineWidth = 2;
  if (road.orientation === 'horizontal') {
    const y = road.y + road.height / 2;
    for (let x = 0; x < CONFIG.worldWidth; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x + 4, y);
      ctx.lineTo(x + 16, y);
      ctx.stroke();
    }
  } else {
    const x = road.x + road.width / 2;
    for (let y = 0; y < CONFIG.worldHeight; y += 28) {
      ctx.beginPath();
      ctx.moveTo(x, y + 4);
      ctx.lineTo(x, y + 16);
      ctx.stroke();
    }
  }
}

function drawIntersection(intersection) {
  ctx.fillStyle = '#3b4147';
  ctx.fillRect(
    intersection.x,
    intersection.y,
    intersection.size,
    intersection.size,
  );

  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(
    intersection.x,
    intersection.y,
    intersection.size,
    intersection.size,
  );

  const pad = 10;
  ctx.strokeStyle = 'rgba(255,255,255,0.33)';
  ctx.lineWidth = 1;
  ctx.strokeRect(
    intersection.x + pad,
    intersection.y + pad,
    intersection.size - pad * 2,
    intersection.size - pad * 2,
  );
}

function drawMap(map) {
  for (const road of map.roads) {
    drawRoad(road);
  }
  for (const intersection of map.intersections) {
    drawIntersection(intersection);
  }
}

function render() {
  drawBackground();
  if (state.map) {
    drawMap(state.map);
  }
}

function frame(ts) {
  if (!state.lastTs) {
    state.lastTs = ts;
  }

  const deltaMs = ts - state.lastTs;
  state.lastTs = ts;

  state.fpsCounter += 1;
  state.fpsTimer += deltaMs;
  if (state.fpsTimer >= 300) {
    state.fps = (state.fpsCounter * 1000) / state.fpsTimer;
    state.fpsCounter = 0;
    state.fpsTimer = 0;
  }

  if (state.running) {
    state.accumulatorMs += Math.min(deltaMs, 100);
    const stepMs = 1000 / 60;
    while (state.accumulatorMs >= stepMs) {
      updateSimulation(stepMs / 1000);
      state.accumulatorMs -= stepMs;
    }
  }

  render();
  updateHud();
  requestAnimationFrame(frame);
}

function boot() {
  initUi();
  resizeCanvasToDisplaySize();
  window.addEventListener('resize', resizeCanvasToDisplaySize);
  requestAnimationFrame(frame);
}

boot();
