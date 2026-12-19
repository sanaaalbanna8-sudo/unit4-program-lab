import test from "node:test";
import assert from "node:assert/strict";
import "../assets/js/engines/common.js";
import "../assets/js/engines/rental.js";
const { createRentalConsole, createRentalDesktop, rentalCost, parseDecimal, usagePercent, RENTAL_SAMPLE } = globalThis.Lab;
import { memFile, transcript, printed } from "./helpers.mjs";

const MENU = ["", "1 Add Car Model", "2 Rent Car", "3 Return Car", "4 Fleet Report",
  "5 View Last Returned (Stack)", "6 Save and Exit"];
const say = (inputs, file = memFile()) =>
  printed(createRentalConsole(file), inputs).filter((l) => !MENU.includes(l));
const ADD = (id, model, n, rate) => ["1", id, model, String(n), String(rate)];
const RENT = (id, who, days) => ["2", id, who, String(days)];

test("cost rule: 5, 7, 10, 15 and 30 days at 100", () => {
  const rate = parseDecimal("100");
  assert.equal(rentalCost(rate, 1), "100.00");
  assert.equal(rentalCost(rate, 5), "500.00");
  assert.equal(rentalCost(rate, 7), "700.00");
  assert.equal(rentalCost(rate, 8), "795.00");
  assert.equal(rentalCost(rate, 10), "985.00");
  assert.equal(rentalCost(rate, 14), "1365.00");
  assert.equal(rentalCost(rate, 15), "1455.25");
  // 700 + 665 + 631.75 + 600.1625 + 2 x 81.450625 = 2759.81375
  assert.equal(rentalCost(rate, 30), "2759.81");
});

test("cost is exact decimal, rounded half away from zero", () => {
  // 9 days at 0.10: 0.70 + 2 x 0.095 = 0.89 exactly
  assert.equal(rentalCost(parseDecimal("0.10"), 9), "0.89");
  // 8 days at 0.1: 0.7 + 0.095 = 0.795 -> 0.80 (half away from zero)
  assert.equal(rentalCost(parseDecimal("0.1"), 8), "0.80");
  assert.equal(rentalCost(parseDecimal("33.33"), 15), "485.03"); // 233.31 + 221.6445 + 30.080325 = 485.034825
});

test("usage percent: 1/3 and 2/3 rented, .5 rounds up", () => {
  assert.equal(usagePercent(1, 3), 33);
  assert.equal(usagePercent(2, 3), 67);
  assert.equal(usagePercent(1, 8), 13); // 12.5 -> 13 (half up)
  assert.equal(usagePercent(0, 4), 0);
  assert.equal(usagePercent(4, 4), 100);
});

test("console full transcript: add, rent, save", () => {
  const file = memFile();
  const t = transcript(createRentalConsole(file), [...ADD("EC1", "Economy Hatchback", 2, "30"), ...RENT("EC1", "Sami", 3), "6"]);
  assert.equal(t.text, [
    ...MENU,
    "Choice: 1", "Car ID: EC1", "Car Model: Economy Hatchback", "Number of cars: 2", "Daily rate: 30",
    "Car model added.",
    ...MENU,
    "Choice: 2", "Car ID: EC1", "Customer name: Sami", "Number of days (1-30): 3",
    "Economy Hatchback rented to Sami for 3 day(s). Cost: 90.00",
    ...MENU,
    "Choice: 6", "Data saved.",
  ].join("\n"));
  assert.equal(file.text, "EC1|Economy Hatchback|2|1|30\n");
});

test("console menu validation", () => {
  for (const bad of ["3abc", "3.5", "", "-3", "9"]) {
    assert.deepEqual(say([bad]), ["Please enter a number between 1 and 6."], bad);
  }
  assert.deepEqual(say([" 5 "]), ["No cars returned yet."]);
});

test("console add: errors and re-asking", () => {
  assert.deepEqual(say(["1", "E"]), ["Invalid or duplicate car ID (2-10 letters/digits)."]);
  assert.deepEqual(say([...ADD("EC1", "A", 1, 5), "1", "EC1"]),
    ["Car model added.", "Invalid or duplicate car ID (2-10 letters/digits)."]);
  assert.deepEqual(say(["1", "EC1", ""]), ["Model cannot be empty or contain '|'."]);
  assert.deepEqual(say(["1", "EC1", "A|B"]), ["Model cannot be empty or contain '|'."]);
  assert.deepEqual(say(["1", "EC1", "Van", "0", "51", "-2", "2", "0", "-5", "abc", "", "12.50"]), [
    "Please enter a number between 1 and 50.", "Please enter a number between 1 and 50.",
    "Please enter a number between 1 and 50.",
    "Please enter an amount greater than 0.", "Please enter an amount greater than 0.",
    "Please enter an amount greater than 0.", "Please enter an amount greater than 0.",
    "Car model added.",
  ]);
});

test("console rent: errors, days range, cost examples, waiting list", () => {
  assert.deepEqual(say(["2", "XX"]), ["Car not found."]);
  assert.deepEqual(say([...ADD("RC1", "Sedan", 1, 100), "2", "RC1", ""]).slice(1), ["Customer name is required."]);
  const lines = say([
    ...ADD("RC1", "Comfort Sedan", 4, 100),
    "2", "RC1", "A", "0", "31", "5",
    ...RENT("RC1", "B", 7), ...RENT("RC1", "C", 10), ...RENT("RC1", "D", 15), ...RENT("RC1", "E", 30),
  ]);
  assert.deepEqual(lines, [
    "Car model added.",
    "Please enter a number between 1 and 30.", "Please enter a number between 1 and 30.",
    "Comfort Sedan rented to A for 5 day(s). Cost: 500.00",
    "Comfort Sedan rented to B for 7 day(s). Cost: 700.00",
    "Comfort Sedan rented to C for 10 day(s). Cost: 985.00",
    "Comfort Sedan rented to D for 15 day(s). Cost: 1455.25",
    "No cars available. E is number 1 on the waiting list.",
  ]);
});

test("console return: errors, each waiting request checked once in order", () => {
  assert.deepEqual(say(["3", "XX"]), ["Car not found."]);
  assert.deepEqual(say([...ADD("EC1", "Hatch", 1, 30), "3", "EC1"]),
    ["Car model added.", "All cars of this model are already in the garage."]);
  const lines = say([
    ...ADD("AA1", "Alpha", 1, 10), ...ADD("BB1", "Beta", 1, 20),
    ...RENT("AA1", "Ann", 1), ...RENT("BB1", "Ben", 1),
    ...RENT("AA1", "Cy", 2), // waiting 1 (Alpha)
    ...RENT("BB1", "Dee", 3), // waiting 2 (Beta)
    ...RENT("AA1", "Eve", 4), // waiting 3 (Alpha)
    "3", "BB1", // Cy not served (Alpha busy) -> back of list; Dee served; Eve back
    "3", "AA1", // order now Cy, Eve: Cy served, Eve waits
    "4", "5",
  ]).slice(4);
  assert.deepEqual(lines, [
    "No cars available. Cy is number 1 on the waiting list.",
    "No cars available. Dee is number 2 on the waiting list.",
    "No cars available. Eve is number 3 on the waiting list.",
    "Beta returned.",
    "From waiting list: Beta rented to Dee for 3 day(s). Cost: 60.00",
    "Alpha returned.",
    "From waiting list: Alpha rented to Cy for 2 day(s). Cost: 20.00",
    "Fleet Report:",
    "Car ID: AA1, Model: Alpha, Available: 0/1, Rented: 1, Usage: 100%",
    "Car ID: BB1, Model: Beta, Available: 0/1, Rented: 1, Usage: 100%",
    "Customers on waiting list: 1",
    "Last returned car: Alpha (AA1)",
  ]);
});

test("console fleet report: usage 33% and 67%", () => {
  const lines = say([...ADD("AA1", "Alpha", 3, 10), ...ADD("BB1", "Beta", 3, 10),
    ...RENT("AA1", "x", 1), ...RENT("BB1", "y", 1), ...RENT("BB1", "z", 1), "4"]);
  assert.deepEqual(lines.slice(-4), [
    "Fleet Report:",
    "Car ID: AA1, Model: Alpha, Available: 2/3, Rented: 1, Usage: 33%",
    "Car ID: BB1, Model: Beta, Available: 1/3, Rented: 2, Usage: 67%",
    "Customers on waiting list: 0",
  ]);
});

test("console file round trip; damaged lines skipped; waiting list not saved", () => {
  const file = memFile(
    "AA1|Alpha|2|1|12.50\n" + "bad\n" + "BB1|Beta|0|0|10\n" + "CC1|Gamma|2|3|10\n" +
    "DD1|Delta|2|1|ten\n" + "EE1|Eps|2|x|10\n" + "FF1|Zeta|1|0|007.5\n");
  assert.deepEqual(say(["2", "FF1", "Kim", "1", "4", "6"], file), [
    "No cars available. Kim is number 1 on the waiting list.",
    "Fleet Report:",
    "Car ID: AA1, Model: Alpha, Available: 1/2, Rented: 1, Usage: 50%",
    "Car ID: FF1, Model: Zeta, Available: 0/1, Rented: 1, Usage: 100%",
    "Customers on waiting list: 1",
    "Data saved.",
  ]);
  assert.equal(file.text, "AA1|Alpha|2|1|12.50\nFF1|Zeta|1|0|7.5\n");
  assert.deepEqual(say(["4"], file).slice(-1), ["Customers on waiting list: 0"]);
  const again = memFile(RENTAL_SAMPLE);
  say(["6"], again);
  assert.equal(again.text, RENTAL_SAMPLE);
});

test("desktop: load message only when a file exists", () => {
  assert.deepEqual(createRentalDesktop(memFile()).open(), { lines: [], message: null });
  assert.deepEqual(createRentalDesktop(memFile("")).open().lines, ["0 car model(s) loaded."]);
  assert.deepEqual(createRentalDesktop(memFile(RENTAL_SAMPLE + "bad\n")).open().lines, ["3 car model(s) loaded."]);
});

test("desktop: every button, message boxes and list lines", () => {
  const file = memFile();
  const app = createRentalDesktop(file);
  app.open();
  const box = (m) => ({ lines: [], message: m });
  assert.deepEqual(app.addModel({ id: "1x", model: "A", count: 1, rate: "5" }), box("Invalid or duplicate car ID (2-10 letters/digits)."));
  assert.deepEqual(app.addModel({ id: " EC1 ", model: " ", count: 1, rate: "5" }), box("Model cannot be empty or contain '|'."));
  assert.deepEqual(app.addModel({ id: "EC1", model: "A|B", count: 1, rate: "5" }), box("Model cannot be empty or contain '|'."));
  for (const rate of ["", "0", "-3", "abc"]) {
    assert.deepEqual(app.addModel({ id: "EC1", model: "Hatch", count: 1, rate }), box("Daily rate must be a number greater than 0."));
  }
  assert.deepEqual(app.addModel({ id: " EC1 ", model: " Hatch ", count: 1, rate: " 30 " }).lines, ["Car model added: Hatch (EC1)"]);
  assert.deepEqual(app.addModel({ id: "EC1", model: "Other", count: 1, rate: "5" }), box("Invalid or duplicate car ID (2-10 letters/digits)."));
  assert.deepEqual(app.rent({ id: "XX", customer: "", days: 1 }), box("Car not found."));
  assert.deepEqual(app.rent({ id: "EC1", customer: "  ", days: 1 }), box("Customer name is required."));
  assert.deepEqual(app.lastReturned().lines, ["No cars returned yet."]);
  assert.deepEqual(app.giveBack({ id: "EC1" }), box("All cars of this model are already in the garage."));
  assert.deepEqual(app.giveBack({ id: "ZZ" }), box("Car not found."));
  assert.deepEqual(app.rent({ id: "EC1", customer: "Sami", days: 10 }).lines, ["Hatch rented to Sami for 10 day(s). Cost: 295.50"]);
  assert.deepEqual(app.rent({ id: "EC1", customer: "Dana", days: 4 }).lines, ["No cars available. Dana is number 1 on the waiting list."]);
  assert.deepEqual(app.report().lines, ["--- Fleet Report ---", "EC1: Hatch, Available 0/1, Usage 100%", "Customers on waiting list: 1"]);
  assert.deepEqual(app.giveBack({ id: "EC1" }).lines, ["Hatch returned.", "Hatch rented to Dana for 4 day(s). Cost: 120.00"]);
  assert.deepEqual(app.lastReturned().lines, ["Last returned car: Hatch (EC1)"]);
  app.close();
  assert.equal(file.text, "EC1|Hatch|1|0|30\n");
});

test("desktop and console keep separate files", () => {
  const consoleFile = memFile();
  const desktopFile = memFile();
  say([...ADD("CN1", "Console Car", 1, 10), "6"], consoleFile);
  const app = createRentalDesktop(desktopFile);
  app.open();
  app.addModel({ id: "DK1", model: "Desktop Car", count: 2, rate: "15.5" });
  app.close();
  assert.equal(consoleFile.text, "CN1|Console Car|1|1|10\n");
  assert.equal(desktopFile.text, "DK1|Desktop Car|2|2|15.5\n");
  const reopened = createRentalDesktop(desktopFile);
  assert.deepEqual(reopened.open().lines, ["1 car model(s) loaded."]);
  assert.deepEqual(reopened.report().lines[1], "DK1: Desktop Car, Available 2/2, Usage 0%");
});
