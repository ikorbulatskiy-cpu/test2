const byId = (id) => document.getElementById(id);
const emptyState = byId("empty-state");
const charactersState = byId("characters-state");
const recoveryForm = byId("recovery-form");
const recoveryCode = byId("recovery-code");
const recoveryMessage = byId("recovery-message");
const registrationPanel = byId("registration-panel");
const loginContent = document.querySelector(".login-content");
const loginActions = byId("login-actions");
const registrationForm = byId("registration-form");
const registrationMessage = byId("registration-message");
const registrationResult = byId("registration-result");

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
  byId("recovery-help").hidden = true;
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
    const avatar = document.createElement("img");
    avatar.src = "./assets/default_userpic.png";
    avatar.alt = "";
    picture.append(avatar);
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
  loginContent.hidden = true;
  loginActions.hidden = true;
  byId("app").querySelector(".bottom-sheet-header").hidden = true;
  registrationPanel.hidden = false;
  byId("nickname").focus();
});
byId("open-recovery").addEventListener("click", openRecovery);
byId("forgot-code").addEventListener("click", () => {
  byId("recovery-help").hidden = !byId("recovery-help").hidden;
});

byId("registration-back").addEventListener("click", () => {
  registrationPanel.hidden = true;
  loginContent.hidden = false;
  loginActions.hidden = false;
  byId("app").querySelector(".bottom-sheet-header").hidden = false;
  registrationMessage.textContent = "";
  registrationResult.hidden = true;
  registrationForm.reset();
});

registrationForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  registrationMessage.textContent = "";
  const nickname = byId("nickname").value.trim();
  const gender = registrationForm.querySelector('input[name="gender"]:checked')?.value;
  if (!nickname || nickname.length > 24 || !gender) {
    registrationMessage.textContent = "Проверь никнейм и выбранный пол.";
    return;
  }
  const submit = registrationForm.querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    const data = await api("/characters/register", {
      method: "POST",
      body: JSON.stringify({ nickname, gender })
    });
    byId("new-recovery-code").textContent = data.recovery_code;
    registrationResult.hidden = false;
    registrationMessage.textContent = "";
    for (const field of registrationForm.querySelectorAll("input")) field.disabled = true;
    submit.hidden = true;
    byId("registration-back").hidden = true;
  } catch (error) {
    const messages = {
      invalid_nickname: "Никнейм должен содержать от 1 до 24 символов.",
      invalid_gender: "Выбери пол персонажа.",
      database_unavailable: "База данных сейчас недоступна.",
      internal_server_error: "Не удалось создать персонажа. Попробуй позже."
    };
    registrationMessage.textContent = messages[error.message] || "Не удалось создать персонажа. Попробуй позже.";
  } finally {
    submit.disabled = false;
  }
});

byId("registration-done").addEventListener("click", async () => {
  registrationPanel.hidden = true;
  loginContent.hidden = false;
  loginActions.hidden = false;
  byId("app").querySelector(".bottom-sheet-header").hidden = false;
  await loadCurrentCharacters();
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
    const messages = {
      invalid_recovery_code_format: "Код должен содержать от 8 до 10 букв или цифр.",
      invalid_recovery_code: "Персонаж с таким кодом не найден.",
      database_unavailable: "База данных сейчас недоступна."
    };
    recoveryMessage.textContent = messages[error.message] || "Не удалось выполнить вход. Попробуй позже.";
  } finally {
    submit.disabled = false;
  }
});

loadCurrentCharacters();
