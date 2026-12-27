/**
 * Reproduces the horizontal planet selection and movement input rules in the
 * captured Galaxy browser bundle (mouseStart/mouseMove/mouseEnd/mouseDouble/
 * mouseWheel/getClosestItemOnX/getItemsOnX).
 */

export const PLANET_DOUBLE_CLICK_MS = 300;
export const PLANET_DRAG_THRESHOLD = 3;
export const PLANET_ITEM_HIT_RADIUS = 20;
export const PLANET_MOUSE_END_DELAY_MS = 200;

export function isPlanetDoubleClick(previousStartTime, currentTime, moved) {
  return currentTime - previousStartTime < PLANET_DOUBLE_CLICK_MS && !moved;
}

export function planetMoveTarget(mouseX, viewportWidth, offsetX) {
  return mouseX - viewportWidth / 2 - offsetX;
}

export function encodePlanetMoveCommand(coordX) {
  return `REMOVE ${Number.parseInt(coordX / 2, 10)}`;
}

export function planetMouseEndDelay(moved) {
  return moved ? 0 : PLANET_MOUSE_END_DELAY_MS;
}

export function calculatePlanetMouseAnimOffset(currentItem, targetItem, mouseOffset) {
  if (!targetItem || !currentItem) return 0;
  if (currentItem.coordX > targetItem.coordX) {
    return mouseOffset - (currentItem.coordX - targetItem.coordX);
  }
  if (currentItem.coordX < targetItem.coordX) {
    return targetItem.coordX - currentItem.coordX + mouseOffset;
  }
  return mouseOffset;
}

export function planetWheelSelection(delta) {
  if (delta < 0) return "left";
  if (delta > 0) return "right";
  return null;
}

export function hasPlanetDragMoved(firstX, lastX) {
  return Math.abs(firstX - lastX) >= PLANET_DRAG_THRESHOLD;
}

export function getPlanetItemsAtX(items, mouseX, viewportWidth, offsetX) {
  const targetX = mouseX - viewportWidth / 2 - offsetX;
  const matches = items.filter((item) =>
    item.coordX > targetX - PLANET_ITEM_HIT_RADIUS &&
    item.coordX < targetX + PLANET_ITEM_HIT_RADIUS
  );
  return [
    ...matches.filter((item) => item.type === "object").reverse(),
    ...matches.filter((item) => item.type !== "object")
  ];
}

export function getClosestPlanetItem(items, coordX) {
  if (!items.length) return null;
  let minDistance = Infinity;
  for (const item of items) {
    const distance = Math.abs(item.coordX - coordX);
    if (distance < minDistance) minDistance = distance;
  }
  const nearest = items.filter((item) => Math.abs(item.coordX - coordX) === minDistance);
  const objects = nearest.filter((item) => item.type === "object").reverse();
  return objects[0] || nearest[0];
}

export function easePlanetMouseOffset(offset) {
  const next = offset / 2;
  return Math.abs(next) <= 1 ? 0 : next;
}
