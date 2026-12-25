"use strict";

const INT32_MIN = -2147483648;
const INT32_MAX = 2147483647;
const STRING_LIMITS = Object.freeze({
  yw1: 65536,
  l: 16384,
  k: 4096
});
const INTEGER_FIELDS = Object.freeze(["i", "j", "m", "p"]);
const BOOLEAN_FIELDS = Object.freeze(["n"]);

function normalizeGalaxyAppearance(input) {
  if (input == null) return {};
  if (typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("Galaxy appearance must be an object");
  }

  const allowed = new Set([
    "yw1", "i", "l", "j", "k", "m", "p", "n"
  ]);
  for (const key of Object.keys(input)) {
    if (!allowed.has(key)) {
      throw new TypeError("Unknown Galaxy appearance field: " + key);
    }
  }

  const output = {};
  for (const [field, maxLength] of Object.entries(STRING_LIMITS)) {
    if (!Object.prototype.hasOwnProperty.call(input, field)) continue;
    const value = input[field];
    if (typeof value !== "string" || value.length > maxLength) {
      throw new TypeError("Invalid Galaxy appearance string field: " + field);
    }
    output[field] = value;
  }

  for (const field of INTEGER_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(input, field)) continue;
    const value = input[field];
    if (!Number.isInteger(value) || value < INT32_MIN || value > INT32_MAX) {
      throw new TypeError("Invalid Galaxy appearance integer field: " + field);
    }
    output[field] = value;
  }

  for (const field of BOOLEAN_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(input, field)) continue;
    const value = input[field];
    if (typeof value !== "boolean") {
      throw new TypeError("Invalid Galaxy appearance boolean field: " + field);
    }
    output[field] = value;
  }

  return output;
}

module.exports = { normalizeGalaxyAppearance };
