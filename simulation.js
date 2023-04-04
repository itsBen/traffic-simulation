const SIMULATION_CONFIG = {
  carCount: 24,
};

class Simulation {
  constructor() {
    this.cars = [];
    this.spawnPoints = [];
    this.rebuildSpawnPoints();
    this.spawnCars(SIMULATION_CONFIG.carCount);
  }

  rebuildSpawnPoints() {
    this.spawnPoints = [];

    const width = (ROAD_CONFIG.gridWidth + 1) * ROAD_CONFIG.blockSize;
    const height =
      (ROAD_CONFIG.gridHeight + 1) * ROAD_CONFIG.blockSize;

    // German right-hand traffic lane centers.
    const eastboundLaneOffset = ROAD_CONFIG.roadWidth * 0.75;
    const westboundLaneOffset = ROAD_CONFIG.roadWidth * 0.25;
    const southboundLaneOffset = ROAD_CONFIG.roadWidth * 0.25;
    const northboundLaneOffset = ROAD_CONFIG.roadWidth * 0.75;

    // Horizontal entries (west/east boundaries).
    for (let row = 0; row <= ROAD_CONFIG.gridHeight; row++) {
      const roadY = row * ROAD_CONFIG.blockSize;

      // Entering from west boundary, driving east.
      this.spawnPoints.push({
        x: ROAD_CONFIG.roadWidth * 0.5,
        y: roadY + eastboundLaneOffset,
        direction: 'E',
      });

      // Entering from east boundary, driving west.
      this.spawnPoints.push({
        x: width - ROAD_CONFIG.roadWidth * 0.5,
        y: roadY + westboundLaneOffset,
        direction: 'W',
      });
    }

    // Vertical entries (north/south boundaries).
    for (let col = 0; col <= ROAD_CONFIG.gridWidth; col++) {
      const roadX = col * ROAD_CONFIG.blockSize;

      // Entering from north boundary, driving south.
      this.spawnPoints.push({
        x: roadX + southboundLaneOffset,
        y: ROAD_CONFIG.roadWidth * 0.5,
        direction: 'S',
      });

      // Entering from south boundary, driving north.
      this.spawnPoints.push({
        x: roadX + northboundLaneOffset,
        y: height - ROAD_CONFIG.roadWidth * 0.5,
        direction: 'N',
      });
    }
  }

  spawnCars(count) {
    this.cars = [];
    for (let i = 0; i < count; i++) {
      this.cars.push(this.createCarFromRandomSpawn());
    }
  }

  setCarCount(count) {
    SIMULATION_CONFIG.carCount = Math.max(1, Math.floor(count));
    this.spawnCars(SIMULATION_CONFIG.carCount);
  }

  createCarFromRandomSpawn() {
    const spawn =
      this.spawnPoints[
        Math.floor(Math.random() * this.spawnPoints.length)
      ];

    // Keep a tiny jitter along travel axis to avoid exact overlap before movement exists.
    const jitter = ROAD_CONFIG.blockSize * 0.18;
    let x = spawn.x;
    let y = spawn.y;

    if (spawn.direction === 'E') x += Math.random() * jitter;
    if (spawn.direction === 'W') x -= Math.random() * jitter;
    if (spawn.direction === 'S') y += Math.random() * jitter;
    if (spawn.direction === 'N') y -= Math.random() * jitter;

    return {
      x,
      y,
      direction: spawn.direction,
      color: getRandomCarColor(),
      size: ROAD_CONFIG.roadWidth * 0.45,
    };
  }

  update() {
    // Commit 8 will add movement.
  }

  render(ctx) {
    for (const car of this.cars) {
      drawCarSprite(
        ctx,
        car.x,
        car.y,
        car.size,
        car.color,
        car.direction,
      );
    }
  }

  onRoadGeometryChanged() {
    this.rebuildSpawnPoints();
    this.spawnCars(SIMULATION_CONFIG.carCount);
  }
}
