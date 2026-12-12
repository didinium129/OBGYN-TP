const text = (id, label, options = {}) => ({ id, label, ...options });
const area = (id, label) => text(id, label, { type: "textarea", wide: true });
const select = (id, label, choices, options = {}) => text(id, label, { type: "select", choices, ...options });
const number = (id, label, options = {}) => text(id, label, { type: "number", min: 0, ...options });
const section = (title, ...fields) => ({ title, fields });
const patient = () => text("patient", "Patient name or approved identifier", { wide: true, autocomplete: "off" });
const age = () => number("age", "Age", { max: 130 });
const sex = () => select("sex", "Sex", ["Female", "Male", "Intersex", "Unknown"]);
const assessment = () => area("assessment", "Assessment");
const plan = () => area("plan", "Plan");
const dob = (id, label, options = {}) => text(id, label, { type: "date", ...options });

export { text, select, number, section, patient, assessment, plan, line, block, message, boldHeading };

function line(label, value) {
  return value ? `${label}: ${value}` : "";
}

function block(title, ...lines) {
  const nonempty = lines.filter(Boolean);
  return nonempty.length ? [title, ...nonempty].join("\n") : "";
}

function message(...blocks) {
  return blocks.filter(Boolean).join("\n\n");
}

function patientDetails(values) {
  return block("Patient details", line("Patient", values.patient), line("Age", values.age), line("Sex", values.sex),
    line("Civil status", values.civil), line("Address", values.address), line("Location", values.location));
}

function clinicalPlan(values) {
  return block("Assessment and plan", line("Assessment", values.assessment), line("Plan", values.plan));
}

const transfer = {
  id: "transfer", title: "Transfer Update", icon: "⇄",
  summary: "Send a concise update on patient movement between units.",
  sections: [
    section("Patient and status", patient(),
      select("status", "Transfer status", ["Preparing for transfer", "En route", "Arrived"], { wide: true })),
    section("Transfer route", text("from", "Sending unit", { placeholder: "e.g. Labor room" }), text("fromRoom", "Sending room or bed"),
      text("to", "Receiving unit", { placeholder: "e.g. OB ward" }), text("toRoom", "Receiving room or bed"), area("note", "Additional instructions"))
  ],
  preview: values => message("Transfer update",
    [line("Patient", values.patient), line("Status", values.status), line("From", [values.from, values.fromRoom].filter(Boolean).join(" · ")),
      line("To", [values.to, values.toRoom].filter(Boolean).join(" · ")), line("Notes", values.note)].filter(Boolean).join("\n"))
};

function internalExam(values) {
  return block("Internal examination / baby watch", line("Examination time", values.examTime),
    line("Dilation (cm)", values.dilation), line("Effacement (%)", values.effacement), line("Station", values.station),
    line("Presentation", values.presentation), line("Membranes", values.membranes), line("Fetal heart rate (bpm)", values.fhr));
}

const nicu = {
  id: "nicu", title: "NICU Endorsement", icon: "♡",
  summary: "Prepare a maternal–neonatal handoff and a separate baby watch update.",
  sections: [
    section("Maternal details", patient(), age(), text("civil", "Civil status"), text("location", "Ward / room"),
      text("consultant", "Consultant"), text("accommodation", "Accommodation"), text("address", "Address")),
    section("Pregnancy and clinical findings", area("concern", "Chief complaint"), text("obScore", "OB score", { placeholder: "e.g. G2P1" }),
      text("aog", "Age of gestation", { placeholder: "e.g. 38 weeks 2 days" }), text("basis", "Dating basis"),
      text("labor", "Labor status"), area("history", "Obstetric history and maternal risk factors"),
      number("fundal", "Fundal height (cm)"), number("weight", "Estimated fetal weight (g)"), area("diagnoses", "Additional diagnoses")),
    section("Maternal screening", select("abo", "ABO blood group", ["A", "B", "AB", "O", "Unknown"]),
      select("rh", "Rh type", ["Positive", "Negative", "Unknown"]), text("hbsag", "HBsAg"), text("rpr", "RPR"), area("labs", "Other labs")),
    section("Internal examination / baby watch", text("examTime", "Examination time", { type: "time" }),
      number("dilation", "Dilation (cm)", { max: 10, step: ".1" }), number("effacement", "Effacement (%)", { max: 100 }),
      text("station", "Station"), text("presentation", "Presentation"),
      select("membranes", "Bag of waters", ["Intact", "Ruptured", "Unknown"]), number("fhr", "Fetal heart rate (bpm)")),
    section("Assessment and plan", assessment(), plan())
  ],
  preview: values => message("OB–NICU endorsement", patientDetails(values),
    block("Care team", line("Consultant", values.consultant), line("Accommodation", values.accommodation)),
    block("Pregnancy and clinical findings", line("Chief complaint", values.concern),
      line("Pregnancy summary", [values.obScore, values.aog, values.basis, values.presentation, values.labor].filter(Boolean).join(" · ")),
      line("History and risk factors", values.history), line("Additional diagnoses", values.diagnoses),
      line("Fundal height (cm)", values.fundal), line("Estimated fetal weight (g)", values.weight)),
    block("Screening", line("ABO", values.abo), line("Rh", values.rh), line("HBsAg", values.hbsag), line("RPR", values.rpr), line("Other labs", values.labs)),
    internalExam(values), clinicalPlan(values)),
  secondary: {
    title: "Baby watch update",
    preview: values => message("Baby watch update", line("Patient", values.patient), internalExam(values))
  }
};

export const figoGuide = "https://repository.uantwerpen.be/docman/irua/75353c/140157.pdf#page=10";
const baselineRanges = ["Below 110 bpm", "110s", "120s", "130s", "140s", "150s", "160s", "Above 169 bpm"];

export function figoRelay(v, observations, interpretation) {
  const opening = `${v.greeting || "Good morning"}, docs! Respectfully relaying the latest tracing${v.patient ? " of px " + boldHeading(v.patient) : ""}${v.tracingTime ? " as of " + relayTime(v.tracingTime) : ""}${v.location ? " here at " + v.location : ""}:`;
  const tracing = ["𝗕", "𝗩", "𝗔", "𝗗", "𝗖"].map((letter, index) => observations[index] ? `${letter} ${observations[index]}` : "")
    .filter(Boolean).join("\n");
  const vitals = v.includeVitals === "yes" ? relayVitals(v) : "";
  return message(opening, tracing, block("𝗩𝗦:", vitals), block("𝗜𝗩𝗙:", v.fluids),
    block("𝗔𝘀𝘀𝗲𝘀𝘀𝗺𝗲𝗻𝘁:", interpretation), block("𝗣𝗹𝗮𝗻:", v.plan), "Thank you Docs!");
}

const ctg = {
  id: "ctg", title: "CTG / NST Tracking", icon: "∿",
  summary: "Send a quick BVADC and FIGO TEXTPASS with optional vital signs.",
  sections: [
    section("Patient and tracing",
      select("messageType", "Message type", [["quick", "Quick BVADC + FIGO"], ["detailed", "Detailed CTG / NST relay"]], { initial: "quick", wide: true }),
      patient(), text("location", "Ward / room"), text("tracingTime", "Tracing time", { type: "time" })),
    { ...section("BVADC",
      select("quickBaseline", "B · Baseline range", baselineRanges),
      number("exactBaseline", "B · Exact baseline (overrides range)", { min: 1, max: 300, placeholder: "bpm, optional" }),
      select("quickVariability", "V · Variability", [["moderate", "Moderate (5–25 bpm)"], ["reduced", "Reduced (below 5 bpm)"],
        ["increased", "Increased (above 25 bpm)"], ["absent", "Absent"], ["sinusoidal-appearing", "Sinusoidal-appearing"], ["uncertain", "Uncertain"]]),
      select("quickAccelerations", "A · Accelerations", [["none", "None observed"], ["present", "Present"],
        ...["140s", "150s", "160s", "170s", "180s"].map(peak => [`as high as ${peak}`, `As high as ${peak}`])]),
      select("quickDecelerations", "D · Decelerations", [["none", "None observed"], ["early", "Early"], ["variable", "Variable"],
        ["late", "Late"], ["prolonged", "Prolonged"], ["mixed", "Mixed"], ["uncertain", "Uncertain"]]),
      select("contractionStrength", "C · Observed contraction strength", ["Mild", "Moderate", "Strong"]),
      select("contractionTiming", "C · Contraction timing", ["every 2–3 minutes", "every 3–5 minutes", "every 5–9 minutes", "irregular", "none observed"]),
      text("contractionWording", "C · Custom contraction wording", { wide: true, placeholder: "e.g. Strong, every 5–9 minutes" })), mode: "quick" },
    {
      ...section("FIGO and relay options",
        select("figo", "Reviewed FIGO classification", ["FIGO Normal", "FIGO Suspicious", "FIGO Pathological", "FIGO review pending"], { wide: true }),
        select("includeVitals", "Include vital signs?", [["no", "No"], ["yes", "Yes"]], { initial: "no" }),
        select("greeting", "Greeting", ["Good morning", "Good afternoon", "Good evening"], { initial: "Good morning" })),
      mode: "quick",
      note: 'Choose the category you confirmed on the tracing. <a href="./#tool=nst_interpreter&mode=figo" target="_blank" rel="noopener">Check FIGO criteria</a>',
      help: [
        ["Normal", "Baseline 110–160 bpm, variability 5–25 bpm, and no repetitive decelerations."],
        ["Suspicious", "At least one normal feature is missing and no pathological feature is present."],
        ["Pathological", "At least one pathological feature, such as a baseline below 100 bpm or a single prolonged deceleration over 5 minutes. Use Table 1 and the detailed criteria for variability and repetitive decelerations."],
        ["Reference", `<a href="${figoGuide}" target="_blank" rel="noopener">FIGO consensus guideline, Table 1</a>`]
      ]
    },
    { ...section("Tracing observations",
      number("baseline", "Baseline FHR (bpm)"), select("variability", "Variability", ["Absent", "Minimal", "Moderate", "Marked", "Indeterminate"]),
      text("accelerations", "Accelerations"), text("decelerations", "Decelerations"), area("contractions", "Contraction pattern")), mode: "detailed" },
    { ...section("Sidedrip", text("sidedrip", "Sidedrip")), mode: "detailed" },
    { ...section("Vital signs", ...vitalFields()), when: "ctgVitals" },
    section("IV fluids", text("fluids", "IVF as ordered", { wide: true })),
    section("Assessment and plan", assessment(), plan())
  ],
  ready: values => Object.entries(values).some(([key, value]) => !["messageType", "greeting", "includeVitals"].includes(key) && value),
  preview: values => values.messageType === "quick" ? figoRelay(values, [
    values.exactBaseline ? values.exactBaseline + " bpm" : values.quickBaseline,
    values.quickVariability, values.quickAccelerations, values.quickDecelerations,
    values.contractionWording || [values.contractionStrength, values.contractionTiming].filter(Boolean).join(", ")
  ], [values.figo, values.assessment].filter(Boolean).join("\n")) : message("CTG / NST relay", patientDetails(values),
    block("Tracing", line("Time", values.tracingTime), line("Baseline FHR (bpm)", values.baseline), line("Variability", values.variability),
      line("Accelerations", values.accelerations), line("Decelerations", values.decelerations), line("Contractions", values.contractions)),
    block("Supportive care and vitals", line("IV fluids", values.fluids), line("Sidedrip", values.sidedrip), line("Oxygen support", values.oxygen),
      line("BP (mmHg)", values.bp), line("Pulse (bpm)", values.pulse), line("Respiratory rate (/min)", values.rr),
      line("Temperature (°C)", values.temp), line("SpO₂ (%)", values.spo2)), clinicalPlan(values))
};

function clockAt(minutes) {
  const dayMinute = minutes % 1440;
  const hour = Math.floor(dayMinute / 60);
  const timestamp = `${hour % 12 || 12}:${String(dayMinute % 60).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
  return minutes >= 1440 ? timestamp + " (next day)" : timestamp;
}

export function relayTime(value, compact = false) {
  if (!value) return "";
  const [hours, minutes] = value.split(":").map(Number);
  const formatted = clockAt(hours * 60 + minutes);
  return compact ? formatted.replace(" ", "") : formatted;
}

export function vitalFields() {
  return [
    text("bp", "BP (mmHg)", { placeholder: "e.g. 120/80" }),
    number("temp", "Temperature (°C)", { step: ".1" }),
    number("pulse", "Pulse (bpm)"), number("rr", "Respiratory rate (/min)"),
    number("spo2", "SpO₂ (%)", { max: 100, step: "any" }),
    text("oxygen", "Oxygen support", { placeholder: "e.g. 2 LPM via NC" })
  ];
}

export function relayVitals(v) {
  const oxygen = [v.spo2 ? v.spo2 + "%" : "", v.oxygen].filter(Boolean).join(" at ");
  return [["BP", v.bp], ["T", v.temp], ["P", v.pulse], ["R", v.rr], ["O", oxygen]]
    .filter(([, value]) => value).map(([label, value]) => `${label} ${value}`).join("\n");
}

const postopFindings = [
  ["headache", "Headache", "headache"],
  ["nausea", "Nausea/vomiting", "nausea/vomiting"],
  ["breathlessness", "DOB/SOB", "DOB/SOB"],
  ["bleeding", "Active vaginal bleeding", "active vaginal bleeding"],
  ["uterus", "Well contracted uterus", "well contracted uterus"],
  ["pain", "Post-op site pain", "post op site pain"]
];

function postopRelay(v) {
  const opening = `Respectfully sending the latest VS${v.patient ? " of px " + v.patient : ""}${v.location ? " here at " + v.location : ""}${v.relayTime ? " as of " + relayTime(v.relayTime, true) : ""}`;
  const findings = postopFindings.filter(([id]) => v[id] === "+" || v[id] === "-")
    .map(([id, , label]) => `(${v[id]}) ${label}`).join("\n");
  return message(opening, [v.patient, v.procedure].filter(Boolean).join("\n"),
    [relayVitals(v), line("UO", v.urine)].filter(Boolean).join("\n"), findings, line("IVF", v.fluids), "Thank you, docs!");
}

const postpartum = {
  id: "postpartum_monitoring", title: "Postpartum Monitoring", icon: "◷",
  summary: "Send a post-op vital signs TEXTPASS or create a timed postpartum monitoring sheet.",
  sections: [
    section("Monitoring details",
      select("messageType", "Message type", [["postop", "Post-op TEXTPASS"], ["sheet", "15-minute monitoring sheet"]], { initial: "postop", wide: true }),
      patient(), text("location", "Ward / room")),
    { ...section("Post-op status", text("relayTime", "Vital signs time", { type: "time" }),
      text("procedure", "Post-op status", { placeholder: "e.g. s/p CS" })), mode: "postop" },
    { ...section("Vital signs and urine output", ...vitalFields(),
      text("urine", "Urine output", { placeholder: "Include the unit", wide: true })), mode: "postop" },
    { ...section("Post-op findings", ...postopFindings.map(([id, label]) =>
      select(id, label, [["-", "Absent (−)"], ["+", "Present (+)"]]))), mode: "postop" },
    { ...section("IV fluids", area("fluids", "IVF as ordered")), mode: "postop" },
    { ...section("Timed sheet", text("start", "Start time", { type: "time", initial: "now" }),
      area("note", "Monitoring notes")), mode: "sheet" }
  ],
  ready: values => values.messageType === "postop"
    ? Object.entries(values).some(([key, value]) => key !== "messageType" && value)
    : Boolean(values.start),
  preview: values => {
    if (values.messageType === "postop") return postopRelay(values);
    const [hours, minutes] = values.start.split(":").map(Number);
    const firstMinute = hours * 60 + minutes;
    const entries = Array.from({ length: 9 }, (_, index) => {
      return `${clockAt(firstMinute + index * 15)}\nBP: \nPulse: \nRespiratory rate: \nTemperature: \nSpO₂: `;
    });
    return message("Postpartum monitoring", patientDetails(values), line("Notes", values.note), ...entries);
  }
};

const textpass = {
  id: "textpass", title: "TEXTPASS", icon: "▤",
  summary: "Format a structured patient endorsement for the receiving team.",
  sections: [
    section("Opening and patient details", text("opening", "Opening line", { wide: true, placeholder: "e.g. Endorsing the following patient" }),
      patient(), age(), sex(), text("civil", "Civil status"), text("location", "Ward / room"), text("address", "Address", { wide: true })),
    section("Presentation", area("concern", "Chief complaint"), area("hpi", "History of present illness"),
      text("nature", "Nature of injury"), text("place", "Place of injury"), dob("date", "Date of injury"),
      text("time", "Time of injury", { type: "time" })),
    section("Relevant history", area("medical", "Past medical history"), area("family", "Family history"),
      area("social", "Personal and social history"), area("ob", "Obstetric history")),
    section("Exam, assessment and plan", area("exam", "Physical exam"), assessment(), plan())
  ],
  preview: values => message(values.opening || "Patient endorsement", patientDetails(values),
    block("Presentation", line("Chief complaint", values.concern), line("History of present illness", values.hpi),
      line("Nature of injury", values.nature), line("Place of injury", values.place), line("Date of injury", values.date), line("Time of injury", values.time)),
    block("Relevant history", line("Medical", values.medical), line("Family", values.family), line("Personal and social", values.social), line("Obstetric", values.ob)),
    line("Physical exam", values.exam), clinicalPlan(values))
};

const boldHeading = value => value.replace(/[A-Z]/g, letter => String.fromCodePoint(0x1D400 + letter.charCodeAt(0) - 65));

function boldUnit(value) {
  return value.toUpperCase().replace(/[A-Z0-9]/g, character => {
    const code = character.charCodeAt(0);
    return String.fromCodePoint(code >= 65 ? 0x1D5D4 + code - 65 : 0x1D7EC + code - 48);
  });
}

function examinationFields(prefix = "") {
  return [
    text(prefix + "dilation", "Cervical dilation", { placeholder: "e.g. 5 cm or Fully" }),
    text(prefix + "effacement", "Effacement", { placeholder: "e.g. 80% or Fully" }),
    text(prefix + "station", "Station", { placeholder: "e.g. -1" }),
    text(prefix + "presentation", "Presentation", { placeholder: "e.g. Cephalic" }),
    text(prefix + "membranes", "Bag of waters", { placeholder: "e.g. Intact BOW or RBOW" })
  ];
}

const examinationHelp = [
  ["Dilation and effacement", "Enter the measured dilation in cm (0–10) and effacement as a percentage (0–100). Fully also works when recorded."],
  ["Station and presentation", "Use the signed station, such as -1 or +2, and the documented presentation, such as Cephalic."],
  ["Bag of waters", "Use the recorded membrane status, such as Intact BOW or RBOW."]
];

function examinationLines(values, prefix = "") {
  const dilation = values[prefix + "dilation"];
  const effacement = values[prefix + "effacement"];
  const centimeters = /^(\d+(?:\.\d+)?)(?:\s*cm)?$/i.exec(dilation ?? "")?.[1];
  const percent = /^(\d+(?:\.\d+)?)(?:\s*%)?$/.exec(effacement ?? "")?.[1];
  return [
    centimeters ? `${centimeters} cm dilated` : dilation,
    percent ? `${percent}% effaced` : effacement,
    line("St", values[prefix + "station"]), values[prefix + "presentation"], values[prefix + "membranes"]
  ].filter(Boolean).join("\n");
}

function erTextpass(v) {
  const ageSex = [v.age, v.sex].filter(Boolean).join("/");
  const observations = [
    line("FH", v.fundal && `${v.fundal} cm`),
    line("FHB", v.fhr && `${v.fhr} bpm`),
    examinationLines(v)
  ].filter(Boolean).join("\n");
  const labResults = [line("BT", v.bloodType), line("HbsAg", v.hbsag), line("RPR", v.rpr), line("Lab test", v.labTest)].filter(Boolean);
  if (labResults.length && !v.labTest) labResults.push("Lab test:");
  const obHistory = [line(boldHeading("OB SCORE"), v.obScore), v.history].filter(Boolean).join("\n");

  return message(
    block(boldHeading("PATIENT INFO"), line("Name", v.patient), line("Age/CS", [ageSex, v.civil].filter(Boolean).join(", ")),
      line("Accommodation", v.accommodation), line("Address", v.address)),
    block(boldHeading("CHIEF COMPLAINT"), v.concern),
    obHistory,
    block(boldHeading("MATERNAL RISK FACTORS") + ":", v.riskFactors),
    labResults.join("\n"), observations,
    block(boldHeading("ASSESSMENT"), v.assessment), block(boldHeading("PLAN"), v.plan)
  );
}

function ieUpdate(v) {
  let heading = "IE update";
  if (v.ieTime) {
    const [hours, minutes] = v.ieTime.split(":");
    const hour = Number(hours);
    heading = `IE as of ${hour % 12 || 12}:${minutes}${hour < 12 ? "AM" : "PM"}`;
  }
  return message(
    [heading, line("Unit", v.ieUnit)].filter(Boolean).join("\n"),
    [v.patient, examinationLines(v, "ie_")].filter(Boolean).join("\n")
  );
}

function wheelingNotice(v) {
  return [
    `🚑💨 ${v.greeting || "Good morning"}, Docs.`,
    `Patient ${v.patient} is now wheeling in from ${boldUnit(v.from)} ➤ ${boldUnit(v.to)}.`,
    "Thank you, Docs."
  ].join("\n");
}

const erEndorsement = {
  id: "er_endorsement", title: "ER Endorsement",
  summary: "Format an OB ER TEXTPASS, send an IE update, or draft a wheeling-in notice.",
  sections: [
    { ...section("Message format",
      select("messageType", "Message type", [["endorsement", "ER TEXTPASS"], ["ie", "IE update"], ["wheeling", "Wheeling in"]],
        { initial: "endorsement", wide: true }),
      patient()), help: [
      ["Message type", "Choose ER TEXTPASS for a full handoff, IE update for exam findings, or Wheeling in for patient movement."],
      ["Patient", "Use the patient name or approved identifier your ward uses for handoffs."]
    ] },
    { ...section("Patient details", age(), select("sex", "Sex", [["F", "Female (F)"], ["M", "Male (M)"], ["X", "Other (X)"]]),
      text("civil", "Civil status"), text("accommodation", "Accommodation", { placeholder: "e.g. Service" }),
      text("address", "Address", { wide: true })), mode: "endorsement", help: [
      ["Age/CS", "Enter age in years, select the recorded sex, and enter civil status. The message combines them, for example 28/F, Married."],
      ["Accommodation and address", "Enter the recorded accommodation, such as Service, and the address used for the handoff."]
    ] },
    { ...section("Complaint and obstetric history", area("concern", "Chief complaint"),
      text("obScore", "OB score", { wide: true, placeholder: "e.g. G2P1 (1001)" }),
      area("history", "Obstetric history"), area("riskFactors", "Maternal risk factors")), mode: "endorsement", help: [
      ["Chief complaint and OB score", "Enter the reason for coming in, such as labor pains. Copy the recorded OB score or calculate it in the OB score panel above."],
      ["Obstetric history", "Use one line per pregnancy. Include the year, gestational age, outcome, and delivery details when known. Label the current pregnancy."],
      ["Maternal risk factors", "List the documented maternal risk factors, one per line if helpful."]
    ] },
    { ...section("Screening and labs", text("bloodType", "Blood type (BT)"), text("hbsag", "HBsAg"), text("rpr", "RPR"),
      area("labTest", "Lab test")), mode: "endorsement", help: [
      ["Blood type", "Enter the ABO and Rh result as recorded, such as O+."],
      ["HBsAg, RPR, and other labs", "Use the wording from the lab report. For additional tests, enter the test name and the available result or status."]
    ] },
    { ...section("Examination", number("fundal", "Fundal height (cm)", { step: ".1" }), number("fhr", "Fetal heart rate (bpm)"),
      ...examinationFields()), mode: "endorsement", help: [
      ["FH and FHB", "Enter just the numbers for fundal height and fetal heart rate. The message adds cm and bpm. For tracing interpretation, open the <a href=\"./#tool=nst_interpreter\" target=\"_blank\" rel=\"noopener\">NST &amp; CTG Interpreter</a>."],
      ...examinationHelp
    ] },
    { ...section("Assessment and plan", assessment(), plan()), mode: "endorsement", help: [
      ["Assessment", "Enter the documented impression. Include gestational age and dating basis, presentation, and labor status when recorded."],
      ["Plan", "Enter the agreed next step or receiving service."]
    ] },
    { ...section("IE findings", text("ieTime", "Examination time", { type: "time" }),
      text("ieUnit", "Unit", { placeholder: "e.g. ER or LR" }),
      ...examinationFields("ie_")), mode: "ie", help: [
      ["Examination time and unit", "Enter the time the exam was performed and the unit if useful, such as ER or LR. A time of 00:46 appears as 12:46AM."],
      ...examinationHelp
    ] },
    { ...section("Wheeling route", select("greeting", "Greeting", ["Good morning", "Good afternoon", "Good evening"],
      { initial: "Good morning", wide: true }), text("from", "From unit", { placeholder: "e.g. ER or LR" }),
      text("to", "To unit", { placeholder: "e.g. SGW" })), mode: "wheeling", help: [
      ["Greeting", "Pick the greeting you want the receiving team to see."],
      ["From unit and To unit", "Enter the sending and receiving units, such as ER and SGW. The message formats the route in bold."]
    ] }
  ],
  examples: {
    endorsement: {
      messageType: "endorsement", patient: "SAMPLE, PATIENT", age: "28", sex: "F", civil: "Married",
      accommodation: "Service", address: "Example District", concern: "LABOR PAINS",
      obScore: "G2P1 (1001)", history: "G1 - 2021, Term, NSVD, Example Hospital\nG2 - Current pregnancy",
      riskFactors: "None reported", bloodType: "O+", hbsag: "NR", rpr: "NR",
      fundal: "32", fhr: "142", dilation: "Fully", effacement: "Fully", station: "0", presentation: "Cephalic", membranes: "RBOW",
      assessment: "G2P1 (1001) PREGNANCY UTERINE 38 2/7 WEEKS BY LMP; CEPHALIC IN LABOR",
      plan: "FOR OB TEAM REVIEW"
    },
    ie: {
      messageType: "ie", patient: "SAMPLE PATIENT", ieTime: "07:25", ieUnit: "LR", ie_dilation: "6", ie_effacement: "70",
      ie_station: "-1", ie_presentation: "Cephalic", ie_membranes: "Intact BOW"
    },
    wheeling: { messageType: "wheeling", patient: "SAMPLE PATIENT", greeting: "Good morning", from: "ER", to: "SGW" }
  },
  ready: values => values.messageType === "wheeling"
    ? Boolean(values.patient && values.from && values.to)
    : Object.entries(values).some(([key, value]) => key !== "messageType" && value),
  preview: values => {
    if (values.messageType === "ie") return ieUpdate(values);
    if (values.messageType === "wheeling") return wheelingNotice(values);
    return erTextpass(values);
  }
};

export const erCaseSummary = {
  id: "er_case_summary", title: "ER Case Summary",
  summary: "Combine several ER cases into one short TEXTPASS.",
  sections: [
    section("Report period",
      dob("reportDate", "Date", { initial: "today" }),
      text("shift", "Shift or time covered", { placeholder: "e.g. 7 AM–7 PM" }))
  ],
  caseFields: [
    patient(),
    text("ob", "OB score and AOG", { wide: true, placeholder: "e.g. G2P1 (1001), 39 3/7 weeks" }),
    text("concern", "Chief complaint", { wide: true }),
    area("findings", "Key findings"),
    assessment(),
    area("disposition", "Plan, disposition or pending items")
  ],
  preview(values) {
    const cases = values.cases.filter(entry => Object.values(entry).some(Boolean));
    if (!cases.length) return "";
    const day = epochDay(values.reportDate);
    const period = [Number.isFinite(day) ? dateLabel(day) : "", values.shift].filter(Boolean).join(" · ");
    const heading = [boldHeading("ER CASE SUMMARY"), period, `Total cases: ${cases.length}`].filter(Boolean).join("\n");
    return message(heading, ...cases.map((entry, index) => {
      const label = [entry.patient || "Case", entry.ob].filter(Boolean).join(" — ");
      return [`${index + 1}. ${label}`, line("CC", entry.concern), line("Findings", entry.findings),
        line("Assessment", entry.assessment), line("Plan / disposition", entry.disposition)].filter(Boolean).join("\n");
    }));
  }
};

const preread = {
  id: "preread", title: "Radiology Pre-read", icon: "⊞",
  summary: "Draft an imaging pre-read request with the relevant clinical context.",
  sections: [
    section("Requesting team", text("name", "Your name"), text("role", "Designation"), text("department", "Department", { wide: true })),
    section("Imaging and patient details", text("study", "Modality and body part", { wide: true, placeholder: "e.g. Chest radiograph" }),
      dob("studyDate", "Date taken"), text("location", "Ward / floor"), patient(), age(), sex()),
    section("Clinical context", area("concern", "Chief complaint"), area("diagnosis", "Working diagnosis"),
      area("question", "Clinical question"), area("history", "Pertinent history"), area("exam", "Pertinent physical exam"))
  ],
  preview: values => message("Radiology pre-read request",
    block("Requesting team", line("Name", values.name), line("Designation", values.role), line("Department", values.department)),
    block("Imaging", line("Study", values.study), line("Date taken", values.studyDate)),
    patientDetails(values), block("Clinical context", line("Chief complaint", values.concern), line("Working diagnosis", values.diagnosis),
      line("Clinical question", values.question), line("Pertinent history", values.history), line("Pertinent physical exam", values.exam)))
};

const wheel = {
  id: "ob_wheels", title: "OB Wheels", icon: "◉",
  summary: "Estimate gestational age and due dates from LMP or ultrasound.",
  calculator: pregnancyDates,
  sections: [
    section("Dating dates", dob("asOf", "Calculate as of", { initial: "today" }), dob("lmp", "First day of last menstrual period")),
    section("Ultrasound dating", dob("scan", "Ultrasound date", { wide: true }),
      number("weeks", "Gestational weeks at ultrasound", { max: 45 }), number("days", "Additional days (0–6)", { max: 6 }))
  ]
};

const flow = {
  id: "flow_rate", title: "IV Flow Rate Calculator", icon: "≈",
  summary: "Convert an existing IV order into pump and gravity drip rates.",
  calculator: ivRates,
  sections: [
    section("Ordered rate", number("rate", "Ordered rate", { min: .0001, step: "any" }),
      select("unit", "Order units", [
        ["mlhr", "mL/hr"], ["mlday", "mL/day"], ["hoursPerLiter", "Hours per 1 L"],
        ["macroGtt", "Macroset drops/min"], ["microGtt", "Microset drops/min"],
        ["macroSec", "Macroset seconds/drop"], ["microSec", "Microset seconds/drop"]
      ], { initial: "mlhr" }), number("bag", "Bag volume (mL)", { min: 1, initial: "1000" })),
    section("Tubing drop factors", number("macro", "Macroset (drops/mL)", { min: 1, initial: "15" }),
      number("micro", "Microset (drops/mL)", { min: 1, initial: "60" }))
  ]
};

const bmi = {
  id: "bmi", title: "BMI & Height Converter",
  summary: "Convert feet and inches to centimeters and calculate BMI from weight in kilograms.",
  calculator: bodyMassIndex,
  sections: [
    {
      ...section("Measurements",
        select("heightUnit", "Height unit", [["ft", "Feet and inches"], ["cm", "Centimeters"]], { initial: "ft", wide: true }),
        text("heightFtIn", "Height in feet and inches", { placeholder: "e.g. 5’5 or 5 ft 5 in", when: "ft", wide: true }),
        number("heightCm", "Height (cm)", { placeholder: "e.g. 165.1", step: "any", when: "cm", wide: true }),
        number("weight", "Weight (kg)", { placeholder: "Optional for height conversion", step: "any", wide: true })),
      help: [
        ["Feet and inches", "5’5 means 5 feet and 5 inches. Enter it as shown, or type 5 ft 5 in."],
        ["Centimeters", "Choose Centimeters to enter a height already measured in cm, such as 165.1."],
        ["BMI", "Enter weight in kilograms to calculate BMI. You can leave weight blank for height conversion."]
      ]
    }
  ]
};

export const templates = [erEndorsement, erCaseSummary, transfer, nicu, ctg, postpartum, textpass, preread];
export const calculators = [wheel, flow, bmi];

const dayMs = 86400000;
const dateFormat = new Intl.DateTimeFormat("en-PH", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
const decimalFormat = new Intl.NumberFormat("en-PH", { maximumFractionDigits: 2 });
const metric = (value, unit) => `${decimalFormat.format(value)} ${unit}`;
const epochDay = value => value ? Date.parse(value + "T00:00:00Z") / dayMs : NaN;
const dateLabel = day => dateFormat.format(day * dayMs);
const gestation = days => `${Math.floor(days / 7)} weeks ${days % 7} days`;

export { epochDay, dateLabel };
export const daysAtDueDate = 280;

export function datingFromAnchor(asOf, anchor, ageAtAnchor) {
  return {
    age: ageAtAnchor + asOf - anchor,
    due: anchor + daysAtDueDate - ageAtAnchor
  };
}

export function pregnancyDates(values) {
  const lmp = epochDay(values.lmp);
  const scan = epochDay(values.scan);
  const asOf = epochDay(values.asOf);
  const scanAge = values.weeks === "" || values.weeks == null ? NaN : Number(values.weeks) * 7 + Number(values.days || 0);
  const entries = [];
  if (!Number.isFinite(asOf)) return { entries, note: "Enter the date for calculating gestational age." };

  if (Number.isFinite(lmp) && asOf >= lmp) {
    const { age, due } = datingFromAnchor(asOf, lmp, 0);
    entries.push(["Gestational age by LMP", gestation(age)], ["Estimated due date by LMP", dateLabel(due)]);
  }

  if (Number.isFinite(scan) && Number.isInteger(scanAge) && asOf >= scan - scanAge) {
    const { age, due } = datingFromAnchor(asOf, scan, scanAge);
    entries.push(["Gestational age by ultrasound", gestation(age)], ["Estimated due date by ultrasound", dateLabel(due)]);
    if (Number.isFinite(lmp) && scan >= lmp) {
      entries.push(["Difference at ultrasound", metric(Math.abs(scan - lmp - scanAge), "days")]);
    }
  }

  if (Number.isFinite(lmp) && asOf < lmp) return { entries, note: "The calculation date precedes the LMP." };
  if (Number.isFinite(scan) && Number.isFinite(scanAge) && asOf < scan - scanAge) {
    return { entries, note: "The calculation date precedes the start of pregnancy estimated from the ultrasound." };
  }
  if (Number.isFinite(lmp) && Number.isFinite(scan) && scan < lmp) {
    return { entries, note: "The ultrasound precedes the LMP. Check both dates before comparing estimates." };
  }
  return { entries, note: entries.length ? "Confirm the charted due date with the supervising clinician." : "Enter an LMP or an ultrasound date and gestational weeks." };
}

export function ivRates(values) {
  const rate = Number(values.rate);
  const macro = Number(values.macro);
  const micro = Number(values.micro);
  const bag = Number(values.bag);
  const entries = [];
  if (!rate || !Number.isFinite(rate)) return { entries, note: "Enter the rate in the existing IV order." };
  if (!(macro > 0 && micro > 0)) return { entries, note: "Enter the drop factors labeled on both infusion sets." };

  const hourly = {
    mlhr: rate, mlday: rate / 24, hoursPerLiter: 1000 / rate,
    macroGtt: rate * 60 / macro, microGtt: rate * 60 / micro,
    macroSec: 3600 / (rate * macro), microSec: 3600 / (rate * micro)
  }[values.unit];

  if (!Number.isFinite(hourly) || hourly <= 0) return { entries, note: "The calculated rate is outside the supported range." };
  const macroDrops = hourly * macro / 60;
  const microDrops = hourly * micro / 60;
  entries.push(["Pump rate", metric(hourly, "mL/hr")], ["Volume per day", metric(hourly * 24, "mL/day")],
    ["Macroset", `${metric(macroDrops, "drops/min")} · ${metric(60 / macroDrops, "sec/drop")}`],
    ["Microset", `${metric(microDrops, "drops/min")} · ${metric(60 / microDrops, "sec/drop")}`]);

  if (bag > 0) {
    const totalMinutes = Math.round(bag * 60 / hourly);
    entries.push(["Estimated bag duration", `${Math.floor(totalMinutes / 60)} hr ${totalMinutes % 60} min`]);
  }
  return { entries, note: "Verify the prescribed rate and the drop factor printed on the tubing before use." };
}

function imperialHeightCm(value = "") {
  const match = /^(\d+)\s*(?:['’‘′]|ft\.?|feet|foot)\s*(?:(\d+(?:\.\d+)?)\s*(?:["”″]|in\.?|inches|inch)?)?$/i.exec(value.trim());
  if (!match) return NaN;
  const [, feet, inchText = "0"] = match;
  const inches = Number(inchText);
  return inches < 12 ? (12 * Number(feet) + inches) * 2.54 : NaN;
}

export function bodyMassIndex(values) {
  const inCm = values.heightUnit === "cm";
  const height = inCm ? Number(values.heightCm) : imperialHeightCm(values.heightFtIn);
  const entries = [];

  if (!Number.isFinite(height) || height <= 0) {
    return {
      entries,
      note: inCm ? "Enter a height greater than 0 cm." : "Enter a height like 5’5 or 5 ft 5 in. Enter inches from 0 to less than 12."
    };
  }

  entries.push(["Height", metric(height, "cm")]);
  if (values.weight == null || values.weight === "") return { entries, note: "Enter weight in kilograms to calculate BMI." };

  const bmi = Number(values.weight) / (height / 100) ** 2;
  if (!Number.isFinite(bmi) || bmi <= 0) return { entries, note: "Check the height and weight. Both must be greater than zero." };
  entries.push(["BMI", metric(bmi, "kg/m²")]);
  return { entries, note: "" };
}
