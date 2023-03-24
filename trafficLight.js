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
}
