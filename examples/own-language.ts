// Different types and different kinds. Run with: bun examples/own-language.ts
import { language, type Kind, type Type } from "../src/index";

type Amounts = Record<string, number>;
type Kitchen = { needs: Amounts; stock: Amounts };

const say = (word: string) => (v: Amounts) => `${Object.keys(v).length} ${word}`;
const types: { [T in keyof Kitchen]: Type<Kitchen[T]> } = {
  needs: { words: ["ingredients", "needs"], say: say("ingredients") },
  stock: { words: ["stock"], say: say("things in stock") },
};
const text = {
  read: (t: string) => ({ items: Object.fromEntries(t.split(",").map((p) => { const [n, ...name] = p.trim().split(" "); return [name.join(" "), +n]; })) }),
  write: (d: { items: Amounts }) => Object.entries(d.items).map(([k, n]) => `${n} ${k}`).join(", "),
};
const recipe: Kind<{ items: Amounts }, Kitchen> = { name: "recipe", blank: { items: {} }, gives: { needs: (d) => d.items }, takes: {}, text };
const pantry: Kind<{ items: Amounts }, Kitchen> = { name: "pantry", blank: { items: {} }, gives: { stock: (d) => d.items }, takes: {}, text };
const shopping: Kind<{ items: Amounts; have: Amounts }, Kitchen> = {
  name: "shopping list",
  words: ["shopping"],
  blank: { items: {}, have: {} },
  gives: {},
  takes: {
    stock: (d, have) => ({ ...d, have }),
    needs: (d, needs) => ({ ...d, items: Object.fromEntries(Object.entries(needs).map(([k, n]) => [k, n - (d.have[k] ?? 0)] as const).filter(([, n]) => n > 0)) }),
  },
};

const { run } = language({ types, kinds: { recipe, pantry, shopping } });

const r = run("Make a shopping list from [recipe 3 eggs, 200 flour, 1 lemon] with [pantry 1 eggs, 500 flour].");
console.log(r.ok ? r.made[0].data.items : r.why);
