import assert from "node:assert/strict";
import { test } from "node:test";
import { checkNst, nstTool } from "../nst.mjs";
import { parseTraceCsv } from "../trace.mjs";

const antenatal = {
  context: "nst", signal: "verified", weeks: "32", duration: "20", accelCount: "2",
  baseline: "140", variability: "usual", decel: "none"
};
const figo = { context: "figo", signal: "verified", duration: "60", baseline: "140", variability: "usual", decel: "none" };

test("NST uses gestational age, one 20-minute window and the 40-minute review boundary", () => {
  assert.equal(checkNst(antenatal).tone, "met");
  assert.match(checkNst(antenatal).details[0], /15 bpm/);
  assert.match(checkNst({ ...antenatal, weeks: "31" }).details[0], /10 bpm/);
  assert.equal(checkNst({ ...antenatal, weeks: "23" }).tone, "pending");
  assert.equal(checkNst({ ...antenatal, duration: "19.9" }).tone, "pending");
  assert.equal(checkNst({ ...antenatal, accelCount: "" }).tone, "pending");
  assert.equal(checkNst({ ...antenatal, duration: "39.9", accelCount: "0" }).tone, "pending");
  assert.match(checkNst({ ...antenatal, duration: "40", accelCount: "0" }).title, /unmet after 40/);
});

test("NST flags additional findings and withholds interpretation for an uncertain signal", () => {
  const result = checkNst({ ...antenatal, decel: "variable", longestDecel: "60" });
  assert.equal(result.tone, "review");
  assert.ok(result.details.some(detail => /60 seconds/.test(detail)));
  assert.equal(checkNst({ ...antenatal, decel: "" }).tone, "review");
  assert.equal(checkNst({ ...antenatal, signal: "uncertain" }).tone, "pending");
  assert.equal(checkNst({ ...antenatal, contractions: "6" }).tone, "review");
});

test("FIGO documents normal features, suspicious features and confirmed pathological criteria", () => {
  assert.equal(checkNst(figo).tone, "met");
  assert.match(checkNst({ ...figo, baseline: "100" }).title, /suspicious/);
  assert.equal(checkNst({ ...figo, baseline: "99" }).tone, "urgent");
  assert.equal(checkNst({ ...figo, baseline: "99", duration: "9" }).tone, "pending");
  assert.equal(checkNst({ ...figo, decel: "uncertain" }).tone, "pending");
  assert.equal(checkNst({ ...figo, variability: "low", variabilityMinutes: "50" }).tone, "review");
  assert.equal(checkNst({ ...figo, variability: "low", variabilityMinutes: "50.1" }).tone, "urgent");
  assert.equal(checkNst({ ...figo, variability: "high", variabilityMinutes: "30" }).tone, "review");
  assert.equal(checkNst({ ...figo, variability: "high", variabilityMinutes: "30.1" }).tone, "urgent");
  assert.equal(checkNst({ ...figo, variability: "wave", variabilityMinutes: "31", waveConfirmed: "yes" }).tone, "urgent");
  assert.equal(checkNst({ ...figo, variability: "wave", variabilityMinutes: "31", waveConfirmed: "yes", accelPresent: "present" }).tone, "pending");
});

test("FIGO uses exact clinical duration boundaries and rejects inconsistent durations", () => {
  const decel = { ...figo, decel: "late", repetition: "late", longestDecel: "90", lowDecelSeconds: "0" };
  assert.equal(checkNst({ ...decel, lateRunMinutes: "30", lateWithLow: "no" }).tone, "review");
  assert.equal(checkNst({ ...decel, lateRunMinutes: "30.1", lateWithLow: "no" }).tone, "urgent");
  assert.equal(checkNst({ ...decel, lateRunMinutes: "19.9", lateWithLow: "yes" }).tone, "review");
  assert.equal(checkNst({ ...decel, lateRunMinutes: "20", lateWithLow: "yes" }).tone, "urgent");
  assert.equal(checkNst({ ...decel, lateRunMinutes: "20" }).tone, "pending");
  assert.equal(checkNst({ ...decel, repetition: "isolated", longestDecel: "300" }).tone, "review");
  assert.equal(checkNst({ ...decel, repetition: "isolated", longestDecel: "301" }).tone, "urgent");
  assert.equal(checkNst({ ...decel, repetition: "isolated", longestDecel: "181", lowDecelSeconds: "181" }).tone, "urgent");
  assert.equal(checkNst({ ...decel, repetition: "isolated", longestDecel: "30", lowDecelSeconds: "181" }).tone, "pending");
  assert.equal(checkNst({ ...decel, lateRunMinutes: "65" }).tone, "pending");
});

test("TEXTPASS includes entered observations, explicit zeroes and clinician wording", () => {
  const values = { ...antenatal, accelCount: "0", contractions: "0", patient: "TEST-01", assessment: "Reviewed", plan: "Relay findings" };
  const message = nstTool.preview(values);
  assert.match(message, /Antepartum NST TEXTPASS/);
  assert.match(message, /A · Accelerations: 0 qualifying/);
  assert.match(message, /C · Contractions: 0 in 10 min/);
  assert.match(message, /Assessment: Reviewed\nPlan: Relay findings/);
  assert.equal(nstTool.ready({ context: "nst", baseline: "" }), false);
});

test("trace CSV keeps missing values and refuses invalid timestamps or unsupported columns", () => {
  const csv = "\uFEFFseconds,fhr_bpm,toco\r\n0,140,15\r\n1,,0\r\n2,0,\r\n3,143,18";
  assert.deepEqual(parseTraceCsv(csv), [
    { time: 0, fhr: 140, toco: 15 },
    { time: 1, fhr: null, toco: 0 },
    { time: 2, fhr: null, toco: null },
    { time: 3, fhr: 143, toco: 18 }
  ]);
  assert.throws(() => parseTraceCsv("seconds,patient,toco\n0,NAME,10\n1,NAME,10"), /header/);
  assert.throws(() => parseTraceCsv("seconds,fhr_bpm,toco\n2,140,10\n1,141,12"), /row 3/);
  assert.throws(() => parseTraceCsv("seconds,fhr_bpm,toco\n0,140,101\n1,142,12"), /row 2/);
});
