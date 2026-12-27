const byId = (id) => document.getElementById(id);
const emptyState = byId("empty-state");
const charactersState = byId("characters-state");
const recoveryForm = byId("recovery-form");
const recoveryCode = byId("recovery-code");
const recoveryMessage = byId("recovery-message");

const REGISTER_URL = "https://galaxy.mobstudio.ru/services/?a=user_reg";
const HELP_URL = "https://galaxy.mobstudio.ru/services/?a=mainmenu_help";

async function api(path, options = {}) {
  const response = await fetch("/api/v1" + path, {
    credentials: "same-origin",
    headers: { "content-type": "application/json", ...(options.headers || {}) },
    ...options
  });
  const body = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error || "request_failed");
  return body;
}

function openRecovery() {
  recoveryMessage.textContent = "";
  recoveryCode.value = "";
  recoveryForm.hidden = false;
  recoveryCode.focus();
}

function showCharacters(characters) {
  const list = byId("character-list");
  list.replaceChildren();
  for (const character of characters) {
    const row = document.createElement("div");
    row.className = "character-item";
    const picture = document.createElement("span");
    picture.className = "character-picture-slot";
    picture.setAttribute("aria-hidden", "true");
    const name = document.createElement("span");
    name.className = "character-name";
    name.textContent = [character.first_name, character.last_name].filter(Boolean).join(" ");
    row.append(picture, name);
    list.append(row);
  }
  emptyState.hidden = characters.length > 0;
  charactersState.hidden = characters.length === 0;
}

async function loadCurrentCharacters() {
  try {
    await api("/account", { method: "GET", headers: {} });
    const data = await api("/characters", { method: "GET", headers: {} });
    showCharacters(data.characters || []);
  } catch {
    // No active local account session.
  }
}

byId("create-character").addEventListener("click", () => {
  window.location.assign(REGISTER_URL);
});
byId("open-recovery").addEventListener("click", openRecovery);
byId("forgot-code").addEventListener("click", () => {
  window.location.assign(HELP_URL);
});

recoveryForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  recoveryMessage.textContent = "";
  const code = recoveryCode.value.trim();
  if (code.length < 8) {
    recoveryMessage.textContent = "Код восстановления содержит 10 символов";
    return;
  }

  const submit = recoveryForm.querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    await api("/sessions/recovery", {
      method: "POST",
      body: JSON.stringify({ recovery_code: code })
    });
    recoveryForm.hidden = true;
    const data = await api("/characters", { method: "GET", headers: {} });
    showCharacters(data.characters || []);
  } catch (error) {
    if (error.message === "invalid_recovery_code_format") {
      recoveryMessage.textContent = "Код восстановления содержит 10 символов";
    } else {
      recoveryMessage.textContent = "";
    }
  } finally {
    submit.disabled = false;
  }
});

loadCurrentCharacters();
