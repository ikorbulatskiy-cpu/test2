import test from "node:test";
import assert from "node:assert/strict";
import {
  easePlanetMouseOffset,
  encodePlanetMoveCommand,
  getClosestPlanetItem,
  getPlanetItemsAtX,
  hasPlanetDragMoved,
  isPlanetDoubleClick,
  planetMoveTarget,
  planetWheelSelection
} from "../src/galaxy-planet-controls.js";

test("planet double-click uses the original 300 ms threshold and ignores drags", () => {
  assert.equal(isPlanetDoubleClick(1000, 1299, false), true);
  assert.equal(isPlanetDoubleClick(1000, 1300, false), false);
  assert.equal(isPlanetDoubleClick(1000, 1100, true), false);
});

test("planet drag starts at a horizontal displacement of three pixels", () => {
  assert.equal(hasPlanetDragMoved(10, 12), false);
  assert.equal(hasPlanetDragMoved(10, 13), true);
  assert.equal(hasPlanetDragMoved(10, 7), true);
});

test("double-click movement target is centered and adjusted by planet offset", () => {
  assert.equal(planetMoveTarget(250, 400, -10), 60);
  assert.equal(encodePlanetMoveCommand(101), "REMOVE 50");
});

test("mouse wheel selects the adjacent planet item in the original direction", () => {
  assert.equal(planetWheelSelection(-1), "left");
  assert.equal(planetWheelSelection(1), "right");
  assert.equal(planetWheelSelection(0), null);
});

test("items under the pointer use a strict 20-pixel range and object-first order", () => {
  const items = [
    { type: "user", id: 1, coordX: -10 },
    { type: "object", id: 2, coordX: 10 },
    { type: "object", id: 3, coordX: 5 },
    { type: "user", id: 4, coordX: 20 },
    { type: "user", id: 5, coordX: -20 }
  ];
  assert.deepEqual(
    getPlanetItemsAtX(items, 100, 200, 0).map((item) => item.id),
    [3, 2, 1]
  );
});

test("nearest item ties prefer objects and reverse object insertion order", () => {
  const items = [
    { type: "object", id: 1, coordX: 10 },
    { type: "user", id: 2, coordX: -10 },
    { type: "object", id: 3, coordX: -10 }
  ];
  assert.equal(getClosestPlanetItem(items, 0).id, 3);
  assert.equal(getClosestPlanetItem([], 0), null);
});

test("planet selection animation halves its offset until it reaches zero", () => {
  assert.equal(easePlanetMouseOffset(20), 10);
  assert.equal(easePlanetMouseOffset(1.5), 0);
});
