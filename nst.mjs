import { text, select, number, section, patient, assessment, plan, line, block, message, figoGuide, figoRelay, vitalFields } from "./tools.mjs";

const contexts = [["nst", "Antepartum NST"], ["figo", "Intrapartum CTG (FIGO 2015)"]];
const signal = [["verified", "Fetal signal verified"], ["uncertain", "Uncertain or poor-quality signal"]];
const variability = [["usual", "5–25 bpm"], ["low", "Below 5 bpm"], ["high", "Above 25 bpm"],
  ["wave", "Sinusoidal-appearing"], ["uncertain", "Uncertain"]];
const decelerations = [["none", "None observed"], ["early", "Early"], ["variable", "Variable"], ["late", "Late"],
  ["prolonged", "Prolonged"], ["mixed", "Mixed"], ["uncertain", "Uncertain"]];
const repetition = [["isolated", "No repetitive decelerations"], ["other", "Repetitive, early or variable"],
  ["late", "Repetitive, late or prolonged"], ["uncertain", "Uncertain"]];
const present = [["yes", "Yes"], ["no", "No"], ["uncertain", "Uncertain"]];
const observations = [["present", "Present"], ["absent", "Absent"], ["uncertain", "Uncertain"]];

export const nstTool = {
  id: "nst_interpreter",
  title: "NST & CTG Interpreter",
  summary: "Review a paired FHR and TOCO strip, record BVADC findings, and build a TEXTPASS.",
  sections: [
    section("Recording",
      select("context", "Monitoring setting", contexts, { initial: "nst", wide: true }), patient(),
      number("weeks", "Gestational age (completed weeks)", { max: 46 }),
      number("days", "Additional days", { max: 6 }),
      number("duration", "Recording reviewed (minutes)", { min: 1, max: 360, step: "any" }),
      select("signal", "Fetal signal quality", signal),
      text("indication", "Indication / context", { wide: true })),
    { ...section("TEXTPASS details",
      select("greeting", "Greeting", ["Good morning", "Good afternoon", "Good evening"], { initial: "Good morning" }),
      text("tracingTime", "Tracing time", { type: "time" }),
      text("location", "Ward / room"),
      select("includeVitals", "Include vital signs?", [["no", "No"], ["yes", "Yes"]], { initial: "no" })), mode: "figo" },
    { ...section("Vital signs", ...vitalFields()), mode: "figo", when: "relayVitals" },
    section("B · Baseline and V · Variability",
      number("baseline", "Baseline FHR (bpm)", { min: 1, max: 300 }),
      select("variability", "Baseline variability", variability),
      text("baselineWording", "Baseline wording for TEXTPASS", { placeholder: "e.g. 130s", wide: true, when: "figoRelay" })),
    {
      ...section("A · NST accelerations", number("accelCount", "Qualifying accelerations in one 20-minute window", { wide: true })),
      mode: "nst",
      note: "At 24–31 weeks, count rises that peak at least 10 bpm above baseline and last at least 10 seconds from onset to return. From 32 weeks use 15 bpm and 15 seconds. Enter the highest count in one 20-minute window."
    },
    { ...section("A · Intrapartum accelerations", select("accelPresent", "Accelerations observed", observations),
      text("accelerationNotes", "Acceleration wording for TEXTPASS", { placeholder: "e.g. as high as 150s", wide: true })), mode: "figo" },
    {
      ...section("D · Decelerations and C · Contractions", select("decel", "Deceleration pattern", decelerations),
        number("longestDecel", "Longest deceleration (seconds)", { min: 1, when: "decelerations" }),
        number("contractions", "Contractions in 10 minutes", { max: 100 }),
        text("contractionNotes", "Contraction timing / duration", { placeholder: "e.g. q3–4 min, 45–60 sec", wide: true })),
      note: "Use external TOCO to count contractions and compare approximate timing. Strength, exact duration, and resting tone require other observations."
    },
    {
      ...section("FIGO timing details",
        number("variabilityMinutes", "Duration of selected variability pattern (minutes)", { step: "any", when: "alteredVariability" }),
        select("waveConfirmed", "Smooth regular wave, 5–15 bpm, 3–5 cycles/min, absent accelerations", present, { wide: true, when: "wave" }),
        select("repetition", "Deceleration repetition", repetition, { wide: true, when: "decelerations" }),
        number("lowDecelSeconds", "Longest segment below 5 bpm during a deceleration (seconds, 0 if absent)", { wide: true, when: "decelerations" }),
        number("lateRunMinutes", "Repetitive late or prolonged pattern duration (minutes)", { step: "any", when: "lateRun" }),
        select("lateWithLow", "Reduced variability during that pattern", present, { when: "lateRun" })),
      mode: "figo",
      when: "figoTiming",
      note: "Under FIGO, decelerations are repetitive when they accompany more than half of contractions."
    },
    { ...section("IV fluids", text("fluids", "IVF as ordered", { wide: true })), mode: "figo" },
    section("Your assessment and plan", assessment(), plan())
  ],
  ready: values => Object.entries(values).some(([key, value]) => !["context", "greeting", "includeVitals"].includes(key) && value !== ""),
  preview: nstTextpass
};

const label = (options, value) => options.find(([key]) => key === value)?.[1] || "";
const amount = (value, unit) => value === "" || value == null ? "" : `${value} ${unit}`;
const isAltered = value => ["low", "high", "wave"].includes(value);
const hasDecelerations = value => Boolean(value && !["none", "uncertain"].includes(value));
const isKnown = value => Boolean(value && value !== "uncertain");

function nstTextpass(v) {
  const gestation = v.weeks ? `${v.weeks}w${v.days ? " " + v.days + "d" : ""}` : "";
  const varTime = amount(v.variabilityMinutes, "min");
  const varSummary = [label(variability, v.variability), varTime].filter(Boolean).join(" for ");
  const decel = [
    label(decelerations, v.decel),
    label(repetition, v.repetition),
    v.longestDecel ? `longest ${v.longestDecel} sec` : "",
    v.lateRunMinutes ? `repetitive pattern ${v.lateRunMinutes} min` : ""
  ].filter(Boolean).join(", ");
  const contractionSummary = [amount(v.contractions, "in 10 min"), v.contractionNotes].filter(Boolean).join(", ");

  if (v.context === "figo") {
    return figoRelay(v, [
      v.baselineWording || amount(v.baseline, "bpm"),
      v.variability === "usual" ? "moderate" : label(variability, v.variability).toLowerCase(),
      v.accelerationNotes || label(observations, v.accelPresent).toLowerCase(),
      v.decel === "none" ? "none" : decel,
      contractionSummary
    ], v.assessment);
  }

  return message("Antepartum NST TEXTPASS",
    [line("Patient", v.patient), line("Gestational age", gestation), line("Indication / context", v.indication),
      line("Recording reviewed", amount(v.duration, "min")), line("Signal", label(signal, v.signal))].filter(Boolean).join("\n"),
    block("BVADC", line("B · Baseline", amount(v.baseline, "bpm")), line("V · Variability", varSummary),
      line("A · Accelerations", amount(v.accelCount, "qualifying in one 20-min window")), line("D · Decelerations", decel), line("C · Contractions", contractionSummary)),
    block("Assessment and plan", line("Assessment", v.assessment), line("Plan", v.plan)));
}

export function syncNstFields(form) {
  const value = key => form.elements.namedItem(key).value;
  const altered = isAltered(value("variability"));
  const decels = hasDecelerations(value("decel"));
  const conditions = {
    figoRelay: value("context") === "figo",
    relayVitals: value("includeVitals") === "yes",
    decelerations: decels,
    alteredVariability: altered,
    wave: value("variability") === "wave",
    lateRun: decels && value("repetition") === "late",
    figoTiming: altered || decels
  };

  for (const fieldset of form.querySelectorAll("[data-mode]")) {
    const visible = fieldset.dataset.mode === value("context") && (!fieldset.dataset.when || conditions[fieldset.dataset.when]);
    fieldset.hidden = !visible;
    fieldset.disabled = !visible;
  }
  for (const field of form.querySelectorAll(".field[data-when]")) {
    field.hidden = !conditions[field.dataset.when];
    field.querySelector("input, select").disabled = field.hidden;
  }
}

const read = (v, key) => v[key] === "" || v[key] == null ? null : Number(v[key]);
const pending = (...details) => ({ title: "Review incomplete", tone: "pending", details });
const outsideBaseline = value => value != null && (value < 110 || value > 160);

export function checkNst(v) {
  const reviewed = read(v, "duration");
  const longest = read(v, "longestDecel");
  const lowDuringDecel = read(v, "lowDecelSeconds");
  const variabilityMinutes = read(v, "variabilityMinutes");
  const lateRunMinutes = read(v, "lateRunMinutes");
  const notes = [];

  if (v.signal !== "verified") {
    return pending("Confirm a readable fetal signal distinct from the maternal pulse before interpreting the tracing.");
  }
  if (reviewed == null) return pending("Enter how many minutes of the tracing you reviewed.");
  if ([variabilityMinutes, lateRunMinutes, longest == null ? null : longest / 60].some(minutes => minutes != null && minutes > reviewed)
      || (longest != null && lowDuringDecel != null && lowDuringDecel > longest)) {
    return pending("Check the entered durations against the total recording and the longest deceleration.");
  }
  if (v.waveConfirmed === "yes" && v.accelPresent === "present") {
    return pending("A confirmed FIGO sinusoidal pattern has absent accelerations. Recheck the entered pattern and accelerations.");
  }

  if (read(v, "contractions") > 5) {
    notes.push("More than five contractions were entered for one 10-minute window. Review frequency across successive windows.");
  }
  const result = v.context === "figo" ? checkFigo(v, reviewed) : checkAntepartum(v, reviewed);
  return { ...result, tone: notes.length && result.tone === "met" ? "review" : result.tone, details: [...result.details, ...notes] };
}

function checkAntepartum(v, reviewed) {
  const weeks = read(v, "weeks");
  const accelerations = read(v, "accelCount");
  const baseline = read(v, "baseline");
  const longest = read(v, "longestDecel");
  const notes = [];

  if (baseline == null || !isKnown(v.variability) || !isKnown(v.decel)) {
    notes.push("Complete baseline, variability, and deceleration observations for the full NST review.");
  }
  if (outsideBaseline(baseline)) notes.push("Review the baseline FHR outside 110–160 bpm in context.");
  if (isAltered(v.variability)) notes.push("Review the entered variability pattern on the full tracing.");
  if (hasDecelerations(v.decel)) {
    notes.push(longest >= 60
      ? "A deceleration of at least 60 seconds was entered. Flag it for prompt obstetric review."
      : "Review the entered decelerations even if the acceleration criterion is met.");
  }
  if (weeks == null || weeks < 24) return pending("The worksheet applies its acceleration criteria from 24 weeks. Confirm the gestational age.", ...notes);
  const threshold = weeks < 32 ? 10 : 15;
  const criterion = `Count at least two rises peaking ${threshold} bpm or more above baseline and lasting at least ${threshold} seconds from onset to return, in one 20-minute window.`;
  if (reviewed < 20 || accelerations == null) return pending(criterion, "Enter an observed acceleration count and at least 20 minutes of reviewed recording.", ...notes);
  if (accelerations >= 2) return {
    title: "NST acceleration criteria met",
    tone: notes.length ? "review" : "met",
    details: [criterion, "Reactivity is part of the NST review. Confirm baseline, variability, and decelerations as well.", ...notes]
  };
  if (reviewed < 40) return {
    title: "NST acceleration criteria not yet met",
    tone: "pending",
    details: [criterion, "The ACOG nonreactivity criterion uses 40 minutes of observation.", ...notes]
  };
  return {
    title: "NST acceleration criteria unmet after 40 minutes",
    tone: "review",
    details: [criterion, "Review the full tracing with the obstetric team.", ...notes]
  };
}

function checkFigo(v, reviewed) {
  const baseline = read(v, "baseline");
  const variabilityMinutes = read(v, "variabilityMinutes");
  const longest = read(v, "longestDecel");
  const reducedDuringDecel = read(v, "lowDecelSeconds");
  const lateRun = read(v, "lateRunMinutes");
  const pathological = [];

  if (reviewed >= 10 && baseline != null && baseline < 100) pathological.push("Baseline below 100 bpm.");
  if (v.variability === "low" && variabilityMinutes > 50) pathological.push("Baseline variability below 5 bpm for more than 50 minutes.");
  if (v.variability === "high" && variabilityMinutes > 30) pathological.push("Baseline variability above 25 bpm for more than 30 minutes.");
  if (v.variability === "wave" && v.waveConfirmed === "yes" && variabilityMinutes > 30) pathological.push("A confirmed sinusoidal pattern for more than 30 minutes.");
  if (reducedDuringDecel > 180) pathological.push("Variability below 5 bpm for more than 3 minutes during a deceleration.");
  if (longest > 300) pathological.push("A single deceleration longer than 5 minutes.");
  if (v.repetition === "late" && (lateRun > 30 || (v.lateWithLow === "yes" && lateRun >= 20))) {
    pathological.push("Repetitive late or prolonged decelerations reached the FIGO duration threshold.");
  }
  if (pathological.length) return {
    title: "FIGO pathological feature entered", tone: "urgent", figoCategory: "Pathological",
    details: [...pathological, "Seek prompt obstetric review according to your local escalation protocol."]
  };

  if (v.variability === "wave" || longest > 180) {
    return {
      title: "Review the FIGO tracing promptly", tone: "review",
      details: [v.variability === "wave"
        ? "A sinusoidal-appearing pattern needs review of its shape, duration, and accelerations."
        : "A deceleration over 3 minutes is prolonged in FIGO. Review it even below the single-event pathological threshold."]
    };
  }

  const missing = [];
  if (reviewed < 10 || baseline == null) {
    missing.push(baseline != null && baseline < 100
      ? "An FHR below 100 bpm needs prompt review. Confirm the baseline before assigning a FIGO category."
      : "Enter a baseline assessed over a 10-minute interval.");
  }
  if (!isKnown(v.variability) || (isAltered(v.variability) && variabilityMinutes == null)) missing.push("Document baseline variability and its duration when outside 5–25 bpm.");
  if (!isKnown(v.decel)) missing.push("Confirm whether decelerations are present.");
  if (hasDecelerations(v.decel) && (!isKnown(v.repetition) || longest == null || reducedDuringDecel == null)) {
    missing.push("Enter repetition, longest deceleration, and variability during decelerations.");
  }
  if (v.repetition === "late" && (lateRun == null || (lateRun >= 20 && !isKnown(v.lateWithLow)))) {
    missing.push("Enter the length of the repetitive pattern and confirm any associated reduced variability.");
  }
  if (v.decel === "prolonged" && longest != null && longest <= 180) {
    missing.push("Recheck the longest deceleration. FIGO defines a prolonged event as longer than 3 minutes.");
  }
  if (missing.length) return pending(...missing);

  const suspicious = [
    outsideBaseline(baseline) && "Baseline outside 110–160 bpm.",
    v.variability !== "usual" && "Baseline variability outside 5–25 bpm.",
    ["other", "late"].includes(v.repetition) && "Repetitive decelerations entered."
  ].filter(Boolean);
  if (suspicious.length) return { title: "FIGO suspicious features entered", tone: "review", figoCategory: "Suspicious", details: suspicious };
  const needsReview = ["late", "mixed"].includes(v.decel);
  return {
    title: "FIGO normal features entered",
    tone: needsReview ? "review" : "met",
    ...(needsReview ? {} : { figoCategory: "Normal" }),
    details: ["The entered baseline, variability, and repetition findings meet the normal criteria in FIGO Table 1.",
      ...(needsReview ? ["Review the timing and significance of the observed decelerations."] : [])]
  };
}

export const nstReferences = `<details class="panel nst-reference">
  <summary>BVADC, VEAL CHOPS and criteria</summary>
  <p><strong>BVADC</strong> means Baseline, Variability, Accelerations, Decelerations, and Contractions. Verify the fetal signal before you start.</p>
  <ul class="guide-list">
    <li>Estimate the baseline in a 10-minute interval, excluding transient rises and dips.</li>
    <li>Assess variability by looking at the width of the oscillations in one-minute segments.</li>
    <li>For a rise or dip, note its onset, peak or nadir, and return to baseline. Compare these times with the TOCO trace.</li>
    <li>Count contractions in a 10-minute window and describe the pattern.</li>
  </ul>
  <dl class="mnemonic">
    <div><dt>V · Variable</dt><dd>C · Cord compression is a common association.</dd></div>
    <div><dt>E · Early</dt><dd>H · Head compression, with the dip mirroring the contraction.</dd></div>
    <div><dt>A · Accelerations</dt><dd>O · “Okay” is the memory cue. Interpret the whole tracing.</dd></div>
    <div><dt>L · Late</dt><dd>P · Placental oxygen transfer can be impaired. The dip lags the contraction.</dd></div>
    <div><dt>S · Sinusoidal</dt><dd>S · Severe fetal anemia is one association.</dd></div>
  </dl>
  <p>These are teaching associations. Confirm the pattern and its significance from the complete tracing.</p>
  <p><strong>Antepartum NST.</strong> The ACOG acceleration check uses two qualifying events in one 20-minute window. At 24–31 weeks use 10 bpm for 10 seconds. From 32 weeks use 15 bpm for 15 seconds. Insufficient accelerations after 40 minutes need clinical review.</p>
  <p><strong>Intrapartum FIGO.</strong> Normal features include a 110–160 bpm baseline, bandwidth of 5–25 bpm, and no repetitive decelerations. The worksheet checks pathological features using FIGO Table 1 and its duration definitions. Clinical interpretation includes the full tracing and context.</p>
  <ul class="source-list">
    <li><a href="https://pubmed.ncbi.nlm.nih.gov/34011889/" target="_blank" rel="noopener noreferrer">ACOG Practice Bulletin 229 · Antepartum Fetal Surveillance</a></li>
    <li><a href="${figoGuide}" target="_blank" rel="noopener noreferrer">FIGO 2015 · Intrapartum cardiotocography</a></li>
  </ul>
</details>`;
