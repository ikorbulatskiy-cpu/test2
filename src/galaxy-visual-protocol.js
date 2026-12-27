/**
 * Decoders for visual and room metadata in the captured Galaxy browser protocol.
 * Source: public/web/app.53a039abe21773fe7f99.js
 * Handlers: num860, user_view_set, num900 and num863.
 */

const int = (value) => Number.parseInt(value, 10);

export function decodeRatingAura(params) {
  const byId = {};

  for (let index = 0; index < params.length; index += 3) {
    const id = int(params[index]);
    const rating = int(params[index + 1]);
    const values = String(params[index + 2]).split(";");
    const type = int(values[0]);
    const aura = { type };

    const data = values.slice(1);
    if (type === 1) {
      aura.images = [];
      for (let offset = 0; offset < data.length; offset += 4) {
        aura.images.push({
          url: data[offset],
          dx: int(data[offset + 1]),
          dy: int(data[offset + 2]),
          anchor: int(data[offset + 3])
        });
      }
    } else if (type === 2) {
      const animationType = int(data[0]);
      const frameCount = int(data[1]);
      const frames = data.slice(2, 2 + 4 * frameCount);
      const times = data[2 + 4 * frameCount].split(",").map(int);
      const sequences = data[3 + 4 * frameCount].split(",").map(int);

      aura.images = [];
      aura.animation = {
        type: animationType,
        images: [],
        sequences,
        times,
        allowed: true
      };

      for (let offset = 0; offset < frames.length; offset += 4) {
        let url = frames[offset];
        const isStatic = url.startsWith("-");
        if (isStatic) url = url.slice(1);
        const frame = {
          url,
          dx: int(frames[offset + 1]),
          dy: int(frames[offset + 2]),
          anchor: int(frames[offset + 3])
        };

        if (isStatic) {
          aura.images.push(frame);
          aura.animation.images.push(null);
        } else {
          aura.animation.images.push(frame);
        }
      }
    }

    byId[id] = { id, rating, aura };
  }

  return { byId };
}

export function decodeUserViewSet(params) {
  const flags = int(params[3]);
  return {
    objectType: int(params[0]),
    id: int(params[1]),
    statusId: int(params[2]),
    mask: {
      aura: Boolean(8 & ~flags),
      suit: Boolean(4 & ~flags),
      crown: Boolean(16 & ~flags),
      operator: Boolean(32 & ~flags),
      award: Boolean(128 & ~flags),
      emotion: Boolean(64 & ~flags)
    },
    additionalViewId: int(params[4])
  };
}

export function decodePlanetInfo(params) {
  const info = {
    name: params[0],
    capacity: int(params[1]),
    opened: int(params[2]) === 0
  };
  const mode = params[3] ? int(params[3]) : null;
  if (mode === 2) info.flyDelay = 0;
  return info;
}

export function decodeUserEmotion(params, prefix, trailing) {
  return {
    id: int(params[0]),
    auto: prefix === "auto",
    emotionId: int(params[1]),
    emotionText: trailing ? trailing.replace("<", "< ") : trailing
  };
}
