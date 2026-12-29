import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { language } from "../src/index";

const file = (name: string) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
// Inline code sits between backticks, so it is every second piece of a line.
const code = file("docs/reference.md").split("\n").flatMap((l) => l.split("`").filter((_, i) => i % 2)).filter((c) => c.includes("[") && !c.includes(": ["));
const { run, read } = language();

test("the reference has examples", () => expect(code.length).toBeGreaterThan(15));
for (const c of code) test(`reference: ${c}`, () => {
  if (c.startsWith("[")) expect(read(c).length).toBe(3);
  else { const r = run(c); expect(r.ok ? "" : r.why).toBe(""); expect(r.skipped).toEqual([]); }
});
test("the README shows the first example as it is", () => {
  const example = file("examples/first.ts").split("\n").slice(1).join("\n").trim();
  expect(file("README.md")).toContain(example);
});
