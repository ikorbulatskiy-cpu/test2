import test from "node:test";
import assert from "node:assert/strict";
import {
  getGalaxyAnchorCoords,
  getGalaxyImageDrawGeometry
} from "../src/galaxy-avatar-rendering.js";

test("anchor bits center the image horizontally and vertically", () => {
  assert.deepEqual(getGalaxyAnchorCoords({
    dx: 2,
    dy: 4,
    anchor: 3,
    width: 40,
    height: 20,
    canvasWidth: 200,
    canvasHeight: 200
  }), { x: 82, y: 186, origX: 0, origY: 0 });
});

test("anchor bits align to center and bottom-right edges", () => {
  assert.deepEqual(getGalaxyAnchorCoords({
    dx: 3,
    dy: 5,
    anchor: 4 | 32,
    width: 40,
    height: 20,
    canvasWidth: 200,
    canvasHeight: 200
  }), { x: 103, y: 175, origX: 0, origY: 0 });
});

test("unanchored image uses rounded offsets", () => {
  assert.deepEqual(getGalaxyAnchorCoords({
    dx: 2.4,
    dy: 3.6,
    anchor: 0,
    width: 40,
    height: 20,
    canvasWidth: 200,
    canvasHeight: 200
  }), { x: 2, y: -4, origX: 0, origY: 0 });
});

test("pixel-ratio images are drawn at their logical dimensions", () => {
  assert.deepEqual(getGalaxyImageDrawGeometry({
    dx: 0,
    dy: 0,
    anchor: 0,
    imageWidth: 100,
    imageHeight: 60,
    canvasWidth: 300,
    canvasHeight: 200,
    pixelRatio: 2
  }), {
    source: null,
    destination: { x: 0, y: 0, width: 50, height: 30 }
  });
});

test("cropped images use the crop dimensions for anchoring and draw size", () => {
  assert.deepEqual(getGalaxyImageDrawGeometry({
    dx: 1,
    dy: 2,
    anchor: 3,
    imageWidth: 100,
    imageHeight: 80,
    canvasWidth: 200,
    canvasHeight: 160,
    pixelRatio: 2,
    cut: { dx: 10, dy: 20, dw: 30, dh: 40 }
  }), {
    source: { x: 10, y: 20, width: 30, height: 40 },
    destination: { x: 86, y: 138, width: 15, height: 20 }
  });
});
