(function (Lab) {
"use strict";

const { makeEngine, isValidId, askInt, parseNumber, isIntText, pad, fixed2, formatG, fileLines } = Lab;

const LOW_STOCK_LIMIT = 5;

const MENU = [
  "",
  "1 Add Menu Item",
  "2 Place Order",
  "3 Restock Item (serves Queue)",
  "4 Sales Report",
  "5 Undo Last Order (Stack)",
  "6 Save and Exit",
];

const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

function loadItems(text) {
  const items = new Map();
  for (const line of fileLines(text)) {
    const p = line.split("|");
    if (p.length !== 5) continue;
    const price = parseNumber(p[2]);
    if (price === null || !isIntText(p[3]) || !isIntText(p[4])) continue;
    if (items.has(p[0])) continue;
    items.set(p[0], { id: p[0], name: p[1], price, portions: Number(p[3]), sold: Number(p[4]) });
  }
  return items;
}

function saveItems(items) {
  return [...items.values()].sort(byId)
    .map((it) => `${it.id}|${it.name}|${formatG(it.price)}|${it.portions}|${it.sold}\n`)
    .join("");
}

/** file: { read(): string|null, write(text) } */
function createRestaurant(file) {
  return makeEngine(function* program(out) {
    const items = loadItems(file.read());
    const waiting = [];
    const completed = [];

    const serve = (item, qty) => {
      item.portions -= qty;
      item.sold += qty;
      completed.push({ id: item.id, qty });
      return `Served ${qty} x ${item.name}.`;
    };

    for (;;) {
      MENU.forEach((l) => out(l));
      const choice = yield* askInt(out, "Choice: ", 1, 6);

      if (choice === 1) {
        const id = yield "Item ID: ";
        if (!isValidId(id) || items.has(id)) { out("Invalid or duplicate item ID (2-10 letters/digits)."); continue; }
        const name = yield "Item Name: ";
        if (name === "" || name.includes("|")) { out("Name cannot be empty or contain '|'."); continue; }
        let price;
        for (;;) {
          price = parseNumber(yield "Price: ");
          if (price !== null && price > 0) break;
          out("Please enter a price greater than 0.");
        }
        const portions = yield* askInt(out, "Portions available: ", 0, 1000);
        items.set(id, { id, name, price, portions, sold: 0 });
        out("Menu item added.");
      } else if (choice === 2) {
        const item = items.get(yield "Item ID: ");
        if (!item) { out("Item not found."); continue; }
        const qty = yield* askInt(out, "Quantity: ", 1, 100);
        if (item.portions < qty) {
          waiting.push({ id: item.id, qty });
          out("Not enough portions. Order added to the waiting queue.");
        } else {
          out(serve(item, qty));
        }
      } else if (choice === 3) {
        const item = items.get(yield "Item ID: ");
        if (!item) { out("Item not found."); continue; }
        const add = yield* askInt(out, "Portions to add: ", 1, 1000);
        item.portions += add;
        out(`Stock updated: ${item.name} now has ${item.portions} portions.`);
        while (waiting.length > 0) {
          const front = waiting[0];
          const target = items.get(front.id);
          if (target.portions < front.qty) break;
          waiting.shift();
          out(`Waiting order: ${serve(target, front.qty)}`);
        }
      } else if (choice === 4) {
        const sorted = [...items.values()].sort(byId);
        out("");
        out(pad("ID", 8) + pad("Name", 20) + pad("Portions", 10) + pad("Sold", 8) + "Revenue");
        let total = 0;
        for (const it of sorted) {
          const revenue = it.sold * it.price;
          total += revenue;
          out(pad(it.id, 8) + pad(it.name, 20) + pad(it.portions, 10) + pad(it.sold, 8) + fixed2(revenue));
        }
        out(`Total revenue: ${fixed2(total)}`);
        out(`Orders waiting: ${waiting.length}`);
        const low = sorted.filter((it) => it.portions < LOW_STOCK_LIMIT);
        out(`Items to restock:${low.length ? low.map((it) => ` ${it.name} (${it.portions})`).join("") : " none"}`);
      } else if (choice === 5) {
        if (completed.length === 0) { out("No orders to undo."); continue; }
        const last = completed.pop();
        const item = items.get(last.id);
        item.portions += last.qty;
        item.sold -= last.qty;
        out(`Cancelled ${last.qty} x ${item.name}.`);
      } else {
        file.write(saveItems(items));
        out("Data saved.");
        return;
      }
    }
  });
}

const RESTAURANT_SAMPLE =
  "B10|Chicken Burger|4.5|12|3\n" +
  "F01|French Fries|1.75|3|10\n" +
  "P20|Margherita Pizza|6|8|2\n" +
  "S05|Lentil Soup|2.25|20|0\n";

Object.assign(Lab, { LOW_STOCK_LIMIT, loadItems, saveItems, createRestaurant, RESTAURANT_SAMPLE });
})(globalThis.Lab = globalThis.Lab || {});
