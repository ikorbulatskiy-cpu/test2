const status = document.querySelector("#connection-status");
const statusBar = document.querySelector(".connection");
const socket = typeof window.io === "function" ? window.io() : null;

if (socket) {
  socket.on("connect", () => {
    status.textContent = "Соединение установлено";
    statusBar.classList.add("is-connected");
  });
  socket.on("disconnect", () => {
    status.textContent = "Нет соединения";
    statusBar.classList.remove("is-connected");
  });
  socket.on("system:status", (payload) => {
    if (payload?.message) status.textContent = payload.message;
  });
} else {
  status.textContent = "Статический просмотр. Онлайн-сервер ещё не подключён.";
}

document.querySelector("#create-character").addEventListener("click", () => {
  status.textContent = "Экран регистрации ещё не перенесён из исходного WebView.";
});
document.querySelector("#restore-character").addEventListener("click", () => {
  status.textContent = "Экран восстановления будет перенесён по исходной разметке.";
});
