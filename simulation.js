const SIMULATION_CONFIG = {
  carCount: 1,
  minSpeed: 60,
  maxSpeed: 110,
  acceleration: 140,
  braking: 220,
};

class Simulation {
  constructor() {
    this.cars = [];
    this.spawnPoints = [];
    this.turnDebugOverlayEnabled = true;
    this.turnDebugEvents = [];
    this.rebuildSpawnPoints();
    this.spawnCars(SIMULATION_CONFIG.carCount);
  }

  rebuildSpawnPoints() {
    this.spawnPoints = [];

    const width = ROAD_MODEL.cols * ROAD_MODEL.cellWidth;
    const height = ROAD_MODEL.rows * ROAD_MODEL.cellHeight;
    const lastCol = Math.max(0, ROAD_MODEL.cols - 1);
    const lastRow = Math.max(0, ROAD_MODEL.rows - 1);
    const laneOffset = ROAD_CONFIG.roadWidth * 0.25;

    for (let row = 0; row < ROAD_MODEL.rows; row++) {
      const cellCenterY =
        row * ROAD_MODEL.cellHeight + ROAD_MODEL.cellHeight / 2;
      const westConn = getCellConnections(0, row);
      const eastConn = getCellConnections(lastCol, row);

      if (isRoadCell(0, row) && westConn.E) {
        this.spawnPoints.push({
          x: ROAD_CONFIG.roadWidth * 0.5,
          y: cellCenterY + laneOffset,
          direction: 'E',
        });
      }
      if (isRoadCell(lastCol, row) && eastConn.W) {
        this.spawnPoints.push({
          x: width - ROAD_CONFIG.roadWidth * 0.5,
          y: cellCenterY - laneOffset,
          direction: 'W',
        });
      }
    }

    for (let col = 0; col < ROAD_MODEL.cols; col++) {
      const cellCenterX =
        col * ROAD_MODEL.cellWidth + ROAD_MODEL.cellWidth / 2;
      const northConn = getCellConnections(col, 0);
      const southConn = getCellConnections(col, lastRow);

      if (isRoadCell(col, 0) && northConn.S) {
        this.spawnPoints.push({
          x: cellCenterX - laneOffset,
          y: ROAD_CONFIG.roadWidth * 0.5,
          direction: 'S',
        });
      }
      if (isRoadCell(col, lastRow) && southConn.N) {
        this.spawnPoints.push({
          x: cellCenterX + laneOffset,
          y: height - ROAD_CONFIG.roadWidth * 0.5,
          direction: 'N',
        });
      }
    }

    if (this.spawnPoints.length === 0) {
      this.spawnPoints.push({
        x: width / 2,
        y: height / 2,
        direction: 'E',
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
      pendingTurnDirection: null,
      pendingTurnFrom: null,
      postTurnAlign: null,
      debugSignalState: null,
      debugSignalAdvice: '',
    };
  }

  update(deltaTime, trafficLightManager) {
    const width = (ROAD_CONFIG.gridWidth + 1) * ROAD_MODEL.cellWidth;
    const height =
      (ROAD_CONFIG.gridHeight + 1) * ROAD_MODEL.cellHeight;

    for (const car of this.cars) {
      this.updateCarMotion(car, deltaTime, trafficLightManager);
      if (car.x < 0 || car.x > width || car.y < 0 || car.y > height) {
        Object.assign(car, this.createCarFromRandomSpawn());
      }
    }

    if (this.turnDebugOverlayEnabled) {
      this.pruneTurnDebugEvents();
    }
  }

  updateCarMotion(car, deltaTime, trafficLightManager) {
    // Resolve any pending post-turn lane correction gradually to avoid jumps.
    this.applyPostTurnLaneAlignment(car, deltaTime);

    const signal = this.getApproachingSignal(
      car,
      trafficLightManager,
    );
    const shouldStopForSignal =
      signal &&
      signal.state !== 'green' &&
      signal.distanceToStopLine <= signal.brakeDistance;

    if (signal) {
      car.debugSignalState = signal.state;
      car.debugSignalAdvice =
        signal.state === 'green' ? 'I can drive' : 'I should stop';
    } else {
      car.debugSignalState = null;
      car.debugSignalAdvice = '';
    }

    if (shouldStopForSignal) {
      if (signal.distanceToStopLine <= 0) {
        car.speed = 0;
      } else {
        const targetSpeed = Math.sqrt(
          2 * SIMULATION_CONFIG.braking * signal.distanceToStopLine,
        );
        if (car.speed > targetSpeed) {
          car.speed = Math.max(
            targetSpeed,
            car.speed - SIMULATION_CONFIG.braking * deltaTime,
          );
        } else {
          car.speed = Math.min(
            targetSpeed,
            car.speed +
              SIMULATION_CONFIG.acceleration * deltaTime * 0.5,
          );
        }
      }
    } else {
      car.speed = Math.min(
        car.cruiseSpeed,
        car.speed + SIMULATION_CONFIG.acceleration * deltaTime,
      );
    }

    let distance = car.speed * deltaTime;

    // Prevent forward overshoot of the stop line to avoid visible snap-back.
    if (
      shouldStopForSignal &&
      signal &&
      signal.distanceToStopLine > 0
    ) {
      distance = Math.min(distance, signal.distanceToStopLine);
    }

    if (car.direction === 'E') car.x += distance;
    else if (car.direction === 'W') car.x -= distance;
    else if (car.direction === 'S') car.y += distance;
    else if (car.direction === 'N') car.y -= distance;

    if (signal && signal.state !== 'green') {
      this.clampCarAtStopLine(car, signal);
    }

    this.handleIntersectionTurn(car, deltaTime);
  }

  getApproachingSignal(car, trafficLightManager) {
    if (!trafficLightManager) return null;

    const blockX = ROAD_MODEL.cellWidth;
    const blockY = ROAD_MODEL.cellHeight;
    const lineThickness = Math.max(3, ROAD_CONFIG.roadWidth * 0.06);
    const frontOffset = car.length * 0.5;
    const brakeDistance =
      ROAD_CONFIG.roadWidth * 1.6 + car.length * 0.75;

    const startGridX = Math.floor(car.x / blockX);
    const startGridY = Math.floor(car.y / blockY);
    const maxSteps = Math.max(
      1,
      Math.ceil(
        brakeDistance / Math.max(1, Math.min(blockX, blockY)),
      ) + 2,
    );

    let stepX = 0;
    let stepY = 0;
    if (car.direction === 'E') stepX = 1;
    else if (car.direction === 'W') stepX = -1;
    else if (car.direction === 'S') stepY = 1;
    else if (car.direction === 'N') stepY = -1;

    let gridX = null;
    let gridY = null;

    for (let step = 0; step <= maxSteps; step++) {
      const candidateX = startGridX + stepX * step;
      const candidateY = startGridY + stepY * step;

      if (
        candidateX < 0 ||
        candidateX > ROAD_CONFIG.gridWidth ||
        candidateY < 0 ||
        candidateY > ROAD_CONFIG.gridHeight
      ) {
        break;
      }

      const light = trafficLightManager.getLight(
        candidateX,
        candidateY,
      );
      if (!light) continue;

      const conn = getCellConnections(candidateX, candidateY);
      const isValidApproach =
        (car.direction === 'S' && conn.N) ||
        (car.direction === 'N' && conn.S) ||
        (car.direction === 'E' && conn.W) ||
        (car.direction === 'W' && conn.E);
      if (!isValidApproach) continue;

      gridX = candidateX;
      gridY = candidateY;
      break;
    }

    if (gridX === null || gridY === null) return null;

    const cx = gridX * blockX + blockX / 2;
    const cy = gridY * blockY + blockY / 2;
    let stopLine = null;
    let distanceToStopLine = null;

    if (car.direction === 'E') {
      const lineX = cx - ROAD_CONFIG.roadWidth / 2 - lineThickness;
      stopLine = lineX - frontOffset;
      distanceToStopLine = stopLine - car.x;
    } else if (car.direction === 'W') {
      const lineX = cx + ROAD_CONFIG.roadWidth / 2;
      stopLine = lineX + frontOffset;
      distanceToStopLine = car.x - stopLine;
    } else if (car.direction === 'S') {
      const lineY = cy - ROAD_CONFIG.roadWidth / 2 - lineThickness;
      stopLine = lineY - frontOffset;
      distanceToStopLine = stopLine - car.y;
    } else if (car.direction === 'N') {
      const lineY = cy + ROAD_CONFIG.roadWidth / 2 + lineThickness;
      stopLine = lineY + frontOffset;
      distanceToStopLine = car.y - stopLine;
    }

    // Car has already passed this stop line (e.g. just turned at the junction).
    // Don't re-apply braking or clamping behind the car.
    if (distanceToStopLine < -car.length) return null;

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
    if (signal.state === 'green') return;

    if (car.direction === 'E' && car.x > signal.stopLine)
      car.x = signal.stopLine;
    else if (car.direction === 'W' && car.x < signal.stopLine)
      car.x = signal.stopLine;
    else if (car.direction === 'S' && car.y > signal.stopLine)
      car.y = signal.stopLine;
    else if (car.direction === 'N' && car.y < signal.stopLine)
      car.y = signal.stopLine;

    if (
      (car.direction === 'E' && car.x >= signal.stopLine) ||
      (car.direction === 'W' && car.x <= signal.stopLine) ||
      (car.direction === 'S' && car.y >= signal.stopLine) ||
      (car.direction === 'N' && car.y <= signal.stopLine)
    ) {
      car.speed = 0;
    }
  }

  handleIntersectionTurn(car, deltaTime) {
    const intersection = this.getCurrentIntersection(car);

    if (!intersection) {
      // Just exited a junction: begin smooth post-turn alignment.
      if (car.lastIntersectionKey !== null) {
        const [jx, jy] = car.lastIntersectionKey
          .split(',')
          .map(Number);
        car.postTurnAlign = {
          gridX: jx,
          gridY: jy,
          direction: car.direction,
        };
      }
      car.lastIntersectionKey = null;
      car.pendingTurnDirection = null;
      return;
    }

    // While in a junction, post-turn align target is no longer relevant.
    car.postTurnAlign = null;

    const key = `${intersection.gridX},${intersection.gridY}`;

    if (car.lastIntersectionKey !== key) {
      car.pendingTurnDirection = this.pickDirectionAtIntersection(
        intersection.gridX,
        intersection.gridY,
        car.direction,
      );
      car.pendingTurnFrom = car.direction;
      car.lastIntersectionKey = key;
    }

    // Already committed — wait for exit snap.
    if (!car.pendingTurnDirection) return;

    // Smoothly correct only the axis perpendicular to travel direction.
    // Capped to avoid any visual jump on occasional frame-time spikes.
    const inJunctionMaxShift = Math.max(
      0.25,
      Math.min(2.0, car.speed * deltaTime * 0.35),
    );
    this.shiftCarTowardLaneAtIntersection(
      car,
      intersection.gridX,
      intersection.gridY,
      car.direction,
      inJunctionMaxShift,
    );

    if (!this.hasReachedTurnPoint(car, intersection)) return;

    // Commit direction. Lane alignment for the new direction happens via the
    // exit snap when the car leaves the junction box.
    const prevDir = car.pendingTurnFrom;
    const nextDir = car.pendingTurnDirection;
    car.direction = nextDir;
    car.pendingTurnDirection = null;

    if (this.turnDebugOverlayEnabled) {
      this.recordTurnDebugEvent(
        car,
        intersection.gridX,
        intersection.gridY,
        prevDir,
        nextDir,
      );
    }
  }

  recordTurnDebugEvent(
    car,
    gridX,
    gridY,
    fromDirection,
    toDirection,
  ) {
    const laneErrorPx = this.getLaneCenterError(
      car.x,
      car.y,
      gridX,
      gridY,
      toDirection,
    );
    this.turnDebugEvents.push({
      x: car.x,
      y: car.y,
      fromDirection,
      toDirection,
      turnType: this.getTurnType(fromDirection, toDirection),
      laneErrorPx,
      createdAt: performance.now(),
    });
  }

  getLaneCenterError(x, y, gridX, gridY, direction) {
    const ix =
      gridX * ROAD_MODEL.cellWidth + ROAD_MODEL.cellWidth / 2;
    const iy =
      gridY * ROAD_MODEL.cellHeight + ROAD_MODEL.cellHeight / 2;
    const off = ROAD_CONFIG.roadWidth * 0.25;
    if (direction === 'E') return y - (iy + off);
    if (direction === 'W') return y - (iy - off);
    if (direction === 'S') return x - (ix - off);
    return x - (ix + off);
  }

  getTurnType(fromDirection, toDirection) {
    if (fromDirection === toDirection) return 'STRAIGHT';
    const rightTurns = { N: 'E', E: 'S', S: 'W', W: 'N' };
    if (rightTurns[fromDirection] === toDirection) return 'RIGHT';
    if (this.getOppositeDirection(fromDirection) === toDirection)
      return 'U';
    return 'LEFT';
  }

  pruneTurnDebugEvents() {
    const now = performance.now();
    this.turnDebugEvents = this.turnDebugEvents.filter(
      (e) => now - e.createdAt <= 8000,
    );
  }

  hasReachedTurnPoint(car, intersection) {
    const ix =
      intersection.gridX * ROAD_MODEL.cellWidth +
      ROAD_MODEL.cellWidth / 2;
    const iy =
      intersection.gridY * ROAD_MODEL.cellHeight +
      ROAD_MODEL.cellHeight / 2;
    if (car.direction === 'E') return car.x >= ix;
    if (car.direction === 'W') return car.x <= ix;
    if (car.direction === 'S') return car.y >= iy;
    return car.y <= iy;
  }

  getCurrentIntersection(car) {
    return getIntersectionAt(car.x, car.y);
  }

  pickDirectionAtIntersection(gridX, gridY, currentDirection) {
    const exits = getValidExitsFromIntersection(gridX, gridY);
    const opposite = this.getOppositeDirection(currentDirection);
    const candidates = exits.filter((dir) => dir !== opposite);
    const pool = candidates.length > 0 ? candidates : exits;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  snapCarToLaneAtIntersection(car, gridX, gridY, direction) {
    const ix =
      gridX * ROAD_MODEL.cellWidth + ROAD_MODEL.cellWidth / 2;
    const iy =
      gridY * ROAD_MODEL.cellHeight + ROAD_MODEL.cellHeight / 2;
    if (direction === 'E') car.y = iy + ROAD_CONFIG.roadWidth * 0.25;
    else if (direction === 'W')
      car.y = iy - ROAD_CONFIG.roadWidth * 0.25;
    else if (direction === 'S')
      car.x = ix - ROAD_CONFIG.roadWidth * 0.25;
    else if (direction === 'N')
      car.x = ix + ROAD_CONFIG.roadWidth * 0.25;
  }

  shiftCarTowardLaneAtIntersection(
    car,
    gridX,
    gridY,
    direction,
    maxShift,
  ) {
    const ix =
      gridX * ROAD_MODEL.cellWidth + ROAD_MODEL.cellWidth / 2;
    const iy =
      gridY * ROAD_MODEL.cellHeight + ROAD_MODEL.cellHeight / 2;
    const off = ROAD_CONFIG.roadWidth * 0.25;

    if (direction === 'E' || direction === 'W') {
      const targetY = direction === 'E' ? iy + off : iy - off;
      const dy = targetY - car.y;
      car.y += Math.sign(dy) * Math.min(Math.abs(dy), maxShift);
      return;
    }

    const targetX = direction === 'S' ? ix - off : ix + off;
    const dx = targetX - car.x;
    car.x += Math.sign(dx) * Math.min(Math.abs(dx), maxShift);
  }

  applyPostTurnLaneAlignment(car, deltaTime) {
    if (!car.postTurnAlign) {
      return;
    }

    const { gridX, gridY, direction } = car.postTurnAlign;
    const ix =
      gridX * ROAD_MODEL.cellWidth + ROAD_MODEL.cellWidth / 2;
    const iy =
      gridY * ROAD_MODEL.cellHeight + ROAD_MODEL.cellHeight / 2;
    const off = ROAD_CONFIG.roadWidth * 0.25;

    // Cap lateral correction per frame to avoid any visible jump.
    const maxShift = Math.max(
      0.25,
      Math.min(2.0, car.speed * deltaTime * 0.35),
    );

    if (direction === 'E' || direction === 'W') {
      const targetY = direction === 'E' ? iy + off : iy - off;
      const dy = targetY - car.y;
      if (Math.abs(dy) <= maxShift) {
        car.y = targetY;
        car.postTurnAlign = null;
      } else {
        car.y += Math.sign(dy) * maxShift;
      }
      return;
    }

    const targetX = direction === 'S' ? ix - off : ix + off;
    const dx = targetX - car.x;
    if (Math.abs(dx) <= maxShift) {
      car.x = targetX;
      car.postTurnAlign = null;
    } else {
      car.x += Math.sign(dx) * maxShift;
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

  drawTurnDebugOverlay(ctx) {
    ctx.save();
    ctx.font = '12px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';

    // Per-car direction tag that follows each car.
    ctx.font = '10px monospace';
    for (const car of this.cars) {
      const directionLabel = `dir:${car.direction}`;
      const adviceLabel = car.debugSignalAdvice;
      const directionWidth = ctx.measureText(directionLabel).width;
      const adviceWidth = adviceLabel
        ? ctx.measureText(adviceLabel).width
        : 0;
      const boxWidth = Math.max(directionWidth, adviceWidth) + 8;
      const boxHeight = adviceLabel ? 28 : 14;
      const rawX = car.x - boxWidth / 2;
      const rawY = car.y - car.size * 0.9 - boxHeight;
      const boxX = Math.max(
        2,
        Math.min(rawX, CANVAS.width - boxWidth - 2),
      );
      const boxY = Math.max(
        2,
        Math.min(rawY, CANVAS.height - boxHeight - 2),
      );

      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(boxX, boxY, boxWidth, boxHeight);
      ctx.fillStyle = '#8be9fd';
      ctx.fillText(directionLabel, boxX + 4, boxY + 11);

      if (adviceLabel) {
        let adviceColor = '#cfd8dc';
        if (car.debugSignalState === 'green') adviceColor = '#00E676';
        else if (car.debugSignalState === 'red')
          adviceColor = '#FF5252';
        else if (car.debugSignalState === 'yellow')
          adviceColor = '#FFD54F';

        ctx.fillStyle = adviceColor;
        ctx.fillText(adviceLabel, boxX + 4, boxY + 24);
      }
    }

    ctx.font = '12px monospace';

    for (const event of this.turnDebugEvents) {
      const hasIssue = Math.abs(event.laneErrorPx) > 2;
      const color = hasIssue ? '#FF5252' : '#00E676';

      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(event.x, event.y, 8, 0, Math.PI * 2);
      ctx.stroke();

      const from = this.getOppositeDirection(event.fromDirection);
      const label = `from:${from} to:${event.toDirection} ${event.turnType} err:${event.laneErrorPx.toFixed(1)}`;
      const tx = Math.max(
        8,
        Math.min(event.x + 10, CANVAS.width - 220),
      );
      const ty = Math.max(18, event.y - 10);

      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(
        tx - 4,
        ty - 14,
        ctx.measureText(label).width + 8,
        16,
      );
      ctx.fillStyle = color;
      ctx.fillText(label, tx, ty);
    }

    ctx.restore();
  }

  setTurnDebugOverlayEnabled(enabled) {
    this.turnDebugOverlayEnabled = Boolean(enabled);
    if (!this.turnDebugOverlayEnabled) this.turnDebugEvents = [];
  }

  isTurnDebugOverlayEnabled() {
    return this.turnDebugOverlayEnabled;
  }

  onRoadGeometryChanged() {
    this.rebuildSpawnPoints();
    this.spawnCars(SIMULATION_CONFIG.carCount);
  }
}
