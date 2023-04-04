/**
 * Traffic Light class
 * Each intersection has one traffic light controlling N/S and E/W traffic
 * N/S and E/W take turns: when N/S is green, E/W is red, and vice versa
 */
class TrafficLight {
  /**
   * @param {number} greenDuration - Time in seconds for green light
   * @param {number} yellowDuration - Time in seconds for yellow light
   * @param {number} redDuration - Time in seconds for red light (when other direction is green)
   */
  constructor(
    greenDuration = 3.0,
    yellowDuration = 1.0,
    redDuration = 4.0,
  ) {
    // State: 'red', 'green', 'yellow'
    this.state = 'red';

    // Phase: 'ns' (north-south) or 'ew' (east-west)
    // If phase is 'ns', then N/S is green/yellow and E/W is red
    // If phase is 'ew', then E/W is green/yellow and N/S is red
    this.phase = 'ns'; // Start with north-south green

    // Durations in seconds
    this.greenDuration = greenDuration;
    this.yellowDuration = yellowDuration;
    this.redDuration = redDuration;

    // Timer: how long the current state has been active
    this.stateTimer = 0;

    // Start with green for N/S
    this.state = 'green';
  }

  /**
   * Update the traffic light state based on elapsed time
   * @param {number} deltaTime - Time elapsed in seconds since last update
   */
  update(deltaTime) {
    this.stateTimer += deltaTime;

    // Determine the duration of the current state
    let stateDuration = 0;
    if (this.state === 'green') {
      stateDuration = this.greenDuration;
    } else if (this.state === 'yellow') {
      stateDuration = this.yellowDuration;
    } else if (this.state === 'red') {
      stateDuration = this.redDuration;
    }

    // Check if it's time to transition to the next state
    if (this.stateTimer >= stateDuration) {
      this.stateTimer = 0;
      this._transitionState();
    }
  }

  /**
   * Transition to the next state in the cycle
   * @private
   */
  _transitionState() {
    if (this.state === 'green') {
      this.state = 'yellow';
    } else if (this.state === 'yellow') {
      this.state = 'red';
      // When transitioning from yellow to red, switch the phase
      this.phase = this.phase === 'ns' ? 'ew' : 'ns';
    } else if (this.state === 'red') {
      this.state = 'green';
    }
  }

  /**
   * Get the light state for a given direction
   * @param {string} direction - Direction (N, S, E, W)
   * @returns {string} State ('red', 'green', or 'yellow') for that direction
   */
  getStateForDirection(direction) {
    if (direction === 'N' || direction === 'S') {
      if (this.phase === 'ns') {
        return this.state; // N/S is active
      } else {
        return 'red'; // N/S is not active
      }
    } else if (direction === 'E' || direction === 'W') {
      if (this.phase === 'ew') {
        return this.state; // E/W is active
      } else {
        return 'red'; // E/W is not active
      }
    }
    return 'red'; // Default to red for unknown directions
  }

  /**
   * Check if traffic from a given direction can proceed
   * @param {string} direction - Direction (N, S, E, W)
   * @returns {boolean} True if green, false otherwise
   */
  canProceed(direction) {
    return this.getStateForDirection(direction) === 'green';
  }

  /**
   * Get the current phase
   * @returns {string} 'ns' or 'ew'
   */
  getPhase() {
    return this.phase;
  }

  /**
   * Get the current state
   * @returns {string} 'red', 'green', or 'yellow'
   */
  getState() {
    return this.state;
  }

  /**
   * Get the progress of the current state (0.0 to 1.0)
   * @returns {number} Fraction of time elapsed in current state
   */
  getStateProgress() {
    let stateDuration = 0;
    if (this.state === 'green') {
      stateDuration = this.greenDuration;
    } else if (this.state === 'yellow') {
      stateDuration = this.yellowDuration;
    } else if (this.state === 'red') {
      stateDuration = this.redDuration;
    }

    if (stateDuration === 0) return 0;
    return Math.min(this.stateTimer / stateDuration, 1.0);
  }
}

/**
 * Traffic Light Manager
 * Creates and manages traffic lights for all intersections
 */
class TrafficLightManager {
  /**
   * @param {number} gridWidth - Width of the intersection grid
   * @param {number} gridHeight - Height of the intersection grid
   */
  constructor(gridWidth, gridHeight) {
    this.lights = {};
    this.gridWidth = gridWidth;
    this.gridHeight = gridHeight;

    // Initialize a traffic light for each intersection
    for (let x = 0; x <= gridWidth; x++) {
      for (let y = 0; y <= gridHeight; y++) {
        const key = `${x},${y}`;
        this.lights[key] = new TrafficLight();
      }
    }
  }

  /**
   * Update all traffic lights
   * @param {number} deltaTime - Time elapsed in seconds
   */
  update(deltaTime) {
    for (const key in this.lights) {
      this.lights[key].update(deltaTime);
    }
  }

  /**
   * Get the traffic light at a specific intersection
   * @param {number} gridX - X coordinate
   * @param {number} gridY - Y coordinate
   * @returns {TrafficLight} The traffic light at that intersection
   */
  getLight(gridX, gridY) {
    const key = `${gridX},${gridY}`;
    return this.lights[key];
  }

  /**
   * Get the light state for a direction at a specific intersection
   * @param {number} gridX - X coordinate
   * @param {number} gridY - Y coordinate
   * @param {string} direction - Direction (N, S, E, W)
   * @returns {string} State ('red', 'green', or 'yellow')
   */
  getStateForDirection(gridX, gridY, direction) {
    const light = this.getLight(gridX, gridY);
    return light.getStateForDirection(direction);
  }

  /**
   * Check if traffic from a given direction can proceed at an intersection
   * @param {number} gridX - X coordinate
   * @param {number} gridY - Y coordinate
   * @param {string} direction - Direction (N, S, E, W)
   * @returns {boolean} True if green
   */
  canProceed(gridX, gridY, direction) {
    const light = this.getLight(gridX, gridY);
    return light.canProceed(direction);
  }

  /**
   * Set the timing for all traffic lights (synchronized)
   * @param {number} greenDuration - Green light duration in seconds
   * @param {number} yellowDuration - Yellow light duration in seconds
   * @param {number} redDuration - Red light duration in seconds
   */
  setTiming(greenDuration, yellowDuration, redDuration) {
    for (const key in this.lights) {
      this.lights[key].greenDuration = greenDuration;
      this.lights[key].yellowDuration = yellowDuration;
      this.lights[key].redDuration = redDuration;
    }
  }

  /**
   * Draw traffic lights at all intersections
   * @param {CanvasRenderingContext2D} ctx
   */
  draw(ctx) {
    for (let gridX = 0; gridX <= this.gridWidth; gridX++) {
      for (let gridY = 0; gridY <= this.gridHeight; gridY++) {
        const light = this.getLight(gridX, gridY);
        drawIntersectionTrafficLights(ctx, gridX, gridY, light);
      }
    }
  }
}

/**
 * Draw one traffic light housing and bulbs
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {string} activeState - 'red' | 'yellow' | 'green'
 * @param {boolean} vertical - true for NS heads, false for EW heads
 */
function drawLightHead(ctx, x, y, activeState, vertical) {
  const headWidth = Math.max(8, ROAD_CONFIG.roadWidth * 0.16);
  const headHeight = Math.max(16, ROAD_CONFIG.roadWidth * 0.32);
  const bulbRadius = Math.max(2.5, ROAD_CONFIG.roadWidth * 0.04);
  const gap = Math.max(2, ROAD_CONFIG.roadWidth * 0.035);

  ctx.fillStyle = '#101214';
  ctx.fillRect(
    x - headWidth / 2,
    y - headHeight / 2,
    headWidth,
    headHeight,
  );

  const colors = {
    red: '#D32F2F',
    yellow: '#FBC02D',
    green: '#2E7D32',
    off: '#2A2A2A',
  };

  const bulbs = vertical
    ? [
        { name: 'red', x, y: y - (bulbRadius * 2 + gap) },
        { name: 'yellow', x, y },
        { name: 'green', x, y: y + (bulbRadius * 2 + gap) },
      ]
    : [
        { name: 'red', x: x - (bulbRadius * 2 + gap), y },
        { name: 'yellow', x, y },
        { name: 'green', x: x + (bulbRadius * 2 + gap), y },
      ];

  for (const bulb of bulbs) {
    ctx.beginPath();
    ctx.fillStyle =
      bulb.name === activeState ? colors[bulb.name] : colors.off;
    ctx.arc(bulb.x, bulb.y, bulbRadius, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Draw a short pole from curb to signal head for visual alignment.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 */
function drawSignalPole(ctx, x1, y1, x2, y2) {
  ctx.strokeStyle = '#9AA0A6';
  ctx.lineWidth = Math.max(1, ROAD_CONFIG.roadWidth * 0.03);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/**
 * Draw heads using German right-side placement for each incoming lane:
 * S-approach (from north) at top-left, N-approach at bottom-right,
 * E-approach at bottom-left, W-approach at top-right.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} gridX
 * @param {number} gridY
 * @param {TrafficLight} light
 */
function drawIntersectionTrafficLights(ctx, gridX, gridY, light) {
  const baseX = gridX * ROAD_CONFIG.blockSize;
  const baseY = gridY * ROAD_CONFIG.blockSize;
  const inset = Math.max(6, ROAD_CONFIG.roadWidth * 0.2);
  const offset = Math.max(7, ROAD_CONFIG.roadWidth * 0.16);
  const w = ROAD_CONFIG.roadWidth;

  // Incoming from north -> moving south (S). Right-side signal is west side.
  const sHeadX = baseX - offset;
  const sHeadY = baseY + inset;
  drawSignalPole(ctx, baseX, baseY + inset, sHeadX, sHeadY);
  drawLightHead(
    ctx,
    sHeadX,
    sHeadY,
    light.getStateForDirection('S'),
    true,
  );

  // Incoming from south -> moving north (N). Right-side signal is east side.
  const nHeadX = baseX + w + offset;
  const nHeadY = baseY + w - inset;
  drawSignalPole(ctx, baseX + w, baseY + w - inset, nHeadX, nHeadY);
  drawLightHead(
    ctx,
    nHeadX,
    nHeadY,
    light.getStateForDirection('N'),
    true,
  );

  // Incoming from west -> moving east (E). Right-side signal is south side.
  const eHeadX = baseX + inset;
  const eHeadY = baseY + w + offset;
  drawSignalPole(ctx, baseX + inset, baseY + w, eHeadX, eHeadY);
  drawLightHead(
    ctx,
    eHeadX,
    eHeadY,
    light.getStateForDirection('E'),
    false,
  );

  // Incoming from east -> moving west (W). Right-side signal is north side.
  const wHeadX = baseX + w - inset;
  const wHeadY = baseY - offset;
  drawSignalPole(ctx, baseX + w - inset, baseY, wHeadX, wHeadY);
  drawLightHead(
    ctx,
    wHeadX,
    wHeadY,
    light.getStateForDirection('W'),
    false,
  );
}
