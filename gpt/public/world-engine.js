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
    constructor({ id, typeId = null, x = 0, y = 0, status = null, definitionId = null, layers = [], states = {}, raw = null } = {}) {
      if (id === undefined || id === null) throw new TypeError("WorldObject requires id");
      this.id = String(id);
      this.typeId = typeId === null ? null : String(typeId);
      this.x = number(x);
      this.y = number(y);
      this.status = status;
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
    moveObject(id, x, y, jumpHeight = 0, jumpTime = 0) {
      const object = this.characters.get(String(id)) ||
        this.primaryObjects.get(String(id)) || this.auxiliaryObjects.get(String(id));
      if (!object || !finite(x) || !finite(y)) return false;
      object.x = number(x);
      object.y = number(y);
      object.motion = { jumpHeight: number(jumpHeight) || 0, jumpTime: number(jumpTime) || 0 };
      this.revision++;
      return true;
    }
    setObjectPosition(x, y, id) {
      return this.moveObject(id, x, y, 0, 0);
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
    apply(command, fields) {
      const f = Array.isArray(fields) ? fields : [];
      switch (command) {
        case "OBJ_ADD": {
          if (f.length !== 5 || !finite(f[0]) || !finite(f[1]) || !finite(f[3]) || !finite(f[4])) return { ok: false, reason: "invalid_fields" };
          const object = new WorldObject({
            id: f[0], typeId: f[1], definitionId: f[1],
            x: number(f[3]) * 2, y: -number(f[4]) * 2,
            raw: { extra: f[2] }
          });
          this.world.addObject(object);
          return { ok: true, object };
        }
        case "OBJ_DEL":
          return { ok: f.length === 1 && String(f[0]).trim() !== "" && this.world.removeObject(f[0]) };
        // OBJ_DEL_BY_TYPE and OBJ_STATUS_SET are represented in WorldState,
        // but their exact packet field layouts were not established in the
        // available research notes, so the wire adapter deliberately rejects them.
        case "OBJ_MOVE":
          return { ok: f.length === 5 && [1, 2, 3, 4].every(i => finite(f[i])) && this.world.moveObject(f[0], f[1], f[2], f[3], f[4]) };
        case "OBJ_POS_SET":
          return { ok: f.length === 3 && finite(f[0]) && finite(f[1]) && this.world.setObjectPosition(f[0], f[1], f[2]) };
        case "WEATHER":
          if (f.length !== 1 || !finite(f[0])) return { ok: false, reason: "invalid_fields" };
          this.world.setWeather(number(f[0]));
          return { ok: true };
        default:
          return { ok: false, reason: "unsupported_or_unverified_command" };
      }
    }
  }

  /*
   * Browser asset loader for the normalized layer DTO used by this project.
   * It does not interpret the original pl0 numeric fields; an importer must
   * decode those into local x/y/width/height values before rendering.
   */
  class SpriteAssetRegistry {
    constructor({ baseUrl = "/assets/galaxy/hb/" } = {}) {
      this.baseUrl = baseUrl.endsWith("/") ? baseUrl : baseUrl + "/";
      this.cache = new Map();
    }
    assetUrl(assetId) {
      const id = String(assetId ?? "");
      if (!/^[a-zA-Z0-9_]+$/.test(id)) return null;
      return this.baseUrl + encodeURIComponent(id) + ".webp";
    }
    load(assetId) {
      const url = this.assetUrl(assetId);
      if (!url || typeof Image === "undefined") return Promise.resolve(null);
      const key = String(assetId);
      const existing = this.cache.get(key);
      if (existing) return existing.promise;
      const image = new Image();
      const entry = { image, promise: null, loaded: false, failed: false };
      entry.promise = new Promise(resolve => {
        image.onload = () => { entry.loaded = true; resolve(image); };
        image.onerror = () => { entry.failed = true; resolve(null); };
      });
      this.cache.set(key, entry);
      image.src = url;
      return entry.promise;
    }
    matchesPhase(layer, phase) {
      return (layer?.phase === undefined ? 0 : Number(layer.phase)) === phase;
    }
    drawLayers(context, layers, object, phase) {
      if (!Array.isArray(layers)) return;
      for (const layer of layers) {
        if (!layer || !this.matchesPhase(layer, phase)) continue;
        const assetId = layer.assetId;
        const url = this.assetUrl(assetId);
        if (!url) continue;
        const entry = this.cache.get(String(assetId));
        if (!entry) { this.load(assetId); continue; }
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

  /*
   * PlanetView-inspired renderer contract: ordered objects are drawn in
   * three passes. The exact original pass semantics are not reconstructed;
   * renderLayer is supplied by the game and can consume its own asset format.
   */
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

  return { AnimationTimeline, WorldObject, WorldDefinition, CharacterVisualState, ViewScriptStore, WorldState, GalaxyCommandAdapter, SpriteAssetRegistry, PlanetRenderer };
});
