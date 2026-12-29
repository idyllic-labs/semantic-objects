/* Sentences as plain text. An object is written between square brackets:
   its kind, then its contents, as in [chart 1 5 9 5] or [timer 15]. */
import { called, gives, kindOf, list, make, takes, type Definition, type Obj } from "./language";
import type { Part, Span } from "./sentence";

/** A mistake inside a pair of brackets. `at` is where it sits in the text. */
export class NotationError extends Error {
  constructor(message: string, readonly at: Span) { super(message); this.name = "NotationError"; }
}

/** Splits text into words and objects. `named` holds objects that can be used by name. */
export function read(def: Definition, text: string, named: Record<string, Obj> = {}): Part[] {
  const parts: Part[] = [];
  let from = 0;
  for (const m of text.matchAll(/\[([^[\]]*)\]/g)) {
    const at = { part: 0, start: m.index, end: m.index + m[0].length };
    parts.push(text.slice(from, m.index), object(def, m[1].trim(), named, at, `object-${parts.length}`));
    from = at.end;
  }
  const rest = text.slice(from), stray = text.search(/\[[^\]]*$|^[^[]*\]/);
  if (stray >= 0 && /[[\]]/.test(parts.filter((p) => typeof p === "string").join("") + rest)) throw new NotationError("A square bracket is missing its partner.", { part: 0, start: Math.max(0, text.search(/[[\]]/)), end: text.length });
  return [...parts, rest];
}

function object(def: Definition, inside: string, named: Record<string, Obj>, at: Span, id: string): Obj {
  // A name stands for the same object wherever it appears in the sentence.
  if (Object.hasOwn(named, inside)) return { ...named[inside], id: `named-${inside}` };
  const lower = inside.toLowerCase();
  // The longest name wins, so “task list” is not read as “task”.
  const [name, kind] = Object.entries(def.kinds).flatMap(([k, v]) => [k, v.name, ...(v.words ?? [])].map((n) => [n.toLowerCase(), k] as const))
    .filter(([n]) => lower === n || lower.startsWith(`${n} `)).sort((a, b) => b[0].length - a[0].length)[0] ?? [];
  if (!name || !kind) {
    const known = [...Object.values(def.kinds).map((k) => k.name), ...Object.keys(named)];
    throw new NotationError(`I do not know “${inside}”. I know ${list(known)}.`, at);
  }
  const contents = inside.slice(name.length).trim();
  if (!contents) return make(def, kind, id);
  try {
    const text = def.kinds[kind].text;
    return make(def, kind, id, text ? text.read(contents) : json(contents));
  } catch (e) { throw new NotationError(`In the ${def.kinds[kind].name}, ${lowerFirst((e as Error).message)}`, at); }
}
function json(text: string) {
  try { return JSON.parse(text); } catch { throw new Error(`“${text}” should be JSON, because this kind declares no text form of its own.`); }
}
const lowerFirst = (s: string) => s[0].toLowerCase() + s.slice(1);

/** One object as text. Reading it back gives the same data. */
export function write(def: Definition, obj: Obj): string {
  const kind = kindOf(def, obj);
  return `[${kind.name} ${kind.text ? kind.text.write(obj.data) : JSON.stringify(obj.data)}]`;
}
export const writeAll = (def: Definition, parts: Part[]) => parts.map((p) => (typeof p === "string" ? p : write(def, p))).join("");

/** What each kind gives and takes, for a person or a model to read. */
export function guide(def: Definition): string {
  const say = (ts: string[]) => list(ts.map((t) => called(def, t))) || "nothing";
  const width = Math.max(...Object.values(def.kinds).map((k) => k.name.length));
  return Object.entries(def.kinds).map(([id, k]) => `${k.name.padEnd(width)}  gives ${say(gives(def, id))}. takes ${say(takes(def, id))}.\n${" ".repeat(width)}  ${write(def, make(def, id, id))}`).join("\n");
}
