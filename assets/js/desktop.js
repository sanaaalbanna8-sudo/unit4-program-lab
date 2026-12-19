// Desktop window version of the car rental program, drawn inside the page.
(function (Lab) {
"use strict";

const { createRentalDesktop, wait, createHintBox } = Lab;

const WIN_WIDTH = 560;

const FIELDS = [
  { key: "id", label: "Car ID:", type: "text" },
  { key: "model", label: "Car Model:", type: "text" },
  { key: "count", label: "Number of cars:", type: "spin", min: 1, max: 50 },
  { key: "rate", label: "Daily rate:", type: "text" },
  { key: "customer", label: "Customer name:", type: "text" },
  { key: "days", label: "Days:", type: "spin", min: 1, max: 30 },
];

const ID_RULE = "حرف إنجليزي أولًا، ثم حروف أو أرقام (من 2 إلى 10 خانات)";

/** Arabic help for each control, shown in the hint bar on focus or hover. */
const HINTS = {
  id: `رمز نوع السيارة. لنوع جديد: ${ID_RULE}، مثل EC1. للاستئجار والإرجاع: رمز نوع موجود.`,
  model: "اسم الطراز بالإنجليزية، مثل Economy Hatchback. يُستخدم عند الإضافة فقط.",
  count: "عدد السيارات من هذا النوع (من 1 إلى 50). يُستخدم عند الإضافة فقط.",
  rate: "سعر الاستئجار لليوم الواحد، مثل 25.50. يُستخدم عند الإضافة فقط.",
  customer: "اسم الزبون بالإنجليزية، مثل Sami. يُستخدم عند الاستئجار.",
  days: "عدد أيام الاستئجار (من 1 إلى 30). يُستخدم عند الاستئجار.",
  add: "يضيف نوع سيارة جديدًا، من الحقول: Car ID و Car Model و Number of cars و Daily rate.",
  rent: "يستأجر سيارة، من الحقول: Car ID و Customer name و Days.",
  return: "يُرجع سيارة من النوع المكتوب في Car ID.",
  report: "يعرض تقرير الأسطول في القائمة السفلية.",
  last: "يعرض آخر سيارة أُرجعت.",
};
const GENERAL_HINT = "تُعبّأ الحقول المطلوبة ثم يُضغط أحد الأزرار. الوقوف على أي حقل أو زر يُظهر ما يحتاجه.";
const GENERAL_LIST = [
  "إضافة نوع: Car ID و Car Model و Number of cars و Daily rate، ثم Add Car Model",
  "استئجار: Car ID و Customer name و Days، ثم Rent Car",
  "إرجاع: Car ID، ثم Return Car",
  "إغلاق النافذة (×) يحفظ البيانات وينهي البرنامج",
];

const BUTTONS = [
  { key: "add", label: "Add Car Model" },
  { key: "rent", label: "Rent Car" },
  { key: "return", label: "Return Car" },
  { key: "report", label: "Fleet Report" },
  { key: "last", label: "Last Returned" },
];

function desktopMode(host, { store, onFileChange }) {
  host.innerHTML = `
    <div class="desk" dir="ltr" lang="en">
      <div class="desk-fit">
        <div class="win" role="group" aria-label="Car Rental Fleet System" hidden>
          <div class="win-title">
            <span class="win-icon" aria-hidden="true"></span>
            <span class="win-caption">Car Rental Fleet System</span>
            <button type="button" class="win-x" data-close aria-label="Close window">&#x2715;</button>
          </div>
          <div class="win-client">
            <div class="win-form">
              ${FIELDS.map((f) => `
                <label class="win-label" for="dk-${f.key}">${f.label}</label>
                ${f.type === "spin"
                  ? `<input id="dk-${f.key}" class="win-input win-spin" data-field="${f.key}" type="number" min="${f.min}" max="${f.max}" step="1" value="${f.min}">`
                  : `<input id="dk-${f.key}" class="win-input" data-field="${f.key}" type="text" autocomplete="off" spellcheck="false">`}
              `).join("")}
            </div>
            <div class="win-buttons">
              ${BUTTONS.map((b) => `<button type="button" class="win-btn" data-action="${b.key}">${b.label}</button>`).join("")}
            </div>
            <div class="win-list" role="log" aria-label="Output list" tabindex="0"></div>
          </div>
          <div class="win-modal" hidden>
            <div class="msgbox" role="alertdialog" aria-modal="true" aria-labelledby="dk-msg">
              <div class="msgbox-title"><button type="button" class="win-x" data-ok aria-label="Close message">&#x2715;</button></div>
              <div class="msgbox-text" id="dk-msg"></div>
              <div class="msgbox-foot"><button type="button" class="win-btn msgbox-ok" data-ok>OK</button></div>
            </div>
          </div>
        </div>
        <div class="desk-closed">
          <p class="desk-note"></p>
          <button type="button" class="btn btn-run" data-open></button>
        </div>
      </div>
    </div>`;

  const desk = host.querySelector(".desk");
  const fit = host.querySelector(".desk-fit");
  const win = host.querySelector(".win");
  const client = host.querySelector(".win-client");
  const list = host.querySelector(".win-list");
  const modal = host.querySelector(".win-modal");
  const msgText = host.querySelector(".msgbox-text");
  const closedBox = host.querySelector(".desk-closed");
  const closedNote = host.querySelector(".desk-note");
  const openBtn = host.querySelector("[data-open]");
  const fields = Object.fromEntries([...host.querySelectorAll("[data-field]")].map((i) => [i.dataset.field, i]));
  const buttons = Object.fromEntries([...host.querySelectorAll("[data-action]")].map((b) => [b.dataset.action, b]));

  const hint = createHintBox(host);
  const showGeneral = () => hint.show(app ? GENERAL_HINT : "الضغط على ▶ Run يفتح نافذة البرنامج.", app ? GENERAL_LIST : null);
  const hintFor = (node) => {
    const key = node?.dataset?.field ?? node?.dataset?.action;
    if (key && HINTS[key]) hint.show(HINTS[key]);
  };
  client.addEventListener("focusin", (e) => hintFor(e.target));
  client.addEventListener("mouseover", (e) => hintFor(e.target.closest("[data-field],[data-action]")));
  client.addEventListener("mouseleave", () => { if (!client.contains(document.activeElement)) showGeneral(); });
  client.addEventListener("focusout", (e) => { if (!client.contains(e.relatedTarget)) showGeneral(); });

  let app = null;
  let lastFocus = null;
  let scripted = false;

  /* Spin boxes behave like a numeric up-down: out of range snaps to the limit, junk goes back. */
  for (const input of host.querySelectorAll(".win-spin")) {
    let good = input.value;
    const settle = () => {
      const n = Number(input.value);
      if (input.value.trim() === "" || !Number.isFinite(n)) input.value = good;
      else input.value = String(Math.min(Number(input.max), Math.max(Number(input.min), Math.round(n))));
      good = input.value;
    };
    input.addEventListener("change", settle);
    input.addEventListener("blur", settle);
    input.settle = settle;
  }
  const spinValue = (key) => { fields[key].settle(); return Number(fields[key].value); };

  /* Scale the fixed-size window down on narrow screens. */
  const resize = () => {
    const scale = Math.min(1, desk.clientWidth / (WIN_WIDTH + 8));
    fit.style.setProperty("--scale", String(scale));
    fit.style.height = win.hidden ? "" : `${(win.offsetHeight + 8) * scale}px`;
  };
  new ResizeObserver(resize).observe(desk);

  function addLines(lines) {
    for (const text of lines) {
      const row = document.createElement("div");
      row.className = "win-row";
      row.textContent = text;
      list.append(row);
    }
    list.scrollTop = list.scrollHeight;
  }

  function messageBox(text) {
    msgText.textContent = text;
    modal.hidden = false;
    client.inert = true;
    win.querySelector(".win-title [data-close]").disabled = true;
    lastFocus = document.activeElement;
    if (!scripted) modal.querySelector(".msgbox-ok").focus();
  }

  function dismissMessage() {
    modal.hidden = true;
    client.inert = false;
    win.querySelector(".win-title [data-close]").disabled = false;
    if (lastFocus && !scripted) lastFocus.focus();
  }

  function apply(result) {
    addLines(result.lines);
    if (result.message) messageBox(result.message);
  }

  const actions = {
    add: () => apply(app.addModel({
      id: fields.id.value, model: fields.model.value, count: spinValue("count"), rate: fields.rate.value,
    })),
    rent: () => apply(app.rent({ id: fields.id.value, customer: fields.customer.value, days: spinValue("days") })),
    return: () => apply(app.giveBack({ id: fields.id.value })),
    report: () => apply(app.report()),
    last: () => apply(app.lastReturned()),
  };

  Object.entries(buttons).forEach(([key, b]) => b.addEventListener("click", () => { if (app) actions[key](); }));
  host.querySelectorAll("[data-ok]").forEach((b) => b.addEventListener("click", dismissMessage));
  modal.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === "Escape") { e.preventDefault(); dismissMessage(); }
  });
  host.querySelector("[data-close]").addEventListener("click", () => close());
  openBtn.addEventListener("click", () => open());

  function showClosed(note, label) {
    win.hidden = true;
    closedBox.hidden = false;
    closedNote.textContent = note;
    closedNote.hidden = !note;
    openBtn.textContent = label;
    resize();
    showGeneral();
  }

  function open() {
    list.replaceChildren();
    for (const f of Object.values(fields)) f.value = f.type === "number" ? f.min : "";
    modal.hidden = true;
    client.inert = false;
    win.hidden = false;
    closedBox.hidden = true;
    app = createRentalDesktop({ read: () => store.read(), write: (t) => { store.write(t); onFileChange(); } });
    apply(app.open());
    resize();
    showGeneral();
    if (!scripted) fields.id.focus();
  }

  function close() {
    if (!app) return;
    app.close();
    app = null;
    showClosed("Program closed.", "Open again");
  }

  function reset() {
    app = null;
    showClosed("", "▶ Run");
  }

  /* ---- scripted demo: fills fields and clicks buttons visibly ---- */
  async function typeInto(key, value) {
    const input = fields[key];
    input.classList.add("is-active");
    hintFor(input);
    input.value = "";
    if (input.type === "number") { await wait(200); input.value = String(value); input.settle(); }
    else for (const ch of String(value)) { input.value += ch; await wait(45); }
    await wait(150);
    input.classList.remove("is-active");
  }

  async function press(button) {
    button.classList.add("is-pressed");
    hintFor(button);
    await wait(220);
    button.classList.remove("is-pressed");
    button.click();
  }

  async function scenario(steps) {
    scripted = true;
    desk.classList.add("is-auto");
    try {
      reset();
      await wait(300);
      open();
      for (const step of steps) {
        await wait(380);
        if (step.fill) for (const [key, value] of Object.entries(step.fill)) await typeInto(key, value);
        if (step.click) await press(buttons[step.click]);
        if (step.ok) { await wait(900); await press(modal.querySelector(".msgbox-ok")); }
      }
    } finally {
      scripted = false;
      desk.classList.remove("is-auto");
    }
  }

  reset();
  return { reset, scenario };
}

Object.assign(Lab, { desktopMode });
})(globalThis.Lab = globalThis.Lab || {});
