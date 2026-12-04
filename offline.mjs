const dialog = document.querySelector("#offline-dialog");
const status = document.querySelector("#offline-status");
const retry = document.querySelector("#offline-retry");
const release = document.documentElement.dataset.wardRelease;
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
      navigator.serviceWorker.removeEventListener("controllerchange", replaced);
      channel.port1.close();
      resolve(ready);
    }
    const replaced = () => finish(false);
    const timeout = setTimeout(() => finish(false), 15000);
    channel.port1.onmessage = event => finish(event.data === true);
    navigator.serviceWorker.addEventListener("controllerchange", replaced, { once: true });
    try {
      worker.postMessage(release ? `ward-offline-ready:${release}` : "ward-offline-ready", [channel.port2]);
    } catch {
      finish(false);
    }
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
    let active = registration.active ?? (await Promise.race([
      navigator.serviceWorker.ready,
      new Promise(resolve => { timeout = setTimeout(() => resolve(null), 20000); })
    ]))?.active;
    clearTimeout(timeout);
    while (active) {
      if (await askWorker(active)) {
        setStatus("Offline ready", true);
        return;
      }
      const current = navigator.serviceWorker.controller ?? registration.active;
      if (current === active) break;
      active = current;
    }
  } catch {
    // The dialog provides the same recovery when sign-in or browser storage is unavailable.
  }
  setStatus("Open or refresh the app online to prepare offline access on this device.", false, true);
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
