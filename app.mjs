import { templates, calculators, pregnancyDates, ivRates } from "./tools.mjs";

const monitoringIds = ["ctg", "postpartum_monitoring"];
const groups = [
  { id: "handoffs", title: "Handoffs", tools: templates.filter(entry => !monitoringIds.includes(entry.id)) },
  { id: "monitoring", title: "Monitoring", tools: templates.filter(entry => monitoringIds.includes(entry.id)) },
  { id: "calculators", title: "Calculators", tools: calculators }
];
const toolId = new URLSearchParams(location.search).get("tool");
const tool = [...templates, ...calculators].find(entry => entry.id === toolId);
const main = document.querySelector("#main");

const searchAliases = {
  transfer: "movement bed room",
  nicu: "baby watch newborn neonatal",
  ctg: "cardiotocography nonstress fetal heart rate",
  postpartum_monitoring: "vital signs vitals post partum",
  textpass: "text pass endorsement",
  preread: "pre read x-ray radiology",
  ob_wheels: "lmp aog edd gestational age due date ultrasound",
  flow_rate: "fluids drip drops minute infusion"
};

function searchWords(value) {
  return value.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
}

function renderHome() {
  main.innerHTML = `<header class="home-header">
    <span class="brand-mark" aria-hidden="true"></span>
    <div><p class="eyebrow">OB-GYN rotation</p><h1>Ward tools</h1></div>
  </header>
  <form class="tool-search" role="search" aria-label="Tool library">
    <label class="visually-hidden" for="tool-search">Search tools</label>
    <span class="search-icon" aria-hidden="true"></span>
    <input id="tool-search" type="search" placeholder="Search tools" autocomplete="off" enterkeyhint="search">
    <button class="clear-search" type="button" aria-label="Clear search" hidden><span aria-hidden="true">×</span></button>
  </form>
  <p class="search-status visually-hidden" id="search-status" role="status"></p>
  <div class="library" id="library">
    ${groups.map(group => `<section class="tool-group" id="${group.id}" aria-labelledby="${group.id}-heading">
      <h2 id="${group.id}-heading">${group.title}</h2>
      <ul class="tool-list" role="list">
        ${group.tools.map(entry => `<li id="tool-${entry.id}"><a href="./?tool=${entry.id}">${entry.title}</a></li>`).join("")}
      </ul>
    </section>`).join("")}
  </div>`;

  const search = document.querySelector("#tool-search");
  const clear = document.querySelector(".clear-search");
  const status = document.querySelector("#search-status");
  const searchable = groups.map(group => ({
    section: document.getElementById(group.id),
    rows: group.tools.map(entry => ({
      row: document.getElementById("tool-" + entry.id),
      words: searchWords(`${entry.id} ${entry.title} ${entry.summary} ${searchAliases[entry.id] || ""}`)
    }))
  }));

  function updateSearch() {
    const query = search.value.trim();
    const terms = searchWords(query);
    let matches = 0;

    for (const { section, rows } of searchable) {
      let groupMatches = 0;
      for (const { row, words } of rows) {
        const visible = !query || (terms.length > 0 && terms.every(term => words.some(word => word.startsWith(term))));
        row.hidden = !visible;
        if (visible) groupMatches++;
      }
      section.hidden = groupMatches === 0;
      matches += groupMatches;
    }

    clear.hidden = !search.value;
    status.classList.toggle("visually-hidden", !query || matches > 0);
    status.textContent = query ? (matches ? `${matches} ${matches === 1 ? "tool" : "tools"} found.` : "No tools found.") : "";
  }

  function restoreSearch() {
    search.value = new URLSearchParams(location.hash.slice(1)).get("search") || "";
    updateSearch();
  }

  search.addEventListener("input", updateSearch);
  clear.addEventListener("click", () => {
    search.value = "";
    if (location.hash.startsWith("#search=")) history.replaceState(null, "", location.pathname + location.search);
    updateSearch();
    search.focus();
  });
  search.form.addEventListener("submit", event => {
    event.preventDefault();
    if (search.value.trim()) document.querySelector(".tool-list li:not([hidden]) a")?.focus();
  });
  window.addEventListener("hashchange", event => {
    if ([location.hash, new URL(event.oldURL).hash].some(hash => hash.startsWith("#search="))) restoreSearch();
  });
  restoreSearch();
}

function inputMarkup(field) {
  const base = `id="field-${field.id}" name="${field.id}"`;
  let control;
  if (field.type === "select") {
    const choices = field.choices.map(choice => {
      const [value, label] = Array.isArray(choice) ? choice : [choice, choice];
      return `<option value="${value}">${label}</option>`;
    });
    control = `<select ${base}>${field.initial ? "" : '<option value="">Select…</option>'}${choices.join("")}</select>`;
  } else if (field.type === "textarea") {
    control = `<textarea ${base} rows="3"></textarea>`;
  } else {
    const attributes = ["placeholder", "autocomplete", "min", "max", "step"].filter(name => field[name] != null)
      .map(name => `${name}="${field[name]}"`).join(" ");
    const keyboard = field.type === "number" ? `inputmode="${field.step ? "decimal" : "numeric"}"` : "";
    control = `<input ${base} type="${field.type || "text"}" ${attributes} ${keyboard}>`;
  }
  return `<label class="field ${field.wide ? "wide" : ""}" for="field-${field.id}"><span>${field.label}</span>${control}</label>`;
}

function localValue(type) {
  const now = new Date();
  const pad = value => String(value).padStart(2, "0");
  return type === "today"
    ? [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join("-")
    : [pad(now.getHours()), pad(now.getMinutes())].join(":");
}

function getValues(form) {
  return Object.fromEntries(Array.from(new FormData(form), ([key, value]) => [key, value.trim()]));
}

function restoreDefaults(form, entry) {
  form.reset();
  for (const { fields } of entry.sections) {
    for (const field of fields) {
      if (field.initial == null) continue;
      form.elements.namedItem(field.id).value = ["today", "now"].includes(field.initial) ? localValue(field.initial) : field.initial;
    }
  }
}

function messagePreview(title, id, secondary = false) {
  const heading = secondary ? "h3" : "h2";
  return `<${heading} id="title-${id}">${title}</${heading}>
    <textarea id="${id}" class="output-text ${secondary ? "secondary" : ""}" aria-labelledby="title-${id}" readonly placeholder="Enter details to build your message."></textarea>
    <div class="actions"><button type="button" class="button primary" data-copy="${id}" ${secondary ? 'aria-label="Copy baby watch update"' : ""}>Copy message</button>
    <span class="action-status" id="status-${id}" role="status"></span></div>`;
}

function copyMessage(output, status) {
  if (!output.value) return;
  const copy = navigator.clipboard?.writeText(output.value) ?? Promise.reject(new Error("Clipboard unavailable"));
  copy.then(() => {
    if (output.isConnected) status.textContent = "Copied";
  }).catch(() => {
    output.focus();
    output.select();
    status.textContent = "Selected. Use your device’s Copy command.";
  });
}

function renderResults(result) {
  const list = document.querySelector("#results");
  const rows = result.entries.map(([label, value]) => {
    const row = document.createElement("div");
    row.className = "result";
    const summary = document.createElement("dt");
    summary.textContent = label;
    const detail = document.createElement("dd");
    detail.textContent = value;
    row.append(summary, detail);
    return row;
  });
  list.replaceChildren(...rows);
  document.querySelector("#results-note").textContent = result.note;
}

function bindCounter(form, update) {
  const label = document.querySelector("#tap-result");
  const apply = document.querySelector("#apply-rate");
  const factor = document.querySelector("#counter-set");
  let lastTap = 0;
  let intervals = [];
  let observed = 0;

  function reset() {
    lastTap = 0;
    intervals = [];
    observed = 0;
    label.textContent = "No taps recorded.";
    apply.disabled = true;
  }

  document.querySelector("#tap-drop").addEventListener("click", () => {
    const now = performance.now();
    const interval = now - lastTap;
    if (lastTap && interval < 120) return;
    if (lastTap && interval > 30000) reset();
    if (lastTap) {
      intervals.push(interval);
      if (intervals.length > 8) intervals.shift();
    }
    lastTap = now;
    if (intervals.length < 2) {
      label.textContent = `Tap ${2 - intervals.length} more ${intervals.length ? "time" : "times"} for a rate.`;
      return;
    }
    observed = Math.round(6000000 * intervals.length / intervals.reduce((sum, duration) => sum + duration, 0)) / 100;
    label.textContent = `${observed} drops/min from ${intervals.length} intervals`;
    apply.disabled = false;
  });
  document.querySelector("#reset-counter").addEventListener("click", reset);
  apply.addEventListener("click", () => {
    form.elements.namedItem("rate").value = observed;
    form.elements.namedItem("unit").value = factor.value;
    update();
  });
  return reset;
}

function renderTool(entry) {
  document.title = `${entry.title} · OB Ward Templates`;
  main.classList.add("tool-page");
  const panels = entry.sections.map(({ title, fields }) =>
    `<fieldset class="panel"><legend>${title}</legend><div class="fields">${fields.map(inputMarkup).join("")}</div></fieldset>`
  ).join("");
  const counter = entry.id === "flow_rate" ? `<fieldset class="panel counter"><legend>Drip rate counter</legend>
    <p>Tap once for each observed drop.</p>
    <label class="field" for="counter-set"><span>Tubing set</span><select id="counter-set"><option value="macroGtt">Macroset</option><option value="microGtt">Microset</option></select></label>
    <div class="actions"><button type="button" class="button primary" id="tap-drop">Tap drop</button>
    <button type="button" class="button" id="reset-counter">Reset counter</button></div>
    <p id="tap-result" role="status">No taps recorded.</p><div><button type="button" class="button" id="apply-rate" disabled>Use observed rate</button></div>
  </fieldset>` : "";
  const output = entry.calculator
    ? `<h2 id="output-title">Calculated results</h2><dl class="results" id="results"></dl><p class="results-note" id="results-note" role="status"></p>`
    : messagePreview("Message preview", "output-title") +
      (entry.secondary ? messagePreview(entry.secondary.title, "secondary-output", true) : "") +
      `<p class="privacy">Entries stay in this page. Use your ward’s approved channel to share patient information.</p>`;

  main.innerHTML = `<nav class="tool-nav" aria-label="Tool navigation">
    <a href="./">All tools</a>
    <button type="button" class="quiet-button" id="reset-tool">Reset</button>
  </nav>
  <header class="tool-header">
    <h1>${entry.title}</h1>
    <p>${entry.summary}</p>
  </header>
  <div class="phone-controls" role="group" aria-label="Tool view">
    <button type="button" data-tool-view="form" aria-controls="tool-fields" aria-pressed="true">Form</button>
    <button type="button" data-tool-view="output" aria-controls="tool-output" aria-pressed="false">${entry.calculator ? "Results" : "Preview"}</button>
  </div>
  <div class="tool-layout" data-view="form">
    <div class="form-column" id="tool-fields" role="region" aria-label="Tool form" tabindex="-1">
      <form id="tool-form" class="form-column" autocomplete="off">${panels}</form>${counter}
    </div>
    <section class="panel output-panel" id="tool-output" tabindex="-1" aria-labelledby="${entry.calculator ? "output-title" : "title-output-title"}">${output}</section>
  </div>`;

  const layout = main.querySelector(".tool-layout");
  const viewButtons = main.querySelectorAll("[data-tool-view]");
  let formScroll = 0;
  for (const button of viewButtons) {
    button.addEventListener("click", () => {
      const view = button.dataset.toolView;
      if (view === layout.dataset.view) return;
      if (view === "output") formScroll = window.scrollY;
      layout.dataset.view = view;
      for (const toggle of viewButtons) toggle.setAttribute("aria-pressed", String(toggle === button));
      document.getElementById(button.getAttribute("aria-controls")).focus({ preventScroll: true });
      window.scrollTo(0, view === "form" ? formScroll : 0);
    });
  }

  const form = document.querySelector("#tool-form");
  const formStatus = document.querySelector("#results-note");
  const messageOutputs = Array.from(document.querySelectorAll("[data-copy]"), button => ({
    button,
    output: document.getElementById(button.dataset.copy),
    status: document.getElementById(`status-${button.dataset.copy}`)
  }));
  for (const item of messageOutputs) {
    item.button.addEventListener("click", () => copyMessage(item.output, item.status));
  }

  function update() {
    const values = getValues(form);
    const invalid = form.querySelector("input:invalid, select:invalid");
    if (entry.calculator) {
      if (invalid) {
        const label = invalid.labels[0].querySelector("span").textContent;
        renderResults({ entries: [], note: `${label}. ${invalid.validationMessage}` });
      } else {
        renderResults(entry.id === "ob_wheels" ? pregnancyDates(values) : ivRates(values));
      }
      return;
    }

    const ready = entry.ready ? entry.ready(values) : Object.values(values).some(Boolean);
    const secondaryReady = entry.secondary && ["patient", "examTime", "dilation", "effacement", "station", "presentation", "membranes", "fhr"].some(id => values[id]);
    const messages = [ready ? entry.preview(values) : "", secondaryReady ? entry.secondary.preview(values) : ""];
    messageOutputs.forEach(({ output, status, button }, index) => {
      output.value = messages[index];
      status.textContent = "";
      button.disabled = !messages[index];
    });
  }

  const resetCounter = counter ? bindCounter(form, update) : null;
  form.addEventListener("input", update);
  form.addEventListener("change", update);
  form.addEventListener("submit", event => event.preventDefault());
  document.querySelector("#reset-tool").addEventListener("click", () => {
    restoreDefaults(form, entry);
    resetCounter?.();
    if (formStatus) formStatus.textContent = "";
    update();
  });
  restoreDefaults(form, entry);
  update();
}

if (tool) renderTool(tool);
else renderHome();
