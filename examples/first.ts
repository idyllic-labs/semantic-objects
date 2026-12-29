// The example in the README. Run with: bun examples/first.ts
import { language } from "../src/index";

const { run, write } = language();

const result = run("Map [chart 1 5 9 5] to music and color it with [palette #ffaab3 #8fb8ff].");

if (result.ok) {
  for (const m of result.moves) console.log(`${m.amount} from the ${m.from} to the ${m.to}`);
  console.log(write(result.made[0]));
} else console.log(result.why);
