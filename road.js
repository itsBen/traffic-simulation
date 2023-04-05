// Road network configuration
const ROAD_CONFIG = {
  // Grid dimensions (4x4 = 9 intersections)
  gridWidth: 2,
  gridHeight: 2,

  // Road dimensions (in pixels) - will be calculated based on canvas size
  blockSize: 200,
  roadWidth: 100,
  laneWidth: 50,

  // Visual styles
  roadColor: '#444444',
  laneMarkingColor: '#FFFF00',
  edgeMarkingColor: '#FFFFFF',
};

/**
 * Update road dimensions to fit the canvas
 */
function updateRoadDimensions() {
  const availableWidth = CANVAS.width / (ROAD_CONFIG.gridWidth + 1);
  const availableHeight =
    CANVAS.height / (ROAD_CONFIG.gridHeight + 1);

  // Use the smaller dimension to maintain aspect ratio
  ROAD_CONFIG.blockSize = Math.min(availableWidth, availableHeight);
  ROAD_CONFIG.roadWidth = ROAD_CONFIG.blockSize * 0.5; // 50% of block size
  ROAD_CONFIG.laneWidth = ROAD_CONFIG.roadWidth * 0.5; // Half of road width
}

/**
 * Compute screen position of a grid intersection
 * @param {number} gridX - Grid column (0 to gridWidth)
 * @param {number} gridY - Grid row (0 to gridHeight)
 * @returns {Object} {x, y} in screen coordinates
 */
function gridToScreen(gridX, gridY) {
  const x = gridX * ROAD_CONFIG.blockSize;
  const y = gridY * ROAD_CONFIG.blockSize;
  return { x, y };
}

/**
 * Draw a horizontal street (runs east-west)
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} gridY - The row index
 */
function drawHorizontalStreet(ctx, gridY) {
  const y = gridY * ROAD_CONFIG.blockSize;
  const width = (ROAD_CONFIG.gridWidth + 1) * ROAD_CONFIG.blockSize;
  const height = ROAD_CONFIG.roadWidth;

  // Road surface
  ctx.fillStyle = ROAD_CONFIG.roadColor;
  ctx.fillRect(0, y, width, height);

  // Center lane marking (dashed yellow line)
  ctx.strokeStyle = ROAD_CONFIG.laneMarkingColor;
  ctx.lineWidth = Math.max(1, ROAD_CONFIG.roadWidth * 0.04);
  ctx.setLineDash([10, 10]);
  ctx.beginPath();
  ctx.moveTo(0, y + ROAD_CONFIG.roadWidth / 2);
  ctx.lineTo(width, y + ROAD_CONFIG.roadWidth / 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Edge markings (white lines)
  ctx.strokeStyle = ROAD_CONFIG.edgeMarkingColor;
  ctx.lineWidth = Math.max(1, ROAD_CONFIG.roadWidth * 0.04);
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(width, y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, y + height);
  ctx.lineTo(width, y + height);
  ctx.stroke();
}

/**
 * Draw a vertical street (runs north-south)
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} gridX - The column index
 */
function drawVerticalStreet(ctx, gridX) {
  const x = gridX * ROAD_CONFIG.blockSize;
  const height = (ROAD_CONFIG.gridHeight + 1) * ROAD_CONFIG.blockSize;
  const width = ROAD_CONFIG.roadWidth;

  // Road surface
  ctx.fillStyle = ROAD_CONFIG.roadColor;
  ctx.fillRect(x, 0, width, height);

  // Center lane marking (dashed yellow line)
  ctx.strokeStyle = ROAD_CONFIG.laneMarkingColor;
  ctx.lineWidth = Math.max(1, ROAD_CONFIG.roadWidth * 0.04);
  ctx.setLineDash([10, 10]);
  ctx.beginPath();
  ctx.moveTo(x + ROAD_CONFIG.roadWidth / 2, 0);
  ctx.lineTo(x + ROAD_CONFIG.roadWidth / 2, height);
  ctx.stroke();
  ctx.setLineDash([]);

  // Edge markings (white lines)
  ctx.strokeStyle = ROAD_CONFIG.edgeMarkingColor;
  ctx.lineWidth = Math.max(1, ROAD_CONFIG.roadWidth * 0.04);
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, height);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + width, 0);
  ctx.lineTo(x + width, height);
  ctx.stroke();
}

/**
 * Draw an intersection junction
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} gridX - Grid column
 * @param {number} gridY - Grid row
 */
function drawIntersection(ctx, gridX, gridY) {
  const x = gridX * ROAD_CONFIG.blockSize;
  const y = gridY * ROAD_CONFIG.blockSize;
  const junctionSize = ROAD_CONFIG.roadWidth;

  // Draw junction box (slightly darker than regular road)
  ctx.fillStyle = '#333333';
  ctx.fillRect(x, y, junctionSize, junctionSize);
}

/**
 * Initialize and draw the entire road network
 * @param {CanvasRenderingContext2D} ctx
 */
function initializeRoad(ctx) {
  // Draw all horizontal streets
  for (let row = 0; row <= ROAD_CONFIG.gridHeight; row++) {
    drawHorizontalStreet(ctx, row);
  }

  // Draw all vertical streets
  for (let col = 0; col <= ROAD_CONFIG.gridWidth; col++) {
    drawVerticalStreet(ctx, col);
  }

  // Draw all intersections with crosswalks
  for (let gx = 0; gx <= ROAD_CONFIG.gridWidth; gx++) {
    for (let gy = 0; gy <= ROAD_CONFIG.gridHeight; gy++) {
      drawIntersection(ctx, gx, gy);
    }
  }
}

/**
 * Check if a position is at an intersection
 * @param {number} x - Screen x coordinate
 * @param {number} y - Screen y coordinate
 * @returns {Object|null} {gridX, gridY} if at intersection, null otherwise
 */
function getIntersectionAt(x, y) {
  // Snap to nearest grid intersection if within tolerance
  const tolerance = ROAD_CONFIG.roadWidth / 2;
  for (let gx = 0; gx <= ROAD_CONFIG.gridWidth; gx++) {
    for (let gy = 0; gy <= ROAD_CONFIG.gridHeight; gy++) {
      const { x: ix, y: iy } = gridToScreen(gx, gy);
      if (
        Math.abs(x - ix) < tolerance &&
        Math.abs(y - iy) < tolerance
      ) {
        return { gridX: gx, gridY: gy };
      }
    }
  }
  return null;
}

/**
 * Get all intersections in the grid
 * @returns {Array} Array of {gridX, gridY} objects
 */
function getAllIntersections() {
  const intersections = [];
  for (let gx = 0; gx <= ROAD_CONFIG.gridWidth; gx++) {
    for (let gy = 0; gy <= ROAD_CONFIG.gridHeight; gy++) {
      intersections.push({ gridX: gx, gridY: gy });
    }
  }
  return intersections;
}

/**
 * Get the center screen position of a street segment
 * @param {number} fromGridX - Start intersection column
 * @param {number} fromGridY - Start intersection row
 * @param {number} toGridX - End intersection column
 * @param {number} toGridY - End intersection row
 * @returns {Object} {x, y, direction} - center of street and direction (N, S, E, W)
 */
function getStreetSegmentCenter(
  fromGridX,
  fromGridY,
  toGridX,
  toGridY,
) {
  const from = gridToScreen(fromGridX, fromGridY);
  const to = gridToScreen(toGridX, toGridY);
  const midX = (from.x + to.x) / 2;
  const midY = (from.y + to.y) / 2;

  let direction = null;
  if (toGridY < fromGridY) direction = 'N';
  else if (toGridY > fromGridY) direction = 'S';
  else if (toGridX > fromGridX) direction = 'E';
  else if (toGridX < fromGridX) direction = 'W';

  return { x: midX, y: midY, direction };
}

/**
 * Get valid exit directions from an intersection
 * @param {number} gridX - Intersection column
 * @param {number} gridY - Intersection row
 * @returns {Array} Array of directions (N, S, E, W) that have valid streets
 */
function getValidExitsFromIntersection(gridX, gridY) {
  const exits = [];
  if (gridY > 0) exits.push('N');
  if (gridY < ROAD_CONFIG.gridHeight) exits.push('S');
  if (gridX < ROAD_CONFIG.gridWidth) exits.push('E');
  if (gridX > 0) exits.push('W');
  return exits;
}

/**
 * Get the next intersection when traveling in a direction
 * @param {number} gridX - Current intersection column
 * @param {number} gridY - Current intersection row
 * @param {string} direction - Direction (N, S, E, W)
 * @returns {Object|null} {gridX, gridY} of next intersection, or null if out of bounds
 */
function getNextIntersection(gridX, gridY, direction) {
  let nextX = gridX;
  let nextY = gridY;

  if (direction === 'N') nextY--;
  else if (direction === 'S') nextY++;
  else if (direction === 'E') nextX++;
  else if (direction === 'W') nextX--;

  if (
    nextX < 0 ||
    nextX > ROAD_CONFIG.gridWidth ||
    nextY < 0 ||
    nextY > ROAD_CONFIG.gridHeight
  ) {
    return null;
  }
  return { gridX: nextX, gridY: nextY };
}
