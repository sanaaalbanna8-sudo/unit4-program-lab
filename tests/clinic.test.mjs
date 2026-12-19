import test from "node:test";
import assert from "node:assert/strict";
import "../assets/js/engines/common.js";
import "../assets/js/engines/clinic.js";
const { createClinic, CLINIC_SAMPLE } = globalThis.Lab;
import { memFile, transcript, printed } from "./helpers.mjs";

const MENU = ["", "1 Register Patient", "2 Examine Next Patient (Queue)", "3 Generate Invoice",
  "4 View Last Invoice (Stack)", "5 Service Statistics (2D Array)", "6 Save and Exit"];
const EXTRA = "Extra services: 1 Blood Test 2 X-Ray 3 Vaccination 0 Finish";
const say = (inputs, file = memFile()) =>
  printed(createClinic(file), inputs).filter((l) => !MENU.includes(l) && l !== EXTRA);

const REG = (id, name, ins) => ["1", id, name, ins];

test("full transcript: register, examine, invoice", () => {
  const t = transcript(createClinic(memFile()), [
    ...REG("P1", "Sami Khoury", "Y"), "2", "1", "1", "4", "2", "0", "3", "P1",
  ]);
  assert.equal(t.text, [
    ...MENU,
    "Choice: 1", "Patient ID: P1", "Patient Name: Sami Khoury", "Has insurance? (y/n): Y",
    "Sami Khoury registered. Position in queue: 1",
    ...MENU,
    "Choice: 2", "Now examining: Sami Khoury",
    EXTRA, "Choice: 1", "Blood Test added.",
    EXTRA, "Choice: 1", "Blood Test added.",
    EXTRA, "Choice: 4", "Please enter a number between 0 and 3.", "Choice: 2", "X-Ray added.",
    EXTRA, "Choice: 0",
    ...MENU,
    "Choice: 3", "Patient ID: P1",
    "Patient: Sami Khoury (P1)",
    "Services: Consultation, Blood Test, Blood Test, X-Ray",
    "Total: 80.00 Discount: 16.00 Net: 64.00",
    ...MENU,
  ].join("\n"));
  assert.equal(t.prompt, "Choice: ");
});

test("menu choice validation", () => {
  const err = "Please enter a number between 1 and 6.";
  for (const bad of ["3abc", "3.5", "", "-3", "0", "7"]) assert.deepEqual(say([bad]), [err], bad);
  assert.deepEqual(say([" 4 "]), ["No invoices generated yet."]);
});

test("register: errors, insurance answer, queue position", () => {
  assert.deepEqual(say(["1", "9A"]), ["Invalid or duplicate patient ID (2-10 letters/digits)."]);
  assert.deepEqual(say([...REG("P1", "A B", "n"), "1", "P1"]),
    ["A B registered. Position in queue: 1", "Invalid or duplicate patient ID (2-10 letters/digits)."]);
  assert.deepEqual(say(["1", "P1", ""]), ["Name cannot be empty or contain '|'."]);
  assert.deepEqual(say(["1", "P1", "A|B"]), ["Name cannot be empty or contain '|'."]);
  const file = memFile();
  say([...REG("P1", "One", "yes"), ...REG("P2", "Two", " y "), ...REG("P3", "Three", ""), "6"], file);
  assert.equal(file.text, "P1|One|False|\nP2|Two|True|\nP3|Three|False|\n");
});

test("examine: empty queue and arrival order", () => {
  assert.deepEqual(say(["2"]), ["No patients are waiting."]);
  assert.deepEqual(say([...REG("P1", "One", "n"), ...REG("P2", "Two", "n"), "2", "0", "2", "0", "2"]), [
    "One registered. Position in queue: 1", "Two registered. Position in queue: 2",
    "Now examining: One", "Now examining: Two", "No patients are waiting.",
  ]);
});

test("invoice: not found, not examined, with and without insurance, history", () => {
  assert.deepEqual(say(["3", "P9"]), ["Patient not found or not examined yet."]);
  assert.deepEqual(say([...REG("P1", "One", "n"), "3", "P1"]).slice(1), ["Patient not found or not examined yet."]);
  const lines = say([
    ...REG("P1", "One", "n"), ...REG("P2", "Two", "y"),
    "2", "3", "3", "0", // P1: Consultation, Vaccination x2 = 40
    "2", "2", "0", // P2: Consultation, X-Ray = 50, insured
    "3", "P1", "3", "P2", "4", "4",
  ]).filter((l) => !/^(Now|.* added\.|.* registered)/.test(l));
  assert.deepEqual(lines, [
    "Patient: One (P1)", "Services: Consultation, Vaccination, Vaccination",
    "Total: 40.00 Discount: 0.00 Net: 40.00",
    "Patient: Two (P2)", "Services: Consultation, X-Ray",
    "Total: 50.00 Discount: 10.00 Net: 40.00",
    "Last Invoice:", "Patient: Two (P2)", "Services: Consultation, X-Ray",
    "Total: 50.00 Discount: 10.00 Net: 40.00",
    "Last Invoice:", "Patient: Two (P2)", "Services: Consultation, X-Ray",
    "Total: 50.00 Discount: 10.00 Net: 40.00",
  ]);
});

test("statistics per service and patient type", () => {
  const engine = createClinic(memFile());
  engine.start();
  [
    ...REG("P1", "One", "y"), ...REG("P2", "Two", "n"), ...REG("P3", "Three", "y"), ...REG("P4", "Four", "n"),
    "2", "1", "1", "0", // P1 insured: C, BT, BT
    "2", "2", "3", "0", // P2 not: C, XR, V
    "2", "3", "0", // P3 insured: C, V
  ].forEach((i) => engine.input(i));
  assert.deepEqual(engine.input("5").lines.slice(0, 6), [
    "",
    "Service       Insured   Not insured",
    "Consultation  2         1",
    "Blood Test    2         0",
    "X-Ray         0         1",
    "Vaccination   1         1",
  ]);
});

test("save and load: patients without services return to the queue in file order", () => {
  const file = memFile();
  say([...REG("A1", "Ann", "y"), ...REG("A2", "Ben", "n"), ...REG("A3", "Cy", "n"), "2", "1", "0", "6"], file);
  assert.equal(file.text, "A1|Ann|True|Consultation,Blood Test\nA2|Ben|False|\nA3|Cy|False|\n");
  assert.deepEqual(say(["4", "2", "0", "2", "0", "2", "3", "A1"], file), [
    "No invoices generated yet.", "Now examining: Ben", "Now examining: Cy", "No patients are waiting.",
    "Patient: Ann (A1)", "Services: Consultation, Blood Test", "Total: 35.00 Discount: 7.00 Net: 28.00",
  ]);
});

test("load skips lines without exactly 4 parts", () => {
  const file = memFile("X1|Ok|False|\nbad\nX2|Too|True|Consultation|extra\nX3|No|True\n");
  assert.deepEqual(say(["2", "0", "2"], file), ["Now examining: Ok", "No patients are waiting."]);
  const again = memFile(CLINIC_SAMPLE);
  say(["6"], again);
  assert.equal(again.text, CLINIC_SAMPLE);
});
