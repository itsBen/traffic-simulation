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
    this.intersections = getAllIntersections();

    // Initialize a traffic light only for actual junction cells.
    for (const intersection of this.intersections) {
      const key = `${intersection.gridX},${intersection.gridY}`;
      this.lights[key] = new TrafficLight();
      this.lights[key].id =
        `light-${intersection.gridX}-${intersection.gridY}`;
    }
  }

  /**
   * Update all traffic lights
   * @param {number} deltaTime - Time elapsed in seconds
   */
  update(deltaTime, emitEvent) {
    for (const key in this.lights) {
      const light = this.lights[key];
      const previousState = light.state;
      const previousPhase = light.phase;
      light.update(deltaTime);

      if (
        emitEvent &&
        (light.state !== previousState ||
          light.phase !== previousPhase)
      ) {
        const [gridX, gridY] = key.split(',').map(Number);
        emitEvent({
          entityType: 'trafficLight',
          entityId: light.id || `light-${gridX}-${gridY}`,
          eventType: 'LIGHT_STATE_CHANGE',
          x: gridX * ROAD_MODEL.cellWidth + ROAD_MODEL.cellWidth / 2,
          y:
            gridY * ROAD_MODEL.cellHeight + ROAD_MODEL.cellHeight / 2,
          meta: {
            gridX,
            gridY,
            previousState,
            newState: light.state,
            phase: light.phase,
          },
          message: `Light ${gridX},${gridY} ${previousState}->${light.state} (${light.phase})`,
        });
      }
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
    return this.lights[key] || null;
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
    if (!light) return 'green';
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
    if (!light) return true;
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
    for (const intersection of this.intersections) {
      const light = this.getLight(
        intersection.gridX,
        intersection.gridY,
      );
      if (light) {
        drawIntersectionTrafficLights(
          ctx,
          intersection.gridX,
          intersection.gridY,
          light,
        );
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
 * @param {string} orientation - 'vertical', 'vertical-flipped', 'horizontal', 'horizontal-flipped'
 */
function drawLightHead(ctx, x, y, activeState, orientation) {
  const headThickness = Math.max(8, ROAD_CONFIG.roadWidth * 0.16);
  const headLength = Math.max(16, ROAD_CONFIG.roadWidth * 0.32);
  const bulbRadius = Math.max(2.5, ROAD_CONFIG.roadWidth * 0.04);
  const gap = Math.max(2, ROAD_CONFIG.roadWidth * 0.035);

  const isHorizontal =
    orientation === 'horizontal' ||
    orientation === 'horizontal-flipped';
  const isFlipped =
    orientation === 'vertical-flipped' ||
    orientation === 'horizontal-flipped';
  const headWidth = isHorizontal ? headLength : headThickness;
  const headHeight = isHorizontal ? headThickness : headLength;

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

  const bulbOrder = isFlipped
    ? ['green', 'yellow', 'red']
    : ['red', 'yellow', 'green'];

  const bulbs = isHorizontal
    ? [
        {
          name: bulbOrder[0],
          x: x - (bulbRadius * 2 + gap),
          y,
        },
        { name: bulbOrder[1], x, y },
        {
          name: bulbOrder[2],
          x: x + (bulbRadius * 2 + gap),
          y,
        },
      ]
    : [
        {
          name: bulbOrder[0],
          x,
          y: y - (bulbRadius * 2 + gap),
        },
        { name: bulbOrder[1], x, y },
        {
          name: bulbOrder[2],
          x,
          y: y + (bulbRadius * 2 + gap),
        },
      ];

  for (const bulb of bulbs) {
    ctx.beginPath();
    ctx.fillStyle =
      bulb.name === activeState ? colors[bulb.name] : colors.off;
    ctx.arc(bulb.x, bulb.y, bulbRadius, 0, Math.PI * 2);
    ctx.fill();
  }
}

// /**
//  * Draw a gray pole from lane edge to signal head.
//  * @param {CanvasRenderingContext2D} ctx
//  * @param {number} x1
//  * @param {number} y1
//  * @param {number} x2
//  * @param {number} y2
//  */
// function drawSignalPole(ctx, x1, y1, x2, y2) {
//   ctx.strokeStyle = '#8A8F98';
//   ctx.lineWidth = Math.max(2, ROAD_CONFIG.roadWidth * 0.035);
//   ctx.beginPath();
//   ctx.moveTo(x1, y1);
//   ctx.lineTo(x2, y2);
//   ctx.stroke();
// }

/**
 * Draw stop lines (white dashes) where cars should stop at each approach.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} baseX - Junction origin X
 * @param {number} baseY - Junction origin Y
 * @param {number} cellW - Cell width
 * @param {number} cellH - Cell height
 * @param {number} rw - Road width
 */
function drawJunctionStopLines(
  ctx,
  gridX,
  gridY,
  baseX,
  baseY,
  cellW,
  cellH,
  rw,
) {
  const cx = baseX + cellW / 2;
  const cy = baseY + cellH / 2;
  const laneW = ROAD_CONFIG.laneWidth;
  const lineThickness = Math.max(3, ROAD_CONFIG.roadWidth * 0.06);
  const conn = getCellConnections(gridX, gridY);

  ctx.fillStyle = '#FFFFFF';

  // Stop line for S approach (traffic coming from north, moving south)
  if (conn.N) {
    const southLaneX = cx - rw * 0.25;
    ctx.fillRect(
      southLaneX - laneW / 2,
      cy - rw / 2 - lineThickness,
      laneW,
      lineThickness,
    );
  }

  // Stop line for N approach (traffic coming from south, moving north)
  if (conn.S) {
    const northLaneX = cx + rw * 0.25;
    ctx.fillRect(
      northLaneX - laneW / 2,
      cy + rw / 2,
      laneW,
      lineThickness,
    );
  }

  // Stop line for E approach (traffic coming from west, moving east)
  if (conn.W) {
    const eastLaneY = cy + rw * 0.25;
    ctx.fillRect(
      cx - rw / 2 - lineThickness,
      eastLaneY - laneW / 2,
      lineThickness,
      laneW,
    );
  }

  // Stop line for W approach (traffic coming from east, moving west)
  if (conn.E) {
    const westLaneY = cy - rw * 0.25;
    ctx.fillRect(
      cx + rw / 2 - lineThickness,
      westLaneY - laneW / 2,
      lineThickness,
      laneW,
    );
  }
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
  const origin = gridToScreen(gridX, gridY);
  const baseX = origin.x;
  const baseY = origin.y;
  const cellW = ROAD_MODEL.cellWidth;
  const cellH = ROAD_MODEL.cellHeight;
  const cx = baseX + cellW / 2;
  const cy = baseY + cellH / 2;
  const rw = ROAD_CONFIG.roadWidth;

  // Draw stop lines first (behind traffic lights)
  drawJunctionStopLines(
    ctx,
    gridX,
    gridY,
    baseX,
    baseY,
    cellW,
    cellH,
    rw,
  );
  const conn = getCellConnections(gridX, gridY);
  const signalGap = Math.max(10, ROAD_CONFIG.roadWidth * 0.22);
  const southboundLaneCenterX = cx - rw * 0.25;
  const northboundLaneCenterX = cx + rw * 0.25;
  const eastboundLaneCenterY = cy + rw * 0.25;
  const westboundLaneCenterY = cy - rw * 0.25;

  const headThickness = Math.max(8, ROAD_CONFIG.roadWidth * 0.16);
  const headLength = Math.max(16, ROAD_CONFIG.roadWidth * 0.32);

  const sideOffset = signalGap + headThickness / 2;
  const backOffset = headLength / 2;

  function drawApproachSignal(
    direction,
    anchorX,
    anchorY,
    rightX,
    rightY,
    backX,
    backY,
    orientation,
  ) {
    const headX = anchorX + rightX * sideOffset + backX * backOffset;
    const headY = anchorY + rightY * sideOffset + backY * backOffset;

    // drawSignalPole(ctx, anchorX, anchorY, headX, headY);
    drawLightHead(
      ctx,
      headX,
      headY,
      light.getStateForDirection(direction),
      orientation,
    );
  }

  // S approach (from north to south): stop line at north edge, signal on right side (west), vertical head.
  if (conn.N) {
    drawApproachSignal(
      'S',
      southboundLaneCenterX,
      cy - rw / 2,
      -1,
      0,
      0,
      -1,
      'vertical-flipped',
    );
  }

  // N approach (from south to north): stop line at south edge, signal on right side (east), vertical head.
  if (conn.S) {
    drawApproachSignal(
      'N',
      northboundLaneCenterX,
      cy + rw / 2,
      1,
      0,
      0,
      1,
      'vertical',
    );
  }

  // E approach (from west to east): stop line at west edge, signal on right side (south), horizontal head.
  if (conn.W) {
    drawApproachSignal(
      'E',
      cx - rw / 2,
      eastboundLaneCenterY,
      0,
      1,
      -1,
      0,
      'horizontal-flipped',
    );
  }

  // W approach (from east to west): stop line at east edge, signal on right side (north), horizontal head.
  if (conn.E) {
    drawApproachSignal(
      'W',
      cx + rw / 2,
      westboundLaneCenterY,
      0,
      -1,
      1,
      0,
      'horizontal',
    );
  }
}
