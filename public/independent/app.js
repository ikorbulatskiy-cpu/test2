const byId = (id) => document.getElementById(id);
const registrationForm = byId("registration-form");
const registrationMessage = byId("registration-message");
const recoveryOverlay = byId("recovery-overlay");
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

function renderCharacters(target, characters) {
  target.replaceChildren();
  for (const character of characters) {
    const row = document.createElement("div");
    row.className = "character-item";
    row.textContent = [character.first_name, character.last_name].filter(Boolean).join(" ") || "Персонаж";
    target.append(row);
  }
}

function showCharacters(characters) {
  byId("registration-step").hidden = true;
  byId("characters-state").hidden = false;
  renderCharacters(byId("signed-in-character-list"), characters);
}

function showRecovery() {
  recoveryMessage.textContent = "";
  recoveryCode.value = "";
  recoveryOverlay.hidden = false;
  recoveryCode.focus();
}

async function loadCurrentCharacters() {
  try {
    await api("/account", { method: "GET", headers: {} });
    const data = await api("/characters", { method: "GET", headers: {} });
    if (data.characters?.length) showCharacters(data.characters);
  } catch {
    // No active session: keep the registration screen visible.
  }
}

registrationForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  registrationMessage.textContent = "";
  const nickname = byId("nickname").value.trim();
  const consent = byId("consent").checked;
  if (!consent) {
    registrationMessage.textContent = "Подтвердите согласие с правилами использования.";
    return;
  }
  if (nickname.length > 24) {
    registrationMessage.textContent = "Ник должен содержать не более 24 символов.";
    return;
  }
  const button = byId("register-button");
  button.disabled = true;
  try {
    const result = await api("/characters/register", {
      method: "POST",
      body: JSON.stringify({ nickname })
    });
    byId("new-recovery-code").textContent = result.recovery_code;
    byId("recovery-result").hidden = false;
  } catch (error) {
    registrationMessage.textContent = error.message === "database_unavailable"
      ? "Сервис регистрации временно недоступен."
      : "Не удалось создать персонажа. Попробуйте позже.";
  } finally {
    button.disabled = false;
  }
});

byId("close-code").addEventListener("click", async () => {
  byId("recovery-result").hidden = true;
  try {
    const data = await api("/characters", { method: "GET", headers: {} });
    showCharacters(data.characters || []);
  } catch {
    registrationMessage.textContent = "Персонаж создан, но список пока не загрузился.";
  }
});

byId("add-character").addEventListener("click", showRecovery);
byId("close-recovery").addEventListener("click", () => { recoveryOverlay.hidden = true; });
byId("forgot-code").addEventListener("click", () => {
  recoveryMessage.textContent = "Восстановление кода через сторонние данные не предусмотрено.";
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
    recoveryOverlay.hidden = true;
    const data = await api("/characters", { method: "GET", headers: {} });
    showCharacters(data.characters || []);
  } catch {
    recoveryMessage.textContent = "Код восстановления не найден или вход временно недоступен.";
  } finally {
    submit.disabled = false;
  }
});

loadCurrentCharacters();
