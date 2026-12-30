const $ = (id) => document.getElementById(id);
async function api(path, options = {}) {
  const response = await fetch("/api/v1" + path, { credentials: "same-origin", ...options,
    headers: { "content-type": "application/json", ...(options.headers || {}) } });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || "request_failed");
  return data;
}
let gender = "male", presetIndex = 0;
const genders = [...document.querySelectorAll(".gender")];
const presetImages = [...document.querySelectorAll(".avatar-carousel img")].map((image) => image.src);
function selectGender(value) {
  gender = value;
  for (const item of genders) {
    const active = item.dataset.gender === value;
    item.querySelector(".radio").classList.toggle("selected", active);
    item.style.color = active ? "#59b65d" : "#bcbcbc";
  }
}
genders.forEach((item) => {
  item.addEventListener("click", () => selectGender(item.dataset.gender));
  item.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); selectGender(item.dataset.gender); }
  });
});
function selectPreset(next) {
  presetIndex = (next + presetImages.length) % presetImages.length;
  document.querySelector(".selected-avatar").src = presetImages[presetIndex];
}
const arrows = document.querySelectorAll(".carousel-arrows .arrow");
arrows[0].addEventListener("click", () => selectPreset(presetIndex - 1));
arrows[1].addEventListener("click", () => selectPreset(presetIndex + 1));
$("next-step").addEventListener("click", () => {
  document.querySelectorAll(".step-heading,.progress,.creator h1,.description,.gender-row,.avatar-carousel,.carousel-arrows,.my-characters,#next-step")
    .forEach((node) => { node.hidden = true; });
  $("nickname-step").hidden = false;
  $("nickname").focus();
});
$("create-submit").addEventListener("click", async () => {
  const nickname = $("nickname").value.trim(), error = $("create-error"), button = $("create-submit");
  error.textContent = "";
  if (!nickname || nickname.length > 24) { error.textContent = "Введите имя от 1 до 24 символов."; return; }
  button.disabled = true;
  try {
    const result = await api("/characters/quick-create", {
      method: "POST",
      body: JSON.stringify({ nickname, gender, preset_index: presetIndex })
    });
    localStorage.setItem("galaxyCharacterId", String(result.character.id));
    sessionStorage.setItem("galaxyRecoveryCode", result.recovery_code);
    await api("/rooms/main/join", {
      method: "POST",
      body: JSON.stringify({ character_id: result.character.id })
    });
    location.href = "./room.html";
  } catch (e) {
    error.textContent = e.message === "database_unavailable"
      ? "Сервер базы данных пока не подключён."
      : "Не удалось создать персонажа. Попробуйте ещё раз.";
  } finally { button.disabled = false; }
});
selectGender("male");
