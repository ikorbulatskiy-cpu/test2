export function normalizeNickname(value) {
  if (typeof value !== "string") return null;
  const nickname = value.trim().normalize("NFKC");
  if (nickname.length < 2 || nickname.length > 24) return null;
  if (!/^[\p{L}\p{N}_ -]+$/u.test(nickname)) return null;
  return nickname;
}

export function normalizeChatMessage(value) {
  if (typeof value !== "string") return null;
  const body = value.trim();
  if (!body || body.length > 500) return null;
  return body;
}

export function normalizePosition(value, bounds) {
  if (!value || !Number.isFinite(value.x) || !Number.isFinite(value.y)) return null;
  if (!bounds || !Number.isFinite(bounds.width) || !Number.isFinite(bounds.height)) return null;
  return {
    x: Math.max(0, Math.min(bounds.width, Math.round(value.x))),
    y: Math.max(0, Math.min(bounds.height, Math.round(value.y)))
  };
}
