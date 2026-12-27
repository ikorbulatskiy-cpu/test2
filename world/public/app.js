const $ = (id) => document.getElementById(id);
const status = $("status");
const createForm = $("create-form");
const loginForm = $("login-form");
const result = $("result");
const profile = $("profile");
let recoveryCode = "";

function setBusy(form, busy, label) {
  const button = form.querySelector("button");
  button.disabled = busy;
  if (busy) {
    button.dataset.originalLabel = button.textContent;
    button.textContent = label;
  } else {
    button.textContent = button.dataset.originalLabel || button.textContent;
  }
}

async function request(path, body) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const messages = {
      INVALID_NICKNAME: "Никнейм: от 2 до 24 символов. Разрешены буквы, цифры, пробел, дефис и подчёркивание.",
      NICKNAME_TAKEN: "Этот никнейм уже занят.",
      INVALID_RECOVERY_CODE: "Код восстановления не найден. Проверьте его и попробуйте ещё раз.",
      ACCOUNT_CREATION_UNAVAILABLE: "Сервер или база данных временно недоступны.",
      LOGIN_UNAVAILABLE: "Не удалось выполнить вход. Попробуйте позже."
    };
    throw new Error(messages[data.error] || "Не удалось выполнить запрос. Попробуйте позже.");
  }
  return data;
}

function showProfile(account) {
  $("profile-name").textContent = account?.nickname ? "Никнейм: " + account.nickname : "Вы вошли в персонажа.";
  profile.hidden = false;
  createForm.closest("section").hidden = true;
  loginForm.closest("section").hidden = true;
}

createForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  status.textContent = "";
  result.hidden = true;
  setBusy(createForm, true, "Создаём...");
  try {
    const data = await request("/api/accounts", { nickname: $("nickname").value });
    recoveryCode = data.recoveryCode;
    if (data.token) localStorage.setItem("worldSession", data.token);
    $("result-title").textContent = "Персонаж создан";
    $("result-message").textContent = "Сохраните код восстановления. Он понадобится для входа с другого устройства.";
    $("recovery-output").textContent = recoveryCode;
    $("recovery-output").hidden = false;
    $("copy-code").hidden = false;
    result.hidden = false;
    showProfile(data.account);
  } catch (error) {
    status.textContent = error.message;
  } finally {
    setBusy(createForm, false);
  }
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  status.textContent = "";
  setBusy(loginForm, true, "Входим...");
  try {
    const data = await request("/api/sessions", { recoveryCode: $("recovery-code").value });
    localStorage.setItem("worldSession", data.token);
    showProfile(data.account);
  } catch (error) {
    status.textContent = error.message;
  } finally {
    setBusy(loginForm, false);
  }
});

$("copy-code").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(recoveryCode);
    $("copy-code").textContent = "Скопировано";
  } catch {
    status.textContent = "Не удалось скопировать. Выделите код и скопируйте вручную.";
  }
});
