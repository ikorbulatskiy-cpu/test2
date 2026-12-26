const codeInput = document.querySelector("#recovery-code");
const submitButton = document.querySelector("#recovery-submit");
const notice = document.querySelector("#entry-notice");

codeInput.addEventListener("input", () => {
  codeInput.value = codeInput.value.replace(/\s/g, "").slice(0, 10);
  submitButton.disabled = codeInput.value.length !== 10;
  notice.textContent = "";
});

document.querySelector("#recovery-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (codeInput.value.length !== 10) return;
  notice.textContent = "В APK нет серверного API авторизации. Вход не отправлен.";
});

document.querySelector("#create-character").addEventListener("click", () => {
  notice.textContent = "Форма создания персонажа загружается в оригинальном приложении через удалённый WebView. Её HTML в APK отсутствует.";
});

document.querySelector("#forgot-recovery").addEventListener("click", () => {
  notice.textContent = "Восстановление кода требует оригинального серверного сервиса.";
});
