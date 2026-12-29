// A ninth kind of object. Run with: bun examples/own-kind.ts
//
// The lamp declares two types and the interpreter needs no change. The chart,
// the week and the gradient can all go into it, because of what they give.
import { kinds, language, types, type Carry, type Kind } from "../src/index";

const lamp: Kind<{ shades: string[]; levels: number[] }, Carry> = {
  name: "lamp",
  words: ["light"],
  blank: { shades: ["#ffd9a0"], levels: [1] },
  gives: { heights: (d) => d.levels },
  takes: {
    colors: (d, shades) => ({ ...d, shades }),
    heights: (d, levels) => ({ ...d, levels }),
  },
};

const { run, fits } = language({ types, kinds: { ...kinds, lamp } });

for (const sentence of [
  "Map [chart 1 5 9 5] to a lamp and color the lamp with [gradient].",
  "Turn [week] into a lamp, then turn it into music.",
  "Send [timer 15] to the lamp.",
]) {
  const r = run(sentence);
  console.log(sentence);
  console.log(r.ok ? r.moves.map((m) => `  ${m.amount} from the ${m.from} to the ${m.to}`).join("\n") : `  ${r.why}`);
}
console.log(`A week now fits: ${fits("week").join(", ")}`);
