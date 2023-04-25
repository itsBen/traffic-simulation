const SIMULATION_CONFIG = {
  carCount: 1,
  minSpeed: 60,
  maxSpeed: 110,
  acceleration: 140,
  braking: 220,
};

const EVENT_CONFIG = {
  maxStoredEvents: 400,
  overlayLifetimeMs: 8000,
};

class Simulation {
  constructor() {
    this.cars = [];
    this.spawnPoints = [];
    this.turnDebugOverlayEnabled = true;
    this.turnDebugEvents = [];
    this.nextCarId = 1;
    this.nextEventId = 1;
    this.eventLog = [];
    this.eventFilters = {
      car: true,
      trafficLight: true,
      junction: true,
      accelerate: true,
      brake: true,
      stop: true,
      turn: true,
    };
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

  getConfig() {
    return {
      carCount: SIMULATION_CONFIG.carCount,
      minSpeed: SIMULATION_CONFIG.minSpeed,
      maxSpeed: SIMULATION_CONFIG.maxSpeed,
      acceleration: SIMULATION_CONFIG.acceleration,
      braking: SIMULATION_CONFIG.braking,
    };
  }

  setConfig(partialConfig) {
    if (!partialConfig || typeof partialConfig !== 'object') {
      return this.getConfig();
    }

    if (Number.isFinite(partialConfig.carCount)) {
      this.setCarCount(partialConfig.carCount);
    }

    const hasMin = Number.isFinite(partialConfig.minSpeed);
    const hasMax = Number.isFinite(partialConfig.maxSpeed);

    let nextMin = hasMin
      ? Number(partialConfig.minSpeed)
      : SIMULATION_CONFIG.minSpeed;
    let nextMax = hasMax
      ? Number(partialConfig.maxSpeed)
      : SIMULATION_CONFIG.maxSpeed;

    nextMin = Math.max(5, nextMin);
    nextMax = Math.max(5, nextMax);
    if (nextMin > nextMax) {
      const temp = nextMin;
      nextMin = nextMax;
      nextMax = temp;
    }

    SIMULATION_CONFIG.minSpeed = nextMin;
    SIMULATION_CONFIG.maxSpeed = nextMax;

    if (Number.isFinite(partialConfig.acceleration)) {
      SIMULATION_CONFIG.acceleration = Math.max(
        10,
        Number(partialConfig.acceleration),
      );
    }
    if (Number.isFinite(partialConfig.braking)) {
      SIMULATION_CONFIG.braking = Math.max(
        10,
        Number(partialConfig.braking),
      );
    }

    for (const car of this.cars) {
      if (
        car.cruiseSpeed < SIMULATION_CONFIG.minSpeed ||
        car.cruiseSpeed > SIMULATION_CONFIG.maxSpeed
      ) {
        car.cruiseSpeed =
          SIMULATION_CONFIG.minSpeed +
          Math.random() *
            (SIMULATION_CONFIG.maxSpeed - SIMULATION_CONFIG.minSpeed);
      }

      car.speed = Math.max(
        0,
        Math.min(car.speed, SIMULATION_CONFIG.maxSpeed),
      );
    }

    return this.getConfig();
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
      id: `car-${this.nextCarId++}`,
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
      lastMotionEventType: null,
      lastMotionEventAt: 0,
      debugSignalState: null,
      debugSignalAdvice: '',
    };
  }

  update(deltaTime, trafficLightManager) {
    const width = ROAD_MODEL.cols * ROAD_MODEL.cellWidth;
    const height = ROAD_MODEL.rows * ROAD_MODEL.cellHeight;

    for (const car of this.cars) {
      this.updateCarMotion(car, deltaTime, trafficLightManager);
      if (car.x < 0 || car.x > width || car.y < 0 || car.y > height) {
        Object.assign(car, this.createCarFromRandomSpawn());
      }
    }

    if (this.turnDebugOverlayEnabled) {
      this.pruneTurnDebugEvents();
      this.pruneEventLog();
    }
  }

  updateCarMotion(car, deltaTime, trafficLightManager) {
    // Resolve any pending post-turn lane correction gradually to avoid jumps.
    this.applyPostTurnLaneAlignment(car, deltaTime);

    const signal = this.getApproachingSignal(
      car,
      trafficLightManager,
    );
    const lead = this.getLeadCarInLane(car);
    const desiredFollowGap = this.getDesiredFollowGap(car);
    const shouldStopForSignal =
      signal &&
      signal.state !== 'green' &&
      signal.distanceToStopLine <= signal.brakeDistance;
    const shouldStopForCar = lead && lead.gap <= desiredFollowGap;
    const previousSpeed = car.speed;

    this.updateSignalDebugState(car, signal);

    const targetSpeedLimit = this.getTargetSpeedLimit(
      car,
      signal,
      lead,
      shouldStopForSignal,
      desiredFollowGap,
    );

    car.speed = this.approachTargetSpeed(
      car.speed,
      targetSpeedLimit,
      deltaTime,
    );

    const now = performance.now();
    const motionEventType = this.getMotionEventType(
      car,
      previousSpeed,
      shouldStopForSignal,
      signal,
      shouldStopForCar,
      lead,
    );

    if (
      motionEventType &&
      (motionEventType !== car.lastMotionEventType ||
        now - car.lastMotionEventAt > 350)
    ) {
      this.emitEvent({
        entityType: 'car',
        entityId: car.id,
        eventType: motionEventType,
        x: car.x,
        y: car.y,
        meta: {
          direction: car.direction,
          speed: car.speed,
          signalState: signal ? signal.state : null,
        },
        message:
          motionEventType === 'CAR_STOP'
            ? shouldStopForCar && lead
              ? `${car.id} stopped behind ${lead.car.id}`
              : `${car.id} stopped for ${signal ? signal.state : 'signal'}`
            : motionEventType === 'CAR_BRAKE'
              ? `${car.id} braking`
              : `${car.id} accelerating`,
      });
      car.lastMotionEventType = motionEventType;
      car.lastMotionEventAt = now;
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

    if (lead && lead.gap > 0) {
      const hardGap = Math.max(1.5, car.length * 0.12);
      distance = Math.min(distance, Math.max(0, lead.gap - hardGap));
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

  // Keep a small dynamic buffer so following cars react sooner at higher speeds.
  getDesiredFollowGap(car) {
    return Math.max(
      car.length * 1.1,
      ROAD_CONFIG.roadWidth * 0.12 + car.speed * 0.35,
    );
  }

  updateSignalDebugState(car, signal) {
    if (!signal) {
      car.debugSignalState = null;
      car.debugSignalAdvice = '';
      return;
    }

    car.debugSignalState = signal.state;
    car.debugSignalAdvice =
      signal.state === 'green' ? 'I can drive' : 'I should stop';
  }

  getTargetSpeedLimit(
    car,
    signal,
    lead,
    shouldStopForSignal,
    desiredFollowGap,
  ) {
    let targetSpeedLimit = car.cruiseSpeed;

    if (shouldStopForSignal && signal) {
      if (signal.distanceToStopLine <= 0) {
        targetSpeedLimit = 0;
      } else {
        const signalTarget = Math.sqrt(
          2 * SIMULATION_CONFIG.braking * signal.distanceToStopLine,
        );
        targetSpeedLimit = Math.min(targetSpeedLimit, signalTarget);
      }
    }

    if (lead) {
      if (lead.gap <= 0) {
        targetSpeedLimit = 0;
      } else {
        const followClearance = Math.max(
          0,
          lead.gap - desiredFollowGap,
        );
        const followTarget = Math.sqrt(
          2 * SIMULATION_CONFIG.braking * followClearance,
        );
        targetSpeedLimit = Math.min(targetSpeedLimit, followTarget);
      }
    }

    return targetSpeedLimit;
  }

  approachTargetSpeed(currentSpeed, targetSpeed, deltaTime) {
    if (currentSpeed > targetSpeed) {
      return Math.max(
        targetSpeed,
        currentSpeed - SIMULATION_CONFIG.braking * deltaTime,
      );
    }

    return Math.min(
      targetSpeed,
      currentSpeed + SIMULATION_CONFIG.acceleration * deltaTime,
    );
  }

  getMotionEventType(
    car,
    previousSpeed,
    shouldStopForSignal,
    signal,
    shouldStopForCar,
    lead,
  ) {
    if (
      (shouldStopForSignal &&
        signal &&
        signal.distanceToStopLine <= 0) ||
      (shouldStopForCar && lead && lead.gap <= 0.5)
    ) {
      return 'CAR_STOP';
    }
    if (car.speed < previousSpeed - 0.5) return 'CAR_BRAKE';
    if (car.speed > previousSpeed + 0.5) return 'CAR_ACCELERATE';
    return null;
  }

  getLeadCarInLane(car) {
    const laneTolerance = ROAD_CONFIG.roadWidth * 0.22;
    let nearest = null;
    let nearestGap = Infinity;

    for (const other of this.cars) {
      if (other === car) continue;
      if (other.direction !== car.direction) continue;

      let along = 0;
      let lateral = 0;

      if (car.direction === 'E') {
        along = other.x - car.x;
        lateral = Math.abs(other.y - car.y);
      } else if (car.direction === 'W') {
        along = car.x - other.x;
        lateral = Math.abs(other.y - car.y);
      } else if (car.direction === 'S') {
        along = other.y - car.y;
        lateral = Math.abs(other.x - car.x);
      } else {
        along = car.y - other.y;
        lateral = Math.abs(other.x - car.x);
      }

      if (along <= 0) continue;
      if (lateral > laneTolerance) continue;

      const gap = along - (car.length * 0.5 + other.length * 0.5);
      if (gap < nearestGap) {
        nearestGap = gap;
        nearest = other;
      }
    }

    if (!nearest) return null;
    return { car: nearest, gap: nearestGap };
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
        this.emitEvent({
          entityType: 'junction',
          entityId: `junction-${jx}-${jy}`,
          eventType: 'JUNCTION_EXIT',
          x: jx * ROAD_MODEL.cellWidth + ROAD_MODEL.cellWidth / 2,
          y: jy * ROAD_MODEL.cellHeight + ROAD_MODEL.cellHeight / 2,
          meta: { carId: car.id, direction: car.direction },
          message: `${car.id} exited junction ${jx},${jy}`,
        });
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
      this.emitEvent({
        entityType: 'junction',
        entityId: `junction-${intersection.gridX}-${intersection.gridY}`,
        eventType: 'JUNCTION_ENTER',
        x:
          intersection.gridX * ROAD_MODEL.cellWidth +
          ROAD_MODEL.cellWidth / 2,
        y:
          intersection.gridY * ROAD_MODEL.cellHeight +
          ROAD_MODEL.cellHeight / 2,
        meta: { carId: car.id, direction: car.direction },
        message: `${car.id} entered junction ${intersection.gridX},${intersection.gridY}`,
      });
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
    const turnType = this.getTurnType(fromDirection, toDirection);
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
      turnType,
      laneErrorPx,
      createdAt: performance.now(),
    });

    this.emitEvent({
      entityType: 'car',
      entityId: car.id,
      eventType: 'CAR_TURN',
      x: car.x,
      y: car.y,
      meta: {
        fromDirection,
        toDirection,
        turnType,
        gridX,
        gridY,
      },
      message: `${car.id} turn ${fromDirection}->${toDirection} at ${gridX},${gridY}`,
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
      (e) => now - e.createdAt <= EVENT_CONFIG.overlayLifetimeMs,
    );
  }

  pruneEventLog() {
    const now = performance.now();
    this.eventLog = this.eventLog.filter(
      (event) =>
        now - event.createdAt <= EVENT_CONFIG.overlayLifetimeMs,
    );
  }

  emitEvent({
    entityType,
    entityId,
    eventType,
    x,
    y,
    meta = {},
    message = '',
  }) {
    const event = {
      id: `evt-${this.nextEventId++}`,
      entityType,
      entityId,
      eventType,
      x,
      y,
      meta,
      message,
      createdAt: performance.now(),
    };
    this.eventLog.push(event);
    if (this.eventLog.length > EVENT_CONFIG.maxStoredEvents) {
      this.eventLog.splice(
        0,
        this.eventLog.length - EVENT_CONFIG.maxStoredEvents,
      );
    }
  }

  emitExternalEvent(event) {
    this.emitEvent(event);
  }

  setEventFilterEnabled(filterKey, enabled) {
    if (
      Object.prototype.hasOwnProperty.call(
        this.eventFilters,
        filterKey,
      )
    ) {
      this.eventFilters[filterKey] = Boolean(enabled);
    }
  }

  getLiveLogEvents(limit = 24) {
    const filtered = this.eventLog.filter((event) =>
      this.shouldShowEvent(event),
    );
    return filtered.slice(-limit).reverse();
  }

  shouldShowEvent(event) {
    if (!this.eventFilters[event.entityType]) return false;

    if (
      event.eventType === 'CAR_ACCELERATE' &&
      !this.eventFilters.accelerate
    )
      return false;
    if (event.eventType === 'CAR_BRAKE' && !this.eventFilters.brake)
      return false;
    if (event.eventType === 'CAR_STOP' && !this.eventFilters.stop)
      return false;
    if (event.eventType === 'CAR_TURN' && !this.eventFilters.turn)
      return false;

    return true;
  }

  getEventColor(event) {
    if (event.entityType === 'trafficLight') return '#ffd54f';
    if (event.entityType === 'junction') return '#80deea';
    if (event.eventType === 'CAR_STOP') return '#ff5252';
    if (event.eventType === 'CAR_BRAKE') return '#ffab40';
    if (event.eventType === 'CAR_TURN') return '#7c4dff';
    return '#00e676';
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

    const now = performance.now();
    for (const event of this.eventLog) {
      if (now - event.createdAt > EVENT_CONFIG.overlayLifetimeMs) {
        continue;
      }
      if (!this.shouldShowEvent(event)) {
        continue;
      }

      const color = this.getEventColor(event);
      const px = typeof event.x === 'number' ? event.x : 12;
      const py = typeof event.y === 'number' ? event.y : 24;

      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.stroke();

      const label = `${event.id} ${event.eventType}`;
      const tx = Math.max(8, Math.min(px + 10, CANVAS.width - 230));
      const ty = Math.max(18, py - 10);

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
