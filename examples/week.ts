// A result used in the next sentence. Run with: bun examples/week.ts
import { language, type Obj } from "../src/index";

const { run, write } = language();
const make = (sentence: string, named?: Record<string, Obj>) => {
  const r = run(sentence, named);
  if (!r.ok) throw new Error(r.why);
  return r.made[0];
};

const week = make("Plan [tasks Paint the shelf 120, Repot the fern 60, Bake 90] into [week] with [timer 15].");
console.log(write(week));

const tune = make("Turn [week] into music and color it with [palette].", { week });
console.log(write(tune));
