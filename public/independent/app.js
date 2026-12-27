const byId = (id) => document.getElementById(id);
const emptyState = byId("empty-state");
const charactersState = byId("characters-state");
const recoveryOverlay = byId("recovery-overlay");
const registrationNotice = byId("registration-notice");
const recoveryForm = byId("recovery-form");
const recoveryCode = byId("recovery-code");
const recoveryMessage = byId("recovery-message");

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

function showRecovery() {
  recoveryMessage.textContent = "";
  recoveryCode.value = "";
  recoveryOverlay.hidden = false;
  recoveryCode.focus();
}
function hideRecovery() { recoveryOverlay.hidden = true; }

function showCharacters(characters) {
  emptyState.hidden = true;
  charactersState.hidden = false;
  const list = byId("character-list");
  list.replaceChildren();
  for (const character of characters) {
    const item = document.createElement("div");
    item.className = "character-item";
    item.textContent = [character.first_name, character.last_name].filter(Boolean).join(" ");
    list.append(item);
  }
}

async function loadCurrentCharacters() {
  try {
    await api("/account", { method: "GET", headers: {} });
    const data = await api("/characters", { method: "GET", headers: {} });
    if (data.characters?.length) showCharacters(data.characters);
  } catch {
    // The start screen is the expected state for a visitor without a session.
  }
}

byId("open-recovery").addEventListener("click", showRecovery);
byId("close-recovery").addEventListener("click", hideRecovery);
byId("create-character").addEventListener("click", () => { registrationNotice.hidden = false; });
byId("add-character").addEventListener("click", () => { registrationNotice.hidden = false; });
byId("close-notice").addEventListener("click", () => { registrationNotice.hidden = true; });
byId("forgot-code").addEventListener("click", () => {
  recoveryMessage.textContent = "Самостоятельная процедура восстановления кода пока не подтверждена исходными материалами.";
});

recoveryForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  recoveryMessage.textContent = "";
  const code = recoveryCode.value.trim().toUpperCase();
  if (!/^[A-Z0-9]{10}$/.test(code)) {
    recoveryMessage.textContent = "Введите код из 10 символов.";
    return;
  }
  const submit = recoveryForm.querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    await api("/sessions/recovery", {
      method: "POST",
      body: JSON.stringify({ recovery_code: code })
    });
    hideRecovery();
    const data = await api("/characters", { method: "GET", headers: {} });
    showCharacters(data.characters || []);
  } catch (error) {
    recoveryMessage.textContent = error.message === "invalid_recovery_code"
      ? "Код восстановления не найден."
      : "Не удалось выполнить вход. Проверьте соединение.";
  } finally {
    submit.disabled = false;
  }
});

loadCurrentCharacters();
