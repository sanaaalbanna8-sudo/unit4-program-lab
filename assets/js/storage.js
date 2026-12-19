// localStorage wrapper that behaves like one text file. Falls back to memory if storage is blocked or full.
(function (Lab) {
"use strict";

const memory = new Map();

function textStore(key) {
  return {
    read() {
      if (memory.has(key)) return memory.get(key);
      try { return localStorage.getItem(key); } catch { return null; }
    },
    write(text) {
      try { localStorage.setItem(key, text); memory.delete(key); } catch { memory.set(key, text); }
    },
    remove() {
      memory.delete(key);
      try { localStorage.removeItem(key); } catch { /* nothing stored */ }
    },
  };
}

Object.assign(Lab, { textStore });
})(globalThis.Lab = globalThis.Lab || {});
