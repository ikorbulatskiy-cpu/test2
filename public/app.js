const $ = (selector) => document.querySelector(selector);
const registrationUrl = "https://galaxy.mobstudio.ru/services/?a=user_reg";

$("#create-character").addEventListener("click", () => {
  window.location.assign(registrationUrl);
});

$("#enter-recovery").addEventListener("click", () => {
  $("#entry-actions").hidden = true;
  $("#recovery-form").hidden = false;
  $("#auth-title").textContent = "Введите код восстановления";
  $("#recovery").focus();
});

$("#back-to-entry").addEventListener("click", () => {
  $("#recovery-form").hidden = true;
  $("#entry-actions").hidden = false;
  $("#auth-title").textContent = "Создайте нового персонажа или введите код восстановления";
  $("#auth-message").textContent = "";
});

$("#recovery-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const code = $("#recovery").value.trim();
  if (!/^[A-Za-z0-9]{10}$/.test(code)) {
    $("#auth-message").textContent = "Код восстановления должен содержать 10 символов.";
    return;
  }
  $("#auth-message").textContent = "Проверка кода требует оригинального сервера Galaxy. Локальная веб-версия не подключена к нему.";
});
