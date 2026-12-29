/* What an object is, and when two of them can be connected.

   An object has a kind. A kind says what its objects can give and what they
   can take, using a short list of types that every kind shares. Two objects
   connect when one gives a type the other takes. Nothing here knows about
   charts or music. Those are declared in kinds.ts, and yours can be too. */

/** One object. `from` names the objects a result was made out of. */
export interface Obj<D = any> { id: string; kind: string; data: D; from?: string[] }

/** Something objects can pass to each other, such as colors. */
export interface Type<V = any> {
  /** Words that name it in a sentence. The first is used in messages. */
  words: string[];
  /** How a message refers to it, if not by its first word: "a length". */
  called?: string;
  /** Verbs that always move this type into their target: plan X into Y. */
  into?: string[];
  /** Verbs whose target comes first: color Y with X. */
  onto?: string[];
  /** The amount, in words: "8 heights". */
  say(value: V): string;
}

/** `D` is the data one object holds. `C` maps the name of each type to its value. */
export interface Kind<D = any, C = any> {
  name: string;
  /** Other words for it in a sentence. */
  words?: string[];
  /** True for names that take no article, such as music. */
  bare?: boolean;
  /** The data of a new object. */
  blank: D;
  gives: { [T in keyof C]?: (data: D) => C[T] };
  takes: { [T in keyof C]?: (data: D, value: C[T]) => D };
  sort?(data: D): D;
  reverse?(data: D): D;
  /** Anything a person should be told about a result. */
  notes?(data: D): string[];
  /** The object between square brackets, for typing it by hand. JSON if left out. */
  text?: { read(text: string): D; write(data: D): string };
  /** The object as lines of text. */
  draw?(data: D, paint: Paint): string[];
}
/** Colors a piece of text, or returns it unchanged where color is off. */
export type Paint = (text: string, hex: string) => string;

/** The order of `types` matters: the first type that fits is the one used. */
export interface Definition { types: Record<string, Type>; kinds: Record<string, Kind> }

export const kindOf = (def: Definition, obj: Obj): Kind => {
  const kind = Object.hasOwn(def.kinds, obj.kind) ? def.kinds[obj.kind] : undefined;
  if (!kind) throw new Error(`There is no kind called “${obj.kind}”. The kinds are ${list(Object.keys(def.kinds))}.`);
  return kind;
};
export const gives = (def: Definition, kind: string) => Object.keys(def.types).filter((t) => def.kinds[kind].gives[t]);
export const takes = (def: Definition, kind: string) => Object.keys(def.types).filter((t) => def.kinds[kind].takes[t]);
export const called = (def: Definition, type: string) => def.types[type].called ?? def.types[type].words[0];

/** A new object with the kind's blank data, or with `data` laid over it. */
export function make(def: Definition, kind: string, id: string, data: object = {}): Obj {
  const blank = kindOf(def, { id, kind, data }).blank;
  return { id, kind, data: { ...structuredClone(blank), ...data } };
}

/** The kinds that objects of this kind could go into. */
export const fits = (def: Definition, kind: string, only?: string) =>
  Object.keys(def.kinds).filter((k) => k !== kind && match(def, kind, k, only));

/** The type that would pass between two kinds, or undefined. */
export const match = (def: Definition, from: string, to: string, only?: string) =>
  gives(def, from).find((t) => (!only || t === only) && def.kinds[to].takes[t]);

export type Link = { ok: true; object: Obj; type: string; amount: string } | { ok: false; why: string };

/** Passes one type of thing from `from` into a copy of `to`. */
export function connect(def: Definition, from: Obj, to: Obj, only?: string): Link {
  const a = kindOf(def, from), b = kindOf(def, to);
  const given = list(gives(def, from.kind).map((t) => called(def, t))) || "nothing";
  const taken = (word: string) => list(takes(def, to.kind).map((t) => called(def, t)), word) || "nothing";
  if (only && !a.gives[only]) return { ok: false, why: `The ${a.name} has no ${def.types[only].words[0]} to give. It gives ${given}.` };
  if (only && !b.takes[only]) return { ok: false, why: `The ${b.name} cannot take ${called(def, only)}. It takes ${taken("and")}.` };
  const type = match(def, from.kind, to.kind, only);
  if (!type) return { ok: false, why: `The ${a.name} gives ${given}. The ${b.name} takes ${taken("or")}. Nothing fits.` };
  const value = a.gives[type]!(from.data);
  if (value == null || value === 0 || (Array.isArray(value) && !value.length)) return { ok: false, why: `The ${a.name} is empty, so it has no ${def.types[type].words[0]} to give.` };
  const object = { ...to, data: b.takes[type]!(to.data, value), from: [...new Set([...(to.from ?? []), a.name])] };
  return { ok: true, object, type, amount: def.types[type].say(value) };
}

export const list = (items: string[], word = "and") => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} ${word} ${items.at(-1)}`);
export const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
