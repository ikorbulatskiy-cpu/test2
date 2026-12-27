/**
 * CRLF-delimited wire framing used by the captured Galaxy browser socket.
 * Source: onMessage(), onCommand() and sendMessage() in the official bundle.
 * Values are returned raw; the original client's private text decoder is not
 * guessed or replaced here.
 */

export function parseGalaxyFrame(input) {
  const line = String(input).replace(/\r?\n$/, "");
  let rest = line;
  let prefix = "";

  if (rest.startsWith(":")) {
    const separator = rest.indexOf(" ");
    if (separator < 0) {
      return { prefix: rest.slice(1), command: "", params: [], trailing: "" };
    }
    prefix = rest.slice(1, separator);
    rest = rest.slice(separator + 1);
  }

  let trailing = "";
  let commandPart = rest;
  for (let index = rest.indexOf(":", 1); index !== -1; index = rest.indexOf(":", index + 1)) {
    if (rest[index - 1] === " ") {
      trailing = rest.slice(index + 1);
      commandPart = rest.slice(0, index);
      break;
    }
  }

  const parts = commandPart.trim().split(/\s+/).filter(Boolean);
  return {
    prefix,
    command: parts[0] || "",
    params: parts.slice(1),
    trailing
  };
}

export function serializeGalaxyFrame({ prefix = "", command, params = [], trailing }) {
  const head = [command, ...params].filter((value) => value !== undefined && value !== null)
    .join(" ");
  const withPrefix = prefix ? `:${prefix} ${head}` : head;
  const line = trailing === undefined || trailing === null
    ? withPrefix
    : `${withPrefix} :${trailing}`;
  return `${line}\r\n`;
}
