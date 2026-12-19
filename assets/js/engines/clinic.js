(function (Lab) {
"use strict";

const { makeEngine, isValidId, askInt, pad, fixed2, fileLines } = Lab;

const SERVICE_PRICES = { "Consultation": 20.0, "Blood Test": 15.0, "X-Ray": 30.0, "Vaccination": 10.0 };
const INSURANCE_DISCOUNT = 0.20;
const EXTRA_SERVICES = ["Blood Test", "X-Ray", "Vaccination"];
const STAT_ROWS = ["Consultation", "Blood Test", "X-Ray", "Vaccination"];

const MENU = [
  "",
  "1 Register Patient",
  "2 Examine Next Patient (Queue)",
  "3 Generate Invoice",
  "4 View Last Invoice (Stack)",
  "5 Service Statistics (2D Array)",
  "6 Save and Exit",
];

function loadPatients(text) {
  const patients = new Map();
  const queue = [];
  for (const line of fileLines(text)) {
    const p = line.split("|");
    if (p.length !== 4) continue;
    if (patients.has(p[0])) continue;
    const services = p[3] === "" ? [] : p[3].split(",");
    patients.set(p[0], { id: p[0], name: p[1], insured: p[2].toLowerCase() === "true", services });
    if (services.length === 0) queue.push(p[0]);
  }
  return { patients, queue };
}

function savePatients(patients) {
  return [...patients.values()]
    .map((pt) => `${pt.id}|${pt.name}|${pt.insured ? "True" : "False"}|${pt.services.join(",")}\n`)
    .join("");
}

function invoiceLines(pt) {
  const total = pt.services.reduce((sum, s) => sum + (SERVICE_PRICES[s] ?? 0), 0);
  const discount = pt.insured ? total * INSURANCE_DISCOUNT : 0;
  const net = total - discount;
  return [
    `Patient: ${pt.name} (${pt.id})`,
    `Services: ${pt.services.join(", ")}`,
    `Total: ${fixed2(total)} Discount: ${fixed2(discount)} Net: ${fixed2(net)}`,
  ];
}

function createClinic(file) {
  return makeEngine(function* program(out) {
    const { patients, queue } = loadPatients(file.read());
    const invoices = [];

    for (;;) {
      MENU.forEach((l) => out(l));
      const choice = yield* askInt(out, "Choice: ", 1, 6);

      if (choice === 1) {
        const id = yield "Patient ID: ";
        if (!isValidId(id) || patients.has(id)) { out("Invalid or duplicate patient ID (2-10 letters/digits)."); continue; }
        const name = yield "Patient Name: ";
        if (name === "" || name.includes("|")) { out("Name cannot be empty or contain '|'."); continue; }
        const insured = (yield "Has insurance? (y/n): ").toLowerCase() === "y";
        patients.set(id, { id, name, insured, services: [] });
        queue.push(id);
        out(`${name} registered. Position in queue: ${queue.length}`);
      } else if (choice === 2) {
        if (queue.length === 0) { out("No patients are waiting."); continue; }
        const pt = patients.get(queue.shift());
        out(`Now examining: ${pt.name}`);
        pt.services = ["Consultation"];
        for (;;) {
          out("Extra services: 1 Blood Test 2 X-Ray 3 Vaccination 0 Finish");
          const pick = yield* askInt(out, "Choice: ", 0, 3);
          if (pick === 0) break;
          const service = EXTRA_SERVICES[pick - 1];
          pt.services.push(service);
          out(`${service} added.`);
        }
      } else if (choice === 3) {
        const pt = patients.get(yield "Patient ID: ");
        if (!pt || pt.services.length === 0) { out("Patient not found or not examined yet."); continue; }
        const lines = invoiceLines(pt);
        lines.forEach((l) => out(l));
        invoices.push(lines);
      } else if (choice === 4) {
        if (invoices.length === 0) { out("No invoices generated yet."); continue; }
        out("");
        out("Last Invoice:");
        invoices[invoices.length - 1].forEach((l) => out(l));
      } else if (choice === 5) {
        const counts = STAT_ROWS.map(() => [0, 0]);
        for (const pt of patients.values()) {
          for (const s of pt.services) {
            const row = STAT_ROWS.indexOf(s);
            if (row >= 0) counts[row][pt.insured ? 0 : 1] += 1;
          }
        }
        out("");
        out(pad("Service", 14) + pad("Insured", 10) + "Not insured");
        STAT_ROWS.forEach((s, i) => out(pad(s, 14) + pad(counts[i][0], 10) + counts[i][1]));
      } else {
        file.write(savePatients(patients));
        out("Data saved.");
        return;
      }
    }
  });
}

const CLINIC_SAMPLE =
  "P101|Omar Haddad|True|Consultation,Blood Test\n" +
  "P102|Lina Saleh|False|\n" +
  "P103|Yazan Khalil|False|Consultation,X-Ray,Vaccination\n" +
  "P104|Rania Odeh|True|\n";

Object.assign(Lab, { SERVICE_PRICES, INSURANCE_DISCOUNT, loadPatients, savePatients, invoiceLines, createClinic, CLINIC_SAMPLE });
})(globalThis.Lab = globalThis.Lab || {});
