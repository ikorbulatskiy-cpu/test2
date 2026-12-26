const button = document.querySelector("#download");
const statusText = document.querySelector("#status");
const bar = document.querySelector("#bar");

async function loadStatus() {
  try {
    const response = await fetch("/api/status");
    const data = await response.json();
    document.querySelector("#target").textContent = data.githubTarget + "/" + data.destination;
    document.querySelector("#branch").textContent = data.branch;
    if (!data.githubConfigured) {
      statusText.textContent = "На сервере ещё не настроен GITHUB_TOKEN. После настройки можно запускать загрузку.";
    }
  } catch {
    statusText.textContent = "Не удалось получить настройки сервера.";
  }
}

button.addEventListener("click", async () => {
  button.disabled = true;
  bar.style.width = "15%";
  statusText.textContent = "Ищем публичные страницы и ресурсы Galaxy…";
  document.querySelector("#githubLink").classList.add("hidden");

  try {
    const response = await fetch("/api/download", { method: "POST" });
    bar.style.width = "85%";
    const data = await response.json();
    document.querySelector("#pages").textContent = data.pagesVisited ?? 0;
    document.querySelector("#found").textContent = data.discovered ?? 0;
    document.querySelector("#saved").textContent = data.downloaded ?? 0;
    document.querySelector("#failed").textContent = data.failed ?? 0;

    if (data.status === "uploaded") {
      statusText.textContent = "Загрузка завершена. Файлы и отчёт отправлены в GitHub.";
      document.querySelector("#details").textContent = "Коммит: " + data.commit;
      const link = document.querySelector("#githubLink");
      link.href = data.githubUrl;
      link.classList.remove("hidden");
    } else {
      statusText.textContent = data.error || "Файлы скачаны не полностью или не отправлены в GitHub.";
      document.querySelector("#details").textContent = "Ресурсы скачаны: " + (data.downloaded ?? 0) + ". Проверь настройки GitHub и список ошибок.";
    }
    bar.style.width = "100%";
  } catch (error) {
    statusText.textContent = "Ошибка запуска: " + error.message;
    bar.style.width = "0";
  } finally {
    button.disabled = false;
  }
});

loadStatus();
