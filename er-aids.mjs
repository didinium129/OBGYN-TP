import { text, select, number, epochDay, dateLabel, daysAtDueDate, datingFromAnchor } from "./tools.mjs";

const datingSources = [
  ["edd", "Charted due date (EDD)"],
  ["lmp", "Last menstrual period (LMP)"],
  ["ultrasound", "Ultrasound"]
];
const basisLabels = { edd: "charted EDD", lmp: "LMP", ultrasound: "ultrasound", art: "assisted reproduction dating" };
const dateInput = (id, label, options) => text(id, label, { type: "date", ...options });
const counts = [
  ["term", "Prior term pregnancies"],
  ["preterm", "Prior preterm pregnancies"],
  ["losses", "Losses (A in TPAL)"],
  ["living", "Living children"]
];
const datingFields = [
  select("dateSource", "Dating input", datingSources, { wide: true }),
  dateInput("asOf", "Assessment date", { wide: true }),
  dateInput("edd", "Charted due date", { when: "edd", wide: true }),
  dateInput("lmp", "First day of LMP", { when: "lmp", wide: true }),
  dateInput("scan", "Ultrasound date", { when: "ultrasound", wide: true }),
  number("scanWeeks", "Weeks at scan", { when: "ultrasound" }),
  number("scanDays", "Days at scan (0–6)", { max: 6, when: "ultrasound" })
];
const scoreFields = [
  select("current", "Current pregnancy?", [["yes", "Yes"], ["no", "No"]], { wide: true }),
  ...counts.map(([id, label]) => number(id, label))
];
const draftFields = [
  number("draftWeeks", "Gestational weeks"),
  number("draftDays", "Additional days (0–6)", { max: 6 }),
  select("draftBasis", "Documented dating basis", [...datingSources, ["art", "Assisted reproduction"]], { wide: true }),
  select("pregnancyLocation", "Documented pregnancy location", [
    ["intrauterine", "Intrauterine"], ["unknown", "Pregnancy of unknown location"]
  ], { wide: true }),
  select("labor", "Documented labor status", [
    "In labor", "In latent labor", "In active labor", "In second stage of labor", "Not in labor"
  ], { wide: true }),
  text("conditions", "Documented diagnoses or modifiers", { type: "textarea", wide: true })
];

const wholeNumber = value => value != null && value !== "" && Number.isSafeInteger(Number(value)) && Number(value) >= 0;
const exactGestation = (weeks, days) => wholeNumber(weeks) && wholeNumber(days) && Number(days) <= 6;
const ageText = (weeks, days) => `${weeks} ${days}/7 weeks`;

function termLabel(weeks) {
  if (weeks < 37) return "Under 37 weeks";
  if (weeks < 39) return "Early term";
  if (weeks < 41) return "Full term";
  if (weeks < 42) return "Late term";
  return "Postterm";
}

export function erDating(values) {
  const { dateSource: source } = values;
  const asOf = epochDay(values.asOf);
  if (!Object.hasOwn(basisLabels, source) || source === "art") return { note: "Choose the dating input from the chart." };
  if (!Number.isFinite(asOf)) return { note: "Enter the assessment date." };

  const anchor = epochDay(values[source === "ultrasound" ? "scan" : source]);
  if (!Number.isFinite(anchor)) return { note: "Enter the date for the selected dating input." };
  if (source === "ultrasound" && anchor > asOf) return { note: "Check the dates. The ultrasound is after the assessment date." };
  if (source === "ultrasound" && !exactGestation(values.scanWeeks, values.scanDays)) {
    return { note: "Enter the documented weeks and days at the scan. Use 0 for an exact week." };
  }

  const anchorAge = source === "edd" ? daysAtDueDate : source === "lmp" ? 0 : 7 * Number(values.scanWeeks) + Number(values.scanDays);
  const { age, due } = datingFromAnchor(asOf, anchor, anchorAge);
  if (age < 0) return { note: "Check the dates. The assessment date gives a negative gestational age." };
  if (!Number.isSafeInteger(age) || Math.abs(due) > 1e8) return { note: "Check the dating inputs." };

  const weeks = Math.floor(age / 7);
  const days = age % 7;
  const edd = dateLabel(due);
  const term = termLabel(weeks);
  return { weeks, days, edd, term, source, asOf: dateLabel(asOf) };
}

export function erObScore(values) {
  if (values.current !== "yes" && values.current !== "no") return { note: "Indicate whether there is a current pregnancy." };
  const entries = counts.map(([id]) => values[id]);
  if (!entries.every(wholeNumber)) return { note: "Enter all four charted counts, including any zeros." };
  const tpal = entries.map(Number);
  const [term, preterm, losses] = tpal;
  const parity = term + preterm;
  const gravidity = parity + losses + Number(values.current === "yes");
  if (!Number.isSafeInteger(gravidity)) return { note: "Check the pregnancy counts." };
  return { score: `G${gravidity}P${parity} (${tpal.join(tpal.some(n => n >= 10) ? "-" : "")})` };
}

export function erAssessment(handoff, values) {
  const { draftWeeks: weeks, draftDays: days, draftBasis: basis } = values;
  const hasAge = weeks || days || basis;
  if (hasAge && !exactGestation(weeks, days)) {
    return { note: "Enter gestational weeks and days. Use 0 for an exact week." };
  }
  const dating = hasAge ? [ageText(Number(weeks), Number(days)), "age of gestation", basisLabels[basis] && `by ${basisLabels[basis]}`]
    .filter(Boolean).join(" ") : "";
  const location = values.pregnancyLocation === "intrauterine" ? "Pregnancy uterine"
    : values.pregnancyLocation === "unknown" ? "Pregnancy of unknown location" : "";
  const pregnancy = [handoff.obScore, location, dating].filter(Boolean).join(" ");
  const findings = [handoff.presentation, values.labor].filter(Boolean).join(" ");
  const conditions = (values.conditions || "").split("\n").map(condition => condition.trim()).filter(Boolean);
  const draft = [pregnancy, ...conditions, findings].filter(Boolean).join("; ").toUpperCase();
  return draft ? { draft } : { note: "Add the available charted findings to build a draft." };
}

function aidMarkup(id, title, guidance, fields, applyLabel, inputMarkup) {
  return `<details class="er-aid" id="er-${id}">
    <summary>${title}</summary>
    <form autocomplete="off">
      <p class="action-status er-aid-guidance">${guidance}</p>
      <div class="fields">${fields.map(inputMarkup).join("")}</div>
      <p class="er-aid-result" role="status"></p>
      <div class="actions">
        <button type="button" class="button" data-use disabled>${applyLabel}</button>
        <span class="action-status" data-applied role="status"></span>
      </div>
    </form>
  </details>`;
}

export function erAidsMarkup(inputMarkup) {
  return `<div class="panel er-aids" id="er-aids" data-form-section="Calculators and draft assessment" tabindex="-1">
    ${aidMarkup("dating", "Gestational age &amp; due date",
      'Use the charted dating. LMP dating assumes a regular 28-day cycle. <a href="https://publications.smfm.org/publications/239-acog-committee-opinion-700-methods-for-estimating-the/" target="_blank" rel="noopener">Dating guidance</a> · <a href="https://publications.smfm.org/publications/148-acog-committee-opinion-579-definition-of-term-pregnancy/" target="_blank" rel="noopener">Term definitions</a>',
      datingFields, "Use dating in draft", inputMarkup)}
    ${aidMarkup("score", "OB score calculator",
      "Use your ward’s TPAL categories from the history. Count twins and other multiples once per pregnancy, and count each living child individually. Enter 0 where applicable.",
      scoreFields, "Use OB score", inputMarkup)}
    ${aidMarkup("draft", "Draft assessment",
      "The draft includes the OB score and presentation from the form. Enter the other documented findings here and review the wording before adding it to the handoff.",
      draftFields, "Use assessment", inputMarkup)}
  </div>`;
}

function connectAid(root, id) {
  const panel = root.querySelector(`#er-${id}`);
  return {
    panel, form: panel.querySelector("form"), output: panel.querySelector(".er-aid-result"),
    button: panel.querySelector("[data-use]"), applied: panel.querySelector("[data-applied]")
  };
}

function updateAid(aid, note, result) {
  const invalid = aid.form.querySelector("input:invalid");
  const content = invalid ? `${invalid.labels[0].textContent}. ${invalid.validationMessage}` : result || note;
  if (aid.output.textContent !== content) aid.output.textContent = content;
  aid.button.disabled = Boolean(invalid || !result);
}

function reveal(panel) {
  panel.open = true;
  const summary = panel.querySelector("summary");
  summary.focus();
  summary.scrollIntoView({ block: "nearest" });
}

export function bindErAids(root, handoffForm, getValues, today) {
  const dating = connectAid(root, "dating");
  const score = connectAid(root, "score");
  const draft = connectAid(root, "draft");
  const aids = [dating, score, draft];
  let dateResult, scoreResult, assessmentResult;
  function update(values) {
    root.hidden = values.messageType !== "endorsement";
    if (root.hidden) return;

    const source = dating.form.elements.dateSource.value;
    for (const label of dating.form.querySelectorAll("[data-when]")) {
      label.hidden = label.dataset.when !== source;
      label.querySelector("input").disabled = label.hidden;
    }
    dateResult = erDating(getValues(dating.form));
    updateAid(dating, dateResult.note, dateResult.edd
      ? `${ageText(dateResult.weeks, dateResult.days)} · ${dateResult.term}\nEDD ${dateResult.edd}` : "");
    scoreResult = erObScore(getValues(score.form));
    updateAid(score, scoreResult.note, scoreResult.score);
    score.button.textContent = values.obScore && values.obScore !== scoreResult.score ? "Replace OB score" : "Use OB score";
    if (values.obScore !== scoreResult.score) score.applied.textContent = "";
    assessmentResult = erAssessment(values, getValues(draft.form));
    updateAid(draft, assessmentResult.note, assessmentResult.draft);
    const applied = Boolean(assessmentResult.draft && values.assessment === assessmentResult.draft);
    draft.button.textContent = applied ? "Assessment added" : values.assessment ? "Replace assessment" : "Use assessment";
    if (applied) draft.button.disabled = true;
  }

  function refresh(event) {
    if (["draftWeeks", "draftDays", "draftBasis"].includes(event.target.name)) draft.applied.textContent = "";
    update(getValues(handoffForm));
  }

  function setHandoffField(name, value) {
    const control = handoffForm.elements.namedItem(name);
    control.value = value;
    control.dispatchEvent(new Event("input", { bubbles: true }));
    return control;
  }

  root.addEventListener("input", refresh);
  root.addEventListener("change", refresh);
  root.addEventListener("submit", event => event.preventDefault());
  handoffForm.querySelector("[data-build-assessment]").addEventListener("click", () => reveal(draft.panel));
  dating.button.addEventListener("click", () => {
    draft.form.elements.draftWeeks.value = dateResult.weeks;
    draft.form.elements.draftDays.value = dateResult.days;
    draft.form.elements.draftBasis.value = dateResult.source;
    draft.applied.textContent = `Dating calculated for ${dateResult.asOf}.`;
    update(getValues(handoffForm));
    reveal(draft.panel);
  });
  score.button.addEventListener("click", () => {
    setHandoffField("obScore", scoreResult.score);
    score.applied.textContent = "OB score added.";
  });
  draft.button.addEventListener("click", () => setHandoffField("assessment", assessmentResult.draft).focus());

  function reset() {
    for (const aid of aids) {
      aid.form.reset();
      aid.panel.open = false;
      aid.applied.textContent = "";
    }
    dating.form.elements.asOf.value = today();
  }

  reset();
  return { update, reset };
}

export function erExamError(field, value) {
  const dilation = field === "dilation";
  const pattern = dilation
    ? /^([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*(?:cm)?(?:\s*dilated)?$/i
    : /^([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*%?(?:\s*effaced)?$/i;
  const entered = Number(pattern.exec(value.trim())?.[1]);
  if (entered < 0 || entered > (dilation ? 10 : 100)) {
    return dilation ? "Check dilation. Enter 0–10 cm." : "Check effacement. Enter 0–100%.";
  }
  return "";
}

export function syncErExam(form, mode) {
  const status = form.querySelector(`#er-exam-${mode}`);
  if (!status) return;
  const prefix = mode === "ie" ? "ie_" : "";
  const errors = [];
  for (const name of ["dilation", "effacement"]) {
    const field = form.elements.namedItem(prefix + name);
    const error = erExamError(name, field.value);
    field.setCustomValidity(error);
    if (error) {
      field.setAttribute("aria-describedby", status.id);
      errors.push(error);
    } else {
      field.removeAttribute("aria-describedby");
    }
  }
  const guidance = errors.join(" ");
  if (status.textContent !== guidance) status.textContent = guidance;
}
