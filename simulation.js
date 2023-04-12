const SIMULATION_CONFIG = {
  carCount: 2,
  minSpeed: 60,
  maxSpeed: 110,
  acceleration: 140,
  braking: 220,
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

    const width = (ROAD_CONFIG.gridWidth + 1) * ROAD_MODEL.cellWidth;
    const height =
      (ROAD_CONFIG.gridHeight + 1) * ROAD_MODEL.cellHeight;

    // German right-hand traffic lane centers.
    const eastboundLaneOffset = ROAD_CONFIG.roadWidth * 0.75;
    const westboundLaneOffset = ROAD_CONFIG.roadWidth * 0.25;
    const southboundLaneOffset = ROAD_CONFIG.roadWidth * 0.25;
    const northboundLaneOffset = ROAD_CONFIG.roadWidth * 0.75;

    // Horizontal entries (west/east boundaries).
    for (let row = 0; row <= ROAD_CONFIG.gridHeight; row++) {
      const roadY = row * ROAD_MODEL.cellHeight;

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
      const roadX = col * ROAD_MODEL.cellWidth;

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
    const jitter =
      Math.min(ROAD_MODEL.cellWidth, ROAD_MODEL.cellHeight) * 0.18;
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
      length: ROAD_CONFIG.roadWidth * 0.42,
      speed:
        SIMULATION_CONFIG.minSpeed +
        Math.random() *
          (SIMULATION_CONFIG.maxSpeed - SIMULATION_CONFIG.minSpeed),
      cruiseSpeed:
        SIMULATION_CONFIG.minSpeed +
        Math.random() *
          (SIMULATION_CONFIG.maxSpeed - SIMULATION_CONFIG.minSpeed),
      lastIntersectionKey: null,
    };
  }

  update(deltaTime, trafficLightManager) {
    const width = (ROAD_CONFIG.gridWidth + 1) * ROAD_MODEL.cellWidth;
    const height =
      (ROAD_CONFIG.gridHeight + 1) * ROAD_MODEL.cellHeight;

    for (const car of this.cars) {
      this.updateCarMotion(car, deltaTime, trafficLightManager);

      // As soon as a car center leaves the road-network rectangle,
      // respawn it to avoid visible travel in canvas margins.
      if (car.x < 0 || car.x > width || car.y < 0 || car.y > height) {
        Object.assign(car, this.createCarFromRandomSpawn());
      }
    }
  }

  updateCarMotion(car, deltaTime, trafficLightManager) {
    const signal = this.getApproachingSignal(
      car,
      trafficLightManager,
    );
    const shouldStopForSignal =
      signal &&
      signal.state !== 'green' &&
      signal.distanceToStopLine <= signal.brakeDistance;

    if (shouldStopForSignal) {
      car.speed = Math.max(
        0,
        car.speed - SIMULATION_CONFIG.braking * deltaTime,
      );
    } else {
      car.speed = Math.min(
        car.cruiseSpeed,
        car.speed + SIMULATION_CONFIG.acceleration * deltaTime,
      );
    }

    const distance = car.speed * deltaTime;

    if (car.direction === 'E') car.x += distance;
    else if (car.direction === 'W') car.x -= distance;
    else if (car.direction === 'S') car.y += distance;
    else if (car.direction === 'N') car.y -= distance;

    if (signal && signal.state !== 'green') {
      this.clampCarAtStopLine(car, signal);
    }

    this.handleIntersectionTurn(car);
  }

  moveCarAlongDirection(car, deltaTime) {
    const distance = car.speed * deltaTime;

    if (car.direction === 'E') car.x += distance;
    else if (car.direction === 'W') car.x -= distance;
    else if (car.direction === 'S') car.y += distance;
    else if (car.direction === 'N') car.y -= distance;
  }

  getApproachingSignal(car, trafficLightManager) {
    if (!trafficLightManager) {
      return null;
    }

    const blockX = ROAD_MODEL.cellWidth;
    const blockY = ROAD_MODEL.cellHeight;
    const stopOffset = car.length * 0.65;
    const brakeDistance = ROAD_CONFIG.roadWidth * 0.85;

    let gridX = null;
    let gridY = null;
    let stopLine = null;
    let distanceToStopLine = null;

    if (car.direction === 'E') {
      gridX = Math.min(
        ROAD_CONFIG.gridWidth,
        Math.floor(car.x / blockX) + 1,
      );
      gridY = Math.min(
        ROAD_CONFIG.gridHeight,
        Math.floor(car.y / blockY),
      );
      stopLine = gridX * blockX - stopOffset;
      distanceToStopLine = stopLine - car.x;
    } else if (car.direction === 'W') {
      gridX = Math.max(0, Math.floor(car.x / blockX));
      gridY = Math.min(
        ROAD_CONFIG.gridHeight,
        Math.floor(car.y / blockY),
      );
      stopLine = gridX * blockX + stopOffset;
      distanceToStopLine = car.x - stopLine;
    } else if (car.direction === 'S') {
      gridX = Math.min(
        ROAD_CONFIG.gridWidth,
        Math.floor(car.x / blockX),
      );
      gridY = Math.min(
        ROAD_CONFIG.gridHeight,
        Math.floor(car.y / blockY) + 1,
      );
      stopLine = gridY * blockY - stopOffset;
      distanceToStopLine = stopLine - car.y;
    } else if (car.direction === 'N') {
      gridX = Math.min(
        ROAD_CONFIG.gridWidth,
        Math.floor(car.x / blockX),
      );
      gridY = Math.max(0, Math.floor(car.y / blockY));
      stopLine = gridY * blockY + stopOffset;
      distanceToStopLine = car.y - stopLine;
    }

    if (gridX === null || gridY === null) {
      return null;
    }

    return {
      gridX,
      gridY,
      state: trafficLightManager.getStateForDirection(
        gridX,
        gridY,
        car.direction,
      ),
      stopLine,
      distanceToStopLine,
      brakeDistance,
    };
  }

  clampCarAtStopLine(car, signal) {
    if (signal.state === 'green') {
      return;
    }

    if (car.direction === 'E') {
      if (car.x > signal.stopLine) car.x = signal.stopLine;
    } else if (car.direction === 'W') {
      if (car.x < signal.stopLine) car.x = signal.stopLine;
    } else if (car.direction === 'S') {
      if (car.y > signal.stopLine) car.y = signal.stopLine;
    } else if (car.direction === 'N') {
      if (car.y < signal.stopLine) car.y = signal.stopLine;
    }

    if (
      (car.direction === 'E' && car.x >= signal.stopLine) ||
      (car.direction === 'W' && car.x <= signal.stopLine) ||
      (car.direction === 'S' && car.y >= signal.stopLine) ||
      (car.direction === 'N' && car.y <= signal.stopLine)
    ) {
      car.speed = 0;
    }
  }

  handleIntersectionTurn(car) {
    const intersection = this.getCurrentIntersection(car);

    if (!intersection) {
      car.lastIntersectionKey = null;
      return;
    }

    const key = `${intersection.gridX},${intersection.gridY}`;
    if (car.lastIntersectionKey === key) {
      return;
    }

    car.lastIntersectionKey = key;
    const nextDirection = this.pickDirectionAtIntersection(
      intersection.gridX,
      intersection.gridY,
      car.direction,
    );

    car.direction = nextDirection;
    this.snapCarToLaneAtIntersection(
      car,
      intersection.gridX,
      intersection.gridY,
    );
  }

  getCurrentIntersection(car) {
    const half = ROAD_CONFIG.roadWidth * 0.5;

    for (let gx = 0; gx <= ROAD_CONFIG.gridWidth; gx++) {
      for (let gy = 0; gy <= ROAD_CONFIG.gridHeight; gy++) {
        const ix =
          gx * ROAD_MODEL.cellWidth + ROAD_MODEL.cellWidth / 2;
        const iy =
          gy * ROAD_MODEL.cellHeight + ROAD_MODEL.cellHeight / 2;

        if (
          Math.abs(car.x - ix) <= half &&
          Math.abs(car.y - iy) <= half
        ) {
          return { gridX: gx, gridY: gy };
        }
      }
    }

    return null;
  }

  pickDirectionAtIntersection(gridX, gridY, currentDirection) {
    const exits = getValidExitsFromIntersection(gridX, gridY);
    const opposite = this.getOppositeDirection(currentDirection);
    const candidates = exits.filter((dir) => dir !== opposite);

    // If filtering leaves no option (edge case), allow all exits.
    const pool = candidates.length > 0 ? candidates : exits;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  snapCarToLaneAtIntersection(car, gridX, gridY) {
    const ix =
      gridX * ROAD_MODEL.cellWidth + ROAD_MODEL.cellWidth / 2;
    const iy =
      gridY * ROAD_MODEL.cellHeight + ROAD_MODEL.cellHeight / 2;

    if (car.direction === 'E') {
      car.y = iy + ROAD_CONFIG.roadWidth * 0.25;
    } else if (car.direction === 'W') {
      car.y = iy - ROAD_CONFIG.roadWidth * 0.25;
    } else if (car.direction === 'S') {
      car.x = ix - ROAD_CONFIG.roadWidth * 0.25;
    } else if (car.direction === 'N') {
      car.x = ix + ROAD_CONFIG.roadWidth * 0.25;
    }
  }

  getOppositeDirection(direction) {
    if (direction === 'N') return 'S';
    if (direction === 'S') return 'N';
    if (direction === 'E') return 'W';
    return 'E';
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
