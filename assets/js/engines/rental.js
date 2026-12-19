(function (Lab) {
"use strict";

const { makeEngine, isValidId, askInt, fileLines } = Lab;

const MAX_DAYS = 30;
const DAYS_PER_BLOCK = 7;
/** Weekly discount 5%: each later block costs 95/100 of the block before it. */
const BLOCK_FACTOR = { num: 95n, den: 100n };

/* ---------- exact decimal values: { n: BigInt digits, s: digits after the point } ---------- */

function parseDecimal(text) {
  const m = /^(\d*)(?:\.(\d*))?$/.exec(text);
  if (!m || (m[1] === "" && !m[2])) return null;
  const frac = m[2] ?? "";
  return { n: BigInt((m[1] || "0") + frac), s: frac.length };
}

function decimalToString({ n, s }) {
  const digits = n.toString().padStart(s + 1, "0");
  return s === 0 ? digits : `${digits.slice(0, -s)}.${digits.slice(-s)}`;
}

const isPositive = (d) => d.n > 0n;

/** Cost with exactly two decimals, computed exactly and rounded half away from zero. */
function rentalCost(rate, days) {
  const lastBlock = Math.ceil(days / DAYS_PER_BLOCK) - 1;
  let total = 0n;
  for (let k = 0; k <= lastBlock; k += 1) {
    const daysInBlock = Math.min(DAYS_PER_BLOCK, days - k * DAYS_PER_BLOCK);
    const kb = BigInt(k);
    const rest = BigInt(lastBlock - k);
    total += BigInt(daysInBlock) * rate.n * BLOCK_FACTOR.num ** kb * BLOCK_FACTOR.den ** rest;
  }
  const scale = rate.s + 2 * lastBlock;
  let cents;
  if (scale <= 2) cents = total * 10n ** BigInt(2 - scale);
  else {
    const div = 10n ** BigInt(scale - 2);
    cents = (total + div / 2n) / div;
  }
  return decimalToString({ n: cents, s: 2 });
}

/** Whole-number percentage, rounding .5 up. */
const usagePercent = (rented, total) => Math.floor((200 * rented + total) / (2 * total));

/* ---------- data file ---------- */

function loadCars(text) {
  const cars = new Map();
  for (const line of fileLines(text)) {
    const p = line.split("|");
    if (p.length !== 5 || cars.has(p[0])) continue;
    if (!/^\d+$/.test(p[2]) || !/^\d+$/.test(p[3])) continue;
    const total = Number(p[2]);
    const available = Number(p[3]);
    const rate = parseDecimal(p[4]);
    if (total <= 0 || available > total || rate === null) continue;
    cars.set(p[0], { id: p[0], model: p[1], total, available, rate });
  }
  return cars;
}

function saveCars(cars) {
  return [...cars.values()]
    .map((c) => `${c.id}|${c.model}|${c.total}|${c.available}|${decimalToString(c.rate)}\n`)
    .join("");
}

/* ---------- shared fleet state ---------- */

function createFleet(text) {
  const cars = loadCars(text);
  const waiting = [];
  const returned = [];

  const rent = (car, customer, days) => {
    car.available -= 1;
    return `${car.model} rented to ${customer} for ${days} day(s). Cost: ${rentalCost(car.rate, days)}`;
  };

  return {
    cars,
    waiting,
    returned,
    /** Returns the line to print. */
    rentOrQueue(car, customer, days) {
      if (car.available === 0) {
        waiting.push({ id: car.id, customer, days });
        return `No cars available. ${customer} is number ${waiting.length} on the waiting list.`;
      }
      return rent(car, customer, days);
    },
    /** Car goes back; each waiting request is checked once, in order. Returns served lines. */
    giveBack(car) {
      car.available += 1;
      returned.push(car.id);
      const served = [];
      const count = waiting.length;
      for (let i = 0; i < count; i += 1) {
        const req = waiting.shift();
        const target = cars.get(req.id);
        if (target.available > 0) served.push(rent(target, req.customer, req.days));
        else waiting.push(req);
      }
      return served;
    },
    lastReturned() {
      if (returned.length === 0) return "No cars returned yet.";
      const car = cars.get(returned[returned.length - 1]);
      return `Last returned car: ${car.model} (${car.id})`;
    },
  };
}

/* ---------- console version ---------- */

const MENU = [
  "",
  "1 Add Car Model",
  "2 Rent Car",
  "3 Return Car",
  "4 Fleet Report",
  "5 View Last Returned (Stack)",
  "6 Save and Exit",
];

function createRentalConsole(file) {
  return makeEngine(function* program(out) {
    const fleet = createFleet(file.read());
    const { cars } = fleet;

    for (;;) {
      MENU.forEach((l) => out(l));
      const choice = yield* askInt(out, "Choice: ", 1, 6);

      if (choice === 1) {
        const id = yield "Car ID: ";
        if (!isValidId(id) || cars.has(id)) { out("Invalid or duplicate car ID (2-10 letters/digits)."); continue; }
        const model = yield "Car Model: ";
        if (model === "" || model.includes("|")) { out("Model cannot be empty or contain '|'."); continue; }
        const total = yield* askInt(out, "Number of cars: ", 1, 50);
        let rate;
        for (;;) {
          rate = parseDecimal(yield "Daily rate: ");
          if (rate !== null && isPositive(rate)) break;
          out("Please enter an amount greater than 0.");
        }
        cars.set(id, { id, model, total, available: total, rate });
        out("Car model added.");
      } else if (choice === 2) {
        const car = cars.get(yield "Car ID: ");
        if (!car) { out("Car not found."); continue; }
        const customer = yield "Customer name: ";
        if (customer === "") { out("Customer name is required."); continue; }
        const days = yield* askInt(out, `Number of days (1-${MAX_DAYS}): `, 1, MAX_DAYS);
        out(fleet.rentOrQueue(car, customer, days));
      } else if (choice === 3) {
        const car = cars.get(yield "Car ID: ");
        if (!car) { out("Car not found."); continue; }
        if (car.available === car.total) { out("All cars of this model are already in the garage."); continue; }
        const served = fleet.giveBack(car);
        out(`${car.model} returned.`);
        served.forEach((l) => out(`From waiting list: ${l}`));
      } else if (choice === 4) {
        out("");
        out("Fleet Report:");
        for (const c of cars.values()) {
          const rented = c.total - c.available;
          out(`Car ID: ${c.id}, Model: ${c.model}, Available: ${c.available}/${c.total}, Rented: ${rented}, Usage: ${usagePercent(rented, c.total)}%`);
        }
        out(`Customers on waiting list: ${fleet.waiting.length}`);
      } else if (choice === 5) {
        out(fleet.lastReturned());
      } else {
        file.write(saveCars(cars));
        out("Data saved.");
        return;
      }
    }
  });
}

/* ---------- desktop window version (event driven) ---------- */

/**
 * Each action returns { lines: string[], message: string|null }.
 * `lines` go to the list box; `message` is shown in a modal message box.
 */
function createRentalDesktop(file) {
  let fleet = null;
  const result = (lines = [], message = null) => ({ lines, message });

  return {
    open() {
      const text = file.read();
      fleet = createFleet(text);
      return result(text === null ? [] : [`${fleet.cars.size} car model(s) loaded.`]);
    },
    addModel({ id, model, count, rate }) {
      const carId = String(id).trim();
      const name = String(model).trim();
      if (!isValidId(carId) || fleet.cars.has(carId)) return result([], "Invalid or duplicate car ID (2-10 letters/digits).");
      if (name === "" || name.includes("|")) return result([], "Model cannot be empty or contain '|'.");
      const value = parseDecimal(String(rate).trim());
      if (value === null || !isPositive(value)) return result([], "Daily rate must be a number greater than 0.");
      fleet.cars.set(carId, { id: carId, model: name, total: count, available: count, rate: value });
      return result([`Car model added: ${name} (${carId})`]);
    },
    rent({ id, customer, days }) {
      const car = fleet.cars.get(String(id).trim());
      if (!car) return result([], "Car not found.");
      const who = String(customer).trim();
      if (who === "") return result([], "Customer name is required.");
      return result([fleet.rentOrQueue(car, who, days)]);
    },
    giveBack({ id }) {
      const car = fleet.cars.get(String(id).trim());
      if (!car) return result([], "Car not found.");
      if (car.available === car.total) return result([], "All cars of this model are already in the garage.");
      const served = fleet.giveBack(car);
      return result([`${car.model} returned.`, ...served]);
    },
    report() {
      const lines = ["--- Fleet Report ---"];
      for (const c of fleet.cars.values()) {
        lines.push(`${c.id}: ${c.model}, Available ${c.available}/${c.total}, Usage ${usagePercent(c.total - c.available, c.total)}%`);
      }
      lines.push(`Customers on waiting list: ${fleet.waiting.length}`);
      return result(lines);
    },
    lastReturned() {
      return result([fleet.lastReturned()]);
    },
    close() {
      file.write(saveCars(fleet.cars));
      fleet = null;
      return result();
    },
  };
}

const RENTAL_SAMPLE =
  "EC2|Economy Hatchback|3|2|25.50\n" +
  "FS7|Family SUV|2|2|40\n" +
  "MV3|Minivan|1|0|55.00\n";

Object.assign(Lab, { MAX_DAYS, DAYS_PER_BLOCK, parseDecimal, decimalToString, rentalCost, usagePercent, loadCars, saveCars, createRentalConsole, createRentalDesktop, RENTAL_SAMPLE });
})(globalThis.Lab = globalThis.Lab || {});
