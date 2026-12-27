/**
 * Original Galaxy image anchoring and canvas draw geometry.
 * Source: getAnchorCoords() and PlanetItemRenderer.renderViewImage() in the
 * captured official browser bundle.
 */

export function getGalaxyAnchorCoords({
  dx = 0,
  dy = 0,
  anchor = 0,
  width,
  height,
  canvasWidth,
  canvasHeight
}) {
  const result = { x: 0, y: 0, origX: 0, origY: 0 };

  if (2 & anchor) result.y = Math.round(canvasHeight - height / 2);
  else if (16 & anchor) result.y = canvasHeight;
  else if (32 & anchor) result.y = canvasHeight - height;

  if (1 & anchor) result.x = Math.round(canvasWidth / 2 - width / 2);
  else if (4 & anchor) result.x = canvasWidth / 2;
  else if (8 & anchor) result.x = canvasWidth / 2 - width;

  result.x += Math.round(dx);
  result.y -= Math.round(dy);
  return result;
}

export function getGalaxyImageDrawGeometry({
  dx = 0,
  dy = 0,
  anchor = 0,
  imageWidth,
  imageHeight,
  canvasWidth,
  canvasHeight,
  pixelRatio = 1,
  cut = null
}) {
  const sourceWidth = cut ? cut.dw : imageWidth;
  const sourceHeight = cut ? cut.dh : imageHeight;
  const position = getGalaxyAnchorCoords({
    dx,
    dy,
    anchor,
    width: sourceWidth,
    height: sourceHeight,
    canvasWidth,
    canvasHeight
  });

  if (cut) {
    return {
      source: { x: cut.dx, y: cut.dy, width: cut.dw, height: cut.dh },
      destination: {
        x: position.x,
        y: position.y,
        width: cut.dw / pixelRatio,
        height: cut.dh / pixelRatio
      }
    };
  }

  return {
    source: null,
    destination: {
      x: position.x,
      y: position.y,
      width: pixelRatio ? imageWidth / pixelRatio : imageWidth,
      height: pixelRatio ? imageHeight / pixelRatio : imageHeight
    }
  };
}
