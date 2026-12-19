// Test helpers: an in-memory data file and a console-style transcript.

export function memFile(initial = null) {
  let text = initial;
  return { read: () => text, write: (t) => { text = t; }, get text() { return text; } };
}

/**
 * Runs the engine with the given input lines and returns what a console would show:
 * every printed line, and each prompt followed by the typed text.
 */
export function transcript(engine, inputs) {
  const shown = [];
  const take = (r) => {
    shown.push(...r.lines);
    return r.prompt;
  };
  let prompt = take(engine.start());
  for (const line of inputs) {
    if (prompt === null) throw new Error(`Program already ended before input "${line}"`);
    const r = engine.input(line);
    shown.push(prompt + line);
    prompt = take(r);
  }
  return { text: shown.join("\n"), ended: engine.ended, prompt };
}

/** Output printed for the given inputs only (menus and prompts removed), for focused checks. */
export function printed(engine, inputs) {
  const all = [];
  engine.start();
  for (const line of inputs) all.push(...engine.input(line).lines);
  return all;
}
