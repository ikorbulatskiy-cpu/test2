const API_BASE = "https://galaxy-web-production-c1446ff2.up.railway.app";
const $ = (selector) => document.querySelector(selector);
const screens = ["home","create","nickname","recovery","forgot","created","character"];
let selectedGender = "male";
let selectedLook = 1;
let createdCode = "";
let activeCharacter = null;

function show(name) {
  for (const id of screens) document.getElementById(id).hidden = id !== name;
  window.scrollTo(0,0);
}
async function api(path, body) {
  const response = await fetch(API_BASE + path, {
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify(body)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Не удалось выполнить запрос.");
  return result;
}

$("#create-open").addEventListener("click", () => show("create"));
$("#recovery-open").addEventListener("click", () => show("recovery"));
$("#forgot-open").addEventListener("click", () => show("forgot"));
document.querySelectorAll("[data-back]").forEach(button => button.addEventListener("click", () => show(button.dataset.back)));

document.querySelectorAll("[data-gender]").forEach(button => button.addEventListener("click", () => {
  selectedGender = button.dataset.gender;
  document.querySelectorAll("[data-gender]").forEach(item => item.classList.toggle("selected", item === button));
}));
document.querySelectorAll("[data-look]").forEach(button => button.addEventListener("click", () => {
  selectedLook = Number(button.dataset.look);
  document.querySelectorAll("[data-look]").forEach(item => item.classList.toggle("selected", item === button));
}));
$("#creator-next").addEventListener("click", () => show("nickname"));

$("#create-form").addEventListener("submit", async event => {
  event.preventDefault();
  const message = $("#create-message");
  message.textContent = "Создание персонажа…";
  try {
    const result = await api("/api/characters", {
      nickname:$("#nickname-input").value.trim(),
      gender:selectedGender,
      look:selectedLook
    });
    activeCharacter = result.character;
    createdCode = result.recoveryCode;
    $("#new-code").textContent = createdCode;
    show("created");
  } catch (error) {
    message.textContent = error.message;
  }
});

$("#recovery-form").addEventListener("submit", async event => {
  event.preventDefault();
  const message = $("#recovery-message");
  const recoveryCode = $("#recovery-code").value.trim().toUpperCase();
  if (!/^[A-Z0-9]{10}$/.test(recoveryCode)) {
    message.textContent = "Код восстановления должен содержать 10 букв или цифр.";
    return;
  }
  message.textContent = "Проверка кода…";
  try {
    const result = await api("/api/login", {recoveryCode});
    activeCharacter = result.character;
    sessionStorage.setItem("galaxy-session", result.sessionToken);
    openCharacter();
  } catch (error) {
    message.textContent = error.message;
  }
});

function openCharacter() {
  $("#character-name").textContent = activeCharacter?.nickname || "Персонаж";
  show("character");
}
$("#copy-code").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(createdCode);
    $("#copy-code").textContent = "Скопировано";
  } catch {
    $("#new-code").focus?.();
    $("#copy-code").textContent = "Выделите и скопируйте код";
  }
});
$("#finish-create").addEventListener("click", () => {
  sessionStorage.setItem("galaxy-character", JSON.stringify(activeCharacter));
  sessionStorage.setItem("galaxy-session-code", createdCode);
  openCharacter();
});
$("#logout").addEventListener("click", () => {
  activeCharacter = null;
  sessionStorage.removeItem("galaxy-session");
  sessionStorage.removeItem("galaxy-character");
  show("home");
});

try {
  const saved = JSON.parse(sessionStorage.getItem("galaxy-character") || "null");
  if (saved) {
    activeCharacter = saved;
    $("#saved-characters").innerHTML = "";
    const item = document.createElement("button");
    item.className = "action action-secondary";
    item.type = "button";
    item.textContent = saved.nickname;
    item.addEventListener("click", openCharacter);
    $("#saved-characters").append(item);
  }
} catch {}
