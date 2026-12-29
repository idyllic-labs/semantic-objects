#!/usr/bin/env bun
/* Type a sentence, see what it makes. Results are kept by name, so the next
   sentence can use them. */
import { writeFileSync, mkdtempSync } from "node:fs";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { language, wav, type Obj, type Paint } from "./index";
import { rgb } from "./kinds";

const color = !process.env.NO_COLOR && (process.stdout.isTTY || !!process.env.FORCE_COLOR);
const paint: Paint = (text, hex) => (color ? `\x1b[38;2;${rgb(hex).join(";")}m${text}\x1b[0m` : text);
const dim = (s: string) => paint(s, "#8a8f98"), blue = (s: string) => paint(s, "#8fb8ff"), pink = (s: string) => paint(s, "#ffaab3");
const say = (s = "") => console.log(s);

const lang = language(), shelf: Record<string, Obj> = {}, counts: Record<string, number> = {};
const EXAMPLES = [
  "Apply the colors in [palette], and map this [chart 1 5 9 5 0 5 7 2] to music.",
  "Plan [tasks] into [week] with [timer 15] between each one.",
  "Turn [week1] into music.",
  "Map [timer 15] to music.",
];

/** Runs one sentence. Returns false if it stopped. */
function sentence(text: string): boolean {
  const r = lang.run(text, shelf);
  if (!r.ok) {
    say(`${pink("Stopped.")} ${r.why}`);
    if (r.offers?.length) say(dim(`Finish it with ${r.offers.map((o) => `“${o.text}”`).join(", ")}.`));
    return false;
  }
  for (const m of r.moves) say(`${blue("ϟ")} ${dim(`${m.amount} from the ${m.from} to the ${m.to}`)}`);
  for (const obj of r.made) {
    const n = (counts[obj.kind] = (counts[obj.kind] ?? 0) + 1), name = `${obj.kind}${n}`, kind = lang.def.kinds[obj.kind];
    shelf[name] = { ...obj, id: name };
    say(); for (const line of kind.draw?.(obj.data, paint) ?? [JSON.stringify(obj.data)]) say(`  ${line}`);
    say(); say(dim(`  [${name}]`));
  }
  for (const n of r.notes) say(n);
  if (r.skipped.length) {
    const parts = lang.read(text, shelf);
    say(dim(`Skipped ${r.skipped.map((t) => `“${String(parts[t.part]).slice(t.start, t.end)}”`).join(", ")}.`));
  }
  return true;
}

const tune = (name: string) => {
  const obj = name ? shelf[name.replace(/[[\]]/g, "")] : Object.values(shelf).findLast((o) => o.kind === "music");
  if (obj?.kind === "music") return obj.data as { heights: number[]; tempo: number };
  say(name ? `“${name}” is not a tune. Try the name under one, such as music1.` : "Make a tune first. Try: Turn [week] into music.");
};

const commands: Record<string, (rest: string) => void> = {
  help() {
    say("Write a sentence with objects in square brackets. For example:"); say();
    for (const e of EXAMPLES) say(`  ${e}`);
    say(); say("objects          every kind, what it gives and what it takes");
    say("play [name]      play a tune"); say("save tune.wav    write the last tune to a sound file"); say("quit             leave");
  },
  objects() { say(lang.guide()); if (Object.keys(shelf).length) say(`\nMade so far: ${Object.keys(shelf).map((n) => `[${n}]`).join(" ")}`); },
  play(rest) {
    const t = tune(rest); if (!t) return;
    const file = join(mkdtempSync(join(tmpdir(), "sentences-")), "tune.wav"); writeFileSync(file, wav(t));
    const player = process.platform === "darwin" ? "afplay" : "aplay";
    spawn(player, [file], { stdio: "ignore" }).on("error", () => say(`I could not find ${player}. Use “save tune.wav” and open the file.`));
  },
  save(rest) {
    const t = tune(""); if (!t) return;
    const file = rest.endsWith(".wav") ? rest : `${rest || "tune"}.wav`;
    try { writeFileSync(file, wav(t)); say(`Saved ${file}.`); } catch (e) { say(`I could not save ${file}. ${(e as Error).message}`); }
  },
};

const given = process.argv.slice(2).join(" ").trim();
if (given === "--help" || given === "help") commands.help("");
else if (given === "objects") commands.objects("");
else if (given) process.exitCode = sentence(given) ? 0 : 1;
else {
  const live = process.stdin.isTTY;
  if (live) { say(); say("Sentences with objects in them."); say(dim("Type “help” for examples. Press Enter on an empty line to run the first one.")); say(); }
  const io = createInterface({ input: process.stdin, output: live ? process.stdout : undefined, prompt: blue("› ") });
  if (live) io.prompt();
  io.on("line", (line) => {
    const text = line.trim() || (live && !Object.keys(shelf).length ? EXAMPLES[0] : ""), [word, ...rest] = text.split(/\s+/), name = word?.toLowerCase();
    if (name === "quit" || name === "exit") return io.close();
    if (!live && text) say(`${blue("›")} ${text}`); else if (!line.trim() && text) say(text);
    if (text) { if (Object.hasOwn(commands, name) && !(name === "play" && rest.length > 1)) commands[name](rest.join(" ")); else sentence(text); say(); }
    if (live) io.prompt();
  });
}
