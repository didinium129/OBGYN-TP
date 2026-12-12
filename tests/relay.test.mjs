import assert from "node:assert/strict";
import test from "node:test";
import { templates } from "../tools.mjs";
import { checkNst, nstTool } from "../nst.mjs";

const ctg = templates.find(tool => tool.id === "ctg");
const postpartum = templates.find(tool => tool.id === "postpartum_monitoring");

test("quick BVADC produces the ward message and includes vitals only when selected", () => {
  const values = {
    messageType: "quick", patient: "TEST", location: "LR", tracingTime: "04:00",
    quickBaseline: "130s", quickVariability: "moderate", quickAccelerations: "as high as 150s",
    quickDecelerations: "none", contractionStrength: "Strong", contractionTiming: "every 5–9 minutes",
    fluids: "Fictional order", figo: "FIGO Normal", plan: "Reviewed plan", bp: "120/80", spo2: "99", oxygen: "2 LPM via NC"
  };
  const preview = ctg.preview({ ...values, includeVitals: "no" });
  assert.equal(preview, "Good morning, docs! Respectfully relaying the latest tracing of px 𝐓𝐄𝐒𝐓 as of 4:00 AM here at LR:\n\n𝗕 130s\n𝗩 moderate\n𝗔 as high as 150s\n𝗗 none\n𝗖 Strong, every 5–9 minutes\n\n𝗜𝗩𝗙:\nFictional order\n\n𝗔𝘀𝘀𝗲𝘀𝘀𝗺𝗲𝗻𝘁:\nFIGO Normal\n\n𝗣𝗹𝗮𝗻:\nReviewed plan\n\nThank you Docs!");
  assert.match(ctg.preview({ ...values, includeVitals: "yes" }), /𝗩𝗦:\nBP 120\/80\nO 99% at 2 LPM via NC/);
  assert.doesNotMatch(ctg.preview({ ...values, figo: "" }), /FIGO Normal/);
  assert.equal(ctg.ready({ messageType: "quick", includeVitals: "no", greeting: "Good morning" }), false);
});

test("the detailed FIGO worksheet offers a category from verified findings", () => {
  const values = { context: "figo", signal: "verified", duration: "10", baseline: "130", variability: "usual", decel: "none" };
  assert.equal(checkNst(values).figoCategory, "Normal");
  assert.equal(checkNst({ ...values, signal: "uncertain" }).figoCategory, undefined);
  assert.match(nstTool.preview({ ...values, assessment: "FIGO Normal" }), /𝗕 130 bpm\n𝗩 moderate\n𝗗 none/);
});

test("post-op relays format vitals and only include documented findings", () => {
  const values = {
    messageType: "postop", patient: "TEST", location: "PACU", relayTime: "01:15", procedure: "s/p CS",
    bp: "120/80", temp: "36.4", pulse: "86", rr: "24", spo2: "99", oxygen: "2 LPM via NC",
    urine: "0 cc", headache: "-", uterus: "+", fluids: "Fictional order"
  };
  assert.equal(postpartum.preview(values),
    "Respectfully sending the latest VS of px TEST here at PACU as of 1:15AM\n\nTEST\ns/p CS\n\nBP 120/80\nT 36.4\nP 86\nR 24\nO 99% at 2 LPM via NC\nUO: 0 cc\n\n(-) headache\n(+) well contracted uterus\n\nIVF: Fictional order\n\nThank you, docs!");
  assert.equal(postpartum.ready({ messageType: "postop", patient: "" }), false);
  assert.match(postpartum.preview({ messageType: "sheet", start: "23:45" }), /12:00 AM \(next day\)/);
});
