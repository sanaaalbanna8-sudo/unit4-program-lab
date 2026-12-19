// Reusable terminal window. It only shows text and collects typed lines; it knows nothing about programs.
(function (Lab) {
"use strict";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

class Terminal {
  /** @param {HTMLElement} host  @param {(line: string) => void} onSubmit */
  constructor(host, onSubmit) {
    this.onSubmit = onSubmit;
    this.history = [];
    this.historyPos = 0;
    this.locked = false;

    host.innerHTML = `
      <div class="term" dir="ltr" lang="en">
        <div class="term-bar">
          <span class="term-dots" aria-hidden="true"><i></i><i></i><i></i></span>
          <span class="term-title">Command Prompt</span>
        </div>
        <div class="term-screen">
          <div class="term-log" role="log" aria-label="Program output"></div>
          <label class="term-line" hidden>
            <span class="term-prompt"></span>
            <input class="term-input" type="text" autocomplete="off" autocapitalize="off"
              autocorrect="off" spellcheck="false" enterkeyhint="send" aria-label="Program input">
          </label>
        </div>
        <div class="term-cover"></div>
      </div>`;

    this.screen = host.querySelector(".term-screen");
    this.log = host.querySelector(".term-log");
    this.line = host.querySelector(".term-line");
    this.promptEl = host.querySelector(".term-prompt");
    this.input = host.querySelector(".term-input");
    this.cover = host.querySelector(".term-cover");

    this.input.addEventListener("keydown", (e) => this.#onKey(e));
    this.screen.addEventListener("click", () => {
      if (!this.line.hidden && window.getSelection().isCollapsed) this.input.focus();
    });
    host.querySelector(".term").addEventListener("keydown", (e) => {
      if (e.ctrlKey && (e.key === "l" || e.key === "L")) { e.preventDefault(); this.clear(); }
    });
  }

  /** Shows a centred button over the screen (Run / Run again). Pass null to hide it. */
  setCover(label, action) {
    this.cover.replaceChildren();
    this.cover.hidden = !label;
    this.cover.classList.toggle("is-start", this.log.childElementCount === 0);
    if (!label) return;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-run";
    b.textContent = label;
    b.addEventListener("click", action);
    this.cover.append(b);
    b.focus({ preventScroll: true });
  }

  write(lines, kind = "") {
    const frag = document.createDocumentFragment();
    for (const text of lines) {
      const div = document.createElement("div");
      div.className = kind ? `tl ${kind}` : "tl";
      div.textContent = text === "" ? "\u00a0" : text;
      frag.append(div);
    }
    this.log.append(frag);
    this.#scroll();
  }

  /** Waits for input after `prompt`; null hides the input line. */
  ask(prompt) {
    if (prompt === null) { this.line.hidden = true; return; }
    this.promptEl.textContent = prompt;
    this.line.hidden = false;
    this.input.value = "";
    this.input.readOnly = this.locked;
    this.#scroll();
    if (!this.locked) this.input.focus({ preventScroll: true });
  }

  get waiting() { return !this.line.hidden; }

  /** While locked (a scenario is typing) the student cannot type. */
  lock(on) {
    this.locked = on;
    this.input.readOnly = on;
    this.screen.classList.toggle("is-auto", on);
    if (!on && this.waiting) this.input.focus({ preventScroll: true });
  }

  clear() {
    this.log.replaceChildren();
    if (this.waiting) this.input.focus();
  }

  /** Types text one character at a time, then presses Enter. */
  async type(text, speed = 45) {
    this.input.value = "";
    for (const ch of text) {
      this.input.value += ch;
      await wait(speed);
    }
    await wait(180);
    this.#submit();
  }

  #submit() {
    const value = this.input.value;
    this.write([this.promptEl.textContent + value], "echo");
    if (value !== "") this.history.push(value);
    this.historyPos = this.history.length;
    this.line.hidden = true;
    this.onSubmit(value);
  }

  #onKey(e) {
    if (this.locked) { e.preventDefault(); return; }
    if (e.key === "Enter") { e.preventDefault(); this.#submit(); return; }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      if (this.history.length === 0) return;
      e.preventDefault();
      const step = e.key === "ArrowUp" ? -1 : 1;
      this.historyPos = Math.min(this.history.length, Math.max(0, this.historyPos + step));
      this.input.value = this.history[this.historyPos] ?? "";
      const end = this.input.value.length;
      this.input.setSelectionRange(end, end);
    }
  }

  #scroll() {
    this.screen.scrollTop = this.screen.scrollHeight;
  }
}

Object.assign(Lab, { Terminal });
})(globalThis.Lab = globalThis.Lab || {});
