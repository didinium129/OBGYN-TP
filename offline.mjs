const dialog = document.querySelector("#offline-dialog");
const status = document.querySelector("#offline-status");
const retry = document.querySelector("#offline-retry");
let setup;

function setStatus(text, ready = false, canRetry = false) {
  status.textContent = text;
  status.dataset.ready = String(ready);
  retry.hidden = !canRetry;
}

function askWorker(worker) {
  return new Promise(resolve => {
    const channel = new MessageChannel();
    function finish(ready) {
      clearTimeout(timeout);
      channel.port1.close();
      resolve(ready);
    }
    const timeout = setTimeout(() => finish(false), 15000);
    channel.port1.onmessage = event => finish(event.data === true);
    worker.postMessage("ward-offline-ready", [channel.port2]);
  });
}

async function checkOffline() {
  if (!("serviceWorker" in navigator)) {
    setStatus("Open the site in Safari or Chrome to prepare offline access.");
    return;
  }
  if (status.dataset.ready !== "true") setStatus("Preparing offline access…");
  try {
    const registration = await navigator.serviceWorker.getRegistration()
      ?? await navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" });
    let timeout;
    const active = registration.active ?? (await Promise.race([
      navigator.serviceWorker.ready,
      new Promise(resolve => { timeout = setTimeout(() => resolve(null), 20000); })
    ]))?.active;
    clearTimeout(timeout);
    if (active && await askWorker(active)) {
      setStatus("Offline ready", true);
      return;
    }
  } catch {
    // The dialog provides the same recovery when sign-in or browser storage is unavailable.
  }
  setStatus("Open this app online to prepare offline access on this device.", false, true);
}

function prepareOffline() {
  setup ??= checkOffline().finally(() => { setup = undefined; });
  return setup;
}

document.addEventListener("click", event => {
  if (!event.target.closest("[data-offline-open]")) return;
  dialog.showModal();
  prepareOffline();
});
retry.addEventListener("click", prepareOffline);
window.addEventListener("online", prepareOffline);
navigator.serviceWorker?.addEventListener("controllerchange", prepareOffline);
prepareOffline();
