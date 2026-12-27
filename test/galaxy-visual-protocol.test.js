import test from "node:test";
import assert from "node:assert/strict";
import {
  decodePlanetInfo,
  decodeRatingAura,
  decodeUserEmotion,
  decodeUserViewSet
} from "../src/galaxy-visual-protocol.js";

test("num860 decodes static aura image records", () => {
  const result = decodeRatingAura([
    "42",
    "91",
    "1;https://assets.example/a.png;4;5;2;https://assets.example/b.png;7;8;1"
  ]);

  assert.deepEqual(result.byId[42], {
    id: 42,
    rating: 91,
    aura: {
      type: 1,
      images: [
        { url: "https://assets.example/a.png", dx: 4, dy: 5, anchor: 2 },
        { url: "https://assets.example/b.png", dx: 7, dy: 8, anchor: 1 }
      ]
    }
  });
});

test("num860 decodes animated and static aura frames, timing and sequence arrays", () => {
  const result = decodeRatingAura([
    "7",
    "110",
    "2;3;3;animated-a.webp;1;2;0;-static.webp;3;4;1;animated-b.webp;5;6;0;100,200,300;0,1,2"
  ]);
  const aura = result.byId[7].aura;

  assert.equal(aura.type, 2);
  assert.deepEqual(aura.animation.times, [100, 200, 300]);
  assert.deepEqual(aura.animation.sequences, [0, 1, 2]);
  assert.equal(aura.animation.allowed, true);
  assert.deepEqual(aura.animation.images, [
    { url: "animated-a.webp", dx: 1, dy: 2, anchor: 0 },
    null,
    { url: "animated-b.webp", dx: 5, dy: 6, anchor: 0 }
  ]);
  assert.deepEqual(aura.images, [
    { url: "static.webp", dx: 3, dy: 4, anchor: 1 }
  ]);
});

test("user_view_set decodes the original visibility bit mask", () => {
  assert.deepEqual(decodeUserViewSet(["2", "42", "5", "8", "17"]), {
    objectType: 2,
    id: 42,
    statusId: 5,
    mask: {
      aura: false,
      suit: true,
      crown: true,
      operator: true,
      award: true,
      emotion: true
    },
    additionalViewId: 17
  });
});

test("num900 decodes planet capacity, open state and mode 2 fly delay", () => {
  assert.deepEqual(decodePlanetInfo(["Central", "50", "0", "2"]), {
    name: "Central",
    capacity: 50,
    opened: true,
    flyDelay: 0
  });
  assert.deepEqual(decodePlanetInfo(["Closed", "50", "1"]), {
    name: "Closed",
    capacity: 50,
    opened: false
  });
});

test("num863 decodes user emotion and the auto prefix", () => {
  assert.deepEqual(decodeUserEmotion(["42", "7"], "auto", "hello<world"), {
    id: 42,
    auto: true,
    emotionId: 7,
    emotionText: "hello< world"
  });
});
