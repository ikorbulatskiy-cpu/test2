import test from "node:test";
import assert from "node:assert/strict";
import { parseUserData } from "../src/galaxy-user-protocol.js";

test("num353 parses clan, operator/owner status, avatar views and scaled room coordinate", () => {
  const result = parseUserData([
    "clan-name",
    "+Player",
    "42",
    "2",
    "body.webp", "3", "4", "1", "0",
    "@", "5", "6", "7", "0",
    "100"
  ]);
  const user = result.byId[42];

  assert.equal(user.nick, "Player");
  assert.equal(user.clan, "clan-name");
  assert.equal(user.isOperator, true);
  assert.equal(user.isOwner, false);
  assert.equal(user.coordX, 200);
  assert.equal(user.coordY, 0);
  assert.equal(user.__paramsCount, 15);
  assert.deepEqual(user.views.byId[1], {
    id: 1,
    images: [{ url: "body.webp", dx: 3, dy: -4, anchor: 1 }],
    sortOrder: 0
  });
  assert.deepEqual(user.crown, { dy: -5 });
  assert.deepEqual(user.star, { dy: -7 });
});

test("join parsing mode strips status prefix without adding moderation flags", () => {
  const result = parseUserData([
    "-", "@JoinedPlayer", "8", "1",
    "+head.webp", "2", "3", "4", "0",
    "25"
  ], true);
  const user = result.byId[8];

  assert.equal(user.nick, "JoinedPlayer");
  assert.equal(user.clan, null);
  assert.equal(user.coordX, 50);
  assert.equal(user.isOwner, undefined);
  assert.equal(user.isOperator, undefined);
  assert.deepEqual(user.views.byId[-1], {
    id: -1,
    images: [{
      url: "+head.webp",
      dx: 2,
      dy: -3,
      anchor: 4,
      image: null,
      ready: false
    }],
    sortOrder: 1
  });
});

test("num353 marks owner status from the @ prefix", () => {
  const result = parseUserData(["-", "@Owner", "9", "0", "44"]);
  assert.equal(result.byId[9].isOwner, true);
  assert.equal(result.byId[9].isOperator, false);
});
