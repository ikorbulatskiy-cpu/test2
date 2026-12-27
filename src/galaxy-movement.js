/**
 * Reproduces the movement interpolation found in the captured Galaxy web client.
 * Source references: public/web/app.53a039abe21773fe7f99.js
 * Methods: moveItem, calcJump, moveObject1, moveObject2 and the obj_move /
 * obj_speed_set / obj_pos_set response handlers.
 *
 * Coordinates passed to createJump are already in the client's doubled coordinate
 * space. The packet helpers below perform the same x2 conversion as the client.
 */

export function createJump({
  id,
  oldX,
  oldY = 0,
  x,
  y = 0,
  maxY = 0,
  durationMs,
  parabola = true,
  now = 0
}) {
  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    throw new RangeError("durationMs must be a positive finite number");
  }

  const offsetX = oldX - x;
  const offsetY = oldY - y;
  const distanceX = Math.abs(offsetX);
  const distanceY = Math.abs(offsetY);

  if (distanceX === 0) {
    return {
      id,
      offsetX: 0,
      offsetY: 0,
      maxOffsetY: maxY,
      velocityX: 0,
      velocityY: 0,
      lastTime: now,
      totalTime: 0,
      timeLeft: 0,
      parabola,
      done: true
    };
  }

  const velocityX = distanceX / durationMs;
  const velocityY = parabola
    ? ((maxY + distanceY) / durationMs) * 2
    : distanceY / durationMs;
  const totalTime = distanceX / velocityX;

  return {
    id,
    offsetX,
    offsetY,
    maxOffsetY: maxY,
    velocityX,
    velocityY,
    lastTime: now,
    totalTime,
    timeLeft: totalTime,
    parabola,
    done: false
  };
}

/**
 * Advances one animation tick using the original client's offset/velocity rules.
 * Pass the current monotonic time in milliseconds, matching the browser's clock.
 */
export function advanceJump(previous, now) {
  if (previous.done) return previous;

  const state = { ...previous };
  const elapsed = now - state.lastTime;
  state.timeLeft -= elapsed;

  let dx = elapsed * state.velocityX;
  if (dx > Math.abs(state.offsetX)) dx = Math.abs(state.offsetX);
  if (state.offsetX < 0) {
    state.offsetX += dx;
    if (state.offsetX > 0) state.offsetX = 0;
  } else {
    state.offsetX -= dx;
    if (state.offsetX < 0) state.offsetX = 0;
  }

  const dy = elapsed * state.velocityY;
  if (state.parabola) {
    if (state.timeLeft < state.totalTime / 2) state.offsetY += dy;
    else state.offsetY -= dy;
    if (state.offsetY < -state.maxOffsetY) state.offsetY = -state.maxOffsetY;
    if (state.offsetY > 0) state.offsetY = 0;
  } else {
    let stepY = dy;
    if (stepY > Math.abs(state.offsetY)) stepY = Math.abs(state.offsetY);
    if (state.offsetY < 0) {
      state.offsetY += stepY;
      if (state.offsetY > 0) state.offsetY = 0;
    } else {
      state.offsetY -= stepY;
      if (state.offsetY < 0) state.offsetY = 0;
    }
  }

  state.lastTime = now;
  state.done = state.offsetX === 0;
  return state;
}

/** Decode the original obj_move response into a parabolic object movement. */
export function decodeObjectMove(params, currentObject) {
  const id = Number.parseInt(params[0], 10);
  const rawX = Number.parseInt(params[1], 10);
  const rawY = Number.parseInt(params[2], 10);
  let maxY = Number.parseInt(params[3], 10);
  let durationMs = Number.parseInt(params[4], 10);

  if (maxY === -1) {
    const delta = rawX - currentObject.coordX;
    const distance = Math.abs(delta);
    maxY = distance > 40 ? 40 : distance / 2;
  }
  if (durationMs === -1) durationMs = 600;

  return createJump({
    id,
    oldX: currentObject.coordX,
    oldY: currentObject.coordY,
    x: rawX * 2,
    y: rawY * 2,
    maxY,
    durationMs,
    parabola: true
  });
}

/** Decode the original obj_speed_set response into a straight object movement. */
export function decodeObjectSpeedSet(params) {
  return createJump({
    id: Number.parseInt(params[0], 10),
    oldX: Number.parseFloat(params[1]) * 2,
    oldY: Number.parseFloat(params[2]) * 2,
    x: Number.parseFloat(params[3]) * 2,
    y: Number.parseFloat(params[4]) * 2,
    maxY: 0,
    durationMs: Number.parseInt(params[5], 10),
    parabola: false
  });
}

/** Decode the original obj_pos_set response into an immediate position update. */
export function decodeObjectPositionSet(params) {
  return {
    id: Number.parseInt(params[0], 10),
    coordX: Number.parseInt(params[1], 10) * 2,
    coordY: Number.parseInt(params[2], 10) * 2
  };
}
