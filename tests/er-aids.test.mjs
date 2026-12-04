import assert from "node:assert/strict";
import test from "node:test";
import { erAssessment, erDating, erExamError, erObScore } from "../er-aids.mjs";

test("ER dating calculates the same exact age and due date from equivalent chart entries", () => {
  const asOf = "2026-12-04";
  const sources = [
    { dateSource: "lmp", lmp: "2026-03-03" },
    { dateSource: "ultrasound", scan: "2026-05-29", scanWeeks: "12", scanDays: "3" },
    { dateSource: "edd", edd: "2026-12-08" }
  ];
  for (const input of sources) {
    const result = erDating({ asOf, ...input });
    assert.deepEqual([result.weeks, result.days, result.term], [39, 3, "Full term"]);
    assert.match(result.edd, /Dec.*8.*2026/);
    assert.equal(result.source, input.dateSource);
  }
});

test("ER dating uses calendar days and the exact term boundaries", () => {
  const leap = erDating({ dateSource: "lmp", lmp: "2024-02-28", asOf: "2024-03-01" });
  assert.deepEqual([leap.weeks, leap.days], [0, 2]);
  const boundaries = [
    ["2026-11-16", 36, 6, "Under 37 weeks"],
    ["2026-11-17", 37, 0, "Early term"],
    ["2026-11-30", 38, 6, "Early term"],
    ["2026-12-01", 39, 0, "Full term"],
    ["2026-12-14", 40, 6, "Full term"],
    ["2026-12-15", 41, 0, "Late term"],
    ["2026-12-21", 41, 6, "Late term"],
    ["2026-12-22", 42, 0, "Postterm"]
  ];
  for (const [asOf, weeks, days, term] of boundaries) {
    const result = erDating({ dateSource: "edd", edd: "2026-12-08", asOf });
    assert.deepEqual([result.weeks, result.days, result.term], [weeks, days, term]);
  }
});

test("ER dating prompts for incomplete entries and checks dates before applying", () => {
  const scan = { dateSource: "ultrasound", scan: "2026-05-29", scanWeeks: "12", asOf: "2026-12-04" };
  assert.match(erDating(scan).note, /documented weeks and days/);
  assert.match(erDating({ ...scan, scanDays: "7" }).note, /documented weeks and days/);
  assert.match(erDating({ ...scan, scanDays: "0", asOf: "2026-04-01" }).note, /after the assessment date/);
  assert.match(erDating({ dateSource: "lmp", lmp: "2026-12-05", asOf: scan.asOf }).note, /negative gestational age/);
});

test("ER OB score counts pregnancies and living children independently", () => {
  const history = { current: "yes", term: "1", preterm: "1", losses: "2", living: "3" };
  assert.equal(erObScore(history).score, "G5P2 (1123)");
  assert.equal(erObScore({ ...history, current: "no" }).score, "G4P2 (1123)");
  assert.equal(erObScore({ ...history, term: "0", preterm: "0", losses: "0", living: "0" }).score, "G1P0 (0000)");
  assert.equal(erObScore({ ...history, term: "10", living: "12" }).score, "G14P11 (10-1-2-12)");
  assert.match(erObScore({ ...history, losses: "" }).note, /charted counts/);
  assert.match(erObScore({ ...history, current: "" }).note, /current pregnancy/);
});

test("ER assessment uses documented entries and keeps charted zeros", () => {
  const handoff = { obScore: "G2P1 (1001)", presentation: "Cephalic", dilation: "10", fhr: "145" };
  assert.equal(erAssessment(handoff, {}).draft, "G2P1 (1001); CEPHALIC");
  assert.equal(erAssessment(handoff, {
    draftWeeks: "39", draftDays: "3", draftBasis: "lmp", pregnancyLocation: "intrauterine",
    labor: "In labor", conditions: "GDM-INR\n\n Measured condition"
  }).draft, "G2P1 (1001) PREGNANCY UTERINE 39 3/7 WEEKS AGE OF GESTATION BY LMP; GDM-INR; MEASURED CONDITION; CEPHALIC IN LABOR");
  assert.equal(erAssessment({}, { draftWeeks: "37", draftDays: "0" }).draft, "37 0/7 WEEKS AGE OF GESTATION");
  assert.match(erAssessment(handoff, { draftWeeks: "39" }).note, /weeks and days/);
});

test("ER exam checks numeric bounds and allows recorded wording", () => {
  for (const [field, valid, invalid] of [
    ["dilation", ["Fully", "0", "10 cm", "4.5 cm dilated", "Fingertip"], ["10.1 cm", "-1"]],
    ["effacement", ["Fully", "0%", "100% effaced", "Thick"], ["101%", "-5"]]
  ]) {
    for (const value of valid) assert.equal(erExamError(field, value), "");
    for (const value of invalid) assert.match(erExamError(field, value), /Check/);
  }
});
