// Builds a program page: the run area for each mode and the Arabic side panel.
(function (Lab) {
"use strict";

const { Terminal, textStore } = Lab;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Scenario step that starts the program again after it has ended. */
const RUN_AGAIN = Symbol("run-again");

const STARTUP = ["Starting program...", "Ready."];

/* ---------------- hint bar (Arabic help under the run area) ---------------- */

const hintSetting = textStore("lab.hints");

/** A bar that explains, in Arabic, what the program is waiting for. Remembers show/hide. */
function createHintBox(host) {
  const box = document.createElement("div");
  box.className = "hint";
  box.dir = "rtl";
  box.innerHTML = `
    <div class="hint-head">
      <span class="hint-title">تلميح</span>
      <button type="button" class="hint-toggle"></button>
    </div>
    <div class="hint-body" aria-live="polite">
      <p class="hint-text"></p>
      <ul class="hint-list"></ul>
    </div>`;
  host.append(box);
  const body = box.querySelector(".hint-body");
  const text = box.querySelector(".hint-text");
  const list = box.querySelector(".hint-list");
  const toggle = box.querySelector(".hint-toggle");
  let on = hintSetting.read() !== "off";

  const paint = () => {
    body.hidden = !on;
    box.classList.toggle("is-off", !on);
    toggle.textContent = on ? "إخفاء التلميحات" : "إظهار التلميحات";
    toggle.setAttribute("aria-expanded", String(on));
  };
  toggle.addEventListener("click", () => { on = !on; hintSetting.write(on ? "on" : "off"); paint(); });
  paint();

  return {
    /** text: string, items: optional array of strings shown as a list. Pass null to hide the bar. */
    show(message, items = null) {
      box.hidden = !message;
      text.textContent = message ?? "";
      list.replaceChildren(...(items ?? []).map((t) => {
        const li = document.createElement("li");
        li.textContent = t;
        return li;
      }));
      list.hidden = !items;
    },
  };
}

/* ---------------- console mode ---------------- */

/** True when the program has just shown (or re-asked) its main menu. */
const atMainMenu = (lines) =>
  lines.some((l) => l === "6 Save and Exit" || l === "Please enter a number between 1 and 6.");

const MAIN_MENU_HINT = "المطلوب: رقم الخيار ثم Enter. معاني الخيارات:";
const START_HINT = "الضغط على ▶ Run يشغّل البرنامج، ثم تُكتب الإجابات في السطر الأخير بعد السؤال ويُضغط Enter.";

/**
 * hints: { menu: [6 Arabic strings], prompt(prompt, menuChoice) -> Arabic string }
 */
function consoleMode(host, { createEngine, store, onFileChange, hints }) {
  let engine = null;
  let running = false;
  let lastLines = [];
  let prompt = null;
  let menuChoice = null;

  const termHost = document.createElement("div");
  host.append(termHost);
  const hint = createHintBox(host);

  const term = new Terminal(termHost, (line) => {
    if (prompt === "Choice: " && atMainMenu(lastLines)) menuChoice = line.trim();
    show(engine.input(line));
  });
  const file = { read: () => store.read(), write: (t) => { store.write(t); onFileChange(); } };

  function updateHint() {
    if (!running || prompt === null) {
      hint.show(running ? null : START_HINT);
      return;
    }
    if (prompt === "Choice: " && atMainMenu(lastLines)) hint.show(MAIN_MENU_HINT, hints.menu);
    else hint.show(hints.prompt(prompt, menuChoice));
  }

  function show(r) {
    lastLines = r.lines;
    prompt = r.prompt;
    term.write(r.lines);
    if (engine.ended) {
      running = false;
      term.ask(null);
      term.write(["Program ended."], "sys");
      term.setCover("Run again", () => run());
    } else {
      term.ask(r.prompt);
    }
    updateHint();
  }

  async function run() {
    if (running) return;
    running = true;
    prompt = null;
    menuChoice = null;
    updateHint();
    term.setCover(null);
    for (const l of STARTUP) { term.write([l], "sys"); await wait(260); }
    engine = createEngine(file);
    show(engine.start());
  }

  function reset() {
    running = false;
    engine = null;
    prompt = null;
    term.ask(null);
    term.clear();
    term.setCover("▶ Run", () => run());
    updateHint();
  }

  async function scenario(steps) {
    reset();
    term.setCover(null);
    term.lock(true);
    try {
      await run();
      for (const step of steps) {
        await wait(320);
        if (step === RUN_AGAIN) { await wait(500); await run(); continue; }
        if (!term.waiting) break;
        await term.type(step);
      }
    } finally {
      term.lock(false);
    }
  }

  reset();
  return { run, reset, scenario };
}

/* ---------------- side panel ---------------- */

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
}

function section(title, open, ...body) {
  return el("details", { class: "panel", ...(open ? { open: "" } : {}) },
    el("summary", {}, title), el("div", { class: "panel-body" }, ...body));
}

/**
 * config: {
 *   program, about: { purpose, can: [] },
 *   modes: [{ id, label?, fileKey, sample, scenarios: [{ label, steps }], mount(host, ctx) -> { reset, scenario } }]
 * }
 */
function setupPage(config) {
  const stage = document.getElementById("stage");
  const side = document.getElementById("side");
  const notesKey = `lab.${config.program}.notes`;
  const notesStore = textStore(notesKey);

  let busy = false;
  let current = null;

  /* -- data file viewer -- */
  const fileView = el("pre", { class: "file-view", dir: "ltr", lang: "en", tabindex: "0", "aria-label": "Data file content" });
  const fileEmpty = el("p", { class: "muted" }, "لا يوجد ملف بعد. يُنشأ الملف عند الحفظ.");
  const fileLabel = el("p", { class: "file-label" });
  const refreshFile = () => {
    const text = current.store.read();
    fileEmpty.hidden = text !== null;
    fileView.hidden = text === null;
    fileView.textContent = text ?? "";
    fileLabel.textContent = current.label ? `ملف ${current.label}` : "";
    fileLabel.hidden = !current.label;
  };

  /* -- modes -- */
  const modes = config.modes.map((m) => {
    const host = el("div", { class: "mode-host", "data-mode": m.id });
    stage.append(host);
    const store = textStore(m.fileKey);
    const mode = { ...m, host, store };
    mode.ctl = m.mount(host, { store, onFileChange: () => { if (current === mode) refreshFile(); } });
    return mode;
  });

  /* -- quick scenarios -- */
  const scenarioBox = el("div", { class: "btn-stack" });
  const lockables = [];
  const setBusy = (on) => {
    busy = on;
    lockables.forEach((b) => { b.disabled = on; });
    document.body.classList.toggle("is-busy", on);
  };

  async function runScenario(s) {
    if (busy) return;
    if (current.store.read() !== null &&
        !confirm("التجربة السريعة تبدأ ببرنامج جديد بلا ملف بيانات، لذلك سيُحذف ملف البيانات الحالي. هل نتابع؟")) return;
    current.store.remove();
    refreshFile();
    setBusy(true);
    try { await current.ctl.scenario(s.steps); } finally { setBusy(false); refreshFile(); }
  }

  function renderScenarios() {
    scenarioBox.replaceChildren();
    lockables.length = 0;
    current.scenarios.forEach((s) => {
      const b = el("button", { type: "button", class: "btn btn-soft", onclick: () => runScenario(s) }, s.label);
      lockables.push(b);
      scenarioBox.append(b);
    });
    const sample = el("button", {
      type: "button", class: "btn btn-outline",
      onclick: () => {
        if (current.store.read() !== null && !confirm("سيُستبدل ملف البيانات الحالي بملف تجريبي. هل نتابع؟")) return;
        current.store.write(current.sample);
        refreshFile();
        current.ctl.reset();
      },
    }, "ملف تجريبي");
    lockables.push(sample, deleteBtn, ...modeButtons);
    scenarioBox.append(sample);
  }

  /* -- delete file -- */
  const deleteBtn = el("button", {
    type: "button", class: "btn btn-danger",
    onclick: () => {
      if (!confirm("سيُحذف ملف البيانات ويبدأ البرنامج من جديد كأنه يعمل لأول مرة. هل نتابع؟")) return;
      current.store.remove();
      refreshFile();
      current.ctl.reset();
    },
  }, "حذف ملف البيانات");

  /* -- mode switch (only when there are two modes) -- */
  const modeButtons = [];
  if (modes.length > 1) {
    const bar = el("div", { class: "mode-switch", role: "radiogroup", "aria-label": "نسخة البرنامج", dir: "rtl" });
    modes.forEach((m) => {
      const b = el("button", {
        type: "button", role: "radio", class: "mode-btn", "data-mode": m.id,
        onclick: () => { if (!busy && current !== m) select(m); },
      }, m.label);
      modeButtons.push(b);
      bar.append(b);
    });
    stage.prepend(bar);
  }

  function select(mode) {
    current = mode;
    modes.forEach((m) => { m.host.hidden = m !== mode; });
    modeButtons.forEach((b) => b.setAttribute("aria-checked", String(b.dataset.mode === mode.id)));
    mode.ctl.reset();
    renderScenarios();
    refreshFile();
  }

  /* -- notes -- */
  const notes = el("textarea", { class: "notes", rows: "8", "aria-label": "دفتر ملاحظاتي",
    placeholder: "ماذا يفعل البرنامج؟ ماذا حدث عند إدخال قيمة خاطئة؟ ماذا بقي بعد إعادة التشغيل؟" });
  notes.value = notesStore.read() ?? "";
  let saveTimer = 0;
  const savedNote = el("span", { class: "muted small", "aria-live": "polite" });
  notes.addEventListener("input", () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { notesStore.write(notes.value); savedNote.textContent = "حُفظت الملاحظات"; }, 400);
  });
  const exportBtn = el("button", {
    type: "button", class: "btn btn-outline",
    onclick: () => {
      const blob = new Blob([`\ufeff${config.titleEn}\n\n${notes.value}`], { type: "text/plain;charset=utf-8" });
      const a = el("a", { href: URL.createObjectURL(blob), download: `my-notes-${config.program}.txt` });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
  }, "تصدير ملاحظاتي (txt)");

  /* -- assemble panel -- */
  side.append(
    section("عن البرنامج", true,
      el("p", {}, config.about.purpose),
      el("h3", {}, "ماذا يمكنك أن تفعل؟"),
      el("ul", {}, ...config.about.can.map((t) => el("li", {}, t)))),
    section("ملف البيانات", true,
      el("p", { class: "muted small" }, "هذا ما يكتبه البرنامج في ملف البيانات عند الحفظ، ويقرؤه تلقائيًا عند التشغيل التالي."),
      fileLabel, fileEmpty, fileView),
    section("دفتر ملاحظاتي", false, notes, el("div", { class: "row" }, exportBtn, savedNote)),
    section("تجربة سريعة", false,
      el("p", { class: "muted small" }, "يكتب البرنامج الأوامر أمامك حرفًا حرفًا، وتظهر استجابته الحقيقية. بعد انتهاء التجربة يمكنك المتابعة بنفسك."),
      scenarioBox),
    section("حذف ملف البيانات", false,
      el("p", { class: "muted small" }, "لتجربة تشغيل البرنامج أول مرة، بلا أي بيانات محفوظة."),
      deleteBtn),
  );

  select(modes[0]);
}

Object.assign(Lab, { wait, RUN_AGAIN, createHintBox, consoleMode, setupPage });
})(globalThis.Lab = globalThis.Lab || {});
