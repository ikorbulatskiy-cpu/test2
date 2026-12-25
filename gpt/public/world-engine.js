"use strict";

/*
 * Evidence-led 2D world model.
 * Confirmed from Galaxy 10.0.13 research:
 * - world objects are split into characters, primary/auxiliary objects,
 *   group definitions, object definitions and background/interior elements;
 * - object definitions contain graphic groups and named states;
 * - animation timelines contain frames, durations, ordering, looping and
 *   an optional fixed final frame;
 * - OBJ_ADD coordinates are transformed as x*2 and -y*2;
 * - OBJ_MOVE carries id,x,y,jumpHeight,jumpTime; OBJ_POS_SET carries x,y,id.
 *
 * Unknown server fields and proprietary graphic semantics are kept opaque.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.GPTWorldEngine = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const finite = value => value !== null && value !== undefined && String(value).trim() !== "" && Number.isFinite(Number(value));
  const number = value => Number(value);
  const integer = value => {
    const text = String(value ?? "").trim();
    if (!/^[+-]?\d+$/.test(text)) return null;
    const parsed = Number(text);
    return Number.isInteger(parsed) && parsed >= -2147483648 && parsed <= 2147483647 ? parsed : null;
  };

  class AnimationTimeline {
    constructor({ frames = [], durations = [], order = [], loop = true, finalFrame = null } = {}) {
      this.frames = [...frames];
      this.durations = [...durations].map(v => Math.max(0, number(v) || 0));
      this.order = order.length ? [...order] : this.frames.map((_, i) => i);
      this.loop = Boolean(loop);
      this.finalFrame = finalFrame;
      this.elapsed = 0;
      this.position = 0;
      this.finished = false;
    }
    currentFrame() {
      if (this.finished && this.finalFrame !== null) return this.finalFrame;
      const frameIndex = this.order[this.position];
      return this.frames[frameIndex] ?? null;
    }
    advance(deltaMs) {
      if (this.finished || !this.order.length) return this.currentFrame();
      this.elapsed += Math.max(0, number(deltaMs) || 0);
      let guard = this.order.length * 4 + 4;
      while (guard-- > 0) {
        const frameIndex = this.order[this.position];
        const duration = this.durations[frameIndex] ?? 0;
        if (duration > this.elapsed) break;
        if (duration > 0) this.elapsed -= duration;
        if (this.position + 1 < this.order.length) this.position++;
        else if (this.loop) this.position = 0;
        else {
          this.finished = true;
          break;
        }
        if (duration === 0 && this.durations[this.order[this.position]] === 0) continue;
      }
      return this.currentFrame();
    }
    reset() { this.elapsed = 0; this.position = 0; this.finished = false; }
  }

  class WorldObject {
    constructor({ id, typeId = null, ownerId = 0, x = 0, y = 0, status = null, extra = "", definitionId = null, layers = [], states = {}, raw = null } = {}) {
      if (id === undefined || id === null) throw new TypeError("WorldObject requires id");
      this.id = String(id);
      this.typeId = typeId === null ? null : String(typeId);
      this.ownerId = integer(ownerId) ?? 0;
      this.x = number(x);
      this.y = number(y);
      this.status = status;
      this.extra = String(extra ?? "");
      this.definitionId = definitionId === null ? this.typeId : String(definitionId);
      this.layers = [...layers];
      this.states = new Map(Object.entries(states));
      this.activeState = null;
      this.raw = raw;
    }
    setState(name) {
      const key = String(name);
      if (!this.states.has(key)) return false;
      this.activeState = key;
      return true;
    }
    getActiveLayers() {
      return this.activeState !== null ? this.states.get(this.activeState) : this.layers;
    }
  }

  class WorldDefinition {
    constructor({ id, name = null, extra = null, value = null, graphicGroups = [], menus = [], userMenus = [], additional = [], variants = {}, raw = null } = {}) {
      if (id === undefined || id === null) throw new TypeError("WorldDefinition requires id");
      this.id = String(id);
      this.name = name;
      this.extra = extra;
      this.value = value;
      this.graphicGroups = [...graphicGroups];
      this.menus = [...menus];
      this.userMenus = [...userMenus];
      this.additional = [...additional];
      this.variants = new Map(Object.entries(variants));
      this.raw = raw;
    }
  }

  class CharacterVisualState {
    constructor({ baseLayers = [], aura = null, emotion = null, crownStar = null, additionalAnimations = [], viewScript = null, raw = null } = {}) {
      this.baseLayers = [...baseLayers];
      this.aura = aura;
      this.emotion = emotion;
      this.crownStar = crownStar;
      this.additionalAnimations = [...additionalAnimations];
      this.viewScript = viewScript;
      this.raw = raw;
    }
  }

  class ViewScriptStore {
    constructor() { this.scripts = new Map(); }
    register({ id, graphicLayers = [], instructions = [], raw = null } = {}) {
      if (id === undefined || id === null) throw new TypeError("ViewScript requires id");
      const record = { id: String(id), graphicLayers: [...graphicLayers], instructions: [...instructions], raw };
      this.scripts.set(record.id, record);
      return record;
    }
    applyToCharacters(scriptId, characterIds, world) {
      const record = this.scripts.get(String(scriptId));
      if (!record) return 0;
      let applied = 0;
      for (const id of characterIds || []) {
        const key = String(id);
        if (!world.characters.has(key)) continue;
        const visual = world.characterVisuals.get(key) || new CharacterVisualState();
        visual.viewScript = record;
        world.characterVisuals.set(key, visual);
        applied++;
      }
      return applied;
    }
  }

  class WorldState {
    constructor() {
      this.characters = new Map();
      this.characterVisuals = new Map();
      this.viewScripts = new ViewScriptStore();
      this.primaryObjects = new Map();
      this.auxiliaryObjects = new Map();
      this.groupDefinitions = new Map();
      this.objectDefinitions = new Map();
      this.pendingObjectDefinitions = new Map();
      this.interiorElements = [];
      this.weather = null;
      this.revision = 0;
    }
    setDefinition(kind, id, payload) {
      if (!["group", "object"].includes(kind) || id === undefined || id === null) return false;
      const key = String(id);
      this.groupDefinitions.delete(key);
      this.objectDefinitions.delete(key);
      const target = kind === "group" ? this.groupDefinitions : this.objectDefinitions;
      target.set(key, payload);
      this.revision++;
      return true;
    }
    addObject(object) {
      this.primaryObjects.delete(object.id);
      this.auxiliaryObjects.delete(object.id);
      const target = this.groupDefinitions.has(String(object.typeId))
        ? this.primaryObjects : this.auxiliaryObjects;
      target.set(object.id, object);
      this.revision++;
      return object;
    }

    addGalaxyObject(object) {
      const id = String(object.id);
      const typeId = String(object.typeId);
      this.primaryObjects.delete(id);
      this.auxiliaryObjects.delete(id);
      if (!this.objectDefinitions.has(typeId) && !this.pendingObjectDefinitions?.has(typeId)) {
        this.pendingObjectDefinitions ||= new Map();
        this.pendingObjectDefinitions.set(typeId, { id: typeId, pending: true });
      }
      const target = this.objectDefinitions.has(typeId) ? this.primaryObjects : this.auxiliaryObjects;
      target.set(id, object);
      this.revision++;
      return object;
    }

    removeGalaxyObject(id) {
      const key = String(id);
      const object = this.primaryObjects.get(key);
      if (!object) return false;
      this.primaryObjects.delete(key);
      const typeId = String(object.typeId);
      if (![...this.primaryObjects.values()].some(item => String(item.typeId) === typeId)) {
        this.objectDefinitions.delete(typeId);
      }
      this.revision++;
      return true;
    }

    removeGalaxyObjectsByType(typeId) {
      const type = String(typeId);
      let count = 0;
      for (const [id, object] of this.primaryObjects) {
        if (String(object.typeId) === type) {
          this.primaryObjects.delete(id);
          count++;
        }
      }
      const definitionRemoved = this.objectDefinitions.delete(type);
      if (count || definitionRemoved) this.revision++;
      return count;
    }

    beginObjectDefinition(id, payload) {
      this.pendingObjectDefinitions ||= new Map();
      this.pendingObjectDefinitions.set(String(id), payload);
      this.revision++;
      return true;
    }

    finalizeObjectDefinition(id, payload) {
      const key = String(id);
      const definition = payload ?? this.pendingObjectDefinitions?.get(key);
      if (definition === undefined) return false;
      this.objectDefinitions.set(key, definition);
      this.pendingObjectDefinitions?.delete(key);
      for (const [objectId, object] of this.auxiliaryObjects) {
        if (String(object.typeId) === key) {
          this.auxiliaryObjects.delete(objectId);
          this.primaryObjects.set(objectId, object);
        }
      }
      this.revision++;
      return true;
    }
    removeObject(id) {
      const key = String(id);
      const primaryRemoved = this.primaryObjects.delete(key);
      const auxiliaryRemoved = this.auxiliaryObjects.delete(key);
      const removed = primaryRemoved || auxiliaryRemoved;
      if (removed) this.revision++;
      return removed;
    }
    removeObjectsByType(typeId) {
      const type = String(typeId);
      let count = 0;
      for (const map of [this.primaryObjects, this.auxiliaryObjects]) {
        for (const [id, object] of map) {
          if (object.typeId === type) { map.delete(id); count++; }
        }
      }
      if (count) this.revision++;
      return count;
    }
    setObjectStatus(id, status) {
      const object = this.primaryObjects.get(String(id)) || this.auxiliaryObjects.get(String(id));
      if (!object) return false;
      object.status = status;
      this.revision++;
      return true;
    }
    applyObjectMove(object, x, y, jumpHeight = 0, jumpTime = 0) {
      if (!object) return false;
      const worldX = Math.trunc(number(x)) * 2;
      const worldY = -Math.trunc(number(y)) * 2;
      object.x = worldX;
      object.y = worldY;
      object.targetX = worldX;
      object.targetY = worldY;
      object.jumpHeight = number(jumpHeight) || 0;
      object.jumpTime = number(jumpTime) || 0;
      this.revision++;
      return true;
    }
    moveObject(id, x, y, jumpHeight = 0, jumpTime = 0) {
      const key = String(id);
      const object = this.characters.get(key) || this.primaryObjects.get(key) || this.auxiliaryObjects.get(key);
      return this.applyObjectMove(object, x, y, jumpHeight, jumpTime);
    }
    movePrimaryObject(id, x, y, jumpHeight = 0, jumpTime = 0) {
      return this.applyObjectMove(this.primaryObjects.get(String(id)), x, y, jumpHeight, jumpTime);
    }
    setObjectPosition(x, y, id) {
      return this.movePrimaryObject(id, x, y, 0, 0);
    }
    setObjectOwner(id, ownerId) {
      const object = this.primaryObjects.get(String(id));
      if (!object) return false;
      object.ownerId = integer(ownerId) ?? 0;
      this.revision++;
      return true;
    }
    setWeather(value) {
      this.weather = value;
      this.revision++;
    }
    loadSnapshot(snapshot = {}) {
      this.primaryObjects.clear();
      this.auxiliaryObjects.clear();
      this.groupDefinitions.clear();
      this.objectDefinitions.clear();
      this.pendingObjectDefinitions.clear();
      this.interiorElements = [];
      this.weather = snapshot.weather ?? null;
      for (const definition of snapshot.definitions || []) {
        this.setDefinition(definition.definition_kind, definition.id, definition.payload);
      }
      for (const row of snapshot.objects || []) {
        const payload = row.payload && typeof row.payload === "object" ? row.payload : {};
        const object = new WorldObject({
          id: row.object_id, typeId: row.type_id, x: row.x, y: row.y,
          status: row.status, definitionId: row.type_id,
          layers: Array.isArray(payload.renderLayers) ? payload.renderLayers : [],
          states: payload.states && typeof payload.states === "object" ? payload.states : {},
          raw: payload
        });
        if (row.collection_kind === "interior") this.interiorElements.push(object);
        else if (row.collection_kind === "primary") this.primaryObjects.set(object.id, object);
        else this.auxiliaryObjects.set(object.id, object);
      }
      this.revision++;
      return this;
    }
    visibleObjects() {
      return [...this.interiorElements, ...this.primaryObjects.values(), ...this.auxiliaryObjects.values(), ...this.characters.values()]
        .sort((a, b) => a.y - b.y);
    }
  }

  /*
   * Only packet layouts explicitly established in the research are parsed.
   * Other commands are rejected as unsupported instead of guessed.
   */
  class GalaxyCommandAdapter {
    constructor(world) { this.world = world; }
    apply(command, fields, trailing = "") {
      const f = Array.isArray(fields) ? fields : [];
      const parseInteger = value => {
        const text = String(value ?? "").trim();
        if (!/^[+-]?\d+$/.test(text)) return null;
        const parsed = Number(text);
        return Number.isInteger(parsed) && parsed >= -2147483648 && parsed <= 2147483647 ? parsed : null;
      };
      switch (command) {
        case "OBJ_ADD": {
          if (f.length !== 5 || parseInteger(f[0]) === null || parseInteger(f[1]) === null || parseInteger(f[2]) === null || !finite(f[3]) || !finite(f[4])) return { ok: false, reason: "invalid_fields" };
          const object = new WorldObject({
            id: parseInteger(f[0]), typeId: parseInteger(f[1]), ownerId: parseInteger(f[2]), definitionId: f[1],
            x: number(f[3]) * 2, y: -number(f[4]) * 2,
            extra: String(trailing ?? ""), raw: { extra: String(trailing ?? "") }
          });
          this.world.addGalaxyObject(object);
          return { ok: true, object };
        }
        case "OBJ_DEL": {
          const id = f.length === 1 ? parseInteger(f[0]) : null;
          return { ok: id !== null && this.world.removeGalaxyObject(id) };
        }
        case "OBJ_DEL_BY_TYPE": {
          const typeId = f.length === 1 ? parseInteger(f[0]) : null;
          if (typeId === null) return { ok: false, reason: "invalid_fields" };
          const removed = this.world.removeGalaxyObjectsByType(typeId);
          return { ok: removed > 0, removed };
        }
        case "OBJ_OWNER_SET": {
          const id = f.length === 2 ? parseInteger(f[0]) : null;
          const ownerId = f.length === 2 ? parseInteger(f[1]) : null;
          return { ok: id !== null && ownerId !== null && this.world.setObjectOwner(id, ownerId) };
        }
        case "OBJ_STATUS_SET": {
          const id = f.length >= 2 ? parseInteger(f[0]) : null;
          const count = f.length >= 2 ? parseInteger(f[1]) : null;
          if (id === null || count === null) return { ok: false, reason: "invalid_fields" };
          const end = count * 2;
          if (count > 1 && f.length < end) return { ok: false, reason: "invalid_fields" };
          const status = [];
          for (let index = 2; index < end; index++) status.push(String(f[index]));
          return { ok: this.world.setObjectStatus(id, status.join(" ").trim()) };
        }
        case "OBJ_MOVE": {
          const id = f.length === 5 ? parseInteger(f[0]) : null;
          const x = f.length === 5 ? Number(f[1]) : NaN;
          const y = f.length === 5 ? Number(f[2]) : NaN;
          const jumpHeight = f.length === 5 ? parseInteger(f[3]) : null;
          const jumpTime = f.length === 5 ? parseInteger(f[4]) : null;
          return {
            ok: id !== null && Number.isFinite(x) && Number.isFinite(y) &&
              jumpHeight !== null && jumpTime !== null &&
              this.world.movePrimaryObject(id, x, y, jumpHeight, jumpTime)
          };
        }
        case "OBJ_POS_SET": {
          const x = f.length === 3 ? Number(f[0]) : NaN;
          const y = f.length === 3 ? Number(f[1]) : NaN;
          const id = f.length === 3 ? parseInteger(f[2]) : null;
          return { ok: Number.isFinite(x) && Number.isFinite(y) && id !== null && this.world.setObjectPosition(x, y, id) };
        }
        case "WEATHER":
          if (f.length !== 1 || parseInteger(f[0]) === null) return { ok: false, reason: "invalid_fields" };
          this.world.setWeather(parseInteger(f[0]));
          return { ok: true };
        default:
          return { ok: false, reason: "unsupported_or_unverified_command" };
      }
    }
  }

  /*
   * Strict partial decoder for the original yw1.g graphic-record block.
   * The DEX confirms five tokens per record and the d/f helper ranges.
   * Unknown record kinds remain opaque; the unparsed tail is retained.
   */
  function parseGalaxyInteger(value, field) {
    const text = String(value ?? "");
    if (!/^[+-]?[0-9]+$/.test(text)) throw new TypeError("Invalid Galaxy integer: " + field);
    const parsed = Number(text);
    if (!Number.isInteger(parsed) || parsed < -2147483648 || parsed > 2147483647) {
      throw new RangeError("Galaxy integer out of range in " + field);
    }
    return parsed;
  }

  function parseGalaxyIntegerRadix(value, radix, field) {
    const text = String(value ?? "");
    const pattern = radix === 16 ? /^[+-]?[0-9a-fA-F]+$/ : /^[+-]?[0-9]+$/;
    if (!pattern.test(text)) throw new TypeError("Invalid Galaxy integer: " + field);
    const parsed = Number.parseInt(text, radix);
    if (!Number.isInteger(parsed) || parsed < -2147483648 || parsed > 2147483647) {
      throw new RangeError("Galaxy integer out of range in " + field);
    }
    return parsed;
  }

  const YW1_RF_F = Object.freeze([-7,-7,-6,-7,-13,-5,-5,-6,-5,-6,-5,-5,-9,-5,-7,-5,-2,-6,-8,-7,-6,-5,-5,-6,-6,-6,-10,-19,-5,-5,-24,-20,-16,-11,-17,-4,-5,-2,-6,-8,-4,-3,-4,-4,-7,-4,-2,-4,-6]);
  const YW1_RF_G = Object.freeze([81,79,84,82,82,80,79,82,76,82,81,80,75,76,76,82,76,72,45,74,74,36,75,80,63,46,76,67,81,67,81,76,74,83,78,80,82,83,81,80,71,79,81,86,80,78,80,83,79,82,43]);

  function decodeYw1GraphicRecord(typeToken, values, plusPrefix = false) {
    if (!Array.isArray(values) || values.length < 3) {
      throw new RangeError("truncated yw1 graphic record: expected three pl0 values");
    }
    if (values.length > 3) {
      throw new TypeError("yw1 graphic record requires exactly three pl0 values");
    }

    let type = null;
    try { type = parseGalaxyInteger(typeToken, "record type"); } catch {}
    if (type === null) {
      return {
        sourceMethod: null,
        typeCode: null,
        rawType: String(typeToken),
        plusPrefix: Boolean(plusPrefix),
        resourcePath: null,
        pl0: null,
        rawValues: [...values],
        opaque: true
      };
    }

    if (type >= 2 && type <= 52) {
      const a = parseGalaxyInteger(values[0], "pl0.a");
      const b = parseGalaxyInteger(values[1], "pl0.b");
      const c = parseGalaxyInteger(values[2], "pl0.c");
      const path = "hb/b" + (type - 2) + "_";
      return { sourceMethod: "yw1.d", typeCode: type, plusPrefix: Boolean(plusPrefix), resourcePath: path, pl0: { path, a, b, c }, rawValues: [...values] };
    }

    if (type >= 54 && type <= 102) {
      const a = parseGalaxyInteger(values[0], "pl0.a");
      const b = parseGalaxyInteger(values[1], "pl0.b");
      const c = parseGalaxyInteger(values[2], "pl0.c");
      const path = "hb/" + (type - 53) + "_";
      return { sourceMethod: "yw1.f", typeCode: type, plusPrefix: Boolean(plusPrefix), resourcePath: path, pl0: { path, a: -a, b, c }, rawValues: [...values] };
    }

    const a = parseGalaxyInteger(values[0], "pl0.a");
    const b = parseGalaxyInteger(values[1], "pl0.b");
    const c = parseGalaxyInteger(values[2], "pl0.c");
    const path = String(typeToken);
    return {
      sourceMethod: "rf.a",
      typeCode: type,
      plusPrefix: Boolean(plusPrefix),
      resourcePath: path,
      pl0: { path, a, b, c },
      rawValues: [...values],
      assembly: "unresolved"
    };
  }

  function decodeYw1ExtraDefinition(first, second) {
    let pathId = first;
    let firstOffsetIndex = first;
    let secondOffsetIndex = second;
    if (first >= 49 || second >= 51) {
      pathId = 0;
      firstOffsetIndex = 0;
      secondOffsetIndex = 0;
    } else {
      firstOffsetIndex -= 1;
      secondOffsetIndex -= 1;
    }
    const firstOffset = YW1_RF_F[firstOffsetIndex];
    const secondOffset = YW1_RF_G[secondOffsetIndex];
    if (firstOffset === undefined || secondOffset === undefined) {
      throw new RangeError("yw1.e static resource index out of range");
    }
    const path = "hb/" + pathId + "_";
    return { sourceMethod: "yw1.e", resourcePath: path, pl0: { path, a: 0, b: firstOffset + secondOffset, c: 33 } };
  }

  function decodeYw1SpecialState(first, second, third, flag = false) {
    if (first === -1 && second === -1 && third === -1) {
      const leadingColor = flag ? 16711680 : 6447871;
      const trailingColor = 16777215;
      return {
        sourceMethod: "yw1.j",
        s: [leadingColor, trailingColor, trailingColor, leadingColor],
        t: [2, 0, 2, 0],
        v: 0
      };
    }
    return {
      sourceMethod: "yw1.j",
      s: [second, first, first, second],
      t: [2, 0, 2, 0],
      v: third
    };
  }

  /*
   * DEX-derived yw1.g(String) decoder. It parses the signed graphic block,
   * d/f/rf.a pl0 records, the extra c/e definitions, rf.b float field and
   * the j/k tail state. Unknown non-numeric record markers remain opaque.
   */
  function decodeYw1GraphicBlock(input) {
    const tokens = Array.isArray(input)
      ? input.map(value => String(value))
      : String(input ?? "").trim().split(/\s+/).filter(Boolean);
    if (tokens.length < 5 || !tokens[0] || !tokens[1]) {
      throw new TypeError("yw1 graphic block header is incomplete");
    }

    let characterId = -1;
    try { characterId = parseGalaxyInteger(tokens[2], "character id"); } catch {}
    const constructorString = tokens[1];
    const headerValidationInteger = parseGalaxyInteger(tokens[3], "header validation integer");
    const signedCount = parseGalaxyInteger(tokens[4], "signed record count");
    const recordCount = signedCount < 0
      ? (signedCount === -2147483648 ? -2147483648 : Math.abs(signedCount))
      : 0;

    const records = [];
    let cursor = 5;
    for (let index = 0; index < recordCount; index += 1) {
      const rawType = tokens[cursor];
      const plusPrefix = rawType.startsWith("+");
      const typeToken = plusPrefix ? rawType.slice(1) : rawType;
      const rawRecordTokens = tokens.slice(cursor, cursor + 5);
      let record;
      const numericType = /^\d+$/.test(typeToken) ? Number(typeToken) : null;
      if (numericType === 53 || (numericType !== null && (numericType < 2 || numericType > 52) && (numericType < 54 || numericType > 102))) {
        record = {
          sourceMethod: "unresolved",
          typeCode: numericType,
          rawType: typeToken,
          plusPrefix: Boolean(plusPrefix),
          rawValues: rawRecordTokens.slice(1, 4),
          opaque: true,
          assembly: "unresolved"
        };
      } else {
        record = decodeYw1GraphicRecord(typeToken, rawRecordTokens.slice(1, 4), plusPrefix);
      }
      record.rawTokens = rawRecordTokens;
      record.extraToken = tokens[cursor + 4];
      records.push(record);
      cursor += 5;
    }

    const result = {
      header: {
        h: tokens[0],
        constructorString,
        characterId,
        validatedInteger: headerValidationInteger,
        signedRecordCount: signedCount
      },
      records,
      extraGraphics: [],
      baseFloat: null,
      tail: null,
      tailParsed: false,
      complete: false,
      tailTokens: tokens.slice(cursor)
    };

    try {
      if (signedCount >= 0) {
        const extraValue = parseGalaxyInteger(tokens[cursor], "yw1 extra value");
        if (extraValue !== 0) {
          const pathC = "hb/b" + extraValue + "_";
          result.extraGraphics.push({
            sourceMethod: "yw1.c",
            resourcePath: pathC,
            pl0: { path: pathC, a: 0, b: 0, c: 33 }
          });
          result.extraGraphics.push(decodeYw1ExtraDefinition(signedCount, extraValue));
        }
      }

      const floatIndex = signedCount >= 0 ? 6 : cursor;
      result.baseFloat = parseGalaxyInteger(tokens[floatIndex], "rf.b float value");
      const sentinel = parseGalaxyIntegerRadix(tokens[floatIndex + 1], 16, "yw1 tail marker");

      if (sentinel === -2) {
        const listS = [];
        const listT = [];
        let index = floatIndex + 2;
        while (index < tokens.length - 1) {
          if (index + 2 >= tokens.length - 1) throw new RangeError("yw1 tail triplet is truncated");
          listS.push(parseGalaxyIntegerRadix(tokens[index], 16, "yw1 tail s"));
          listS.push(parseGalaxyIntegerRadix(tokens[index + 1], 16, "yw1 tail s"));
          listT.push(0);
          listT.push(parseGalaxyIntegerRadix(tokens[index + 2], 16, "yw1 tail t"));
          index += 3;
        }
        const rawU = tokens[tokens.length - 1];
        result.tail = {
          sourceMethod: "yw1.k",
          s: listS,
          t: listT,
          v: 0,
          u: rawU.endsWith("_") ? null : rawU + "_",
          rawU
        };
      } else {
        const second = parseGalaxyIntegerRadix(tokens[floatIndex + 2], 16, "yw1 state value 2");
        const third = parseGalaxyIntegerRadix(tokens[floatIndex + 3], 16, "yw1 state value 3");
        result.tail = decodeYw1SpecialState(sentinel, second, third);
      }
      result.tailParsed = true;
      result.tailTokens = [];
    } catch (error) {
      result.tailError = error.message;
    }

    /*
     * Only d/f group keys are established by the helper call sites:
     * yw1.d(type - 2, ...) and yw1.f(type - 53, ...).
     * Generic records (including type 53) are not assigned to gz1 here:
     * their rf.a arguments / coordinate branch have not been fully traced.
     */
    const sparseGroups = new Map();
    for (const record of records) {
      if (!record.pl0 || record.opaque) continue;
      if (record.sourceMethod === "yw1.d" || record.sourceMethod === "yw1.f") {
        const key = record.sourceMethod === "yw1.d"
          ? record.typeCode - 2
          : record.typeCode - 53;
        let group = sparseGroups.get(key);
        if (!group) {
          group = { key, c: 1, d: true, e: 0, f: 0, g: 0, i: null, j: null, m: 0, n: 0, a: [], b: [] };
          sparseGroups.set(key, group);
        }
        group.a.unshift(record.pl0);
      }
    }
    result.gz1Groups = [...sparseGroups.values()].sort((left, right) => left.key - right.key);
    result.unresolvedRecords = records.filter(record => record.opaque);
    result.assemblyError = result.unresolvedRecords.length
      ? "generic yw1 record assembly is unresolved"
      : result.extraGraphics.length
        ? "yw1.c/yw1.e SparseArray group keys are unresolved"
        : null;
    result.complete = result.tailParsed && result.unresolvedRecords.length === 0 && result.extraGraphics.length === 0;
    return result;
  }

  /*
   * Browser asset loader for the normalized layer DTO used by this project.
   * Original pl0 coordinates, flags, i41 anchor bits, and xw1 group ordering
   * are handled by buildGalaxyCharacterVisual and drawGalaxyVisual. Unknown
   * resource paths remain blocked unless they are present in this manifest.
   */
  const GALAXY_ASSET_PATHS = Object.freeze(["astral1@2x.png","aura/0_1_.webp","aura/0_2_.webp","aura/0_3_.webp","aura/0_4_.webp","aura/0_5_.webp","character-select/body1@2x.png","character-select/female1@2x.png","character-select/head1@2x.png","character-select/male1@2x.png","chat/send@2x.png","chat/smile@2x.png","chat/typing_bubble.webp","chat/typing_dot.webp","default_crown.webp","default_star.webp","galaxy2@2x.png","hb/10_.webp","hb/100408_.webp","hb/101716_.webp","hb/108008_.webp","hb/11_.webp","hb/110742_.webp","hb/111135_.webp","hb/111360_.webp","hb/111668_.webp","hb/111934_.webp","hb/112018_.webp","hb/112351_.webp","hb/112979_.webp","hb/113019_.webp","hb/113032_.webp","hb/113090_.webp","hb/113252_.webp","hb/113439_.webp","hb/113442_.webp","hb/113603_.webp","hb/113805_.webp","hb/114802_.webp","hb/115038_.webp","hb/115183_.webp","hb/115241_.webp","hb/115316_.webp","hb/116136_.webp","hb/116141_.webp","hb/116391_.webp","hb/116407_.webp","hb/116412_.webp","hb/117098_.webp","hb/117148_.webp","hb/117499_.webp","hb/117618_.webp","hb/117712_.webp","hb/118174_.webp","hb/118374_.webp","hb/118388_.webp","hb/1933_.webp","hb/206_.webp","hb/259_.webp","hb/2805_.webp","hb/3435_.webp","hb/3442_.webp","hb/3622_.webp","hb/423_.webp","hb/4347_.webp","hb/437_.webp","hb/4421_.webp","hb/45_.webp","hb/5008_.webp","hb/5021_.webp","hb/5058_.webp","hb/5301_.webp","hb/5510_.webp","hb/5564_.webp","hb/5626_.webp","hb/5727_.webp","hb/5813_.webp","hb/5904_.webp","hb/5949_.webp","hb/6024_.webp","hb/65_.webp","hb/66_.webp","hb/6668_.webp","hb/6833_.webp","hb/6839_.webp","hb/7_.webp","hb/701_.webp","hb/702_.webp","hb/7114_.webp","hb/7118_.webp","hb/72_.webp","hb/7237_.webp","hb/7322_.webp","hb/75_.webp","hb/7618_.webp","hb/7703_.webp","hb/7715_.webp","hb/7812_.webp","hb/7907_.webp","hb/7932_.webp","hb/8_.webp","hb/8010_.webp","hb/8021_.webp","hb/8704_.webp","hb/8903_.webp","hb/9202_.webp","hb/9302_.webp","hb/94_.webp","hb/9478_.webp","hb/9501_.webp","hb/9607_.webp","hb/9903_.webp","hb/9909_.webp","hb/b101_.webp","hb/b102_.webp","hb/b108_.webp","hb/b109_.webp","hb/b110_.webp","hb/b111_.webp","hb/b112_.webp","hb/b118_.webp","hb/b132_.webp","hb/b133_.webp","hb/b135_.webp","hb/b136_.webp","hb/b139_.webp","hb/b141_.webp","hb/b142_.webp","hb/b143_.webp","hb/b145_.webp","hb/b146_.webp","hb/b148_.webp","hb/b149_.webp","hb/b150_.webp","hb/b163_.webp","hb/b167_.webp","hb/b169_.webp","hb/b170_.webp","hb/b171_.webp","hb/b172_.webp","hb/b173_.webp","hb/b175_.webp","hb/b176_.webp","hb/b177_.webp","hb/b178_.webp","hb/b181_.webp","hb/b188_.webp","hb/b189_.webp","hb/b191_.webp","hb/b193_.webp","hb/b194_.webp","hb/b195_.webp","hb/b196_.webp","hb/b197_.webp","hb/b198_.webp","hb/b204_.webp","hb/b208_.webp","hb/b210_.webp","hb/b211_.webp","hb/b212_.webp","hb/b214_.webp","hb/b215_.webp","hb/b216_.webp","hb/b217_.webp","hb/b218_.webp","hb/b220_.webp","hb/b221_.webp","hb/b222_.webp","hb/b224_.webp","hb/b227_.webp","hb/b228_.webp","hb/b229_.webp","hb/b230_.webp","hb/b231_.webp","hb/b233_.webp","hb/b234_.webp","hb/b235_.webp","hb/b236_.webp","hb/b238_.webp","hb/b239_.webp","hb/b243_.webp","hb/b244_.webp","hb/b245_.webp","hb/b246_.webp","hb/b249_.webp","hb/b252_.webp","hb/b253_.webp","hb/b254_.webp","hb/b255_.webp","hb/b257_.webp","hb/b258_.webp","hb/b259_.webp","hb/b261_.webp","hb/b52_.webp","hb/b53_.webp","hb/b55_.webp","hb/b57_.webp","hb/b58_.webp","hb/b59_.webp","hb/b60_.webp","hb/b61_.webp","hb/b62_.webp","hb/default_body.webp","planet_stars.webp","rating/100.webp","rating/101.webp","rating/102.webp","rating/103.webp","rating/104.webp","rating/106.webp","rating/107.webp","rating/108.webp","rating/109.webp","rating/110.webp","rating/93.webp","rating/94.webp","rating/95.webp","rating/96.webp","rating/97.webp","rating/98.webp","rating/99.webp","rating/super1.webp","rating/super2.webp","rating/super3.webp","smiles/smile_00.webp","smiles/smile_01.webp","smiles/smile_02.webp","smiles/smile_03.webp","smiles/smile_04.webp","smiles/smile_05.webp","smiles/smile_06.webp","smiles/smile_07.webp","smiles/smile_08.webp","smiles/smile_09.webp","smiles/smile_10.webp","smiles/smile_100.webp","smiles/smile_101.webp","smiles/smile_102.webp","smiles/smile_103.webp","smiles/smile_104.webp","smiles/smile_105.webp","smiles/smile_106.webp","smiles/smile_107.webp","smiles/smile_108.webp","smiles/smile_109.webp","smiles/smile_11.webp","smiles/smile_110.webp","smiles/smile_111.webp","smiles/smile_112.webp","smiles/smile_113.webp","smiles/smile_114.webp","smiles/smile_115.webp","smiles/smile_116.webp","smiles/smile_117.webp","smiles/smile_118.webp","smiles/smile_119.webp","smiles/smile_12.webp","smiles/smile_120.webp","smiles/smile_121.webp","smiles/smile_122.webp","smiles/smile_123.webp","smiles/smile_124.webp","smiles/smile_125.webp","smiles/smile_126.webp","smiles/smile_127.webp","smiles/smile_128.webp","smiles/smile_129.webp","smiles/smile_13.webp","smiles/smile_130.webp","smiles/smile_131.webp","smiles/smile_132.webp","smiles/smile_14.webp","smiles/smile_15.webp","smiles/smile_16.webp","smiles/smile_17.webp","smiles/smile_18.webp","smiles/smile_19.webp","smiles/smile_20.webp","smiles/smile_21.webp","smiles/smile_22.webp","smiles/smile_23.webp","smiles/smile_24.webp","smiles/smile_25.webp","smiles/smile_26.webp","smiles/smile_27.webp","smiles/smile_28.webp","smiles/smile_29.webp","smiles/smile_30.webp","smiles/smile_31.webp","smiles/smile_32.webp","smiles/smile_33.webp","smiles/smile_34.webp","smiles/smile_35.webp","smiles/smile_36.webp","smiles/smile_37.webp","smiles/smile_38.webp","smiles/smile_39.webp","smiles/smile_40.webp","smiles/smile_41.webp","smiles/smile_42.webp","smiles/smile_43.webp","smiles/smile_44.webp","smiles/smile_45.webp","smiles/smile_46.webp","smiles/smile_47.webp","smiles/smile_48.webp","smiles/smile_49.webp","smiles/smile_50.webp","smiles/smile_51.webp","smiles/smile_52.webp","smiles/smile_53.webp","smiles/smile_54.webp","smiles/smile_55.webp","smiles/smile_56.webp","smiles/smile_57.webp","smiles/smile_58.webp","smiles/smile_59.webp","smiles/smile_60.webp","smiles/smile_61.webp","smiles/smile_62.webp","smiles/smile_63.webp","smiles/smile_64.webp","smiles/smile_65.webp","smiles/smile_66.webp","smiles/smile_67.webp","smiles/smile_68.webp","smiles/smile_69.webp","smiles/smile_70.webp","smiles/smile_71.webp","smiles/smile_72.webp","smiles/smile_73.webp","smiles/smile_74.webp","smiles/smile_75.webp","smiles/smile_76.webp","smiles/smile_77.webp","smiles/smile_78.webp","smiles/smile_79.webp","smiles/smile_80.webp","smiles/smile_81.webp","smiles/smile_82.webp","smiles/smile_83.webp","smiles/smile_84.webp","smiles/smile_85.webp","smiles/smile_86.webp","smiles/smile_87.webp","smiles/smile_88.webp","smiles/smile_89.webp","smiles/smile_90.webp","smiles/smile_91.webp","smiles/smile_92.webp","smiles/smile_93.webp","smiles/smile_94.webp","smiles/smile_95.webp","smiles/smile_96.webp","smiles/smile_97.webp","smiles/smile_98.webp","smiles/smile_99.webp"]);

  /*
   * i41 evidence-backed asset path registry:
   * - local APK inventory: 186 hb WebP paths and 5 aura WebP paths;
   * - when an image is not packaged locally, the inspected loader uses
   *   https://galaxy.mobstudio.ru/server_pics/ as the remote base.
   * The manifest stores resource paths only; visual category labels from the
   * contact sheet are not treated as server-side item taxonomy.
   */
  /*
   * Exact i41.b() destination rectangle for descriptors created by xw1.r().
   * i41 stores x as supplied and negates y in its constructor.
   * Flag precedence follows the inspected Android bit tests.
   */
  function calculateI41DestinationRect(bitmapWidth, bitmapHeight, x, y, flags, scale = 1) {
    const width = number(bitmapWidth);
    const height = number(bitmapHeight);
    const factor = number(scale);
    const mask = Number(flags);
    if (![width, height, factor, mask, number(x), number(y)].every(Number.isFinite)
      || width <= 0 || height <= 0 || factor <= 0 || !Number.isInteger(mask)) return null;

    let left = number(x);
    let top = -number(y);
    if ((mask & 1) !== 0) left -= width / 2;
    else if ((mask & 8) !== 0) left -= width;

    if ((mask & 2) !== 0) top -= height / 2;
    else if ((mask & 32) !== 0) top -= height;

    left *= factor;
    top *= factor;
    const scaledWidth = width * factor;
    const scaledHeight = height * factor;
    return {
      x: left,
      y: top,
      width: scaledWidth,
      height: scaledHeight,
      right: left + scaledWidth,
      bottom: top + scaledHeight
    };
  }

  class SpriteAssetRegistry {
    constructor({
      baseUrl = "/assets/galaxy/",
      remoteBaseUrl = "https://galaxy.mobstudio.ru/server_pics/"
    } = {}) {
      this.baseUrl = baseUrl.endsWith("/") ? baseUrl : baseUrl + "/";
      this.remoteBaseUrl = remoteBaseUrl.endsWith("/") ? remoteBaseUrl : remoteBaseUrl + "/";
      this.cache = new Map();
      this.knownPaths = new Set(GALAXY_ASSET_PATHS);
    }
    isKnownPath(path) {
      return this.knownPaths.has(path) || /^hb\/(?:b\d+|\d+)_\.webp$/.test(String(path ?? ""));
    }
    assetPath(assetId) {
      const id = String(assetId ?? "");
      const path = "hb/" + id + ".webp";
      return this.knownPaths.has(path) ? path : null;
    }
    assetUrl(assetId) {
      const path = this.assetPath(assetId);
      return path ? this.baseUrl + path : null;
    }
    urlForPath(path, remote = false) {
      if (!this.isKnownPath(path)) return null;
      if (remote) {
        // i41 relative hb resources and the app's original aura/rating resources
        // are served by separate, source-backed server proxy routes.
        const category = path.slice(0, path.indexOf("/"));
        if (!["hb", "aura", "rating"].includes(category)) return null;
        const file = path.slice(category.length + 1);
        const remoteFile = file.endsWith(".webp") ? file.slice(0, -5) + ".png" : file;
        return "/api/assets/galaxy/" + category + "/" + encodeURIComponent(remoteFile);
      }
      return this.baseUrl + path.split("/").map(encodeURIComponent).join("/");
    }
    smilePathForCode(code) {
      const value = Number(code);
      if (!Number.isInteger(value) || value === 0) return null;
      const path = "smiles/smile_" + String(value - 1000).padStart(2, "0") + ".webp";
      return this.knownPaths.has(path) ? path : null;
    }
    loadSmile(code) {
      const path = this.smilePathForCode(code);
      return path ? this.loadPath(path) : Promise.resolve(null);
    }
    load(assetId) {
      const path = this.assetPath(assetId);
      return path ? this.loadPath(path) : Promise.resolve(null);
    }
    loadAura(index) {
      const n = Number(index);
      if (!Number.isInteger(n) || n < 1 || n > 5) return Promise.resolve(null);
      return this.loadPath("aura/0_" + n + "_.webp");
    }
    loadPath(path) {
      if (!this.isKnownPath(path) || typeof Image === "undefined") return Promise.resolve(null);
      const existing = this.cache.get(path);
      if (existing) return existing.promise;
      const image = new Image();
      const entry = { image, promise: null, loaded: false, failed: false, source: null };
      entry.promise = new Promise(resolve => {
        const tryRemote = () => {
          const remoteUrl = this.urlForPath(path, true);
          if (!remoteUrl) { entry.failed = true; resolve(null); return; }
          image.onload = () => { entry.loaded = true; entry.source = "remote"; resolve(image); };
          image.onerror = () => { entry.failed = true; resolve(null); };
          image.src = remoteUrl;
        };
        image.onload = () => { entry.loaded = true; entry.source = "local"; resolve(image); };
        image.onerror = tryRemote;
        image.src = this.urlForPath(path, false);
      });
      this.cache.set(path, entry);
      return entry.promise;
    }
    drawGalaxyVisual(context, object, visual, phase = 0, now = Date.now()) {
      if (phase !== 0 || !visual) return false;
      const originX = number(object?.x);
      const originY = number(object?.y);
      const scale = finite(visual.scale) && number(visual.scale) > 0 ? number(visual.scale) : 1;
      let drawn = false;

      const drawItem = (item, offsetX = 0, offsetY = 0) => {
        const path = item?.assetPath;
        if (!path || !this.isKnownPath(path)) return;
        let entry = this.cache.get(path);
        if (!entry) {
          this.loadPath(path);
          return;
        }
        if (!entry.loaded || entry.failed) return;
        const destinationWidth = Number.isFinite(item.width) && item.width > 0 ? item.width : entry.image.naturalWidth;
        const destinationHeight = Number.isFinite(item.height) && item.height > 0 ? item.height : entry.image.naturalHeight;
        const rect = calculateI41DestinationRect(
          destinationWidth,
          destinationHeight,
          item.x,
          item.y,
          item.flags,
          scale
        );
        if (!rect) return;
        rect.x += offsetX * scale;
        rect.y += offsetY * scale;
        context.drawImage(
          entry.image,
          0, 0, entry.image.naturalWidth, entry.image.naturalHeight,
          rect.x, rect.y, rect.width, rect.height
        );
        drawn = true;
      };

      context.save();
      context.translate(originX, originY);

      if (visual.kind === "character") {
        for (const group of visual.groups || []) {
          if (group.visible === false || (group.kind !== "e6" && group.kind !== "j41")) continue;
          context.save();
          context.translate(number(group.offsetX) * scale, number(group.offsetY) * scale);
          if (group.kind === "e6") {
            for (const item of group.auxiliaryImages || []) drawItem(item);
            let frameIndex = Number.isInteger(group.frameIndex) ? group.frameIndex : 0;
            if (group.timeline && typeof group.timeline.advance === "function") {
              if (group.timeline.s === 0) group.timeline.start(now, group.gz1State);
              frameIndex = group.timeline.advance(now);
            }
            if (frameIndex >= 0 && group.images?.[frameIndex]) drawItem(group.images[frameIndex]);
          } else {
            for (const item of group.images || []) drawItem(item);
          }
          context.restore();
        }

        let characterTop = Infinity;
        let characterBottom = -Infinity;
        for (const group of visual.groups || []) {
          for (const item of [...(group.auxiliaryImages || []), ...(group.images || [])]) {
            const entry = item?.assetPath ? this.cache.get(item.assetPath) : null;
            if (!entry?.loaded || entry.failed) continue;
            const destinationWidth = Number.isFinite(item.width) && item.width > 0 ? item.width : entry.image.naturalWidth;
            const destinationHeight = Number.isFinite(item.height) && item.height > 0 ? item.height : entry.image.naturalHeight;
            const rect = calculateI41DestinationRect(destinationWidth, destinationHeight, item.x, item.y, item.flags, scale);
            if (!rect) continue;
            const offset = number(group.offsetY) * scale;
            characterTop = Math.min(characterTop, rect.y + offset);
            characterBottom = Math.max(characterBottom, rect.y + rect.height + offset);
          }
        }
        const characterHeight = Number.isFinite(characterTop) && Number.isFinite(characterBottom)
          ? Math.max(0, characterBottom - characterTop)
          : 0;
        for (const overlay of visual.overlays || []) {
          const offsetY = overlay.anchor === "above-character" && characterHeight > 0
            ? -characterHeight
            : 0;
          drawItem(overlay.image, 0, offsetY);
        }
      } else if (visual.kind === "component-group") {
        for (const item of visual.images || []) drawItem(item);
      } else if (visual.kind === "aura") {
        if (visual.image) drawItem(visual.image);
      } else if (visual.kind === "animation") {
        for (const item of visual.auxiliaryImages || []) drawItem(item);
        if (visual.timeline && typeof visual.timeline.advance === "function") {
          if (visual.timeline.s === 0) visual.timeline.start(now);
          const frameIndex = visual.timeline.advance(now);
          if (frameIndex >= 0 && visual.frames?.[frameIndex]) drawItem(visual.frames[frameIndex]);
        }
      }

      context.restore();
      return drawn;
    }
    matchesPhase(layer, phase) {
      return (layer?.phase === undefined ? 0 : Number(layer.phase)) === phase;
    }
    drawLayers(context, layers, object, phase) {
      if (!Array.isArray(layers)) return;
      for (const layer of layers) {
        if (!layer || !this.matchesPhase(layer, phase)) continue;
        const path = layer.assetPath || this.assetPath(layer.assetId);
        if (!path || !this.isKnownPath(path)) continue;
        const entry = this.cache.get(path);
        if (!entry) { this.loadPath(path); continue; }
        if (!entry.loaded || entry.failed) continue;
        const x = number(object.x) + (number(layer.x) || 0);
        const y = number(object.y) + (number(layer.y) || 0);
        const width = finite(layer.width) && number(layer.width) > 0 ? number(layer.width) : entry.image.naturalWidth;
        const height = finite(layer.height) && number(layer.height) > 0 ? number(layer.height) : entry.image.naturalHeight;
        context.save();
        context.globalAlpha = finite(layer.opacity) ? Math.max(0, Math.min(1, number(layer.opacity))) : 1;
        if (finite(layer.rotation) && number(layer.rotation) !== 0) {
          context.translate(x + width / 2, y + height / 2);
          context.rotate(number(layer.rotation));
          context.drawImage(entry.image, -width / 2, -height / 2, width, height);
        } else {
          context.drawImage(entry.image, x, y, width, height);
        }
        context.restore();
      }
    }
  }

  function auraPathForRating(rating) {
    if (!finite(rating)) return null;
    const value = number(rating);
    if (value < 0) return null;
    const effectiveValue = Math.abs(Math.max(value, -100));
    const thresholds = [100, 500, 1000, 5000, 10000];
    let selected = -1;
    for (let index = 0; index < thresholds.length; index += 1) {
      if (effectiveValue >= thresholds[index]) selected = index;
    }
    return selected < 0 ? null : "aura/0_" + (selected + 1) + "_.webp";
  }

  function galaxyInteger(value, fieldName) {
    if (typeof value !== "string" || !/^[+-]?\d+$/.test(value)) {
      throw new TypeError("Invalid Galaxy integer in " + fieldName);
    }
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < -2147483648 || parsed > 2147483647) throw new RangeError("Galaxy integer out of range in " + fieldName);
    return parsed;
  }

  function galaxyResourcePath(value, allowAuxiliary = false) {
    let path = String(value);
    if (!path.endsWith("_")) path += "_";
    const auxiliary = allowAuxiliary && path.startsWith("-");
    if (auxiliary) path = path.slice(1);
    const localPath = path.startsWith("file:///android_asset/")
      ? path.slice("file:///android_asset/".length) + ".webp"
      : path + ".webp";
    return {
      resourcePath: path,
      assetPath: GALAXY_ASSET_PATHS.includes(localPath) ? localPath : null,
      auxiliary
    };
  }

  /*
   * Port of the inspected e6 frame clock. e6.o is the duration array,
   * e6.p is the frame-order array, e6.m is the timing index, and e6.n is
   * the selected frame. Mode 1 stops when the frame index wraps to 0; mode 2 continues.
   */
  class GalaxyE6Timeline {
    constructor({ e6R, e6O, e6P }) {
      this.r = Number(e6R);
      this.o = Array.isArray(e6O) ? [...e6O] : null;
      this.p = Array.isArray(e6P) ? [...e6P] : null;
      this.m = 0;
      this.n = -1;
      this.q = 0;
      this.s = 0;
      this.started = false;
    }
    start(now = Date.now(), initialGz1State = null) {
      if (initialGz1State && Number(initialGz1State.k) === 2) {
        this.n = Number(initialGz1State.l);
        this.s = 2;
        this.started = true;
        return this.n;
      }
      this.s = 1;
      if (this.p === null && this.o !== null) {
        this.p = this.o.map((_, index) => index);
      }
      if (!this.p || !this.o || this.p.length === 0 || this.o.length === 0) {
        this.s = 2;
        this.n = -1;
        this.started = true;
        return this.n;
      }
      if (this.p.length !== this.o.length) {
        throw new RangeError("e6.o and e6.p lengths do not match");
      }
      this.m = 0;
      this.n = this.p[0];
      this.q = Number(now);
      this.started = true;
      return this.n;
    }
    advance(now = Date.now()) {
      if (this.s !== 1) return this.n;
      const timestamp = Number(now);
      if (!Number.isFinite(timestamp) || !this.p || !this.o || this.p.length === 0) {
        this.s = 2;
        this.n = -1;
        return this.n;
      }
      const duration = this.o[this.m];
      if (!Number.isFinite(duration)) throw new RangeError("Invalid e6.o duration");
      if (timestamp <= this.q + duration) return this.n;

      this.m = (this.m + 1) % this.p.length;
      if (this.m === 0 && this.r === 1) {
        this.n = -1;
        this.s = 2;
        return this.n;
      }
      this.n = this.p[this.m];
      if (this.o[this.m] <= 0) {
        this.s = 2;
        return this.n;
      }
      this.q = timestamp;
      return this.n;
    }
  }

  /*
   * Port of the descriptor branches in xw1.r(int, String).
   * Unknown resource paths remain opaque and are never fetched outside the
   * APK's inspected resource allow-list.
   */
  function parseGalaxyVisualDescriptor(rating, descriptor) {
    if (!finite(rating)) throw new TypeError("Galaxy rating must be numeric");
    const value = number(rating);
    const effectiveValue = Math.abs(Math.max(value, -100));
    if (value < 0 || effectiveValue < 100) return { kind: "none", rating: value, images: [] };

    const auraPath = auraPathForRating(value);
    const raw = typeof descriptor === "string" ? descriptor : "";
    if (!raw) {
      return {
        kind: "aura",
        rating: value,
        image: { assetPath: auraPath, x: 0, y: 0, flags: 33 }
      };
    }

    const parts = raw.split(";");
    const descriptorKind = galaxyInteger(parts[0], "descriptor kind");
    if (descriptorKind === 1) {
      const images = [];
      for (let index = 1; index < parts.length; index += 4) {
        if (index + 3 >= parts.length) throw new RangeError("Incomplete xw1 image descriptor");
        const resource = galaxyResourcePath(parts[index]);
        images.push({
          ...resource,
          x: galaxyInteger(parts[index + 1], "image x") * 2,
          y: galaxyInteger(parts[index + 2], "image y") * 2,
          flags: galaxyInteger(parts[index + 3], "image flags")
        });
      }
      return { kind: "component-group", rating: value, groupId: 0, images };
    }

    if (descriptorKind === 2) {
      if (parts.length < 5) throw new RangeError("Incomplete xw1 animation descriptor");
      const animationCode = galaxyInteger(parts[1], "animation code");
      const frameCount = galaxyInteger(parts[2], "animation frame count");
      if (frameCount < 0) throw new RangeError("Negative xw1 animation frame count");
      const arrayStart = 3 + frameCount * 4;
      const frameOrderIndex = arrayStart + 4;
      if (parts.length <= frameOrderIndex) throw new RangeError("Missing xw1 animation arrays");

      const frames = [];
      const auxiliaryImages = [];
      for (let frame = 0; frame < frameCount; frame += 1) {
        const index = 3 + frame * 4;
        const resource = galaxyResourcePath(parts[index], true);
        const item = {
          ...resource,
          x: galaxyInteger(parts[index + 1], "frame x") * 2,
          y: galaxyInteger(parts[index + 2], "frame y") * 2,
          flags: galaxyInteger(parts[index + 3], "frame flags")
        };
        if (resource.auxiliary) auxiliaryImages.push(item);
        else frames.push(item);
      }

      const parseIntegerArray = (rawValues, fieldName) => {
        return rawValues.split(",").map(value => galaxyInteger(value, fieldName));
      };
      const e6O = parseIntegerArray(parts[arrayStart], "e6.o durations");
      const e6P = parseIntegerArray(parts[frameOrderIndex], "e6.p frame order");
      return {
        kind: "animation",
        rating: value,
        groupId: 0,
        e6R: animationCode,
        frameCount,
        frames,
        auxiliaryImages,
        e6O,
        e6P,
        opaqueAnimationMetadata: parts.slice(arrayStart + 1, frameOrderIndex),
        durations: e6O,
        frameOrder: e6P,
        timeline: new GalaxyE6Timeline({ e6R: animationCode, e6O, e6P })
      };
    }

    return {
      kind: "aura",
      rating: value,
      image: { assetPath: auraPath, x: 0, y: 0, flags: 33 }
    };
  }

  /*
   * PlanetView-inspired renderer contract: ordered objects are drawn in
   * three passes. The exact original pass semantics are not reconstructed;
   * renderLayer is supplied by the game and can consume its own asset format.
   */

  function galaxyAssetPathForResource(resourcePath) {
    let path = String(resourcePath ?? "");
    if (path.startsWith("file:///android_asset/")) path = path.slice("file:///android_asset/".length);
    if (!path.endsWith(".webp")) path += ".webp";
    return GALAXY_ASSET_PATHS.includes(path) || /^hb\/(?:b\d+|\d+)_\.webp$/.test(path) ? path : null;
  }

  /*
   * Recreates the q41.f0 assembly order: xw1.r descriptor group first,
   * followed by the SparseArray.valueAt() order of yw1.e gz1 groups.
   */
  function buildGalaxyCharacterVisual(baseDescription, rating, visualDescriptor, scale = 1, characterState = {}) {
    const decoded = decodeYw1GraphicBlock(baseDescription);
    if (!decoded.complete) {
      throw new Error("Incomplete original yw1.g data: " + (decoded.tailError || decoded.assemblyError || "unresolved record assembly"));
    }
    const xw1Value = Number.isInteger(rating) ? rating : 0;
    const descriptor = parseGalaxyVisualDescriptor(xw1Value, typeof visualDescriptor === "string" ? visualDescriptor : "");
    const groups = [];
    const makeImages = values => (values || []).map(pl0 => ({
      resourcePath: pl0.path,
      assetPath: galaxyAssetPathForResource(pl0.path),
      x: pl0.a,
      y: pl0.b,
      flags: pl0.c
    }));

    if (descriptor.kind === "component-group") {
      groups.push({ kind: "j41", groupId: 0, offsetX: 0, offsetY: 0, images: descriptor.images, auxiliaryImages: [] });
    } else if (descriptor.kind === "aura") {
      groups.push({ kind: "j41", groupId: 0, offsetX: 0, offsetY: 0, images: [descriptor.image], auxiliaryImages: [] });
    } else if (descriptor.kind === "animation") {
      groups.push({
        kind: "e6", groupId: 0, offsetX: 0, offsetY: 0,
        images: descriptor.frames,
        auxiliaryImages: descriptor.auxiliaryImages,
        timeline: new GalaxyE6Timeline({ e6R: descriptor.e6R, e6O: descriptor.e6O, e6P: descriptor.e6P })
      });
    }

    const viewFlags = Number.isInteger(characterState.p) ? characterState.p : 0;
    let constructorName = decoded.header.constructorString;
    let constructorNameMarker = 0;
    if (constructorName.startsWith("+")) {
      constructorNameMarker = 2;
      constructorName = constructorName.slice(1);
    }
    if (constructorName.startsWith("@")) {
      constructorNameMarker = 1;
      constructorName = constructorName.slice(1);
    }
    const roleCode = Number.isInteger(characterState.j) ? characterState.j : constructorNameMarker;
    const roleResource = roleCode === 1
      ? (characterState.k == null ? "file:///android_asset/default_crown" : String(characterState.k))
      : roleCode === 2
        ? (characterState.k == null ? "file:///android_asset/default_star" : String(characterState.k))
        : null;
    const overlays = [];
    if (roleResource && (viewFlags & 16) !== 0 && (viewFlags & 32) === 0) {
      overlays.push({
        kind: "role",
        anchor: "above-character",
        image: { resourcePath: roleResource, assetPath: galaxyAssetPathForResource(roleResource), x: 0, y: 0, flags: 33 }
      });
    }
    const emotionCode = Number.isInteger(characterState.m) ? characterState.m : 0;
    if (emotionCode !== 0 && (viewFlags & 64) !== 0 && characterState.xw1X !== true) {
      const smileIndex = emotionCode - 1000;
      const smilePath = "smiles/smile_" + String(smileIndex).padStart(2, "0") + ".webp";
      if (GALAXY_ASSET_PATHS.includes(smilePath)) {
        overlays.push({
          kind: "emotion",
          image: {
            resourcePath: "file:///android_asset/smiles/smile_" + String(smileIndex).padStart(2, "0"),
            assetPath: smilePath,
            x: 20, y: 120, flags: 0, width: 24, height: 24
          }
        });
      }
    }

    for (const group of decoded.gz1Groups) {
      const kind = group.c === 1 ? "e6" : group.c === 2 ? "j41" : "unknown";
      groups.push({
        kind,
        groupId: group.e,
        c20A: group.e,
        c20B: group.f,
        gz1State: { k: group.k ?? 0, l: group.l ?? 0 },
        visible: group.d,
        offsetX: group.m,
        offsetY: group.n,
        images: makeImages(group.a),
        auxiliaryImages: makeImages(group.b),
        timeline: (Array.isArray(group.i) && Array.isArray(group.j)) || Number(group.k) === 2
          ? new GalaxyE6Timeline({ e6R: group.g, e6O: group.i, e6P: group.j })
          : null,
        frameIndex: 0
      });
    }

    return {
      kind: "character",
      characterId: decoded.header.characterId,
      constructorString: decoded.header.constructorString,
      name: constructorName,
      nameMarker: constructorNameMarker,
      xw1Value: Number(xw1Value),
      w: characterState.n === true,
      scale: finite(scale) && number(scale) > 0 ? number(scale) : 1,
      groups,
      overlays,
      viewFlags,
      decoded
    };
  }

  class PlanetRenderer {
    constructor(context, renderLayer) {
      this.context = context;
      this.renderLayer = typeof renderLayer === "function" ? renderLayer : () => {};
    }
    render(world, viewport) {
      const ctx = this.context;
      ctx.save();
      if (viewport) {
        ctx.translate(-number(viewport.x || 0), -number(viewport.y || 0));
        if (finite(viewport.scale) && number(viewport.scale) > 0) ctx.scale(number(viewport.scale), number(viewport.scale));
      }
      const objects = world.visibleObjects();
      for (const phase of [-1, 0, 1]) {
        for (const object of objects) {
          const layers = object.getActiveLayers();
          this.renderLayer(ctx, object, layers, phase, world.characterVisuals.get(object.id) || null);
        }
      }
      ctx.restore();
    }
  }

  return { AnimationTimeline, WorldObject, WorldDefinition, CharacterVisualState, ViewScriptStore, WorldState, GalaxyCommandAdapter, SpriteAssetRegistry, PlanetRenderer, GALAXY_ASSET_PATHS, auraPathForRating, parseGalaxyVisualDescriptor, GalaxyE6Timeline, calculateI41DestinationRect, decodeYw1GraphicRecord, decodeYw1GraphicBlock, decodeYw1SpecialState, galaxyAssetPathForResource, buildGalaxyCharacterVisual };
});
