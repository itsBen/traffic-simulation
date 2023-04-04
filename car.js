const CAR_COLORS = [
  '#E53935',
  '#1E88E5',
  '#43A047',
  '#FB8C00',
  '#8E24AA',
  '#00ACC1',
];

/**
 * Get a random car body color from the palette.
 * @returns {string}
 */
function getRandomCarColor() {
  return CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)];
}

const PREVIEW_COLORS = [
  getRandomCarColor(),
  getRandomCarColor(),
  getRandomCarColor(),
  getRandomCarColor(),
];

/**
 * Draw a pixel-art car.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x - Center x
 * @param {number} y - Center y
 * @param {number} size - Base size factor
 * @param {string} color - Car body color
 * @param {string} direction - N, S, E, W
 */
function drawCarSprite(ctx, x, y, size, color, direction) {
  ctx.save();
  ctx.translate(x, y);

  const angle =
    direction === 'N'
      ? -Math.PI / 2
      : direction === 'S'
        ? Math.PI / 2
        : direction === 'W'
          ? Math.PI
          : 0;

  ctx.rotate(angle);

  // Pixel unit scales with the road while remaining visible at small sizes.
  const p = Math.max(1, size * 0.12);

  // Body and details are defined in a compact grid around origin.
  const body = [
    [-4, -2, 8, 4],
    [-3, -3, 6, 1],
    [-3, 2, 6, 1],
  ];

  const roof = [[-2, -1, 4, 2]];

  const windshield = [[-3, -1, 1, 2]];
  const rearWindow = [[2, -1, 1, 2]];

  const headlights = [
    [3, -2, 1, 1],
    [3, 1, 1, 1],
  ];
  const tailLights = [
    [-4, -2, 1, 1],
    [-4, 1, 1, 1],
  ];

  const wheels = [
    [-2, -3, 1, 1],
    [1, -3, 1, 1],
    [-2, 3, 1, 1],
    [1, 3, 1, 1],
  ];

  function drawRects(rects, fill) {
    ctx.fillStyle = fill;
    for (const [rx, ry, rw, rh] of rects) {
      ctx.fillRect(rx * p, ry * p, rw * p, rh * p);
    }
  }

  drawRects(body, color);
  drawRects(roof, '#212121');
  drawRects(windshield, '#90CAF9');
  drawRects(rearWindow, '#90CAF9');
  drawRects(headlights, '#FFF59D');
  drawRects(tailLights, '#EF5350');
  drawRects(wheels, '#111111');

  ctx.restore();
}

/**
 * Draw static preview cars used for style validation before movement is introduced.
 * @param {CanvasRenderingContext2D} ctx
 */
function drawCarSpritePreview(ctx) {
  const carSize = ROAD_CONFIG.roadWidth * 0.45;

  // German right-hand traffic lane centers.
  const eastboundLaneY =
    ROAD_CONFIG.blockSize + ROAD_CONFIG.roadWidth * 0.75;
  const westboundLaneY =
    ROAD_CONFIG.blockSize + ROAD_CONFIG.roadWidth * 0.25;
  const southboundLaneX =
    ROAD_CONFIG.blockSize + ROAD_CONFIG.roadWidth * 0.25;
  const northboundLaneX =
    ROAD_CONFIG.blockSize + ROAD_CONFIG.roadWidth * 0.75;

  const previews = [
    {
      x: ROAD_CONFIG.blockSize * 0.72,
      y: eastboundLaneY,
      color: PREVIEW_COLORS[0],
      direction: 'E',
    },
    {
      x: ROAD_CONFIG.blockSize * 2.28,
      y: westboundLaneY,
      color: PREVIEW_COLORS[1],
      direction: 'W',
    },
    {
      x: southboundLaneX,
      y: ROAD_CONFIG.blockSize * 2.22,
      color: PREVIEW_COLORS[2],
      direction: 'S',
    },
    {
      x: northboundLaneX,
      y: ROAD_CONFIG.blockSize * 3.12,
      color: PREVIEW_COLORS[3],
      direction: 'N',
    },
  ];

  for (const car of previews) {
    drawCarSprite(
      ctx,
      car.x,
      car.y,
      carSize,
      car.color,
      car.direction,
    );
  }
}
