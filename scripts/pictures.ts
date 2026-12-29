/* Draws the pictures in the README from real runs. Run with: bun run pictures */
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { language, standard, type Obj, type Part } from "../src/index";
import { called, gives, takes } from "../src/language";
import { DAYS, ROOM } from "../src/kinds";

const INK = { ground: "#0f1012", panel: "#17181c", card: "#22242a", lift: "#30333b", bone: "#f1efe8", quiet: "#9aa0aa", blue: "#8fb8ff", ice: "#a8e2f0", pink: "#ffaab3", amber: "#ffcf70", violet: "#b9a4ff" };
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const n = (v: number) => +v.toFixed(1);
const rect = (x: number, y: number, w: number, h: number, fill: string, r = 6) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}" fill="${fill}"/>`;
/** Every line of text is given its width, so the layout holds in any font. */
const text = (x: number, y: number, s: string, size: number, fill: string = INK.bone, anchor = "start") => `<text x="${n(x)}" y="${n(y)}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" textLength="${n(s.length * size * 0.6)}" xml:space="preserve">${esc(s)}</text>`;
const save = (name: string, title: string, w: number, h: number, body: string[]) =>
  writeFileSync(new URL(`../assets/${name}.svg`, import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">\n<title>${esc(title)}</title>\n${rect(0, 0, w, h, INK.ground, 16)}\n${body.join("\n")}\n</svg>\n`);

/* Each object as a picture, with its size. */
type Drawn = { w: number; h: number; at(x: number, y: number): string };
const pictures: Record<string, (d: any) => Drawn> = {
  palette: (d) => ({ w: 24 + d.colors.length * 34, h: 52, at: (x, y) => rect(x, y, 24 + d.colors.length * 34, 52, INK.card, 12) + d.colors.map((c: string, i: number) => rect(x + 15 + i * 34, y + 13, 26, 26, c, 8)).join("") }),
  chart: (d) => {
    const w = 32 + (d.heights.length - 1) * 24, h = 92, p = (x: number, y: number) => d.heights.map((v: number, i: number) => [n(x + 16 + i * 24), n(y + 76 - v * 60)]);
    return { w, h, at: (x, y) => `${rect(x, y, w, h, INK.card, 12)}<polyline points="${p(x, y).join(" ")}" fill="none" stroke="${INK.quiet}" stroke-width="2"/>${p(x, y).map(([a, b]: number[]) => `<circle cx="${a}" cy="${b}" r="5" fill="${INK.bone}"/>`).join("")}` };
  },
  week: (d) => ({ w: 24 + 5 * 54, h: 142, at: (x, y) => rect(x, y, 24 + 5 * 54, 142, INK.card, 12) + d.days.map((day: any[], i: number) => {
    const left = x + 15 + i * 54; let top = y + 34;
    return text(left + 24, y + 23, DAYS[i], 14, INK.quiet, "middle") + rect(left, y + 34, 48, 94, INK.panel, 8) + day.map((j) => { const h = (j.minutes / ROOM) * 94, s = rect(left, top, 48, h, INK.blue, 8); top += h + (d.gap / ROOM) * 94; return s; }).join("");
  }).join("") }),
  music: (d) => {
    const w = 24 + d.heights.length * 32, h = 144;
    return { w, h, at: (x, y) => d.heights.map((v: number, i: number) => [4, 3, 2, 1, 0].map((r, k) => rect(x + i * 32, y + k * 28, 26, 22, Math.round(v * 4) === r ? d.colors[i % d.colors.length] : INK.lift, 7)).join("")).join("") };
  },
};

const lang = language();
/** Sets a sentence with its objects drawn in place, and its result below. */
function sentence(parts: Part[], x: number, y: number): { svg: string; h: number } {
  const size = 23, tall = Math.max(...parts.map((p) => (typeof p === "string" ? 0 : pictures[p.kind](p.data).h))), out: string[] = [];
  let at = x;
  for (const p of parts) {
    if (typeof p === "string") { out.push(text(at, y + tall / 2 + 8, p.trimEnd(), size)); at += p.length * size * 0.6; }
    else { const d = pictures[p.kind](p.data); out.push(d.at(at, y + (tall - d.h) / 2)); at += d.w; }
  }
  const r = lang.run(parts);
  if (!r.ok) throw new Error(r.why);
  const made = r.made[0], d = pictures[made.kind](made.data), top = y + tall + 30;
  out.push(d.at(x, top));
  r.moves.forEach((m, i) => out.push(text(x + d.w + 6, top + 58 + i * 30, m.amount, 18, INK.quiet) + text(x + d.w + 6 + 11 * 10.8, top + 58 + i * 30, `from the ${m.from}`, 18, INK.quiet)));
  return { svg: out.join("\n"), h: tall + 30 + 140 };
}
const palette = lang.make("palette", "p", { colors: [INK.pink, INK.amber, INK.ice, INK.blue, INK.violet] });
const week = lang.make("week", "w", { days: [[{ name: "Paint", minutes: 180 }], [{ name: "Bake", minutes: 60 }, { name: "Read", minutes: 60 }], [], [{ name: "Market", minutes: 240 }], [{ name: "Rest", minutes: 60 }]], gap: 15 });
const first = sentence(["Map ", lang.make("chart", "c"), " to music with ", palette, "."], 36, 34);
const second = sentence(["Turn ", week, " into music with ", palette, "."], 36, 34 + first.h + 56);
save("sentences", "Two sentences with objects in them, and the tune each one makes", 880, 34 + first.h + 56 + second.h + 34, [first.svg, second.svg]);

/* Every declaration in the standard set, drawn as a line. */
{
  const HUE: Record<string, string> = { jobs: INK.ice, heights: INK.blue, length: INK.amber, colors: INK.violet };
  const all = Object.keys(standard.kinds), names = Object.keys(standard.types), row = 50, top = 74, Y = (i: number) => top + i * row, T = (i: number) => top + 40 + i * 90, body: string[] = [];
  const line = (x1: number, y1: number, x2: number, y2: number, c: string) => `<path d="M${x1} ${y1} C${(x1 + x2) / 2} ${y1} ${(x1 + x2) / 2} ${y2} ${x2} ${y2}" fill="none" stroke="${c}" stroke-width="2.4"/>`;
  all.forEach((k, i) => {
    for (const t of gives(standard, k)) body.push(line(170, Y(i), 322, T(names.indexOf(t)), HUE[t]));
    for (const t of takes(standard, k)) body.push(line(478, T(names.indexOf(t)), 630, Y(i), HUE[t]));
  });
  all.forEach((k, i) => { const name = standard.kinds[k].name; body.push(text(158, Y(i) + 7, name, 20, INK.bone, "end"), text(642, Y(i) + 7, name, 20)); });
  names.forEach((t, i) => body.push(rect(322, T(i) - 22, 156, 44, HUE[t], 12), text(400, T(i) + 7, called(standard, t), 20, INK.ground, "middle")));
  body.push(text(158, 34, "gives", 17, INK.quiet, "end"), text(642, 34, "takes", 17, INK.quiet));
  save("declarations", "What each kind of object gives and takes", 800, top + 7 * row + 40, body);
}

/* A terminal session, in its own colors. */
{
  const input = ["Map [chart 1 5 9 5 2] to music.", "Color [music1] with [palette].", "Map [timer 15] to music."].join("\n");
  const run = spawnSync("bun", ["src/cli.ts"], { input, encoding: "utf8", cwd: new URL("..", import.meta.url).pathname, env: { ...process.env, FORCE_COLOR: "1", NO_COLOR: "" } });
  const lines = run.stdout.trimEnd().split("\n"), size = 18, cell = size * 0.6, body: string[] = [];
  lines.forEach((l, i) => {
    let col = 0, fill: string = INK.bone;
    for (const part of l.split(/(\x1b\[[\d;]*m)/)) {
      const c = part.match(/^\x1b\[38;2;(\d+);(\d+);(\d+)m/);
      if (c) fill = "#" + c.slice(1).map((v) => (+v).toString(16).padStart(2, "0")).join("");
      else if (part.startsWith("\x1b")) fill = INK.bone;
      else { for (const m of part.matchAll(/\S+(?: \S+)*/g)) body.push(text(30 + (col + m.index) * cell, 46 + i * 26, m[0], size, fill)); col += part.length; }
    }
  });
  const widest = Math.max(...lines.map((l) => l.replace(/\x1b\[[\d;]*m/g, "").length));
  save("terminal", "A session in the terminal", Math.ceil(60 + widest * cell), 46 + lines.length * 26, body);
}
