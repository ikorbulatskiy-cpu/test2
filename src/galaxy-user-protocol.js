/**
 * Parses the original Galaxy user records used by num353 and join.
 * Source: parseUserData() in the captured official browser bundle.
 * This module preserves the source's five-field user header and five-field view
 * records; it does not invent avatar layers that are absent from a server record.
 */

const int = (value) => Number.parseInt(value, 10);

export function parseUserData(input, joining = false) {
  const tokens = typeof input === "string" ? input.split(/\s+/) : [...input];
  const byId = {};

  for (let index = 0; index < tokens.length;) {
    const user = {
      id: int(tokens[index + 2]),
      nick: null,
      clan: null,
      crown: null,
      star: null,
      coord: null,
      rating: null,
      aura: null,
      avatars: {},
      statusId: 0,
      objectType: 0,
      mask: {
        aura: true,
        suit: true,
        crown: true,
        operator: true,
        award: true,
        emotion: true
      },
      additionalView: null,
      emotion: null,
      __paramsCount: 0
    };

    const status = String(tokens[index + 1] ?? "");
    if (joining) {
      user.nick = status.startsWith("+") || status.startsWith("@") ? status.slice(1) : status;
    } else {
      user.isOwner = false;
      user.isOperator = false;
      if (status.startsWith("+")) {
        user.isOperator = true;
        user.nick = status.slice(1);
      } else if (status.startsWith("@")) {
        user.isOwner = true;
        user.nick = status.slice(1);
      } else {
        user.nick = status;
      }
    }

    user.clan = tokens[index] === "-" ? null : tokens[index];
    const viewCount = Math.abs(int(tokens[index + 3]));
    const views = tokens.slice(index + 4, index + 4 + 5 * viewCount);
    user.views = { byId: {} };
    let defaultView = null;

    for (let offset = 0; offset < views.length; offset += 5) {
      let marker = String(views[offset] ?? "");
      if (marker.startsWith("+")) {
        marker = marker.slice(1);
        user.views.byId[-1] = {
          id: -1,
          images: [{
            url: views[offset],
            dx: int(views[offset + 1]),
            dy: -int(views[offset + 2]),
            anchor: int(views[offset + 3]),
            image: null,
            ready: false
          }],
          sortOrder: 1
        };
      } else if (marker === "@") {
        user.crown = { dy: -int(views[offset + 1]) };
        user.star = { dy: -int(views[offset + 3]) };
      } else {
        if (!defaultView) defaultView = { id: 1, images: [], sortOrder: 0 };
        defaultView.images.unshift({
          url: views[offset],
          dx: int(views[offset + 1]),
          dy: -int(views[offset + 2]),
          anchor: int(views[offset + 3])
        });
      }
    }

    if (defaultView) user.views.byId[defaultView.id] = defaultView;
    user.coordX = 2 * int(tokens[index + 4 + 5 * viewCount]);
    user.coordY = 0;
    user.award = false;
    user.__paramsCount += 5 + 5 * viewCount;
    byId[user.id] = user;
    index += 5 + 5 * viewCount;
  }

  return { byId };
}
