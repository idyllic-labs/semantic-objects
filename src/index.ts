import { kinds, types } from "./kinds";
import { connect, fits, make, type Definition, type Obj } from "./language";
import { guide, NotationError, read, write, writeAll } from "./notation";
import { run, type Outcome, type Part } from "./sentence";

/** The eight kinds and four types that come with the project. */
export const standard: Definition = { types, kinds };

/** A set of kinds and types, ready to use.
 *
 * ```ts
 * const { run } = language();
 * run("Map [chart 1 5 9 5] to music.");
 * ```
 */
export function language(def: Definition = standard) {
  return {
    def,
    /** Carries out a sentence, given as text or as words and objects. */
    run(sentence: string | Part[], named?: Record<string, Obj>): Outcome {
      try { return run(def, typeof sentence === "string" ? read(def, sentence, named) : sentence); }
      catch (e) {
        if (e instanceof NotationError) return { ok: false, why: e.message, at: e.at, skipped: [] };
        throw e;
      }
    },
    read: (text: string, named?: Record<string, Obj>) => read(def, text, named),
    write: (what: Obj | Part[]) => (Array.isArray(what) ? writeAll(def, what) : write(def, what)),
    make: (kind: string, id: string, data?: object) => make(def, kind, id, data),
    connect: (from: Obj, to: Obj, only?: string) => connect(def, from, to, only),
    fits: (kind: string, only?: string) => fits(def, kind, only),
    guide: () => guide(def),
  };
}

export { kinds, types } from "./kinds";
export type { Carry, Data, Job } from "./kinds";
export type { Definition, Kind, Link, Obj, Paint, Type } from "./language";
export { NotationError } from "./notation";
export type { Move, Offer, Outcome, Part, Span } from "./sentence";
export { wav } from "./wav";
