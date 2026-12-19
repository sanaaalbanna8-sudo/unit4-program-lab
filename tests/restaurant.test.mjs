import test from "node:test";
import assert from "node:assert/strict";
import "../assets/js/engines/common.js";
import "../assets/js/engines/restaurant.js";
const { createRestaurant, RESTAURANT_SAMPLE } = globalThis.Lab;
import { memFile, transcript, printed } from "./helpers.mjs";

const MENU = ["", "1 Add Menu Item", "2 Place Order", "3 Restock Item (serves Queue)",
  "4 Sales Report", "5 Undo Last Order (Stack)", "6 Save and Exit"];
const menuText = MENU.join("\n");
const say = (inputs, file = memFile()) =>
  printed(createRestaurant(file), inputs).filter((l) => !MENU.includes(l));

const ADD_A1 = ["1", "A1", "Falafel Wrap", "1.5", "3"];
const ADD_B2 = ["1", "B2", "Hummus Plate", "2.25", "10"];

test("full transcript: start, add item, save", () => {
  const file = memFile();
  const t = transcript(createRestaurant(file), [...ADD_A1, "6"]);
  assert.equal(t.text, [
    menuText,
    "Choice: 1", "Item ID: A1", "Item Name: Falafel Wrap", "Price: 1.5", "Portions available: 3",
    "Menu item added.",
    menuText,
    "Choice: 6", "Data saved.",
  ].join("\n"));
  assert.equal(t.ended, true);
  assert.equal(file.text, "A1|Falafel Wrap|1.5|3|0\n");
});

test("menu choice validation", () => {
  const err = "Please enter a number between 1 and 6.";
  for (const bad of ["3abc", "3.5", "", "-3", "0", "7", "abc", "+3"]) {
    assert.deepEqual(say([bad]), [err], `input "${bad}"`);
  }
  // Text input is trimmed, so " 3 " is the same as "3".
  assert.deepEqual(say([" 3 ", "ZZ"]), ["Item not found."]);
});

test("add item: every error branch", () => {
  assert.deepEqual(say(["1", "1A"]), ["Invalid or duplicate item ID (2-10 letters/digits)."]);
  assert.deepEqual(say(["1", "A"]), ["Invalid or duplicate item ID (2-10 letters/digits)."]);
  assert.deepEqual(say(["1", "A12345678901"]), ["Invalid or duplicate item ID (2-10 letters/digits)."]);
  assert.deepEqual(say(["1", "A-1"]), ["Invalid or duplicate item ID (2-10 letters/digits)."]);
  assert.deepEqual(say([...ADD_A1, "1", "A1"]),
    ["Menu item added.", "Invalid or duplicate item ID (2-10 letters/digits)."]);
  assert.deepEqual(say(["1", "A1", ""]), ["Name cannot be empty or contain '|'."]);
  assert.deepEqual(say(["1", "A1", "Tea|Mint"]), ["Name cannot be empty or contain '|'."]);
  assert.deepEqual(say(["1", "A1", "Tea", "0", "-2", "abc", "", "2", "1001", "-1", "4.5", "0"]), [
    "Please enter a price greater than 0.", "Please enter a price greater than 0.",
    "Please enter a price greater than 0.", "Please enter a price greater than 0.",
    "Please enter a number between 0 and 1000.", "Please enter a number between 0 and 1000.",
    "Please enter a number between 0 and 1000.", "Menu item added.",
  ]);
});

test("place order: not found, quantity range, serve, waiting", () => {
  assert.deepEqual(say(["2", "XX"]), ["Item not found."]);
  assert.deepEqual(say([...ADD_A1, "2", "A1", "0", "101", "2"]), [
    "Menu item added.", "Please enter a number between 1 and 100.",
    "Please enter a number between 1 and 100.", "Served 2 x Falafel Wrap.",
  ]);
  assert.deepEqual(say([...ADD_A1, "2", "A1", "4"]),
    ["Menu item added.", "Not enough portions. Order added to the waiting queue."]);
});

test("restock: not found, range, front order blocks the ones behind it", () => {
  assert.deepEqual(say(["3", "XX"]), ["Item not found."]);
  const lines = say([
    ...ADD_A1, ...ADD_B2,
    "2", "A1", "5", // waits (front)
    "2", "B2", "20", // waits behind it
    "3", "B2", "0", "1001", "15", // B2 now 25, but front (A1 x5) cannot be served: stop
    "3", "A1", "2", // A1 now 5: front served, then B2 x20 served
  ]);
  assert.deepEqual(lines, [
    "Menu item added.", "Menu item added.",
    "Not enough portions. Order added to the waiting queue.",
    "Not enough portions. Order added to the waiting queue.",
    "Please enter a number between 1 and 1000.", "Please enter a number between 1 and 1000.",
    "Stock updated: Hummus Plate now has 25 portions.",
    "Stock updated: Falafel Wrap now has 5 portions.",
    "Waiting order: Served 5 x Falafel Wrap.",
    "Waiting order: Served 20 x Hummus Plate.",
  ]);
});

test("undo goes back through completed orders, last first", () => {
  assert.deepEqual(say(["5"]), ["No orders to undo."]);
  assert.deepEqual(say([...ADD_B2, "2", "B2", "2", "2", "B2", "3", "5", "5", "5"]), [
    "Menu item added.", "Served 2 x Hummus Plate.", "Served 3 x Hummus Plate.",
    "Cancelled 3 x Hummus Plate.", "Cancelled 2 x Hummus Plate.", "No orders to undo.",
  ]);
});

test("sales report: padding, sort order, totals, restock boundary 4 and 5", () => {
  const engine = createRestaurant(memFile());
  engine.start();
  const inputs = [
    "1", "Zt", "Mint Tea", "0.75", "9",
    "1", "B2", "Chicken Shawarma Plate XL", "3", "5",
    "1", "A1", "Soup", "2.5", "8",
    "2", "Zt", "4", "2", "A1", "4",
    "2", "Zt", "9", // waiting
  ];
  inputs.forEach((i) => engine.input(i));
  const report = engine.input("4").lines;
  assert.deepEqual(report.slice(0, 8), [
    "",
    "ID      Name                Portions  Sold    Revenue",
    "A1      Soup                4         4       10.00",
    "B2      Chicken Shawarma Plate XL5         0       0.00",
    "Zt      Mint Tea            5         4       3.00",
    "Total revenue: 13.00",
    "Orders waiting: 1",
    "Items to restock: Soup (4)",
  ]);
  assert.deepEqual(say(["4"]).slice(-3), ["Total revenue: 0.00", "Orders waiting: 0", "Items to restock: none"]);
});

test("report revenue rounds exact ties to even (like printf)", () => {
  const lines = say(["1", "A1", "Gum", "0.125", "10", "2", "A1", "1", "4"]);
  assert.ok(lines.includes("A1      Gum                 9         1       0.12"));
});

test("save and load round trip, damaged lines skipped", () => {
  const damaged =
    "A1|Falafel Wrap|1.5|3|0\n" +
    "broken line\n" +
    "B2|Tea|abc|3|0\n" +
    "C3|Juice|2|x|0\n" +
    "D4|Too|1|2|3|4\n" +
    "E5|Rice|1234567.8|2|1\n";
  const file = memFile(damaged);
  const lines = say(["4", "6"], file);
  assert.deepEqual(lines.slice(0, 3), [
    "ID      Name                Portions  Sold    Revenue",
    "A1      Falafel Wrap        3         0       0.00",
    "E5      Rice                2         1       1234567.80",
  ]);
  assert.equal(file.text, "A1|Falafel Wrap|1.5|3|0\nE5|Rice|1.23457e+06|2|1\n");
  const again = memFile(RESTAURANT_SAMPLE);
  say(["6"], again);
  assert.equal(again.text, RESTAURANT_SAMPLE);
});

test("price is written like a C++ stream (default formatting)", () => {
  const file = memFile();
  say(["1", "A1", "X", "12.50", "1", "1", "B1", "Y", "3.0", "1", "1", "C1", "Z", "0.75", "1", "6"], file);
  assert.equal(file.text, "A1|X|12.5|1|0\nB1|Y|3|1|0\nC1|Z|0.75|1|0\n");
});

test("waiting orders are not saved", () => {
  const file = memFile();
  say([...ADD_A1, "2", "A1", "9", "6"], file);
  assert.deepEqual(say(["4"], file).slice(-2), ["Orders waiting: 0", "Items to restock: Falafel Wrap (3)"]);
});
