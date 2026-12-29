// A sentence from code. Run with: bun examples/tune.ts
import { language } from "../src/index";

const { run, write } = language();

const result = run("Sort [chart 1 5 9 5 0 5 7 2], turn it into motion and color it with [gradient #8fb8ff #ffaab3].");
if (!result.ok) throw new Error(result.why);

for (const move of result.moves) console.log(`${move.amount} from the ${move.from} to the ${move.to}`);
for (const object of result.made) console.log(write(object));
