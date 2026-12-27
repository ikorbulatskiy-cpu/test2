/**
 * Pure state machine for the original Galaxy view/aura animation.
 * Source: runViewAnimation() and runViewAnimationNextFrame() in the captured
 * official browser bundle. Timings are milliseconds from num860's times array.
 */

export function startGalaxyViewAnimation(animation) {
  if (!animation || !Array.isArray(animation.images) ||
      !Array.isArray(animation.sequences) || !Array.isArray(animation.times) ||
      animation.sequences.length === 0 || animation.times.length === 0) {
    throw new TypeError("A complete Galaxy animation record is required");
  }

  return {
    frame: 0,
    running: true,
    finished: false,
    firstLoopFinished: false,
    nextDelayMs: animation.times[0]
  };
}

export function advanceGalaxyViewAnimation(animation, previous) {
  if (!previous.running || previous.finished) return previous;

  let frame = previous.frame + 1;
  if (!animation.images[animation.sequences[frame]]) frame += 1;

  let running = previous.running;
  let finished = previous.finished;
  let loopCompleted = false;

  if (frame > animation.sequences.length - 1) {
    loopCompleted = true;
    switch (animation.type) {
      case 1:
        running = false;
        finished = true;
        frame = -1;
        break;
      case 2:
        running = true;
        finished = false;
        frame = 0;
        break;
      case 3:
        running = false;
        finished = true;
        frame = animation.sequences.length - 1;
        break;
      default:
        running = false;
        finished = true;
        frame = animation.sequences.length - 1;
        break;
    }
  }

  return {
    frame,
    running,
    finished,
    firstLoopFinished: previous.firstLoopFinished || loopCompleted,
    nextDelayMs: running && !finished ? animation.times[frame] : null
  };
}
