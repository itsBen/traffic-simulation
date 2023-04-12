// Road network configuration
const ROAD_CONFIG = {
  // Kept for compatibility with other modules.
  gridWidth: 1,
  gridHeight: 1,

  // Dimensions are recalculated from layout + canvas.
  blockSize: 200,
  roadWidth: 100,
  laneWidth: 50,

  // Visual styles
  roadColor: '#444444',
  laneMarkingColor: '#FFFF00',
  edgeMarkingColor: '#FFFFFF',
};

const ROAD_LAYOUT_DEFAULT = `###################
#      |      |   #
#------|------|   #
#      |      |   #
###################`;

const ROAD_MODEL = {
  rawLines: [],
  cells: [],
  cols: 0,
  rows: 0,
  cellWidth: 0,
  cellHeight: 0,
  roadCells: new Set(),
  intersections: [],
};

/**
 * Read and parse the ASCII road layout file.
 * `#` = canvas border, `-` = horizontal road tile, `|` = vertical road tile, space = grass.
 * @param {string} filePath
 */
async function loadRoadLayout(filePath = 'road-layout.txt') {
  let text = ROAD_LAYOUT_DEFAULT;

  try {
    const response = await fetch(filePath, { cache: 'no-store' });
    if (response.ok) {
      text = await response.text();
    }
  } catch {
    // Fallback to default layout when file loading is unavailable.
  }

  parseRoadLayout(text);
}

/**
 * Parse layout text into an internal road model.
 * @param {string} text
 */
function parseRoadLayout(text) {
  const lines = text
    .replace(/\r/g, '')
    .split('\n')
    .filter((line) => line.length > 0);

  if (lines.length < 3) {
    parseRoadLayout(ROAD_LAYOUT_DEFAULT);
    return;
  }

  const maxLen = Math.max(...lines.map((line) => line.length));
  const normalized = lines.map((line) => line.padEnd(maxLen, ' '));

  const innerRows = normalized.slice(1, normalized.length - 1);
  const cells = innerRows.map((line) =>
    line.slice(1, maxLen - 1).split(''),
  );

  ROAD_MODEL.rawLines = normalized;
  ROAD_MODEL.cells = cells;
  ROAD_MODEL.rows = cells.length;
  ROAD_MODEL.cols = cells[0] ? cells[0].length : 0;
  ROAD_MODEL.roadCells = new Set();
  ROAD_MODEL.intersections = [];

  for (let y = 0; y < ROAD_MODEL.rows; y++) {
    for (let x = 0; x < ROAD_MODEL.cols; x++) {
      if (isRoadCell(x, y)) {
        ROAD_MODEL.roadCells.add(cellKey(x, y));
      }
    }
  }

  // Compatibility values used in other modules.
  ROAD_CONFIG.gridWidth = Math.max(0, ROAD_MODEL.cols - 1);
  ROAD_CONFIG.gridHeight = Math.max(0, ROAD_MODEL.rows - 1);
}

function cellKey(x, y) {
  return `${x},${y}`;
}

function isRoadCell(x, y) {
  if (
    x < 0 ||
    y < 0 ||
    x >= ROAD_MODEL.cols ||
    y >= ROAD_MODEL.rows
  ) {
    return false;
  }
  const c = ROAD_MODEL.cells[y][x];
  return c === '-' || c === '|';
}

function getCellConnections(x, y) {
  if (!isRoadCell(x, y)) {
    return { N: false, S: false, E: false, W: false };
  }

  return {
    N: isRoadCell(x, y - 1),
    S: isRoadCell(x, y + 1),
    E: isRoadCell(x + 1, y),
    W: isRoadCell(x - 1, y),
  };
}

function isJunctionCell(x, y) {
  const c = getCellConnections(x, y);
  const count =
    (c.N ? 1 : 0) + (c.S ? 1 : 0) + (c.E ? 1 : 0) + (c.W ? 1 : 0);
  const hasVertical = c.N || c.S;
  const hasHorizontal = c.E || c.W;
  return count >= 3 || (hasVertical && hasHorizontal);
}

/**
 * Update road dimensions to fit current canvas + layout.
 */
function updateRoadDimensions() {
  const cols = Math.max(1, ROAD_MODEL.cols);
  const rows = Math.max(1, ROAD_MODEL.rows);

  ROAD_MODEL.cellWidth = CANVAS.width / cols;
  ROAD_MODEL.cellHeight = CANVAS.height / rows;

  const availableWidth = ROAD_MODEL.cellWidth;
  const availableHeight = ROAD_MODEL.cellHeight;

  ROAD_CONFIG.blockSize = Math.min(availableWidth, availableHeight);
  ROAD_CONFIG.roadWidth = ROAD_CONFIG.blockSize * 0.55;
  ROAD_CONFIG.laneWidth = ROAD_CONFIG.roadWidth * 0.5;

  ROAD_MODEL.intersections = getAllIntersections();
}

/**
 * Compute screen position of a grid cell origin.
 * @param {number} gridX
 * @param {number} gridY
 * @returns {{x:number, y:number}}
 */
function gridToScreen(gridX, gridY) {
  return {
    x: gridX * ROAD_MODEL.cellWidth,
    y: gridY * ROAD_MODEL.cellHeight,
  };
}

function drawRoadTile(ctx, x, y) {
  const { x: ox, y: oy } = gridToScreen(x, y);
  const tileW = ROAD_MODEL.cellWidth;
  const tileH = ROAD_MODEL.cellHeight;
  const cx = ox + tileW / 2;
  const cy = oy + tileH / 2;
  const rw = ROAD_CONFIG.roadWidth;
  const conn = getCellConnections(x, y);

  // Check if at grid edge (extend to canvas boundary)
  const atNorthEdge = y === 0;
  const atSouthEdge = y === ROAD_MODEL.rows - 1;
  const atWestEdge = x === 0;
  const atEastEdge = x === ROAD_MODEL.cols - 1;

  // Center pad ensures clean joins for turns/junctions.
  ctx.fillStyle = ROAD_CONFIG.roadColor;
  ctx.fillRect(cx - rw / 2, cy - rw / 2, rw, rw);

  // Draw connectors to adjacent cells, or to canvas edge if at boundary
  if (conn.N || atNorthEdge) {
    ctx.fillRect(cx - rw / 2, oy, rw, tileH / 2);
  }
  if (conn.S || atSouthEdge) {
    ctx.fillRect(cx - rw / 2, cy, rw, tileH / 2);
  }
  if (conn.W || atWestEdge) {
    ctx.fillRect(ox, cy - rw / 2, tileW / 2, rw);
  }
  if (conn.E || atEastEdge) {
    ctx.fillRect(cx, cy - rw / 2, tileW / 2, rw);
  }

  // Draw lane markings: vertical on all vertical roads (including junctions),
  // horizontal only on pure horizontal segments to avoid stray lines at T-junctions
  const hasVertical = conn.N || conn.S;
  const hasHorizontal = conn.E || conn.W;
  const isHorizontalStraight = hasHorizontal && !hasVertical;

  ctx.strokeStyle = ROAD_CONFIG.laneMarkingColor;
  ctx.lineWidth = Math.max(1, ROAD_CONFIG.roadWidth * 0.04);
  ctx.setLineDash([8, 8]);

  if (hasVertical) {
    ctx.beginPath();
    ctx.moveTo(cx, oy);
    ctx.lineTo(cx, oy + tileH);
    ctx.stroke();
  }
  if (isHorizontalStraight) {
    ctx.beginPath();
    ctx.moveTo(ox, cy);
    ctx.lineTo(ox + tileW, cy);
    ctx.stroke();
  }

  ctx.setLineDash([]);

  // Mark junctions with a darker color overlay
  if (isJunctionCell(x, y)) {
    ctx.fillStyle = '#2a2a2a';
    ctx.fillRect(cx - rw / 2, cy - rw / 2, rw, rw);
  }
}

/**
 * Initialize and draw the entire road network from the ASCII layout.
 * @param {CanvasRenderingContext2D} ctx
 */
function initializeRoad(ctx) {
  for (let y = 0; y < ROAD_MODEL.rows; y++) {
    for (let x = 0; x < ROAD_MODEL.cols; x++) {
      if (isRoadCell(x, y)) {
        drawRoadTile(ctx, x, y);
      }
    }
  }
}

/**
 * Check if a position is near a junction cell center.
 * @param {number} x
 * @param {number} y
 * @returns {{gridX:number,gridY:number}|null}
 */
function getIntersectionAt(x, y) {
  const tolerance = ROAD_CONFIG.roadWidth * 0.5;
  for (const intersection of ROAD_MODEL.intersections) {
    const centerX =
      intersection.gridX * ROAD_MODEL.cellWidth +
      ROAD_MODEL.cellWidth / 2;
    const centerY =
      intersection.gridY * ROAD_MODEL.cellHeight +
      ROAD_MODEL.cellHeight / 2;

    if (
      Math.abs(x - centerX) <= tolerance &&
      Math.abs(y - centerY) <= tolerance
    ) {
      return { gridX: intersection.gridX, gridY: intersection.gridY };
    }
  }
  return null;
}

/**
 * Get all junction cells (cross or T-junction).
 * @returns {Array<{gridX:number,gridY:number}>}
 */
function getAllIntersections() {
  const intersections = [];
  for (let y = 0; y < ROAD_MODEL.rows; y++) {
    for (let x = 0; x < ROAD_MODEL.cols; x++) {
      if (isJunctionCell(x, y)) {
        intersections.push({ gridX: x, gridY: y });
      }
    }
  }
  return intersections;
}

/**
 * Get the center screen position of a street segment.
 */
function getStreetSegmentCenter(
  fromGridX,
  fromGridY,
  toGridX,
  toGridY,
) {
  const from = gridToScreen(fromGridX, fromGridY);
  const to = gridToScreen(toGridX, toGridY);
  const midX = (from.x + to.x) / 2 + ROAD_MODEL.cellWidth / 2;
  const midY = (from.y + to.y) / 2 + ROAD_MODEL.cellHeight / 2;

  let direction = null;
  if (toGridY < fromGridY) direction = 'N';
  else if (toGridY > fromGridY) direction = 'S';
  else if (toGridX > fromGridX) direction = 'E';
  else if (toGridX < fromGridX) direction = 'W';

  return { x: midX, y: midY, direction };
}

/**
 * Get valid exits from a cell by adjacency in the road model.
 * Falls back to bounds-based exits for compatibility when cell is not road.
 */
function getValidExitsFromIntersection(gridX, gridY) {
  const conn = getCellConnections(gridX, gridY);
  const exits = [];
  if (conn.N) exits.push('N');
  if (conn.S) exits.push('S');
  if (conn.E) exits.push('E');
  if (conn.W) exits.push('W');

  if (exits.length > 0) {
    return exits;
  }

  // Compatibility fallback
  if (gridY > 0) exits.push('N');
  if (gridY < ROAD_CONFIG.gridHeight) exits.push('S');
  if (gridX < ROAD_CONFIG.gridWidth) exits.push('E');
  if (gridX > 0) exits.push('W');
  return exits;
}

/**
 * Move one grid step in a direction if road adjacency allows.
 */
function getNextIntersection(gridX, gridY, direction) {
  const conn = getCellConnections(gridX, gridY);
  if (!conn[direction]) {
    return null;
  }

  let nextX = gridX;
  let nextY = gridY;

  if (direction === 'N') nextY--;
  else if (direction === 'S') nextY++;
  else if (direction === 'E') nextX++;
  else if (direction === 'W') nextX--;

  if (
    nextX < 0 ||
    nextX >= ROAD_MODEL.cols ||
    nextY < 0 ||
    nextY >= ROAD_MODEL.rows
  ) {
    return null;
  }

  return { gridX: nextX, gridY: nextY };
}
