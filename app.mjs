import { templates, calculators, pregnancyDates, ivRates } from "./tools.mjs";

const groups = [
  { title: "Ward templates", tools: templates },
  { title: "Calculators", tools: calculators }
];
const toolId = new URLSearchParams(location.search).get("tool");
const tool = [...templates, ...calculators].find(entry => entry.id === toolId);
const main = document.querySelector("#main");
const sidebar = document.querySelector("#sidebar-navigation");
const navToggle = document.querySelector(".nav-toggle");
const breadcrumb = document.querySelector("#breadcrumb");

function toolLink(entry) {
  return `./?tool=${entry.id}`;
}

function navLink(label, icon, href, active) {
  return `<a class="nav-link" href="${href}" ${active ? 'aria-current="page"' : ""}><span class="nav-icon" aria-hidden="true">${icon}</span>${label}</a>`;
}

sidebar.innerHTML = navLink("Overview", "▦", "./", !tool) + groups.map(group =>
  `<div class="nav-label">${group.title}</div>` +
  group.tools.map(entry => navLink(entry.title, entry.icon, toolLink(entry), entry === tool)).join("")
).join("");
navToggle.addEventListener("click", () => {
  const open = navToggle.getAttribute("aria-expanded") === "true";
  navToggle.setAttribute("aria-expanded", String(!open));
});
breadcrumb.innerHTML = tool
  ? `<a href="./">Overview</a><span aria-hidden="true">/</span><strong>${tool.title}</strong>`
  : "<strong>Overview</strong>";

function renderHome() {
  main.innerHTML = `<header class="hero">
    <div class="hero-art" aria-hidden="true"><span></span></div>
    <p class="eyebrow">OB-GYN rotation workspace</p>
    <h1>Ward workflow tools</h1>
    <p>Prepare ward handoffs and run common calculations from one place.</p>
  </header>` + groups.map((group, index) => `<section class="tool-section" aria-labelledby="section-${index}">
    <div class="section-head"><h2 id="section-${index}">${group.title}</h2><span>${group.tools.length} tools</span></div>
    <div class="tool-grid ${index ? "calculators" : ""}">
      ${group.tools.map(entry => `<a class="tool-card" href="${toolLink(entry)}">
        <span class="card-icon" aria-hidden="true">${entry.icon}</span><h3>${entry.title}</h3><p>${entry.summary}</p>
      </a>`).join("")}
    </div>
  </section>`).join("");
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
    control = `<input ${base} type="${field.type || "text"}" ${attributes}>`;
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

  main.innerHTML = `<header class="tool-header">
    <div><p class="eyebrow">${entry.calculator ? "Calculator" : "Ward template"}</p><h1>${entry.title}</h1><p>${entry.summary}</p></div>
    <button type="button" class="button" id="reset-tool">Reset</button>
  </header>
  <div class="tool-layout">
    <div class="form-column"><form id="tool-form" class="form-column" autocomplete="off">${panels}</form>${counter}</div>
    <section class="panel output-panel" aria-labelledby="${entry.calculator ? "output-title" : "title-output-title"}">${output}</section>
  </div>`;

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
