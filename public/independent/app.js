const $ = (id) => document.getElementById(id);
async function api(path, options = {}) {
  const response = await fetch("/api/v1" + path, { credentials: "same-origin", ...options,
    headers: { "content-type": "application/json", ...(options.headers || {}) } });
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || "request_failed");
  return data;
}
const dialog = $("recovery-dialog"), form = $("recovery-form"), code = $("recovery-code"), message = $("recovery-message");
$("open-recovery").addEventListener("click", () => { message.textContent = ""; code.value = ""; dialog.hidden = false; code.focus(); });
$("close-recovery").addEventListener("click", () => { dialog.hidden = true; });
dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.hidden = true; });
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const recoveryCode = code.value.trim().toUpperCase();
  if (!/^[A-Z0-9]{10,11}$/.test(recoveryCode)) { message.textContent = "Введите код из 10 или 11 символов."; return; }
  const submit = form.querySelector('button[type="submit"]'); submit.disabled = true; message.textContent = "Выполняется вход…";
  try {
    const result = await api("/sessions/recovery", { method: "POST", body: JSON.stringify({ recovery_code: recoveryCode }) });
    localStorage.setItem("galaxyCharacterId", String(result.character_id));
    sessionStorage.setItem("galaxyRecoveryCode", recoveryCode);
    await api("/rooms/main/join", { method: "POST", body: JSON.stringify({ character_id: result.character_id }) });
    location.href = "./room.html";
  } catch (error) {
    message.textContent = error.message === "invalid_recovery_code" ? "Код восстановления не найден." : "Не удалось выполнить вход. Попробуйте ещё раз.";
  } finally { submit.disabled = false; }
});
(async () => {
  try {
    const data = await api("/characters"), list = document.querySelector(".saved-characters");
    if (!list) return;
    list.replaceChildren();
    for (const character of data.characters || []) {
      const card = document.createElement("article"), label = document.createElement("span");
      card.className = "character"; label.className = "nickname"; label.textContent = character.first_name; card.append(label);
      card.addEventListener("click", async () => {
        try {
          localStorage.setItem("galaxyCharacterId", String(character.id));
          await api("/rooms/main/join", { method: "POST", body: JSON.stringify({ character_id: character.id }) });
          location.href = "./room.html";
        } catch { message.textContent = "Не удалось войти в комнату."; dialog.hidden = false; }
      });
      list.append(card);
    }
  } catch { /* Visitor without a session. */ }
})();
