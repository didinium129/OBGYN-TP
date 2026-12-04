import assert from "node:assert/strict";
import test from "node:test";
import { bodyMassIndex } from "../tools.mjs";

test("converts common feet and inches notation without requiring a weight", () => {
  for (const heightFtIn of ["5’5", "5'5\"", "5′5″", "5 ft 5 in", "5 feet 5 inches"]) {
    const result = bodyMassIndex({ heightUnit: "ft", heightFtIn, weight: "" });
    assert.deepEqual(result.entries, [["Height", "165.1 cm"]], heightFtIn);
    assert.match(result.note, /weight in kilograms/);
  }
  assert.deepEqual(bodyMassIndex({ heightUnit: "ft", heightFtIn: "5 ft" }).entries, [["Height", "152.4 cm"]]);
  assert.deepEqual(bodyMassIndex({ heightUnit: "ft", heightFtIn: "5’5.5" }).entries, [["Height", "166.37 cm"]]);
});

test("calculates the same BMI from equivalent heights", () => {
  const expected = [["Height", "165.1 cm"], ["BMI", "22.01 kg/m²"]];
  assert.deepEqual(bodyMassIndex({ heightUnit: "ft", heightFtIn: "5’5", weight: "60" }).entries, expected);
  assert.deepEqual(bodyMassIndex({ heightUnit: "cm", heightCm: "165.1", weight: "60" }).entries, expected);
});

test("invalid heights or weights do not produce a BMI", () => {
  for (const heightFtIn of ["", "5’12", "5.5", "0’0", "-5’5"]) {
    assert.deepEqual(bodyMassIndex({ heightUnit: "ft", heightFtIn, weight: "60" }).entries, [], heightFtIn);
  }
  assert.deepEqual(bodyMassIndex({ heightUnit: "cm", heightCm: "0", weight: "60" }).entries, []);
  const zeroWeight = bodyMassIndex({ heightUnit: "cm", heightCm: "165.1", weight: "0" });
  assert.deepEqual(zeroWeight.entries, [["Height", "165.1 cm"]]);
  assert.match(zeroWeight.note, /weight/);
});
