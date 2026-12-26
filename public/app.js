const frame = document.querySelector("#galaxy-client");
const externalUrl = "https://galaxy.mobstudio.ru/web/?lang=ru";

// The official client is hosted by Mobstudio. This page intentionally does
// not collect recovery codes or imitate account creation and authentication.
frame.addEventListener("load", () => {
  document.documentElement.dataset.clientLoaded = "true";
});
