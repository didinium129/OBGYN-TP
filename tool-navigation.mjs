const pinKey = "ob-ward-pinned-tools";

const words = text => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

export function createToolSearch(library, aliases) {
  const index = library.map(entry => {
    const title = words(entry.title);
    return { entry, title, keywords: words(`${entry.id} ${entry.summary} ${aliases[entry.id] ?? ""}`) };
  });

  return query => {
    const terms = words(query);
    if (!terms.length) return [];
    const phrase = terms.join(" ");

    return index.flatMap(({ entry, title, keywords }) => {
      const ranks = terms.map(term => {
        if (title.includes(term)) return 4;
        if (title.some(word => word.startsWith(term))) return 3;
        if (keywords.includes(term)) return 2;
        return keywords.some(word => word.startsWith(term)) ? 1 : 0;
      });
      if (ranks.includes(0)) return [];
      const name = title.join(" ");
      const bonus = name === phrase ? 40 : name.startsWith(phrase) ? 20 : 0;
      return [{ entry, rank: bonus + ranks.reduce((total, rank) => total + rank, 0) }];
    }).sort((a, b) => b.rank - a.rank).map(({ entry }) => entry);
  };
}

export function bindToolFinder(groups, search, linkFor, iconFor) {
  const catalog = new Map();
  for (const { title, tools } of groups) {
    for (const entry of tools) catalog.set(entry.id, { entry, group: title });
  }

  const dialog = document.querySelector("#tool-finder");
  const query = document.querySelector("#finder-query");
  const results = document.querySelector("#finder-results");
  const status = document.querySelector("#finder-status");
  const pinStatus = document.querySelector("#pin-status");
  const shortcut = document.querySelector("[data-find-key]");
  const usesCommand = /Mac|iPhone|iPad/.test(navigator.userAgentData?.platform ?? navigator.platform);
  shortcut.textContent = usesCommand ? "⌘ K" : "Ctrl K";
  shortcut.parentElement.setAttribute("aria-keyshortcuts", usesCommand ? "Meta+K" : "Control+K");
  let returnFocus;

  function readPins() {
    try {
      const saved = JSON.parse(localStorage.getItem(pinKey));
      return new Set(Array.isArray(saved) ? saved.filter(id => catalog.has(id)) : []);
    } catch {
      return new Set();
    }
  }

  let pins = readPins();

  function pinButton(entry) {
    const pressed = pins.has(entry.id);
    return `<button type="button" class="icon-button pin-button" data-pin-tool="${entry.id}"
      aria-label="Pin ${entry.title}" aria-pressed="${pressed}" title="${pressed ? "Unpin from dashboard" : "Pin to dashboard"}">
      <span class="pin-star" aria-hidden="true"></span>
    </button>`;
  }

  function refreshPins() {
    for (const button of document.querySelectorAll("[data-pin-tool]")) {
      const active = pins.has(button.dataset.pinTool);
      button.setAttribute("aria-pressed", String(active));
      button.title = active ? "Unpin from dashboard" : "Pin to dashboard";
    }

    const section = document.querySelector("#pinned-tools");
    if (!section) return;
    section.hidden = !pins.size;
    section.querySelector(".pinned-links").innerHTML = [...pins].map(id => {
      const { entry } = catalog.get(id);
      return `<li><a href="${linkFor(entry)}">${iconFor(entry)}<span>${entry.title}</span></a></li>`;
    }).join("");
  }

  function refreshResults() {
    const filter = query.value.trim();
    const entries = filter ? search(filter) : [...new Set([...pins, ...catalog.keys()])].map(id => catalog.get(id).entry);
    dialog.toggleAttribute("data-filtering", Boolean(filter));
    status.textContent = filter
      ? entries.length ? `${entries.length} ${entries.length === 1 ? "tool" : "tools"} found` : "No matching tools. Try a tool name or a term like “IV”."
      : "";
    results.innerHTML = entries.map(entry => `<li class="finder-row">
      <a class="finder-result" href="${linkFor(entry)}">${iconFor(entry)}
        <span><strong>${entry.title}</strong><small>${catalog.get(entry.id).group}</small></span>
      </a>
      ${pinButton(entry)}
    </li>`).join("");
    results.hidden = !entries.length;
    results.scrollTop = 0;
  }

  function open(trigger) {
    if (document.querySelector("dialog[open]")) return;
    returnFocus = trigger ?? document.activeElement;
    query.value = "";
    refreshResults();
    dialog.showModal();
    query.focus();
  }

  query.addEventListener("input", refreshResults);
  query.form.addEventListener("submit", event => {
    event.preventDefault();
    if (query.value.trim()) results.querySelector("a")?.click();
  });
  dialog.addEventListener("close", () => {
    if (returnFocus?.getClientRects().length) returnFocus.focus({ preventScroll: true });
  });
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close();
  });
  dialog.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      dialog.close();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const links = [...results.querySelectorAll("a")];
    const index = links.indexOf(document.activeElement);
    if (!links.length || (index === -1 && document.activeElement !== query)) return;
    event.preventDefault();
    if (event.key === "ArrowDown") links[Math.min(index + 1, links.length - 1)].focus();
    else if (index === 0) query.focus();
    else if (index > 0) links[index - 1].focus();
    else links.at(-1).focus();
  });
  results.addEventListener("click", event => {
    if (event.target.closest("a") && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) dialog.close();
  });
  document.addEventListener("keydown", event => {
    if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey) || event.altKey) return;
    if (dialog.open) {
      event.preventDefault();
      query.focus();
      return;
    }
    if (document.querySelector("dialog[open]")) return;
    event.preventDefault();
    open();
  });
  document.addEventListener("click", event => {
    const trigger = event.target.closest("[data-find-open]");
    if (trigger) open(trigger);

    const id = event.target.closest("[data-pin-tool]")?.dataset.pinTool;
    if (!catalog.has(id)) return;
    const added = !pins.delete(id);
    if (added) pins.add(id);
    let persisted = false;
    try {
      localStorage.setItem(pinKey, JSON.stringify([...pins]));
      persisted = true;
    } catch {
      // Keep the current page usable when browser storage is unavailable.
    }
    refreshPins();
    const title = catalog.get(id).entry.title;
    pinStatus.textContent = added
      ? `${title} pinned ${persisted ? "to the dashboard" : "while this page is open"}.`
      : `${title} removed from pinned tools.`;
  });
  window.addEventListener("storage", event => {
    if (event.key !== pinKey && event.key !== null) return;
    pins = readPins();
    refreshPins();
  });

  return { open, pinButton, refreshPins };
}

export function bindSectionJump(picker, formArea) {
  const list = picker.querySelector("nav");
  const summary = picker.querySelector("summary");

  summary.addEventListener("click", () => {
    if (picker.open) return;
    const sections = [...formArea.querySelectorAll("[data-form-section]")].filter(section => section.getClientRects().length);
    list.replaceChildren(...sections.map(section => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = section.dataset.formSection;
      button.addEventListener("click", () => {
        picker.open = false;
        if (section instanceof HTMLDetailsElement) section.open = true;
        section.focus({ preventScroll: true });
        section.scrollIntoView({ block: "start" });
      });
      return button;
    }));
  });
  picker.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !picker.open) return;
    picker.open = false;
    summary.focus();
  });
  document.addEventListener("pointerdown", event => {
    if (picker.open && !picker.contains(event.target)) picker.open = false;
  });
}
