import { templates, calculators, erCaseSummary } from "./tools.mjs";
import { erAidsMarkup, bindErAids, syncErExam } from "./er-aids.mjs";
import { nstTool, checkNst, syncNstFields, nstReferences } from "./nst.mjs";
import { bindTracePanel, tracePanel } from "./trace.mjs";
import { createToolSearch, bindToolFinder, bindSectionJump } from "./tool-navigation.mjs";

const monitoringIds = ["ctg", "postpartum_monitoring"];
const groups = [
  { id: "handoffs", title: "Handoff templates", icon: "folder", tools: templates.filter(entry => !monitoringIds.includes(entry.id)) },
  { id: "monitoring", title: "Monitoring", icon: "clock", tools: [nstTool, ...templates.filter(entry => monitoringIds.includes(entry.id))] },
  { id: "calculators", title: "Calculators", icon: "grid", tools: calculators }
];
const library = groups.flatMap(group => group.tools);
function requestedToolId() {
  return new URLSearchParams(location.hash.slice(1)).get("tool")
    ?? new URLSearchParams(location.search).get("tool");
}
const toolId = requestedToolId();
const tool = library.find(entry => entry.id === toolId);
const activeGroup = groups.find(group => group.tools.includes(tool));
const main = document.querySelector("#main");
const sidebar = document.querySelector("#sidebar-navigation");
const navToggle = document.querySelector(".nav-toggle");
const searchInput = document.querySelector("#site-search");
const searchForm = searchInput.form;
document.body.classList.toggle("viewing-tool", Boolean(tool));

const searchAliases = {
  er_endorsement: "emergency room labor room ie internal examination wheeling text pass handoff aog edd gestational age ob score assessment",
  er_case_summary: "emergency room cases shift report textpass text pass census handoff disposition",
  transfer: "movement bed room",
  nicu: "baby watch newborn neonatal",
  ctg: "cardiotocography nonstress fetal heart rate bvadc figo quick vitals",
  nst_interpreter: "cardiotocography nonstress fetal heart rate toco bvadc veal chops figo interpret text pass",
  postpartum_monitoring: "vital signs vitals post partum postop post op postoperative pacu",
  textpass: "text pass endorsement",
  preread: "pre read x-ray radiology",
  ob_wheels: "lmp aog edd gestational age due date ultrasound",
  flow_rate: "fluids drip drops minute infusion",
  bmi: "body mass index weight height foot feet ft inches in centimetres centimeters cm conversion"
};
const findTools = createToolSearch(library, searchAliases);

function toolLink(entry) {
  return `./#tool=${entry.id}`;
}

function icon(name) {
  return `<span class="icon icon-${name}" aria-hidden="true"></span>`;
}

function navLink(id, label, symbol, href) {
  return `<a class="nav-link" href="${href}" data-section="${id}">${icon(symbol)}${label}</a>`;
}

sidebar.innerHTML = navLink("overview", "Overview", "home", "./") + groups.map(group =>
  navLink(group.id, group.title, group.icon, `./#${group.id}`)
).join("") + `<button type="button" class="nav-link offline-nav" data-offline-open>${icon("phone")}Offline access</button>`;

function updateNavigation() {
  const fragment = location.hash.slice(1);
  const current = activeGroup?.id || (groups.some(group => group.id === fragment) ? fragment : "overview");
  for (const link of sidebar.querySelectorAll(".nav-link")) {
    const active = link.dataset.section === current;
    link.classList.toggle("is-current", active);
    if (active && !tool) link.setAttribute("aria-current", current === "overview" ? "page" : "location");
    else link.removeAttribute("aria-current");
  }
}

function setMenuOpen(open) {
  navToggle.setAttribute("aria-expanded", String(open));
  sidebar.closest(".sidebar").classList.toggle("is-open", open);
}

navToggle.addEventListener("click", () => setMenuOpen(navToggle.getAttribute("aria-expanded") !== "true"));
searchInput.addEventListener("focus", () => setMenuOpen(false));
sidebar.addEventListener("click", event => {
  if (event.target.closest("a")) setMenuOpen(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !document.querySelector("dialog[open]") && navToggle.getAttribute("aria-expanded") === "true") {
    setMenuOpen(false);
    navToggle.focus();
  }
});
window.addEventListener("hashchange", () => {
  if (requestedToolId() !== toolId) location.reload();
  else updateNavigation();
});
updateNavigation();

document.querySelector(".skip-link").addEventListener("click", event => {
  event.preventDefault();
  main.focus();
  main.scrollIntoView({ block: "start" });
});

searchForm.addEventListener("submit", event => {
  event.preventDefault();
  const query = searchInput.value.trim();
  if (!query) {
    toolFinder.open();
    return;
  }
  if (tool) location.assign(`./#search=${encodeURIComponent(query)}`);
  else document.querySelector("#search-results-title").focus();
});

const toolInitials = {
  er_endorsement: "ER", er_case_summary: "ER", transfer: "TR", nicu: "NICU", ctg: "CTG",
  nst_interpreter: "NST", postpartum_monitoring: "PP", textpass: "TP",
  preread: "XR", ob_wheels: "OB", flow_rate: "IV", bmi: "BMI"
};

function toolIcon(entry, variant = "") {
  return `<span class="tool-icon ${variant}" aria-hidden="true">${toolInitials[entry.id]}</span>`;
}

const toolFinder = bindToolFinder(groups, findTools, toolLink, toolIcon);

function toolCard(entry) {
  return `<a class="tool-card" href="${toolLink(entry)}">
    ${toolIcon(entry)}
    <div class="card-content"><h3>${entry.title}</h3><p>${entry.summary}</p></div>
  </a>`;
}

function sectionHeading(id, title, symbol) {
  return `<div class="section-head">${icon(symbol)}<h2 id="${id}">${title}</h2></div>`;
}

function renderHome() {
  const [, monitoring] = groups;
  const quickLinks = [
    { label: "ER case summary", detail: "One TEXTPASS for several cases", href: toolLink(erCaseSummary), entry: erCaseSummary, tone: "violet" },
    { label: "Monitoring", detail: "NST, CTG, and postpartum tools", href: "#monitoring", entry: monitoring.tools[0], tone: "magenta" },
    { label: "OB Wheels", detail: "Gestational age and due date", href: toolLink(calculators[0]), entry: calculators[0], tone: "teal" },
    { label: "IV flow rate", detail: "mL/hr and drops/min", href: toolLink(calculators[1]), entry: calculators[1], tone: "blue" }
  ];
  main.innerHTML = `<div id="overview-content">
    <header class="intro">
      <h1>Ward workflow tools</h1>
      <p class="intro-description">Handoffs, monitoring, and ward calculations.</p>
    </header>
    <section class="tool-section quick-access" aria-labelledby="quick-access-title">
      <div class="section-head">
        ${icon("sparkle")}<h2 id="quick-access-title">Quick access</h2>
        <button type="button" class="quiet-button manage-shortcuts" data-find-open>Find &amp; pin</button>
      </div>
      <div class="quick-grid">
        ${quickLinks.map(({ label, detail, href, entry, tone }) => `<a class="quick-link" data-tone="${tone}" href="${href}">
          ${toolIcon(entry)}
          <span class="quick-copy"><strong>${label}</strong><small>${detail}</small></span>
        </a>`).join("")}
      </div>
    </section>
    <section class="tool-section pinned-tools" id="pinned-tools" aria-labelledby="pinned-title" hidden>
      ${sectionHeading("pinned-title", "Pinned tools", "pin")}
      <ul class="pinned-links"></ul>
    </section>
    <div id="library">
      ${groups.map(group => `<section class="tool-section" id="${group.id}" aria-labelledby="${group.id}-title">
        ${sectionHeading(group.id + "-title", group.title, group.icon)}
        <div class="tool-grid${group.id === "handoffs" ? "" : " compact-grid"}">
          ${group.tools.map(toolCard).join("")}
        </div>
      </section>`).join("")}
    </div>
  </div>
  <section class="search-results" id="search-results" aria-labelledby="search-results-title" hidden>
    <h1 id="search-results-title" tabindex="-1">Search results</h1>
    <p id="search-summary" role="status"></p>
    <div class="tool-grid" id="search-cards"></div>
  </section>`;

  const overview = document.querySelector("#overview-content");
  const results = document.querySelector("#search-results");
  const summary = document.querySelector("#search-summary");
  const resultCards = document.querySelector("#search-cards");

  function updateSearch() {
    const query = searchInput.value.trim();
    overview.hidden = Boolean(query);
    results.hidden = !query;
    if (!query) return;

    const matches = findTools(query);
    summary.textContent = matches.length
      ? `${matches.length} ${matches.length === 1 ? "tool" : "tools"} found for “${query}”.`
      : `No tools found for “${query}”. Try a tool name or a term like “handoff” or “IV”.`;
    resultCards.innerHTML = matches.map(toolCard).join("");
  }

  function restoreSearch() {
    searchInput.value = new URLSearchParams(location.hash.slice(1)).get("search") || "";
    updateSearch();
  }

  searchInput.addEventListener("input", updateSearch);
  window.addEventListener("hashchange", event => {
    if ([location.hash, new URL(event.oldURL).hash].some(hash => hash.startsWith("#search="))) restoreSearch();
  });
  document.addEventListener("click", event => {
    if (event.target.closest(".brand, .header-library, .nav-link") && searchInput.value) {
      searchInput.value = "";
      updateSearch();
    }
  });
  restoreSearch();
}

function inputMarkup(field) {
  const base = `id="field-${field.id}" name="${field.id}" aria-labelledby="label-${field.id}"`;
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
  return `<label class="field ${field.wide ? "wide" : ""}" for="field-${field.id}"${field.when ? ` data-when="${field.when}"` : ""}><span id="label-${field.id}">${field.label}</span>${control}</label>`;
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

function messagePreview(title, id, secondary = false, copyLabel = "Copy message") {
  const heading = secondary ? "h3" : "h2";
  return `<${heading} id="title-${id}">${title}</${heading}>
    <textarea id="${id}" class="output-text ${secondary ? "secondary" : ""}" aria-labelledby="title-${id}" readonly placeholder="Enter details to build your message."></textarea>
    <div class="actions preview-actions"><button type="button" class="button primary" data-copy="${id}" ${secondary ? 'aria-label="Copy baby watch update"' : ""}>${copyLabel}</button>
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

function renderNstReview(result) {
  const review = document.querySelector("#nst-review");
  review.dataset.tone = result.tone;
  review.querySelector("h3").textContent = result.title;
  review.querySelector("ul").replaceChildren(...result.details.map(detail => {
    const item = document.createElement("li");
    item.textContent = detail;
    return item;
  }));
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

function bindCaseList(form, update) {
  const list = form.querySelector("#er-cases");
  const add = form.querySelector("#add-er-case");
  let nextId = 0;

  function addCase() {
    const prefix = `case-${++nextId}-`;
    const panel = document.createElement("details");
    panel.className = "panel summary-case";
    panel.dataset.casePrefix = prefix;
    panel.tabIndex = -1;
    panel.open = true;
    panel.innerHTML = `<summary>Case</summary><div class="fields">${erCaseSummary.caseFields
      .map(field => inputMarkup({ ...field, id: prefix + field.id })).join("")}</div>
      <div class="actions"><button type="button" class="quiet-button remove-case">Remove case</button></div>`;
    panel.querySelector(".remove-case").addEventListener("click", () => {
      const adjacent = panel.nextElementSibling ?? panel.previousElementSibling;
      panel.remove();
      update();
      (adjacent?.querySelector("summary") ?? add).focus();
    });
    list.append(panel);
    return panel;
  }

  add.addEventListener("click", () => {
    for (const panel of list.children) panel.open = false;
    const panel = addCase();
    update();
    panel.querySelector("input").focus();
  });

  return {
    read(values) {
      return Array.from(list.children, (panel, index) => {
        const item = Object.fromEntries(erCaseSummary.caseFields.map(({ id }) => [id, values[panel.dataset.casePrefix + id]]));
        panel.dataset.formSection = `Case ${index + 1}`;
        const label = item.patient ? `${panel.dataset.formSection} · ${item.patient}` : panel.dataset.formSection;
        const summary = panel.querySelector("summary");
        if (summary.textContent !== label) summary.textContent = label;
        panel.querySelector(".remove-case").hidden = list.children.length === 1;
        return item;
      });
    },
    reset() {
      list.replaceChildren();
      addCase();
    }
  };
}

function renderTool(entry) {
  document.title = `${entry.title} · OB Ward Templates`;
  main.classList.add("tool-page");
  const isNst = entry === nstTool;
  const isEr = entry.id === "er_endorsement";
  const isCaseSummary = entry === erCaseSummary;
  const isPostpartum = entry.id === "postpartum_monitoring";
  const isCtg = entry.id === "ctg";
  const figoStart = isNst && new URLSearchParams(location.hash.slice(1)).get("mode") === "figo";
  const initialView = isNst && !figoStart ? "strip" : "form";
  if (isNst) main.classList.add("nst-page");
  const example = isEr ? `<details class="panel message-example">
    <summary>Fictional example</summary>
    <pre id="message-example"></pre>
  </details>` : "";
  const panels = entry.sections.map(({ title, fields, mode, when, note, help }, index) => {
    const helpId = `input-guide-${index}`;
    const legend = help
      ? `<legend class="guided-legend"><span class="guided-title"><span>${title}</span>
        <button type="button" class="input-help-toggle" aria-expanded="false" aria-controls="${helpId}" aria-label="Help with ${title}"><span aria-hidden="true">?</span></button>
      </span></legend>`
      : `<legend>${title}</legend>`;
    const guide = help
      ? `<dl class="input-guide" id="${helpId}" hidden>${help.map(([label, tip]) => `<div><dt>${label}</dt><dd>${tip}</dd></div>`).join("")}</dl>`
      : "";
    const assessmentButton = isEr && fields.some(field => field.id === "assessment")
      ? '<button type="button" class="quiet-button er-build-assessment" data-build-assessment>Build assessment</button>' : "";
    const examStatus = isEr && fields.some(field => field.id === "dilation" || field.id === "ie_dilation")
      ? `<p class="action-status er-exam-check" id="er-exam-${mode}" role="status"></p>` : "";
    return `<fieldset class="panel" data-form-section="${title}" tabindex="-1"${mode ? ` data-mode="${mode}"` : ""}${when ? ` data-when="${when}"` : ""}>
      ${legend}${guide}${note ? `<p class="field-note">${note}</p>` : ""}${assessmentButton}<div class="fields">${fields.map(inputMarkup).join("")}</div>${examStatus}
    </fieldset>${index === 0 ? example : ""}`;
  }).join("");
  const counter = entry.id === "flow_rate" ? `<fieldset class="panel counter"><legend>Drip rate counter</legend>
    <p>Tap once for each observed drop.</p>
    <label class="field" for="counter-set"><span>Tubing set</span><select id="counter-set"><option value="macroGtt">Macroset</option><option value="microGtt">Microset</option></select></label>
    <div class="actions"><button type="button" class="button primary" id="tap-drop">Tap drop</button>
    <button type="button" class="button" id="reset-counter">Reset counter</button></div>
    <p id="tap-result" role="status">No taps recorded.</p><div><button type="button" class="button" id="apply-rate" disabled>Use observed rate</button></div>
  </fieldset>` : "";
  const nstReview = isNst ? `<div class="criteria">
    <h2 id="nst-review-title">Criteria check</h2>
    <div class="nst-review" id="nst-review" aria-live="polite"><h3></h3><ul></ul></div>
    <p class="field-note">Based on your entries. Review the original tracing and clinical context with your team.</p>
    <button class="button" type="button" id="apply-figo" hidden></button>
  </div>` : "";
  const output = entry.calculator
    ? `<h2 id="output-title">Calculated results</h2><dl class="results" id="results"></dl><p class="results-note" id="results-note" role="status"></p>`
    : nstReview + (isNst || isCaseSummary || isPostpartum || isCtg ? messagePreview("TEXTPASS preview", "output-title", false, "Copy TEXTPASS") : messagePreview("Message preview", "output-title")) +
      (entry.secondary ? messagePreview(entry.secondary.title, "secondary-output", true) : "") +
      `<p class="privacy">Entries stay in this page. Use your ward’s approved channel to share patient information.</p>`;
  const cases = isCaseSummary ? `<div id="er-cases" class="form-column"></div>
    <div><button type="button" class="button" id="add-er-case">Add case</button></div>` : "";
  const sectionMenu = entry.sections.length > 2 || isCaseSummary ? `<details id="section-jump" class="section-jump">
    <summary>${icon("list")}Jump to section</summary>
    <nav aria-label="Form sections"></nav>
  </details>` : "";
  const formContent = `${sectionMenu}${isEr ? erAidsMarkup(inputMarkup) : ""}<form id="tool-form" class="form-column" autocomplete="off">${panels}${cases}</form>${counter}`;

  main.innerHTML = `<nav class="tool-nav" aria-label="Tool navigation">
    <a href="./">All tools</a>
    <div class="tool-actions">
      <button type="button" class="icon-button find-tool" data-find-open aria-label="Find a tool" title="Find a tool">${icon("search")}</button>
      <button type="button" class="quiet-button" data-offline-open>Offline access</button>
      <button type="button" class="quiet-button" id="reset-tool">Reset</button>
    </div>
  </nav>
  <header class="tool-header">
    <div class="tool-intro">
      ${toolIcon(entry, "tool-emblem")}
      <div><h1>${entry.title}</h1><p>${entry.summary}</p></div>
    </div>
    ${toolFinder.pinButton(entry)}
  </header>
  <div class="phone-controls" role="group" aria-label="Tool view">
    ${isNst ? `<button type="button" data-tool-view="strip" aria-controls="tool-strip" aria-pressed="${!figoStart}">Strip</button>
      <button type="button" data-tool-view="form" aria-controls="tool-findings" aria-pressed="${figoStart}">Findings</button>`
      : '<button type="button" data-tool-view="form" aria-controls="tool-fields" aria-pressed="true">Form</button>'}
    <button type="button" data-tool-view="output" aria-controls="tool-output" aria-pressed="false">${entry.calculator ? "Results" : isNst ? "Review" : "Preview"}</button>
  </div>
  <div class="tool-layout" data-view="${initialView}">
    <div class="form-column" id="tool-fields" role="region" aria-label="Tool form" tabindex="-1">
      ${isNst ? `<div id="tool-strip" tabindex="-1" role="region" aria-label="Tracing">${tracePanel}</div>
        <div id="tool-findings" class="form-column" tabindex="-1" role="region" aria-label="Findings">
          ${nstReferences}${formContent}
        </div>` : formContent}
    </div>
    <section class="panel output-panel" id="tool-output" tabindex="-1" aria-labelledby="${isNst ? "nst-review-title" : entry.calculator ? "output-title" : "title-output-title"}">${output}</section>
  </div>`;

  const layout = main.querySelector(".tool-layout");
  const sectionJump = main.querySelector("#section-jump");
  if (sectionJump) bindSectionJump(sectionJump, main.querySelector("#tool-fields"));
  const viewButtons = main.querySelectorAll("[data-tool-view]");
  const scrollPositions = {};
  for (const button of viewButtons) {
    button.addEventListener("click", () => {
      const view = button.dataset.toolView;
      if (view === layout.dataset.view) return;
      scrollPositions[layout.dataset.view] = window.scrollY;
      layout.dataset.view = view;
      sectionJump?.removeAttribute("open");
      for (const toggle of viewButtons) toggle.setAttribute("aria-pressed", String(toggle === button));
      document.getElementById(button.getAttribute("aria-controls")).focus({ preventScroll: true });
      window.scrollTo(0, scrollPositions[view] ?? 0);
    });
  }

  const form = document.querySelector("#tool-form");
  const erAids = isEr ? bindErAids(document.querySelector("#er-aids"), form, getValues, () => localValue("today")) : null;
  for (const button of form.querySelectorAll(".input-help-toggle")) {
    const guide = document.getElementById(button.getAttribute("aria-controls"));
    button.addEventListener("click", () => {
      guide.hidden = !guide.hidden;
      button.setAttribute("aria-expanded", String(!guide.hidden));
    });
  }
  const exampleText = document.querySelector("#message-example");
  const figoButton = document.querySelector("#apply-figo");
  let appliedAssessment = "";
  figoButton?.addEventListener("click", () => {
    appliedAssessment = figoButton.dataset.assessment;
    form.elements.assessment.value = appliedAssessment;
    update();
  });
  let messageType;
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
    if (isNst) syncNstFields(form);
    if (entry.id === "bmi") {
      for (const field of form.querySelectorAll(".field[data-when]")) {
        field.hidden = field.dataset.when !== form.elements.heightUnit.value;
        field.querySelector("input").disabled = field.hidden;
      }
    }
    if (isCtg) {
      const mode = form.elements.messageType.value;
      for (const fieldset of form.querySelectorAll("[data-mode], [data-when=ctgVitals]")) {
        const visible = fieldset.dataset.when === "ctgVitals"
          ? mode === "detailed" || form.elements.includeVitals.value === "yes"
          : fieldset.dataset.mode === mode;
        fieldset.hidden = !visible;
        fieldset.disabled = !visible;
      }
    } else if ((isEr || isPostpartum) && form.elements.messageType.value !== messageType) {
      messageType = form.elements.messageType.value;
      for (const fieldset of form.querySelectorAll("[data-mode]")) {
        fieldset.hidden = fieldset.dataset.mode !== messageType;
        fieldset.disabled = fieldset.hidden;
      }
      if (exampleText) exampleText.textContent = entry.preview(entry.examples[messageType]);
    }
    const values = getValues(form);
    if (caseList) values.cases = caseList.read(values);
    erAids?.update(values);
    if (isEr) syncErExam(form, messageType);
    const invalid = form.querySelector("input:invalid, select:invalid");
    if (entry.calculator) {
      if (invalid) {
        const label = invalid.labels[0].querySelector("span").textContent;
        renderResults({ entries: [], note: `${label}. ${invalid.validationMessage}` });
      } else {
        renderResults(entry.calculator(values));
      }
      return;
    }

    if (isNst) {
      const result = invalid
        ? { title: "Check the entered values", tone: "pending", details: [`${invalid.labels[0].querySelector("span").textContent}. ${invalid.validationMessage}`] }
        : checkNst(values);
      renderNstReview(result);
      const category = result.figoCategory;
      const suggested = category && (category !== "Normal" || result.tone === "met") ? `FIGO ${category}` : "";
      if (appliedAssessment && form.elements.assessment.value !== appliedAssessment) appliedAssessment = "";
      if (appliedAssessment && suggested !== appliedAssessment) {
        form.elements.assessment.value = "";
        values.assessment = "";
        appliedAssessment = "";
      }
      figoButton.hidden = !suggested;
      figoButton.disabled = suggested === values.assessment;
      figoButton.dataset.assessment = suggested;
      figoButton.textContent = figoButton.disabled ? `${suggested} entered`
        : values.assessment ? `Replace assessment with ${suggested}` : `Use ${suggested} in assessment`;
    }

    const ready = entry.ready ? entry.ready(values) : Object.values(values).some(Boolean);
    const secondaryReady = entry.secondary && ["patient", "examTime", "dilation", "effacement", "station", "presentation", "membranes", "fhr"].some(id => values[id]);
    const invalidDraft = (isNst || isEr || isPostpartum || isCtg) && invalid;
    const messages = [ready && !invalidDraft ? entry.preview(values) : "", secondaryReady ? entry.secondary.preview(values) : ""];
    messageOutputs.forEach(({ output, status, button }, index) => {
      output.value = messages[index];
      status.textContent = !isNst && invalidDraft ? `${invalid.labels[0].querySelector("span").textContent}. ${invalid.validationMessage}` : "";
      button.disabled = !messages[index];
    });
  }

  const caseList = isCaseSummary ? bindCaseList(form, update) : null;
  const resetCounter = counter ? bindCounter(form, update) : null;
  const resetTrace = isNst ? bindTracePanel(document.querySelector("#fetal-trace")) : null;
  form.addEventListener("input", update);
  form.addEventListener("change", update);
  form.addEventListener("submit", event => event.preventDefault());
  document.querySelector("#reset-tool").addEventListener("click", () => {
    restoreDefaults(form, entry);
    if (figoStart) form.elements.context.value = "figo";
    caseList?.reset();
    erAids?.reset();
    resetCounter?.();
    resetTrace?.();
    if (formStatus) formStatus.textContent = "";
    update();
  });
  restoreDefaults(form, entry);
  if (figoStart) form.elements.context.value = "figo";
  caseList?.reset();
  update();
}

if (tool) renderTool(tool);
else renderHome();
toolFinder.refreshPins();
