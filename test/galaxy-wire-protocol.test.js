import test from "node:test";
import assert from "node:assert/strict";
import {
  parseGalaxyFrame,
  serializeGalaxyFrame
} from "../src/galaxy-wire-protocol.js";

test("parses a prefixed numeric Galaxy command with trailing payload", () => {
  assert.deepEqual(parseGalaxyFrame(":server 353 #room :clan +Nick 42 1 body.webp 0 0 0 100\r\n"), {
    prefix: "server",
    command: "353",
    params: ["#room"],
    trailing: "clan +Nick 42 1 body.webp 0 0 0 100"
  });
});

test("preserves colons inside the trailing text", () => {
  assert.deepEqual(parseGalaxyFrame(":server PRIVMSG #room :hello: world : again"), {
    prefix: "server",
    command: "PRIVMSG",
    params: ["#room"],
    trailing: "hello: world : again"
  });
});

test("parses an unprefixed command and its trailing token", () => {
  assert.deepEqual(parseGalaxyFrame("PING :nonce"), {
    prefix: "",
    command: "PING",
    params: [],
    trailing: "nonce"
  });
});

test("serializes CRLF frames with prefix, parameters and trailing payload", () => {
  assert.equal(
    serializeGalaxyFrame({
      prefix: "server",
      command: "PRIVMSG",
      params: ["#room"],
      trailing: "hello world"
    }),
    ":server PRIVMSG #room :hello world\r\n"
  );
});

test("serializes a frame without a prefix or trailing payload", () => {
  assert.equal(serializeGalaxyFrame({
    command: "PONG",
    params: ["nonce"]
  }), "PONG nonce\r\n");
});
