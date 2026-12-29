/* Reads a sentence made of words and objects, and carries it out. It knows a
   short list of words, and learns the rest from the kinds and types it is given. It stops at anything that could change the meaning,
   reports every other word it skipped, and never alters the objects it was
   given. */
import { called, connect, fits, kindOf, list, make, type Definition, type Obj } from "./language";

export type Part = string | Obj;
/** Where a word sits: which part of the sentence, and which characters. */
export type Span = { part: number; start: number; end: number };
/** One thing passed between two objects. */
export type Move = { type: string; amount: string; from: string; to: string; fromId: string; toId: string };
/** A way to finish a sentence that has no destination yet. */
export type Offer = { kind: string; text: string };
export type Outcome =
  | { ok: true; made: Obj[]; moves: Move[]; notes: string[]; skipped: Span[] }
  | { ok: false; why: string; at?: Span; offers?: Offer[]; skipped: Span[] };

type Token = Span & { word: string; obj?: Obj };
type Operand = { id: string; type?: string };

const words = (text: string) => new Set(text.split(" "));
/* The words of the language itself. Kinds and types bring their own. */
const VERBS = Object.entries({ move: "apply use map turn put send", make: "make", sort: "sort", reverse: "reverse flip" });
const ENDS = words(", . ; ! and then also");
const INTO = words("to into onto in on as");
const IT = words("it this that them these those");
const FILLER = words("the a an my our your please some of between each one all new");
/** Words that reverse or limit what comes after them. The list is not complete. */
const REFUSED = words("not no nor never none neither cannot cant dont wont without except unless if until when or instead only just skip ignore but half twice backwards");
const refused = { has: (w: string) => REFUSED.has(w) || w.endsWith("n't") };

class Stop extends Error {
  constructor(why: string, readonly at?: Span, readonly offers?: Offer[]) { super(why); }
}

export function tokens(parts: Part[]): Token[] {
  return parts.flatMap((p, part): Token[] =>
    typeof p !== "string"
      ? [{ part, start: 0, end: 0, word: "", obj: p }]
      : [...p.matchAll(/[\p{L}\p{N}'’-]+|[^\s\p{L}\p{N}]/gu)].map((m) => ({ part, start: m.index, end: m.index + m[0].length, word: m[0].toLowerCase().replace("’", "'") })),
  );
}

/** Every word a definition understands, sorted by what it does. */
function vocabulary(def: Definition) {
  const verbs = new Map<string, { does: string; only?: string }>(), kinds = new Map<string, string>(), carries = new Map<string, string>();
  for (const [does, all] of VERBS) for (const w of words(all)) verbs.set(w, { does });
  for (const [type, t] of Object.entries(def.types)) {
    for (const w of t.words) carries.set(w, type);
    for (const w of t.into ?? []) verbs.set(w, { does: "move", only: type });
    for (const w of t.onto ?? []) verbs.set(w, { does: "paint", only: type });
  }
  for (const [id, k] of Object.entries(def.kinds)) for (const w of [id, ...k.name.split(" "), ...(k.words ?? [])]) kinds.set(w.toLowerCase(), id);
  // One verb of each sort, for messages.
  const known = ["apply", "map", "turn", "make", ...Object.values(def.types).flatMap((t) => [...(t.into ?? []).slice(0, 1), ...(t.onto ?? []).slice(0, 1)]), "sort", "reverse"];
  return { verbs, kinds, carries, known: list(known) };
}

/** Carries out a sentence. The objects in it are never altered. Two parts
    with the same id are treated as one object. */
export function run(def: Definition, parts: Part[]): Outcome {
  const { verbs: VERB, kinds: KINDS, carries: CARRIES, known: KNOWN } = vocabulary(def);
  const all = tokens(parts), skipped: Span[] = [], moves: Move[] = [];
  const now = new Map<string, Obj>(); // the current version of every object
  const made: string[] = []; // what the sentence changed or created, in order
  let waiting: { op: Operand; at: Token }[] = []; // colors named before their target
  let i = 0, news = 0;
  for (const t of all) if (t.obj) { kindOf(def, t.obj); now.set(t.obj.id, t.obj); }

  const peek = () => all[i] as Token | undefined;
  const at = (set: { has(w: string): boolean }) => !!peek() && !peek()!.obj && set.has(peek()!.word);
  const name = (id: string) => kindOf(def, now.get(id)!).name;
  const last = () => made.at(-1);
  const touch = (o: Obj) => { now.set(o.id, o); if (made.includes(o.id)) made.splice(made.indexOf(o.id), 1); made.push(o.id); };
  const check = () => { if (at(refused)) throw new Stop(`I cannot follow “${peek()!.word}”. Skipping it could do the opposite of what you mean, so I stopped.`, peek()); };
  const skip = () => { const t = all[i++]; if (!FILLER.has(t.word)) skipped.push(t); };
  /** True when an object or the name of one comes next. */
  const thing = (from = i) => { let k = from; while (all[k] && !all[k].obj && FILLER.has(all[k].word)) k++; return !!all[k] && (!!all[k].obj || KINDS.has(all[k].word) || CARRIES.has(all[k].word)); };

  function operand(role: "source" | "target", missing: string): Operand {
    let type: string | undefined, noun: Token | undefined, known = false;
    for (let t = peek(); t; t = peek()) {
      check();
      if (t.obj) {
        const kind = noun && KINDS.get(noun.word);
        if (kind && kind !== t.obj.kind) throw new Stop(`You wrote “${noun!.word}”, but the object beside it is a ${kindOf(def, t.obj).name}.`, noun);
        i++; return { id: t.obj.id, type };
      }
      if (ENDS.has(t.word)) break;
      if (IT.has(t.word)) {
        i++; if (thing()) continue;
        if (!last()) throw new Stop(`Nothing has been made yet, so I do not know what “${t.word}” means.`, t);
        return { id: last()!, type };
      }
      if (CARRIES.has(t.word)) { type = CARRIES.get(t.word); i++; if (at(words("in of from"))) i++; continue; }
      if (KINDS.has(t.word)) { noun = t; known = all[i - 1]?.word === "the"; i++; continue; }
      if (INTO.has(t.word) || VERB.has(t.word) || t.word === "with" || t.word === "from") break;
      skip();
    }
    if (noun) {
      const kind = KINDS.get(noun.word)!;
      // “the music” is the one already made. “music” on its own is a new one.
      const old = role === "source" || known ? made.findLast((id) => now.get(id)!.kind === kind) : undefined;
      if (old) return { id: old, type };
      if (role === "source") throw new Stop(`There is no ${def.kinds[kind].name} to read from yet. Put one in the sentence.`, noun);
      do news++; while (now.has(`new-${news}`));
      const fresh = make(def, kind, `new-${news}`);
      now.set(fresh.id, fresh);
      return { id: fresh.id, type };
    }
    if (type) throw new Stop(`Say which object the ${def.types[type].words[0]} should come from or go to.`, all[i - 1]);
    throw new Stop(missing, all[i - 1]);
  }

  function give(from: Operand, to: Operand, where: Token, only?: string) {
    const link = connect(def, now.get(from.id)!, now.get(to.id)!, only ?? from.type ?? to.type);
    if (!link.ok) throw new Stop(link.why, where);
    moves.push({ type: link.type, amount: link.amount, from: name(from.id), to: name(to.id), fromId: from.id, toId: to.id });
    touch(link.object);
  }

  /** Any number of “with” objects, which go into the same target. */
  function extras() {
    const found: { op: Operand; at: Token }[] = [];
    for (;;) {
      let k = i; while (all[k] && !all[k].obj && ENDS.has(all[k].word)) k++;
      if (all[k]?.word === "with" && !all[k].obj) i = k + 1;
      else if (!(found.length && k > i && thing(k))) {
        const t = peek();
        if (!t || (!t.obj && ENDS.has(t.word))) return found;
        check();
        if (t.obj) throw new Stop(`I do not know what the ${kindOf(def, t.obj).name} is doing here. Try “with” before it.`, all[i - 1]);
        if (INTO.has(t.word) || t.word === "from") throw new Stop(`This instruction already has a place to go, so I cannot use “${t.word}”.`, t);
        if (VERB.has(t.word)) throw new Stop(`Put “and” before “${t.word}” to start another instruction.`, t);
        skip(); continue;
      } else i = k;
      const where = peek() ?? all[i - 1];
      found.push({ op: operand("source", "Put an object after “with”."), at: where });
    }
  }

  function clause(verb: Token) {
    const { does, only } = VERB.get(verb.word)!;
    const Verb = verb.word[0].toUpperCase() + verb.word.slice(1);

    if (does === "sort" || does === "reverse") {
      const what = operand("source", `Put an object after “${verb.word}”.`);
      const obj = now.get(what.id)!, change = kindOf(def, obj)[does as "sort" | "reverse"];
      if (!change) throw new Stop(`I cannot ${verb.word} the ${name(what.id)}. Its declaration does not say how.`, verb);
      touch({ ...obj, data: change(obj.data) });
      if (extras().length) throw new Stop(`“${Verb}” works on one object, so it has no use for “with”.`, verb);
      return;
    }
    if (does === "paint") {
      const to = operand("target", `Put an object after “${verb.word}”.`), rest = extras();
      if (!rest.length) throw new Stop(`Say what to ${verb.word} the ${name(to.id)} with. Add “with” and an object that gives ${called(def, only!)}.`, verb);
      for (const r of rest) give(r.op, to, r.at, only);
      return;
    }
    const first = operand(does === "make" ? "target" : "source", `Put an object after “${verb.word}”.`);
    if (does === "make" && !at(INTO)) {
      if (!at(words("from of"))) throw new Stop(`Say what to make the ${name(first.id)} from.`, verb);
      i++;
      const from = operand("source", `Say what to make the ${name(first.id)} from.`), rest = extras();
      for (const r of [...waiting, ...rest]) give(r.op, first, r.at);
      waiting = [];
      return give(from, first, verb);
    }
    if (!at(INTO)) {
      // “Apply the colors in X” may leave out the target. It means the last
      // thing made, or if nothing has been made, the next.
      const rest = !peek() || at(ENDS);
      if (rest && does === "move" && (verb.word === "apply" || verb.word === "use")) {
        if (last()) return give(first, { id: last()! }, verb);
        waiting.push({ op: first, at: verb }); return;
      }
      if (rest) throw nowhere(first, verb, "into ");
      extras(); throw nowhere(first, verb, "into ");
    }
    const link = all[i++];
    if (!peek()) throw nowhere(first, link, "");
    const to = operand("target", `Name an object or a kind of object after “${link.word}”.`), rest = extras();
    if (to.id === first.id) throw new Stop(`That would put the ${name(to.id)} into itself.`, link);
    // The extras go first, so a week knows its gaps before jobs arrive.
    for (const r of [...waiting, ...rest]) give(r.op, to, r.at);
    waiting = [];
    give(first, to, link, only);
  }

  function nowhere(from: Operand, where: Token, lead: string) {
    const kinds = fits(def, now.get(from.id)!.kind, from.type), nouns = kinds.map((k) => (def.kinds[k].bare ? "" : "a ") + def.kinds[k].name);
    if (!kinds.length) return new Stop(`Nothing here takes what the ${name(from.id)} gives.`, where);
    return new Stop(`Say where the ${name(from.id)} should go. It fits ${list(nouns, "or")}.`, where, peek() ? undefined : kinds.map((kind, n) => ({ kind, text: lead + nouns[n] })));
  }

  try {
    let done = 0;
    for (;;) {
      const lost = skipped.length;
      while (peek() && !(!peek()!.obj && VERB.has(peek()!.word))) {
        check();
        if (at(ENDS)) { i++; continue; }
        if (peek()!.obj || KINDS.has(peek()!.word) || CARRIES.has(peek()!.word)) {
          const odd = skipped[lost];
          if (odd) throw new Stop(`I do not know how to “${all.find((t) => t.part === odd.part && t.start === odd.start)!.word}”. I know ${KNOWN}.`, odd);
          throw new Stop(`Say what to do with the ${peek()!.obj ? kindOf(def, peek()!.obj!).name : peek()!.word}. Start with a word like map, plan or sort.`, peek());
        }
        skip();
      }
      if (!peek()) break;
      clause(all[i++]); done++;
    }
    if (!done) throw new Stop(skipped.length ? `I found no instruction here. I know ${KNOWN}.` : "Write an instruction, and put objects in it.");
    if (waiting.length) throw nowhere(waiting[0].op, waiting[0].at, "to ");
    const results = made.map((id) => now.get(id)!);
    const notes = results.flatMap((o) => kindOf(def, o).notes?.(o.data) ?? []);
    return { ok: true, made: results, moves, notes, skipped };
  } catch (e) {
    if (!(e instanceof Stop)) throw e;
    return { ok: false, why: e.message, at: e.at, offers: e.offers, skipped };
  }
}
