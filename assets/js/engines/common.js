// Shared helpers for the program engines. Pure logic: no DOM, no storage access.
(function (Lab) {
"use strict";

/**
 * Wraps a program written as a generator. The generator receives `out(text)`
 * to print one line, and `yield prompt` waits for one line of input.
 * start()  -> { lines, prompt }   (prompt is null once the program has ended)
 * input(s) -> { lines, prompt }
 * ended    -> true after the program finished
 */
function makeEngine(program) {
  let gen = null;
  let buffer = [];
  let ended = false;
  const out = (text = "") => { buffer.push(String(text)); };

  function step(value) {
    const r = gen.next(value);
    ended = Boolean(r.done);
    const lines = buffer;
    buffer = [];
    return { lines, prompt: ended ? null : r.value };
  }

  return {
    start() {
      buffer = [];
      ended = false;
      gen = program(out);
      return step(undefined);
    },
    input(line) {
      if (!gen || ended) return { lines: [], prompt: null };
      return step(String(line ?? "").trim());
    },
    get ended() { return ended; },
  };
}

/** ID rule shared by all three programs: 2-10 chars, first a letter, all letters or digits (ASCII). */
const isValidId = (text) => /^[A-Za-z][A-Za-z0-9]{1,9}$/.test(text);

/** Whole text must be digits and the value must be in [min, max]. */
function parseIntInRange(text, min, max) {
  if (!/^\d+$/.test(text)) return null;
  const n = Number(text);
  return n >= min && n <= max ? n : null;
}

/** Ask until a whole number in [min, max] is typed. Use with `yield*`. */
function* askInt(out, prompt, min, max) {
  for (;;) {
    const text = yield prompt;
    const n = parseIntInRange(text, min, max);
    if (n !== null) return n;
    out(`Please enter a number between ${min} and ${max}.`);
  }
}

/** A plain decimal number, optional sign and exponent (as a stream would read it). */
const NUMBER_RE = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;
function parseNumber(text) {
  if (!NUMBER_RE.test(text)) return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

const isIntText = (text) => /^-?\d+$/.test(text);

const pad = (text, width) => String(text).padEnd(width, " ");

/**
 * Two decimals for a binary double, rounding exact ties to even
 * (the way printf-style fixed formatting does). Non-tie values round to nearest.
 */
function fixed2(x) {
  const t = x * 200;
  if (Math.abs(x) < 1e12 && Number.isInteger(x * 8) && Number.isInteger(t) && Math.abs(t) % 2 === 1) {
    const towardZero = (t - Math.sign(t)) / 2;
    const even = towardZero % 2 === 0 ? towardZero : towardZero + Math.sign(t);
    return (even / 100).toFixed(2);
  }
  const s = x.toFixed(2);
  return s === "-0.00" ? "0.00" : s;
}

const stripZeros = (s) => (s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, "") : s);

/** Default stream formatting of a double: 6 significant digits, like printf "%g". */
function formatG(x) {
  if (x === 0) return "0";
  const [mant, expText] = x.toExponential(5).split("e");
  const e = Number(expText);
  if (e < -4 || e >= 6) {
    return `${stripZeros(mant)}e${e < 0 ? "-" : "+"}${String(Math.abs(e)).padStart(2, "0")}`;
  }
  return stripZeros(x.toFixed(5 - e));
}

/** Splits saved file text into non-empty lines. */
const fileLines = (text) => String(text ?? "").split(/\r?\n/).filter((l) => l !== "");

Object.assign(Lab, { makeEngine, isValidId, parseIntInRange, askInt, parseNumber, isIntText, pad, fixed2, formatG, fileLines });
})(globalThis.Lab = globalThis.Lab || {});
